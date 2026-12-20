// Runs one wallet in a thread of its own. See isolated.mjs.
import { parentPort, workerData } from 'node:worker_threads';
import { openSpendingWallet, openViewingWallet } from './chain.mjs';

const opening = workerData.viewingOnly ? openViewingWallet(workerData.options) : openSpendingWallet(workerData.options);
opening.catch(() => {}); // Reported by the first call.

parentPort.on('message', async ({ id, method, args }) => {
  try {
    const wallet = await opening;
    const value = method === 'ready' ? true : await wallet[method](...args);
    parentPort.postMessage({ id, value });
  } catch (error) {
    parentPort.postMessage({ id, error: { code: error?.code, message: error?.message ?? String(error) } });
  }
});
