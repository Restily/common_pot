import { text, setLanguage, language } from './words.js';

const REFRESH_MS = 7000;
const EXPLORER = 'https://testnet.zecblock.com/tx/';
const page = document.querySelector('#page');
const notice = document.querySelector('#notice');
let timer;

// ---------------------------------------------------------------- helpers

/** Builds an element. Text always goes in as text, so nothing from the chain becomes HTML. */
function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (name === 'value') node.value = value;
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

async function api(path, body) {
  const response = await fetch(path, body
    ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.error);
  return answer;
}

let noticeTimer;
function say(message, kind = '') {
  notice.textContent = message;
  notice.className = kind;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 7000);
}

/** Runs a slow action once, with its button disabled until it ends. */
async function run(button, busyText, action) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = busyText;
  try {
    return await action();
  } catch (error) {
    say(error.message, 'error');
    return null;
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

function taz(zat) {
  const value = BigInt(zat);
  const decimals = (value % 100000000n).toString().padStart(8, '0').replace(/0+$/, '');
  return `${value / 100000000n}${decimals ? `.${decimals}` : ''} TAZ`;
}
const date = (ms) => new Date(ms).toLocaleString(language(), { dateStyle: 'medium', timeStyle: 'short' });
const copyButton = (label, value) => el('button', { type: 'button', class: 'button quiet', onclick: async () => {
  await navigator.clipboard.writeText(value);
  say(text('copied'));
} }, label);

// ---------------------------------------------------------------- the ledger, shared by both pages

function pot(ledger) {
  const goal = BigInt(ledger.goal);
  const collected = BigInt(ledger.collected);
  const scale = collected > goal ? collected : goal;
  const height = (zat) => `${Number((BigInt(zat) * 10000n) / scale) / 100}%`;
  const gone = collected - BigInt(ledger.balance);
  let left = gone;
  const layers = ledger.entries.filter((entry) => entry.height !== null && ['contribution', 'other-income'].includes(entry.kind));
  // Money is spent from the top layer down, so the filled part is always what is left.
  const drawn = layers.toReversed().flatMap((entry) => {
    const amount = BigInt(entry.amount);
    const spent = left > amount ? amount : left > 0n ? left : 0n;
    left -= spent;
    return [spent > 0n && ['layer gone', spent], amount > spent && ['layer', amount - spent]].filter(Boolean);
  }).toReversed();
  const inner = el('div', { class: 'pot', role: 'img', 'aria-label': `${taz(collected)} / ${taz(goal)}` });
  for (const [kind, amount] of drawn) {
    const layer = el('div', { class: kind });
    layer.style.height = height(amount);
    inner.append(layer);
  }
  return el('div', { class: 'rim', 'data-goal': `${text('goal')} ${taz(goal)}` }, inner);
}

function overview(ledger) {
  const figure = (label, value) => [el('div', {}, el('dt', {}, label), el('dd', {}, value))];
  const paid = ledger.members.filter((member) => BigInt(member.given) > 0n).length;
  return el('section', { class: 'panel overview' }, pot(ledger), el('div', {},
    el('span', { class: `state ${ledger.state}` }, text(`state-${ledger.state}`)),
    el('p', { class: 'total' }, taz(ledger.balance)),
    el('p', { class: 'soft' }, text('in-the-pot')),
    el('dl', { class: 'figures' },
      figure(text('collected'), taz(ledger.collected)),
      figure(text('spent'), taz(ledger.spent)),
      BigInt(ledger.refunded) > 0n ? figure(text('refunded'), taz(ledger.refunded)) : null,
      figure(text('fees'), taz(ledger.fees)),
      figure(text('members-paid'), `${paid} / ${ledger.members.length}`),
      figure(text('deadline'), date(ledger.deadline)))));
}

function checks(ledger) {
  return el('section', { class: 'panel' }, el('h2', {}, text('checks')),
    el('ul', { class: 'checks' }, ledger.checks.map((check) => el('li', { class: check.ok ? '' : 'failed' },
      el('b', { 'aria-hidden': 'true' }, check.ok ? '✓' : '✗'),
      el('span', {}, text(`check-${check.id}`), check.ok ? '' : ` ${text('check-failed')}`)))),
    el('p', { class: 'soft small' }, text('checked-to'), ` ${ledger.height}`));
}

const WHAT = {
  contribution: (entry, who) => who(entry.member),
  'other-income': () => text('other-income'),
  expense: (entry) => entry.reason,
  refund: (entry, who) => `${text('refund-to')} ${who(entry.member)}`,
  fee: () => text('fee'),
  unexplained: (entry) => (entry.reason ? `${text('unexplained')}: ${entry.reason}` : text('unexplained')),
};

function movements(ledger, who, me) {
  const rows = ledger.entries.toReversed().map((entry) => {
    const incoming = ['contribution', 'other-income'].includes(entry.kind);
    return el('tr', { class: me && entry.member === me ? 'mine' : '' },
      el('td', {}, WHAT[entry.kind](entry, who)),
      el('td', { class: `number ${incoming ? 'in' : 'out'}` }, `${incoming ? '+' : '−'}${taz(entry.amount)}`),
      el('td', { class: 'small' }, el('a', { href: EXPLORER + entry.txid, target: '_blank', rel: 'noreferrer' },
        entry.height === null ? text('pending') : `${text('block')} ${entry.height}`)));
  });
  return el('section', { class: 'panel' }, el('h2', {}, text('movements')),
    rows.length === 0 ? el('p', { class: 'soft' }, text('no-movements')) : el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', {}, text('what')), el('th', { class: 'number' }, text('amount')), el('th', {}, text('on-chain')))),
      el('tbody', {}, rows))),
    el('p', { class: 'soft small' }, text('explorer-note')));
}

