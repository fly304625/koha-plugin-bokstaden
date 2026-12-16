// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Visual themes of the town. A theme is data only: it changes colours and shapes,
 * never the game rules or what a number means.
 */

export type ThemeId = 'cozy' | 'winter' | 'desert' | 'neon';
export const THEME_IDS: readonly ThemeId[] = ['cozy', 'winter', 'desert', 'neon'];
export const DEFAULT_THEME: ThemeId = 'cozy';

export type RoofShape = 'gable' | 'dome' | 'flat';
export type Carrier = 'boat' | 'sled' | 'rover';
export type TreeShape = 'leafy' | 'snowy' | 'palm' | 'glow';

/** Top and bottom colour of the sky gradient. */
export type SkyPair = readonly [string, string];

export interface Theme {
  /** Swatch shown in the theme picker. */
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
  /** Building height range in map units, before scaling by branch size. */
  readonly heights: readonly [number, number];
  /** Share of taller buildings. */
  readonly tall: number;
  readonly chimneys: boolean;
  /** Glowing edge colours of flat-roofed towers; empty for none. */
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
  readonly weather: 'clouds' | 'snow' | 'dust' | 'none';
  readonly birds: boolean;
  readonly moons: boolean;
  /** Glow strength at full day and full night. */
  readonly bloom: readonly [number, number];
  /** Caps daylight, so a theme can stay in the evening. */
  readonly maxDaylight: number;
}

export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  cozy: {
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
  },
  winter: {
    swatch: '#bcd6f2',
    sky: { day: ['#8fb2d8', '#eef4fb'], sunset: ['#5a6a9e', '#f4c4c9'], night: ['#0b1124', '#273761'] },
    island: '#f3f7fb',
    cliff: '#9fb6cc',
    cliffDark: '#6d8399',
    plinth: '#ffffff',
    lawn: '#eef3f8',
    road: '#a9b8c9',
    roadLine: '#ffffff',
    water: '#bfe0f5',
    waterNight: '#3c5577',
    waterRoughness: 0.35,
    walls: ['#a23b2c', '#c8963e', '#5f7f9c', '#e8dcc6', '#7d3b2f'],
    roofs: ['#ffffff'],
    roof: 'gable',
    heights: [1.4, 2.4],
    tall: 0.1,
    chimneys: true,
    edges: [],
    window: '#ffc861',
    lamp: '#ffd98a',
    accent: '#ffc861',
    trees: ['#2e5a44', '#356b50', '#24503c'],
    trunk: '#5b3a29',
    treeShape: 'snowy',
    carrier: 'sled',
    hull: '#8a5532',
    hullTrim: '#e8d6b0',
    sail: '#d8c08a',
    rust: '#b5562b',
    vehicles: ['#c0392b', '#2c6e9b', '#e6b33e'],
    weather: 'snow',
    birds: true,
    moons: false,
    bloom: [0.2, 0.6],
    maxDaylight: 1,
  },
  desert: {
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
  },
  neon: {
    swatch: '#c04bff',
    sky: { day: ['#1a1440', '#4a2a6a'], sunset: ['#1a1036', '#7a2a6a'], night: ['#05040f', '#1a0f33'] },
    island: '#16152a',
    cliff: '#221d3d',
    cliffDark: '#120f22',
    plinth: '#1f1d36',
    lawn: '#24204a',
    road: '#0d0c1c',
    roadLine: '#ff4fd8',
    water: '#0a1a3a',
    waterNight: '#050d22',
    waterRoughness: 0.05,
    walls: ['#1d1b34', '#24203f', '#191732'],
    roofs: ['#2a2650'],
    roof: 'flat',
    heights: [2.2, 4.6],
    tall: 0.35,
    chimneys: false,
    edges: ['#36e6ff', '#ff4fd8', '#a46bff'],
    window: '#9ff3ff',
    lamp: '#ff7ae0',
    accent: '#36e6ff',
    trees: ['#3a2a7a', '#5a2aa0'],
    trunk: '#221d3d',
    treeShape: 'glow',
    carrier: 'boat',
    hull: '#1d1b34',
    hullTrim: '#36e6ff',
    sail: '#ff4fd8',
    rust: '#ff8a3a',
    vehicles: ['#36e6ff', '#ff4fd8'],
    weather: 'none',
    birds: false,
    moons: false,
    bloom: [0.45, 0.75],
    maxDaylight: 0.12,
  },
};

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

/** The person's own choice wins; then the library's default; then the built-in default. */
export function resolveTheme(personal: unknown, libraryDefault: unknown): ThemeId {
  if (isThemeId(personal)) return personal;
  if (isThemeId(libraryDefault)) return libraryDefault;
  return DEFAULT_THEME;
}
