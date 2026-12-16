// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import './styles.css';
import { fetchWorld } from './api';
import { detectLang, questTitle, translator } from './i18n';
import { renderWorld2D } from './view2d';
import { newlyCompleted, type World } from './world';
import type { Town } from './view3d';

const REFRESH_MS = 60_000;

function webglAvailable(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

function button(text: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn-default bokstaden-toggle';
  b.textContent = text;
  return b;
}

async function start(root: HTMLElement): Promise<void> {
  const apiBase = root.dataset['apiBase'] ?? '';
  const locale = document.documentElement.lang || 'en';
  const t = translator(detectLang(locale));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const heading = document.createElement('h1');
  heading.textContent = t('title');
  const intro = document.createElement('p');
  intro.textContent = t('intro');
  const live = document.createElement('p');
  live.className = 'bokstaden-live';
  live.setAttribute('role', 'status');
  live.textContent = t('loading');
  const textView = document.createElement('div');
  textView.className = 'bokstaden-text';
  const canvas = document.createElement('canvas');
  canvas.className = 'bokstaden-canvas';
  canvas.hidden = true;

  const controls = document.createElement('div');
  controls.className = 'bokstaden-controls';
  const has3d = webglAvailable();
  const toggle = button(t('view3d'));
  if (has3d) controls.append(toggle);

  root.replaceChildren(heading, intro, controls, live, canvas, textView);

  let world: World | null = null;
  let town: Town | null = null;
  let showing3d = false;

  const show3d = async (on: boolean): Promise<void> => {
    showing3d = on;
    canvas.hidden = !on;
    toggle.textContent = t(on ? 'view2d' : 'view3d');
    toggle.setAttribute('aria-pressed', String(on));
    if (on && !town && world) {
      const { createTown } = await import('./view3d');
      town = createTown(canvas, world, { reducedMotion, label: t('townCanvas') });
    }
  };
  toggle.addEventListener('click', () => void show3d(!showing3d));

  const refresh = async (): Promise<void> => {
    try {
      const next = await fetchWorld(apiBase);
      const completed = newlyCompleted(world, next);
      world = next;
      renderWorld2D(textView, next, t, locale);
      town?.update(next);
      live.textContent = completed
        .map(({ district, quest }) => t('questCompleted', { district: district.name, quest: questTitle(t, quest.id) }))
        .join(' ');
    } catch {
      live.textContent = t('loadError');
    }
  };

  await refresh();
  if (has3d && !reducedMotion) await show3d(true);
  window.setInterval(() => void refresh(), REFRESH_MS);
}

const root = document.getElementById('bokstaden-root');
if (root) void start(root);
