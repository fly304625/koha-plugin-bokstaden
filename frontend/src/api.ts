// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { Refused, type Action, type GameClient } from './client';
import { parseState, type GameState } from './model';

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Bokstaden API responded with HTTP ${String(status)}`);
    this.name = 'ApiError';
  }
}

/** Koha puts the session's CSRF token in a meta tag on every staff page; the plugin checks it on changes. */
function csrfToken(doc: Document = document): string {
  return doc.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
}

function route(action: Action): { path: string; body?: unknown } {
  switch (action.type) {
    case 'build':
      return { path: '/build', body: { slot: action.slot, item: action.item } };
    case 'contribute':
      return { path: '/contribute', body: { branch: action.branch, slot: action.slot } };
    case 'lampStreet':
      return { path: '/lamp-street' };
    case 'convert':
      return { path: '/convert' };
    case 'gift':
      return { path: '/gift' };
    case 'dam':
      return { path: '/dam' };
    case 'chooseStorm':
      return { path: '/storm', body: { kind: action.kind } };
    case 'thank':
      return { path: '/thanks', body: { to: action.to } };
  }
}

/** The plugin's own REST API. Same origin only; cookies carry the Koha session. */
export class HttpClient implements GameClient {
  constructor(private readonly apiBase: string) {
    if (!apiBase.startsWith('/')) throw new Error('apiBase must be a same-origin path');
  }

  async load(): Promise<GameState> {
    const response = await fetch(`${this.apiBase}/world`, {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new ApiError(response.status);
    return parseState(await response.json());
  }

  async act(action: Action): Promise<void> {
    const { path, body } = route(action);
    const headers: Record<string, string> = { Accept: 'application/json', 'CSRF-TOKEN': csrfToken() };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${this.apiBase}${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.ok) return;
    const json: unknown = await response.json().catch(() => null);
    const reason =
      typeof json === 'object' && json !== null && typeof (json as { error?: unknown }).error === 'string'
        ? (json as { error: string }).error
        : '';
    throw new Refused(reason);
  }
}
