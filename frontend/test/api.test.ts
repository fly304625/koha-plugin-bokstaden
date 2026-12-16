// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchWorld } from '../src/api';
import { apiWorld } from './fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchWorld', () => {
  it('calls the same-origin endpoint with the session cookie', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(apiWorld()), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const world = await fetchWorld('/api/v1/contrib/bokstaden');
    expect(world.districts).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/contrib/bokstaden/world',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
  });

  it('throws ApiError on HTTP errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 403 })));
    await expect(fetchWorld('/api/v1/contrib/bokstaden')).rejects.toBeInstanceOf(ApiError);
  });

  it('refuses absolute URLs', async () => {
    await expect(fetchWorld('https://evil.example')).rejects.toThrow('same-origin');
  });
});
