import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkExpense, checkNewFund, checkSettled, decodeKey, decodePass, encodeKey, encodePass, expenseMemo, formatAmount,
  owedRefunds, parseAmount, paymentLink, planRefunds, readLedger, refundFee, refundMemo, returnMemo, shareOf, termsOf,
} from '../lib/fund.mjs';

const DEADLINE = 2_000_000_000_000;
const BEFORE = DEADLINE - 1000;
const AFTER = DEADLINE + 1000;
const fund = {
  title: 'Trip to Burabay', goal: 1000n * 1000n, deadline: DEADLINE, birthday: 100, viewingKey: 'uviewtest1abc',
  members: ['A', 'B', 'C'].map((name) => ({ name, address: `addr-${name}` })),
};
const terms = termsOf(fund);

const home = (name) => `utest1${name.toLowerCase().repeat(60)}`;
const pay = (address, value, height = 110, time = DEADLINE / 1000 - 60, memo = null) => ({
  txid: `in-${address}-${value}-${height}`, height, time, expired: false, spent: 0n, received: value, delta: value, fee: null,
  outputs: [{ value, address, memo, change: false, incoming: true, outgoing: false }],
});
const spend = (payments, { height = 120, fee = 10_000n, hidden = 0n } = {}) => {
  const out = payments.reduce((total, [value]) => total + value, 0n);
  return {
    txid: `out-${height}`, height, time: DEADLINE / 1000 - 30, expired: false, spent: 5_000_000n,
    received: 5_000_000n - out - fee - hidden, delta: -(out + fee + hidden), fee,
    outputs: [
      ...payments.map(([value, memo]) => ({ value, address: 'shop', memo, change: false, incoming: false, outgoing: true })),
      { value: 5_000_000n - out - fee - hidden, address: 'self', memo: null, change: true, incoming: true, outgoing: true },
    ],
  };
};
const failed = (ledger) => ledger.checks.filter((check) => !check.ok).map((check) => check.id);

test('amounts are exact and reject what is not an amount', () => {
  assert.equal(parseAmount('0.1'), 10_000_000n);
  assert.equal(parseAmount('1,5'), 150_000_000n);
  assert.equal(formatAmount(10_000_000n), '0.1');
  assert.equal(formatAmount(-5n), '-0.00000005');
  for (const bad of ['', '0', '-1', '1e3', '0.123456789', 'abc']) assert.throws(() => parseAmount(bad));
});

test('a pass survives the round trip and carries no names', () => {
  const pass = encodePass({ ...terms, title: 'Ремонт подъезда' });
  assert.equal(decodePass(pass).title, 'Ремонт подъезда');
  assert.deepEqual(Object.keys(decodePass(pass)).sort(), ['addresses', 'birthday', 'deadline', 'goal', 'title', 'viewingKey']);
  for (const bad of ['', 'cp1.', 'cp2.e30', 'cp1.e30', pass.slice(0, -9)]) assert.throws(() => decodePass(bad));
});

test('the organizer link carries the whole fund and no damaged part of it opens', () => {
  const whole = { ...fund, phrase: 'abandon ability', viewingKey: undefined };
  const key = encodeKey({ ...whole, title: 'Подарок Мадине', extra: 'x' });
  const opened = decodeKey(key);
  assert.equal(opened.title, 'Подарок Мадине');
  assert.deepEqual(opened.members, fund.members);
  assert.equal(opened.extra, undefined);
  for (const bad of ['', encodePass(terms), key.slice(0, -7), key.replace('ck1', 'cp1')]) assert.throws(() => decodeKey(bad));
});

test('equal parts always reach the goal', () => {
  for (const [goal, members] of [[1_000_000n, 3], [900_000n, 3], [1n, 2], [12_345_678n, 7]]) {
    const share = shareOf(goal, members);
    assert.ok(share * BigInt(members) >= goal);
    assert.equal(share % 1000n, 0n);
  }
  assert.equal(shareOf(900_000n, 3), 300_000n);
});

test('a payment link follows ZIP-321', () => {
  assert.equal(paymentLink({ address: 'utest1x', memo: 'Hi?' }), 'zcash:utest1x?memo=SGk_');
  assert.equal(paymentLink({ address: 'utest1x', amount: 25_000_000n, label: 'A & B' }), 'zcash:utest1x?amount=0.25&label=A%20%26%20B');
});

