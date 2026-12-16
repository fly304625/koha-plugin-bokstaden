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
