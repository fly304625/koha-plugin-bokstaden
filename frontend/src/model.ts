// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * The game as the server sends it (GET /world), validated, and turned into
 * the render model of the 3D town. Every number here is a branch aggregate
 * after small-number suppression; progress values are quarters.
 */

import { darkLamps, harbour, lanternCount } from './townModel';
import type { Count, District, World } from './world';

export type Res = 'light' | 'bricks' | 'cargo' | 'sparks';
export const RESOURCES: readonly Res[] = ['light', 'bricks', 'cargo', 'sparks'];
export type Bag = Readonly<Record<Res, number>>;

export type BuildingId =
  | 'workshop'
  | 'warehouse'
  | 'pier'
  | 'bridge'
  | 'garden'
  | 'lighthouse'
  | 'townhall'
  | 'fountain'
  | 'statue'
  | 'gazebo';
const BUILDING_IDS: readonly BuildingId[] = [
  'workshop',
  'warehouse',
  'pier',
  'bridge',
  'garden',
  'lighthouse',
  'townhall',
  'fountain',
  'statue',
  'gazebo',
];

/** Koha pages a task can send you to. */
export type Page = 'waiting' | 'pending' | 'overdue' | 'transfers';
export const PAGES: readonly Page[] = ['waiting', 'pending', 'overdue', 'transfers'];
export type KohaPage = Page | 'circulation';

export type StormKind = 'harbour' | 'lamps' | 'transit';
const STORM_KINDS: readonly StormKind[] = ['harbour', 'lamps', 'transit'];

/** Why the server refused a change. */
export type Refusal =
  | 'resources'
  | 'taken'
  | 'used'
  | 'done'
  | 'full'
  | 'no_storm'
  | 'choice'
  | 'again'
  | 'limit'
  | 'csrf'
  | 'no_branch'
  | 'slot'
  | 'item'
  | 'not_yours'
  | 'change';

export const LAMP_STREET_COST = 30;
export const HALL_HELPERS = 3;

export type Plot =
  | { readonly slot: number; readonly state: 'locked' | 'empty' }
  | {
      readonly slot: number;
      readonly state: 'site';
      readonly item: BuildingId;
      readonly paid: Bag;
      /** Branches that helped, for a shared building. */
      readonly helpers?: number;
    }
  | { readonly slot: number; readonly state: 'built'; readonly item: BuildingId };

export interface Task {
  readonly page: Page;
  readonly done: boolean;
  /** 0 … 1 in quarters. */
  readonly progress: number;
}

export interface Income {
  readonly light: number;
  readonly bricks: number;
  readonly cargo: number;
  /** Fewer than k events: the branch got the flat minimum. */
  readonly small: boolean;
}

export interface Branch {
  readonly code: string;
  readonly name: string;
  readonly issues: Count;
  readonly holdsWaiting: Count;
  readonly holdsOld: Count;
  readonly overdues: Count;
  readonly pending: Count;
  readonly transit: Count;
  readonly light: number;
  readonly rust: number;
  readonly thanks: number;
  readonly stock: Bag;
  /** Limit of light, bricks and cargo; null with a warehouse. */
  readonly cap: number | null;
  readonly lampStreet: boolean;
  /** The workshop can convert today. */
  readonly workshop: boolean;
  readonly bridge: boolean;
  readonly plots: readonly Plot[];
  readonly tasks: readonly Task[];
  readonly income: Income | null;
  readonly neighbour: string | null;
}

export interface Storm {
  readonly kind: StormKind | null;
  readonly progress: number;
  readonly dam: number;
  /** Percent of the work per branch; branches with fewer than k fixes are left out. */
  readonly shares: Readonly<Record<string, number>>;
  /** With a lighthouse: the storms the town may choose between. */
  readonly choice: readonly StormKind[];
}

export interface LastStorm {
  readonly week: string;
  readonly kind: StormKind;
  readonly outcome: 'won' | 'partial' | 'passed';
  readonly progress: number;
  readonly reward: BuildingId | null;
  readonly chapter: number | null;
}

export interface CatalogItem {
  readonly id: BuildingId;
  readonly kind: '' | 'shared' | 'rare';
  readonly cost: Bag;
}

export interface GameState {
  readonly generatedAt: string;
  readonly k: number;
  /** Days after which a waiting hold counts as old. */
  readonly holdsDays: number;
  readonly season: {
    readonly number: number;
    readonly week: number;
    readonly weeks: number;
    readonly cityLevel: number;
    readonly wins: number;
  };
  /** 0 = Monday. */
  readonly day: number;
  readonly storm: Storm;
  readonly lastStorm: LastStorm | null;
  readonly catalog: readonly CatalogItem[];
  readonly slots: number;
  readonly branches: readonly Branch[];
  /** Branch the viewer is logged in at: the only district they can build in. */
  readonly you: string | null;
}

