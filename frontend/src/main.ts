// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import './styles.css';
import { fetchWorld } from './api';
import {
  button,
  describeDistrict,
  el,
  formatHour,
  renderDistrictPanel,
  renderLegend,
  renderThemePicker,
  setupFullscreen,
  teamProgress,
} from './hud';
import { detectLang, questTitle, translator } from './i18n';
import { resolveTheme, type ThemeId } from './themes';
import { renderWorld2D } from './view2d';
import { newlyCompleted, type World } from './world';
import type { Town } from './town3d';

const REFRESH_MS = 60_000;
const THEME_KEY = 'bokstaden.theme';

function webglAvailable(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

/** The person's theme lives in this browser only; nothing about it is sent to the server. */
const personalTheme = {
  get(): string | null {
    try {
      return window.localStorage.getItem(THEME_KEY);
    } catch {
      return null;
    }
  },
  set(id: ThemeId): void {
    try {
      window.localStorage.setItem(THEME_KEY, id);
    } catch {
      // Storage can be disabled; the choice then lasts for this page only.
    }
  },
};

const localHour = (): number => {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
};

async function start(root: HTMLElement): Promise<void> {
  const apiBase = root.dataset['apiBase'] ?? '';
  const locale = document.documentElement.lang || 'en';
  const t = translator(detectLang(locale));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let theme = resolveTheme(personalTheme.get(), root.dataset['defaultTheme']);

  const heading = el('h1', {}, t('title'));
  const intro = el('p', { class: 'bokstaden-intro' }, t('intro'));
  const live = el('p', { class: 'bokstaden-live', role: 'status' }, t('loading'));

  // Stage: the 3D town with its controls on top.
  const stage = el('section', { class: 'bokstaden-stage', 'aria-label': t('townCanvas') });
  const canvas = el('canvas', { class: 'bokstaden-canvas', 'aria-hidden': 'true' });
  const labels = el('div', { class: 'bokstaden-labels' });
  const status = el('div', { class: 'bokstaden-hud bokstaden-status' });
  const toolbar = el('div', { class: 'bokstaden-hud bokstaden-toolbar', role: 'toolbar', 'aria-label': t('title') });
  const themes = el('div', { class: 'bokstaden-hud bokstaden-themes' });
  const panel = el('aside', { class: 'bokstaden-hud bokstaden-panel' });
  panel.hidden = true;
  const legend = el('section', { class: 'bokstaden-hud bokstaden-legend' });
  legend.hidden = true;
  const help = button(t('howToRead'), 'bokstaden-chip bokstaden-help', () => {
    legend.hidden = !legend.hidden;
  });
  const home = button(t('wholeTown'), 'bokstaden-chip', () => {
    select(null);
  });
  stage.append(
    canvas,
    labels,
    status,
    toolbar,
    themes,
    panel,
    legend,
    el('div', { class: 'bokstaden-hud bokstaden-corner' }, help, home),
  );

  // Time of day: follows the clock; the slider previews other hours.
  let followClock = true;
  let hour = localHour();
  const slider = el('input', { type: 'range', min: '0', max: '23.75', step: '0.25', 'aria-label': t('timeOfDay') });
  const clock = el('output', { class: 'bokstaden-clock' });
  const now = button(t('now'), 'bokstaden-chip', () => {
    followClock = true;
    setHour(localHour());
  });
  const fullscreen = el('button', { type: 'button', class: 'bokstaden-chip' });
  const viewToggle = el('button', { type: 'button', class: 'bokstaden-chip', 'aria-pressed': 'false' }, t('viewText'));
  toolbar.append(el('label', { class: 'bokstaden-time' }, slider, clock), now, fullscreen, viewToggle);

  const textView = el('div', { class: 'bokstaden-text' });
  root.replaceChildren(heading, intro, live, stage, textView);

  let world: World | null = null;
  let town: Town | null = null;
  let selected: string | null = null;

  const setHour = (h: number): void => {
    hour = h;
    slider.value = String(Math.round(h * 4) / 4);
    clock.textContent = formatHour(h);
    now.setAttribute('aria-pressed', String(followClock));
    town?.setHour(h);
  };
  slider.addEventListener('input', () => {
    followClock = false;
    setHour(Number(slider.value));
  });

  const renderPanel = (): void => {
    const d = world?.districts.find((x) => x.code === selected);
    panel.hidden = !d;
    if (d) {
      renderDistrictPanel(panel, d, t, () => {
        select(null);
      });
    }
  };
  const renderStatus = (): void => {
    if (!world) return;
    const p = teamProgress(world);
    const time = new Date(world.generatedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    status.replaceChildren(
      el('strong', {}, t('questsToday', { done: p.done, total: p.total })),
      el('span', {}, t('coinsToday', { n: p.coins })),
      el('span', { class: 'bokstaden-muted' }, t('generatedAt', { time })),
    );
  };
  const select = (code: string | null): void => {
    selected = code;
    town?.select(code);
    renderPanel();
  };
  const pickTheme = (id: ThemeId): void => {
    theme = id;
    personalTheme.set(id);
    town?.setTheme(id);
    renderThemePicker(themes, theme, t, pickTheme);
  };
  renderThemePicker(themes, theme, t, pickTheme);
  renderLegend(legend, t, () => {
    legend.hidden = true;
  });
  setupFullscreen(fullscreen, stage, t);
  stage.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.fullscreenElement) return;
    if (!legend.hidden) legend.hidden = true;
    else if (selected !== null) select(null);
  });

  const has3d = webglAvailable();
  const showText = (on: boolean): void => {
    const text = on || !has3d;
    stage.hidden = text;
    textView.hidden = !text;
    viewToggle.textContent = t(on ? 'viewTown' : 'viewText');
    viewToggle.setAttribute('aria-pressed', String(on));
  };
  const textToggle = button(t('viewTown'), 'btn btn-default bokstaden-back', () => {
    showText(false);
  });
  viewToggle.addEventListener('click', () => {
    showText(true);
    textToggle.focus();
  });

  const refresh = async (): Promise<void> => {
    try {
      const next = await fetchWorld(apiBase);
      const completed = newlyCompleted(world, next);
      world = next;
      renderWorld2D(textView, next, t, locale);
      if (has3d) textView.prepend(textToggle);
      renderStatus();
      renderPanel();
      if (has3d && !town) {
        const { createTown } = await import('./town3d');
        town = createTown(canvas, labels, next, theme, {
          reducedMotion,
          onSelect: select,
          describe: (d) => describeDistrict(t, d),
        });
        setHour(hour);
      } else {
        town?.update(next);
      }
      for (const { district } of completed) town?.celebrate(district.code);
      live.textContent = completed
        .map(({ district, quest }) => t('questCompleted', { district: district.name, quest: questTitle(t, quest.id) }))
        .join(' ');
    } catch {
      live.textContent = t('loadError');
    }
  };

  if (!has3d) root.insertBefore(el('p', { class: 'bokstaden-note' }, t('noWebgl')), textView);
  showText(!has3d);
  setHour(hour);
  await refresh();
  window.setInterval(() => void refresh(), REFRESH_MS);
  window.setInterval(() => {
    if (followClock) setHour(localHour());
  }, 60_000);
}

const root = document.getElementById('bokstaden-root');
if (root) void start(root);
