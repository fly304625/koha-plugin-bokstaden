// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, buildDecor, ChangeRefused, fetchWorld, removeDecor, sendThanks } from '../src/api';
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

describe('changes', () => {
  const base = '/api/v1/contrib/bokstaden';

  it('sends the CSRF token and JSON body', async () => {
    document.head.replaceChildren();
    const meta = document.createElement('meta');
    meta.name = 'csrf-token';
    meta.content = 'tok123';
    document.head.append(meta);
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"coins":10}', { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    await buildDecor(base, 2, 'bench');
    expect(fetchMock).toHaveBeenCalledWith(
      `${base}/decor`,
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        body: '{"slot":2,"item":"bench"}',
        headers: expect.objectContaining({ 'CSRF-TOKEN': 'tok123', 'Content-Type': 'application/json' }) as unknown,
      }),
    );
  });

  it('removes and thanks', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    await removeDecor(base, 3);
    await sendThanks(base, 'MPL');
    const calls = fetchMock.mock.calls as [string, RequestInit][];
    expect(calls.map(([url, init]) => [url, init.method])).toEqual([
      [`${base}/decor/3`, 'DELETE'],
      [`${base}/thanks`, 'POST'],
    ]);
  });

  it('reports the reason of a refusal', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"coins"}', { status: 409 })));
    const error: unknown = await buildDecor(base, 0, 'statue').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ChangeRefused);
    expect((error as ChangeRefused).reason).toBe('coins');
    expect((error as ChangeRefused).status).toBe(409);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('oops', { status: 500 })));
    const plain: unknown = await sendThanks(base, 'X').catch((e: unknown) => e);
    expect((plain as ChangeRefused).reason).toBe('');
  });

  it('refuses absolute URLs', async () => {
    await expect(sendThanks('https://evil.example', 'X')).rejects.toThrow('same-origin');
  });
});
