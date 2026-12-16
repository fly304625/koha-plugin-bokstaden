// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The public demo's game: the plugin's rules on a made-up library, all in the
// browser, with simulated time (four work hours a day, five days a week).
// It answers the page exactly as the plugin's REST API does, with branch
// aggregates only and small counts hidden at k = 5. Nothing is sent anywhere.

import { Refused, type Action, type GameClient } from '../src/client';
import type { DemoControls } from '../src/app';
import type { Branch as BranchState, GameState, KohaPage, Plot as PlotState, Task as TaskState } from '../src/model';

export const K = 5;
export const SLOTS = 6;
export const WORK_HOURS = 4;
export const DAYS = 5;
export const SEASON_WEEKS = 12;
const BASE_CAP = 150;

export type Res = 'light' | 'bricks' | 'cargo' | 'sparks';
export const RESOURCES: readonly Res[] = ['light', 'bricks', 'cargo', 'sparks'];
export type Bag = Record<Res, number>;
const bag = (light = 0, bricks = 0, cargo = 0, sparks = 0): Bag => ({ light, bricks, cargo, sparks });

export type BuildingId =
  | 'workshop'
  | 'warehouse'
  | 'pier'
  | 'lighthouse'
  | 'bridge'
  | 'garden'
  | 'townhall'
  | 'fountain'
  | 'statue'
  | 'gazebo';

export interface BuildingDef {
  readonly id: BuildingId;
  readonly cost: Bag;
  /** Built together by several branches. */
  readonly shared?: boolean;
  /** Only a storm can give it. */
  readonly rare?: boolean;
}

export const BUILDINGS: readonly BuildingDef[] = [
  { id: 'workshop', cost: bag(0, 40) },
  { id: 'warehouse', cost: bag(0, 50, 20) },
  { id: 'pier', cost: bag(0, 0, 60) },
  { id: 'bridge', cost: bag(0, 40, 40) },
  { id: 'garden', cost: bag(0, 0, 0, 10) },
  { id: 'lighthouse', cost: bag(80, 0, 0, 5) },
  { id: 'townhall', cost: bag(60, 60, 40), shared: true },
  { id: 'fountain', cost: bag(), rare: true },
  { id: 'statue', cost: bag(), rare: true },
  { id: 'gazebo', cost: bag(), rare: true },
];
export function building(id: BuildingId): BuildingDef {
  const def = BUILDINGS.find((b) => b.id === id);
  if (!def) throw new Error(`unknown building ${id}`);
  return def;
}
export const LAMP_STREET_COST = 30;

export type Plot =
  | { readonly state: 'locked' }
  | { readonly state: 'empty' }
  | { readonly state: 'site'; readonly id: BuildingId; paid: Bag; donors: Set<string> }
  | { readonly state: 'built'; readonly id: BuildingId };

export type Page = KohaPage;

export interface Task {
  readonly page: Page;
  /** Value of the problem when the task was given, and the value that completes it. */
  readonly start: number;
  readonly goal: number;
  done: boolean;
}

export type StormKind = 'harbour' | 'lamps' | 'transit';

export interface Storm {
  readonly kind: StormKind;
  readonly start: number;
  readonly target: number;
  dam: number;
  /** Real reduction each branch made, only for the colour bar (branch totals, never people). */
  readonly share: Map<string, number>;
}

export interface Branch {
  readonly code: string;
  readonly name: string;
  readonly pace: number;
  /** Holds waiting on the shelf, by days waited (index 6 = 6 days or more). */
  holds: number[];
  /** Holds to pull from the shelves. */
  pending: number;
  overdues: number;
  transit: number;
  res: Bag;
  plots: Plot[];
  lampStreet: boolean;
  thanks: number;
  tasks: Task[];
  /** Counted today for tomorrow's income: real pick-ups and returns only. */
  today: { pickups: number; returns: number; issues: number };
  readonly neighbour: string;
}

