// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import { Refused } from '../src/client';
import { branchOf } from '../src/model';
import { Game } from '../demo/sim';

const reason = async (p: Promise<void>): Promise<string> =>
  p.then(
    () => 'ok',
    (e: unknown) => (e instanceof Refused ? e.reason : 'error'),
  );

describe('the demo game', () => {
  it('starts every visitor from the same town', async () => {
    const a = await new Game().load();
    const b = await new Game().load();
    expect(a.branches.map((x) => x.stock)).toEqual(b.branches.map((x) => x.stock));
    expect(a.you).toBe('HAM');
    expect(a.storm.kind).not.toBeNull();
  });

  it('hides small counts as the plugin does', async () => {
    const state = await new Game().load();
    for (const b of state.branches)
      for (const c of [b.holdsWaiting, b.holdsOld, b.overdues, b.pending, b.transit])
        expect(c.value === null || c.value === 0 || c.value >= 5).toBe(true);
  });

  it('moves a task forward only with work in Koha, within the work hours', async () => {
    const game = new Game();
    const task = branchOf(await game.load(), 'HAM')?.tasks[0];
    expect(task?.done).toBe(false);
    for (let i = 0; i < game.hoursTotal; i++) expect(game.work(task?.page ?? 'overdue')).toBe(true);
    expect(game.work('overdue')).toBe(false);
    expect(game.hoursLeft()).toBe(0);
    game.endDay();
    expect(game.hoursLeft()).toBe(game.hoursTotal);
  });

  it('answers changes like the server, with reasons', async () => {
    const game = new Game();
    expect(await reason(game.act({ type: 'build', slot: 0, item: 'pier' }))).toBe('ok');
    expect(await reason(game.act({ type: 'build', slot: 0, item: 'pier' }))).toBe('taken');
    expect(await reason(game.act({ type: 'contribute', branch: 'EKB', slot: 0 }))).toBe('slot');
    expect(await reason(game.act({ type: 'thank', to: 'CEN' }))).toBe('ok');
    expect(await reason(game.act({ type: 'thank', to: 'CEN' }))).toBe('again');
    expect(await reason(game.act({ type: 'convert' }))).toBe('ok');
    expect(await reason(game.act({ type: 'convert' }))).toBe('used');
    expect(await reason(game.act({ type: 'chooseStorm', kind: 'lamps' }))).toBe('choice');
    expect(await reason(game.act({ type: 'gift' }))).toBe('resources');
    expect(await reason(game.act({ type: 'lampStreet' }))).toBe('resources');
    expect(await reason(game.act({ type: 'dam' }))).toBe('ok');
  });

  it('plays a whole week and reports the storm', async () => {
    const game = new Game();
    for (let d = 0; d < game.weekDays; d++) game.endDay();
    const state = await game.load();
    expect(state.season.week).toBe(2);
    expect(state.day).toBe(0);
    expect(state.lastStorm?.week).toBe('1.1');
    expect(['won', 'partial', 'passed']).toContain(state.lastStorm?.outcome);
  });
});
