import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { WORDS, explain, language, setLanguage } = await import('../web/src/words.js');
const { FundError } = await import('../lib/fund.mjs');

const folder = new URL('../web/src/', import.meta.url);
const sources = readdirSync(folder).filter((name) => name.endsWith('.js')).map((name) => readFileSync(new URL(name, folder), 'utf8'));
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');

test('every text the pages ask for exists in both languages', () => {
  const asked = [...sources.join('\n').matchAll(/\btext\('([^']+)'\)/g), ...html.matchAll(/data-text="([^"]+)"/g)].map(([, key]) => key);
  assert.ok(asked.length > 50);
  assert.deepEqual(asked.filter((key) => !WORDS[key]), []);
  for (const [key, languages] of Object.entries(WORDS)) assert.ok(languages.length === 2 && languages.every(Boolean), key);
});

test('a first visit is in English, and the English texts hold no Russian', () => {
  assert.equal(language(), 'en');
  for (const [key, [english]] of Object.entries(WORDS)) assert.doesNotMatch(english, /[а-яё]/i, key);
});

test('every refusal in the rules of a fund has a Russian text', () => {
  const rules = readFileSync(new URL('../lib/fund.mjs', import.meta.url), 'utf8');
  const messages = [...rules.matchAll(/refuse\((['`])(.+?)\1\)/g)].map(([, , message]) => message.replace(/\$\{[^}]+\}/g, '2'));
  assert.ok(messages.length > 10);
  setLanguage('ru');
  for (const message of messages) assert.match(explain(new FundError(message)), /[а-я]/i, message);
});
