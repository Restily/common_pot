// Checks a fund from nothing but its pass: node cli/audit.mjs <pass, or a file with one>
// Talks to a Zcash server directly and does not need the organizer's computer.
import { existsSync, readFileSync } from 'node:fs';
import { openViewingWallet } from '../lib/chain.mjs';
import { decodePass, formatAmount, readLedger } from '../lib/fund.mjs';

const LABELS = {
  balance: 'Money in, minus money out, equals what is left',
  explained: 'Every payment out has a reason',
  'goal-first': 'Nothing was spent before the goal was reached',
  refunds: 'No refund is larger than the contribution',
};
const taz = (zat) => `${formatAmount(zat)} TAZ`;

async function main(input) {
  const terms = decodePass(input.endsWith('.pass') && existsSync(input) ? readFileSync(input, 'utf8') : input);
  const wallet = await openViewingWallet(terms);
  try {
    const { height, complete } = await wallet.sync();
    if (!complete) throw new Error('The scan stopped before the end of the chain');
    const ledger = readLedger(terms, await wallet.transactions(terms.addresses));
    console.log(`${ledger.title}: ${ledger.state}, checked up to block ${height}`);
    console.log(`Goal ${taz(ledger.goal)}, collected ${taz(ledger.collected)}, left ${taz(ledger.balance)}\n`);
    for (const entry of ledger.entries) {
      const who = entry.member ? `member ${entry.member}` : entry.reason ?? '';
      console.log(`${String(entry.height ?? 'pending').padEnd(9)}${entry.kind.padEnd(14)}${taz(entry.amount).padStart(16)}  ${who}`);
    }
    console.log();
    for (const check of ledger.checks) console.log(`${check.ok ? 'OK    ' : 'FAILED'} ${LABELS[check.id]}`);
    return ledger.checks.every((check) => check.ok) ? 0 : 1;
  } finally {
    await wallet.close();
  }
}

try {
  process.exit(await main(process.argv[2] ?? ''));
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
