// The rules of a fund, with no network and no keys: what a fund is, what its transactions
// mean, and what an auditor checks. The organizer's server, the member's page and the
// command-line auditor all use this one file, so they cannot disagree about the result.

export const ZAT_PER_ZEC = 100_000_000n;
export const MAX_MEMBERS = 50;
const MAX_MEMO_BYTES = 512;
const EXPENSE = 'Expense: ';
const REFUND = /^Refund (\d{1,2}): /;

export class FundError extends Error {}
const refuse = (message) => { throw new FundError(message); };

// ---------------------------------------------------------------- amounts

export function parseAmount(text) {
  const match = /^(\d{1,8})(?:[.,](\d{1,8}))?$/.exec(String(text).trim());
  if (!match) refuse('Enter an amount such as 0.25, with at most 8 decimals');
  const zat = BigInt(match[1]) * ZAT_PER_ZEC + BigInt((match[2] ?? '').padEnd(8, '0'));
  if (zat === 0n) refuse('The amount must be more than zero');
  return zat;
}

export function formatAmount(zat) {
  const value = BigInt(zat);
  const size = value < 0n ? -value : value;
  const decimals = (size % ZAT_PER_ZEC).toString().padStart(8, '0').replace(/0+$/, '');
  return `${value < 0n ? '-' : ''}${size / ZAT_PER_ZEC}${decimals ? `.${decimals}` : ''}`;
}

// ---------------------------------------------------------------- memos

const fitsMemo = (memo) => new TextEncoder().encode(memo).length <= MAX_MEMO_BYTES;

export function expenseMemo(reason) {
  const text = String(reason ?? '').trim().replace(/\s+/g, ' ');
  if (text.length < 3) refuse('Say what the money is for');
  const memo = EXPENSE + text;
  if (!fitsMemo(memo)) refuse('The reason is too long for a Zcash memo (512 bytes)');
  return memo;
}

export const refundMemo = (member) => `Refund ${member}: the goal was not reached`;

// ---------------------------------------------------------------- the pass

/** The public terms of a fund. Names are left out: members see amounts, not who gave them. */
export function termsOf(fund) {
  return {
    title: fund.title,
    goal: String(fund.goal),
    deadline: fund.deadline,
    birthday: fund.birthday,
    viewingKey: fund.viewingKey,
    addresses: fund.members.map((member) => member.address),
  };
}

/** Everything a member needs to check the fund on their own computer, as one string. */
export function encodePass(terms) {
  return `cp1.${Buffer.from(JSON.stringify(terms), 'utf8').toString('base64url')}`;
}

export function decodePass(pass) {
  let terms;
  try {
    const [version, body] = String(pass).trim().split('.');
    if (version !== 'cp1') throw new Error('version');
    terms = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    refuse('This is not a Common Pot pass');
  }
  const valid = typeof terms?.title === 'string' && /^\d{1,17}$/.test(terms.goal)
    && Number.isSafeInteger(terms.deadline) && Number.isSafeInteger(terms.birthday)
    && typeof terms.viewingKey === 'string' && terms.viewingKey.startsWith('uviewtest1')
    && Array.isArray(terms.addresses) && terms.addresses.length <= MAX_MEMBERS
    && terms.addresses.every((address) => typeof address === 'string');
  if (!valid) refuse('This Common Pot pass is damaged');
  return terms;
}

export function paymentLink({ address, amount, label }) {
  const query = [amount && `amount=${formatAmount(amount)}`, label && `label=${encodeURIComponent(label)}`];
  const text = query.filter(Boolean).join('&');
  return `zcash:${address}${text ? `?${text}` : ''}`;
}

// ---------------------------------------------------------------- creating a fund