test('a new fund needs a name, a future deadline and members', () => {
  const good = { title: 'Trip', goal: '0.5', deadline: AFTER, members: [{ name: 'A' }, { name: 'B' }] };
  assert.equal(checkNewFund(good, DEADLINE).goal, 50_000_000n);
  assert.throws(() => checkNewFund({ ...good, title: '' }, DEADLINE));
  assert.throws(() => checkNewFund({ ...good, deadline: BEFORE }, DEADLINE));
  assert.throws(() => checkNewFund({ ...good, members: good.members.slice(1) }, DEADLINE));
  assert.throws(() => checkNewFund({ ...good, members: [{ name: ' ' }, good.members[1]] }, DEADLINE));
});

test('contributions are credited by address and a pending one does not count yet', () => {
  const ledger = readLedger(terms, [pay('addr-A', 400_000n), pay('addr-B', 100_000n, null, null), pay('unknown', 5n)], BEFORE);
  assert.equal(ledger.state, 'open');
  assert.equal(ledger.collected, 400_005n);
  assert.equal(ledger.balance, 400_005n);
  assert.deepEqual(ledger.members.map((m) => [m.given, m.pending]), [[400_000n, 0n], [0n, 100_000n], [0n, 0n]]);
  assert.deepEqual(failed(ledger), []);
});

test('an honest expense after the goal passes every check', () => {
  const ledger = readLedger(terms, [spend([[300_000n, expenseMemo('bus')]]), pay('addr-A', 600_000n), pay('addr-B', 500_000n)], BEFORE);
  assert.equal(ledger.state, 'funded');
  assert.equal(ledger.spent, 300_000n);
  assert.equal(ledger.balance, 1_100_000n - 310_000n);
  assert.deepEqual(failed(ledger), []);
});

test('a payment without a reason is caught', () => {
  const ledger = readLedger(terms, [pay('addr-A', 1_000_000n), spend([[1000n, null]])], BEFORE);
  assert.deepEqual(failed(ledger), ['explained']);
});

test('a payment whose output was hidden from the viewing key is caught by the missing money', () => {
  const ledger = readLedger(terms, [pay('addr-A', 1_000_000n), spend([], { hidden: 250_000n })], BEFORE);
  assert.equal(ledger.spent, 250_000n);
  assert.deepEqual(failed(ledger), ['explained']);
});

test('spending before the goal is reached is caught', () => {
  const early = readLedger(terms, [pay('addr-A', 500_000n), spend([[1000n, expenseMemo('snacks')]])], BEFORE);
  assert.deepEqual(failed(early), ['goal-first']);
  const before = readLedger(terms, [pay('addr-A', 500_000n), spend([[1000n, expenseMemo('snacks')]]), pay('addr-B', 500_000n, 130)], BEFORE);
  assert.deepEqual(failed(before), ['goal-first']);
});

test('money that comes after the deadline does not reach the goal', () => {
  const ledger = readLedger(terms, [pay('addr-A', 900_000n), pay('addr-B', 900_000n, 130, AFTER / 1000)], AFTER);
  assert.equal(ledger.state, 'missed');
});

test('an expired transaction changes nothing', () => {
  const ledger = readLedger(terms, [pay('addr-A', 400_000n), { ...spend([[1000n, null]], { height: null }), expired: true }], BEFORE);
  assert.equal(ledger.balance, 400_000n);
  assert.deepEqual(failed(ledger), []);
});

test('refunds go to the address in the memo, in proportion, less the network fee', () => {
  const income = [
    pay('addr-A', 300_000n, 110, undefined, returnMemo(home('A'))), pay('addr-A', 100_000n, 111),
    pay('addr-C', 200_000n, 112, undefined, returnMemo(home('C'))),
  ];
  const ledger = readLedger(terms, income, AFTER);
  assert.deepEqual(ledger.members.map((member) => member.returnTo), [home('A'), null, home('C')]);
  const payments = planRefunds(ledger, new Map(ledger.members.map(({ member, returnTo }) => [member, returnTo])));
  assert.deepEqual(payments.map((p) => p.to), [home('A'), home('C')]);
  const total = payments.reduce((sum, p) => sum + p.amount, 0n);
  assert.equal(total + refundFee(2, 3), 600_000n);
  const done = readLedger(terms, [...income, spend(payments.map((p) => [p.amount, p.memo]), { fee: refundFee(2, 3) })], AFTER);
  assert.equal(done.state, 'refunded');
  assert.deepEqual(failed(done), []);
  assert.throws(() => planRefunds(done, new Map([[1, home('A')]])));
});