/** The frame of a fund page. Only the parts in it are redrawn, so a form keeps what is typed. */
function frame(subtitle, aside) {
  const part = () => el('div', { class: 'part' });
  const parts = { title: el('h1', {}, '…'), top: part(), left: part(), right: part() };
  parts.top.append(el('p', { class: 'soft', 'data-loading': true }, text('reading-chain')));
  page.replaceChildren(el('div', {}, parts.title, el('p', { class: 'soft' }, subtitle)), parts.top,
    el('div', { class: 'columns' }, el('div', { class: 'stack' }, aside, parts.left), parts.right));
  return parts;
}
const fill = (part, ...children) => part.replaceChildren(...children.filter(Boolean));

const alarm = (ledger) => (ledger.checks.some((check) => !check.ok)
  ? el('p', { class: 'panel alarm', role: 'alert' }, text('alarm')) : null);

/** Redraws the live part of a page until the reader goes elsewhere. */
function keepFresh(load, draw) {
  const here = location.hash;
  let drawn = '';
  const tick = async () => {
    try {
      const answer = await load();
      if (location.hash !== here) return;
      const next = JSON.stringify(answer);
      if (next !== drawn) draw(answer);
      drawn = next;
    } catch (error) {
      if (location.hash !== here) return;
      say(error.message, 'error');
      if (!drawn) page.querySelector('[data-loading]')?.replaceChildren(error.message);
    }
    timer = setTimeout(tick, REFRESH_MS);
  };
  return tick();
}

// ---------------------------------------------------------------- pages

async function homePage() {
  const { funds, demo } = await api('/api/funds');
  const open = el('form', { onsubmit: (event) => {
    event.preventDefault();
    const value = new FormData(event.target).get('pass').trim();
    location.hash = value.includes('#/pass/') ? value.slice(value.indexOf('#/pass/')) : `#/pass/${value}`;
  } }, el('label', {}, text('paste-pass'), el('input', { name: 'pass', required: true, autocomplete: 'off' })),
  el('div', {}, el('button', { class: 'button quiet' }, text('open-pass'))));

  page.replaceChildren(
    el('div', {}, el('h1', {}, text('headline')), el('p', { class: 'lead' }, text('lead'))),
    el('div', { class: 'columns' },
      el('section', { class: 'panel' }, el('h2', {}, text('new-fund')), fundForm(demo)),
      el('div', { class: 'stack' },
        el('section', { class: 'panel' }, el('h2', {}, text('my-funds')),
          funds.length === 0 ? el('p', { class: 'soft' }, text('no-funds')) : el('ul', { class: 'funds' }, funds.map((fund) =>
            el('li', {}, el('a', { href: `#/fund/${fund.id}` }, el('strong', {}, fund.title), el('span', { class: 'number' }, taz(fund.goal))))))),
        el('section', { class: 'panel' }, el('h2', {}, text('i-am-a-member')), open))));
}

