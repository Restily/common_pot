// One wallet in a thread of its own. The page talks to it through wallets.js.
import { isShieldedAddress, newPhrase, openSpendingWallet, openViewingWallet, tipHeight } from '../../lib/chain.mjs';

// The SDK insists on text/javascript for its own files, and some hosts call them
// application/javascript. It checks their hashes anyway, so only the name is put right.
const { fetch: plainFetch } = globalThis;
globalThis.fetch = async (input, options) => {
  const response = await plainFetch(input, options);
  if (!/^application\/javascript/.test(response.headers.get('content-type') ?? '')) return response;
  return new Response(response.body, { status: response.status, headers: { 'content-type': 'text/javascript' } });
};

let wallet;

/** Opens the wallet of a key. Without one, makes a new wallet and returns its key. */
async function open(key) {
  if (key.viewingKey) {
    wallet = await openViewingWallet(key);
    return key;
  }
  const { phrase, birthday } = key.phrase ? key : { phrase: newPhrase(), birthday: (await tipHeight()) - 2 };
  wallet = await openSpendingWallet({ phrase, birthday });
  return { phrase, birthday };
}

self.onmessage = async ({ data: { id, method, args } }) => {
  try {
    const work = { open, isShieldedAddress }[method] ?? wallet[method];
    self.postMessage({ id, value: await work(...args) });
  } catch (error) {
    self.postMessage({ id, error: { code: error?.code, message: error?.message ?? String(error) } });
  }
};
