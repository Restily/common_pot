// A small wallet for trying the site with free test coins. Its key stays in this browser.
import { watchWallet } from './live.js';
import { saveTestWalletKey, testWalletKey } from './store.js';
import { copyButton, el, fill, run, say, taz } from './ui.js';
import { openWallet } from './wallets.js';
import { text } from './words.js';

const FAUCET = 'https://faucet.testnet.valargroup.dev';

/** `payment` says what to pay, given the wallet's own address. Without it there is no button. */
export function testWallet({ payment, onPaid } = {}) {
  const node = el('div', { class: 'stack' });
  let watch;

  const start = (key) => {
    let sending = false;
    const balance = el('p', { class: 'soft' }, text('wallet-opening'));
    const empty = el('p', { hidden: true }, text('wallet-empty'));
    const button = payment && el('button', { type: 'button', class: 'button', disabled: true, onclick: async () => {
      sending = true;
      const sent = await run(button, text('sending'), () => watch.use((wallet) => wallet.send([payment(key.address)])), 'send-unclear');
      sending = false;
      if (!sent) return;
      say(text('sent'));
      onPaid?.();
      watch.refresh().catch(() => {});
    } }, text('pay'));
    fill(node, balance, empty, button && el('div', {}, button),
      el('div', {}, el('strong', {}, text('wallet-address')), el('p', { class: 'address' }, key.address)),
      el('div', { class: 'row tight' }, copyButton(text('copy-address'), key.address),
        el('a', { class: 'button quiet', href: FAUCET, target: '_blank', rel: 'noreferrer' }, text('wallet-faucet'))));
    watch = watchWallet({
      key: { phrase: key.phrase, birthday: key.birthday },
      look: (wallet) => wallet.balance(),
      onNews: (amounts) => {
        const { total = 0n, spendable = 0n } = amounts ?? {};
        fill(balance, el('strong', { class: 'sum' }, taz(spendable)), ` ${text('wallet-has')}`,
          total > spendable && `, ${taz(total - spendable)} ${text('wallet-coming')}`);
        empty.hidden = total > 0n;
        if (button && !sending) button.disabled = spendable === 0n;
      },
      onTrouble: () => fill(balance, text('cannot-read')),
    });
  };

  const key = testWalletKey();
  const open = el('button', { type: 'button', class: 'button quiet', onclick: async () => {
    const made = key ?? await run(open, text('wallet-opening'), makeKey);
    if (made) start(made);
  } }, text('wallet-create'));
  fill(node, el('p', {}, text('wallet-more')), el('div', {}, open));
  return { node, stop: () => watch?.stop() };
}

async function makeKey() {
  const wallet = await openWallet();
  try {
    const key = { ...wallet.key, address: await wallet.newAddress() };
    saveTestWalletKey(key);
    return key;
  } finally {
    wallet.close();
  }
}

export function testWalletPage(page) {
  const wallet = testWallet();
  page.replaceChildren(el('section', { class: 'plain narrow' }, el('h1', {}, text('test-wallet')), wallet.node));
  return wallet.stop;
}