export class StateFormatError extends Error {
  constructor(path: string, expected: string) {
    super(`Invalid game data at ${path}: expected ${expected}`);
    this.name = 'StateFormatError';
  }
}

type Json = Record<string, unknown>;

function obj(value: unknown, path: string): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new StateFormatError(path, 'object');
  return value as Json;
}

function str(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new StateFormatError(path, 'string');
  return value;
}

function int(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0)
    throw new StateFormatError(path, 'non-negative integer');
  return value;
}

function ratio(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1)
    throw new StateFormatError(path, 'number in [0, 1]');
  return value;
}

function flag(value: unknown, path: string): boolean {
  return int(value, path) !== 0;
}

function list(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new StateFormatError(path, 'array');
  return value as unknown[];
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value))
    throw new StateFormatError(path, allowed.join(' | '));
  return value as T;
}

function nullable<T>(value: unknown, read: (v: unknown) => T): T | null {
  return value === null || value === undefined ? null : read(value);
}

function count(value: unknown, path: string): Count {
  const o = obj(value, path);
  if (o['value'] === null) return { value: null, below: int(o['below'], `${path}.below`) };
  return { value: int(o['value'], `${path}.value`) };
}

function bag(value: unknown, path: string): Bag {
  const o = obj(value, path);
  return {
    light: int(o['light'], `${path}.light`),
    bricks: int(o['bricks'], `${path}.bricks`),
    cargo: int(o['cargo'], `${path}.cargo`),
    sparks: int(o['sparks'], `${path}.sparks`),
  };
}

function plot(value: unknown, path: string): Plot {
  const o = obj(value, path);
  const slot = int(o['slot'], `${path}.slot`);
  const state = oneOf(o['state'], ['locked', 'empty', 'site', 'built'] as const, `${path}.state`);
  if (state === 'locked' || state === 'empty') return { slot, state };
  const item = oneOf(o['item'], BUILDING_IDS, `${path}.item`);
  if (state === 'built') return { slot, state, item };
  return {
    slot,
    state,
    item,
    paid: bag(o['paid'], `${path}.paid`),
    ...(o['helpers'] === undefined ? {} : { helpers: int(o['helpers'], `${path}.helpers`) }),
  };
}

function task(value: unknown, path: string): Task {
  const o = obj(value, path);
  return {
    page: oneOf(o['page'], PAGES, `${path}.page`),
    done: flag(o['done'], `${path}.done`),
    progress: ratio(o['progress'], `${path}.progress`),
  };
}

function income(value: unknown, path: string): Income {
  const o = obj(value, path);
  return {
    light: int(o['light'], `${path}.light`),
    bricks: int(o['bricks'], `${path}.bricks`),
    cargo: int(o['cargo'], `${path}.cargo`),
    small: flag(o['small'], `${path}.small`),
  };
}

function branch(value: unknown, path: string): Branch {
  const o = obj(value, path);
  const holds = obj(o['holds'], `${path}.holds`);
  const activity = obj(o['activity'], `${path}.activity`);
  return {
    code: str(o['code'], `${path}.code`),
    name: str(o['name'], `${path}.name`),
    issues: count(activity['issue'], `${path}.activity.issue`),
    holdsWaiting: count(holds['waiting'], `${path}.holds.waiting`),
    holdsOld: count(holds['old'], `${path}.holds.old`),
    overdues: count(o['overdues'], `${path}.overdues`),
    pending: count(o['pending'], `${path}.pending`),
    transit: count(o['transit'], `${path}.transit`),
    light: ratio(o['light'], `${path}.light`),
    rust: ratio(o['rust'], `${path}.rust`),
    thanks: int(o['thanks'], `${path}.thanks`),
    stock: bag(o['stock'], `${path}.stock`),
    cap: nullable(o['cap'], (v) => int(v, `${path}.cap`)),
    lampStreet: flag(o['lamp_street'], `${path}.lamp_street`),
    workshop: flag(o['workshop'], `${path}.workshop`),
    bridge: flag(o['bridge'], `${path}.bridge`),
    plots: list(o['plots'], `${path}.plots`).map((p, i) => plot(p, `${path}.plots[${String(i)}]`)),
    tasks: list(o['tasks'], `${path}.tasks`).map((t, i) => task(t, `${path}.tasks[${String(i)}]`)),
    income: nullable(o['income'], (v) => income(v, `${path}.income`)),
    neighbour: nullable(o['neighbour'], (v) => str(v, `${path}.neighbour`)),
  };
}

