import '@fontsource-variable/golos-text';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './style.css';
import { createPage } from './create.js';
import { homePage } from './home.js';
import { memberPage } from './member.js';
import { organizerPage } from './organizer.js';
import { testWalletPage } from './testwallet.js';
import { el } from './ui.js';
import { explain, language, setLanguage, text } from './words.js';

// Everything a link carries is after the #, and browsers never send that part to a server.
const PAGES = { '': homePage, new: createPage, control: organizerPage, fund: memberPage, 'test-wallet': testWalletPage };
const page = document.querySelector('#page');
let leave;

function show() {
  leave?.();
  leave = undefined;
  const [, name = '', ...rest] = location.hash.split('/');
  document.documentElement.lang = language();
  document.title = text('brand');
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = text(node.dataset.text);
  for (const button of document.querySelectorAll('[data-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language()));
  }
  try {
    leave = (PAGES[name] ?? homePage)(page, ...rest);
  } catch (error) {
    page.replaceChildren(el('section', { class: 'plain narrow' }, el('h1', {}, explain(error)),
      el('p', {}, el('a', { class: 'button', href: '#/' }, text('brand')))));
  }
}

for (const button of document.querySelectorAll('[data-language]')) {
  button.addEventListener('click', () => {
    setLanguage(button.dataset.language);
    show();
  });
}
window.addEventListener('hashchange', () => {
  show();
  window.scrollTo(0, 0);
  page.focus({ preventScroll: true });
});
show();
