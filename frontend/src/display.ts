// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * A lobby screen: the town full-screen, no buttons, no login, no numbers.
 * The page is opened from a link that ends in `#t=<secret>`. The secret stays
 * in the fragment, which browsers never send to a server or in a Referer; the
 * page sends it only to the plugin's GET /display, in its own header, without
 * cookies. The answer is a picture (see Koha::Plugin::Bokstaden::Display).
 */

import { isThemeId, type ThemeId } from './themes';
import { LAMPS, MAX_CARRIERS, MAX_LANTERNS, stormLevel } from './townModel';
import type { Decoration, District, World } from './world';

export const TOKEN_HEADER = 'X-Bokstaden-Display';

export interface ScreenSettings {
  /** District the camera stays on, or null for the whole town. */
  readonly branch: string | null;
  readonly theme: ThemeId;
  readonly rotate: boolean;
  readonly names: boolean;
}

export interface DisplayState {
  readonly refreshMs: number;
  readonly screen: ScreenSettings;
  /** 0 … 1: how hard this week's storm blows. */
  readonly storm: number;
  readonly world: World;
}

export class DisplayFormatError extends Error {
  constructor(path: string, expected: string) {
    super(`Invalid display data at ${path}: expected ${expected}`);
    this.name = 'DisplayFormatError';
  }
}

/** The screen has no valid link: display mode is off, or the secret is missing, wrong or replaced. */
export class NotSetUp extends Error {
  constructor() {
    super('This screen has no valid link');
    this.name = 'NotSetUp';
  }
}

type Json = Record<string, unknown>;

function obj(value: unknown, path: string): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new DisplayFormatError(path, 'object');
  return value as Json;
}

function str(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new DisplayFormatError(path, 'string');
  return value;
}

function int(value: unknown, path: string, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max)
    throw new DisplayFormatError(path, `integer in [0, ${String(max)}]`);
  return value;
}

function ratio(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1)
    throw new DisplayFormatError(path, 'number in [0, 1]');
  return value;
}

function flag(value: unknown, path: string): boolean {
  return int(value, path, 1) === 1;
}

function list(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new DisplayFormatError(path, 'array');
  return value as unknown[];
}

function decoration(value: unknown, path: string): Decoration {
  const o = obj(value, path);
  return { slot: int(o['slot'], `${path}.slot`), item: str(o['item'], `${path}.item`) };
}

function district(value: unknown, path: string): District {
  const o = obj(value, path);
  const carriers = int(o['boats'], `${path}.boats`, MAX_CARRIERS);
  return {
    code: str(o['code'], `${path}.code`),
    name: str(o['name'], `${path}.name`),
    light: ratio(o['light'], `${path}.light`),
    harbour: {
      carriers,
      rusty: int(o['rusty'], `${path}.rusty`, carriers),
      mist: flag(o['mist'], `${path}.mist`),
    },
    darkLamps: int(o['dark_lamps'], `${path}.dark_lamps`, LAMPS),
    lanterns: int(o['lanterns'], `${path}.lanterns`, MAX_LANTERNS),
    decor: list(o['decor'], `${path}.decor`).map((d, i) => decoration(d, `${path}.decor[${String(i)}]`)),
  };
}

/** Validates untrusted JSON from GET /display. */
export function parseDisplay(input: unknown): DisplayState {
  const o = obj(input, '$');
  if (o['schema_version'] !== 1) throw new DisplayFormatError('$.schema_version', '1');
  const screen = obj(o['screen'], '$.screen');
  const theme = screen['theme'];
  if (!isThemeId(theme)) throw new DisplayFormatError('$.screen.theme', 'a world');
  const branch = screen['branch'];
  const storm = obj(o['storm'], '$.storm');
  const kind = storm['kind'];
  if (kind !== null && typeof kind !== 'string') throw new DisplayFormatError('$.storm.kind', 'string or null');
  return {
    refreshMs: Math.max(30, int(o['refresh_seconds'], '$.refresh_seconds')) * 1000,
    screen: {
      branch: branch === null ? null : str(branch, '$.screen.branch'),
      theme,
      rotate: flag(screen['rotate'], '$.screen.rotate'),
      names: flag(screen['names'], '$.screen.names'),
    },
    storm: stormLevel(kind, ratio(storm['progress'], '$.storm.progress'), int(o['day'], '$.day', 6)),
    world: {
      districts: list(o['districts'], '$.districts').map((d, i) => district(d, `$.districts[${String(i)}]`)),
    },
  };
}

/** The secret from the page's fragment (`#t=…`), or null when it is missing or malformed. */
export function tokenFrom(hash: string): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('t');
  return token !== null && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

/** The plugin's API base for a page served from `<base>/static/assets/display.html`. */
export function apiBaseFrom(pathname: string): string {
  const at = pathname.indexOf('/static/');
  if (at <= 0) throw new Error('The display page must be served from the plugin’s static route');
  return pathname.slice(0, at);
}

/** Asks the plugin for the screen's picture. Never sends cookies: the secret is the only credential. */
export async function loadDisplay(apiBase: string, token: string): Promise<DisplayState> {
  const response = await fetch(`${apiBase}/display`, {
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    headers: { Accept: 'application/json', [TOKEN_HEADER]: token },
  });
  if (response.status === 404) throw new NotSetUp();
  if (!response.ok) throw new Error(`Bokstaden API responded with HTTP ${String(response.status)}`);
  return parseDisplay(await response.json());
}
