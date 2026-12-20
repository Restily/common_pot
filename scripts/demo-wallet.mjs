// The wallets of the demo members. Three accounts of one testnet phrase, kept in data/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { newPhrase, tipHeight } from '../lib/chain.mjs';
import { openSpendingWallet } from '../lib/isolated.mjs';

export const DEMO_ACCOUNTS = 3;
const FILE = new URL('../data/demo-members.json', import.meta.url);

export async function demoWallet() {
  mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
  if (!existsSync(FILE)) {
    writeFileSync(FILE, JSON.stringify({ phrase: newPhrase(), birthday: (await tipHeight()) - 5 }), { mode: 0o600 });
  }
  return openSpendingWallet({ ...JSON.parse(readFileSync(FILE, 'utf8')), accounts: DEMO_ACCOUNTS });
}
