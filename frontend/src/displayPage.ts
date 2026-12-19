// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/** Entry of the lobby screen page (display.html). */

import './display.css';
import { startDisplay } from './displayApp';
import { detectLang } from './i18n';

const root = document.getElementById('bokstaden-display');
if (root) {
  void startDisplay({
    root,
    location: window.location,
    lang: detectLang(navigator.language),
  });
}
