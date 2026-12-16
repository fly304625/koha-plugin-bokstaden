// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { parseWorld, type World } from './world';

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Bokstaden API responded with HTTP ${String(status)}`);
    this.name = 'ApiError';
  }
}

/** Fetches the world from the plugin's own endpoint. Same origin only; cookies carry the Koha session. */
export async function fetchWorld(apiBase: string, signal?: AbortSignal): Promise<World> {
  if (!apiBase.startsWith('/')) throw new Error('apiBase must be a same-origin path');

  const response = await fetch(`${apiBase}/world`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    ...(signal ? { signal } : {}),
  });
  if (!response.ok) throw new ApiError(response.status);

  return parseWorld(await response.json());
}

/** Koha puts the session's CSRF token in a meta tag on every staff page; the REST API wants it on changes. */
function csrfToken(doc: Document = document): string {
  return doc.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
}

/** Reason the server gave for refusing a change, e.g. "coins" or "taken"; empty if none. */
export class ChangeRefused extends ApiError {
  constructor(
    status: number,
    readonly reason: string,
  ) {
    super(status);
    this.name = 'ChangeRefused';
  }
}

async function send(apiBase: string, method: 'POST' | 'DELETE', path: string, body?: unknown): Promise<unknown> {
  if (!apiBase.startsWith('/')) throw new Error('apiBase must be a same-origin path');

  const headers: Record<string, string> = { Accept: 'application/json', 'CSRF-TOKEN': csrfToken() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${apiBase}${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.status === 204) return null;
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const reason =
      typeof json === 'object' && json !== null && typeof (json as { error?: unknown }).error === 'string'
        ? (json as { error: string }).error
        : '';
    throw new ChangeRefused(response.status, reason);
  }
  return json;
}

/** Builds a decoration on a plot of the viewer's own district, paid with team coins. */
export async function buildDecor(apiBase: string, slot: number, item: string): Promise<void> {
  await send(apiBase, 'POST', '/decor', { slot, item });
}

/** Clears a plot of the viewer's own district. Coins are not refunded. */
export async function removeDecor(apiBase: string, slot: number): Promise<void> {
  await send(apiBase, 'DELETE', `/decor/${String(slot)}`);
}

/** Thanks the team of another branch. The server does not store who sent it. */
export async function sendThanks(apiBase: string, to: string): Promise<void> {
  await send(apiBase, 'POST', '/thanks', { to });
}
