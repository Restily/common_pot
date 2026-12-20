import { formatAmount } from '../../lib/fund.mjs';
import { explain, language, text } from './words.js';

const solid = (children) => children.flat(Infinity)
  .filter((child) => child !== null && child !== undefined && child !== false);

/** Builds an element. Text always goes in as text, so nothing from the chain becomes HTML. */
export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (name === 'value') node.value = value;
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...solid(children));
  return node;
}

export const fill = (node, ...children) => node.replaceChildren(...solid(children));

/** Fills a node only when `key` changed, so that a refresh does not pull a button from under a finger. */
export function fillOnChange(node, key, make) {
  const next = JSON.stringify(key, (_, value) => (typeof value === 'bigint' ? String(value) : value));
  if (node.drawnFor === next) return;
  node.drawnFor = next;
  fill(node, make());
}

const notice = document.querySelector('#notice');
let noticeTimer;
export function say(message, isError = false) {
  notice.textContent = message;
  notice.classList.toggle('error', isError);
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, isError ? 10_000 : 5000);
}

/** Runs a slow action once, with its button disabled until it ends. Null means it failed. */
export async function run(button, busyText, action, fallback) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = busyText;
  try {
    return await action();
  } catch (error) {
    say(explain(error, fallback), true);
    return null;
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

export async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    say(text('copied'));
  } catch {
    say(text('not-copied'), true);
  }
}

export const copyButton = (label, value, kind = 'quiet') => el('button', {
  type: 'button', class: `button ${kind}`, onclick: () => copy(value),
}, label);

/** Asks before something that cannot be undone. Resolves to true or false. */
export function ask({ title, lines, yes }) {
  return new Promise((resolve) => {
    const dialog = el('dialog', { 'aria-labelledby': 'ask-title' },
      el('h2', { id: 'ask-title' }, title),
      lines.map((line) => el('p', {}, line)),
      el('form', { method: 'dialog', class: 'row' },
        el('button', { class: 'button', value: 'yes' }, yes),
        el('button', { class: 'button quiet', value: 'no' }, text('cancel'))));
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'yes');
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export const taz = (zat) => `${formatAmount(zat)} TAZ`;
export const day = (ms) => new Date(ms).toLocaleString(language(), {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});
export const clock = (ms) => new Date(ms).toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' });