export function checkNewFund({ title, goal, deadline, members }, now = Date.now()) {
  const name = String(title ?? '').trim();
  if (name.length < 3 || name.length > 80) refuse('The name of the fund needs 3 to 80 characters');
  const end = Number(deadline);
  if (!Number.isSafeInteger(end) || end <= now) refuse('The deadline must be in the future');
  if (!Array.isArray(members) || members.length < 2 || members.length > MAX_MEMBERS) {
    refuse(`A fund needs 2 to ${MAX_MEMBERS} members`);
  }
  const list = members.map((member, index) => {
    const memberName = String(member?.name ?? '').trim().slice(0, 40);
    if (!memberName) refuse(`Member ${index + 1} has no name`);
    const refundAddress = String(member?.refundAddress ?? '').trim();
    if (!refundAddress) refuse(`${memberName} has no refund address`);
    return { name: memberName, refundAddress };
  });
  return { title: name, goal: parseAmount(goal), deadline: end, members: list };
}

// ---------------------------------------------------------------- the ledger

const sum = (items, pick = (item) => item.amount) => items.reduce((total, item) => total + pick(item), 0n);

/**
 * Turns the transactions a viewing key shows into contributions, expenses and refunds, and
 * checks them against the terms. `transactions` is what chain.mjs returns, in any order.
 */
export function readLedger(terms, transactions, now = Date.now()) {
  const entries = [];
  const alive = transactions.filter((tx) => !tx.expired);
  const ordered = [...alive].sort((a, b) => (a.height ?? Infinity) - (b.height ?? Infinity));
  for (const tx of ordered) entries.push(...(tx.spent > 0n ? readSpend(tx) : readIncome(tx, terms)));

  const income = entries.filter((entry) => entry.kind === 'contribution' || entry.kind === 'other-income');
  const settled = income.filter((entry) => entry.height !== null);
  const onTime = settled.filter((entry) => entry.time * 1000 <= terms.deadline);
  const goal = BigInt(terms.goal);
  const collected = sum(settled);
  const expenses = entries.filter((entry) => entry.kind === 'expense');
  const refunds = entries.filter((entry) => entry.kind === 'refund');
  const unexplained = entries.filter((entry) => entry.kind === 'unexplained');
  const fees = sum(entries.filter((entry) => entry.kind === 'fee'));
  const balance = sum(alive, (tx) => (tx.height !== null || tx.spent > 0n ? tx.delta : 0n));

  const members = terms.addresses.map((address, index) => {
    const given = settled.filter((entry) => entry.member === index + 1);
    return {
      member: index + 1,
      address,
      given: sum(given),
      pending: sum(income.filter((entry) => entry.member === index + 1 && entry.height === null)),
      refunded: sum(refunds.filter((entry) => entry.member === index + 1)),
    };
  });

  const reachedAt = whenReached(onTime, goal);
  const state = fundState({ reached: reachedAt !== null, late: now > terms.deadline, members });
  const ledger = {
    title: terms.title, goal, deadline: terms.deadline, state, collected, balance, fees,
    spent: sum(expenses) + sum(unexplained), refunded: sum(refunds), members, entries,
  };
  return { ...ledger, checks: runChecks(ledger, { expenses, refunds, unexplained, reachedAt }) };
}

function fundState({ reached, late, members }) {
  if (reached) return 'funded';
  if (!late) return 'open';
  const paid = members.filter((member) => member.given > 0n);
  return paid.length > 0 && paid.every((member) => member.refunded > 0n) ? 'refunded' : 'missed';
}

/** The block in which the contributions that came in time first covered the goal. */
function whenReached(onTime, goal) {
  let total = 0n;
  for (const entry of onTime) {
    total += entry.amount;
    if (total >= goal) return entry.height;
  }
  return null;
}

const entryOf = (tx, fields) => ({ txid: tx.txid, height: tx.height, time: tx.time, ...fields });

function readIncome(tx, terms) {
  return tx.outputs.filter((output) => output.incoming && output.value > 0n).map((output) => {
    const member = terms.addresses.indexOf(output.address) + 1;
    return entryOf(tx, member
      ? { kind: 'contribution', member, amount: output.value }
      : { kind: 'other-income', member: null, amount: output.value });
  });
}

