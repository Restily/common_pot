// The organizer's page. Its link holds the recovery phrase of the fund, so it can spend.
import { FundError, checkExpense, checkSettled, decodeKey, encodePass, owedRefunds, planRefunds, readLedger, termsOf } from '../../lib/fund.mjs';
import { watchWallet } from './live.js';
import { alarm, checks, fundHeader, payments } from './parts.js';
import { fundId, saveFund, savedFund, updateFund } from './store.js';
import { ask, copy, copyButton, el, fill, fillOnChange, run, say, taz } from './ui.js';
import { text } from './words.js';

export function organizerPage(page, code) {
  const fund = decodeKey(code);
  const key = { id: fundId(fund.members.map((member) => member.address)), role: 'organizer' };
  const saved = savedFund(key);
  // A link opened on a new device was saved somewhere already.
  saveFund({ ...key, title: fund.title, route: `#/control/${code}`, kept: saved?.kept ?? true });
  fund.viewingKey = saved?.viewingKey;

  const header = fundHeader(fund.title);
  const warning = el('div');
  const action = el('div');
  const members = el('div');
  const list = el('div');
  const adds = checks();
  const who = (member) => fund.members[member - 1]?.name ?? `${text('member')} ${member}`;
  const control = el('section', { class: 'control' }, el('h2', {}, text('control')), el('p', { class: 'soft' }, text('keep-link-more')),
    copyButton(text('copy-control'), location.href));
  control.hidden = saved?.kept === false;
  page.replaceChildren(header.node, control.hidden ? keepLink(key, control) : '', warning,
    el('div', { class: 'two plain' }, el('div', { class: 'stack' }, action, members), el('div', { class: 'stack' }, list, adds.node, control)));

  let shown; // The state the action was drawn for. A form is not redrawn while someone types in it.
  const draw = (ledger, live) => {
    header.update(ledger, Boolean(live));
    fill(warning, alarm(ledger));
    fillOnChange(list, ledger.entries, () => payments(ledger, who));
    if (fund.viewingKey) fillOnChange(members, ledger.members, () => memberList(fund, ledger));
    adds.update(ledger);
    const refunding = owedRefunds(ledger).map(({ member }) => member).join();
    if (live && shown !== ledger.state + refunding) {
      shown = ledger.state + refunding;
      fill(action, actionPanel(ledger, { watch, fund, key, who, returnTo: live.returnTo }));
    }
  };
  if (saved?.ledger) draw(saved.ledger);

  const watch = watchWallet({
    key: { phrase: fund.phrase, birthday: fund.birthday },
    look: async (wallet, height) => {
      fund.viewingKey ??= await wallet.viewingKey();
      const terms = termsOf(fund);
      const ledger = { height, readAt: Date.now(), ...readLedger(terms, await wallet.transactions(terms.addresses)) };
      return { ledger, returnTo: await returnAddresses(wallet, ledger) };
    },
    onNews: ({ ledger, returnTo }) => {
      updateFund(key, { ledger, viewingKey: fund.viewingKey });
      draw(ledger, { returnTo });
    },
    onTrouble: header.trouble,
  });
  return watch.stop;
}

/** Where to send refunds: the addresses members left in their payments, if they are usable. */
async function returnAddresses(wallet, ledger) {
  const addresses = new Map();
  for (const { member, returnTo } of owedRefunds(ledger)) {
    if (returnTo && await wallet.isShieldedAddress(returnTo)) addresses.set(member, returnTo);
  }
  return addresses;
}

function keepLink(key, control) {
  const panel = el('section', { class: 'notice-strip' }, el('div', {}, el('h2', {}, text('keep-link')), el('p', {}, text('keep-link-more')),
    el('div', { class: 'row' }, copyButton(text('copy-control'), location.href, ''),
      el('button', { type: 'button', class: 'button quiet', onclick: () => {
        updateFund(key, { kept: true });
        panel.remove();
        control.hidden = false;
      } }, text('link-kept')))));
  return panel;
}

function memberList(fund, ledger) {
  const pass = encodePass(termsOf(fund));
  const status = ({ given, pending, refunded }) => {
    if (refunded > 0n) return `${text('got-back')} ${taz(refunded)}`;
    if (given > 0n) return `${text('paid')} ${taz(given)}`;
    return pending > 0n ? `${taz(pending)} ${text('pending')}` : text('not-paid');
  };
  const row = (member) => {
    const { name } = fund.members[member.member - 1];
    const route = `#/fund/${pass}/${member.member}`;
    const link = location.origin + location.pathname + route;
    const send = navigator.share && matchMedia('(pointer: coarse)').matches
      ? el('button', { type: 'button', class: 'button quiet', onclick: () => navigator.share({ title: fund.title, url: link }).catch((error) => {
        if (error.name !== 'AbortError') copy(link);
      }) }, text('send-link'))
      : null;
    return el('li', { class: member.given > 0n ? 'has-paid' : '' }, el('span', { class: 'who' }, name), el('span', { class: 'soft' }, status(member)),
      el('span', { class: 'row tight' }, copyButton(text('copy-link'), link), send, el('a', { href: route }, text('open-member'))));
  };
  return el('section', {}, el('h2', {}, text('members')), el('p', { class: 'soft' }, text('members-note')),
    el('ul', { class: 'members' }, ledger.members.map(row)));
}

