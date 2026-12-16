// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import { detectLang, LANGS, MESSAGES, questTitle, translator } from '../src/i18n';

describe('i18n', () => {
  it('has the same keys and no empty strings in every language', () => {
    const reference = Object.keys(MESSAGES.en).sort();
    for (const lang of LANGS) {
      expect(Object.keys(MESSAGES[lang]).sort()).toEqual(reference);
      for (const value of Object.values(MESSAGES[lang])) expect(value.trim()).not.toBe('');
    }
  });

  it('keeps the same placeholders in every language', () => {
    const placeholders = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [key, en] of Object.entries(MESSAGES.en)) {
      for (const lang of LANGS) {
        expect(placeholders(MESSAGES[lang][key as keyof typeof MESSAGES.en]), `${lang}:${key}`).toEqual(
          placeholders(en),
        );
      }
    }
  });

  it.each([
    ['sv-SE', 'sv'],
    ['uk-UA', 'uk'],
    ['en', 'en'],
    ['fi-FI', 'en'],
    ['', 'en'],
    [null, 'en'],
  ])('detects %s as %s', (tag, expected) => {
    expect(detectLang(tag)).toBe(expected);
  });

  it('interpolates parameters and leaves unknown ones', () => {
    const t = translator('sv');
    expect(t('fewerThan', { k: 5 })).toBe('färre än 5');
    expect(t('fewerThan')).toBe('färre än {k}');
  });

  it('translates known quest ids and falls back to the id', () => {
    const t = translator('uk');
    expect(questTitle(t, 'town.awake')).toBe('Розбуди місто');
    expect(questTitle(t, 'community.pack.x')).toBe('community.pack.x');
  });
});
