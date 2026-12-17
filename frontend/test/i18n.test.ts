// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import {
  detectLang,
  DRAFT_LANGS,
  LANG_NAMES,
  LANGS,
  localize,
  pickLang,
  textDirection,
  WORDS,
  type Words,
} from '../src/i18n';

/** Every text of a language, functions called with sample arguments. */
function texts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    const f = value as (...args: unknown[]) => unknown;
    return texts(f('A', 'B', 'C'), `${path}()`);
  }
  if (Array.isArray(value)) return value.flatMap((v, i) => texts(v, `${path}[${String(i)}]`));
  if (typeof value === 'object' && value !== null)
    return Object.entries(value).flatMap(([k, v]) => texts(v, path ? `${path}.${k}` : k));
  return [];
}

const keys = (w: Words): string[] => texts(w).map(([p]) => p);

describe('i18n', () => {
  it('has the same texts in every language', () => {
    for (const lang of LANGS) expect(keys(WORDS[lang])).toEqual(keys(WORDS.en));
  });

  it('never leaves a text empty, except the empty work result of circulation', () => {
    for (const lang of LANGS)
      for (const [path, text] of texts(WORDS[lang]))
        if (path !== 'workDone.circulation') expect(text.trim(), `${lang}:${path}`).not.toBe('');
  });

  it('keeps the same placeholders in every language', () => {
    const placeholders = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    const en = new Map(texts(WORDS.en));
    for (const lang of LANGS)
      for (const [path, text] of texts(WORDS[lang]))
        expect(placeholders(text), `${lang}:${path}`).toEqual(placeholders(en.get(path) ?? ''));
  });

  it('translates every text: no language is left in Ukrainian, nor in English', () => {
    const en = new Map(texts(WORDS.en));
    for (const lang of LANGS) {
      if (lang === 'uk') continue;
      for (const [path, text] of texts(WORDS[lang])) {
        if (/[а-яіїєґ]/i.test(text)) expect.fail(`${lang}:${path} is Ukrainian: ${text}`);
        // Short words may be the same in English (Demo, Statue, Page); whole sentences may not.
        if (lang !== 'en' && text.length > 15 && text === en.get(path))
          expect.fail(`${lang}:${path} is English: ${text}`);
      }
    }
  });

  it('names every language in that language and marks the unreviewed ones as drafts', () => {
    expect(Object.keys(LANG_NAMES).sort()).toEqual([...LANGS].sort());
    for (const lang of ['en', 'sv', 'uk'] as const) expect(DRAFT_LANGS.has(lang)).toBe(false);
    for (const lang of DRAFT_LANGS) expect(LANGS).toContain(lang);
  });

  it('words every state of a plot and of a lamp in every language', () => {
    for (const lang of LANGS) {
      const w = WORDS[lang];
      const states = (['locked', 'empty', 'site', 'built'] as const).map((state) => w.plotState(state, 'X'));
      expect(new Set(states).size, lang).toBe(4);
      expect(w.lampCard(true, '7'), lang).toContain('7');
      expect(w.lampCard(false, '7'), lang).not.toBe(w.lampCard(true, '7'));
    }
  });

  it('writes Arabic and Persian right to left, the rest left to right', () => {
    expect(LANGS.filter((lang) => textDirection(lang) === 'rtl')).toEqual(['ar', 'fa']);
  });

  it.each([
    ['sv-SE', 'sv'],
    ['uk-UA', 'uk'],
    ['en', 'en'],
    ['fi-FI', 'fi'],
    ['de_DE', 'de'],
    ['fr-CA', 'fr'],
    ['pt-BR', 'pt-BR'],
    ['pt-PT', 'pt-PT'],
    ['pt', 'pt-PT'],
    ['zh-Hant-TW', 'zh-Hant'],
    ['zh-TW', 'zh-Hant'],
    ['zh-Hans-CN', 'en'],
    ['zh-CN', 'en'],
    ['ar-Arab', 'ar'],
    ['fa-Arab', 'fa'],
    ['hi-IN', 'hi'],
    ['ru-RU', 'en'],
    ['', 'en'],
    [null, 'en'],
  ])('detects %s as %s', (tag, expected) => {
    expect(detectLang(tag)).toBe(expected);
  });

  it('fills the library settings into texts and into texts made by functions', () => {
    const w = localize(WORDS.sv, { k: 7, days: 3 });
    expect(w.fewer).toBe('färre än 7');
    expect(w.tasks.waiting).toContain('3 dagar');
    expect(w.boatCard('9', 1, '6')).toContain('3 dagar');
    expect(w.storm.city.harbour).toBe(WORDS.sv.storm.city.harbour);
  });
});

describe('pickLang', () => {
  it('takes the first preferred language the plugin speaks', () => {
    expect(pickLang(['ru-RU', 'uk-UA', 'en-US'])).toBe('uk');
    expect(pickLang(['zh-CN', 'zh-TW'])).toBe('zh-Hant');
    expect(pickLang(['de-DE', 'en-US'])).toBe('de');
    expect(pickLang(['sv-SE', 'uk'])).toBe('sv');
    expect(pickLang(['en-GB', 'uk'])).toBe('en');
  });
  it('falls back to English', () => {
    expect(pickLang(['ru', 'ja'])).toBe('en');
    expect(pickLang([])).toBe('en');
  });
});
