// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * The lobby screen page: the 3D town and nothing else. It reloads the
 * picture at the interval the server names, follows the local time of day,
 * and keeps showing the last picture when the network drops for a while.
 * Only three texts can appear, none with a number: loading, "not set up"
 * and "no 3D".
 */

import { el } from './dom';
import { apiBaseFrom, loadDisplay, NotSetUp, tokenFrom, type DisplayState } from './display';
import { textDirection, WORDS, type Lang } from './i18n';
import type { Town, TownOptions } from './town3d';
import type { World } from './world';

/** "This screen has no valid link" in the documented languages; the others fall back to English. */
const NOT_SET_UP: Readonly<Partial<Record<Lang, string>>> = {
  en: 'This screen is not set up. Library staff can make a new link in the Bokstaden settings.',
  sv: 'Skärmen är inte inställd. Bibliotekets personal kan skapa en ny länk i Bokstadens inställningar.',
  uk: 'Цей екран не налаштовано. Працівники бібліотеки можуть створити нове посилання в налаштуваннях Bokstaden.',
};

export type TownFactory = (
  canvas: HTMLCanvasElement,
  labels: HTMLElement,
  world: World,
  theme: DisplayState['screen']['theme'],
  options: TownOptions,
) => Town;

export interface DisplayOptions {
  readonly root: HTMLElement;
  readonly location: Pick<Location, 'hash' | 'pathname'>;
  readonly lang: Lang;
  /** Defaults to the plugin's REST API. */
  readonly load?: (apiBase: string, token: string) => Promise<DisplayState>;
  /** Defaults to the 3D town, loaded lazily. */
  readonly createTown?: () => Promise<TownFactory>;
  readonly webgl?: boolean;
  readonly reducedMotion?: boolean;
}

function webglAvailable(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

const localHour = (): number => {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
};

const RETRY_MS = 60_000;

export async function startDisplay(options: DisplayOptions): Promise<void> {
  const { root, lang } = options;
  const words = WORDS[lang];
  root.lang = lang;
  root.dir = textDirection(lang);

  const message = el('p', { class: 'bokstaden-message', role: 'status' }, words.loading);
  const stage = el('section', { class: 'bokstaden-stage', 'aria-label': words.appTitle });
  const canvas = el('canvas', { class: 'bokstaden-canvas', 'aria-hidden': 'true' });
  const labels = el('div', { class: 'bokstaden-labels' });
  stage.append(canvas, labels, message);
  root.replaceChildren(stage);

  const say = (text: string | null): void => {
    message.hidden = text === null;
    message.textContent = text ?? '';
  };

  const token = tokenFrom(options.location.hash);
  if (token === null) {
    say(NOT_SET_UP[lang] ?? NOT_SET_UP.en ?? '');
    return;
  }
  if (!(options.webgl ?? webglAvailable())) {
    say(words.noWebgl);
    return;
  }

  const apiBase = apiBaseFrom(options.location.pathname);
  const load = options.load ?? loadDisplay;
  const reducedMotion = options.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let town: Town | null = null;
  let shown: DisplayState | null = null;

  const show = async (state: DisplayState): Promise<void> => {
    labels.classList.toggle('bokstaden-labels--hidden', !state.screen.names);
    const before = shown;
    shown = state;
    if (!town || before?.screen.rotate !== state.screen.rotate) {
      town?.dispose();
      const create = options.createTown ? await options.createTown() : (await import('./town3d')).createTown;
      town = create(canvas, labels, state.world, state.screen.theme, {
        reducedMotion,
        autoRotate: state.screen.rotate,
        onSelect: () => undefined,
        describe: (d) => d.name,
      });
      town.focus(state.screen.branch);
    } else {
      town.setTheme(state.screen.theme);
      town.update(state.world);
      if (before.screen.branch !== state.screen.branch) town.focus(state.screen.branch);
    }
    town.setHour(localHour());
    town.setStorm(state.storm);
  };

  const tick = async (): Promise<void> => {
    let next = RETRY_MS;
    try {
      const state = await load(apiBase, token);
      await show(state);
      say(null);
      next = state.refreshMs;
    } catch (error) {
      if (error instanceof NotSetUp) {
        town?.dispose();
        town = null;
        shown = null;
        labels.replaceChildren();
        say(NOT_SET_UP[lang] ?? NOT_SET_UP.en ?? '');
      } else if (!shown) {
        say(words.loadError);
      }
      // Otherwise keep the last picture and try again.
    }
    window.setTimeout(() => void tick(), next);
  };

  window.setInterval(() => town?.setHour(localHour()), 60_000);
  await tick();
}
