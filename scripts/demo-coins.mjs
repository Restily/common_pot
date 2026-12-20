// Gets the demo members ready: shows where to send testnet coins, then shares them out.
import { formatAmount } from '../lib/fund.mjs';
import { DEMO_ACCOUNTS, demoWallet } from './demo-wallet.mjs';

const ENOUGH = 1_000_000n;
const wallet = await demoWallet();
const balances = async () => {
  await wallet.sync();
  return Promise.all(Array.from({ length: DEMO_ACCOUNTS }, async (_, index) => (await wallet.balance(index))?.spendable ?? 0n));
};

let now = await balances();
if (now.every((balance) => balance >= ENOUGH)) {
  console.log(`The demo members have coins: ${now.map(formatAmount).join(', ')} TAZ`);
} else {
  if (now[0] < ENOUGH * BigInt(DEMO_ACCOUNTS)) {
    console.log('Ask for testnet coins at https://faucet.testnet.valargroup.dev for this address:\n');
    console.log(`${await wallet.newAddress(0)}\n\nWaiting for them...`);
  }
  while (now[0] < ENOUGH * BigInt(DEMO_ACCOUNTS)) {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    now = await balances();
  }
  const share = now[0] / BigInt(DEMO_ACCOUNTS);
  const others = await Promise.all([1, 2].map((index) => wallet.newAddress(index)));
  console.log(`Sharing them out: ${await wallet.send(others.map((to) => ({ to, amount: share })), 0)}`);
  console.log('Ready in about a minute. Start the app with: npm run demo');
}
await wallet.close();
process.exit(0);
