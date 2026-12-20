// The Zcash layer. Everything that touches keys, the network or the SDK is in this file.
//
// Wallets live in memory and are rebuilt from a key and a birthday height by scanning the
// chain. A link is therefore all it takes to open a fund on any device, and the chain, not a
// database, is what the balance comes from.
import {
  accountIndex, addresses, createLightClient, createWalletClient, resolveBirthday, viewing,
} from '@zcashlabs/zcash.js';
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

export const NETWORK = 'testnet';
// Browsers can only reach servers that speak gRPC-Web, and Node.js uses native gRPC.
const IN_NODE = Boolean(globalThis.process?.versions?.node);
export const ENDPOINT = globalThis.process?.env?.ZCASH_LIGHTWALLETD
  ?? (IN_NODE ? 'https://testnet.zec.rocks:443' : 'https://zcash-testnet.chainsafe.dev');

// Shielded receivers only, so a contribution can never land on a transparent address.
const SHIELDED_ADDRESS = Object.freeze({
  format: 'unified', transparent: 'omit', sapling: 'omit', ironwood: 'require',
});
// One confirmation keeps a testnet demo short. A fund with real money should wait for more.
const CONFIRMATIONS = Object.freeze({ trusted: 1, untrusted: 1, allowZeroConfirmationShielding: false });

// Any block since NU8 will do: the height only tells the SDK how to read an address.
const NU8 = Object.freeze({ targetHeight: 4_726_000, branchId: 0x42e13092 });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let lightClient;
async function light() {
  lightClient ??= createLightClient(ENDPOINT, { network: NETWORK }).catch((error) => {
    lightClient = undefined;
    throw error;
  });
  return lightClient;
}

export async function tipHeight() {
  return Number((await (await light()).getTip()).height);
}

export const newPhrase = () => generateMnemonic(wordlist, 256);

/** Refuses everything that is not a testnet address with a shielded receiver. */
export async function isShieldedAddress(address) {
  try {
    const decoded = await addresses.decode({ network: (await light()).network, address });
    return decoded.knownReceivers.includes('orchard');
  } catch {
    return false;
  }
}

