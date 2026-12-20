// Opens wallets in threads of their own, with the same methods as in chain.mjs.
//
// Inside one thread the SDK keeps all wallets in the same 16 MiB of memory, and when that runs
// out, every wallet in it fails. A server that shows several funds needs them apart.
import { Worker } from 'node:worker_threads';

const METHODS = ['newAddress', 'sync', 'balance', 'transactions', 'viewingKey', 'send'];

function open(viewingOnly, options) {
  const worker = new Worker(new URL('./wallet-worker.mjs', import.meta.url), { workerData: { viewingOnly, options } });
  const waiting = new Map();
  let lastId = 0;
  let ended = null;

  const end = (error) => {
    ended ??= error;
    for (const { reject } of waiting.values()) reject(ended);
    waiting.clear();
  };
  worker.on('message', ({ id, value, error }) => {
    const call = waiting.get(id);
    waiting.delete(id);
    if (error) call?.reject(Object.assign(new Error(error.message), { code: error.code }));
    else call?.resolve(value);
  });
  worker.on('error', (error) => end(Object.assign(new Error(error.message), { code: 'WALLET_CRASHED' })));
  worker.on('exit', () => end(Object.assign(new Error('The wallet is closed'), { code: 'CLOSED' })));

  const call = (method, args = []) => new Promise((resolve, reject) => {
    if (ended) {
      reject(ended);
      return;
    }
    lastId += 1;
    waiting.set(lastId, { resolve, reject });
    worker.postMessage({ id: lastId, method, args });
  });

  const wallet = Object.fromEntries(METHODS.map((method) => [method, (...args) => call(method, args)]));
  wallet.close = async () => {
    await call('close').catch(() => {});
    await worker.terminate();
  };
  return call('ready').then(() => wallet, async (error) => {
    await worker.terminate();
    throw error;
  });
}

export const openSpendingWallet = (options) => open(false, options);
export const openViewingWallet = (options) => open(true, options);
