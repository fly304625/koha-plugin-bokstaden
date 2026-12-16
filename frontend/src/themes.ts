// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Worlds of the town. A world is data (colours, shapes, carriers, weather)
 * plus its own scenery in town3d.ts; the game rules never change between
 * worlds. Every world is original or drawn from public-domain books; none
 * copies a film, game or franchise look.
 */

export type RoofShape = 'gable' | 'dome' | 'flat';
/** Gradient from the zenith to the horizon. */
export type SkyPair = readonly [string, string];

export type ThemeId = 'city' | 'dunes' | 'deep' | 'sky';
export const THEME_IDS: readonly ThemeId[] = ['city', 'dunes', 'deep', 'sky'];

export type Carrier = 'boat' | 'sled' | 'rover' | 'sub' | 'airship';
export type TreeShape = 'leafy' | 'snowy' | 'palm' | 'glow' | 'kelp';

export interface Theme {
  readonly swatch: string;
  readonly sky: { readonly day: SkyPair; readonly sunset: SkyPair; readonly night: SkyPair };
  readonly island: string;
  readonly cliff: string;
  readonly cliffDark: string;
  readonly plinth: string;
  readonly lawn: string;
  readonly road: string;
  readonly roadLine: string;
  readonly water: string;
  readonly waterNight: string;
  readonly waterRoughness: number;
  readonly walls: readonly string[];
  readonly roofs: readonly string[];
  readonly roof: RoofShape;
  readonly heights: readonly [number, number];
  readonly tall: number;
  readonly chimneys: boolean;
  readonly edges: readonly string[];
  readonly window: string;
  readonly lamp: string;
  readonly accent: string;
  readonly trees: readonly string[];
  readonly trunk: string;
  readonly treeShape: TreeShape;
  readonly carrier: Carrier;
  readonly hull: string;
  readonly hullTrim: string;
  readonly sail: string;
  readonly rust: string;
  readonly vehicles: readonly string[];
  readonly weather: 'clouds' | 'snow' | 'dust' | 'none' | 'bubbles';
  readonly birds: boolean;
  readonly moons: boolean;
  readonly bloom: readonly [number, number];
  readonly maxDaylight: number;
}

const COZY: Theme = {
  swatch: '#f2a65e',
  sky: { day: ['#5fa8e8', '#cfe9ff'], sunset: ['#4b5d9a', '#ffb07a'], night: ['#060a1c', '#1c2650'] },
  island: '#8cc46b',
  cliff: '#c8a27a',
  cliffDark: '#8a6a4f',
  plinth: '#e9e1cf',
  lawn: '#8cc46b',
  road: '#5d6474',
  roadLine: '#f4e7b5',
  water: '#3fa7d6',
  waterNight: '#0f2e52',
  waterRoughness: 0.12,
  walls: ['#f6d6b8', '#f2b5a0', '#a8d5c2', '#f7e3a1', '#c9d7f2', '#f4c7d6'],
  roofs: ['#d9634a', '#3d6e8f', '#7a4f9a', '#2f7d5b'],
  roof: 'gable',
  heights: [1.6, 3.6],
  tall: 0.25,
  chimneys: false,
  edges: [],
  window: '#ffcf7a',
  lamp: '#ffd98a',
  accent: '#ffd27a',
  trees: ['#3f9b4f', '#5bb85d', '#2f7d46'],
  trunk: '#7a5236',
  treeShape: 'leafy',
  carrier: 'boat',
  hull: '#ffffff',
  hullTrim: '#2e6f9e',
  sail: '#fff7e8',
  rust: '#c1622f',
  vehicles: ['#ffd25f', '#4fb0e8', '#f07a5b'],
  weather: 'clouds',
  birds: true,
  moons: false,
  bloom: [0.2, 0.6],
  maxDaylight: 1,
};

