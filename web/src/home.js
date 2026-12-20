import dishonest from '../../samples/dishonest.pass?raw';
import honest from '../../samples/honest.pass?raw';
import refunded from '../../samples/refunded.pass?raw';
import { FundError, decodeKey, decodePass } from '../../lib/fund.mjs';
import { pot } from './parts.js';
import { forgetFund, savedFunds } from './store.js';
import { ask, el, say, taz } from './ui.js';
import { explain, text } from './words.js';

const EXAMPLES = { honest, refunded, dishonest };

export function homePage(page) {
  const kettle = pot();
  kettle.update({ goal: 10n, collected: 8n, balance: 8n });
  page.replaceChildren(
    el('section', { class: 'table hero' }, el('div', { class: 'table-inside' },
      el('div', { class: 'words' }, el('h1', {}, text('headline')), el('p', { class: 'lead' }, text('lead')),
        el('p', {}, el('a', { class: 'button big', href: '#/new' }, text('start-fund'))),
        el('p', {}, text('no-sign-up'))), kettle.node)),
    yourFunds(page),
    el('section', { class: 'plain' }, el('h2', {}, text('how')), el('ol', { class: 'steps' },
      [1, 2, 3].map((step) => el('li', {}, el('h3', {}, text(`how-${step}`)), el('p', {}, text(`how-${step}-more`)))))),
    el('section', { class: 'plain' }, el('h2', {}, text('examples')), el('p', { class: 'soft' }, text('examples-note')),
      el('ul', { class: 'funds' }, Object.entries(EXAMPLES).map(([kind, pass]) => el('li', {},
        el('a', { href: `#/fund/${pass.trim()}` }, decodePass(pass).title), el('span', {}, text(`example-${kind}`)))))),
    el('section', { class: 'plain' }, el('h2', {}, text('who-sees')), el('dl', { class: 'sees' },
      ['members', 'organizer', 'others', 'site'].map((who) => el('div', {},
        el('dt', {}, text(`sees-${who}`)), el('dd', {}, text(`sees-${who}-more`)))))));
}

function yourFunds(page) {
  const funds = savedFunds();
  const forget = async (fund) => {
    const agreed = await ask({ title: text('forget-title'), lines: [fund.title, text(`forget-${fund.role}`)], yes: text('remove') });
    if (!agreed) return;
    forgetFund(fund);
    homePage(page);
  };
  const row = (fund) => el('li', {}, el('a', { href: fund.route }, fund.title),
    el('span', {}, text(`role-${fund.role}`),
      fund.ledger && `. ${taz(fund.ledger.collected)} ${text('of-goal')} ${taz(fund.ledger.goal)}`),
    el('button', { type: 'button', class: 'small-link', onclick: () => forget(fund) }, text('forget')));
  return el('section', { class: 'plain' },
    funds.length > 0 && [el('h2', {}, text('your-funds')), el('p', { class: 'soft' }, text('your-funds-note')),
      el('ul', { class: 'funds' }, funds.map(row))],
    pasteForm());
}

function pasteForm() {
  const open = (event) => {
    event.preventDefault();
    const link = String(new FormData(event.target).get('link')).trim();
    try {
      location.hash = routeOf(link);
    } catch (error) {
      say(explain(error), true);
    }
  };
  return el('form', { class: 'paste', onsubmit: open }, el('label', {}, text('have-link'),
    el('input', { name: 'link', required: true, autocomplete: 'off', spellcheck: 'false' })),
  el('button', { class: 'button quiet' }, text('open-link')));
}

/** Accepts a whole link, what follows the # in it, or a bare key or pass. */
function routeOf(link) {
  const [, kind, code, member] = /#\/(fund|control)\/([^/\s]+)(?:\/(\d+))?/.exec(link) ?? [];
  if (kind === 'control' || link.startsWith('ck1.')) {
    decodeKey(code ?? link);
    return `#/control/${code ?? link}`;
  }
  if (kind !== 'fund' && !link.startsWith('cp1.')) throw new FundError('This is not a Common Pot link, or a part of it is missing');
  decodePass(code ?? link);
  return `#/fund/${code ?? link}${member ? `/${member}` : ''}`;
}
