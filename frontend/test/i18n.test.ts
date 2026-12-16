// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import { detectLang, LANGS, pickLang, localize, WORDS, type Words } from '../src/i18n';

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

  it('translates every text: Swedish and English are not left in Ukrainian', () => {
    const uk = new Map(texts(WORDS.uk));
    for (const lang of ['en', 'sv'] as const)
      for (const [path, text] of texts(WORDS[lang]))
        if (/[а-яіїєґ]/i.test(text)) expect.fail(`${lang}:${path} is Ukrainian: ${text} (${uk.get(path) ?? ''})`);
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
    expect(pickLang(['de-DE', 'uk-UA', 'en-US'])).toBe('uk');
    expect(pickLang(['sv-SE', 'uk'])).toBe('sv');
    expect(pickLang(['en-GB', 'uk'])).toBe('en');
  });
  it('falls back to English', () => {
    expect(pickLang(['de', 'fr'])).toBe('en');
    expect(pickLang([])).toBe('en');
  });
});
