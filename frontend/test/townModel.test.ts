// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import {
  decorSpot,
  lanternCount,
  MAX_LANTERNS,
  darkLampPositions,
  darkLamps,
  harbour,
  pick,
  seeded,
  stormLevel,
  sunAt,
  TILE,
  townLayout,
  vanCount,
  walkerCount,
} from '../src/townModel';

describe('townLayout', () => {
  it('places one district per branch without overlaps', () => {
    for (const n of [1, 2, 3, 4, 6, 7, 11]) {
      const { placements } = townLayout(n);
      expect(placements).toHaveLength(n);
      for (const [i, a] of placements.entries()) {
        for (const b of placements.slice(i + 1)) {
          const apart = Math.abs(a.x - b.x) >= TILE || Math.abs(a.z - b.z) >= TILE;
          expect(apart, `${String(n)} districts`).toBe(true);
        }
      }
    }
  });

  it('gives every district a river on one side', () => {
    const layout = townLayout(6);
    for (const p of layout.placements) {
      const edge = p.riverInFront ? p.z + TILE : p.z;
      const touches = layout.rivers.some((r) =>
        p.riverInFront ? r.z0 > edge - 1 && r.z0 < edge + 1.5 : r.z1 < edge + 1 && r.z1 > edge - 1.5,
      );
      expect(touches).toBe(true);
    }
  });

  it('centres the island and adds avenues between columns', () => {
    const layout = townLayout(6);
    const xs = layout.placements.map((p) => p.x);
    expect(Math.min(...xs) + Math.max(...xs) + TILE).toBeCloseTo(0);
    expect(layout.avenues).toHaveLength(2);
    expect(layout.rivers).toHaveLength(1);
    expect(townLayout(7).rivers).toHaveLength(2);
    expect(townLayout(2).avenues).toHaveLength(1);
  });

  it('copes with an empty town', () => {
    expect(townLayout(0).placements).toHaveLength(0);
    expect(townLayout(0).width).toBeGreaterThan(0);
  });
});

describe('harbour', () => {
  it('shows suppressed counts as mist, never as boats', () => {
    expect(harbour({ value: null, below: 5 }, 1)).toEqual({ carriers: 0, rusty: 0, mist: true });
  });

  it('draws one boat per five holds, capped', () => {
    expect(harbour({ value: 12 }, 0).carriers).toBe(2);
    expect(harbour({ value: 500 }, 0).carriers).toBe(6);
    expect(harbour({ value: 0 }, 0)).toEqual({ carriers: 0, rusty: 0, mist: false });
    expect(harbour({ value: 3 }, 0).mist).toBe(true);
  });

  it('rusts a share of the boats', () => {
    expect(harbour({ value: 20 }, 0.5).rusty).toBe(2);
    expect(harbour({ value: 20 }, 7).rusty).toBe(4);
  });
});

describe('street lamps', () => {
  it('never darkens a lamp for a suppressed or zero count', () => {
    expect(darkLamps({ value: null, below: 5 })).toBe(0);
    expect(darkLamps({ value: 0 })).toBe(0);
  });

  it('darkens one lamp per ten overdue items, up to all', () => {
    expect(darkLamps({ value: 7 })).toBe(1);
    expect(darkLamps({ value: 25 })).toBe(3);
    expect(darkLamps({ value: 999 })).toBe(5);
  });

  it('spreads dark lamps along the street', () => {
    expect([...darkLampPositions(2)]).toEqual([2, 0]);
    expect(darkLampPositions(9).size).toBe(5);
    expect(darkLampPositions(-1).size).toBe(0);
  });
});

describe('street life', () => {
  it('follows the light level', () => {
    expect(vanCount(0)).toBe(0);
    expect(vanCount(1)).toBe(3);
    expect(vanCount(5)).toBe(3);
    expect(walkerCount(0)).toBe(2);
    expect(walkerCount(1)).toBe(8);
    expect(walkerCount(-1)).toBe(2);
  });
});

describe('sunAt', () => {
  it('is day at noon, night at midnight and twilight at sunset', () => {
    expect(sunAt(12).daylight).toBe(1);
    expect(sunAt(0).night).toBe(1);
    expect(sunAt(18).twilight).toBeCloseTo(1);
    expect(sunAt(12).twilight).toBe(0);
  });

  it('can cap daylight for night themes', () => {
    expect(sunAt(12, 0.1).daylight).toBe(0.1);
  });
});

describe('seeded and pick', () => {
  it('repeats for the same seed', () => {
    const a = seeded('CPL');
    const b = seeded('CPL');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(seeded('FFL')()).not.toBe(seeded('CPL')());
  });

  it('picks from a list and refuses an empty one', () => {
    expect(pick(['a'], () => 0.99)).toBe('a');
    expect(pick(['a', 'b'], () => 0.6)).toBe('b');
    expect(() => pick([], () => 0)).toThrow();
  });
});

describe('decorations and lanterns', () => {
  it('puts two plots on each park lawn', () => {
    const spots = [0, 1, 2, 3, 4, 5].map((s) => decorSpot(s, 0));
    expect(new Set(spots.map((p) => p.join())).size).toBe(6);
    for (const [x, z] of spots) {
      expect(x).toBeGreaterThan(0.5);
      expect(x).toBeLessThan(9.5);
      expect(Math.abs(z - 2)).toBeLessThan(0.61);
    }
    expect(decorSpot(2, 2)[1]).toBe(8);
  });

  it('caps the lanterns', () => {
    expect(lanternCount(0)).toBe(0);
    expect(lanternCount(3)).toBe(3);
    expect(lanternCount(40)).toBe(MAX_LANTERNS);
    expect(lanternCount(-2)).toBe(0);
  });
});

describe('stormLevel', () => {
  it('is calm without a storm', () => {
    expect(stormLevel(null, 0, 3)).toBe(0);
  });

  it('blows harder as the week goes on and calms as the town fixes things', () => {
    expect(stormLevel('lamps', 0, 0)).toBeCloseTo(0.35);
    expect(stormLevel('lamps', 0, 6)).toBeGreaterThan(stormLevel('lamps', 0, 1));
    expect(stormLevel('lamps', 1, 6)).toBe(0);
    expect(stormLevel('lamps', 0, 3, 5)).toBeCloseTo(0.35 + 0.36);
  });
});
