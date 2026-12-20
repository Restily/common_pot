// The parts that the organizer's and the member's pages share.
import { clock, copyButton, day, el, fill, taz } from './ui.js';
import { text } from './words.js';

const EXPLORER = 'https://testnet.zecblock.com/tx/';

// ---------------------------------------------------------------- the pot

const POT = `<svg viewBox="0 0 320 250" role="img">
  <defs><clipPath id="inside"><path d="M42 58h236v128q0 46-46 46H88q-46 0-46-46z"/></clipPath></defs>
  <path class="handle" d="M36 96H22q-14 0-14 15t14 15h14M284 96h14q14 0 14 15t-14 15h-14"/>
  <path class="enamel" d="M34 52h252v134q0 54-54 54H88q-54 0-54-54z"/>
  <g clip-path="url(#inside)">
    <rect class="hollow" x="34" y="52" width="252" height="190"/>
    <path class="stain" d="M34 0h252v200H34z"/>
    <path class="soup" d="M0 8q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0v200H0z"/>
  </g>
  <path class="mark" d="M42 0h26M252 0h26"/>
  <rect class="rim" x="22" y="36" width="276" height="22" rx="11"/>
</svg>`;
const BOTTOM = 232;
const DEPTH = 158;

/** A pot filled to what is left, with a stain up to what was collected and a mark at the goal. */
export function pot() {
  const node = el('div', { class: 'pot' });
  node.innerHTML = POT; // Constant markup, with no data in it.
  const svg = node.firstElementChild;
  const move = (name, y) => svg.querySelector(name).style.setProperty('transform', `translateY(${y}px)`);
  const update = ({ goal, collected, balance }) => {
    const full = collected > goal ? collected : goal;
    const level = (zat) => BOTTOM - DEPTH * (full > 0n ? Number((zat * 10_000n) / full) / 10_000 : 0);
    move('.soup', balance > 0n ? level(balance) - 8 : BOTTOM + 12);
    move('.stain', balance < collected ? level(collected) : BOTTOM + 12);
    move('.mark', level(goal));
    svg.setAttribute('aria-label', `${text('pot-label')}: ${taz(collected)} ${text('of-goal')} ${taz(goal)}`);
  };
  update({ goal: 1n, collected: 0n, balance: 0n });
  return { node, update };
}

// ---------------------------------------------------------------- the top of a fund page

export function fundHeader(title) {
  const kettle = pot();
  const money = el('div', { class: 'money' });
  const status = el('p', { class: 'status', role: 'status' }, text('loading'));
  const progress = el('div', { class: 'progress', 'aria-hidden': 'true' });
  const node = el('section', { class: 'table' }, el('div', { class: 'table-inside' },
    el('div', { class: 'words' }, el('h1', {}, title), money, status, progress), kettle.node));
  return {
    node,
    update(ledger, fresh = true) {
      kettle.update(ledger);
      const spent = ledger.state === 'funded' && ledger.balance < ledger.collected;
      const note = ledger.state === 'open' ? `${text('state-open')} ${day(ledger.deadline)}` : text(`state-${ledger.state}`);
      fill(money,
        el('p', { class: 'sum' }, taz(spent ? ledger.balance : ledger.collected)),
        el('p', { class: 'sum-note' }, spent ? `${text('left-in-pot')}, ` : '',
          spent ? `${taz(ledger.collected)} ` : '', `${text('of-goal')} ${taz(ledger.goal)}`),
        el('p', {}, note));
      status.textContent = fresh ? `${text('as-of')} ${clock(ledger.readAt)}` : text('updating');
      progress.hidden = fresh;
    },
    trouble() {
      status.textContent = text('cannot-read');
      progress.hidden = false;
    },
  };
}

export function alarm(ledger) {
  const failed = ledger.checks.filter((check) => !check.ok);
  return failed.length > 0 && el('section', { class: 'alarm', role: 'alert' }, el('h2', {}, text('alarm')),
    failed.map((check) => el('p', {}, text(`bad-${check.id}`))), el('p', {}, text('alarm-ask')));
}

// ---------------------------------------------------------------- payments and checks

const WHAT = {
  contribution: (entry, who) => who(entry.member),
  'other-income': () => text('other-income'),
  expense: (entry) => entry.reason,
  refund: (entry, who) => `${text('refund-to')} ${who(entry.member)}`,
  fee: () => text('fee'),
  unexplained: (entry) => (entry.reason ? `${text('unexplained')}: ${entry.reason}` : text('unexplained')),
};
const INCOME = ['contribution', 'other-income'];

/** `who` turns a member's number into what this reader may call them. */
export function payments(ledger, who) {
  const row = (entry) => {
    const income = INCOME.includes(entry.kind);
    return el('li', { class: `payment ${entry.kind}` },
      el('span', { class: 'what' }, WHAT[entry.kind](entry, who)),
      el('span', { class: `amount ${income ? 'in' : 'out'}` }, `${income ? '+' : '−'}${taz(entry.amount)}`),
      el('span', { class: 'when' }, entry.time ? day(entry.time * 1000) : text('pending'), ' ',
        entry.kind !== 'fee' && el('a', { href: EXPLORER + entry.txid, target: '_blank', rel: 'noreferrer' }, text('receipt'))));
  };
  return el('section', {}, el('h2', {}, text('payments')), ledger.entries.length === 0
    ? el('p', { class: 'soft' }, text('no-payments')) : el('ul', { class: 'payments' }, ledger.entries.toReversed().map(row)));
}

/** `node` keeps its open or closed state while `update` changes what is inside. */
export function checks(pass) {
  const summary = el('summary');
  const list = el('ul', { class: 'checks' });
  const source = el('p', { class: 'soft' });
  const command = pass && el('div', {}, el('p', { class: 'soft' }, text('check-without-site')),
    copyButton(text('copy-command'), `npm run audit -- ${pass}`));
  const node = el('details', { class: 'checked', hidden: true }, summary, list, source, command);
  return {
    node,
    update(ledger) {
      const fine = ledger.checks.every((check) => check.ok);
      node.hidden = ledger.entries.length === 0;
      node.classList.toggle('failed', !fine);
      if (!fine) node.open = true;
      summary.textContent = text(fine ? 'checks' : 'checks-failed');
      fill(list, ledger.checks.map((check) => el('li', { class: check.ok ? 'good' : 'bad' }, text(`${check.ok ? 'ok' : 'bad'}-${check.id}`))));
      source.textContent = `${text('checked-by')} ${ledger.height}.`;
    },
  };
}
