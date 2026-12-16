// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import { translator } from '../src/i18n';
import { formatCount, renderWorld2D } from '../src/view2d';
import { parseWorld } from '../src/world';
import { apiWorld } from './fixtures';

describe('renderWorld2D', () => {
  const t = translator('en');

  it('renders one labelled section per district', () => {
    const container = document.createElement('div');
    renderWorld2D(container, parseWorld(apiWorld()), t, 'en');
    const section = container.querySelector('section');
    expect(section?.getAttribute('aria-labelledby')).toBe('bokstaden-d-CPL');
    expect(container.querySelector('h3')?.textContent).toBe('Centerville');
  });

  it('shows suppressed counts as "fewer than k", never as a number', () => {
    const container = document.createElement('div');
    renderWorld2D(container, parseWorld(apiWorld()), t, 'en');
    const values = [...container.querySelectorAll('dd')].map((dd) => dd.textContent);
    expect(values).toContain('fewer than 5');
    expect(values).toContain('40');
  });

  it('treats district names as text, not HTML', () => {
    const hostile = { ...(apiWorld().districts as object[])[0], name: '<img src=x onerror=alert(1)>' };
    const container = document.createElement('div');
    renderWorld2D(container, parseWorld(apiWorld({ districts: [hostile] })), t, 'en');
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('h3')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('replaces previous content on re-render', () => {
    const container = document.createElement('div');
    const world = parseWorld(apiWorld());
    renderWorld2D(container, world, t, 'en');
    renderWorld2D(container, world, t, 'en');
    expect(container.querySelectorAll('section')).toHaveLength(1);
  });

  it('formats counts', () => {
    expect(formatCount(t, { value: 0 })).toBe('0');
    expect(formatCount(t, { value: null, below: 5 })).toBe('fewer than 5');
  });
});
