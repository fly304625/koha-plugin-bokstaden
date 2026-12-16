// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/** Entry of the plugin page in the Koha staff interface. */

import './styles.css';
import { HttpClient } from './api';
import { startApp, type Memory } from './app';
import { detectLang } from './i18n';
import { resolveTheme } from './themes';

const THEME_KEY = 'bokstaden.theme';

/** This browser's own memory: the person's world, what was already announced. Never sent to the server. */
const browserMemory: Memory = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Storage can be disabled; the page then forgets on reload.
    }
  },
};

const root = document.getElementById('bokstaden-root');
if (root) {
  void startApp({
    root,
    client: new HttpClient(root.dataset['apiBase'] ?? ''),
    lang: detectLang(document.documentElement.lang),
    theme: resolveTheme(browserMemory.get(THEME_KEY), root.dataset['defaultTheme']),
    memory: browserMemory,
    saveTheme: (id) => {
      browserMemory.set(THEME_KEY, id);
    },
  });
}
