// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiBaseFrom,
  DisplayFormatError,
  loadDisplay,
  NotSetUp,
  parseDisplay,
  tokenFrom,
  TOKEN_HEADER,
  type DisplayState,
} from '../src/display';
import { startDisplay, type TownFactory } from '../src/displayApp';
import type { Town } from '../src/town3d';

// A made-up secret with the real shape: 43 URL-safe Base64 characters.
const TOKEN = `${'A'.repeat(20)}-_${'b'.repeat(21)}`;
const base = '/api/v1/contrib/bokstaden';
const page = { pathname: `${base}/static/assets/display.html`, hash: `#t=${TOKEN}` };

/** What GET /display answers. */
function apiDisplay(): Record<string, unknown> {
  return {
    schema_version: 1,
    generated_at: '2026-12-19T08:00:00Z',
    refresh_seconds: 60,
    screen: { branch: 'CPL', theme: 'dunes', rotate: 1, names: 0 },
    day: 3,
    storm: { kind: 'lamps', progress: 0.5 },
    districts: [
      {
        code: 'CPL',
        name: 'Centerville',
        light: 0.75,
        boats: 3,
        rusty: 2,
        mist: 0,
        dark_lamps: 3,
        lanterns: 4,
        decor: [{ slot: 0, item: 'garden' }],
      },
    ],
  };
}

it('the test token has the real shape', () => {
  expect(TOKEN).toHaveLength(43);
});

describe('parseDisplay', () => {
  it('reads the picture', () => {
    const state = parseDisplay(apiDisplay());
    expect(state.refreshMs).toBe(60_000);
    expect(state.screen).toEqual({ branch: 'CPL', theme: 'dunes', rotate: true, names: false });
    expect(state.storm).toBeCloseTo(0.5 * (0.35 + (0.6 * 3) / 7));
    expect(state.world.districts[0]).toEqual({
      code: 'CPL',
      name: 'Centerville',
      light: 0.75,
      harbour: { carriers: 3, rusty: 2, mist: false },
      darkLamps: 3,
      lanterns: 4,
      decor: [{ slot: 0, item: 'garden' }],
    });
  });

  it('never refreshes faster than every 30 seconds', () => {
    expect(parseDisplay({ ...apiDisplay(), refresh_seconds: 1 }).refreshMs).toBe(30_000);
  });

  it('accepts the whole town and a calm week', () => {
    const state = parseDisplay({
      ...apiDisplay(),
      screen: { branch: null, theme: 'city', rotate: 0, names: 1 },
      storm: { kind: null, progress: 0 },
    });
    expect(state.screen.branch).toBeNull();
    expect(state.storm).toBe(0);
  });

  it.each<[string, Record<string, unknown>]>([
    ['schema', { schema_version: 2 }],
    ['world', { screen: { branch: null, theme: 'mars', rotate: 1, names: 1 } }],
    ['flag', { screen: { branch: null, theme: 'city', rotate: 2, names: 1 } }],
    ['storm', { storm: { kind: 3, progress: 0 } }],
    ['too many boats', { districts: [{ ...(apiDisplay()['districts'] as object[])[0], boats: 7 }] }],
    ['more rusty than boats', { districts: [{ ...(apiDisplay()['districts'] as object[])[0], rusty: 4 }] }],
    ['light', { districts: [{ ...(apiDisplay()['districts'] as object[])[0], light: 2 }] }],
    ['districts', { districts: {} }],
  ])('rejects a bad %s', (_name, change) => {
    expect(() => parseDisplay({ ...apiDisplay(), ...change })).toThrow(DisplayFormatError);
  });

  it('rejects what is not an object', () => {
    expect(() => parseDisplay(null)).toThrow(DisplayFormatError);
    expect(() => parseDisplay([])).toThrow(DisplayFormatError);
  });
});

describe('tokenFrom and apiBaseFrom', () => {
  it('reads the secret from the fragment only when it has the right shape', () => {
    expect(tokenFrom(`#t=${TOKEN}`)).toBe(TOKEN);
    expect(tokenFrom('')).toBeNull();
    expect(tokenFrom('#t=short')).toBeNull();
    expect(tokenFrom(`#t=${TOKEN}x`)).toBeNull();
    expect(tokenFrom(`#t=${TOKEN.slice(1)}!`)).toBeNull();
  });

  it('finds the API next to the static route', () => {
    expect(apiBaseFrom(page.pathname)).toBe(base);
    expect(() => apiBaseFrom('/display.html')).toThrow('static route');
  });
});

describe('loadDisplay', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the secret in its own header and never cookies', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(apiDisplay()), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await loadDisplay(base, TOKEN);
    expect(fetchMock).toHaveBeenCalledWith(
      `${base}/display`,
      expect.objectContaining({
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: expect.objectContaining({ [TOKEN_HEADER]: TOKEN }) as unknown,
      }),
    );
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).not.toContain(TOKEN);
  });

  it('turns 404 into NotSetUp and other errors into errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 404 })));
    await expect(loadDisplay(base, TOKEN)).rejects.toBeInstanceOf(NotSetUp);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })));
    await expect(loadDisplay(base, TOKEN)).rejects.toThrow('HTTP 500');
  });
});

