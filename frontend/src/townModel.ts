// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Pure town model: where districts sit on the island, and how (already suppressed)
 * branch aggregates become visible things. No DOM and no WebGL here.
 */

import type { Count, Harbour } from './world';

export type { Harbour } from './world';

/** A district is a square of TILE × TILE map units. */
export const TILE = 10;
export const ROAD = 2.4;
export const RIVER = 6;
export const COLUMNS = 3;
const PAIR_GAP = 4;
const PAIR_DEPTH = 2 * TILE + RIVER + PAIR_GAP;

/** Holds represented by one boat (or sled, or rover). */
export const HOLDS_PER_CARRIER = 5;
export const MAX_CARRIERS = 6;
export const LAMPS = 5;
export const OVERDUES_PER_DARK_LAMP = 10;
const MAX_VANS = 3;

export interface Placement {
  /** Map position of the district's north-west corner; the island is centred on 0, 0. */
  readonly x: number;
  readonly z: number;
  /** True when the river runs along the district's south edge, false when along its north edge. */
  readonly riverInFront: boolean;
}

export interface River {
  readonly z0: number;
  readonly z1: number;
}

export interface TownLayout {
  readonly placements: readonly Placement[];
  readonly rivers: readonly River[];
  readonly width: number;
  readonly depth: number;
  /** x positions of the avenues between district columns. */
  readonly avenues: readonly number[];
}

/**
 * Districts are laid out in rows of up to three. Rows come in pairs that face
 * each other across a river, where the harbour of each district lies.
 */
export function townLayout(count: number): TownLayout {
  const n = Math.max(1, Math.floor(count));
  const columns = Math.min(COLUMNS, n);
  const rows = Math.ceil(n / columns);
  const pairs = Math.ceil(rows / 2);
  const lastRowAlone = rows % 2 === 1;
  const width = columns * TILE + (columns - 1) * ROAD;
  const depth = (pairs - 1) * PAIR_DEPTH + (lastRowAlone ? TILE + RIVER : 2 * TILE + RIVER);
  const cx = width / 2;
  const cz = depth / 2;

  const placements: Placement[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / columns);
    const top = row % 2 === 0;
    placements.push({
      x: (i % columns) * (TILE + ROAD) - cx,
      z: Math.floor(row / 2) * PAIR_DEPTH + (top ? 0 : TILE + RIVER) - cz,
      riverInFront: top,
    });
  }
  const rivers = Array.from({ length: pairs }, (_, p) => ({
    z0: p * PAIR_DEPTH + TILE + 0.6 - cz,
    z1: p * PAIR_DEPTH + TILE + RIVER - 0.6 - cz,
  }));
  const avenues = Array.from({ length: columns - 1 }, (_, c) => (c + 1) * (TILE + ROAD) - ROAD / 2 - cx);
  return { placements, rivers, width, depth, avenues };
}

/** `rust` is the server's coarse share of waiting holds that are old (0, 0.25 … 1). */
export function harbour(waiting: Count, rust: number): Harbour {
  if (waiting.value === null) return { carriers: 0, rusty: 0, mist: true };
  const carriers = Math.min(MAX_CARRIERS, Math.floor(waiting.value / HOLDS_PER_CARRIER));
  return {
    carriers,
    rusty: Math.round(Math.min(1, Math.max(0, rust)) * carriers),
    mist: carriers === 0 && waiting.value > 0,
  };
}

/** Dark street lamps for overdue items. A suppressed count never darkens a lamp. */
export function darkLamps(overdues: Count): number {
  if (overdues.value === null || overdues.value === 0) return 0;
  return Math.min(LAMPS, Math.ceil(overdues.value / OVERDUES_PER_DARK_LAMP));
}

const DARK_ORDER = [2, 0, 4, 1, 3];

/** Which lamp positions are dark, spread along the street rather than bunched at one end. */
export function darkLampPositions(dark: number): ReadonlySet<number> {
  return new Set(DARK_ORDER.slice(0, Math.max(0, Math.min(LAMPS, dark))));
}

/** Vans on the roads around a district follow its light level (0 … 1). */
export function vanCount(light: number): number {
  return Math.round(Math.min(1, Math.max(0, light)) * MAX_VANS);
}

/** People walking on the promenade follow the light level too. */
export function walkerCount(light: number): number {
  return Math.round(2 + Math.min(1, Math.max(0, light)) * 6);
}

export interface SunState {
  /** Sine of the sun's elevation, -1 … 1. */
  readonly elevation: number;
  /** 0 at night, 1 in full day. */
  readonly daylight: number;
  /** 1 - daylight. */
  readonly night: number;
  /** 1 close to sunrise and sunset. */
  readonly twilight: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Sun for a local hour (0 … 24): rises at 6, sets at 18. */
export function sunAt(hour: number, maxDaylight = 1): SunState {
  const elevation = Math.sin(((hour - 6) / 24) * Math.PI * 2);
  const daylight = Math.min(maxDaylight, smoothstep(-0.1, 0.25, elevation));
  return { elevation, daylight, night: 1 - daylight, twilight: 1 - smoothstep(0, 0.35, Math.abs(elevation)) };
}

/** Deterministic pseudo-random numbers, so a district looks the same on every refresh. */
export function seeded(seedText: string): () => number {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Picks an element of a non-empty list. */
export function pick<T>(list: readonly T[], random: () => number): T {
  const item = list[Math.floor(random() * list.length) % list.length];
  if (item === undefined) throw new Error('pick() needs a non-empty list');
  return item;
}

/**
 * How hard this week's storm blows (0 … 1): harder as the week goes on
 * (`day` 0 = Monday), calmer as the town fixes what it asks for.
 */
export function stormLevel(kind: string | null, progress: number, day: number, weekDays = 7): number {
  if (!kind) return 0;
  return (1 - progress) * (0.35 + (0.6 * day) / weekDays);
}

/** Most thanks lanterns drawn over one district. */
export const MAX_LANTERNS = 12;

/** Lanterns over a district for the thanks it received this week. */
export function lanternCount(thanks: number): number {
  return Math.max(0, Math.min(MAX_LANTERNS, Math.floor(thanks)));
}

/**
 * Where decoration plot `slot` sits inside a district (local x, z). Two plots
 * per park lawn; the park row is 0 or 2. Outer lawns keep their tree.
 */
export function decorSpot(slot: number, parkRow: 0 | 2): [number, number] {
  const lawn = Math.floor(slot / 2);
  const second = slot % 2 === 1;
  const cx = 2.0 + lawn * 3.0;
  const cz = 2.0 + parkRow * 3.0;
  if (lawn === 1) return [cx + (second ? 0.6 : -0.6), cz];
  return [cx - 0.55, cz + (second ? 0.6 : -0.6)];
}