function storm(value: unknown): Storm {
  const o = obj(value, '$.storm');
  const shares = obj(o['shares'], '$.storm.shares');
  return {
    kind: nullable(o['kind'], (v) => oneOf(v, STORM_KINDS, '$.storm.kind')),
    progress: ratio(o['progress'], '$.storm.progress'),
    dam: int(o['dam'], '$.storm.dam'),
    shares: Object.fromEntries(Object.entries(shares).map(([code, n]) => [code, int(n, `$.storm.shares.${code}`)])),
    choice: list(o['choice'], '$.storm.choice').map((k, i) => oneOf(k, STORM_KINDS, `$.storm.choice[${String(i)}]`)),
  };
}

function lastStorm(value: unknown): LastStorm {
  const o = obj(value, '$.last_storm');
  return {
    week: str(o['week'], '$.last_storm.week'),
    kind: oneOf(o['kind'], STORM_KINDS, '$.last_storm.kind'),
    outcome: oneOf(o['outcome'], ['won', 'partial', 'passed'] as const, '$.last_storm.outcome'),
    progress: ratio(o['progress'], '$.last_storm.progress'),
    reward: nullable(o['reward'], (v) => oneOf(v, BUILDING_IDS, '$.last_storm.reward')),
    chapter: nullable(o['chapter'], (v) => int(v, '$.last_storm.chapter')),
  };
}

function catalogItem(value: unknown, path: string): CatalogItem {
  const o = obj(value, path);
  return {
    id: oneOf(o['id'], BUILDING_IDS, `${path}.id`),
    kind: oneOf(o['kind'], ['', 'shared', 'rare'] as const, `${path}.kind`),
    cost: bag(o['cost'], `${path}.cost`),
  };
}

/** Validates untrusted JSON from GET /world and converts it into the game model. */
export function parseState(input: unknown): GameState {
  const o = obj(input, '$');
  if (o['schema_version'] !== 2) throw new StateFormatError('$.schema_version', '2');
  if (o['mode'] !== 'team') throw new StateFormatError('$.mode', '"team"');
  const season = obj(o['season'], '$.season');
  const you = obj(o['you'], '$.you');
  return {
    generatedAt: str(o['generated_at'], '$.generated_at'),
    k: int(o['k'], '$.k'),
    holdsDays: int(o['holds_days'], '$.holds_days'),
    season: {
      number: int(season['number'], '$.season.number'),
      week: int(season['week'], '$.season.week'),
      weeks: int(season['weeks'], '$.season.weeks'),
      cityLevel: int(season['city_level'], '$.season.city_level'),
      wins: int(season['wins'], '$.season.wins'),
    },
    day: int(o['day'], '$.day'),
    storm: storm(o['storm']),
    lastStorm: nullable(o['last_storm'], lastStorm),
    catalog: list(o['catalog'], '$.catalog').map((c, i) => catalogItem(c, `$.catalog[${String(i)}]`)),
    slots: int(o['slots'], '$.slots'),
    branches: list(o['districts'], '$.districts').map((d, i) => branch(d, `$.districts[${String(i)}]`)),
    you: nullable(you['branch'], (v) => str(v, '$.you.branch')),
  };
}

/** What the 3D town draws for a branch: counts become things to draw, plots park decorations. */
export function toDistrict(b: Branch): District {
  return {
    code: b.code,
    name: b.name,
    light: b.light,
    harbour: harbour(b.holdsWaiting, b.rust),
    darkLamps: darkLamps(b.overdues),
    lanterns: lanternCount(b.thanks),
    decor: b.plots.flatMap((p) => {
      if (p.state === 'built') return [{ slot: p.slot, item: p.item }];
      if (p.state === 'site') return [{ slot: p.slot, item: 'site' }];
      if (p.state === 'empty') return [{ slot: p.slot, item: 'plot' }];
      return [];
    }),
  };
}

export function toWorld(state: GameState): World {
  return { districts: state.branches.map(toDistrict) };
}

/** Quarters as "n/4", for progress shown as text. */
export function quarters(progress: number): string {
  return `${String(Math.round(progress * 4))}/4`;
}

export function shown(c: Count): number | null {
  return c.value;
}

export function branchOf(state: GameState, code: string | null): Branch | undefined {
  return code === null ? undefined : state.branches.find((b) => b.code === code);
}

/** The largest of light, bricks and cargo: what the dam, the bridge and the workshop take. */
export function largest(stock: Bag): 'light' | 'bricks' | 'cargo' {
  const order = ['light', 'bricks', 'cargo'] as const;
  return order.reduce((best, r) => (stock[r] > stock[best] ? r : best), order[0]);
}