export interface DayReport {
  readonly income: Bag;
  readonly small: boolean;
}

export interface WeekReport {
  readonly kind: StormKind;
  readonly progress: number;
  readonly outcome: 'won' | 'partial' | 'passed';
  readonly reward: BuildingId | null;
  readonly chapter: number;
}

export type Event =
  | { readonly type: 'task'; readonly branch: string; readonly page: Page }
  | { readonly type: 'built'; readonly branch: string; readonly id: BuildingId }
  | { readonly type: 'week'; readonly report: WeekReport }
  | { readonly type: 'day'; readonly report: DayReport };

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

export const suppress = (n: number): { value: number | null; below?: number } =>
  n === 0 || n >= K ? { value: n } : { value: null, below: K };

const CATALOG_KIND = (def: BuildingDef): '' | 'shared' | 'rare' => (def.shared ? 'shared' : def.rare ? 'rare' : '');

const quarter = (x: number): number => Math.round(Math.min(1, Math.max(0, x)) * 4) / 4;
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
export const waiting = (b: Branch): number => sum(b.holds);
export const old = (b: Branch): number => sum(b.holds.slice(5));

const SEED: readonly [string, string, number, string][] = [
  ['CEN', 'Centrum', 1.4, 'HAM'],
  ['HAM', 'Hamnen', 1, 'CEN'],
  ['EKB', 'Ekbacken', 0.8, 'BJO'],
  ['BJO', 'Björkdal', 0.6, 'EKB'],
  ['FYR', 'Fyrudden', 0.15, 'BJO'],
];

export class Game implements GameClient, DemoControls {
  readonly weekDays = DAYS;
  readonly hoursTotal = WORK_HOURS;
  readonly branches: Branch[];
  readonly random = prng(20261216);
  week = 1;
  day = 0;
  private hours = WORK_HOURS;
  you = 'HAM';
  storm: Storm;
  /** Shared town hall: built in the central district once three branches helped. */
  cityLevel = 1;
  season = 1;
  wins = 0;
  workshopUsed = false;
  lighthouseChoice: StormKind[] = [];
  readonly events: Event[] = [];
  private readonly thanked = new Set<string>();
  private income: DayReport | null = null;
  private lastWeek: (WeekReport & { readonly week: string }) | null = null;

  constructor() {
    const r = this.random;
    this.branches = SEED.map(([code, name, pace, neighbour]) => {
      const scale = (n: number): number => Math.round(n * pace);
      const plots: Plot[] = Array.from({ length: SLOTS }, (_, k) => (k < 3 ? { state: 'empty' } : { state: 'locked' }));
      return {
        code,
        name,
        pace,
        holds: [scale(5), scale(4), scale(4), scale(3), scale(3), scale(3), scale(6)],
        pending: scale(8),
        overdues: scale(14),
        transit: scale(7),
        res: bag(scale(25), scale(30), scale(15), 2),
        plots,
        lampStreet: false,
        thanks: Math.floor(r() * 6),
        tasks: [],
        today: { pickups: 0, returns: 0, issues: 0 },
        neighbour,
      };
    });
    // Starting town: a workshop in the harbour, the town hall site in the centre.
    const ham = this.branch('HAM');
    ham.plots[1] = { state: 'built', id: 'workshop' };
    const cen = this.branch('CEN');
    cen.plots[5] = { state: 'site', id: 'townhall', paid: bag(20, 25, 10), donors: new Set(['CEN', 'EKB']) };
    this.storm = this.newStorm(this.stormCandidates()[0] ?? 'harbour');
    for (const b of this.branches) this.giveTasks(b);
  }

  branch(code: string): Branch {
    const b = this.branches.find((x) => x.code === code);
    if (!b) throw new Error(`unknown branch ${code}`);
    return b;
  }

  get me(): Branch {
    return this.branch(this.you);
  }

