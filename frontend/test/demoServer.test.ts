// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { DemoServer, lightLevel, suppress, THANKS_PER_DAY } from '../demo/server';
import { parseWorld } from '../src/world';

const fixedNow = (): Date => new Date('2026-12-16T12:00:00Z');
const world = (server: DemoServer) => parseWorld(server.handle('GET', '/world', undefined).body);

describe('demo server privacy rules', () => {
  it('hides counts between zero and k', () => {
    expect(suppress(0)).toEqual({ value: 0 });
    expect(suppress(4)).toEqual({ value: null, below: 5 });
    expect(suppress(5)).toEqual({ value: 5 });
  });

  it('maps activity to five coarse light levels', () => {
    expect(lightLevel(0, 100)).toBe(0);
    expect(lightLevel(3, 100)).toBe(0.25);
    expect(lightLevel(50, 100)).toBe(0.5);
    expect(lightLevel(100, 100)).toBe(1);
  });

  it('never returns a visible count below k', () => {
    const server = new DemoServer({ now: fixedNow });
    for (let i = 0; i < 20; i++) {
      for (const d of world(server).districts) {
        const counts = [...Object.values(d.activity), d.holdsWaiting, d.holdsOld, d.overdues];
        for (const c of counts) expect(c.value === null || c.value === 0 || c.value >= 5).toBe(true);
      }
    }
  });
});

describe('demo server town actions', () => {
  it('serves a world the frontend accepts, the same for every visitor', () => {
    const a = world(new DemoServer({ now: fixedNow }));
    const b = world(new DemoServer({ now: fixedNow }));
    expect(a).toEqual(b);
    expect(a.you.branch).toBe('CEN');
    expect(a.districts.length).toBeGreaterThan(3);
  });

  it('builds with team coins and refuses taken plots or too few coins', () => {
    const server = new DemoServer({ now: fixedNow });
    const before = world(server).districts[0]?.coins ?? 0;
    expect(server.handle('POST', '/decor', { slot: 0, item: 'bench' }).status).toBe(201);
    expect(world(server).districts[0]?.coins).toBe(before - 20);
    expect(server.handle('POST', '/decor', { slot: 0, item: 'flowers' }).body).toEqual({ error: 'taken' });
    expect(server.handle('POST', '/decor', { slot: 9, item: 'bench' }).body).toEqual({ error: 'slot' });
    expect(server.handle('POST', '/decor', { slot: 1, item: 'castle' }).body).toEqual({ error: 'item' });
    for (const slot of [1, 2, 4, 5]) server.handle('POST', '/decor', { slot, item: 'statue' });
    expect(server.handle('DELETE', '/decor/0', undefined).status).toBe(204);
    expect(server.handle('DELETE', '/decor/0', undefined).status).toBe(404);
  });

  it('refuses a build the team cannot pay for', () => {
    const server = new DemoServer({ now: fixedNow });
    const replies = [0, 1, 2, 4, 5].map((slot) => server.handle('POST', '/decor', { slot, item: 'statue' }));
    expect(replies.some((r) => (r.body as { error?: string }).error === 'coins')).toBe(true);
  });

  it('accepts thanks for other branches up to the daily limit', () => {
    const server = new DemoServer({ now: fixedNow });
    expect(server.handle('POST', '/thanks', { to: 'CEN' }).body).toEqual({ error: 'own_branch' });
    expect(server.handle('POST', '/thanks', { to: 'XXX' }).body).toEqual({ error: 'unknown_branch' });
    let last = 0;
    for (let i = 0; i < THANKS_PER_DAY + 1; i++) last = server.handle('POST', '/thanks', { to: 'HAM' }).status;
    expect(last).toBe(429);
  });

  it('answers unknown routes with 404', () => {
    expect(new DemoServer().handle('GET', '/nope', undefined).status).toBe(404);
  });
});