// ---------------------------------------------------------------- paying out

function actionPanel(ledger, context) {
  if (ledger.state === 'funded') return spendForm(context);
  return owedRefunds(ledger).length > 0 && refundForm(ledger, context);
}

/** Sends what `plan` returns for the newest state of the chain. One payment at a time. */
function payOut({ watch, key }, plan) {
  return navigator.locks.request(`common-pot-${key.id}`, { ifAvailable: true }, (lock) => {
    if (!lock) throw new FundError('The last payment is not in a block yet. Wait a minute and try again');
    return watch.use(async (wallet, { ledger }) => {
      checkSettled(savedFund(key)?.lastPayment, ledger);
      const payments = await plan(wallet, ledger);
      const txid = await wallet.send(payments);
      updateFund(key, { lastPayment: { txid, height: ledger.height } });
      return txid;
    });
  });
}

function spendForm(context) {
  const button = el('button', { class: 'button' }, text('pay'));
  const submit = async (event) => {
    event.preventDefault();
    const form = event.target;
    const { to, amount, reason } = Object.fromEntries(new FormData(form));
    const agreed = await ask({
      title: text('confirm-pay'), lines: [`${amount.trim()} TAZ: ${reason.trim()}`, text('confirm-once')], yes: text('pay'),
    });
    if (!agreed) return;
    const sent = await run(button, text('sending'), () => payOut(context, async (wallet, ledger) => {
      const expense = checkExpense(ledger, { amount, reason });
      const address = to.trim();
      if (!await wallet.isShieldedAddress(address)) throw Object.assign(new Error('address'), { code: 'BAD_ADDRESS' });
      return [{ to: address, ...expense }];
    }), 'send-unclear');
    if (!sent) return;
    form.reset();
    say(text('sent'));
    context.watch.refresh().catch(() => {});
  };
  return el('section', { class: 'sheet-box' }, el('h2', {}, text('spend')), el('form', { class: 'sheet', onsubmit: submit },
    el('label', {}, text('spend-for'), el('input', { name: 'reason', required: true, minlength: 3, maxlength: 200, autocomplete: 'off', placeholder: text('spend-for-example') })),
    el('label', {}, text('spend-amount'), el('input', { name: 'amount', required: true, inputmode: 'decimal', autocomplete: 'off' })),
    el('label', {}, text('spend-to'), el('input', { name: 'to', required: true, autocomplete: 'off', spellcheck: 'false', placeholder: 'utest1…' })),
    el('p', { class: 'soft' }, text('spend-note')), el('div', {}, button)));
}

function refundForm(ledger, context) {
  const missing = owedRefunds(ledger).filter(({ member }) => !context.returnTo.has(member));
  const fields = missing.map(({ member }) => [member, el('input', { autocomplete: 'off', spellcheck: 'false', placeholder: 'utest1…' })]);
  const button = el('button', { class: 'button' }, text('refund-button'));
  const submit = async (event) => {
    event.preventDefault();
    if (!await ask({ title: text('refund'), lines: [text('refund-more'), text('confirm-once')], yes: text('refund-button') })) return;
    const sent = await run(button, text('sending'), () => payOut(context, async (wallet, latest) => {
      const returnTo = await returnAddresses(wallet, latest);
      for (const [member, field] of fields) {
        const address = field.value.trim();
        if (!address) continue;
        if (!await wallet.isShieldedAddress(address)) throw Object.assign(new Error('address'), { code: 'BAD_ADDRESS' });
        returnTo.set(member, address);
      }
      return planRefunds(latest, returnTo);
    }), 'send-unclear');
    if (!sent) return;
    say(text('refund-wait'));
    context.watch.refresh().catch(() => {});
  };
  return el('section', { class: 'sheet-box' }, el('h2', {}, text('refund')), el('p', {}, text('refund-more')), el('form', { class: 'sheet', onsubmit: submit },
    missing.length > 0 && el('p', {}, text('refund-missing')),
    fields.map(([member, field]) => el('label', {}, context.who(member), field)), el('div', {}, button)));
}
