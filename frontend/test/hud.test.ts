// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it, vi } from 'vitest';
import {
  describeDistrict,
  formatHour,
  renderDistrictPanel,
  renderLegend,
  renderThemePicker,
  setupFullscreen,
  teamProgress,
} from '../src/hud';
import { translator } from '../src/i18n';
import { parseWorld } from '../src/world';
import { apiWorld } from './fixtures';

const t = translator('en');
const world = parseWorld(apiWorld());
const district = world.districts[0];
if (!district) throw new Error('fixture has a district');

describe('teamProgress', () => {
  it('counts quests and coins of completed quests', () => {
    expect(teamProgress(world)).toEqual({ done: 1, total: 2, coins: 10 });
  });
});

describe('formatHour', () => {
  it.each([
    [0, '00:00'],
    [9.25, '09:15'],
    [23.99, '23:59'],
    [24, '00:00'],
    [-1, '23:00'],
  ])('%s is %s', (hour, text) => {
    expect(formatHour(hour)).toBe(text);
  });
});

describe('describeDistrict', () => {
  it('names the branch and keeps small numbers hidden', () => {
    expect(describeDistrict(t, district)).toBe(
      'Centerville: Checkouts today 40, Holds waiting on the shelf 8, Overdue items fewer than 5',
    );
  });
});

describe('renderDistrictPanel', () => {
  it('shows metrics, quests and a close button', () => {
    const box = document.createElement('aside');
    const close = vi.fn();
    renderDistrictPanel(box, district, t, close);
    expect(box.querySelector('h2')?.textContent).toBe('Centerville');
    expect(box.textContent).toContain('fewer than 5');
    expect(box.querySelectorAll('[role="progressbar"]')).toHaveLength(2);
    expect(box.querySelector('.bokstaden-q--done')).not.toBeNull();
    const button = box.querySelector<HTMLButtonElement>('.bokstaden-close');
    expect(button?.getAttribute('aria-label')).toBe('Close');
    button?.click();
    expect(close).toHaveBeenCalledOnce();
  });

  it('treats the branch name as text', () => {
    const hostile = parseWorld(
      apiWorld({ districts: [{ ...(apiWorld().districts as object[])[0], name: '<img src=x>' }] }),
    ).districts[0];
    if (!hostile) throw new Error('fixture');
    const box = document.createElement('aside');
    renderDistrictPanel(box, hostile, t, () => undefined);
    expect(box.querySelector('img')).toBeNull();
  });
});

describe('renderThemePicker', () => {
  it('marks the current theme and reports picks', () => {
    const box = document.createElement('div');
    const pick = vi.fn();
    renderThemePicker(box, 'winter', t, pick);
    const buttons = [...box.querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent)).toEqual(['Cozy town', 'Winter', 'Desert planet', 'Neon night']);
    expect(buttons[1]?.getAttribute('aria-pressed')).toBe('true');
    buttons[3]?.click();
    expect(pick).toHaveBeenCalledWith('neon');
  });
});

describe('renderLegend', () => {
  it('explains every symbol', () => {
    const box = document.createElement('section');
    const close = vi.fn();
    renderLegend(box, t, close);
    expect(box.querySelectorAll('li')).toHaveLength(5);
    box.querySelector('button')?.click();
    expect(close).toHaveBeenCalledOnce();
  });
});

describe('setupFullscreen', () => {
  function fakeDocument(enabled: boolean) {
    const listeners = new Map<string, () => void>();
    const doc = {
      fullscreenEnabled: enabled,
      fullscreenElement: null as Element | null,
      exitFullscreen: vi.fn().mockResolvedValue(undefined),
      addEventListener: (name: string, fn: () => void) => listeners.set(name, fn),
      removeEventListener: (name: string) => listeners.delete(name),
    };
    return { doc, listeners };
  }

  it('enters and leaves full screen and keeps the label right', () => {
    const { doc, listeners } = fakeDocument(true);
    const target = document.createElement('section');
    const request = vi.fn().mockResolvedValue(undefined);
    target.requestFullscreen = request;
    const toggle = document.createElement('button');
    const stop = setupFullscreen(toggle, target, t, doc as unknown as Document);
    expect(toggle.textContent).toBe('Full screen');
    toggle.click();
    expect(request).toHaveBeenCalled();
    doc.fullscreenElement = target;
    listeners.get('fullscreenchange')?.();
    expect(toggle.textContent).toBe('Exit full screen');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    toggle.click();
    expect(doc.exitFullscreen).toHaveBeenCalled();
    stop();
    expect(listeners.has('fullscreenchange')).toBe(false);
  });

  it('hides the button where full screen is not allowed', () => {
    const { doc } = fakeDocument(false);
    const toggle = document.createElement('button');
    setupFullscreen(toggle, document.createElement('div'), t, doc as unknown as Document);
    expect(toggle.hidden).toBe(true);
  });
});