describe('startDisplay', () => {
  let root: HTMLElement;
  let calls: string[];
  let options: Parameters<TownFactory>[4] | undefined;

  const fakeTown = (): Town => ({
    update: () => calls.push('update'),
    setTheme: (t) => calls.push(`theme:${t}`),
    setHour: () => undefined,
    select: () => undefined,
    focus: (code) => calls.push(`focus:${String(code)}`),
    celebrate: () => undefined,
    setStorm: () => calls.push('storm'),
    resize: () => undefined,
    dispose: () => calls.push('dispose'),
  });
  const factory: TownFactory = (_canvas, _labels, world, theme, o) => {
    calls.push(`create:${theme}:${String(world.districts.length)}`);
    options = o;
    return fakeTown();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement('main');
    calls = [];
    options = undefined;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const start = (load: (apiBase: string, token: string) => Promise<DisplayState>, hash = page.hash) =>
    startDisplay({
      root,
      location: { ...page, hash },
      lang: 'sv',
      load,
      createTown: () => Promise.resolve(factory),
      webgl: true,
      reducedMotion: false,
    });

  it('draws the town with the screen settings and no text', async () => {
    const load = vi.fn().mockResolvedValue(parseDisplay(apiDisplay()));
    await start(load);
    expect(load).toHaveBeenCalledWith(base, TOKEN);
    expect(calls).toEqual(['create:dunes:1', 'focus:CPL', 'storm']);
    expect(options?.autoRotate).toBe(true);
    expect(root.querySelector('.bokstaden-labels')?.classList.contains('bokstaden-labels--hidden')).toBe(true);
    expect(root.querySelector<HTMLElement>('.bokstaden-message')?.hidden).toBe(true);
    expect(root.textContent).not.toMatch(/[0-9]/);
    expect(root.lang).toBe('sv');
  });

  it('reloads at the interval the server names and follows changed settings', async () => {
    const first = parseDisplay(apiDisplay());
    const second = parseDisplay({ ...apiDisplay(), screen: { branch: null, theme: 'sky', rotate: 1, names: 1 } });
    const load = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    await start(load);
    calls = [];
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(2);
    expect(calls).toEqual(['theme:sky', 'update', 'focus:null', 'storm']);
  });

  it('builds a new town when the camera setting changes', async () => {
    const still = parseDisplay({ ...apiDisplay(), screen: { branch: 'CPL', theme: 'dunes', rotate: 0, names: 1 } });
    const load = vi.fn().mockResolvedValueOnce(parseDisplay(apiDisplay())).mockResolvedValueOnce(still);
    await start(load);
    calls = [];
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toEqual(['dispose', 'create:dunes:1', 'focus:CPL', 'storm']);
    expect(options?.autoRotate).toBe(false);
  });

  it('keeps the last picture when the network drops', async () => {
    const load = vi.fn().mockResolvedValueOnce(parseDisplay(apiDisplay())).mockRejectedValueOnce(new Error('offline'));
    await start(load);
    calls = [];
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toEqual([]);
    expect(root.querySelector<HTMLElement>('.bokstaden-message')?.hidden).toBe(true);
  });

  it('says the screen is not set up when the link is refused, and keeps asking', async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce(parseDisplay(apiDisplay()))
      .mockRejectedValueOnce(new NotSetUp())
      .mockResolvedValueOnce(parseDisplay(apiDisplay()));
    await start(load);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toContain('dispose');
    expect(root.querySelector('.bokstaden-message')?.textContent).toContain('inte inställd');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(3);
    expect(root.querySelector<HTMLElement>('.bokstaden-message')?.hidden).toBe(true);
  });

  it('shows a load error before the first picture', async () => {
    await start(vi.fn().mockRejectedValue(new Error('offline')));
    expect(root.querySelector('.bokstaden-message')?.textContent).not.toBe('');
    expect(root.querySelector<HTMLElement>('.bokstaden-message')?.hidden).toBe(false);
  });

  it('asks nothing without a valid secret', async () => {
    const load = vi.fn();
    await start(load, '#t=nope');
    expect(load).not.toHaveBeenCalled();
    expect(root.querySelector('.bokstaden-message')?.textContent).toContain('inte inställd');
  });

  it('says so when the browser has no 3D', async () => {
    const load = vi.fn();
    await startDisplay({ root, location: page, lang: 'en', load, webgl: false, reducedMotion: false });
    expect(load).not.toHaveBeenCalled();
    expect(root.querySelector('.bokstaden-message')?.textContent).toContain('3D');
  });

  it('falls back to English for languages without their own text', async () => {
    await startDisplay({ root, location: { ...page, hash: '' }, lang: 'de', webgl: true, reducedMotion: false });
    expect(root.querySelector('.bokstaden-message')?.textContent).toContain('not set up');
  });
});
