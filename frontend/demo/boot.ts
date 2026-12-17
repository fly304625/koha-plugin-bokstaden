// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Entry of the public demo: the plugin's own game page on a simulated library,
// with a banner, language links and the world in the address.

import '../src/styles.css';
import './demo.css';
import { el } from '../src/dom';
import { startApp, type Memory } from '../src/app';
import { detectLang, LANG_NAMES, LANGS, pickLang, textDirection, WORDS } from '../src/i18n';
import { isThemeId, type ThemeId } from '../src/themes';
import { Game } from './sim';

const SOURCE_URL = 'https://github.com/fly304625/koha-plugin-bokstaden';

const params = new URLSearchParams(window.location.search);
// The language in the address wins; otherwise the browser's preferred languages, in order; otherwise English.
const askedLang = params.get('lang');
const lang = askedLang
  ? detectLang(askedLang)
  : pickLang(navigator.languages.length ? navigator.languages : [navigator.language]);
const asked = params.get('world');
const theme: ThemeId = isThemeId(asked) ? asked : 'dunes';
const words = WORDS[lang];
document.documentElement.lang = lang;
document.documentElement.dir = textDirection(lang);
document.title = words.title;
document.body.classList.add('demo-body');

function banner(): HTMLElement {
  // Fifteen languages do not fit as links, so they are a menu; choosing one reloads the page in it.
  const menu = el('select', { 'aria-label': words.language });
  for (const l of LANGS) {
    const option = el('option', { value: l, lang: l }, LANG_NAMES[l]);
    option.selected = l === lang;
    menu.append(option);
  }
  menu.addEventListener('change', () => {
    const url = new URL(window.location.href);
    url.searchParams.set('lang', menu.value);
    window.location.assign(url.toString());
  });
  const nav = el('nav', { class: 'demo-langs' }, menu, el('a', { href: SOURCE_URL }, words.source));
  return el('header', { class: 'demo-banner' }, el('strong', {}, words.badge), el('span', {}, words.banner), nav);
}

/** The demo forgets everything on reload. */
const pageMemory: Memory = (() => {
  const store = new Map<string, string>();
  return { get: (key) => store.get(key) ?? null, set: (key, value) => void store.set(key, value) };
})();

const root = document.getElementById('bokstaden-root');
if (root) {
  const game = new Game();
  void startApp({
    root,
    client: game,
    demo: game,
    lang,
    theme,
    memory: pageMemory,
    before: banner(),
    saveTheme: (id) => {
      const url = new URL(window.location.href);
      url.searchParams.set('world', id);
      window.history.replaceState(null, '', url);
    },
  });
}
