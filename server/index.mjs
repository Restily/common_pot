// A local web app: it listens on this computer only, because it can spend the fund.
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { FundError, decodePass, parseAmount } from '../lib/fund.mjs';
import { Funds } from './funds.mjs';

const PORT = Number(process.env.PORT ?? 8790);
const DATA = process.env.COMMON_POT_DATA ?? fileURLToPath(new URL('../data/', import.meta.url));
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const DEMO = process.argv.includes('--demo');
const MAX_BODY = 64 * 1024;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

const funds = new Funds(DATA);
let demoWallet;
const demo = () => {
  if (!DEMO) throw new FundError('Demo wallets are off. Start the app with: npm run demo');
  demoWallet ??= import('../scripts/demo-wallet.mjs').then((module) => module.demoWallet()).catch((error) => {
    demoWallet = undefined;
    throw error;
  });
  return demoWallet;
};

const routes = {
  'GET /api/funds': () => ({ demo: DEMO, funds: funds.list() }),
  'POST /api/funds': (body) => funds.create(body),
  'POST /api/fund': ({ id }) => funds.get(String(id)),
  'POST /api/expense': (body) => funds.expense(String(body.id), body),
  'POST /api/refund': ({ id }) => funds.refund(String(id)),
  'POST /api/view': async ({ pass }) => {
    const terms = decodePass(pass);
    return { addresses: terms.addresses, ledger: await funds.view(terms) };
  },
  'POST /api/qr': async ({ text }) => ({ svg: await QRCode.toString(String(text).slice(0, 1200), { type: 'svg', margin: 1 }) }),
  'GET /api/demo': async () => {
    const wallet = await demo();
    await wallet.sync();
    const accounts = [0, 1, 2];
    return Promise.all(accounts.map(async (index) => ({
      address: await wallet.newAddress(index), balance: (await wallet.balance(index))?.spendable ?? 0n,
    })));
  },
  'POST /api/demo/pay': async ({ account, address, amount }) => {
    if (![0, 1, 2].includes(account)) throw new FundError('There are three demo wallets');
    return { txid: await (await demo()).send([{ to: String(address), amount: parseAmount(amount) }], account) };
  },
};

// Another site open in the same browser must not be able to reach this server: its requests
// carry its own Origin, and a name it points at 127.0.0.1 shows up in Host.
function isFromThisApp(request) {
  const hosts = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
  if (!hosts.includes(request.headers.host)) return false;
  const { origin } = request.headers;
  if (origin && !hosts.some((host) => origin === `http://${host}`)) return false;
  return request.method === 'GET' || (request.headers['content-type'] ?? '').startsWith('application/json');
}

async function readBody(request) {
  let text = '';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    text += chunk;
    if (text.length > MAX_BODY) throw new FundError('The request is too large');
  }
  try {
    return JSON.parse(text || '{}') ?? {};
  } catch {
    throw new FundError('The request is not valid JSON');
  }
}

function sendJson(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value, (key, item) => (typeof item === 'bigint' ? item.toString() : item)));
}

function sendFile(response, path) {
  const file = join(PUBLIC, path === '/' ? 'index.html' : path.slice(1));
  if (!/^\/[\w-]*(\.\w+)?$/.test(path) || !existsSync(file)) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, {
    'content-type': `${TYPES[extname(file)] ?? 'application/octet-stream'}; charset=utf-8`,
    'cache-control': 'no-cache',
    'content-security-policy': "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
  });
  createReadStream(file).pipe(response);
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (!isFromThisApp(request)) return sendJson(response, 403, { error: 'This address is for the Common Pot page only' });
  const route = routes[`${request.method} ${path}`];
  if (!route) return request.method === 'GET' ? sendFile(response, path) : sendJson(response, 404, { error: 'Not found' });
  try {
    return sendJson(response, 200, await route(request.method === 'POST' ? await readBody(request) : {}));
  } catch (error) {
    if (error instanceof FundError) return sendJson(response, 400, { error: error.message });
    if (error?.code === 'INSUFFICIENT_FUNDS') {
      return sendJson(response, 400, { error: 'Not enough money is ready. Leave some for the network fee, and wait until the last payment is in a block.' });
    }
    // The SDK's errors have fixed texts and codes. They hold no keys.
    console.error(path, error?.code ?? '', error?.message ?? error);
    return sendJson(response, 502, { error: 'The Zcash network did not answer as expected. Try again in a moment.' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Common Pot is at http://localhost:${PORT}${DEMO ? ' (with demo wallets)' : ''}`);
});