function readSpend(tx) {
  const entries = [];
  for (const output of tx.outputs.filter((item) => !item.incoming && !item.change && item.value > 0n)) {
    const refund = REFUND.exec(output.memo ?? '');
    if (refund) {
      entries.push(entryOf(tx, { kind: 'refund', member: Number(refund[1]), amount: output.value }));
    } else if (output.memo?.startsWith(EXPENSE)) {
      entries.push(entryOf(tx, { kind: 'expense', amount: output.value, reason: output.memo.slice(EXPENSE.length) }));
    } else {
      entries.push(entryOf(tx, { kind: 'unexplained', amount: output.value, reason: output.memo }));
    }
  }
  if (tx.fee) entries.push(entryOf(tx, { kind: 'fee', amount: tx.fee }));
  // What left the fund is known from its own notes, even when the sender hid the outputs.
  const hidden = -tx.delta - sum(entries);
  if (hidden !== 0n) entries.push(entryOf(tx, { kind: 'unexplained', amount: hidden, reason: null }));
  return entries;
}

function runChecks(ledger, { expenses, refunds, unexplained, reachedAt }) {
  const paidOut = ledger.spent + ledger.refunded + ledger.fees;
  const early = expenses.filter((entry) => reachedAt === null || (entry.height !== null && entry.height < reachedAt));
  const overpaid = ledger.members.filter((member) => member.refunded > member.given);
  const strangers = refunds.filter((entry) => entry.member > ledger.members.length || entry.member < 1);
  return [
    { id: 'balance', ok: ledger.collected - paidOut === ledger.balance },
    { id: 'explained', ok: unexplained.length === 0 },
    { id: 'goal-first', ok: early.length === 0 },
    { id: 'refunds', ok: overpaid.length === 0 && strangers.length === 0 },
  ];
}

// ---------------------------------------------------------------- refunds

/** The ZIP-317 fee: 5000 zatoshi for each action, and a transaction has at least two. */
export function refundFee(payments, notes) {
  return 5000n * BigInt(Math.max(2, payments + 1, notes));
}

/** Splits what is left among the members who paid, in proportion to what each one gave. */
export function planRefunds(ledger, fund) {
  if (ledger.state !== 'missed') refuse('Refunds open when the deadline has passed without reaching the goal');
  if (ledger.refunded > 0n) refuse('The refunds of this fund have already been sent');
  const owed = ledger.members.filter((member) => member.given > 0n);
  if (owed.length === 0) refuse('Nobody has contributed, so there is nothing to refund');
  const notes = ledger.entries.filter((entry) => entry.kind === 'contribution' && entry.height !== null).length;
  const given = sum(owed, (member) => member.given);
  const available = given - refundFee(owed.length, notes);
  const payments = owed.map(({ member, given: part }) => ({
    to: fund.members[member - 1].refundAddress,
    amount: available > 0n ? (part * available) / given : 0n,
    memo: refundMemo(member),
  }));
  if (payments.some((payment) => payment.amount <= 0n)) refuse('The contributions are too small to cover the network fee');
  return payments;
}

export function checkExpense(ledger, { amount, reason }) {
  if (ledger.state !== 'funded') refuse('The fund can spend only after the goal is reached');
  const zat = parseAmount(amount);
  if (zat > ledger.balance) refuse(`The fund holds only ${formatAmount(ledger.balance)} TAZ`);
  return { amount: zat, memo: expenseMemo(reason) };
}

// The SDK lets a transaction expire 80 blocks after it was made. Until then it may be mined.
const EXPIRY_BLOCKS = 85;

/**
 * Refuses a new payment while the last one is not in a block. A wallet rebuilt from the chain
 * after a restart does not know about it, and would offer the same money again.
 */
export function checkSettled(payment, ledger) {
  if (!payment || ledger.height > payment.height + EXPIRY_BLOCKS) return;
  const mined = ledger.entries.some((entry) => entry.txid === payment.txid && entry.height !== null);
  if (!mined) refuse('The last payment is not in a block yet. Wait a minute and try again');
}
