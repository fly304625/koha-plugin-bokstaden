// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

const bag = (light = 0, bricks = 0, cargo = 0, sparks = 0): Record<string, number> => ({
  light,
  bricks,
  cargo,
  sparks,
});

/** GET /world as the plugin sends it (schema version 2). */
export function apiWorld(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schema_version: 2,
    generated_at: '2026-12-16T09:00:00Z',
    mode: 'team',
    k: 5,
    holds_days: 5,
    season: { number: 1, week: 1, weeks: 12, city_level: 1, wins: 0 },
    day: 2,
    storm: { kind: 'harbour', progress: 0.25, dam: 10, shares: { CPL: 100 }, choice: [] },
    last_storm: null,
    catalog: [
      { id: 'workshop', kind: '', cost: bag(0, 40) },
      { id: 'bridge', kind: '', cost: bag(0, 40, 40) },
      { id: 'townhall', kind: 'shared', cost: bag(60, 60, 40) },
      { id: 'fountain', kind: 'rare', cost: bag() },
    ],
    slots: 6,
    districts: [
      {
        code: 'CPL',
        name: 'Centerville',
        activity: {
          issue: { value: 40 },
          renew: { value: null, below: 5 },
          return: { value: 60 },
          localuse: { value: 0 },
        },
        holds: { waiting: { value: 8 }, old: { value: 6 } },
        overdues: { value: null, below: 5 },
        pending: { value: 7 },
        transit: { value: 0 },
        light: 1,
        rust: 0.75,
        thanks: 3,
        stock: bag(12, 30, 5, 2),
        cap: 150,
        lamp_street: 0,
        workshop: 1,
        bridge: 0,
        plots: [
          { slot: 0, state: 'built', item: 'workshop' },
          { slot: 1, state: 'site', item: 'bridge', paid: bag(0, 10, 0) },
          { slot: 2, state: 'empty' },
          { slot: 3, state: 'locked' },
          { slot: 4, state: 'locked' },
          { slot: 5, state: 'site', item: 'townhall', paid: bag(20, 0, 0), helpers: 1 },
        ],
        tasks: [
          { page: 'waiting', done: 0, progress: 0.5 },
          { page: 'pending', done: 1, progress: 1 },
        ],
        income: { light: 10, bricks: 8, cargo: 0, small: 0 },
        neighbour: 'MPL',
      },
      {
        code: 'MPL',
        name: 'Midway',
        activity: {
          issue: { value: null, below: 5 },
          renew: { value: 0 },
          return: { value: 0 },
          localuse: { value: 0 },
        },
        holds: { waiting: { value: 0 }, old: { value: 0 } },
        overdues: { value: 12 },
        pending: { value: 0 },
        transit: { value: null, below: 5 },
        light: 0.25,
        rust: 0,
        thanks: 0,
        stock: bag(),
        cap: null,
        lamp_street: 1,
        workshop: 0,
        bridge: 0,
        plots: [],
        tasks: [],
        income: null,
        neighbour: null,
      },
    ],
    you: { branch: 'CPL' },
    ...overrides,
  };
}
