// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, HttpClient } from '../src/api';
import { Refused, type Action } from '../src/client';
import { apiWorld } from './fixtures';

const base = '/api/v1/contrib/bokstaden';

afterEach(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  document.head.replaceChildren();
  const meta = document.createElement('meta');
  meta.name = 'csrf-token';
  meta.content = 'token-123';
  document.head.append(meta);
});

describe('HttpClient.load', () => {
  it('calls the same-origin endpoint with the session cookie', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(apiWorld()), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const state = await new HttpClient(base).load();
    expect(state.branches).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledWith(`${base}/world`, expect.objectContaining({ credentials: 'same-origin' }));
  });

  it('throws ApiError on HTTP errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 403 })));
    await expect(new HttpClient(base).load()).rejects.toBeInstanceOf(ApiError);
  });

  it('refuses absolute URLs', () => {
    expect(() => new HttpClient('https://evil.example')).toThrow('same-origin');
  });
});

describe('HttpClient.act', () => {
  it.each<[Action, string, unknown]>([
    [{ type: 'build', slot: 2, item: 'workshop' }, '/build', { slot: 2, item: 'workshop' }],
    [{ type: 'contribute', branch: 'MPL', slot: 5 }, '/contribute', { branch: 'MPL', slot: 5 }],
    [{ type: 'lampStreet' }, '/lamp-street', undefined],
    [{ type: 'convert' }, '/convert', undefined],
    [{ type: 'gift' }, '/gift', undefined],
    [{ type: 'dam' }, '/dam', undefined],
    [{ type: 'chooseStorm', kind: 'lamps' }, '/storm', { kind: 'lamps' }],
    [{ type: 'thank', to: 'MPL' }, '/thanks', { to: 'MPL' }],
  ])('%o posts to %s with the CSRF token', async (action, path, body) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    await new HttpClient(base).act(action);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${base}${path}`);
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['CSRF-TOKEN']).toBe('token-123');
    expect(init.body === undefined ? undefined : JSON.parse(init.body as string)).toEqual(body);
  });

  it('turns a refusal into its reason', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"resources"}', { status: 409 })));
    await expect(new HttpClient(base).act({ type: 'dam' })).rejects.toMatchObject({ reason: 'resources' });
  });

  it('gives a generic reason when the server says nothing useful', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('oops', { status: 500 })));
    const error = await new HttpClient(base).act({ type: 'dam' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Refused);
    expect((error as Refused).reason).toBe('change');
  });
});
