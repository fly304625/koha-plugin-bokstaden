// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * The 3D town: a floating island diorama. Each district is a library branch.
 * Everything drawn here comes from the suppressed branch aggregates in `World`
 * and the pure mapping in `townModel`; this module only turns them into shapes.
 */

import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Timer,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  ACESFilmicToneMapping,
  type Material,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { THEMES, type Theme, type ThemeId } from './themes';
import {
  darkLampPositions,
  decorSpot,
  LAMPS,
  pick,
  seeded,
  sunAt,
  TILE,
  townLayout,
  vanCount,
  walkerCount,
  type Placement,
  type TownLayout,
} from './townModel';
import type { District, World } from './world';

export interface Town {
  update(world: World): void;
  setTheme(theme: ThemeId): void;
  setHour(hour: number): void;
  select(code: string | null): void;
  /** Centres the camera on a district (or the whole town) without selecting it; a turning camera keeps turning. */
  focus(code: string | null): void;
  celebrate(code: string): void;
  /** 0 … 1: how hard this week's storm blows over the town. */
  setStorm(level: number): void;
  resize(): void;
  dispose(): void;
}

export interface TownOptions {
  readonly reducedMotion: boolean;
  /** The camera turns slowly around the town when nobody is looking around (default true). */
  readonly autoRotate?: boolean;
  readonly onSelect: (code: string) => void;
  /** Accessible name of a district's label button. */
  readonly describe: (d: District) => string;
  /** A living thing or a plot was clicked: what, where in the district, and where on screen. */
  readonly onPick?: (hit: PickHit) => void;
}

export type PickKind = 'boat' | 'van' | 'walker' | 'lamp' | 'bird' | 'building' | 'plot' | 'site';
export interface PickHit {
  readonly kind: PickKind;
  readonly district: string;
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/** Invisible, larger shapes that make small things easy to click. */
const PROXY = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
function proxy(radius: number, data: Record<string, unknown>): Mesh {
  const m = new Mesh(new SphereGeometry(radius, 8, 6), PROXY);
  m.userData = data;
  return m;
}

const color = (hex: string): Color => new Color(hex);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/* ------------------------------------------------------------------ materials and meshes */

class Materials {
  private readonly solid = new Map<string, MeshStandardMaterial>();
  private readonly lit = new Map<string, MeshBasicMaterial>();

  standard(hex: string, roughness = 0.85, metalness = 0): MeshStandardMaterial {
    const key = `s${hex}${String(roughness)}${String(metalness)}`;
    let m = this.solid.get(key);
    if (!m) {
      m = new MeshStandardMaterial({ color: hex, roughness, metalness, flatShading: true });
      this.solid.set(key, m);
    }
    return m;
  }

  /** Unlit and not tone-mapped, so values above 1 feed the bloom. */
  glow(hex: string, strength: number): MeshBasicMaterial {
    const key = `g${hex}${String(strength)}`;
    let m = this.lit.get(key);
    if (!m) {
      m = new MeshBasicMaterial({ color: color(hex).multiplyScalar(strength) });
      m.toneMapped = false;
      this.lit.set(key, m);
    }
    return m;
  }

  dispose(): void {
    for (const m of this.solid.values()) m.dispose();
    for (const m of this.lit.values()) m.dispose();
    this.solid.clear();
    this.lit.clear();
  }
}

/** Removes and frees the children of a group; materials are shared and freed with the scene. */
function disposeChildren(group: Group): void {
  for (const child of [...group.children]) {
    child.traverse((o) => {
      if (o instanceof Mesh) {
        const g: unknown = o.geometry;
        if (g instanceof BufferGeometry) g.dispose();
      }
    });
    group.remove(child);
  }
}

function solid(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0, cast = true): Mesh {
  const m = new Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

interface Building {
  readonly group: Group;
  readonly top: number;
}

function gableHouse(
  mat: Materials,
  w: number,
  h: number,
  d: number,
  wall: string,
  roof: string,
  turn: boolean,
): Building {
  const g = new Group();
  g.add(solid(new BoxGeometry(w, h, d), mat.standard(wall), 0, h / 2, 0));
  const span = turn ? d : w;
  const length = turn ? w : d;
  const rise = span * 0.42;
  const shape = new Shape([new Vector2(-span / 2 - 0.16, 0), new Vector2(span / 2 + 0.16, 0), new Vector2(0, rise)]);
  const geometry = new ExtrudeGeometry(shape, { depth: length + 0.24, bevelEnabled: false });
  geometry.translate(0, 0, -(length + 0.24) / 2);
  const r = solid(geometry, mat.standard(roof), 0, h, 0);
  if (turn) r.rotation.y = Math.PI / 2;
  g.add(r);
  return { group: g, top: h + rise };
}

function domeHouse(mat: Materials, w: number, h: number, d: number, wall: string, roof: string): Building {
  const g = new Group();
  g.add(solid(new BoxGeometry(w, h, d), mat.standard(wall), 0, h / 2, 0));
  const radius = Math.min(w, d) * 0.42;
  g.add(solid(new CylinderGeometry(radius, radius, 0.25, 16), mat.standard(wall), 0, h + 0.12, 0));
  const dome = solid(
    new SphereGeometry(radius, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    mat.standard(roof, 0.4),
    0,
    h + 0.25,
    0,
  );
  g.add(dome);
  return { group: g, top: h + 0.25 + radius };
}

function tower(
  mat: Materials,
  w: number,
  h: number,
  d: number,
  wall: string,
  roof: string,
  edge: string | null,
): Building {
  const g = new Group();
  g.add(solid(new BoxGeometry(w, h, d), mat.standard(wall, 0.35, 0.5), 0, h / 2, 0));
  g.add(solid(new BoxGeometry(w * 0.7, 0.3, d * 0.7), mat.standard(roof), 0, h + 0.15, 0));
  if (edge) {
    const glow = mat.glow(edge, 1.3);
    for (const [sx, sz] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ] as const) {
      g.add(solid(new BoxGeometry(0.07, h, 0.07), glow, (sx * w) / 2, h / 2, (sz * d) / 2, false));
    }
    g.add(solid(new BoxGeometry(w + 0.08, 0.08, d + 0.08), glow, 0, h, 0, false));
  }
  return { group: g, top: h + 0.3 };
}

function tree(mat: Materials, theme: Theme, random: () => number, scale: number): Group {
  const g = new Group();
  const leaf = pick(theme.trees, random);
  switch (theme.treeShape) {
    case 'palm': {
      const trunk = solid(new CylinderGeometry(0.06, 0.1, 1.6, 6), mat.standard(theme.trunk), 0, 0.8, 0);
      trunk.rotation.z = 0.12;
      g.add(trunk);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const l = solid(
          new ConeGeometry(0.18, 1.0, 4),
          mat.standard(leaf),
          Math.cos(a) * 0.4 + 0.1,
          1.55,
          Math.sin(a) * 0.4,
        );
        l.rotation.set(0.3, -a, Math.PI / 2);
        g.add(l);
      }
      break;
    }
    case 'kelp': {
      if (random() < 0.45) {
        for (let k = 0; k < 4; k++)
          g.add(
            solid(
              new IcosahedronGeometry(0.16 + random() * 0.18, 0),
              mat.standard(leaf, 0.6),
              (random() - 0.5) * 0.6,
              0.15 + random() * 0.4,
              (random() - 0.5) * 0.6,
            ),
          );
      } else {
        const blades = 2 + Math.floor(random() * 3);
        for (let b = 0; b < blades; b++) {
          const blade = new Group();
          for (let k = 0; k < 6; k++)
            blade.add(
              solid(
                new BoxGeometry(0.12, 0.5, 0.03),
                mat.standard(theme.trunk),
                Math.sin(k * 0.9) * 0.12,
                0.25 + k * 0.48,
                0,
              ),
            );
          blade.position.set((random() - 0.5) * 0.5, 0, (random() - 0.5) * 0.5);
          blade.rotation.y = random() * Math.PI;
          blade.userData['sway'] = random() * 6;
          g.add(blade);
        }
      }
      break;
    }
    case 'glow':
      g.add(solid(new CylinderGeometry(0.05, 0.07, 0.6, 6), mat.standard(theme.trunk), 0, 0.3, 0));
      g.add(solid(new IcosahedronGeometry(0.45, 0), mat.glow(leaf, 1.4), 0, 0.9, 0, false));
      break;
    case 'snowy':
      g.add(solid(new CylinderGeometry(0.06, 0.08, 0.4, 6), mat.standard(theme.trunk), 0, 0.2, 0));
      for (let k = 0; k < 3; k++) {
        g.add(solid(new ConeGeometry(0.55 - k * 0.14, 0.7, 7), mat.standard(leaf), 0, 0.6 + k * 0.38, 0));
        g.add(solid(new ConeGeometry(0.3 - k * 0.07, 0.3, 7), mat.standard('#ffffff'), 0, 0.8 + k * 0.38, 0));
      }
      break;
    default:
      g.add(solid(new CylinderGeometry(0.06, 0.09, 0.5, 6), mat.standard(theme.trunk), 0, 0.25, 0));
      if (random() < 0.5) {
        g.add(solid(new IcosahedronGeometry(0.5, 0), mat.standard(leaf), 0, 0.85, 0));
        g.add(solid(new IcosahedronGeometry(0.32, 0), mat.standard(leaf), 0.25, 1.15, 0.1));
      } else {
        g.add(solid(new ConeGeometry(0.45, 1.3, 7), mat.standard(leaf), 0, 1.0, 0));
      }
  }
  g.scale.setScalar(scale);
  g.rotation.y = random() * Math.PI * 2;
  return g;
}

/** Cosmetic decoration for a park plot. Unknown ids draw nothing. */
function decoration(mat: Materials, theme: Theme, id: string): Group {
  const g = new Group();
  const stone = theme.walls[0] ?? '#d8d2c4';
  const accent = theme.accent;
  switch (id) {
    case 'bench': {
      g.add(solid(new BoxGeometry(0.6, 0.05, 0.2), mat.standard(theme.trunk), 0, 0.18, 0));
      g.add(solid(new BoxGeometry(0.6, 0.18, 0.04), mat.standard(theme.trunk), 0, 0.3, -0.09));
      for (const x of [-0.25, 0.25])
        g.add(solid(new BoxGeometry(0.04, 0.16, 0.18), mat.standard('#3b4050'), x, 0.08, 0));
      g.add(solid(new CylinderGeometry(0.025, 0.03, 0.8, 6), mat.standard('#3b4050'), 0.42, 0.4, 0));
      const bulb = solid(new SphereGeometry(0.07, 8, 6), mat.glow(theme.lamp, 2.2), 0.42, 0.83, 0, false);
      bulb.userData['night'] = true;
      g.add(bulb);
      break;
    }
    case 'flowers': {
      g.add(solid(new CylinderGeometry(0.42, 0.45, 0.1, 12), mat.standard('#6b4a32'), 0, 0.05, 0, false));
      const colours = [accent, '#ff7aa8', '#ffffff', '#b07ae8'];
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        const radius = k % 3 === 0 ? 0.12 : 0.3;
        g.add(
          solid(
            new IcosahedronGeometry(0.07, 0),
            mat.standard(colours[k % colours.length] ?? accent),
            Math.cos(a) * radius,
            0.16,
            Math.sin(a) * radius,
            false,
          ),
        );
      }
      break;
    }
    case 'fountain': {
      g.add(solid(new CylinderGeometry(0.5, 0.55, 0.16, 16), mat.standard(stone), 0, 0.08, 0));
      g.add(solid(new CylinderGeometry(0.42, 0.42, 0.04, 16), mat.standard(theme.water, 0.2), 0, 0.15, 0, false));
      g.add(solid(new CylinderGeometry(0.06, 0.09, 0.45, 8), mat.standard(stone), 0, 0.35, 0));
      g.add(solid(new CylinderGeometry(0.2, 0.12, 0.06, 12), mat.standard(stone), 0, 0.58, 0));
      const jet = solid(new SphereGeometry(0.1, 10, 8), mat.glow('#bfe8ff', 1.3), 0, 0.7, 0, false);
      jet.userData['jet'] = true;
      g.add(jet);
      break;
    }
    case 'gazebo': {
      g.add(solid(new CylinderGeometry(0.5, 0.5, 0.08, 8), mat.standard(stone), 0, 0.04, 0));
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        g.add(
          solid(
            new CylinderGeometry(0.03, 0.03, 0.6, 6),
            mat.standard('#f4efe6'),
            Math.cos(a) * 0.4,
            0.38,
            Math.sin(a) * 0.4,
          ),
        );
      }
      g.add(solid(new ConeGeometry(0.6, 0.35, 8), mat.standard(theme.roofs[0] ?? accent), 0, 0.85, 0));
      break;
    }
    case 'statue': {
      g.add(solid(new BoxGeometry(0.42, 0.3, 0.42), mat.standard(stone), 0, 0.15, 0));
      g.add(solid(new CapsuleGeometry(0.09, 0.3, 4, 8), mat.standard('#b08d57', 0.35, 0.6), 0, 0.56, 0));
      g.add(solid(new SphereGeometry(0.08, 10, 8), mat.standard('#b08d57', 0.35, 0.6), 0, 0.84, 0));
      g.add(solid(new TorusGeometry(0.12, 0.02, 6, 16), mat.glow(accent, 1.6), 0, 1.0, 0, false));
      break;
    }
    case 'plot': {
      // An empty plot: a staked-out square and a little sign.
      for (const [x, z] of [
        [-0.4, -0.4],
        [0.4, -0.4],
        [0.4, 0.4],
        [-0.4, 0.4],
      ] as const)
        g.add(solid(new BoxGeometry(0.05, 0.22, 0.05), mat.standard(theme.trunk), x, 0.11, z));
      g.add(solid(new BoxGeometry(0.82, 0.02, 0.82), mat.standard(theme.plinth), 0, 0.02, 0, false));
      g.add(solid(new BoxGeometry(0.04, 0.5, 0.04), mat.standard(theme.trunk), 0, 0.25, 0));
      g.add(solid(new BoxGeometry(0.36, 0.2, 0.03), mat.glow(accent, 1.2), 0, 0.5, 0, false));
      break;
    }
    case 'site': {
      // Scaffolding with a crane: a building in progress.
      const pole = mat.standard('#c98a3a');
      for (const [x, z] of [
        [-0.35, -0.35],
        [0.35, -0.35],
        [0.35, 0.35],
        [-0.35, 0.35],
      ] as const)
        g.add(solid(new BoxGeometry(0.04, 0.9, 0.04), pole, x, 0.45, z));
      for (const y of [0.3, 0.6, 0.9]) g.add(solid(new BoxGeometry(0.74, 0.03, 0.74), pole, 0, y, 0));
      g.add(solid(new BoxGeometry(0.5, 0.35, 0.5), mat.standard(stone), 0, 0.18, 0));
      g.add(solid(new BoxGeometry(0.05, 1.5, 0.05), mat.standard('#f2c14e'), 0.45, 0.75, 0.45));
      const jib = solid(new BoxGeometry(1.0, 0.05, 0.05), mat.standard('#f2c14e'), 0.15, 1.48, 0.45);
      jib.userData['spin'] = true;
      g.add(jib);
      break;
    }
    case 'workshop': {
      g.add(solid(new BoxGeometry(0.7, 0.45, 0.55), mat.standard(stone), 0, 0.22, 0));
      g.add(solid(new BoxGeometry(0.76, 0.06, 0.6), mat.standard(theme.roofs[0] ?? accent), 0, 0.48, 0));
      g.add(solid(new BoxGeometry(0.12, 0.4, 0.12), mat.standard('#6b3a2c'), 0.22, 0.7, -0.1));
      const gear = solid(new TorusGeometry(0.16, 0.05, 6, 8), mat.glow(accent, 1.4), -0.15, 0.62, 0.3, false);
      gear.userData['spin'] = true;
      g.add(gear);
      break;
    }
    case 'warehouse': {
      g.add(solid(new BoxGeometry(0.85, 0.5, 0.6), mat.standard(theme.walls[1] ?? stone), 0, 0.25, 0));
      const roof = solid(
        new CylinderGeometry(0.3, 0.3, 0.85, 10, 1, false, 0, Math.PI),
        mat.standard(theme.roofs[0] ?? accent),
        0,
        0.5,
        0,
      );
      roof.rotation.z = Math.PI / 2;
      g.add(roof);
      for (const x of [-0.25, 0, 0.25])
        g.add(solid(new BoxGeometry(0.16, 0.16, 0.16), mat.standard('#b98f5a'), x, 0.08, 0.38));
      break;
    }
    case 'pier': {
      g.add(solid(new BoxGeometry(0.9, 0.06, 0.5), mat.standard(theme.trunk), 0, 0.12, 0));
      for (const x of [-0.4, 0, 0.4])
        for (const z of [-0.2, 0.2])
          g.add(solid(new CylinderGeometry(0.03, 0.03, 0.2, 6), mat.standard('#3b4050'), x, 0.05, z));
      g.add(solid(new CylinderGeometry(0.06, 0.06, 0.25, 8), mat.standard('#2e3440'), 0.35, 0.27, 0.15));
      const flag = solid(new BoxGeometry(0.2, 0.12, 0.02), mat.glow(accent, 1.3), -0.3, 0.55, 0, false);
      g.add(solid(new BoxGeometry(0.03, 0.5, 0.03), mat.standard('#3b4050'), -0.4, 0.38, 0));
      g.add(flag);
      break;
    }
    case 'lighthouse': {
      for (let k = 0; k < 5; k++)
        g.add(
          solid(
            new CylinderGeometry(0.22 - k * 0.025, 0.25 - k * 0.025, 0.3, 12),
            mat.standard(k % 2 ? '#d9634a' : '#ffffff'),
            0,
            0.15 + k * 0.3,
            0,
          ),
        );
      const beam = solid(new SphereGeometry(0.14, 12, 8), mat.glow('#fff2b0', 3), 0, 1.65, 0, false);
      g.add(beam);
      g.add(solid(new ConeGeometry(0.18, 0.25, 12), mat.standard('#3b4050'), 0, 1.88, 0));
      const ray = solid(new BoxGeometry(2.4, 0.04, 0.04), mat.glow('#fff2b0', 1.5), 0, 1.65, 0, false);
      ray.userData['spin'] = true;
      g.add(ray);
      break;
    }
    case 'bridge': {
      const arch = solid(new TorusGeometry(0.45, 0.07, 6, 16, Math.PI), mat.standard(stone), 0, 0.05, 0);
      g.add(arch);
      g.add(solid(new BoxGeometry(1.0, 0.05, 0.3), mat.standard(theme.trunk), 0, 0.5, 0));
      for (const x of [-0.45, 0.45])
        g.add(solid(new SphereGeometry(0.06, 8, 6), mat.glow(theme.lamp, 2), x, 0.62, 0, false));
      break;
    }
    case 'garden': {
      g.add(solid(new CylinderGeometry(0.45, 0.45, 0.08, 16), mat.standard(theme.lawn), 0, 0.04, 0, false));
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        g.add(
          solid(
            new BoxGeometry(0.2, 0.28, 0.06),
            mat.standard(['#d9634a', '#3d6e8f', '#f2c14e'][k] ?? accent),
            Math.cos(a) * 0.25,
            0.2,
            Math.sin(a) * 0.25,
          ),
        );
      }
      g.add(solid(new IcosahedronGeometry(0.2, 0), mat.standard(theme.trees[0] ?? '#3f9b4f'), 0, 0.4, 0));
      break;
    }
    case 'townhall': {
      g.add(solid(new BoxGeometry(1.0, 0.7, 0.7), mat.standard(stone), 0, 0.35, 0));
      for (const x of [-0.35, -0.12, 0.12, 0.35])
        g.add(solid(new CylinderGeometry(0.04, 0.04, 0.6, 8), mat.standard('#ffffff'), x, 0.3, 0.4));
      g.add(solid(new BoxGeometry(0.3, 0.6, 0.3), mat.standard(stone), 0, 1.0, 0));
      g.add(solid(new ConeGeometry(0.24, 0.4, 4), mat.standard(theme.roofs[0] ?? accent), 0, 1.5, 0));
      const clock = solid(new CylinderGeometry(0.1, 0.1, 0.02, 16), mat.glow(accent, 1.6), 0, 1.05, 0.16, false);
      clock.rotation.x = Math.PI / 2;
      g.add(clock);
      break;
    }
    default:
      break;
  }
  return g;
}

