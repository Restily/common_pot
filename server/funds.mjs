// The organizer's side: stores funds on this computer and keeps their wallets open.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isShieldedAddress, newPhrase, tipHeight } from '../lib/chain.mjs';
import {
  FundError, checkExpense, checkNewFund, checkSettled, encodePass, planRefunds, readLedger, termsOf,
} from '../lib/fund.mjs';
import { openSpendingWallet, openViewingWallet } from '../lib/isolated.mjs';

const REFRESH_MS = 6000;
// Each open wallet is a thread. The others are rebuilt from the chain when they are needed.
const MAX_OPEN = 6;

/** Keeps one wallet synced, and gives everyone who asks at the same time the same answer. */
class LiveLedger {
  constructor(terms, open) {
    this.terms = terms;
    this.open = open;
  }

  wallet() {
    this.opening ??= this.open().catch((error) => {
      this.opening = undefined;
      throw error;
    });
    return this.opening;
  }

  async scan() {
    const wallet = await this.wallet();
    const { height } = await wallet.sync();
    this.latest = { at: Date.now(), height, transactions: await wallet.transactions(this.terms.addresses) };
  }

  /** A wallet that fails is thrown away and built again: the chain has everything it knew. */
  async refresh() {
    try {
      await this.scan();
    } catch (error) {
      console.error('Rebuilding a wallet after', error?.code ?? error?.message);
      await this.close();
      await this.scan();
    }
  }

  /** `fresh` waits for the chain; otherwise a recent answer is good enough. */
  async read({ fresh = false } = {}) {
    if (fresh || !this.latest || Date.now() - this.latest.at > REFRESH_MS) {
      this.refreshing ??= this.refresh().finally(() => { this.refreshing = undefined; });
      await this.refreshing;
    }
    return { height: this.latest.height, ...readLedger(this.terms, this.latest.transactions) };
  }

  async close() {
    const { opening } = this;
    this.opening = undefined;
    try {
      await (await opening)?.close();
    } catch { /* It is being thrown away because it no longer works. */ }
  }
}

export class Funds {
  constructor(directory) {
    this.directory = join(directory, 'funds');
    mkdirSync(this.directory, { recursive: true });
    this.live = new Map();
    this.paying = new Set();
  }

  file(id) {
    if (!/^[0-9a-f]{12}$/.test(id)) throw new FundError('There is no such fund');
    return join(this.directory, `${id}.json`);
  }

  load(id) {
    const file = this.file(id);
    if (!existsSync(file)) throw new FundError('There is no such fund');
    return JSON.parse(readFileSync(file, 'utf8'));
  }

  save(fund) {
    const file = this.file(fund.id);
    writeFileSync(`${file}.new`, JSON.stringify(fund, null, 2), { mode: 0o600 });
    renameSync(`${file}.new`, file);
  }

  list() {
    return readdirSync(this.directory).filter((name) => name.endsWith('.json'))
      .map((name) => this.load(name.slice(0, -5)))
      .sort((a, b) => b.created - a.created)
      .map(({ id, title, goal, deadline, members }) => ({ id, title, goal, deadline, members: members.length }));
  }

  async create(input) {
    const { title, goal, deadline, members } = checkNewFund(input);
    for (const member of members) {
      if (!await isShieldedAddress(member.refundAddress)) {
        throw new FundError(`The refund address of ${member.name} is not a shielded testnet address`);
      }
    }
    const fund = {
      id: randomBytes(6).toString('hex'), created: Date.now(), title, goal: String(goal), deadline,
      birthday: (await tipHeight()) - 2, phrase: newPhrase(), viewingKey: null, members,
    };
    const wallet = await openSpendingWallet(fund);
    fund.viewingKey = await wallet.viewingKey();
    for (const member of fund.members) member.address = await wallet.newAddress();
    this.save(fund);
    await wallet.close();
    return this.describe(fund);
  }

  /** The open ledgers, the one used last at the end. The one unused for longest is closed. */
  keepOpen(key, make) {
    const ledger = this.live.get(key) ?? make();
    this.live.delete(key);
    this.live.set(key, ledger);
    for (const [other, old] of [...this.live]) {
      if (this.live.size <= MAX_OPEN) break;
      if (other === key || old.refreshing || this.paying.has(other)) continue;
      this.live.delete(other);
      old.close();
    }
    return ledger;
  }

  ledger(fund) {
    return this.keepOpen(fund.id, () => new LiveLedger(termsOf(fund), () => openSpendingWallet(fund)));
  }

  async describe(fund, options) {
    const ledger = await this.ledger(fund).read(options);
    return {
      id: fund.id,
      pass: encodePass(termsOf(fund)),
      names: fund.members.map((member) => member.name),
      ledger,
    };
  }

  get(id) { return this.describe(this.load(id)); }

  async pay(id, plan) {
    if (this.paying.has(id)) throw new FundError('Another payment of this fund is being sent');
    this.paying.add(id);
    try {
      const fund = this.load(id);
      const live = this.ledger(fund);
      const ledger = await live.read({ fresh: true });
      checkSettled(fund.lastPayment, ledger);
      const payments = await plan(ledger, fund);
      const txid = await (await live.wallet()).send(payments);
      this.save({ ...fund, lastPayment: { txid, height: ledger.height } });
      return { txid, fund: await this.describe(fund, { fresh: true }) };
    } finally {
      this.paying.delete(id);
    }
  }

  expense(id, { to, amount, reason }) {
    return this.pay(id, async (ledger) => {
      const expense = checkExpense(ledger, { amount, reason });
      const address = String(to ?? '').trim();
      if (!await isShieldedAddress(address)) throw new FundError('The recipient is not a shielded testnet address');
      return [{ to: address, ...expense }];
    });
  }

  refund(id) { return this.pay(id, (ledger, fund) => planRefunds(ledger, fund)); }

  /** What a member sees: the same ledger, read with nothing but the pass. */
  view(terms) {
    return this.keepOpen(JSON.stringify(terms), () => new LiveLedger(terms, () => openViewingWallet(terms))).read();
  }
}
