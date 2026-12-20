import { readLedger } from '../../lib/fund.mjs';
import { openWallet } from './wallets.js';

const REFRESH_MS = 12_000;

/**
 * Keeps one wallet open and reads it again and again while its page is shown. `key` opens the
 * wallet: a phrase or a viewing key, with a birthday. `look` takes what the page needs from the
 * synced wallet. A wallet that fails is thrown away and built again from the chain.
 */
export function watchWallet({ key, look, onNews, onTrouble }) {
  let wallet;
  let stopped = false;
  let timer;
  let reading;

  function drop() {
    wallet?.then((opened) => opened.close(), () => {});
    wallet = undefined;
  }

  async function read() {
    wallet ??= openWallet(key);
    const opened = await wallet;
    const { height, complete } = await opened.sync();
    if (!complete) throw new Error('The scan stopped before the end of the chain');
    const news = await look(opened, height);
    if (!stopped) onNews(news);
    return news;
  }

  /** Reads the chain now. Everyone who asks at the same time gets the same answer. */
  function refresh() {
    reading ??= read().catch((error) => {
      drop();
      throw error;
    }).finally(() => { reading = undefined; });
    return reading;
  }

  async function tick() {
    if (!document.hidden) {
      try {
        await refresh();
      } catch (error) {
        if (!stopped) {
          console.error(error);
          onTrouble(error);
        }
      }
    }
    if (!stopped) timer = setTimeout(tick, REFRESH_MS);
  }
  tick();

  return {
    refresh,
    /** Runs `work` with the open wallet, which `refresh` has brought up to date. */
    use: async (work) => {
      const news = await refresh();
      return work(await wallet, news);
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      drop();
    },
  };
}

/** The same for a fund: `onNews` gets its ledger. */
export function watchFund({ key, terms, onNews, onTrouble }) {
  return watchWallet({
    key,
    onNews,
    onTrouble,
    look: async (wallet, height) => ({
      height, readAt: Date.now(), ...readLedger(terms, await wallet.transactions(terms.addresses)),
    }),
  });
}