  cap(b: Branch): number {
    return b.plots.some((p) => p.state === 'built' && p.id === 'warehouse') ? Infinity : BASE_CAP;
  }

  has(b: Branch, id: BuildingId): boolean {
    return b.plots.some((p) => p.state === 'built' && p.id === id);
  }

  /* ---------------- problems, tasks and storms ---------------- */

  problem(b: Branch, page: Page): number {
    switch (page) {
      case 'waiting':
        return old(b);
      case 'pending':
        return b.pending;
      case 'overdue':
        return b.overdues;
      case 'transfers':
        return b.transit;
      case 'circulation':
        return 0;
    }
  }

  private giveTasks(b: Branch): void {
    const pages: Page[] = ['waiting', 'pending', 'overdue', 'transfers'];
    const ranked = pages
      .map((page) => ({ page, v: this.problem(b, page) }))
      .filter((x) => x.v >= K)
      .sort((x, y) => y.v - x.v)
      .slice(0, 3);
    b.tasks = ranked.map(({ page, v }) => ({
      page,
      start: v,
      goal: page === 'overdue' ? Math.max(0, v - K) : page === 'waiting' ? Math.floor(v / 2) : 0,
      done: false,
    }));
  }

  /** Progress of a task, in quarters so no small count leaks. */
  taskProgress(b: Branch, task: Task): number {
    if (task.done) return 1;
    const span = task.start - task.goal;
    return span <= 0 ? 1 : quarter((task.start - this.problem(b, task.page)) / span);
  }

  private checkTasks(b: Branch): void {
    for (const task of b.tasks) {
      if (task.done || this.problem(b, task.page) > task.goal) continue;
      task.done = true;
      b.res.sparks += 2;
      this.events.push({ type: 'task', branch: b.code, page: task.page });
    }
  }

  stormValue(kind: StormKind): number {
    const pick = (b: Branch): number => (kind === 'harbour' ? old(b) : kind === 'lamps' ? b.overdues : b.transit);
    return sum(this.branches.map(pick));
  }

  stormCandidates(): StormKind[] {
    const kinds: StormKind[] = ['harbour', 'lamps', 'transit'];
    // Relative to a usual level, so the biggest real problem brings the storm.
    const usual: Record<StormKind, number> = { harbour: 25, lamps: 40, transit: 25 };
    return kinds.sort((a, b) => this.stormValue(b) / usual[b] - this.stormValue(a) / usual[a]);
  }

  private newStorm(kind: StormKind): Storm {
    const start = this.stormValue(kind);
    const piers =
      kind === 'harbour'
        ? sum(this.branches.map((b) => b.plots.filter((p) => p.state === 'built' && p.id === 'pier').length))
        : 0;
    const cut = 0.5 - Math.min(0.2, piers * 0.05);
    return { kind, start, target: Math.floor(start * (1 - cut)), dam: 0, share: new Map() };
  }

  /** 0 … 1 in quarters. The dam lowers what the storm needs, at most by 20 %. */
  stormProgress(): number {
    const s = this.storm;
    const need = (s.start - s.target) * (1 - 0.2 * Math.min(1, s.dam / 100));
    if (need <= 0) return 1;
    return quarter((s.start - this.stormValue(s.kind)) / need);
  }

  private noteShare(b: Branch, kind: StormKind, reduced: number): void {
    if (this.storm.kind !== kind || reduced <= 0) return;
    this.storm.share.set(b.code, (this.storm.share.get(b.code) ?? 0) + reduced);
  }

  /* ---------------- Koha work (simulated) ---------------- */

  /** Simulated work on a Koha page; returns false when the team has no hours left. */
  /** Simulated work on the player's own Koha page; false when the team has no hours left. */
  work(page: Page): boolean {
    return this.doWork(this.you, page);
  }