/** The shielded receiver inside an address, as hex. Null when there is none. */
async function receiverOf(address) {
  try {
    const { network } = await light();
    const decoded = await addresses.decode({ network, address });
    const receiver = await addresses.selectReceiver({ address: decoded, pool: 'ironwood', context: { network, ...NU8 } });
    return Array.from(receiver.bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  } catch (error) {
    if (['RECEIVER_UNAVAILABLE', 'INVALID_ADDRESS', 'INVALID_ARGUMENT'].includes(error?.code)) return null;
    throw error;
  }
}

async function birthdayAt(height) {
  return resolveBirthday({ light: await light(), firstScanHeight: height });
}

function memoryWallet() {
  return createWalletClient(ENDPOINT, {
    network: NETWORK, storage: { kind: 'memory' }, confirmations: CONFIRMATIONS,
  });
}

/** A wallet that can spend. `accounts` is how many accounts of the phrase to open. */
export async function openSpendingWallet({ phrase, birthday, accounts = 1 }) {
  const wallet = await memoryWallet();
  const opened = [];
  for (let index = 0; index < accounts; index += 1) {
    const mnemonic = new TextEncoder().encode(phrase);
    try {
      const { account, signer } = await wallet.accounts.import({
        mnemonic, accountIndex: accountIndex(index), birthday: await birthdayAt(birthday), name: `account-${index}`,
      });
      const binding = await wallet.accounts.attachSigner({ accountId: account.id, signer });
      if (binding.state !== 'ready') throw new Error('The signer of this wallet is not ready');
      opened.push({ id: account.id, signer, binding, index });
    } finally {
      mnemonic.fill(0);
    }
  }
  return wrap(wallet, opened);
}

/** A wallet that holds a viewing key only. It sees payments in and out and cannot spend. */
export async function openViewingWallet({ viewingKey, birthday }) {
  const wallet = await memoryWallet();
  try {
    const account = await wallet.accounts.import({
      viewingKey, birthday: await birthdayAt(birthday), viewOnly: true, name: 'auditor',
    });
    return wrap(wallet, [{ id: account.id }]);
  } catch (error) {
    await wallet.close();
    throw error;
  }
}

function wrap(wallet, accounts) {
  // The SDK allows one spend at a time per wallet, so calls wait for each other.
  let queue = Promise.resolve();
  const inTurn = (work) => {
    const result = queue.then(work, work);
    queue = result.catch(() => {});
    return result;
  };
  const idOf = (index) => accounts[index].id;

  // The wallet reports the address of a payment in its own spelling, with a Sapling receiver
  // added, so the text never equals the address a member was given. The receiver does.
  async function spellAs(issued) {
    const spelling = new Map();
    for (const address of issued) spelling.set(await receiverOf(address), address);
    return async (address) => (address ? spelling.get(await receiverOf(address)) ?? address : null);
  }

  async function transactions(index, issued) {
    const found = [];
    const spell = await spellAs(issued);
    let cursor;
    do {
      const page = await wallet.getHistory({ accountId: idOf(index), limit: 100, ...(cursor ? { cursor } : {}) });
      for (const entry of page.items) {
        const tx = await wallet.getTransaction({ txid: entry.txid });
        const plain = plainTransaction(entry, tx?.outputs ?? [], idOf(index));
        for (const output of plain.outputs) if (output.incoming) output.address = await spell(output.address);
        found.push(plain);
      }
      cursor = page.nextCursor;
    } while (cursor);
    return found;
  }

  return {
    newAddress: (index = 0) => inTurn(async () =>
      (await wallet.addresses.next({ accountId: idOf(index), request: SHIELDED_ADDRESS })).address),

    sync: () => inTurn(async () => {
      const status = await wallet.sync();
      return { height: Number(status.scan?.fullyScannedHeight ?? 0), complete: status.targetReached };
    }),

    balance: (index = 0) => inTurn(async () => {
      const { amounts } = await wallet.getBalance({ accountId: idOf(index) });
      return amounts && { total: amounts.total, spendable: amounts.ironwood.spendable };
    }),

    /** `issued` are the addresses to recognise payments by. */
    transactions: (issued = [], index = 0) => inTurn(() => transactions(index, issued)),

    viewingKey: (index = 0) => inTurn(async () => {
      const account = await accounts[index].signer.getAccount({
        network: wallet.network, selector: { kind: 'derived', accountIndex: accountIndex(index) },
      });
      return viewing.export({ account, format: 'ufvk', acknowledge: 'discloses-viewing-authority' });
    }),

    /** Sends one transaction with any number of payments and returns its id. */
    send: (payments, index = 0) => inTurn(async () => {
      const outputs = payments.map(({ to, amount, memo }) => ({ to, amount, ...(memo ? { memo: { text: memo } } : {}) }));
      for (let attempt = 1; ; attempt += 1) {
        await wallet.sync();
        try {
          const pending = await wallet.send({
            accountId: idOf(index), ...(outputs.length === 1 ? outputs[0] : { payments: outputs }),
          });
          const { steps } = await pending.snapshot();
          return String(steps.map((step) => step.txid).filter(Boolean).at(-1));
        } catch (error) {
          // A block arrived between the sync and the send. Nothing was sent.
          if (error?.code !== 'SYNC_REQUIRED' || attempt >= 5) throw error;
          await sleep(1000);
        }
      }
    }),

    close: () => inTurn(async () => {
      for (const { binding, signer } of accounts) {
        await binding?.dispose();
        await signer?.dispose();
      }
      await wallet.close();
    }),
  };
}

function plainTransaction(entry, outputs, accountId) {
  return {
    txid: String(entry.txid),
    height: entry.minedHeight === null ? null : Number(entry.minedHeight),
    time: entry.blockTime === null ? null : Number(entry.blockTime),
    expired: entry.expiredAtMaxScannedHeight === true,
    spent: entry.totalSpent,
    received: entry.totalReceived,
    delta: entry.balanceDelta,
    fee: entry.fee,
    outputs: outputs.map((output) => ({
      value: output.value,
      address: output.address,
      memo: output.memo?.kind === 'text' ? output.memo.text : null,
      change: output.isChange === true,
      incoming: output.receivingAccountIds.includes(accountId),
      outgoing: output.sendingAccountIds.includes(accountId),
    })),
  };
}
