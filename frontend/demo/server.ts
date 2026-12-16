// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The public demo's stand-in for the plugin's REST API. It runs entirely in the
// browser on made-up branches and numbers, follows the same JSON contract and
// the same rules as the server (k-suppression, light levels, quests, coins,
// decorations, thanks), and forgets everything when the page is reloaded.

export const K = 5;
export const SLOTS = 6;
export const THANKS_PER_DAY = 50;

export const CATALOG: readonly { readonly id: string; readonly cost: number }[] = [
  { id: 'bench', cost: 20 },
  { id: 'flowers', cost: 30 },
  { id: 'fountain', cost: 60 },
  { id: 'gazebo', cost: 90 },
  { id: 'statue', cost: 120 },
];

const QUESTS = [
  { id: 'holds.waiting.long', coins: 30 },
  { id: 'overdues.down', coins: 50 },
  { id: 'town.awake', coins: 10 },
] as const;

type Activity = 'issue' | 'renew' | 'return' | 'localuse';
const ACTIVITY: readonly Activity[] = ['issue', 'renew', 'return', 'localuse'];

/** Raw numbers of one made-up branch. They never leave this module unsuppressed. */
interface Branch {
  readonly code: string;
  readonly name: string;
  /** How busy the branch is: expected events per refresh. */
  readonly pace: number;
  activity: Record<Activity, number>;
  holdsWaiting: number;
  holdsOld: number;
  overdues: number;
  coins: number;
  readonly decor: Map<number, string>;
  thanks: number;
  readonly questsPaid: Set<string>;
}

export interface Reply {
  readonly status: number;
  readonly body: unknown;
}

/** Small deterministic PRNG (mulberry32), so every visitor starts from the same town. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Same rule as Privacy::suppress_count: zero and counts of at least k are shown, the rest are hidden. */
export function suppress(count: number, k: number = K): { value: number | null; below?: number } {
  return count === 0 || count >= k ? { value: count } : { value: null, below: k };
}

/** Same rule as Privacy::light_level: five coarse levels, tiny counts share the lowest one. */
export function lightLevel(value: number, max: number, k: number = K): number {
  if (!value || !max) return 0;
  if (value < k) return 0.25;
  const level = Math.floor(Math.min(value / max, 1) * 4 + 0.5) / 4;
  return Math.max(level, 0.25);
}

const SEED_BRANCHES: readonly [string, string, number, number, number, number, number][] = [
  // code, name, pace, holds waiting, holds too old, overdues, starting coins
  ['CEN', 'Centrum', 6, 24, 3, 7, 160],
  ['HAM', 'Hamnen', 4, 15, 0, 2, 40],
  ['EKB', 'Ekbacken', 3, 9, 2, 0, 25],
  ['BJO', 'Björkdal', 2, 6, 0, 4, 10],
  ['FYR', 'Fyrudden', 1, 3, 0, 1, 0],
  ['GRA', 'Granåsen', 0.4, 0, 0, 0, 0],
];

export class DemoServer {
  readonly #branches: Branch[];
  readonly #random: () => number;
  readonly #now: () => Date;
  readonly #you: string;