function fundForm(demo) {
  const people = el('div', { class: 'stack' });
  const addPerson = (name = '', refundAddress = '') => {
    const row = el('div', { class: 'person' },
      el('input', { 'data-name': true, required: true, maxlength: 40, placeholder: text('name'), 'aria-label': text('name'), value: name }),
      el('input', { 'data-refund': true, required: true, placeholder: text('refund-address'), 'aria-label': text('refund-address'), value: refundAddress, autocomplete: 'off' }),
      el('button', { type: 'button', class: 'button quiet', 'aria-label': text('remove'), onclick: () => row.remove() }, '×'));
    people.append(row);
  };
  addPerson();
  addPerson();
  const submit = el('button', { class: 'button' }, text('create'));
  const soon = new Date(Date.now() + 7 * 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return el('form', { onsubmit: async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const created = await run(submit, text('creating'), () => api('/api/funds', {
      title: data.get('title'), goal: data.get('goal'), deadline: new Date(data.get('deadline')).getTime(),
      members: [...people.children].map((row) => ({
        name: row.querySelector('[data-name]').value, refundAddress: row.querySelector('[data-refund]').value,
      })),
    }));
    if (created) location.hash = `#/fund/${created.id}`;
  } },
  el('label', {}, text('title'), el('input', { name: 'title', required: true, maxlength: 80, placeholder: text('title-example') })),
  el('label', {}, text('goal-taz'), el('input', { name: 'goal', required: true, inputmode: 'decimal', placeholder: '0.01' })),
  el('label', {}, text('deadline'), el('input', { name: 'deadline', type: 'datetime-local', required: true, value: soon })),
  el('div', { class: 'stack' }, el('strong', {}, text('members')), el('p', { class: 'soft small' }, text('refund-why')), people),
  el('div', { class: 'row' },
    el('button', { type: 'button', class: 'button quiet', onclick: () => addPerson() }, text('add-member')),
    demo && el('button', { type: 'button', class: 'button quiet', onclick: (event) => run(event.target, text('loading'), async () => {
      const accounts = await api('/api/demo');
      people.replaceChildren();
      ['Aigerim', 'Daniyar', 'Madina'].forEach((name, index) => addPerson(name, accounts[index].address));
    }) }, text('demo-members'))),
  el('div', {}, submit));
}

async function fundPage(id) {
  const actions = el('div', { class: 'part' });
  const parts = frame(text('organizer-view'), actions);
  let state;
  const draw = ({ ledger, names, pass }) => {
    parts.title.textContent = ledger.title;
    const who = (member) => names[member - 1] ?? `${text('member')} ${member}`;
    if (state !== ledger.state) {
      fill(actions, actionPanel(id, ledger, draw));
      state = ledger.state;
    }
    fill(parts.top, alarm(ledger), overview(ledger));
    fill(parts.left, memberList(ledger, names, pass));
    fill(parts.right, movements(ledger, who), checks(ledger));
  };
  await keepFresh(() => api('/api/fund', { id }), draw);
}

function actionPanel(id, ledger, draw) {
  if (ledger.state === 'funded') {
    const button = el('button', { class: 'button' }, text('send'));
    return el('section', { class: 'panel' }, el('h2', {}, text('new-expense')), el('form', { onsubmit: async (event) => {
      event.preventDefault();
      const form = event.target;
      const { to, amount, reason } = Object.fromEntries(new FormData(form));
      if (!confirm(`${text('confirm-send')} ${amount} TAZ — ${reason}`)) return;
      const sent = await run(button, text('sending'), () => api('/api/expense', { id, to, amount, reason }));
      if (!sent) return;
      form.reset();
      say(text('sent'));
      draw(sent.fund);
    } },
    el('label', {}, text('recipient'), el('input', { name: 'to', required: true, autocomplete: 'off', placeholder: 'utest1…' })),
    el('label', {}, text('amount-taz'), el('input', { name: 'amount', required: true, inputmode: 'decimal' })),
    el('label', {}, text('reason'), el('input', { name: 'reason', required: true, maxlength: 200, placeholder: text('reason-example') })),
    el('p', { class: 'soft small' }, text('reason-note')), el('div', {}, button)));
  }
  if (ledger.state === 'missed' && BigInt(ledger.collected) > 0n) {
    const button = el('button', { type: 'button', class: 'button', onclick: async () => {
      if (!confirm(text('confirm-refund'))) return;
      const sent = await run(button, text('sending'), () => api('/api/refund', { id }));
      if (sent) { say(text('sent')); draw(sent.fund); }
    } }, text('refund-all'));
    return el('section', { class: 'panel' }, el('h2', {}, text('goal-missed')), el('p', {}, text('goal-missed-note')), el('p', {}, button));
  }
  return null;
}