/** Condenser tower of the dune world: catches dew at night. An original design. */
function condenser(mat: Materials, theme: Theme, random: () => number): Group {
  const g = new Group();
  const h = 2 + random() * 2.2;
  g.add(solid(new CylinderGeometry(0.12, 0.2, h, 6), mat.standard('#d9c7a6', 0.6, 0.3), 0, h / 2, 0));
  for (let k = 1; k < 4; k++)
    g.add(
      solid(
        new CylinderGeometry(0.42 - k * 0.06, 0.42 - k * 0.06, 0.05, 12),
        mat.standard('#b9a888', 0.5, 0.4),
        0,
        (h * k) / 4,
        0,
      ),
    );
  const core = solid(new SphereGeometry(0.13, 10, 8), mat.glow(theme.lamp, 2), 0, h + 0.12, 0, false);
  core.userData['night'] = true;
  g.add(core);
  return g;
}

/** A layered table-top rock on the horizon. */
function mesa(mat: Materials, theme: Theme, random: () => number): Group {
  const g = new Group();
  const bands = [theme.cliff, theme.cliffDark, theme.island, theme.cliff];
  let y = 0;
  let r = 6 + random() * 9;
  for (let k = 0; k < 4; k++) {
    const h = 2.5 + random() * 4;
    g.add(
      solid(new CylinderGeometry(r * 0.92, r, h, 7), mat.standard(bands[k] ?? theme.cliff, 1), 0, y + h / 2, 0, false),
    );
    y += h;
    r *= 0.9 - random() * 0.08;
  }
  g.scale.set(1, 1, 0.55 + random() * 0.5);
  g.rotation.y = random() * Math.PI;
  return g;
}

/** A floating paper lantern: one thanks from another team. */
function lantern(mat: Materials, theme: Theme): Group {
  const g = new Group();
  g.add(solid(new CylinderGeometry(0.16, 0.12, 0.3, 8), mat.glow(theme.lamp, 1.8), 0, 0, 0, false));
  g.add(solid(new CylinderGeometry(0.08, 0.08, 0.04, 8), mat.standard('#7a3b2a'), 0, 0.17, 0, false));
  return g;
}

