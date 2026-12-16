// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The game page with a stand-in for the 3D town: every pick and button works
// on a fake game client.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startApp, type AppOptions, type Memory } from '../src/app';
import { Refused, type Action, type GameClient } from '../src/client';
import { parseState, type GameState } from '../src/model';
import type { PickHit, TownOptions } from '../src/town3d';
import { Game } from '../demo/sim';
import { apiWorld } from './fixtures';

const town = vi.hoisted(() => ({
  options: null as TownOptions | null,
  calls: [] as string[],
}));

vi.mock('../src/town3d', () => ({
  createTown: (_c: unknown, _l: unknown, _w: unknown, _t: unknown, options: TownOptions) => {
    town.options = options;
    const log =
      (name: string) =>
      (...args: unknown[]): void => {
        town.calls.push(
          `${name}:${args.map((a) => (typeof a === 'string' || typeof a === 'number' ? String(a) : 'obj')).join(',')}`,
        );
      };
    return {
      update: log('update'),
      setTheme: log('setTheme'),
      setHour: log('setHour'),
      select: log('select'),
      celebrate: log('celebrate'),
      setStorm: log('setStorm'),
      resize: log('resize'),
      dispose: log('dispose'),
    };
  },
}));

class FakeClient implements GameClient {
  readonly actions: Action[] = [];
  refuse: string | null = null;
  constructor(public state: GameState) {}
  load(): Promise<GameState> {
    return Promise.resolve(this.state);
  }
  act(action: Action): Promise<void> {
    this.actions.push(action);
    return this.refuse ? Promise.reject(new Refused(this.refuse)) : Promise.resolve();
  }
}

const memory = (): Memory => {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
};

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

const pick = (kind: PickHit['kind'], district = 'CPL', index = 0): void => {
  town.options?.onPick?.({ kind, district, index, x: 10, y: 10 });
};

function clickText(root: HTMLElement, text: string): void {
  const target = [...root.querySelectorAll<HTMLElement>('button, a')].find((b) => b.textContent.includes(text));
  if (!target) throw new Error(`no button "${text}" in: ${root.textContent}`);
  target.click();
}

let root: HTMLElement;

async function start(client: GameClient, extra: Partial<AppOptions> = {}): Promise<void> {
  await startApp({
    root,
    client,
    lang: 'en',
    theme: 'city',
    memory: memory(),
    saveTheme: () => undefined,
    ...extra,
  });
  await flush();
}

