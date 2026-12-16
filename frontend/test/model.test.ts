// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import { branchOf, largest, parseState, quarters, StateFormatError, toWorld } from '../src/model';
import { apiWorld } from './fixtures';

describe('parseState', () => {
  const state = parseState(apiWorld());

  it('reads the season, the storm and the branches', () => {
    expect(state.k).toBe(5);
    expect(state.holdsDays).toBe(5);
    expect(state.season.cityLevel).toBe(1);
    expect(state.storm).toEqual({ kind: 'harbour', progress: 0.25, dam: 10, shares: { CPL: 100 }, choice: [] });
    expect(state.branches.map((b) => b.code)).toEqual(['CPL', 'MPL']);
    expect(state.you).toBe('CPL');
  });

  it('turns flags into booleans and keeps suppressed counts', () => {
    const cpl = branchOf(state, 'CPL');
    expect(cpl?.workshop).toBe(true);
    expect(cpl?.lampStreet).toBe(false);
    expect(cpl?.overdues).toEqual({ value: null, below: 5 });
    expect(cpl?.tasks[1]).toEqual({ page: 'pending', done: true, progress: 1 });
    expect(cpl?.income).toEqual({ light: 10, bricks: 8, cargo: 0, small: false });
    expect(branchOf(state, 'MPL')?.cap).toBeNull();
    expect(branchOf(state, null)).toBeUndefined();
  });

  it('reads plots of every state', () => {
    const plots = branchOf(state, 'CPL')?.plots ?? [];
    expect(plots.map((p) => p.state)).toEqual(['built', 'site', 'empty', 'locked', 'locked', 'site']);
    expect(plots[5]).toMatchObject({ item: 'townhall', helpers: 1 });
    expect(plots[1]).not.toHaveProperty('helpers');
  });

  it('reads a calm week and the last storm', () => {
    const calm = parseState(
      apiWorld({
        storm: { kind: null, progress: 0, dam: 0, shares: {}, choice: [] },
        last_storm: { week: '2026-12-07', kind: 'lamps', outcome: 'won', progress: 1, reward: 'statue', chapter: 2 },
      }),
    );
    expect(calm.storm.kind).toBeNull();
    expect(calm.lastStorm).toEqual({
      week: '2026-12-07',
      kind: 'lamps',
      outcome: 'won',
      progress: 1,
      reward: 'statue',
      chapter: 2,
    });
  });

  it.each([
    ['schema version', { schema_version: 1 }, '$.schema_version'],
    ['mode', { mode: 'personal' }, '$.mode'],
    ['storm kind', { storm: { kind: 'flood', progress: 0, dam: 0, shares: {}, choice: [] } }, '$.storm.kind'],
    ['progress', { storm: { kind: null, progress: 2, dam: 0, shares: {}, choice: [] } }, '$.storm.progress'],
    ['catalogue', { catalog: [{ id: 'castle', kind: '', cost: {} }] }, '$.catalog[0].id'],
    ['districts', { districts: {} }, '$.districts'],
    ['you', { you: { branch: 7 } }, '$.you.branch'],
  ])('rejects a bad %s', (_name, override, path) => {
    expect(() => parseState(apiWorld(override))).toThrow(StateFormatError);
    expect(() => parseState(apiWorld(override))).toThrow(path);
  });

  it('rejects something that is not an object', () => {
    expect(() => parseState(null)).toThrow('$');
    expect(() => parseState([])).toThrow('$');
  });
});

describe('toWorld', () => {
  it('turns plots into park decorations for the 3D town', () => {
    const world = toWorld(parseState(apiWorld()));
    expect(world.districts[0]?.decor).toEqual([
      { slot: 0, item: 'workshop' },
      { slot: 1, item: 'site' },
      { slot: 2, item: 'plot' },
      { slot: 5, item: 'site' },
    ]);
    expect(world.districts[1]).toMatchObject({ code: 'MPL', overdues: { value: 12 }, decor: [] });
  });
});

describe('helpers', () => {
  it('shows quarters as text', () => {
    expect(quarters(0.75)).toBe('3/4');
  });

  it('finds the largest common resource; ties go to the first', () => {
    expect(largest({ light: 3, bricks: 9, cargo: 9, sparks: 99 })).toBe('bricks');
    expect(largest({ light: 0, bricks: 0, cargo: 0, sparks: 0 })).toBe('light');
  });
});
