import { checkNewFund, encodeKey, parseAmount, readLedger, shareOf, termsOf } from '../../lib/fund.mjs';
import { fundId, saveFund } from './store.js';
import { el, fill, run, taz } from './ui.js';
import { openWallet } from './wallets.js';
import { text } from './words.js';

const DAY = 86_400_000;
/** The value a datetime-local field takes, in the reader's own time zone. */
const local = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function createPage(page) {
  const people = el('div', { class: 'people' });
  const share = el('p', { class: 'share', 'aria-live': 'polite' });
  const goal = el('input', { name: 'goal', required: true, inputmode: 'decimal', autocomplete: 'off', placeholder: '0.05' });
  const deadline = el('input', { name: 'deadline', type: 'datetime-local', required: true, value: local(Date.now() + 7 * DAY) });
  const submit = el('button', { class: 'button big' }, text('create'));

  const showShare = () => {
    try {
      fill(share, el('strong', {}, taz(shareOf(parseAmount(goal.value), people.children.length))), ` ${text('each')}`);
    } catch {
      fill(share);
    }
  };
  const addPerson = (focus) => {
    const input = el('input', { required: true, maxlength: 40, placeholder: text('name'), 'aria-label': text('name'), autocomplete: 'off', onkeydown: (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      const next = event.target.parentElement.nextElementSibling?.querySelector('input');
      if (next) next.focus();
      else if (event.target.value.trim()) addPerson(true);
    } });
    const row = el('div', { class: 'person' }, input, el('button', { type: 'button', class: 'small-link', onclick: () => {
      if (people.children.length > 2) row.remove();
      else input.value = '';
      showShare();
    } }, text('remove')));
    people.append(row);
    if (focus) input.focus();
    showShare();
  };
  goal.addEventListener('input', showShare);

  const create = (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    run(submit, text('creating'), async () => {
      const terms = checkNewFund({
        title: data.get('title'),
        goal: data.get('goal'),
        deadline: new Date(data.get('deadline')).getTime(),
        members: [...people.querySelectorAll('input')].map((input) => ({ name: input.value })),
      });
      location.hash = await makeFund(terms);
    });
  };
  const until = (label, days) => el('button', { type: 'button', class: 'button quiet', onclick: () => {
    deadline.value = local(Date.now() + days * DAY);
  } }, text(label));

  addPerson();
  addPerson();
  addPerson();
  page.replaceChildren(el('section', { class: 'plain narrow' }, el('h1', {}, text('start-fund')), el('form', { class: 'sheet', onsubmit: create },
    el('label', {}, text('new-title'), el('input', { name: 'title', required: true, minlength: 3, maxlength: 80, autocomplete: 'off', placeholder: text('new-title-example') })),
    el('label', {}, text('new-goal'), goal),
    el('div', {}, el('label', {}, text('new-deadline'), deadline),
      el('div', { class: 'row tight' }, until('in-a-day', 1), until('in-a-week', 7), until('in-a-month', 30))),
    el('fieldset', {}, el('legend', {}, text('new-members')), people,
      el('button', { type: 'button', class: 'button quiet', onclick: () => addPerson(true) }, text('add-member')),
      el('p', { class: 'soft' }, text('names-note'))),
    share, el('div', {}, submit))));
  page.querySelector('input').focus();
}

/** Makes the wallet of a fund in this browser and returns the route of its organizer's page. */
async function makeFund(terms) {
  const wallet = await openWallet();
  try {
    const { phrase, birthday } = wallet.key;
    const members = [];
    for (const { name } of terms.members) members.push({ name, address: await wallet.newAddress() });
    const fund = { ...terms, phrase, birthday, members, viewingKey: await wallet.viewingKey() };
    const route = `#/control/${encodeKey(fund)}`;
    saveFund({
      id: fundId(members.map((member) => member.address)), role: 'organizer', title: fund.title, route, kept: false,
      viewingKey: fund.viewingKey, ledger: { height: birthday, readAt: Date.now(), ...readLedger(termsOf(fund), []) },
    });
    return route;
  } finally {
    wallet.close();
  }
}
