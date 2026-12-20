// What this browser remembers. The site has no server, so nothing here leaves the device.
const FUNDS = 'common-pot-funds';
const WALLET = 'common-pot-test-wallet';
const RETURN = 'common-pot-return-address';

// JSON has no big integers, so amounts are stored as marked text.
const encode = (_, value) => (typeof value === 'bigint' ? `zat:${value}` : value);
const revive = (_, value) => (typeof value === 'string' && /^zat:-?\d+$/.test(value) ? BigInt(value.slice(4)) : value);

function read(key, otherwise) {
  try {
    return JSON.parse(localStorage.getItem(key), revive) ?? otherwise;
  } catch {
    return otherwise;
  }
}
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value, encode));

/** The same for the organizer's and the members' links of one fund. */
export const fundId = (addresses) => addresses[0].slice(-16);

const same = (a, b) => a.id === b.id && a.role === b.role;

/** Funds opened here, the latest first: { id, role, title, route, kept, ledger, lastPayment }. */
export const savedFunds = () => read(FUNDS, []);
export const savedFund = (key) => savedFunds().find((fund) => same(fund, key));
export const forgetFund = (key) => write(FUNDS, savedFunds().filter((fund) => !same(fund, key)));

export function saveFund(fund) {
  write(FUNDS, [{ ...savedFund(fund), ...fund }, ...savedFunds().filter((other) => !same(other, fund))]);
}

/** Changes a fund that is still on the list, and leaves the order as it is. */
export function updateFund(key, changes) {
  write(FUNDS, savedFunds().map((fund) => (same(fund, key) ? { ...fund, ...changes } : fund)));
}

export const testWalletKey = () => read(WALLET, null);
export const saveTestWalletKey = (key) => write(WALLET, key);

export const returnAddress = () => read(RETURN, '');
export const saveReturnAddress = (address) => write(RETURN, address);