  doWork(code: string, page: Page): boolean {
    const b = this.branch(code);
    if (code === this.you) {
      if (this.hours <= 0) return false;
      this.hours -= 1;
    }
    switch (page) {
      case 'waiting': {
        // Patrons are called; most of the long-waiting holds are picked up. Cancelling would count for nothing.
        let picked = 0;
        for (let d = 4; d < b.holds.length; d++) {
          const n = Math.ceil((b.holds[d] ?? 0) * 0.6);
          b.holds[d] = (b.holds[d] ?? 0) - n;
          picked += n;
        }
        b.today.pickups += picked;
        this.noteShare(b, 'harbour', picked);
        break;
      }
      case 'pending': {
        const n = Math.min(b.pending, 8 + Math.round(4 * b.pace));
        b.pending -= n;
        b.holds[0] = (b.holds[0] ?? 0) + n;
        break;
      }
      case 'overdue': {
        // Reminders bring items back; changing due dates would count for nothing.
        const n = Math.max(1, Math.round(b.overdues * 0.35));
        b.overdues -= n;
        b.today.returns += n;
        this.noteShare(b, 'lamps', n);
        break;
      }
      case 'transfers': {
        const n = Math.ceil(b.transit * 0.6);
        b.transit -= n;
        b.holds[0] = (b.holds[0] ?? 0) + Math.round(n / 2);
        this.noteShare(b, 'transit', n);
        break;
      }
      case 'circulation':
        break;
    }
    this.checkTasks(b);
    return true;
  }

  /* ---------------- team choices ---------------- */

  canPay(b: Branch, cost: Bag): boolean {
    return RESOURCES.every((r) => b.res[r] >= cost[r]);
  }

  /** Starts a building on an empty plot. Paid with whatever the team can give now. */
  build(code: string, slot: number, id: BuildingId): boolean {
    const b = this.branch(code);
    if (b.plots[slot]?.state !== 'empty' || building(id).rare || building(id).shared) return false;
    if (id === 'bridge' && this.has(b, 'bridge')) return false;
    b.plots[slot] = { state: 'site', id, paid: bag(), donors: new Set() };
    this.contribute(code, code, slot);
    return true;
  }

  /** Puts resources into a site (own or shared). */
  contribute(from: string, owner: string, slot: number): boolean {
    const giver = this.branch(from);
    const site = this.branch(owner).plots[slot];
    if (site?.state !== 'site') return false;
    const cost = building(site.id).cost;
    let gave = false;
    for (const r of RESOURCES) {
      const n = Math.min(giver.res[r], cost[r] - site.paid[r]);
      if (n > 0) {
        giver.res[r] -= n;
        site.paid[r] += n;
        gave = true;
      }
    }
    const funded = RESOURCES.every((r) => site.paid[r] >= cost[r]);
    // A shared site that is paid for waits for helpers: a branch may join the opening with nothing left to pay.
    if (gave || (funded && building(site.id).shared)) site.donors.add(from);
    const enoughHelp = !building(site.id).shared || site.donors.size >= 3;
    if (funded && enoughHelp) this.finish(owner, slot, site.id);
    return gave || funded;
  }

  private finish(owner: string, slot: number, id: BuildingId): void {
    const b = this.branch(owner);
    b.plots[slot] = { state: 'built', id };
    this.events.push({ type: 'built', branch: owner, id });
    if (id === 'townhall') {
      this.cityLevel += 1;
      for (const x of this.branches) this.unlock(x);
    }
  }

  private unlock(b: Branch): void {
    const k = b.plots.findIndex((p) => p.state === 'locked');
    if (k >= 0) b.plots[k] = { state: 'empty' };
  }

  lampStreet(code: string): boolean {
    const b = this.branch(code);
    if (b.lampStreet || b.res.light < LAMP_STREET_COST) return false;
    b.res.light -= LAMP_STREET_COST;
    b.lampStreet = true;
    this.unlock(b);
    return true;
  }