  constructor(options: { seed?: number; now?: () => Date } = {}) {
    this.#random = prng(options.seed ?? 20261216);
    this.#now = options.now ?? (() => new Date());
    this.#branches = SEED_BRANCHES.map(([code, name, pace, holdsWaiting, holdsOld, overdues, coins]) => ({
      code,
      name,
      pace,
      activity: { issue: 0, renew: 0, return: 0, localuse: 0 },
      holdsWaiting,
      holdsOld,
      overdues,
      coins,
      decor: new Map(),
      thanks: Math.floor(this.#random() * 8),
      questsPaid: new Set(),
    }));
    this.#you = this.#branches[0]?.code ?? '';
    this.#branches.find((b) => b.code === 'HAM')?.decor.set(1, 'bench');
    this.#branches.find((b) => b.code === 'CEN')?.decor.set(3, 'fountain');
    // A morning's worth of work before the first visit.
    for (let i = 0; i < 3; i++) this.#tick();
  }

  /** Answers one API call. `path` is relative to the API base, e.g. "/world" or "/decor/2". */
  handle(method: string, path: string, body: unknown): Reply {
    if (method === 'GET' && path === '/world') {
      this.#tick();
      return { status: 200, body: this.world() };
    }
    if (method === 'POST' && path === '/decor') return this.#build(body);
    const removal = /^\/decor\/(\d+)$/.exec(path);
    if (method === 'DELETE' && removal) return this.#remove(Number(removal[1]));
    if (method === 'POST' && path === '/thanks') return this.#thank(body);
    return { status: 404, body: { error: 'not found' } };
  }

  /** The world as the plugin's /world endpoint returns it. */
  world(): unknown {
    const totals = this.#branches.map((b) => ACTIVITY.reduce((sum, a) => sum + b.activity[a], 0));
    const max = Math.max(0, ...totals);
    return {
      schema_version: 1,
      generated_at: this.#now().toISOString(),
      mode: 'team',
      k: K,
      districts: this.#branches.map((b, i) => ({
        code: b.code,
        name: b.name,
        activity: Object.fromEntries(ACTIVITY.map((a) => [a, suppress(b.activity[a])])),
        holds: { waiting: suppress(b.holdsWaiting), old: suppress(b.holdsOld) },
        overdues: suppress(b.overdues),
        light: lightLevel(totals[i] ?? 0, max),
        rust: b.holdsWaiting ? Math.floor((b.holdsOld / b.holdsWaiting) * 4) / 4 : 0,
        quests: this.#quests(b, totals[i] ?? 0),
        coins: b.coins,
        decor: [...b.decor].sort(([x], [y]) => x - y).map(([slot, item]) => ({ slot, item })),
        thanks: b.thanks,
      })),
      catalog: CATALOG.map((c) => ({ ...c })),
      slots: SLOTS,
      you: { branch: this.#you },
    };
  }

  /** Quests are judged on raw numbers, like Quests::evaluate; a finished quest pays its coins once. */
  #quests(b: Branch, total: number): { id: string; status: 'done' | 'open'; progress: number; reward: object }[] {
    const raw: Record<(typeof QUESTS)[number]['id'], boolean> = {
      'holds.waiting.long': b.holdsOld === 0,
      'overdues.down': b.overdues === 0,
      'town.awake': total >= 1,
    };
    return QUESTS.map((q) => {
      const done = raw[q.id];
      if (done && !b.questsPaid.has(q.id)) {
        b.questsPaid.add(q.id);
        b.coins += q.coins;
      }
      return { id: q.id, status: done ? 'done' : 'open', progress: done ? 1 : 0, reward: { coins: q.coins } };
    });
  }

  /** One refresh worth of made-up library work: loans, returns, holds picked up, overdues returned. */
  #tick(): void {
    const r = this.#random;
    for (const b of this.#branches) {
      for (const a of ACTIVITY) {
        const share = a === 'issue' || a === 'return' ? 1 : 0.35;
        b.activity[a] += Math.floor(r() * b.pace * share * 2 + (r() < b.pace / 4 ? 1 : 0));
      }
      if (b.holdsOld > 0 && r() < 0.15) b.holdsOld--;
      if (b.holdsWaiting > b.holdsOld && r() < 0.4) b.holdsWaiting--;
      if (r() < 0.25 * b.pace) b.holdsWaiting++;
      if (b.overdues > 0 && r() < 0.12) b.overdues--;
    }
  }

  #branch(code: unknown): Branch | undefined {
    return this.#branches.find((b) => b.code === code);
  }

  #build(body: unknown): Reply {
    const { slot, item } = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
    const cost = CATALOG.find((c) => c.id === item)?.cost;
    const b = this.#branch(this.#you);
    if (!b || cost === undefined || typeof item !== 'string') return { status: 400, body: { error: 'item' } };
    if (typeof slot !== 'number' || !Number.isInteger(slot) || slot < 0 || slot >= SLOTS) {
      return { status: 400, body: { error: 'slot' } };
    }
    if (b.decor.has(slot)) return { status: 409, body: { error: 'taken' } };
    if (b.coins < cost) return { status: 409, body: { error: 'coins' } };
    b.coins -= cost;
    b.decor.set(slot, item);
    return { status: 201, body: { coins: b.coins } };
  }

  #remove(slot: number): Reply {
    if (!this.#branch(this.#you)?.decor.delete(slot)) return { status: 404, body: { error: 'empty' } };
    return { status: 204, body: null };
  }

  #thank(body: unknown): Reply {
    const to = (typeof body === 'object' && body !== null ? (body as Record<string, unknown>)['to'] : undefined) ?? '';
    const b = this.#branch(to);
    if (!b) return { status: 400, body: { error: 'unknown_branch' } };
    if (b.code === this.#you) return { status: 400, body: { error: 'own_branch' } };
    if (b.thanks >= THANKS_PER_DAY) return { status: 429, body: { error: 'limit' } };
    b.thanks++;
    return { status: 201, body: {} };
  }
}
