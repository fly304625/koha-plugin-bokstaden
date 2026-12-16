// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/** A count after small-number suppression: `value` is null when it was below `below`. */
export interface Count {
  readonly value: number | null;
  readonly below?: number;
}

export type ActivityType = 'issue' | 'renew' | 'return' | 'localuse';
export const ACTIVITY_TYPES: readonly ActivityType[] = ['issue', 'renew', 'return', 'localuse'];

export interface Quest {
  readonly id: string;
  readonly status: 'done' | 'open';
  readonly progress: number;
  readonly coins: number;
}

export interface Decoration {
  readonly slot: number;
  readonly item: string;
}

export interface CatalogItem {
  readonly id: string;
  readonly cost: number;
}

export interface District {
  readonly code: string;
  readonly name: string;
  readonly activity: Readonly<Record<ActivityType, Count>>;
  readonly holdsWaiting: Count;
  readonly holdsOld: Count;
  readonly overdues: Count;
  readonly light: number;
  readonly rust: number;
  readonly quests: readonly Quest[];
  /** Team coins of this branch: earned by quests, spent on decorations. */
  readonly coins: number;
  readonly decor: readonly Decoration[];
  /** Thanks received in the last 7 days. Who sent them is not known. */
  readonly thanks: number;
}

export interface World {
  readonly schemaVersion: 1;
  readonly generatedAt: string;
  readonly mode: 'team';
  readonly k: number;
  readonly districts: readonly District[];
  readonly catalog: readonly CatalogItem[];
  /** Plots per district for decorations. */
  readonly slots: number;
  /** Branch the viewer is logged in at: the only district they can decorate. */
  readonly you: { readonly branch: string | null };
}

export class WorldFormatError extends Error {
  constructor(path: string, expected: string) {
    super(`Invalid world data at ${path}: expected ${expected}`);
    this.name = 'WorldFormatError';
  }
}

type Json = Record<string, unknown>;

function obj(value: unknown, path: string): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new WorldFormatError(path, 'object');
  }
  return value as Json;
}

function str(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new WorldFormatError(path, 'string');
  return value;
}

function ratio(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new WorldFormatError(path, 'number in [0, 1]');
  }
  return value;
}

function nonNegativeInt(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new WorldFormatError(path, 'non-negative integer');
  }
  return value;
}

function count(value: unknown, path: string): Count {
  const o = obj(value, path);
  if (o['value'] === null) {
    return { value: null, below: nonNegativeInt(o['below'], `${path}.below`) };
  }
  return { value: nonNegativeInt(o['value'], `${path}.value`) };
}

function quest(value: unknown, path: string): Quest {
  const o = obj(value, path);
  const status = o['status'];
  if (status !== 'done' && status !== 'open') throw new WorldFormatError(`${path}.status`, '"done" | "open"');
  const reward = obj(o['reward'], `${path}.reward`);
  return {
    id: str(o['id'], `${path}.id`),
    status,
    progress: ratio(o['progress'], `${path}.progress`),
    coins: reward['coins'] === undefined ? 0 : nonNegativeInt(reward['coins'], `${path}.reward.coins`),
  };
}

function decoration(value: unknown, path: string): Decoration {
  const o = obj(value, path);
  return { slot: nonNegativeInt(o['slot'], `${path}.slot`), item: str(o['item'], `${path}.item`) };
}

function catalogItem(value: unknown, path: string): CatalogItem {
  const o = obj(value, path);
  return { id: str(o['id'], `${path}.id`), cost: nonNegativeInt(o['cost'], `${path}.cost`) };
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new WorldFormatError(path, 'array');
  return value as unknown[];
}

function district(value: unknown, path: string): District {
  const o = obj(value, path);
  const activity = obj(o['activity'], `${path}.activity`);
  const holds = obj(o['holds'], `${path}.holds`);
  const quests = o['quests'];
  if (!Array.isArray(quests)) throw new WorldFormatError(`${path}.quests`, 'array');

  return {
    code: str(o['code'], `${path}.code`),
    name: str(o['name'], `${path}.name`),
    activity: {
      issue: count(activity['issue'], `${path}.activity.issue`),
      renew: count(activity['renew'], `${path}.activity.renew`),
      return: count(activity['return'], `${path}.activity.return`),
      localuse: count(activity['localuse'], `${path}.activity.localuse`),
    },
    holdsWaiting: count(holds['waiting'], `${path}.holds.waiting`),
    holdsOld: count(holds['old'], `${path}.holds.old`),
    overdues: count(o['overdues'], `${path}.overdues`),
    light: ratio(o['light'], `${path}.light`),
    rust: ratio(o['rust'], `${path}.rust`),
    quests: quests.map((q, i) => quest(q, `${path}.quests[${String(i)}]`)),
    coins: nonNegativeInt(o['coins'], `${path}.coins`),
    decor: array(o['decor'], `${path}.decor`).map((x, i) => decoration(x, `${path}.decor[${String(i)}]`)),
    thanks: nonNegativeInt(o['thanks'], `${path}.thanks`),
  };
}

function youBranch(value: unknown): string | null {
  const branch = obj(value, '$.you')['branch'];
  return branch === null ? null : str(branch, '$.you.branch');
}

/** Validates untrusted JSON from the API and converts it into the frontend model. */
export function parseWorld(input: unknown): World {
  const o = obj(input, '$');
  if (o['schema_version'] !== 1) throw new WorldFormatError('$.schema_version', '1');
  if (o['mode'] !== 'team') throw new WorldFormatError('$.mode', '"team"');
  const districts = o['districts'];
  if (!Array.isArray(districts)) throw new WorldFormatError('$.districts', 'array');

  return {
    schemaVersion: 1,
    generatedAt: str(o['generated_at'], '$.generated_at'),
    mode: 'team',
    k: nonNegativeInt(o['k'], '$.k'),
    districts: districts.map((d, i) => district(d, `$.districts[${String(i)}]`)),
    catalog: array(o['catalog'], '$.catalog').map((x, i) => catalogItem(x, `$.catalog[${String(i)}]`)),
    slots: nonNegativeInt(o['slots'], '$.slots'),
    you: { branch: youBranch(o['you']) },
  };
}

/** Quests that changed from open to done between two snapshots. */
export function newlyCompleted(previous: World | null, current: World): { district: District; quest: Quest }[] {
  if (!previous) return [];
  const before = new Map<string, Quest['status']>();
  for (const d of previous.districts) for (const q of d.quests) before.set(`${d.code}/${q.id}`, q.status);

  const result: { district: District; quest: Quest }[] = [];
  for (const d of current.districts) {
    for (const q of d.quests) {
      if (q.status === 'done' && before.get(`${d.code}/${q.id}`) === 'open') result.push({ district: d, quest: q });
    }
  }
  return result;
}