function memberList(ledger, names, pass) {
  const status = ({ given, pending }) => {
    if (BigInt(given) > 0n) return taz(given);
    return BigInt(pending) > 0n ? text('pending') : text('not-paid');
  };
  const rows = ledger.members.map((member) => {
    const link = `${location.origin}/#/pass/${pass}/${member.member}`;
    return el('tr', {},
      el('td', {}, el('strong', {}, names[member.member - 1])),
      el('td', { class: 'number' }, status(member)),
      el('td', {}, el('div', { class: 'row' }, copyButton(text('copy-link'), link),
        el('a', { href: link, target: '_blank' }, text('open')))));
  });
  return el('section', { class: 'panel' }, el('h2', {}, text('members')), el('p', { class: 'soft small' }, text('links-note')),
    el('div', { class: 'scroll' }, el('table', {}, el('tbody', {}, rows))));
}

async function memberPage(pass, memberText) {
  const me = Number(memberText) || null;
  const pay = el('div', { class: 'part' });
  const parts = frame(text('member-view'), pay);
  let ready = false;
  const who = (member) => (member === me ? text('you') : `${text('member')} ${member}`);
  await keepFresh(() => api('/api/view', { pass }), ({ ledger, addresses }) => {
    parts.title.textContent = ledger.title;
    if (!ready && me && addresses[me - 1]) payPanel(addresses[me - 1], ledger, me).then((panel) => pay.append(panel), (error) => say(error.message, 'error'));
    ready = true;
    pay.hidden = ledger.state !== 'open';
    fill(parts.top, alarm(ledger), overview(ledger));
    fill(parts.left, checks(ledger), auditPanel(pass));
    fill(parts.right, movements(ledger, who, me));
  });
}

async function payPanel(address, ledger, me) {
  const { demo } = await api('/api/funds');
  const share = (BigInt(ledger.goal) + BigInt(ledger.members.length) - 1n) / BigInt(ledger.members.length);
  const amount = el('input', { inputmode: 'decimal', value: taz(share).replace(' TAZ', ''), name: 'amount' });
  const qr = el('img', { class: 'qr', alt: text('qr-alt') });
  const wallet = el('a', { class: 'button' }, text('open-wallet'));
  const refresh = async () => {
    const valid = /^\d+([.,]\d{1,8})?$/.test(amount.value.trim());
    const uri = `zcash:${address}${valid ? `?amount=${amount.value.trim().replace(',', '.')}` : ''}`;
    wallet.href = uri;
    const { svg } = await api('/api/qr', { text: uri });
    qr.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  };
  amount.addEventListener('input', () => refresh().catch((error) => say(error.message, 'error')));
  await refresh();
  const demoButton = demo && me <= 3 && el('button', { type: 'button', class: 'button quiet', onclick: async (event) => {
    const paid = await run(event.target, text('sending'), () => api('/api/demo/pay', { account: me - 1, address, amount: amount.value }));
    if (paid) say(text('sent'));
  } }, text('demo-pay'));
  return el('section', { class: 'panel' }, el('h2', {}, text('contribute')), el('div', { class: 'row' }, qr, el('div', { class: 'stack' },
    el('label', {}, text('amount-taz'), amount), el('div', { class: 'row' }, wallet, copyButton(text('copy-address'), address), demoButton || null))),
  el('p', { class: 'soft small' }, text('contribute-note')));
}

const auditPanel = (pass) => el('section', { class: 'panel' }, el('h2', {}, text('trust-nobody')), el('p', {}, text('audit-note')),
  el('div', { class: 'row' }, copyButton(text('copy-command'), `npm run audit -- ${pass}`)));

// ---------------------------------------------------------------- routing

async function show() {
  clearTimeout(timer);
  const [, name, value, extra] = location.hash.split('/');
  for (const button of document.querySelectorAll('[data-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language()));
  }
  document.documentElement.lang = language();
  try {
    if (name === 'fund') await fundPage(value);
    else if (name === 'pass') await memberPage(value, extra);
    else await homePage();
  } catch (error) {
    say(error.message, 'error');
  }
}

for (const button of document.querySelectorAll('[data-language]')) {
  button.addEventListener('click', () => { setLanguage(button.dataset.language); show(); });
}
window.addEventListener('hashchange', show);
show();