const DESERT: Theme = {
  swatch: '#e09a5a',
  sky: { day: ['#e9a46a', '#f8dcb4'], sunset: ['#5b2a6a', '#ff9a5a'], night: ['#120a24', '#3b1f4a'] },
  island: '#e2b87f',
  cliff: '#c98d5a',
  cliffDark: '#8f5a37',
  plinth: '#f0d4a8',
  lawn: '#d9b27a',
  road: '#b07a4a',
  roadLine: '#f6e2bf',
  water: '#c99a63',
  waterNight: '#4a3047',
  waterRoughness: 0.9,
  walls: ['#f2dcb8', '#e7c39a', '#d9a978', '#f6e7cf'],
  roofs: ['#f8efe0', '#e8f4f7'],
  roof: 'dome',
  heights: [1.4, 3.2],
  tall: 0.2,
  chimneys: false,
  edges: [],
  window: '#7fe3ff',
  lamp: '#7fe3ff',
  accent: '#7fe3ff',
  trees: ['#6f8f4a', '#86a85a'],
  trunk: '#7a5a3a',
  treeShape: 'palm',
  carrier: 'rover',
  hull: '#d6c4a6',
  hullTrim: '#5f8fa0',
  sail: '#efe0c4',
  rust: '#a2482a',
  vehicles: ['#e6e0d0', '#7fb0c0'],
  weather: 'dust',
  birds: true,
  moons: true,
  bloom: [0.25, 0.7],
  maxDaylight: 1,
};

export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  city: COZY,
  dunes: {
    ...DESERT,
    swatch: '#e0884a',
    sky: { day: ['#4f6aa8', '#f2c8a0'], sunset: ['#2d1d5f', '#ff8a4a'], night: ['#070a1c', '#2c1638'] },
    island: '#d9a467',
    cliff: '#b46d3e',
    cliffDark: '#7c4426',
    plinth: '#e7c08c',
    lawn: '#c99a5e',
    road: '#c8955f',
    roadLine: '#f3d7a8',
    water: '#a8703f',
    waterNight: '#3e2433',
    walls: ['#e9c79a', '#d9a874', '#c98f5c', '#f0d6b0'],
    roofs: ['#f4e6cc', '#9fd6e0'],
    trees: ['#7d8f4a', '#93a85a'],
    weather: 'dust',
    birds: false,
    moons: true,
    hull: '#e2d2b4',
    sail: '#c75b39',
    vehicles: ['#efe3c8', '#c75b39', '#6f9fb0'],
  },
  deep: {
    ...COZY,
    swatch: '#1f8fa8',
    sky: { day: ['#04263a', '#0f6f86'], sunset: ['#03182a', '#0d5470'], night: ['#010812', '#05243a'] },
    island: '#c8b48a',
    cliff: '#5d7f86',
    cliffDark: '#33505a',
    plinth: '#9fb8b4',
    lawn: '#5e9c7c',
    road: '#3e5964',
    roadLine: '#7fe3ff',
    water: '#062638',
    waterNight: '#021220',
    waterRoughness: 0.4,
    walls: ['#cfe3e8', '#9cc4cc', '#e6efe9', '#b7d4d8'],
    roofs: ['#7fe3ff', '#ffd27a', '#ff9fb4'],
    roof: 'dome',
    heights: [1.4, 2.8],
    tall: 0.15,
    edges: [],
    window: '#7fe3ff',
    lamp: '#7fffe0',
    accent: '#7fffe0',
    trees: ['#2f8f5a', '#4fae6a', '#e0715a', '#f2a65e', '#c86bd8'],
    trunk: '#2f6f4a',
    treeShape: 'kelp',
    carrier: 'sub',
    hull: '#f2c14e',
    hullTrim: '#2e4a5a',
    sail: '#7fe3ff',
    rust: '#8a5a3a',
    vehicles: ['#f2c14e', '#ff8a5b', '#e8eef0'],
    weather: 'bubbles',
    birds: true,
    moons: false,
    bloom: [0.55, 0.85],
    maxDaylight: 0.55,
  },
  sky: {
    ...COZY,
    swatch: '#8fb8ff',
    sky: { day: ['#6f9fe8', '#ffe2c8'], sunset: ['#5b4a9a', '#ffb08a'], night: ['#0a0c24', '#2a2f5a'] },
    island: '#7fbf6a',
    cliff: '#a08a72',
    cliffDark: '#6f5a4a',
    walls: ['#fff4e2', '#f6d6b8', '#cfe3f2', '#f4c7d6', '#e8f0d8'],
    roofs: ['#3d6e8f', '#d9634a', '#7a4f9a'],
    carrier: 'airship',
    hull: '#f4efe6',
    hullTrim: '#d9634a',
    sail: '#ffcf7a',
    weather: 'clouds',
    birds: true,
  },
};

export const DEFAULT_THEME: ThemeId = 'city';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

/** The person's own choice wins; then the library's default; then the built-in default. */
export function resolveTheme(personal: unknown, libraryDefault: unknown): ThemeId {
  if (isThemeId(personal)) return personal;
  if (isThemeId(libraryDefault)) return libraryDefault;
  return DEFAULT_THEME;
}
