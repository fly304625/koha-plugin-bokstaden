// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Entry of the public demo: picks the language, shows the demo banner, plugs in
// the in-browser API and then starts the unchanged plugin frontend.

import './demo.css';
import { demoFetch } from './backend';
import { DemoServer } from './server';
import { detectLang, LANGS, type Lang } from '../src/i18n';

const BANNER: Readonly<Record<Lang, { label: string; text: string; source: string }>> = {
  en: {
    label: 'Demo',
    text: 'Made-up branches and numbers, computed in your browser. Nothing is sent anywhere. Reload the page to start over.',
    source: 'Source code',
  },
  sv: {
    label: 'Demo',
    text: 'Påhittade filialer och siffror som räknas fram i din webbläsare. Inget skickas någonstans. Ladda om sidan för att börja om.',
    source: 'Källkod',
  },
  uk: {
    label: 'Демо',
    text: 'Вигадані філії та числа, обчислені у вашому браузері. Нічого нікуди не надсилається. Перезавантажте сторінку, щоб почати спочатку.',
    source: 'Вихідний код',
  },
};
const LANG_NAMES: Readonly<Record<Lang, string>> = { en: 'English', sv: 'Svenska', uk: 'Українська' };
const SOURCE_URL = 'https://github.com/fly304625/koha-plugin-bokstaden';

function pickLang(): Lang {
  const asked = new URLSearchParams(window.location.search).get('lang');
  return detectLang(asked ?? navigator.language);
}

function banner(lang: Lang): HTMLElement {
  const copy = BANNER[lang];
  const bar = document.createElement('header');
  bar.className = 'demo-banner';
  const label = document.createElement('strong');
  label.textContent = copy.label;
  const text = document.createElement('span');
  text.textContent = copy.text;
  const nav = document.createElement('nav');
  nav.className = 'demo-langs';
  for (const l of LANGS) {
    const link = document.createElement('a');
    link.href = `?lang=${l}`;
    link.lang = l;
    link.textContent = LANG_NAMES[l];
    if (l === lang) link.setAttribute('aria-current', 'page');
    nav.append(link);
  }
  const source = document.createElement('a');
  source.href = SOURCE_URL;
  source.textContent = copy.source;
  nav.append(source);
  bar.append(label, text, nav);
  return bar;
}

const lang = pickLang();
document.documentElement.lang = lang;
document.body.prepend(banner(lang));
window.fetch = demoFetch(new DemoServer(), window.fetch.bind(window));
await import('../src/main');