test('a refund leaves no rounding behind, because the network layer refuses such small change', () => {
  const ledger = readLedger(terms, [pay('addr-A', 400_000n), pay('addr-B', 300_000n, 111)], AFTER);
  const payments = planRefunds(ledger, new Map([[1, home('A')], [2, home('B')]]));
  assert.deepEqual(payments.map((p) => p.amount), [391_429n, 293_571n]);
  assert.equal(391_429n + 293_571n + refundFee(2, 2), ledger.balance);
});

test('a member without an address is refunded later and nobody is refunded twice', () => {
  const income = [pay('addr-A', 300_000n), pay('addr-B', 300_000n, 111, undefined, 'Return to: t1notshielded')];
  const before = readLedger(terms, income, AFTER);
  assert.deepEqual(before.members.map((member) => member.returnTo), [null, null, null]);
  assert.throws(() => planRefunds(before, new Map()), /nobody/);
  const first = planRefunds(before, new Map([[1, home('A')]]));
  const half = readLedger(terms, [...income, spend([[first[0].amount, first[0].memo]], { fee: refundFee(1, 2) })], AFTER);
  assert.equal(half.state, 'missed');
  assert.deepEqual(owedRefunds(half).map(({ member }) => member), [2]);
  const second = planRefunds(half, new Map([[1, home('A')], [2, home('B')]]));
  assert.deepEqual(second.map((p) => p.to), [home('B')]);
  assert.ok(second[0].amount + refundFee(1, 2) <= half.balance);
});

test('refunds are refused while the fund is open, when it was funded, and when nobody paid', () => {
  const all = new Map([[1, home('A')]]);
  assert.throws(() => planRefunds(readLedger(terms, [pay('addr-A', 1n)], BEFORE), all));
  assert.throws(() => planRefunds(readLedger(terms, [pay('addr-A', 1_000_000n)], AFTER), all));
  assert.throws(() => planRefunds(readLedger(terms, [], AFTER), all));
  assert.throws(() => planRefunds(readLedger(terms, [pay('addr-A', 9000n)], AFTER), all));
});

test('a refund larger than the contribution, or to nobody, is caught', () => {
  const big = readLedger(terms, [pay('addr-A', 900_000n), spend([[950_000n - 100_000n, refundMemo(2)]])], AFTER);
  assert.deepEqual(failed(big), ['refunds']);
  const nobody = readLedger(terms, [pay('addr-A', 900_000n), spend([[1000n, refundMemo(9)]])], AFTER);
  assert.deepEqual(failed(nobody), ['refunds']);
});

test('an expense is refused before the goal, above the balance and without a reason', () => {
  const open = readLedger(terms, [pay('addr-A', 1n)], BEFORE);
  const funded = readLedger(terms, [pay('addr-A', 1_000_000n)], BEFORE);
  assert.throws(() => checkExpense(open, { amount: '0.00001', reason: 'bus' }), /goal/);
  assert.throws(() => checkExpense(funded, { amount: '1', reason: 'bus' }), /holds only/);
  assert.throws(() => checkExpense(funded, { amount: '0.00001', reason: ' ' }), /for/);
  assert.throws(() => expenseMemo('я'.repeat(300)), /too long/);
  assert.equal(checkExpense(funded, { amount: '0.005', reason: 'bus' }).memo, 'Expense: bus');
});

test('a second payment waits until the first is mined or has expired', () => {
  const last = { txid: 'x', height: 500 };
  const at = (height, entries) => () => checkSettled(last, { height, entries });
  assert.throws(at(501, []), /not in a block/);
  assert.throws(at(501, [{ txid: 'x', height: null }]), /not in a block/);
  assert.doesNotThrow(at(501, [{ txid: 'x', height: 501 }]));
  assert.doesNotThrow(at(600, []));
  assert.doesNotThrow(() => checkSettled(undefined, { height: 501, entries: [] }));
});
