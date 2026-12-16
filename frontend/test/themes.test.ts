// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, isThemeId, resolveTheme, THEME_IDS, THEMES } from '../src/themes';

describe('themes', () => {
  it('defines every theme with non-empty colour lists', () => {
    for (const id of THEME_IDS) {
      const theme = THEMES[id];
      expect(theme.walls.length, id).toBeGreaterThan(0);
      expect(theme.roofs.length, id).toBeGreaterThan(0);
      expect(theme.trees.length, id).toBeGreaterThan(0);
      expect(theme.vehicles.length, id).toBeGreaterThan(0);
      expect(theme.heights[0], id).toBeLessThan(theme.heights[1]);
      if (theme.roof === 'flat') expect(theme.edges.length, id).toBeGreaterThan(0);
    }
  });

  it('uses only local colour values, never URLs', () => {
    expect(JSON.stringify(THEMES)).not.toMatch(/https?:|url\(/);
  });

  it('recognises theme ids', () => {
    expect(isThemeId('dunes')).toBe(true);
    expect(isThemeId('winter')).toBe(false);
    expect(isThemeId('jungle')).toBe(false);
    expect(isThemeId(undefined)).toBe(false);
  });

  it.each([
    ['deep', 'sky', 'deep'],
    [null, 'sky', 'sky'],
    ['bogus', 'dunes', 'dunes'],
    [null, 'bogus', DEFAULT_THEME],
    [undefined, undefined, DEFAULT_THEME],
  ])('personal %s and library %s resolve to %s', (personal, library, expected) => {
    expect(resolveTheme(personal, library)).toBe(expected);
  });
});