  /** Workshop: three of the most plentiful resource become one spark, once a day. */
  convert(code: string): boolean {
    const b = this.branch(code);
    if (this.workshopUsed || !this.has(b, 'workshop')) return false;
    const from = (['light', 'bricks', 'cargo'] as const).reduce((a, r) => (b.res[r] > b.res[a] ? r : a), 'light');
    if (b.res[from] < 3) return false;
    b.res[from] -= 3;
    b.res.sparks += 1;
    this.workshopUsed = true;
    return true;
  }

  /** Over a bridge: send ten of a resource to the neighbour. */
  gift(code: string, r: Res): boolean {
    const b = this.branch(code);
    if (!this.has(b, 'bridge') || b.res[r] < 10) return false;
    b.res[r] -= 10;
    const n = this.branch(b.neighbour);
    n.res[r] = Math.min(this.cap(n), n.res[r] + 10);
    return true;
  }

  dam(code: string): boolean {
    const b = this.branch(code);
    const r = (['light', 'bricks', 'cargo'] as const).reduce((a, x) => (b.res[x] > b.res[a] ? x : a), 'light');
    if (b.res[r] < 10 || this.storm.dam >= 100) return false;
    b.res[r] -= 10;
    this.storm.dam = Math.min(100, this.storm.dam + 10);
    return true;
  }

  thank(code: string): void {
    this.branch(code).thanks += 1;
  }

  /* ---------------- time ---------------- */

  /** Ends the working day: income, the library moves on, other teams play. */
  endDay(): void {
    const r = this.random;
    // Other teams do their share of real work and building.
    for (const b of this.branches) {
      if (b.code === this.you) continue;
      const tries = 1 + Math.floor(r() * 1.6 * b.pace);
      for (let k = 0; k < tries; k++) {
        const task = b.tasks.find((t) => !t.done) ?? b.tasks[0];
        this.doWork(b.code, task?.page ?? 'overdue');
      }
      this.botBuild(b);
    }
    // Income: relative to each branch's own usual day, capped; tiny branches get a flat minimum.
    for (const b of this.branches) {
      b.today.issues = Math.round((18 + r() * 12) * b.pace);
      const small = b.today.issues < K;
      const level = (n: number, usual: number): number => Math.min(15, Math.round((10 * n) / Math.max(1, usual)));
      const income = small
        ? bag(6, 6, 4, 0)
        : bag(
            level(b.today.issues, 22 * b.pace),
            level(b.today.returns + 14 * b.pace * (0.8 + r() * 0.4), 18 * b.pace),
            level(b.today.pickups + 4 * b.pace * (0.6 + r() * 0.6), 8 * b.pace),
            0,
          );
      const cap = this.cap(b);
      for (const x of RESOURCES) b.res[x] = Math.min(cap, b.res[x] + income[x]);
      if (b.code === this.you) {
        this.events.push({ type: 'day', report: { income, small } });
        this.income = { income, small };
      }
      b.today = { pickups: 0, returns: 0, issues: 0 };
      // The library moves on overnight.
      const picked = b.holds.map((n) => Math.round(n * 0.3));
      b.holds = [Math.round((3 + r() * 4) * b.pace), ...b.holds.map((n, k) => n - (picked[k] ?? 0))];
      const last = b.holds.pop() ?? 0;
      b.holds[6] = (b.holds[6] ?? 0) + last;
      b.pending += Math.round((4 + r() * 5) * b.pace);
      b.overdues += Math.round((2 + r() * 4) * b.pace) - Math.round(r() * 2 * b.pace);
      b.overdues = Math.max(0, b.overdues);
      b.transit += Math.round((2 + r() * 4) * b.pace);
    }
    this.day += 1;
    this.hours = WORK_HOURS;
    this.workshopUsed = false;
    if (this.day >= DAYS) this.endWeek();
    for (const b of this.branches) {
      if (b.tasks.every((t) => t.done) || this.day === 0) this.giveTasks(b);
      else this.checkTasks(b);
    }
  }

