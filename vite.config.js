import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// `npm run preview` answers with the headers of the real site, so a blocked script shows up here.
const { headers } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
const everywhere = Object.fromEntries(headers[0].headers.map(({ key, value }) => [key, value]));

export default defineConfig({
  root: 'web',
  // The SDK checks the hashes of its own files, so they must stay separate and unchanged.
  build: { outDir: '../dist', emptyOutDir: true, target: 'esnext', assetsInlineLimit: 0, chunkSizeWarningLimit: 6000 },
  worker: { format: 'es' },
  preview: { headers: everywhere },
});
