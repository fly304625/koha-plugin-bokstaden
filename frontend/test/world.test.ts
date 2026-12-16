// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import { newlyCompleted, parseWorld, WorldFormatError } from '../src/world';
import { apiWorld } from './fixtures';

describe('parseWorld', () => {
  it('converts valid API data', () => {
    const w = parseWorld(apiWorld());
    expect(w.k).toBe(5);
    const d = w.districts[0];
    expect(d?.activity.renew).toEqual({ value: null, below: 5 });
    expect(d?.holdsOld).toEqual({ value: 6 });
    expect(d?.quests[0]?.coins).toBe(30);
    expect(d?.coins).toBe(70);
    expect(d?.decor).toEqual([{ slot: 2, item: 'fountain' }]);
    expect(d?.thanks).toBe(3);
    expect(w.catalog[0]).toEqual({ id: 'bench', cost: 20 });
    expect(w.slots).toBe(6);
    expect(w.you.branch).toBe('CPL');
    expect(parseWorld(apiWorld({ you: { branch: null } })).you.branch).toBeNull();
  });

  it.each([
    ['wrong schema version', { schema_version: 2 }],
    ['unknown mode', { mode: 'personal' }],
    ['districts not an array', { districts: {} }],
    ['catalog not an array', { catalog: {} }],
    ['bad viewer branch', { you: { branch: 7 } }],
    ['negative coins', { districts: [{ ...(apiWorld().districts as object[])[0], coins: -1 }] }],
    [
      'bad decoration',
      { districts: [{ ...(apiWorld().districts as object[])[0], decor: [{ slot: 'x', item: 'a' }] }] },
    ],
    ['negative count', { districts: [{ ...(apiWorld().districts as object[])[0], overdues: { value: -1 } }] }],
    ['light out of range', { districts: [{ ...(apiWorld().districts as object[])[0], light: 2 }] }],
    [
      'bad quest status',
      {
        districts: [
          { ...(apiWorld().districts as object[])[0], quests: [{ id: 'x', status: 'maybe', progress: 0, reward: {} }] },
        ],
      },
    ],
  ])('rejects %s', (_name, override) => {
    expect(() => parseWorld(apiWorld(override))).toThrow(WorldFormatError);
  });

  it('rejects non-objects', () => {
    expect(() => parseWorld(null)).toThrow(WorldFormatError);
    expect(() => parseWorld([])).toThrow(WorldFormatError);
  });

  it('defaults missing coins to zero', () => {
    const district = {
      ...(apiWorld().districts as object[])[0],
      quests: [{ id: 'x', status: 'open', progress: 0, reward: {} }],
    };
    expect(parseWorld(apiWorld({ districts: [district] })).districts[0]?.quests[0]?.coins).toBe(0);
  });
});

describe('newlyCompleted', () => {
  it('returns nothing on first load', () => {
    expect(newlyCompleted(null, parseWorld(apiWorld()))).toEqual([]);
  });

  it('detects quests that switched from open to done', () => {
    const before = parseWorld(apiWorld());
    const district = {
      ...(apiWorld().districts as object[])[0],
      quests: [
        { id: 'holds.waiting.long', status: 'done', progress: 1, reward: { coins: 30 } },
        { id: 'town.awake', status: 'done', progress: 1, reward: { coins: 10 } },
      ],
    };
    const after = parseWorld(apiWorld({ districts: [district] }));
    expect(newlyCompleted(before, after).map((c) => c.quest.id)).toEqual(['holds.waiting.long']);
  });
});