  private botBuild(b: Branch): void {
    const hall = this.branch('CEN').plots.findIndex((p) => p.state === 'site' && p.id === 'townhall');
    if (hall >= 0 && this.random() < 0.5) this.contribute(b.code, 'CEN', hall);
    const empty = b.plots.findIndex((p) => p.state === 'empty');
    const site = b.plots.findIndex((p) => p.state === 'site');
    if (site >= 0) this.contribute(b.code, b.code, site);
    else if (empty >= 0 && this.random() < 0.35) {
      const choice = (['workshop', 'pier', 'garden', 'warehouse'] as const).find((id) => !this.has(b, id));
      if (choice) this.build(b.code, empty, choice);
    }
  }

  private endWeek(): void {
    const progress = this.stormProgress();
    const outcome = progress >= 1 ? 'won' : progress >= 0.5 ? 'partial' : 'passed';
    const rares: BuildingId[] = ['fountain', 'statue', 'gazebo'];
    const reward = outcome === 'won' ? (rares[(this.week - 1) % rares.length] ?? 'fountain') : null;
    for (const b of this.branches) {
      if (outcome === 'won') {
        b.res.sparks += 5;
        const k = b.plots.findIndex((p) => p.state === 'empty');
        if (reward && k >= 0) b.plots[k] = { state: 'built', id: reward };
      } else if (outcome === 'partial') b.res.sparks += 2;
    }
    const wins = this.wins + (outcome === 'won' ? 1 : 0);
    this.wins = wins;
    const report = { kind: this.storm.kind, progress, outcome, reward, chapter: outcome === 'won' ? wins : 0 } as const;
    this.events.push({ type: 'week', report });
    this.lastWeek = { ...report, week: `${String(this.season)}.${String(this.week)}` };
    this.week = Math.min(SEASON_WEEKS, this.week + 1);
    this.day = 0;
    const candidates = this.stormCandidates();
    this.lighthouseChoice = this.branches.some((b) => this.has(b, 'lighthouse')) ? candidates.slice(0, 2) : [];
    this.storm = this.newStorm(candidates[0] ?? 'harbour');
  }

  /** With a lighthouse the town may pick the other of the two forecast storms on Monday. */
  chooseStorm(kind: StormKind): void {
    if (!this.lighthouseChoice.includes(kind) || this.day !== 0) return;
    this.storm = this.newStorm(kind);
    this.lighthouseChoice = [];
  }

  /* ---------------- the page's view ---------------- */

  hoursLeft(): number {
    return this.hours;
  }