function carrier(mat: Materials, theme: Theme, rusty: boolean): Group {
  const g = new Group();
  const hull = rusty ? theme.rust : theme.hull;
  if (theme.carrier === 'sled') {
    g.add(solid(new BoxGeometry(1.0, 0.22, 0.5), mat.standard(hull), 0, 0.2, 0));
    for (const z of [-0.2, 0.2]) g.add(solid(new BoxGeometry(1.2, 0.05, 0.05), mat.standard('#3a2a20'), 0.05, 0.05, z));
    g.add(solid(new BoxGeometry(0.35, 0.3, 0.35), mat.standard(theme.sail), -0.2, 0.46, 0));
    g.add(solid(new BoxGeometry(0.28, 0.22, 0.3), mat.standard('#b98f5a'), 0.2, 0.42, 0.02));
    if (rusty) g.add(solid(new BoxGeometry(1.02, 0.05, 0.52), mat.standard('#e8f4ff'), 0, 0.33, 0));
  } else if (theme.carrier === 'rover') {
    g.add(solid(new RoundedBoxGeometry(1.1, 0.4, 0.55, 2, 0.1), mat.standard(hull), 0, 0.38, 0));
    g.add(solid(new RoundedBoxGeometry(0.45, 0.28, 0.45, 2, 0.08), mat.standard(theme.sail), -0.2, 0.7, 0));
    for (const x of [-0.38, 0, 0.38]) {
      for (const z of [-0.3, 0.3]) {
        const wheel = solid(new CylinderGeometry(0.13, 0.13, 0.08, 10), mat.standard('#3d2a1e'), x, 0.14, z);
        wheel.rotation.x = Math.PI / 2;
        g.add(wheel);
      }
    }
    const beacon = solid(new SphereGeometry(0.06, 8, 6), mat.glow(theme.window, 2), 0.35, 0.8, 0, false);
    beacon.userData['blink'] = true;
    g.add(beacon);
  } else if (theme.carrier === 'sub') {
    const body = solid(new CapsuleGeometry(0.24, 0.8, 4, 10), mat.standard(hull, 0.4, 0.3), 0, 0, 0);
    body.rotation.z = Math.PI / 2;
    g.add(body);
    g.add(solid(new RoundedBoxGeometry(0.3, 0.22, 0.18, 2, 0.05), mat.standard(hull, 0.4, 0.3), -0.05, 0.28, 0));
    for (const z of [-0.1, 0.1])
      g.add(solid(new SphereGeometry(0.05, 8, 6), mat.glow(theme.window, 2), 0.25, 0.05, z * 1.6, false));
    const prop = solid(new TorusGeometry(0.12, 0.025, 6, 12), mat.standard(theme.hullTrim), -0.68, 0, 0);
    prop.rotation.y = Math.PI / 2;
    prop.userData['spin'] = true;
    g.add(prop);
    const lamp = solid(new SphereGeometry(0.07, 8, 6), mat.glow('#fff2c4', 3), 0.62, 0, 0, false);
    g.add(lamp);
  } else if (theme.carrier === 'airship') {
    const balloon = solid(new SphereGeometry(0.5, 16, 10), mat.standard(hull, 0.7), 0, 0.75, 0);
    balloon.scale.set(1.5, 0.62, 0.62);
    g.add(balloon);
    g.add(solid(new TorusGeometry(0.31, 0.025, 6, 20), mat.standard(theme.hullTrim), 0, 0.75, 0));
    for (const [y, z] of [
      [0.95, 0],
      [0.75, 0.3],
      [0.75, -0.3],
    ] as const) {
      const fin = solid(new BoxGeometry(0.3, 0.02, 0.18), mat.standard(theme.hullTrim), -0.72, y, z);
      if (z !== 0) fin.rotation.x = Math.PI / 2;
      g.add(fin);
    }
    g.add(solid(new RoundedBoxGeometry(0.5, 0.16, 0.22, 2, 0.05), mat.standard('#7a5236'), 0, 0.28, 0));
    const light = solid(new SphereGeometry(0.05, 6, 4), mat.glow('#ffd27a', 2.5), 0.25, 0.28, 0, false);
    light.userData['night'] = true;
    g.add(light);
  } else {
    const shape = new Shape([
      new Vector2(-0.55, 0.3),
      new Vector2(0.55, 0.3),
      new Vector2(0.75, 0.32),
      new Vector2(0.45, 0),
      new Vector2(-0.45, 0),
    ]);
    const hullGeometry = new ExtrudeGeometry(shape, { depth: 0.46, bevelEnabled: false });
    hullGeometry.translate(0, 0, -0.23);
    g.add(solid(hullGeometry, mat.standard(hull)));
    const neon = theme.edges.length > 0;
    g.add(
      solid(
        new BoxGeometry(1.12, 0.06, 0.48),
        neon ? mat.glow(theme.hullTrim, 2) : mat.standard(theme.hullTrim),
        0,
        0.24,
        0,
      ),
    );
    g.add(solid(new CylinderGeometry(0.025, 0.025, 1.2, 5), mat.standard('#5a4636'), 0, 0.9, 0));
    const sailShape = new Shape([new Vector2(0.03, 0.42), new Vector2(0.03, 1.45), new Vector2(0.55, 0.42)]);
    const sailMaterial = neon ? mat.glow(theme.sail, 1.4) : mat.standard(theme.sail);
    sailMaterial.side = DoubleSide;
    g.add(solid(new ShapeGeometry(sailShape), sailMaterial));
    const lantern = solid(new SphereGeometry(0.05, 6, 4), mat.glow('#ffd27a', 2.5), 0, 1.5, 0, false);
    lantern.userData['night'] = true;
    g.add(lantern);
  }
  return g;
}

function van(mat: Materials, paint: string, world: ThemeId = 'city'): Group {
  const g = new Group();
  if (world === 'deep') {
    g.add(solid(new SphereGeometry(0.26, 12, 10), mat.standard(paint, 0.4, 0.3), 0, 0.26, 0));
    g.add(solid(new SphereGeometry(0.14, 10, 8), mat.glow('#7fe3ff', 1.6), 0.16, 0.3, 0, false));
    const prop = solid(new TorusGeometry(0.08, 0.02, 6, 10), mat.standard('#2e4a5a'), -0.3, 0.26, 0);
    prop.rotation.y = Math.PI / 2;
    g.add(prop);
    return g;
  }
  if (world === 'sky') {
    g.add(solid(new RoundedBoxGeometry(0.5, 0.3, 0.32, 2, 0.06), mat.standard(paint), 0, -0.2, 0));
    g.add(solid(new BoxGeometry(0.03, 0.5, 0.03), mat.standard('#3b4050'), 0, 0.1, 0));
    g.add(solid(new BoxGeometry(0.54, 0.04, 0.36), mat.standard('#7a5236'), 0, -0.04, 0));
    return g;
  }
  if (world === 'dunes') {
    g.add(solid(new RoundedBoxGeometry(0.9, 0.3, 0.42, 2, 0.06), mat.standard(paint), 0, 0.32, 0));
    g.add(solid(new RoundedBoxGeometry(0.34, 0.22, 0.38, 2, 0.05), mat.standard('#3b2a22'), 0.3, 0.56, 0));
    for (const x of [-0.32, 0, 0.32])
      for (const z of [-0.22, 0.22]) {
        const w = solid(new CylinderGeometry(0.11, 0.11, 0.08, 10), mat.standard('#3d2a1e'), x, 0.12, z);
        w.rotation.x = Math.PI / 2;
        g.add(w);
      }
    g.add(solid(new BoxGeometry(0.02, 0.4, 0.02), mat.standard('#3b4050'), -0.3, 0.65, 0.1));
    const tip = solid(new SphereGeometry(0.04, 6, 4), mat.glow('#ff5a3a', 2.4), -0.3, 0.86, 0.1, false);
    tip.userData['blink'] = true;
    g.add(tip);
    return g;
  }
  g.add(solid(new RoundedBoxGeometry(0.78, 0.36, 0.4, 2, 0.07), mat.standard(paint), 0, 0.26, 0));
  g.add(solid(new RoundedBoxGeometry(0.3, 0.24, 0.38, 2, 0.05), mat.standard('#2a3142'), 0.28, 0.5, 0));
  for (const z of [-0.13, 0.13]) {
    const head = solid(new BoxGeometry(0.03, 0.06, 0.08), mat.glow('#fff2c4', 2.4), 0.4, 0.25, z, false);
    const tail = solid(new BoxGeometry(0.03, 0.06, 0.06), mat.glow('#ff3b3b', 1.8), -0.4, 0.25, z, false);
    head.userData['night'] = true;
    tail.userData['night'] = true;
    g.add(head, tail);
  }
  return g;
}

/* ------------------------------------------------------------------ town state */

interface WindowSpot {
  readonly position: Vector3;
  readonly rotation: number;
  readonly district: string;
  readonly key: number;
}

interface DistrictView {
  readonly code: string;
  readonly placement: Placement;
  readonly group: Group;
  readonly lamps: Mesh[];
  readonly pool: PointLight;
  readonly walkers: Group[];
  readonly label: HTMLButtonElement;
  readonly dockX: number;
  readonly dockZ: number;
  readonly boats: Group[];
  readonly parkRow: 0 | 2;
  readonly top: number;
  readonly decor: Group;
  readonly lanterns: Group;
  decorKey: string;
  mist: Group | null;
  data: District;
  dark: ReadonlySet<number>;
}

interface Van {
  readonly mesh: Group;
  readonly district: string;
  readonly loop: readonly [number, number];
  s: number;
  readonly speed: number;
  readonly direction: 1 | -1;
}

interface Flight {
  t: number;
  readonly fromTarget: Vector3;
  readonly toTarget: Vector3;
  readonly fromPosition: Vector3;
  readonly toPosition: Vector3;
}

const PARTICLES = 1600;

const STORM_TINT: Readonly<Record<ThemeId, string>> = {
  city: '#4a5160',
  dunes: '#b0602e',
  deep: '#02101c',
  sky: '#3a3f5a',
};