beforeEach(() => {
  document.body.replaceChildren();
  root = document.createElement('main');
  document.body.append(root);
  town.options = null;
  town.calls = [];
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true })),
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as RenderingContext);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the plugin page', () => {
  it("shows the team, the storm and today's tasks with links into Koha", async () => {
    await start(new FakeClient(parseState(apiWorld())));
    const text = root.textContent;
    expect(text).toContain('Centerville');
    expect(text).toContain('Storm: harbour overflow');
    expect(text).toContain('Clear the harbour');
    const link = root.querySelector<HTMLAnchorElement>('.game-task a');
    expect(link?.getAttribute('href')).toBe('/cgi-bin/koha/circ/waitingreserves.pl');
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toBe('noopener');
    expect(text).toContain('Today the branch earned: +10 Light, +8 Bricks');
  });

  it('opens a card for every living thing', async () => {
    await start(new FakeClient(parseState(apiWorld())));
    const card = root.querySelector<HTMLElement>('.game-card');
    pick('boat');
    expect(card?.textContent).toContain('8 holds on the shelf');
    expect(card?.querySelector('a')?.getAttribute('href')).toBe('/cgi-bin/koha/circ/waitingreserves.pl');
    pick('van', 'MPL');
    expect(card?.textContent).toContain('Transfers to Midway: fewer than 5 on the road');
    pick('lamp', 'MPL', 0);
    expect(card?.textContent).toContain('overdue');
    pick('walker');
    expect(root.querySelector('.game-bubble')?.textContent).toContain('Hello!');
    town.options?.onSelect('CPL');
    expect(card?.textContent).toContain('Holds on the shelf: 8');
    expect(card?.querySelectorAll('a')).toHaveLength(5);
  });

  it('builds, contributes and uses buildings through the client', async () => {
    const client = new FakeClient(parseState(apiWorld()));
    await start(client);
    const card = root.querySelector<HTMLElement>('.game-card') as HTMLElement;

    pick('plot', 'CPL', 2);
    expect(card.textContent).not.toContain('Bridge'); // a bridge is already being built
    clickText(card, 'Start building');
    await flush();
    expect(client.actions.at(-1)).toEqual({ type: 'build', slot: 2, item: 'workshop' });

    pick('site', 'CPL', 5);
    expect(card.textContent).toContain('Branches helping: 1 of the 2 needed');
    clickText(card, 'Add resources');
    await flush();
    expect(client.actions.at(-1)).toEqual({ type: 'contribute', branch: 'CPL', slot: 5 });

    pick('building', 'CPL', 0);
    clickText(card, 'Turn 3 into 1 spark');
    await flush();
    expect(client.actions.at(-1)).toEqual({ type: 'convert' });

    clickText(root, 'Put 10 into the dam');
    await flush();
    expect(client.actions.at(-1)).toEqual({ type: 'dam' });
  });

  it('explains a refusal', async () => {
    const client = new FakeClient(parseState(apiWorld()));
    client.refuse = 'resources';
    await start(client);
    clickText(root, 'Put 10 into the dam');
    await flush();
    expect(root.querySelector('.game-toasts')?.textContent).toContain('Not enough resources yet.');
  });

  it('thanks another team once a day from this browser', async () => {
    const client = new FakeClient(parseState(apiWorld()));
    await start(client);
    pick('bird');
    clickText(root.querySelector('.game-card') as HTMLElement, 'Thank Midway');
    await flush();
    expect(client.actions.at(-1)).toEqual({ type: 'thank', to: 'MPL' });
    const again = [...root.querySelectorAll<HTMLButtonElement>('.game-card button')].find((b) =>
      b.textContent.includes('Midway'),
    );
    expect(again?.disabled).toBe(true);
  });

  it('lets a viewer without a branch look but not build', async () => {
    await start(new FakeClient(parseState(apiWorld({ you: { branch: null } }))));
    expect(root.textContent).toContain('you can look but not build');
    pick('plot', 'CPL', 2);
    expect(root.querySelector('.game-card')?.textContent).toContain('you can build only in your own');
  });

  it("reports last week's storm once, with its chapter", async () => {
    const state = parseState(
      apiWorld({
        last_storm: { week: '2026-12-07', kind: 'lamps', outcome: 'won', progress: 1, reward: 'statue', chapter: 1 },
      }),
    );
    await start(new FakeClient(state));
    const modal = root.querySelector<HTMLElement>('.game-modal');
    expect(modal?.textContent).toContain('held back');
    expect(modal?.textContent).toContain('Chapter 1');
  });

  it('switches worlds and has a text view', async () => {
    const saved: string[] = [];
    await start(new FakeClient(parseState(apiWorld())), { saveTheme: (id) => saved.push(id) });
    clickText(root.querySelector('.game-worlds') as HTMLElement, 'Sky islands');
    expect(saved).toEqual(['sky']);
    expect(town.calls).toContain('setTheme:sky');
    expect(root.textContent).toContain('Thunder over the docks');

    clickText(root, 'Text view');
    const text = root.querySelector<HTMLElement>('.bokstaden-text');
    expect(text?.hidden).toBe(false);
    expect(text?.textContent).toContain('Midway');
    expect(text?.textContent).toContain('being built: Bridge to a neighbour');
    clickText(text as HTMLElement, 'Show the town');
    expect(text?.hidden).toBe(true);
  });

  it('falls back to text without WebGL', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await start(new FakeClient(parseState(apiWorld())));
    expect(root.textContent).toContain('cannot show 3D');
    expect(root.querySelector<HTMLElement>('.bokstaden-stage')?.hidden).toBe(true);
  });

  it('chooses the storm with a lighthouse and lays the lamp street', async () => {
    const world = apiWorld({
      storm: { kind: 'harbour', progress: 0, dam: 0, shares: {}, choice: ['harbour', 'lamps'] },
    });
    const client = new FakeClient(parseState(world));
    await start(client);
    clickText(root.querySelector('.game-choice') as HTMLElement, 'Storm: lamps going out');
    await flush();
    expect(client.actions.at(-1)).toEqual({ type: 'chooseStorm', kind: 'lamps' });

    town.options?.onSelect('CPL');
    const lamp = [...root.querySelectorAll<HTMLButtonElement>('.game-card button')].find((b) =>
      b.textContent.includes('lamp street'),
    );
    expect(lamp?.disabled).toBe(true); // 12 light, 30 needed
  });

  it('gives over the bridge and shows a free plot of another branch', async () => {
    const world = apiWorld();
    const cpl = (world['districts'] as Record<string, unknown>[])[0] as Record<string, unknown>;
    cpl['plots'] = [{ slot: 0, state: 'built', item: 'bridge' }];
    cpl['bridge'] = 1;
    const client = new FakeClient(parseState(world));
    await start(client);
    pick('building', 'CPL', 0);
    clickText(root.querySelector('.game-card') as HTMLElement, 'Give 10 of your largest resource to Midway');
    await flush();
    expect(client.actions.at(-1)).toEqual({ type: 'gift' });

    pick('site', 'CPL', 9); // nothing there: no card change
    pick('building', 'MPL', 0);
    pick('plot', 'MPL', 0);
    expect(root.querySelector('.game-card')?.textContent).toContain('another branch');
  });

  it.each([
    ['partial', 'half held back'],
    ['passed', 'has passed. Nothing was lost'],
  ] as const)('reports a %s storm', async (outcome, words) => {
    const state = parseState(
      apiWorld({
        last_storm: { week: '2026-12-07', kind: 'transit', outcome, progress: 0.5, reward: null, chapter: null },
        storm: { kind: null, progress: 0, dam: 0, shares: {}, choice: [] },
      }),
    );
    await start(new FakeClient(state));
    expect(root.querySelector('.game-modal')?.textContent).toContain(words);
    expect(root.textContent).toContain('No storm this week');
  });

  it('tells a small branch it got the flat minimum, and celebrates new work', async () => {
    const world = apiWorld();
    const cpl = (world['districts'] as Record<string, unknown>[])[0] as Record<string, unknown>;
    cpl['income'] = { light: 6, bricks: 6, cargo: 4, small: 1 };
    const client = new FakeClient(parseState(world));
    await start(client);
    expect(root.querySelector('.game-toasts')?.textContent).toContain('flat minimum');

    const next = apiWorld();
    const d = (next['districts'] as Record<string, unknown>[])[0] as Record<string, unknown>;
    d['tasks'] = [
      { page: 'waiting', done: 1, progress: 1 },
      { page: 'pending', done: 1, progress: 1 },
    ];
    d['plots'] = [{ slot: 1, state: 'built', item: 'bridge' }];
    client.state = parseState(next);
    clickText(root, 'Put 10 into the dam');
    await flush();
    const toasts = root.querySelector('.game-toasts')?.textContent ?? '';
    expect(toasts).toContain('task "Clear the harbour');
    expect(toasts).toContain('"Bridge to a neighbour" is built');
    expect(town.calls).toContain('celebrate:CPL');
  });

  it('names things in the dunes world and goes full screen', async () => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    const request = vi.fn().mockResolvedValue(undefined);
    HTMLElement.prototype.requestFullscreen = request;
    await start(new FakeClient(parseState(apiWorld())), { theme: 'dunes' });
    pick('site', 'CPL', 5);
    expect(root.querySelector('.game-card')?.textContent).toContain('Hall of oases');
    clickText(root, 'Full screen');
    expect(request).toHaveBeenCalled();
  });

  it('gives hints from townspeople even on a calm day', async () => {
    const world = apiWorld({ storm: { kind: null, progress: 0, dam: 0, shares: {}, choice: [] } });
    ((world['districts'] as Record<string, unknown>[])[0] as Record<string, unknown>)['tasks'] = [];
    await start(new FakeClient(parseState(world)));
    pick('walker', '');
    expect(root.querySelector('.game-bubble')?.textContent).toContain('Each ship in the harbour is 5 holds');
  });

  it('explains an unexpected failure', async () => {
    const client = new FakeClient(parseState(apiWorld()));
    client.act = () => Promise.reject(new Error('network'));
    await start(client);
    clickText(root, 'Put 10 into the dam');
    await flush();
    expect(root.querySelector('.game-toasts')?.textContent).toContain('That did not work');
  });

  it('says so when the town cannot load', async () => {
    const client = new FakeClient(parseState(apiWorld()));
    client.load = () => Promise.reject(new Error('down'));
    await start(client);
    expect(root.textContent).toContain('Could not load the town');
  });
});

describe('the demo page', () => {
  it('works in the stand-in for Koha and ends the day', async () => {
    const game = new Game();
    await start(game, { demo: game });
    const modal = root.querySelector<HTMLElement>('.game-modal') as HTMLElement;
    expect(modal.textContent).toContain('You are the team of the Hamnen branch');
    clickText(modal, 'Start');

    const task = root.querySelector<HTMLButtonElement>('.game-task button');
    task?.click();
    expect(modal.hidden).toBe(false);
    expect(modal.textContent).toContain('/cgi-bin/koha/circ/');
    clickText(modal, ''.padEnd(0)); // the first button is the work itself
    await flush();
    expect(game.hoursLeft()).toBe(game.hoursTotal - 1);

    clickText(root, 'End the day');
    await flush();
    expect(game.hoursLeft()).toBe(game.hoursTotal);
  });
});