  /** The same state the plugin's GET /world gives. */
  snapshot(): GameState {
    const branches: BranchState[] = this.branches.map((b) => {
      const w = waiting(b);
      const issues = Math.round((18 + 6) * b.pace);
      const plots: PlotState[] = b.plots.map((p, slot) => {
        if (p.state === 'built') return { slot, state: 'built', item: p.id };
        if (p.state === 'site')
          return {
            slot,
            state: 'site',
            item: p.id,
            paid: { ...p.paid },
            ...(building(p.id).shared ? { helpers: p.donors.size } : {}),
          };
        return { slot, state: p.state };
      });
      const tasks: TaskState[] = b.tasks.flatMap((t) =>
        t.page === 'circulation' ? [] : [{ page: t.page, done: t.done, progress: this.taskProgress(b, t) }],
      );
      const income = b.code === this.you && this.income ? this.income : null;
      return {
        code: b.code,
        name: b.name,
        issues: suppress(issues),
        holdsWaiting: suppress(w),
        holdsOld: suppress(old(b)),
        overdues: suppress(b.overdues),
        pending: suppress(b.pending),
        transit: suppress(b.transit),
        light: issues < K ? 0.25 : quarter(0.25 + b.pace / 1.6),
        rust: w ? quarter(old(b) / w) : 0,
        thanks: b.thanks,
        stock: { ...b.res },
        cap: this.cap(b) === Infinity ? null : this.cap(b),
        lampStreet: b.lampStreet,
        workshop: this.has(b, 'workshop') && !this.workshopUsed,
        bridge: this.has(b, 'bridge'),
        plots,
        tasks,
        income: income
          ? {
              light: income.income.light,
              bricks: income.income.bricks,
              cargo: income.income.cargo,
              small: income.small,
            }
          : null,
        neighbour: b.neighbour,
      };
    });
    const total = [...this.storm.share.values()].reduce((a, n) => a + n, 0);
    const shares = Object.fromEntries(
      [...this.storm.share.entries()]
        .filter(([, n]) => n >= K && total > 0)
        .map(([code, n]) => [code, Math.round((100 * n) / total)]),
    );
    const last = this.lastWeek;
    return {
      generatedAt: new Date().toISOString(),
      k: K,
      holdsDays: 5,
      season: { number: this.season, week: this.week, weeks: SEASON_WEEKS, cityLevel: this.cityLevel, wins: this.wins },
      day: this.day,
      storm: {
        kind: this.storm.kind,
        progress: this.stormProgress(),
        dam: this.storm.dam,
        shares,
        choice: this.day === 0 ? this.lighthouseChoice : [],
      },
      lastStorm:
        last && last.outcome !== 'passed'
          ? {
              week: last.week,
              kind: last.kind,
              outcome: last.outcome,
              progress: last.progress,
              reward: last.reward,
              chapter: last.chapter || null,
            }
          : last
            ? {
                week: last.week,
                kind: last.kind,
                outcome: 'passed',
                progress: last.progress,
                reward: null,
                chapter: null,
              }
            : null,
      catalog: BUILDINGS.map((def) => ({ id: def.id, kind: CATALOG_KIND(def), cost: def.cost })),
      slots: SLOTS,
      branches,
      you: this.you,
    };
  }

  load(): Promise<GameState> {
    this.events.length = 0;
    return Promise.resolve(this.snapshot());
  }

  act(action: Action): Promise<void> {
    const reason = this.apply(action);
    return reason === null ? Promise.resolve() : Promise.reject(new Refused(reason));
  }

  /** Applies a change; returns why it was refused, or null. */
  private apply(action: Action): string | null {
    const me = this.me;
    switch (action.type) {
      case 'build':
        return this.build(this.you, action.slot, action.item) ? null : 'taken';
      case 'contribute': {
        const site = this.siteId(action.branch, action.slot);
        if (!site) return 'slot';
        if (action.branch !== this.you && !building(site).shared) return 'not_yours';
        return this.contribute(this.you, action.branch, action.slot) ? null : 'resources';
      }
      case 'lampStreet':
        if (me.lampStreet) return 'done';
        return this.lampStreet(this.you) ? null : 'resources';
      case 'convert':
        if (this.workshopUsed) return 'used';
        return this.convert(this.you) ? null : 'resources';
      case 'gift': {
        const r = (['light', 'bricks', 'cargo'] as const).reduce((a, x) => (me.res[x] > me.res[a] ? x : a), 'light');
        return this.gift(this.you, r) ? null : 'resources';
      }
      case 'dam':
        if (this.storm.dam >= 100) return 'full';
        return this.dam(this.you) ? null : 'resources';
      case 'chooseStorm':
        if (!this.lighthouseChoice.includes(action.kind)) return 'choice';
        this.chooseStorm(action.kind);
        return null;
      case 'thank':
        if (this.thanked.has(`${String(this.week)}.${String(this.day)}.${action.to}`)) return 'again';
        this.thanked.add(`${String(this.week)}.${String(this.day)}.${action.to}`);
        this.thank(action.to);
        return null;
    }
  }

  private siteId(code: string, slot: number): BuildingId | null {
    const p = this.branch(code).plots[slot];
    return p?.state === 'site' ? p.id : null;
  }
}
