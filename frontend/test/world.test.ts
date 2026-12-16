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
  });

  it.each([
    ['wrong schema version', { schema_version: 2 }],
    ['unknown mode', { mode: 'personal' }],
    ['districts not an array', { districts: {} }],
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
