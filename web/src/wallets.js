// Opens wallets in web workers. Keys stay in the page and its workers and are never sent anywhere.
//
// Each wallet gets a worker of its own: inside one thread the SDK keeps all wallets in the same
// 16 MiB of memory, and when that runs out, every wallet in it fails.
const METHODS = ['newAddress', 'sync', 'balance', 'transactions', 'viewingKey', 'send', 'isShieldedAddress'];

/**
 * With a `phrase` and a `birthday` the wallet can spend, and with a `viewingKey` it can only
 * look. With nothing a new wallet is made, and its `key` is what opens it again.
 */
export async function openWallet(key = {}) {
  const worker = new Worker(new URL('./wallet.worker.js', import.meta.url), { type: 'module' });
  const waiting = new Map();
  let lastId = 0;
  let ended = null;

  const end = (code, message) => {
    ended ??= Object.assign(new Error(message), { code });
    for (const { reject } of waiting.values()) reject(ended);
    waiting.clear();
    worker.terminate();
  };
  worker.onerror = (event) => end('WALLET_CRASHED', event.message || 'The wallet stopped');
  worker.onmessage = ({ data: { id, value, error } }) => {
    const call = waiting.get(id);
    waiting.delete(id);
    if (error) call?.reject(Object.assign(new Error(error.message), { code: error.code }));
    else call?.resolve(value);
  };
  const call = (method, ...args) => new Promise((resolve, reject) => {
    if (ended) {
      reject(ended);
      return;
    }
    lastId += 1;
    waiting.set(lastId, { resolve, reject });
    worker.postMessage({ id: lastId, method, args });
  });
  const close = () => end('CLOSED', 'The wallet is closed');

  try {
    const opened = await call('open', key);
    return {
      key: opened, close, ...Object.fromEntries(METHODS.map((method) => [method, (...args) => call(method, ...args)])),
    };
  } catch (error) {
    close();
    throw error;
  }
}