class TownScene implements Town {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.5, 600);
  private readonly controls: OrbitControls;
  private readonly labels: CSS2DRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly hemi = new HemisphereLight('#ffffff', '#444455', 1);
  private readonly sun = new DirectionalLight('#ffffff', 2);
  private readonly moon = new DirectionalLight('#9fb4ff', 0.3);
  private readonly skyCanvas = document.createElement('canvas');
  private readonly skyTexture: CanvasTexture;
  private readonly timer = new Timer();
  private readonly raycaster = new Raycaster();
  private readonly resizeObserver: ResizeObserver;
  private readonly particles: {
    geometry: BufferGeometry;
    position: Float32Array;
    colour: Float32Array;
    velocity: Float32Array;
    life: Float32Array;
    next: number;
  };
  private readonly weather: Points;
  private readonly stars: Points;
  private readonly smoke: InstancedMesh;
  private materials = new Materials();
  private world: Group = new Group();
  private layout: TownLayout = townLayout(1);
  private theme: Theme;
  private themeId: ThemeId;
  private districts = new Map<string, DistrictView>();
  private windows: WindowSpot[] = [];
  private windowMesh: InstancedMesh | null = null;
  private waterMaterial = new MeshStandardMaterial();
  private ripples: Mesh[] = [];
  private vans: Van[] = [];
  private birds: Group[] = [];
  private clouds: Group[] = [];
  private cloudMaterial: MeshStandardMaterial | null = null;
  private chimneys: { district: string; position: Vector3 }[] = [];
  private leaving: { boat: Group; t: number }[] = [];
  private reactions: {
    obj: Object3D;
    kind: PickKind;
    t: number;
    dur: number;
    y: number;
    s: number;
    district: string;
    index: number;
  }[] = [];
  private swayers: Object3D[] = [];
  private stormLevel = 0;
  private ring = { x0: 0, x1: 0, z0: 0, z1: 0 };
  private hour = 12;
  private night = 0;
  private selected: string | null = null;
  private flight: Flight | null = null;
  private idleTimer = 0;
  private frameHandle = 0;
  private elapsed = 0;
  private data: World;
  private readonly autoRotate: boolean;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    labelRoot: HTMLElement,
    world: World,
    themeId: ThemeId,
    private readonly options: TownOptions,
  ) {
    this.data = world;
    this.themeId = themeId;
    this.theme = THEMES[themeId];
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.toneMapping = ACESFilmicToneMapping;

    this.camera.position.set(44, 40, 52);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 16;
    this.controls.maxDistance = 140;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = 1.28;
    const autoRotate = !options.reducedMotion && (options.autoRotate ?? true);
    this.autoRotate = autoRotate;
    this.controls.autoRotate = autoRotate;
    this.controls.autoRotateSpeed = 0.35;
    this.controls.addEventListener('start', () => {
      this.controls.autoRotate = false;
      this.flight = null;
      window.clearTimeout(this.idleTimer);
    });
    this.controls.addEventListener('end', () => {
      window.clearTimeout(this.idleTimer);
      if (!autoRotate) return;
      this.idleTimer = window.setTimeout(() => {
        if (this.selected === null) this.controls.autoRotate = true;
      }, 9000);
    });

    this.labels = new CSS2DRenderer({ element: labelRoot });
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.5, 0.35, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.moon.position.set(-30, 40, -20);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.moon);

    this.skyCanvas.width = 2;
    this.skyCanvas.height = 256;
    this.skyTexture = new CanvasTexture(this.skyCanvas);
    this.skyTexture.colorSpace = SRGBColorSpace;
    this.scene.background = this.skyTexture;
    this.scene.fog = new Fog('#ffffff', 90, 280);

    this.particles = this.createParticles();
    this.stars = this.createStars();
    this.weather = new Points(new BufferGeometry(), new PointsMaterial());
    this.scene.add(this.weather);
    this.smoke = new InstancedMesh(
      new IcosahedronGeometry(0.22, 0),
      new MeshStandardMaterial({ color: '#f4f6fa', roughness: 1, flatShading: true, transparent: true, opacity: 0.8 }),
      200,
    );
    this.smoke.count = 0;
    this.scene.add(this.smoke);

    this.bindPointer();
    this.build();
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this.resizeObserver.observe(canvas);
    this.resize();
    this.timer.connect(document);
    const loop = (): void => {
      this.frame();
      this.frameHandle = requestAnimationFrame(loop);
    };
    this.frameHandle = requestAnimationFrame(loop);
  }

  /* ---------------- public API ---------------- */

  update(world: World): void {
    const before = [...this.districts.keys()].join('|');
    const after = world.districts.map((d) => d.code).join('|');
    this.data = world;
    if (before !== after) this.build();
    else this.sync(false);
  }

  setTheme(themeId: ThemeId): void {
    if (themeId === this.themeId) return;
    this.themeId = themeId;
    this.theme = THEMES[themeId];
    this.build();
  }

  setHour(hour: number): void {
    this.hour = ((hour % 24) + 24) % 24;
    this.applyTimeOfDay();
  }

  select(code: string | null): void {
    this.selected = code;
    for (const view of this.districts.values()) view.label.setAttribute('aria-pressed', String(view.code === code));
    this.controls.autoRotate = false;
    const view = code === null ? undefined : this.districts.get(code);
    if (!view) {
      this.flyTo(this.overviewTarget(), this.overviewDistance());
      return;
    }
    const centre = new Vector3(view.placement.x + TILE / 2, 0.5, view.placement.z + TILE / 2);
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).setY(0).normalize();
    // Leave room for the district panel on wide screens.
    if (this.canvas.clientWidth > 760) centre.add(right.multiplyScalar(5));
    this.flyTo(centre, 40);
  }

  focus(code: string | null): void {
    const view = code === null ? undefined : this.districts.get(code);
    if (view) this.flyTo(new Vector3(view.placement.x + TILE / 2, 0.5, view.placement.z + TILE / 2), 40);
    else this.flyTo(this.overviewTarget(), this.overviewDistance());
    this.controls.autoRotate = this.autoRotate;
  }

  celebrate(code: string): void {
    const view = this.districts.get(code);
    if (!view || this.options.reducedMotion) return;
    const c = new Vector3(view.placement.x + TILE / 2, 0, view.placement.z + TILE / 2);
    [0, 350, 700, 1000].forEach((ms, k) => {
      window.setTimeout(() => {
        this.burst(new Vector3(c.x + (k - 1.5) * 2.2, 9 + (k % 2) * 2, c.z));
      }, ms);
    });
  }

  setStorm(level: number): void {
    this.stormLevel = Math.min(1, Math.max(0, level));
    this.applyTimeOfDay();
  }

  resize(): void {
    const w = this.canvas.clientWidth || 800;
    const h = this.canvas.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 42 : 30;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    cancelAnimationFrame(this.frameHandle);
    window.clearTimeout(this.idleTimer);
    this.resizeObserver.disconnect();
    this.timer.dispose();
    this.controls.dispose();
    this.clearWorld();
    this.materials.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }

  /* ---------------- construction ---------------- */

  private clearWorld(): void {
    for (const view of this.districts.values()) view.label.remove();
    this.scene.remove(this.world);
    this.world.traverse((o) => {
      if (o instanceof Mesh) {
        const g: unknown = o.geometry;
        if (g instanceof BufferGeometry) g.dispose();
      }
    });
    this.districts.clear();
    this.leaving = [];
  }

  private build(): void {
    this.clearWorld();
    this.materials.dispose();
    this.materials = new Materials();
    const mat = this.materials;
    const T = this.theme;
    const world = (this.world = new Group());
    this.scene.add(world);
    const layout = (this.layout = townLayout(this.data.districts.length));
    const W = layout.width;
    const D = layout.depth;

    const shadow = this.sun.shadow.camera;
    const reach = Math.max(W, D) / 2 + 8;
    Object.assign(shadow, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 220 });
    shadow.updateProjectionMatrix();

    this.buildGround(W, D, layout);

    // Rivers with waterfalls at both ends.
    this.waterMaterial = new MeshStandardMaterial({
      color: T.water,
      roughness: T.waterRoughness,
      metalness: 0.15,
      transparent: true,
      opacity: 0.95,
    });
    this.ripples = [];
    for (const river of layout.rivers) {
      const mid = (river.z0 + river.z1) / 2;
      const span = river.z1 - river.z0;
      if (this.themeId !== 'sky')
        world.add(solid(new BoxGeometry(W + 9.2, 0.3, span + 1.2), this.waterMaterial, 0, -0.08, mid, false));
      if (this.themeId === 'sky') continue;
      for (const side of this.themeId === 'city' ? [-1, 1] : []) {
        world.add(
          solid(new BoxGeometry(0.3, 4.6, span + 0.4), this.waterMaterial, side * (W / 2 + 4.6), -2.3, mid, false),
        );
      }
      for (let k = 0; k < (this.themeId === 'city' ? 18 : 0); k++) {
        const ripple = new Mesh(
          new BoxGeometry(0.9 + Math.random(), 0.02, 0.05),
          new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3 }),
        );
        ripple.position.set(
          -W / 2 - 4 + Math.random() * (W + 8),
          0.09,
          lerp(river.z0 + 0.3, river.z1 - 0.3, Math.random()),
        );
        ripple.userData['speed'] = 0.4 + Math.random() * 0.5;
        world.add(ripple);
        this.ripples.push(ripple);
      }
    }
    const inRiver = (z: number, margin: number): boolean =>
      layout.rivers.some((r) => z > r.z0 - margin && z < r.z1 + margin);

    // Roads: a ring around the town, avenues between columns, bridges over the rivers.
    const neon = T.edges.length > 0;
    const roadMaterial = mat.standard(T.road, neon ? 0.3 : 0.9, neon ? 0.4 : 0);
    const lanes = this.themeId === 'city' || this.themeId === 'deep';
    const lineMaterial = neon ? mat.glow(T.roadLine, 1.8) : mat.standard(T.roadLine);
    const ringW = W + 4.8;
    const ringD = D + 4.8;
    const road = (x: number, z: number, w: number, d: number): void => {
      if (this.themeId === 'sky') return;
      world.add(solid(new BoxGeometry(w, 0.08, d), roadMaterial, x, 0.05, z, false));
    };
    road(0, -ringD / 2, ringW + 1.4, 1.4);
    road(0, ringD / 2, ringW + 1.4, 1.4);
    road(-ringW / 2, 0, 1.4, ringD);
    road(ringW / 2, 0, 1.4, ringD);
    for (const x of layout.avenues) road(x, 0, 1.6, ringD);
    for (const x of [-ringW / 2, ...layout.avenues, ringW / 2]) {
      for (const river of layout.rivers) {
        const mid = (river.z0 + river.z1) / 2;
        const span = river.z1 - river.z0 + 1.6;
        world.add(solid(new BoxGeometry(1.9, 0.22, span), mat.standard(T.plinth), x, 0.18, mid));
        for (const side of [-1, 1])
          world.add(solid(new BoxGeometry(0.08, 0.3, span), mat.standard(T.cliff), x + side * 0.92, 0.42, mid));
      }
      for (let z = -ringD / 2 + 1; z < ringD / 2 - 0.5; z += 1.4) {
        if (!inRiver(z, 0.6) && lanes)
          world.add(solid(new BoxGeometry(0.08, 0.02, 0.6), lineMaterial, x, 0.1, z, false));
      }
    }
    this.ring = { x0: -ringW / 2, x1: ringW / 2, z0: -ringD / 2, z1: ringD / 2 };

    // Trees along the edge of the island.
    const random = seeded(`margin${this.themeId}`);
    const perimeter = 2 * (W + D);
    for (let k = 0; k < Math.round(perimeter / 2.6); k++) {
      const side = k % 4;
      const t = random();
      let x: number;
      let z: number;
      if (side === 0) [x, z] = [lerp(-W / 2 - 4, W / 2 + 4, t), -D / 2 - 3.4 - random() * 0.8];
      else if (side === 1) [x, z] = [lerp(-W / 2 - 4, W / 2 + 4, t), D / 2 + 3.4 + random() * 0.8];
      else if (side === 2) [x, z] = [-W / 2 - 3.6 - random() * 0.6, lerp(-D / 2 - 3.5, D / 2 + 3.5, t)];
      else [x, z] = [W / 2 + 3.6 + random() * 0.6, lerp(-D / 2 - 3.5, D / 2 + 3.5, t)];
      if (inRiver(z, 0.5) || this.themeId === 'sky') continue;
      const tr =
        this.themeId === 'dunes'
          ? k % 3 === 0
            ? condenser(mat, T, random)
            : solid(new IcosahedronGeometry(0.4 + random() * 0.6, 0), mat.standard(T.cliff, 1), 0, 0.2, 0)
          : tree(mat, T, random, 0.8 + random() * 0.5);
      tr.position.set(x, 0, z);
      world.add(tr);
    }

    // Districts.
    this.windows = [];
    this.chimneys = [];
    this.data.districts.forEach((d, i) => {
      const placement = layout.placements[i];
      if (placement) this.buildDistrict(d, placement);
    });
    const windowMaterial = new MeshBasicMaterial({ color: '#ffffff' });
    windowMaterial.toneMapped = false;
    this.windowMesh = new InstancedMesh(
      new PlaneGeometry(0.26, 0.34),
      windowMaterial,
      Math.max(1, this.windows.length),
    );
    const dummy = new Object3D();
    this.windows.forEach((w, k) => {
      dummy.position.copy(w.position);
      dummy.rotation.set(0, w.rotation, 0);
      dummy.updateMatrix();
      this.windowMesh?.setMatrixAt(k, dummy.matrix);
      this.windowMesh?.setColorAt(k, new Color('#000000'));
    });
    this.windowMesh.count = this.windows.length;
    world.add(this.windowMesh);

    // Vans circling the blocks of each column.
    const columns = [this.ring.x0, ...layout.avenues, this.ring.x1];
    this.vans = [];
    layout.placements.forEach((p, i) => {
      const d = this.data.districts[i];
      if (!d) return;
      const column = Math.round((p.x + W / 2) / (TILE + 2.4));
      const loop: [number, number] = [columns[column] ?? this.ring.x0, columns[column + 1] ?? this.ring.x1];
      for (let k = 0; k < 3; k++) {
        const mesh = van(mat, pick(T.vehicles, Math.random), this.themeId);
        mesh.userData = { pick: 'van', district: d.code, index: k };
        mesh.add(proxy(0.6, { pick: 'van', district: d.code, index: k }));
        mesh.visible = false;
        world.add(mesh);
        this.vans.push({
          mesh,
          district: d.code,
          loop,
          s: Math.random(),
          speed: 0.016 + Math.random() * 0.012,
          direction: k % 2 ? 1 : -1,
        });
      }
    });

    this.buildSky(W);
    this.swayers = [];
    world.traverse((o) => {
      if (typeof o.userData['sway'] === 'number') this.swayers.push(o);
    });
    this.sync(true);
    this.applyTimeOfDay();
    if (this.themeId !== 'city') this.camera.position.set(72, 21, 88);
    else this.camera.position.set(44, 40, 52);
    this.camera.updateMatrixWorld();
    if (this.selected !== null) this.select(this.selected);
    else this.flyTo(this.overviewTarget(), this.overviewDistance(), true);
  }

  private vanY(): number {
    return this.themeId === 'deep' ? 0.55 : this.themeId === 'sky' ? 2.6 : 0.08;
  }

  private carrierY(): number {
    const c = this.theme.carrier;
    return c === 'boat' ? 0 : c === 'sub' ? 0.45 : c === 'airship' ? 1.1 : 0.08;
  }

  /** The ground the districts stand on: an island, a desert, the sea floor or islands in the sky. */
  private buildGround(W: number, D: number, layout: TownLayout): void {
    const mat = this.materials;
    const T = this.theme;
    const world = this.world;
    const id = this.themeId;
    const random = seeded(`ground${id}`);
    if (id === 'city') {
      world.add(solid(new RoundedBoxGeometry(W + 9, 2.4, D + 9, 6, 1.1), mat.standard(T.island), 0, -1.2, 0, false));
      world.add(solid(new RoundedBoxGeometry(W + 7.6, 3.4, D + 7.6, 4, 1.4), mat.standard(T.cliff), 0, -3.4, 0, false));
      const base = solid(new ConeGeometry((W + 6) * 0.56, 7, 7, 1), mat.standard(T.cliffDark), 0, -8.4, 0, false);
      base.rotation.x = Math.PI;
      base.scale.z = (D + 6) / (W + 6);
      world.add(base);
      return;
    }
    if (id === 'sky') {
      for (const p of layout.placements) {
        const cx = p.x + TILE / 2;
        const cz = p.z + TILE / 2;
        world.add(
          solid(
            new RoundedBoxGeometry(TILE + 0.8, 1.4, TILE + 0.8, 4, 0.6),
            mat.standard(T.island),
            cx,
            -0.7,
            cz,
            false,
          ),
        );
        const depth = 7 + random() * 5;
        const rock = solid(
          new ConeGeometry((TILE + 0.8) * 0.66, depth, 7, 2),
          mat.standard(T.cliff),
          cx,
          -1.4 - depth / 2,
          cz,
          false,
        );
        rock.rotation.x = Math.PI;
        rock.rotation.y = random() * Math.PI;
        world.add(rock);
        for (let k = 0; k < 3; k++) {
          const chip = solid(
            new ConeGeometry(0.8 + random(), 2 + random() * 2, 6),
            mat.standard(T.cliffDark),
            cx + (random() - 0.5) * 14,
            -6 - random() * 6,
            cz + (random() - 0.5) * 14,
            false,
          );
          chip.rotation.x = Math.PI;
          world.add(chip);
        }
      }
      const puff = new MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffffff',
        emissiveIntensity: 0.3,
        flatShading: true,
        roughness: 1,
      });
      for (let k = 0; k < 110; k++) {
        const c = new Mesh(new IcosahedronGeometry(3 + random() * 5, 1), puff);
        c.position.set((random() - 0.5) * 240, -18 + random() * 4, (random() - 0.5) * 240);
        c.scale.y = 0.45;
        c.raycast = () => undefined;
        world.add(c);
      }
      const ringW = W + 4.8;
      const ringD = D + 4.8;
      const y = this.vanY() + 0.36;
      const rope = mat.standard('#3b4050');
      world.add(solid(new BoxGeometry(ringW, 0.03, 0.03), rope, 0, y, -ringD / 2, false));
      world.add(solid(new BoxGeometry(ringW, 0.03, 0.03), rope, 0, y, ringD / 2, false));
      for (const x of [-ringW / 2, ...layout.avenues, ringW / 2])
        world.add(solid(new BoxGeometry(0.03, 0.03, ringD), rope, x, y, 0, false));
      for (const [x, z] of [
        [-ringW / 2, -ringD / 2],
        [ringW / 2, -ringD / 2],
        [-ringW / 2, ringD / 2],
        [ringW / 2, ringD / 2],
      ] as const)
        world.add(solid(new CylinderGeometry(0.12, 0.16, y + 0.6, 6), mat.standard(T.trunk), x, (y - 0.6) / 2, z));
      return;
    }
    // Dunes and the sea floor: a flat plateau inside a wide landscape.
    world.add(solid(new RoundedBoxGeometry(W + 9, 1.2, D + 9, 4, 0.5), mat.standard(T.island), 0, -0.6, 0, false));
    const size = 760;
    const seg = 220;
    const geo = new PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute('position');
    const colours = new Float32Array(pos.count * 3);
    const light = color(T.island);
    const dark = color(id === 'dunes' ? T.cliff : T.cliffDark);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = Math.max(Math.abs(x) - W / 2 - 4.5, Math.abs(z) - D / 2 - 4.5);
      const f = Math.min(1, Math.max(0, d / 18));
      const edge = f * f * (3 - 2 * f);
      let h: number;
      let shade: number;
      if (id === 'dunes') {
        const ridge = Math.sin(x * 0.07 + Math.sin(z * 0.045) * 2.4);
        h = 2.4 * ridge + 1.3 * Math.sin(z * 0.11 + x * 0.03) + 0.6 * Math.sin((x - z) * 0.21);
        h = (h + 3) * edge * 1.3 + edge * Math.max(0, d - 90) * 0.02;
        shade = 0.5 - 0.4 * Math.cos(x * 0.07 + Math.sin(z * 0.045) * 2.4);
      } else {
        h = 0.9 * Math.sin(x * 0.12) * Math.cos(z * 0.09) + 0.5 * Math.sin((x + z) * 0.2);
        h = (h + 1.2) * edge + edge * Math.max(0, d - 30) * 0.18;
        shade = 0.3 + 0.3 * Math.sin(x * 0.3 + z * 0.2);
      }
      pos.setY(i, -0.6 + h);
      const c = light.clone().lerp(dark, Math.min(1, Math.max(0, shade)));
      colours.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new BufferAttribute(colours, 3));
    geo.computeVertexNormals();
    const ground = new Mesh(
      geo,
      new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: id === 'deep' }),
    );
    ground.receiveShadow = true;
    ground.raycast = () => undefined;
    world.add(ground);
    if (id === 'dunes') {
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2 + random() * 0.4;
        const r = 75 + random() * 70;
        const m = mesa(mat, T, random);
        m.position.set(Math.cos(a) * r, -1, Math.sin(a) * r);
        m.traverse((o) => {
          o.raycast = () => undefined;
        });
        world.add(m);
      }
      return;
    }
    // Sea floor: rocks, kelp forests and shafts of light from above.
    for (let k = 0; k < 70; k++) {
      const a = random() * Math.PI * 2;
      const r = Math.max(W, D) / 2 + 9 + random() * 50;
      const item =
        random() < 0.35
          ? solid(new IcosahedronGeometry(0.6 + random() * 1.6, 0), mat.standard(T.cliff, 1), 0, 0, 0)
          : tree(mat, T, random, 1 + random() * 1.4);
      item.position.set(Math.cos(a) * r, -0.3, Math.sin(a) * r);
      world.add(item);
    }
    for (let k = 0; k < 7; k++) {
      const m = new MeshBasicMaterial({
        color: '#bff6ff',
        transparent: true,
        opacity: 0.022,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      });
      const shaft = new Mesh(new ConeGeometry(3 + random() * 3, 70, 16, 1, true), m);
      const a = random() * Math.PI * 2;
      const r = Math.max(W, D) / 2 + 6 + random() * 20;
      shaft.position.set(Math.cos(a) * r, 30, Math.sin(a) * r);
      shaft.rotation.z = 0.18;
      shaft.raycast = () => undefined;
      world.add(shaft);
    }
  }

  /** The centre of the overview, nudged so the town clears the panel on the left. */
  private overviewTarget(): Vector3 {
    const lift = this.themeId === 'city' ? 0 : 5;
    if (this.canvas.clientWidth < 900) return new Vector3(0, lift, 0);
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).setY(0).normalize();
    return right.multiplyScalar(-7).setY(lift);
  }

  private overviewDistance(): number {
    const base = Math.max(70, Math.max(this.layout.width, this.layout.depth) * 2.2);
    return this.themeId === 'city' ? base : base * 1.2;
  }

  private buildSky(width: number): void {
    const T = this.theme;
    this.birds = [];
    if (T.birds) {
      const wing = new BufferGeometry().setFromPoints([
        new Vector3(0, 0, 0),
        new Vector3(-0.15, 0, 0.5),
        new Vector3(0.2, 0, 0.1),
      ]);
      wing.setIndex([0, 1, 2]);
      wing.computeVertexNormals();
      const wingMaterial = new MeshBasicMaterial({
        color: this.themeId === 'dunes' ? '#5a3b2c' : '#3b4252',
        side: DoubleSide,
      });
      const deep = this.themeId === 'deep';
      for (let k = 0; k < 7; k++) {
        const b = new Group();
        if (deep) {
          const fishColour = pick(['#ffb347', '#7fe3ff', '#ff7aa8', '#f2f2f2'], Math.random);
          for (let f = 0; f < 12; f++) {
            const fish = solid(
              new ConeGeometry(0.1, 0.42, 5),
              this.materials.standard(fishColour, 0.5),
              (Math.random() - 0.5) * 2.4,
              (Math.random() - 0.5) * 1.2,
              (Math.random() - 0.5) * 2.4,
              false,
            );
            fish.rotation.z = -Math.PI / 2;
            b.add(fish);
          }
        } else {
          const left = new Mesh(wing, wingMaterial);
          const right = new Mesh(wing, wingMaterial);
          right.scale.z = -1;
          b.add(left, right);
        }
        b.add(proxy(deep ? 1.8 : 1.1, { pick: 'bird', district: '', index: k }));
        b.userData = {
          r: width / 2 + (deep ? 4 + Math.random() * 14 : 2 + Math.random() * 10),
          h: deep ? 2.5 + Math.random() * 5 : 10 + Math.random() * 5,
          s: Math.random() * 6.28,
          sp: deep ? 0.1 + Math.random() * 0.08 : 0.08 + Math.random() * 0.06,
          pick: 'bird',
          district: '',
          index: k,
        };
        this.world.add(b);
        this.birds.push(b);
      }
    }
    this.clouds = [];
    this.cloudMaterial = null;
    if (T.weather === 'clouds' || T.weather === 'snow') {
      const cloudMaterial = (this.cloudMaterial = new MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffffff',
        emissiveIntensity: 0.35,
        flatShading: true,
        roughness: 1,
        transparent: true,
        opacity: 0.92,
      }));
      for (let k = 0; k < 8; k++) {
        const c = new Group();
        for (let p = 0; p < 5; p++)
          c.add(
            solid(
              new IcosahedronGeometry(1 + Math.random() * 1.2, 1),
              cloudMaterial,
              p * 1.3 - 2.6,
              Math.random() * 0.6,
              Math.random() * 1.2,
              false,
            ),
          );
        c.position.set(-90 + Math.random() * 180, 14 + Math.random() * 14, -95 + Math.random() * 50);
        c.scale.setScalar(0.8 + Math.random() * 0.6);
        c.userData['speed'] = 0.6 + Math.random() * 0.6;
        this.world.add(c);
        this.clouds.push(c);
      }
    }
    if (T.moons && this.themeId === 'dunes') {
      const bands = document.createElement('canvas');
      bands.width = 4;
      bands.height = 128;
      const bctx = bands.getContext('2d');
      if (bctx) {
        const tones = ['#e8c49a', '#c98a5a', '#f2dcc0', '#a8684a', '#e0b080', '#d49a6a', '#f6e6d0'];
        for (let y = 0; y < 128; y += 8) {
          bctx.fillStyle = tones[(y / 8 + Math.floor(Math.sin(y) * 2 + 2)) % tones.length] ?? '#e8c49a';
          bctx.fillRect(0, y, 4, 8);
        }
      }
      const texture = new CanvasTexture(bands);
      texture.colorSpace = SRGBColorSpace;
      const giant = new Mesh(new SphereGeometry(60, 48, 32), new MeshBasicMaterial({ map: texture, fog: false }));
      giant.position.set(-190, 4, -260);
      giant.rotation.z = 0.35;
      const ring = new Mesh(
        new RingGeometry(64, 96, 96),
        new MeshBasicMaterial({ color: '#f3d8b4', transparent: true, opacity: 0.45, side: DoubleSide, fog: false }),
      );
      ring.position.copy(giant.position);
      ring.rotation.set(-Math.PI / 2 + 0.28, 0, 0.35);
      const moon = solid(new SphereGeometry(5, 24, 16), this.materials.glow('#d9c7e6', 1.05), -20, 34, -230, false);
      (moon.material as MeshBasicMaterial).fog = false;
      for (const o of [giant, ring, moon]) o.raycast = () => undefined;
      this.world.add(giant, ring, moon);
    } else if (T.moons) {
      const big = solid(new SphereGeometry(7, 24, 16), this.materials.glow('#f6e3c9', 1.1), -75, 4, -70, false);
      const small = solid(new SphereGeometry(3, 20, 12), this.materials.glow('#d9c7e6', 1.1), -58, 12, -82, false);
      for (const m of [big, small]) (m.material as MeshBasicMaterial).fog = false;
      this.world.add(big, small);
    }
    // Snow or dust.
    this.weather.geometry.dispose();
    const count =
      T.weather === 'snow'
        ? 1400
        : T.weather === 'dust'
          ? this.themeId === 'dunes'
            ? 1800
            : 500
          : T.weather === 'bubbles'
            ? 700
            : 0;
    const positions = new Float32Array(count * 3);
    for (let k = 0; k < count; k++)
      positions.set([(Math.random() - 0.5) * 80, Math.random() * 30, (Math.random() - 0.5) * 70], k * 3);
    this.weather.geometry = new BufferGeometry();
    this.weather.geometry.setAttribute('position', new BufferAttribute(positions, 3));
    this.weather.material = new PointsMaterial({
      color: T.weather === 'snow' ? '#ffffff' : T.weather === 'bubbles' ? '#d8ffff' : '#fff1d6',
      size: T.weather === 'snow' ? 0.14 : T.weather === 'bubbles' ? 0.13 : 0.1,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.weather.visible = count > 0 && !this.options.reducedMotion;
  }

  private buildDistrict(d: District, placement: Placement): void {
    const mat = this.materials;
    const T = this.theme;
    const g = new Group();
    g.position.set(placement.x, 0, placement.z);
    g.userData['district'] = d.code;
    this.world.add(g);
    const neon = T.edges.length > 0;
    g.add(
      solid(
        new RoundedBoxGeometry(TILE, 0.36, TILE, 2, 0.12),
        mat.standard(T.plinth, neon ? 0.35 : 0.9, neon ? 0.3 : 0),
        TILE / 2,
        0.18,
        TILE / 2,
        false,
      ),
    );

    const random = seeded(this.themeId + d.code);
    const parkRow: 0 | 2 = placement.riverInFront ? 2 : 0;
    const size = 0.7 + 0.4 * Math.min(1, d.light + 0.25);
    let maxTop = 1;
    for (let j = 0; j < 3; j++) {
      for (let k = 0; k < 3; k++) {
        const cx = 2.0 + k * 3.0;
        const cz = 2.0 + j * 3.0;
        if (j === parkRow) {
          g.add(solid(new RoundedBoxGeometry(2.5, 0.12, 2.3, 2, 0.05), mat.standard(T.lawn), cx, 0.42, cz, false));
          if (k !== 1) {
            const tr = tree(mat, T, random, 0.9);
            tr.position.set(cx + 0.5, 0.48, cz);
            g.add(tr);
          }
          continue;
        }
        const tall = random() < T.tall;
        const w = 2.0 + random() * 0.4;
        const dd = 2.0 + random() * 0.4;
        let h = lerp(T.heights[0], T.heights[1], random()) * size;
        if (tall) h *= 1.5;
        h = Math.round(h * 4) / 4;
        const wall = pick(T.walls, random);
        const roof = pick(T.roofs, random);
        let b: Building;
        if (T.roof === 'flat') b = tower(mat, w, h, dd, wall, roof, pick(T.edges, random));
        else if (T.roof === 'dome') b = domeHouse(mat, w, h, dd, wall, roof);
        else if (tall) b = tower(mat, w, h, dd, wall, pick(T.roofs, random), null);
        else b = gableHouse(mat, w, h, dd, wall, roof, random() < 0.5);
        b.group.position.set(cx, 0.36, cz);
        g.add(b.group);
        maxTop = Math.max(maxTop, b.top);
        if (T.chimneys && !tall) {
          g.add(
            solid(
              new BoxGeometry(0.25, 0.7, 0.25),
              mat.standard('#6b3a2c'),
              cx + w * 0.25,
              0.36 + h + 0.55,
              cz - dd * 0.2,
            ),
          );
          this.chimneys.push({
            district: d.code,
            position: new Vector3(placement.x + cx + w * 0.25, 0.36 + h + 1.0, placement.z + cz - dd * 0.2),
          });
        }
        if (T.roof === 'flat' && random() < 0.5) {
          g.add(solid(new CylinderGeometry(0.03, 0.03, 1.2, 4), mat.standard('#8892b0'), cx, 0.36 + h + 0.9, cz));
          const light = solid(new SphereGeometry(0.07, 8, 6), mat.glow('#ff4a4a', 2.5), cx, 0.36 + h + 1.5, cz, false);
          light.userData['blink'] = true;
          g.add(light);
        }
        this.addWindows(d.code, placement, cx, cz, w, h, dd, random);
      }
    }

    // Promenade with street lamps and people.
    const pz = placement.riverInFront ? TILE - 0.45 : 0.45;
    const lamps: Mesh[] = [];
    for (let k = 0; k < LAMPS; k++) {
      const x = 0.9 + k * 2.05;
      g.add(solid(new CylinderGeometry(0.04, 0.05, 1.2, 6), mat.standard(neon ? '#3a3560' : '#3b4050'), x, 0.96, pz));
      const bulbMaterial = new MeshBasicMaterial({ color: '#ffffff' });
      bulbMaterial.toneMapped = false;
      const bulb = solid(new SphereGeometry(0.13, 10, 8), bulbMaterial, x, 1.6, pz, false);
      g.add(bulb);
      lamps.push(bulb);
      const hitbox = proxy(0.5, { pick: 'lamp', district: d.code, index: k });
      hitbox.position.set(x, 1.3, pz);
      g.add(hitbox);
    }
    const pool = new PointLight(T.lamp, 0, 9, 1.6);
    pool.position.set(TILE / 2, 2.2, pz);
    g.add(pool);
    const walkers: Group[] = [];
    const shirts = ['#e85d5d', '#4f8fe8', '#f2c14e', '#5cc48a', '#b07ae8', '#f08a4b'];
    for (let k = 0; k < 8; k++) {
      const p = new Group();
      p.add(
        solid(new CapsuleGeometry(0.07, 0.18, 3, 6), mat.standard(shirts[k % shirts.length] ?? '#e85d5d'), 0, 0.2, 0),
      );
      p.add(solid(new SphereGeometry(0.065, 8, 6), mat.standard('#f1c9a5'), 0, 0.42, 0));
      p.position.set(0, 0.36, pz + (k % 2 ? 0.35 : -0.35) * (placement.riverInFront ? -1 : 1));
      p.userData = {
        x: 0.5 + Math.random() * 9,
        v: (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.3),
        ph: Math.random() * 6,
        pick: 'walker',
        district: d.code,
        index: k,
      };
      const hitbox = proxy(0.5, { pick: 'walker', district: d.code, index: k });
      hitbox.position.y = 0.25;
      p.add(hitbox);
      p.visible = false;
      g.add(p);
      walkers.push(p);
    }

    // Decorations built by the team, and lanterns for thanks: filled in sync().
    const decor = new Group();
    g.add(decor);
    const lanterns = new Group();
    lanterns.position.set(TILE / 2, maxTop + 2.6, TILE / 2);
    g.add(lanterns);

    // Label: a real button, so the town can be used with the keyboard.
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'bokstaden-label';
    label.addEventListener('click', () => {
      this.options.onSelect(d.code);
    });
    const labelObject = new CSS2DObject(label);
    labelObject.position.set(TILE / 2, maxTop + 1.6, TILE / 2);
    g.add(labelObject);

    this.districts.set(d.code, {
      code: d.code,
      placement,
      group: g,
      lamps,
      pool,
      walkers,
      label,
      dockX: placement.x + 1.2,
      dockZ: placement.riverInFront ? placement.z + TILE + 1.25 : placement.z - 1.25,
      boats: [],
      parkRow,
      top: maxTop,
      decor,
      lanterns,
      decorKey: '',
      mist: null,
      data: d,
      dark: new Set(),
    });
  }

  private addWindows(
    code: string,
    p: Placement,
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    random: () => number,
  ): void {
    const rows = Math.max(1, Math.floor((h - 0.35) / 0.8));
    const faces = [
      { length: w, rotation: 0, at: (u: number): [number, number] => [cx + u, cz + d / 2 + 0.012] },
      { length: w, rotation: Math.PI, at: (u: number): [number, number] => [cx - u, cz - d / 2 - 0.012] },
      { length: d, rotation: Math.PI / 2, at: (u: number): [number, number] => [cx + w / 2 + 0.012, cz - u] },
      { length: d, rotation: -Math.PI / 2, at: (u: number): [number, number] => [cx - w / 2 - 0.012, cz + u] },
    ] as const;
    for (const face of faces) {
      const columns = Math.max(1, Math.floor((face.length - 0.3) / 0.58));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
          const [x, z] = face.at((c + 0.5) * (face.length / columns) - face.length / 2);
          this.windows.push({
            position: new Vector3(p.x + x, 0.91 + r * ((h - 0.5) / rows), p.z + z),
            rotation: face.rotation,
            district: code,
            key: random(),
          });
        }
      }
    }
  }

  /* ---------------- data to scene ---------------- */

  private sync(initial: boolean): void {
    for (const d of this.data.districts) {
      const view = this.districts.get(d.code);
      if (!view) continue;
      view.data = d;

      const bars = document.createElement('span');
      bars.className = 'bokstaden-label__level';
      bars.setAttribute('aria-hidden', 'true');
      const level = Math.round(d.light * 4);
      for (let k = 1; k <= 4; k++) {
        const bar = document.createElement('i');
        if (k <= level) bar.className = 'on';
        bars.append(bar);
      }
      view.label.replaceChildren(document.createTextNode(d.name), bars);
      view.label.setAttribute('aria-label', this.options.describe(d));
      view.label.setAttribute('aria-pressed', String(this.selected === d.code));

      const h = d.harbour;
      while (view.boats.length > h.carriers) {
        const boat = view.boats.pop();
        if (boat) this.sailAway(boat, initial);
      }
      view.boats.forEach((boat, k) => {
        const rusty = k < h.rusty;
        if (boat.userData['rusty'] !== rusty) {
          this.world.remove(boat);
          view.boats[k] = this.dockBoat(view, k, rusty, true);
        }
      });
      while (view.boats.length < h.carriers)
        view.boats.push(this.dockBoat(view, view.boats.length, view.boats.length < h.rusty, initial));
      if (h.mist && !view.mist) {
        const mist = new Group();
        for (let k = 0; k < 7; k++) {
          const puff = new Mesh(
            new SphereGeometry(1.3 + (k % 3) * 0.3, 16, 10),
            new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.09, depthWrite: false }),
          );
          puff.position.set(k * 1.1, 0.4 + (k % 2) * 0.2, (k % 3) * 0.3 - 0.3);
          puff.scale.y = 0.35;
          mist.add(puff);
        }
        mist.position.set(view.dockX + 1.5, 0, view.dockZ);
        this.world.add(mist);
        view.mist = mist;
      } else if (!h.mist && view.mist) {
        this.world.remove(view.mist);
        view.mist = null;
      }

      this.syncDecor(view, d);

      view.dark = darkLampPositions(d.darkLamps);
      const walkers = walkerCount(d.light);
      view.walkers.forEach((p, k) => {
        p.visible = k < walkers;
      });
    }
    const shown = new Map<string, number>();
    for (const v of this.vans) {
      const view = this.districts.get(v.district);
      const n = shown.get(v.district) ?? 0;
      v.mesh.visible = !!view && n < vanCount(view.data.light);
      shown.set(v.district, n + 1);
    }
    this.updateLights();
  }

  private syncDecor(view: DistrictView, d: District): void {
    const key = d.decor.map((x) => `${String(x.slot)}:${x.item}`).join(',');
    if (key !== view.decorKey) {
      view.decorKey = key;
      disposeChildren(view.decor);
      for (const item of d.decor) {
        const [x, z] = decorSpot(item.slot, view.parkRow);
        const piece = decoration(this.materials, this.theme, item.item);
        const kind: PickKind = item.item === 'plot' ? 'plot' : item.item === 'site' ? 'site' : 'building';
        piece.userData = { pick: kind, district: view.code, index: item.slot };
        const hitbox = proxy(0.7, { pick: kind, district: view.code, index: item.slot });
        hitbox.position.y = 0.4;
        piece.add(hitbox);
        piece.position.set(x, 0.48, z);
        piece.rotation.y = view.parkRow === 2 ? Math.PI : 0;
        view.decor.add(piece);
      }
    }
    const lanterns = d.lanterns;
    if (view.lanterns.children.length !== lanterns) {
      disposeChildren(view.lanterns);
      for (let k = 0; k < lanterns; k++) {
        const l = lantern(this.materials, this.theme);
        const a = (k / Math.max(lanterns, 1)) * Math.PI * 2;
        const radius = 1.4 + (k % 3) * 0.7;
        l.position.set(Math.cos(a) * radius, (k % 4) * 0.35, Math.sin(a) * radius);
        l.userData['ph'] = k * 1.7;
        l.userData['y'] = l.position.y;
        view.lanterns.add(l);
      }
    }
  }

  private dockBoat(view: DistrictView, k: number, rusty: boolean, instant: boolean): Group {
    const boat = carrier(this.materials, this.theme, rusty);
    const home = new Vector3(view.dockX + k * 1.45, this.carrierY(), view.dockZ + (k % 2 ? 0.35 : -0.35));
    boat.userData = {
      rusty,
      home,
      ph: Math.random() * 6,
      arriving: false,
      pick: 'boat',
      district: view.code,
      index: k,
    };
    const hitbox = proxy(0.9, { pick: 'boat', district: view.code, index: k });
    hitbox.position.y = 0.4;
    boat.add(hitbox);
    boat.position.copy(home);
    if (!instant && !this.options.reducedMotion) {
      boat.position.x = this.layout.width / 2 + 6;
      boat.userData['arriving'] = true;
    }
    this.world.add(boat);
    return boat;
  }

  private sailAway(boat: Group, instant: boolean): void {
    if (instant || this.options.reducedMotion) this.world.remove(boat);
    else this.leaving.push({ boat, t: 0 });
  }

  /* ---------------- time of day ---------------- */

  private applyTimeOfDay(): void {
    const T = this.theme;
    const sun = sunAt(this.hour, T.maxDaylight);
    this.night = sun.night;
    const angle = ((this.hour - 6) / 24) * Math.PI * 2;
    this.sun.position.copy(
      new Vector3(Math.cos(angle) * 0.9, Math.max(0.08, sun.elevation * (this.themeId === 'dunes' ? 0.4 : 1)), 0.5)
        .normalize()
        .multiplyScalar(90),
    );
    const low = 1 - Math.min(1, Math.max(0, (sun.elevation - 0.05) / 0.4));
    this.sun.color.copy(color('#ffffff').lerp(color('#ff9a4d'), low));
    this.sun.intensity = 3 * sun.daylight * (1 - 0.55 * this.stormLevel);
    this.moon.intensity = 0.8 * sun.night;
    this.hemi.color.copy(color(T.sky.day[1]).lerp(color(T.sky.night[1]), sun.night));
    this.hemi.groundColor.copy(color(T.island).multiplyScalar(0.5));
    this.hemi.intensity = 0.75 + 0.8 * sun.daylight;

    const twilight = sun.twilight * (T.maxDaylight < 1 ? 0.4 : 1);
    const mix = (k: 0 | 1): Color =>
      color(T.sky.day[k]).lerp(color(T.sky.night[k]), sun.night).lerp(color(T.sky.sunset[k]), twilight);
    const tint = color(STORM_TINT[this.themeId]);
    const top = mix(0).lerp(tint, this.stormLevel * 0.6);
    const bottom = mix(1).lerp(tint, this.stormLevel * 0.7);
    const ctx = this.skyCanvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createLinearGradient(0, 0, 0, 256);
      gradient.addColorStop(0, `#${top.getHexString()}`);
      gradient.addColorStop(1, `#${bottom.getHexString()}`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 2, 256);
      this.skyTexture.needsUpdate = true;
    }
    if (this.scene.fog instanceof Fog) {
      const [near, far] = this.themeId === 'deep' ? [24, 170] : this.themeId === 'dunes' ? [150, 520] : [90, 280];
      this.scene.fog.color.copy(bottom);
      this.scene.fog.near = near * (1 - 0.65 * this.stormLevel);
      this.scene.fog.far = far * (1 - 0.45 * this.stormLevel);
    }
    this.waterMaterial.color.copy(color(T.water).lerp(color(T.waterNight), sun.night * 0.85));
    (this.stars.material as PointsMaterial).opacity =
      this.themeId === 'deep' ? 0 : Math.min(1, Math.max(0, (sun.night - 0.4) / 0.5)) * (1 - this.stormLevel);
    if (this.cloudMaterial) {
      this.cloudMaterial.color.copy(
        color('#ffffff')
          .lerp(color('#59638a'), sun.night)
          .lerp(color('#ffd2b8'), twilight * 0.6),
      );
      this.cloudMaterial.emissive.copy(this.cloudMaterial.color);
      this.cloudMaterial.emissiveIntensity = 0.25 + 0.2 * sun.daylight;
    }
    this.bloom.strength = lerp(T.bloom[0], T.bloom[1], sun.night);
    this.renderer.toneMappingExposure = lerp(1.0, 1.15, sun.night);
    this.updateLights();
  }

  private updateLights(): void {
    const mesh = this.windowMesh;
    if (!mesh) return;
    const T = this.theme;
    const neon = T.edges.length > 0;
    const off = color(neon ? '#232042' : '#3a4558').lerp(color(neon ? '#0e0c1e' : '#151a28'), this.night);
    const lit = color(T.window).multiplyScalar((0.5 + 1.25 * this.night) * (neon ? 0.75 : 1));
    this.windows.forEach((w, k) => {
      const light = this.districts.get(w.district)?.data.light ?? 0;
      mesh.setColorAt(k, w.key < light ? lit : off);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const lampOn = color(T.lamp).multiplyScalar(0.6 + 2.6 * this.night);
    const lampOff = color('#4a4f5e');
    for (const view of this.districts.values()) {
      view.lamps.forEach((bulb, k) => {
        (bulb.material as MeshBasicMaterial).color.copy(view.dark.has(k) ? lampOff : lampOn);
      });
      view.pool.intensity = this.night * (1.2 + 2.2 * view.data.light);
    }
  }

  /* ---------------- camera ---------------- */

  private flyTo(target: Vector3, distance: number, instant = false): void {
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    const minY = this.themeId === 'city' ? 0.45 : 0.2;
    if (direction.y < minY) {
      direction.y = minY + 0.1;
      direction.normalize();
    }
    const to = target.clone().add(direction.multiplyScalar(distance));
    if (instant || this.options.reducedMotion) {
      this.controls.target.copy(target);
      this.camera.position.copy(to);
      return;
    }
    this.flight = {
      t: 0,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      fromPosition: this.camera.position.clone(),
      toPosition: to,
    };
  }

  private bindPointer(): void {
    let down: { x: number; y: number } | null = null;
    const pointer = new Vector2();
    interface Hit {
      readonly obj: Object3D;
      readonly data: Record<string, unknown>;
    }
    const hitAt = (e: PointerEvent): Hit | null => {
      const r = this.canvas.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.raycaster.setFromCamera(pointer, this.camera);
      for (const hit of this.raycaster.intersectObject(this.world, true)) {
        let o: Object3D | null = hit.object;
        while (o && o !== this.world) {
          if (typeof o.userData['pick'] === 'string') {
            // A hitbox stands in for the thing it belongs to.
            const owner =
              o instanceof Mesh && o.material === PROXY && o.parent?.userData['pick'] === o.userData['pick']
                ? o.parent
                : o;
            return { obj: owner, data: o.userData };
          }
          if (typeof o.userData['district'] === 'string' && o.parent === this.world)
            return { obj: o, data: o.userData };
          o = o.parent;
        }
      }
      return null;
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const hit = hitAt(e);
      if (!hit) return;
      const kind = hit.data['pick'];
      const district = typeof hit.data['district'] === 'string' ? hit.data['district'] : '';
      if (typeof kind === 'string') {
        const index = Number(hit.data['index'] ?? 0);
        this.react(hit.obj, kind as PickKind, district, index);
        const v = hit.obj.getWorldPosition(new Vector3()).project(this.camera);
        this.options.onPick?.({
          kind: kind as PickKind,
          district,
          index,
          x: ((v.x + 1) / 2) * this.canvas.clientWidth,
          y: ((1 - v.y) / 2) * this.canvas.clientHeight,
        });
      } else if (district) this.options.onSelect(district);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.buttons) return;
      this.canvas.style.cursor = hitAt(e) === null ? 'grab' : 'pointer';
    });
  }

  /** Visible answer to a click: the thing moves, and a few sparks fly. */
  private react(obj: Object3D, kind: PickKind, district: string, index: number): void {
    if (kind === 'bird') for (const b of this.birds) b.userData['boost'] = 2.5;
    if (kind === 'van') obj.userData['pause'] = 2.2;
    const before = this.reactions.find((r) => r.obj === obj);
    if (before) {
      obj.position.y = before.y;
      obj.scale.setScalar(before.s);
      this.reactions = this.reactions.filter((r) => r !== before);
    }
    if (this.options.reducedMotion) return;
    this.reactions.push({
      obj,
      kind,
      t: 0,
      dur: kind === 'lamp' ? 1.4 : kind === 'bird' ? 0.1 : 0.9,
      y: obj.position.y,
      s: obj.scale.x,
      district,
      index,
    });
    this.sparkle(obj.getWorldPosition(new Vector3()).add(new Vector3(0, 0.6, 0)));
  }

  private animateReactions(dt: number): void {
    for (let k = this.reactions.length - 1; k >= 0; k--) {
      const r = this.reactions[k];
      if (!r) continue;
      r.t += dt;
      const p = Math.min(1, r.t / r.dur);
      const wave = Math.sin(p * Math.PI);
      const o = r.obj;
      switch (r.kind) {
        case 'boat':
          o.position.y += wave * 0.7;
          o.rotation.z = Math.sin(r.t * 14) * 0.18 * (1 - p);
          break;
        case 'walker':
          o.position.y += wave * 0.45;
          o.rotation.y = r.t * 14;
          break;
        case 'van':
          o.position.y += wave * 0.35;
          break;
        case 'lamp': {
          const bulb = this.districts.get(r.district)?.lamps[r.index];
          if (bulb) (bulb.material as MeshBasicMaterial).color.setScalar(Math.random() < 0.5 ? 0.25 : 3.2);
          break;
        }
        case 'bird':
          break;
        default:
          o.scale.setScalar(r.s * (1 + 0.35 * wave));
          o.position.y = r.y + wave * 0.35;
      }
      if (p >= 1) {
        if (r.kind === 'boat') o.rotation.z = 0;
        if (r.kind === 'building' || r.kind === 'plot' || r.kind === 'site') {
          o.scale.setScalar(r.s);
          o.position.y = r.y;
        }
        if (r.kind === 'lamp') this.updateLights();
        this.reactions.splice(k, 1);
      }
    }
  }

  private sparkle(at: Vector3): void {
    const palette = [this.theme.accent, '#ffffff', this.theme.lamp].map(color);
    const p = this.particles;
    for (let k = 0; k < 36; k++) {
      const i = p.next;
      p.next = (p.next + 1) % PARTICLES;
      const v = new Vector3().randomDirection().multiplyScalar(1.2 + Math.random() * 1.2);
      const c = pick(palette, Math.random);
      p.position.set([at.x, at.y, at.z], i * 3);
      p.velocity.set([v.x, v.y + 1.6, v.z], i * 3);
      p.colour.set([c.r * 2.5, c.g * 2.5, c.b * 2.5], i * 3);
      p.life[i] = 0.7 + Math.random() * 0.4;
    }
  }

  /* ---------------- effects ---------------- */

  private createParticles(): TownScene['particles'] {
    const geometry = new BufferGeometry();
    const position = new Float32Array(PARTICLES * 3);
    const colour = new Float32Array(PARTICLES * 3);
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('color', new BufferAttribute(colour, 3));
    const material = new PointsMaterial({
      size: 0.32,
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    material.toneMapped = false;
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    this.scene.add(points);
    return {
      geometry,
      position,
      colour,
      velocity: new Float32Array(PARTICLES * 3),
      life: new Float32Array(PARTICLES),
      next: 0,
    };
  }

  private createStars(): Points {
    const positions = new Float32Array(900);
    for (let k = 0; k < 300; k++) {
      const a = Math.random() * Math.PI * 2;
      const e = 0.15 + Math.random() * 1.3;
      positions.set([Math.cos(a) * Math.cos(e) * 220, Math.sin(e) * 220, Math.sin(a) * Math.cos(e) * 220], k * 3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const stars = new Points(
      geometry,
      new PointsMaterial({ color: '#ffffff', size: 1.2, sizeAttenuation: false, transparent: true, fog: false }),
    );
    this.scene.add(stars);
    return stars;
  }

  private burst(at: Vector3): void {
    const palette = ['#ffd93d', '#ff6b6b', '#4d96ff', '#6bcb77', '#c77dff', '#ffffff'].map(color);
    const main = pick(palette, Math.random);
    const p = this.particles;
    for (let k = 0; k < 130; k++) {
      const i = p.next;
      p.next = (p.next + 1) % PARTICLES;
      const v = new Vector3().randomDirection().multiplyScalar(3 + Math.random() * 2.5);
      const c = Math.random() < 0.7 ? main : pick(palette, Math.random);
      p.position.set([at.x, at.y, at.z], i * 3);
      p.velocity.set([v.x, v.y + 1.5, v.z], i * 3);
      p.colour.set([c.r * 3, c.g * 3, c.b * 3], i * 3);
      p.life[i] = 1.6 + Math.random() * 0.6;
    }
  }

  /* ---------------- frame loop ---------------- */

  private frame(): void {
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    this.elapsed += dt;
    const t = this.elapsed;

    if (this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + dt / 1.3);
      const k = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
      this.controls.target.lerpVectors(f.fromTarget, f.toTarget, k);
      this.camera.position.lerpVectors(f.fromPosition, f.toPosition, k);
      if (f.t >= 1) this.flight = null;
    }
    this.controls.update();
    if (!this.options.reducedMotion) this.animate(dt, t);

    const showNight = this.night > 0.35;
    this.world.traverse((o) => {
      if (o.userData['blink'] === true) o.visible = Math.sin(t * 3 + o.id) > -0.2;
      if (o.userData['night'] === true) o.visible = showNight;
    });

    const p = this.particles;
    for (let i = 0; i < PARTICLES; i++) {
      const life = p.life[i] ?? 0;
      if (life <= 0) continue;
      const left = life - dt;
      p.life[i] = left;
      p.velocity[i * 3 + 1] = (p.velocity[i * 3 + 1] ?? 0) - 3.2 * dt;
      for (let a = 0; a < 3; a++) {
        const v = (p.velocity[i * 3 + a] ?? 0) * 0.985;
        p.velocity[i * 3 + a] = v;
        p.position[i * 3 + a] = (p.position[i * 3 + a] ?? 0) + v * dt;
        if (left <= 0.6) p.colour[i * 3 + a] = (p.colour[i * 3 + a] ?? 0) * 0.92;
      }
      if (left <= 0) p.position[i * 3 + 1] = -999;
    }
    const positionAttribute = p.geometry.getAttribute('position');
    const colourAttribute = p.geometry.getAttribute('color');
    positionAttribute.needsUpdate = true;
    colourAttribute.needsUpdate = true;

    this.composer.render();
    this.labels.render(this.scene, this.camera);
  }

  private animate(dt: number, t: number): void {
    const W = this.layout.width;
    for (const ripple of this.ripples) {
      ripple.position.x += (ripple.userData['speed'] as number) * dt;
      if (ripple.position.x > W / 2 + 4.5) ripple.position.x = -W / 2 - 4.5;
      (ripple.material as MeshBasicMaterial).opacity = 0.15 + 0.25 * Math.abs(Math.sin(t + ripple.position.z));
    }
    const floats = ['boat', 'sub', 'airship'].includes(this.theme.carrier);
    for (const s of this.swayers) s.rotation.z = Math.sin(t * 0.9 + (s.userData['sway'] as number)) * 0.18;
    for (const view of this.districts.values()) {
      for (const boat of view.boats) {
        const u = boat.userData as { home: Vector3; ph: number; arriving: boolean };
        if (u.arriving) {
          boat.position.x -= 4 * dt;
          if (boat.position.x <= u.home.x) {
            boat.position.x = u.home.x;
            u.arriving = false;
          }
        }
        boat.position.y = u.home.y + (floats ? Math.sin(t * 1.6 + u.ph) * 0.05 : 0);
        boat.rotation.x = floats ? Math.sin(t * 1.3 + u.ph) * 0.05 : 0;
        for (const c of boat.children) if (c.userData['spin'] === true) c.rotation.x += dt * 9;
      }
      for (const p of view.walkers) {
        if (!p.visible) continue;
        const u = p.userData as { x: number; v: number; ph: number };
        u.x += u.v * dt;
        if (u.x < 0.4 || u.x > 9.6) {
          u.v = -u.v;
          u.x = Math.min(9.6, Math.max(0.4, u.x));
        }
        p.position.x = u.x;
        p.rotation.y = u.v > 0 ? 0 : Math.PI;
        p.position.y = 0.36 + Math.abs(Math.sin(t * 8 + u.ph)) * 0.04;
      }
      for (const l of view.lanterns.children) {
        const u = l.userData as { ph: number; y: number };
        l.position.y = u.y + Math.sin(t * 0.8 + u.ph) * 0.18;
        l.rotation.y += dt * 0.3;
      }
      view.lanterns.rotation.y += dt * 0.05;
      view.decor.traverse((o) => {
        if (o.userData['jet'] === true) o.scale.setScalar(0.85 + Math.abs(Math.sin(t * 4 + o.id)) * 0.3);
        if (o.userData['spin'] === true) o.rotation.y += dt * 1.6;
      });
      view.mist?.children.forEach((m, k) => {
        m.position.x = k * 1.1 + Math.sin(t * 0.3 + k) * 0.6;
      });
    }
    for (let k = this.leaving.length - 1; k >= 0; k--) {
      const item = this.leaving[k];
      if (!item) continue;
      item.t += dt;
      const b = item.boat;
      const home = b.userData['home'] as Vector3;
      b.position.x += (1 + item.t * 3) * dt;
      b.position.y = home.y + Math.sin(t * 2) * 0.05;
      if (b.position.x > W / 2 + 4.4) {
        b.position.y -= item.t * 2;
        b.scale.setScalar(Math.max(0.01, 1 - (b.position.x - W / 2 - 4.4) / 3));
      }
      if (item.t > 7) {
        this.world.remove(b);
        this.leaving.splice(k, 1);
      }
    }
    const { z0, z1 } = this.ring;
    for (const v of this.vans) {
      if (!v.mesh.visible) continue;
      const [x0, x1] = v.loop;
      const w = x1 - x0;
      const d = z1 - z0;
      const perimeter = 2 * (w + d);
      const pause = (v.mesh.userData['pause'] as number | undefined) ?? 0;
      if (pause > 0) v.mesh.userData['pause'] = pause - dt;
      else v.s = (v.s + v.direction * v.speed * dt * 4 + 1) % 1;
      let s = v.s * perimeter;
      let x: number;
      let z: number;
      let angle: number;
      if (s < w) [x, z, angle] = [x0 + s, z0, 0];
      else if ((s -= w) < d) [x, z, angle] = [x1, z0 + s, -Math.PI / 2];
      else if ((s -= d) < w) [x, z, angle] = [x1 - s, z1, Math.PI];
      else [x, z, angle] = [x0, z1 - (s - w), Math.PI / 2];
      const lane = 0.32 * v.direction;
      const horizontal = angle === 0 || angle === Math.PI;
      v.mesh.position.set(horizontal ? x : x + lane, this.vanY(), horizontal ? z + lane : z);
      v.mesh.rotation.y = v.direction < 0 ? angle + Math.PI : angle;
    }
    for (const b of this.birds) {
      const u = b.userData as { r: number; h: number; s: number; sp: number; boost?: number };
      const boost = Math.max(0, u.boost ?? 0);
      if (boost > 0) u.boost = boost - dt;
      const wave = Math.sin(Math.min(1, boost / 2.5) * Math.PI);
      u.s += u.sp * dt * (1 + boost * 2);
      const r = u.r * (1 + 0.35 * wave);
      b.position.set(Math.cos(u.s) * r, u.h + wave * 3 + Math.sin(u.s * 3) * 0.6, Math.sin(u.s) * r * 0.8);
      b.rotation.y = -u.s;
      const flap = Math.sin(t * 9 + u.r) * 0.6;
      const [left, right] = b.children;
      if (left) left.rotation.x = flap;
      if (right) right.rotation.x = -flap;
      b.visible = this.themeId === 'deep' || this.night < 0.7;
    }
    for (const c of this.clouds) {
      c.position.x += (c.userData['speed'] as number) * dt;
      if (c.position.x > 95) c.position.x = -95;
    }
    if (this.weather.visible) {
      const a = this.weather.geometry.getAttribute('position');
      const snow = this.theme.weather === 'snow';
      const bubbles = this.theme.weather === 'bubbles';
      const gust = 1 + this.stormLevel * 4;
      for (let k = 0; k < a.count; k++) {
        if (bubbles) {
          let y = a.getY(k) + dt * (0.8 + (k % 4) * 0.3) * gust;
          if (y > 30) y = 0;
          a.setY(k, y);
          a.setX(k, a.getX(k) + Math.sin(t * 2 + k) * 0.004 + dt * this.stormLevel * 3);
          if (a.getX(k) > 40) a.setX(k, -40);
        } else if (snow) {
          let y = a.getY(k) - dt * (1.2 + (k % 5) * 0.2);
          if (y < 0) y = 30;
          a.setY(k, y);
          a.setX(k, a.getX(k) + Math.sin(t + k) * 0.003);
        } else {
          let x = a.getX(k) + dt * (2 + (k % 4)) * gust;
          if (x > 40) x = -40;
          a.setX(k, x);
        }
      }
      a.needsUpdate = true;
    }
    let n = 0;
    const m = new Matrix4();
    const q = new Quaternion();
    for (const chimney of this.chimneys) {
      if ((this.districts.get(chimney.district)?.data.light ?? 0) < 0.25) continue;
      for (let k = 0; k < 4 && n < 200; k++) {
        const ph = (t * 0.25 + k / 4 + chimney.position.x * 0.13) % 1;
        const s = (0.5 + ph * 1.6 * (1 - ph * 0.6)) * (1 - ph);
        m.compose(
          new Vector3(chimney.position.x + ph * 0.8, chimney.position.y + ph * 2.4, chimney.position.z + ph * 0.3),
          q,
          new Vector3(s, s, s),
        );
        this.smoke.setMatrixAt(n++, m);
      }
    }
    this.smoke.count = n;
    this.smoke.instanceMatrix.needsUpdate = true;
    this.animateReactions(dt);
  }
}

/** Creates the town on `canvas`; labels are placed in `labelRoot`, which must overlay the canvas. */
export function createTown(
  canvas: HTMLCanvasElement,
  labelRoot: HTMLElement,
  world: World,
  theme: ThemeId,
  options: TownOptions,
): Town {
  return new TownScene(canvas, labelRoot, world, theme, options);
}
