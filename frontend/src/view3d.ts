// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  WebGLRenderer,
  type Material,
} from 'three';
import type { District, World } from './world';

export interface Town {
  update(world: World): void;
  dispose(): void;
}

export interface TownOptions {
  readonly reducedMotion: boolean;
  readonly label: string;
}

const BUILDINGS_PER_DISTRICT = 9;
const DISTRICT_SPACING = 14;
const WINDOW_OFF = new Color(0x1b2233);
const WINDOW_ON = new Color(0xffd27a);
const SHIP_CLEAN = new Color(0xdfe7f2);
const SHIP_RUST = new Color(0xb5562b);

/** Deterministic pseudo-random numbers per district, so the skyline is stable between refreshes. */
function seeded(seedText: string): () => number {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function questDone(d: District, id: string): boolean {
  return d.quests.some((q) => q.id === id && q.status === 'done');
}

class DistrictModel {
  readonly group = new Group();
  private readonly windows: MeshStandardMaterial[] = [];
  private readonly ships: MeshStandardMaterial[] = [];
  private readonly lamps: MeshStandardMaterial[] = [];

  constructor(code: string, index: number, total: number) {
    const random = seeded(code);
    const angle = (index / Math.max(total, 1)) * Math.PI * 2;
    const radius = total > 1 ? DISTRICT_SPACING * Math.max(1, total / 4) : 0;
    this.group.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);

    const ground = new Mesh(new PlaneGeometry(12, 12), new MeshStandardMaterial({ color: 0x20283a }));
    ground.rotation.x = -Math.PI / 2;
    this.group.add(ground);

    for (let i = 0; i < BUILDINGS_PER_DISTRICT; i++) {
      const height = 1.5 + random() * 5;
      const material = new MeshStandardMaterial({ color: 0x2c3550, emissive: WINDOW_OFF.clone() });
      const building = new Mesh(new BoxGeometry(2, height, 2), material);
      building.position.set(((i % 3) - 1) * 3.2, height / 2, (Math.floor(i / 3) - 1) * 3.2);
      this.windows.push(material);
      this.group.add(building);
    }

    for (let i = 0; i < 3; i++) {
      const material = new MeshStandardMaterial({ color: SHIP_CLEAN.clone() });
      const ship = new Mesh(new BoxGeometry(1.6, 0.5, 0.7), material);
      ship.position.set(-4 + i * 2.5, 0.25, 6.6);
      this.ships.push(material);
      this.group.add(ship);
    }

    for (let i = 0; i < 4; i++) {
      const material = new MeshStandardMaterial({ color: 0x333333, emissive: new Color(0x000000) });
      const lamp = new Mesh(new SphereGeometry(0.25, 12, 8), material);
      lamp.position.set(-5.5 + i * 3.6, 2.2, -5.5);
      this.lamps.push(material);
      this.group.add(lamp);
    }
  }

  apply(d: District): void {
    const lit = Math.round(d.light * this.windows.length);
    this.windows.forEach((m, i) => m.emissive.copy(i < lit ? WINDOW_ON : WINDOW_OFF));

    for (const m of this.ships) m.color.copy(SHIP_CLEAN).lerp(SHIP_RUST, d.rust);

    const lampsOn = questDone(d, 'overdues.down') ? this.lamps.length : Math.ceil(this.lamps.length / 2);
    this.lamps.forEach((m, i) => m.emissive.setHex(i < lampsOn ? 0xfff2c0 : 0x000000));
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof Mesh) {
        (obj.geometry as BoxGeometry).dispose();
        (obj.material as Material).dispose();
      }
    });
  }
}

/** Creates the 3D town inside `canvas`. The text view stays the source of truth for assistive technology. */
export function createTown(canvas: HTMLCanvasElement, world: World, options: TownOptions): Town {
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', options.label);

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new Scene();
  scene.background = new Color(0x0b1020);
  scene.add(new AmbientLight(0x8090b0, 0.6));
  const moon = new DirectionalLight(0xc8d4ff, 0.8);
  moon.position.set(20, 40, 10);
  scene.add(moon);

  const camera = new PerspectiveCamera(45, 1, 0.1, 500);
  const districts = new Map<string, DistrictModel>();
  let distance = 30;

  const build = (w: World): void => {
    const codes = new Set(w.districts.map((d) => d.code));
    for (const [code, model] of districts) {
      if (!codes.has(code)) {
        scene.remove(model.group);
        model.dispose();
        districts.delete(code);
      }
    }
    w.districts.forEach((d, i) => {
      let model = districts.get(d.code);
      if (!model) {
        model = new DistrictModel(d.code, i, w.districts.length);
        districts.set(d.code, model);
        scene.add(model.group);
      }
      model.apply(d);
    });
    distance = 30 + w.districts.length * 6;
  };

  const resize = (): void => {
    const width = canvas.clientWidth || 800;
    const height = canvas.clientHeight || 450;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  let angle = Math.PI / 4;
  let frame = 0;
  const render = (): void => {
    camera.position.set(Math.cos(angle) * distance, distance * 0.6, Math.sin(angle) * distance);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };
  const loop = (): void => {
    angle += 0.0015;
    render();
    frame = requestAnimationFrame(loop);
  };

  const observer = new ResizeObserver(() => {
    resize();
    if (options.reducedMotion) render();
  });
  observer.observe(canvas);

  build(world);
  resize();
  if (options.reducedMotion) render();
  else loop();

  return {
    update(w: World): void {
      build(w);
      if (options.reducedMotion) render();
    },
    dispose(): void {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const model of districts.values()) model.dispose();
      renderer.dispose();
    },
  };
}
