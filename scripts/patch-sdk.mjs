// zcash.js 2.0.1 refuses lightwallet servers that report protocol "v0.7.0", because it only
// knows the pre-release name "v0.7.0-pq.1". testnet.zec.rocks reports the final name. This adds
// it to the SDK's list. The gap was first documented by the dauys-osi project.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL(
  '../node_modules/@zcashlabs/zcash.js/dist/src/clients/light-server-observation.js', import.meta.url));
const known = "'v0.7.0-pq.1']";
const fixed = "'v0.7.0-pq.1', 'v0.7.0']";

if (!existsSync(file)) {
  console.warn('patch-sdk: zcash.js is not installed, nothing to patch');
} else {
  const source = readFileSync(file, 'utf8');
  if (source.includes(fixed)) console.log('patch-sdk: already patched');
  else if (source.includes(known)) {
    writeFileSync(file, source.replace(known, fixed));
    console.log('patch-sdk: added lightwallet protocol v0.7.0');
  } else console.warn('patch-sdk: the SDK changed, please check it against this script');
}
