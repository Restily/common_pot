// A member's page. Its link holds a viewing key, so it can look at the fund and cannot spend.
import QRCode from 'qrcode';
import { decodePass, formatAmount, parseAmount, paymentLink, returnMemo, shareOf } from '../../lib/fund.mjs';
import { watchFund } from './live.js';
import { alarm, checks, fundHeader, payments } from './parts.js';
import { fundId, returnAddress, saveFund, saveReturnAddress, savedFund, updateFund } from './store.js';
import { testWallet } from './testwallet.js';
import { copyButton, el, fill, fillOnChange, taz } from './ui.js';
import { text } from './words.js';

export function memberPage(page, code, number) {
  const terms = decodePass(code);
  const me = terms.addresses[Number(number) - 1] ? Number(number) : null;
  const key = { id: `${fundId(terms.addresses)}-${me}`, role: 'member' };
  const saved = me && savedFund(key);
  // An organizer who looks at a member's page here already has the fund on the list.
  const organized = savedFund({ id: fundId(terms.addresses), role: 'organizer' });
  if (me && !organized) saveFund({ ...key, title: terms.title, route: `#/fund/${code}/${me}` });

  const header = fundHeader(terms.title);
  const warning = el('div');
  const mine = el('div');
  const list = el('div');
  const adds = checks(code);
  const who = (member) => (member === me ? text('you') : `${text('member')} ${member}`);
  page.replaceChildren(header.node, warning,
    el('div', { class: 'two plain' }, el('div', { class: 'stack' }, mine), el('div', { class: 'stack' }, list, adds.node)));

  let paid = null; // What this member had given when they pressed "Pay" here.
  let latest;
  const panel = me && payPanel({ address: terms.addresses[me - 1], share: shareOf(terms.goal, terms.addresses.length), onPaid: () => {
    paid = latest.members[me - 1].given;
    draw(latest, true);
  } });
  const draw = (ledger, fresh) => {
    latest = ledger;
    header.update(ledger, fresh);
    fill(warning, alarm(ledger));
    fillOnChange(list, ledger.entries, () => payments(ledger, who));
    adds.update(ledger);
    if (me) showMine(ledger);
    else fill(mine, el('p', { class: 'soft' }, text('just-looking')));
  };

  // The panel stays in place while the reader types in it; only its frame changes around it.
  let shown;
  function showMine(ledger) {
    const { given, pending, refunded } = ledger.members[me - 1];
    const coming = pending > 0n || (paid !== null && given === paid);
    const state = [ledger.state, given, refunded, coming].join();
    if (shown === state) return;
    shown = state;
    const open = ledger.state === 'open';
    fill(mine,
      refunded > 0n && el('p', { class: 'big-note' }, text('was-refunded'), ' ', el('strong', {}, taz(refunded))),
      given > 0n && refunded === 0n && el('section', { class: 'big-note' }, el('h2', {}, `${text('thanks')} ${taz(given)}`), el('p', {}, text('thanks-more'))),
      coming && el('section', { class: 'big-note' }, el('h2', {}, text('on-its-way')), el('p', {}, text('on-its-way-more'))),
      open && (given > 0n || coming
        ? el('details', {}, el('summary', {}, text('pay-more')), panel.node)
        : el('section', {}, el('h2', {}, text('your-turn')), panel.node)));
  }

  if (saved?.ledger) draw(saved.ledger, false);
  const watch = watchFund({
    key: { viewingKey: terms.viewingKey, birthday: terms.birthday },
    terms,
    onNews: (ledger) => {
      if (me) updateFund(key, { ledger });
      draw(ledger, true);
    },
    onTrouble: header.trouble,
  });
  return () => {
    watch.stop();
    panel?.stop();
  };
}

const RETURN_FORMAT = /^utest1[0-9a-z]{40,400}$/;

function payPanel({ address, share, onPaid }) {
  const amount = el('input', { inputmode: 'decimal', autocomplete: 'off', value: formatAmount(share) });
  const home = el('input', { autocomplete: 'off', spellcheck: 'false', placeholder: 'utest1…', value: returnAddress() });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const qr = el('img', { class: 'qr', alt: text('qr-alt'), width: 240, height: 240 });
  const app = el('a', { class: 'button' }, text('open-wallet'));

  const refresh = async () => {
    const back = home.value.trim();
    const goodBack = RETURN_FORMAT.test(back);
    problem.textContent = back && !goodBack ? text('return-bad') : '';
    if (goodBack) saveReturnAddress(back);
    let zat;
    try {
      zat = parseAmount(amount.value);
    } catch { /* The code then leaves the amount to the wallet. */ }
    const link = paymentLink({ address, amount: zat, memo: goodBack && returnMemo(back) });
    app.href = link;
    const svg = await QRCode.toString(link, { type: 'svg', margin: 2, errorCorrectionLevel: 'L' });
    if (app.href === link) qr.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  };
  amount.addEventListener('input', refresh);
  home.addEventListener('input', refresh);
  refresh();

  const wallet = testWallet({ onPaid, payment: (own) => ({ to: address, amount: parseAmount(amount.value), memo: returnMemo(own) }) });
  const node = el('div', { class: 'stack' }, el('div', { class: 'sheet' },
    el('label', {}, text('how-much'), amount, el('span', { class: 'soft' }, `${text('even-share')} ${taz(share)}.`)),
    el('label', {}, text('return-address'), home, el('span', { class: 'soft' }, text('return-note'))), problem),
  el('div', { class: 'scan' }, qr, el('div', {}, el('h3', {}, text('scan-title')), el('p', { class: 'soft' }, text('scan-more')),
    el('div', { class: 'row tight' }, app, copyButton(text('copy-address'), address)))),
  el('details', { class: 'try' }, el('summary', {}, text('no-wallet')), wallet.node));
  return { node, stop: wallet.stop };
}
