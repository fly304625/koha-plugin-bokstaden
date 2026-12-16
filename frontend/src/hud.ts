// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Controls and panels drawn over the 3D town. Plain DOM; every value is set
 * with textContent, never parsed as HTML.
 */

import { questTitle, type MessageKey, type Translate } from './i18n';
import { THEME_IDS, THEMES, type ThemeId } from './themes';
import { formatCount } from './view2d';
import type { Count, District, World } from './world';

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Readonly<Record<string, string>> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

export function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', { type: 'button', class: className }, text);
  b.addEventListener('click', onClick);
  return b;
}

export interface TeamProgress {
  readonly done: number;
  readonly total: number;
  readonly coins: number;
}

/** Quests done today across the town, and the coins they earned. */
export function teamProgress(world: World): TeamProgress {
  let done = 0;
  let total = 0;
  let coins = 0;
  for (const d of world.districts) {
    for (const q of d.quests) {
      total++;
      if (q.status === 'done') {
        done++;
        coins += q.coins;
      }
    }
  }
  return { done, total, coins };
}

/** "09:05" for 9.0833… */
export function formatHour(hour: number): string {
  const minutes = Math.round((((hour % 24) + 24) % 24) * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Accessible name of a district's label in the 3D town. */
export function describeDistrict(t: Translate, d: District): string {
  return `${d.name}: ${t('checkouts')} ${formatCount(t, d.activity.issue)}, ${t('holdsWaiting')} ${formatCount(t, d.holdsWaiting)}, ${t('overdues')} ${formatCount(t, d.overdues)}`;
}

function tile(t: Translate, label: MessageKey, count: Count): HTMLElement {
  const value = el('b', count.value === null ? { class: 'bokstaden-tile__few' } : {}, formatCount(t, count));
  return el('div', { class: 'bokstaden-tile' }, value, el('span', {}, t(label)));
}

/** Fills the district panel. Replaces the container's content. */
export function renderDistrictPanel(container: HTMLElement, d: District, t: Translate, onClose: () => void): void {
  const heading = el('h2', { id: 'bokstaden-panel-title' }, d.name);
  const tiles = el(
    'div',
    { class: 'bokstaden-tiles' },
    tile(t, 'checkouts', d.activity.issue),
    tile(t, 'returns', d.activity.return),
    tile(t, 'holdsWaiting', d.holdsWaiting),
    tile(t, 'holdsOld', d.holdsOld),
    tile(t, 'overdues', d.overdues),
    tile(t, 'renewals', d.activity.renew),
  );
  const quests = d.quests.map((q) => {
    const percent = String(Math.round(q.progress * 100));
    const bar = el('div', {
      class: 'bokstaden-bar',
      role: 'progressbar',
      'aria-label': questTitle(t, q.id),
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': percent,
    });
    const fill = el('i');
    fill.style.width = `${percent}%`;
    bar.append(fill);
    return el(
      'div',
      { class: `bokstaden-q bokstaden-q--${q.status}` },
      el(
        'div',
        { class: 'bokstaden-q__row' },
        el('strong', {}, questTitle(t, q.id)),
        el(
          'span',
          { class: 'bokstaden-badge' },
          `${t(q.status === 'done' ? 'questDone' : 'questOpen')} · ${t('coins', { n: q.coins })}`,
        ),
      ),
      bar,
    );
  });
  container.setAttribute('aria-labelledby', 'bokstaden-panel-title');
  container.replaceChildren(
    button('×', 'bokstaden-close', onClose),
    el('div', { class: 'bokstaden-kicker' }, t('district')),
    heading,
    tiles,
    el('h3', {}, t('quests')),
    ...quests,
  );
  container.querySelector('.bokstaden-close')?.setAttribute('aria-label', t('close'));
}

/** Theme buttons; the pressed one is the current theme. */
export function renderThemePicker(
  container: HTMLElement,
  current: ThemeId,
  t: Translate,
  onPick: (id: ThemeId) => void,
): void {
  container.setAttribute('role', 'group');
  container.setAttribute('aria-label', t('theme'));
  container.replaceChildren(
    ...THEME_IDS.map((id) => {
      const swatch = el('span', { class: 'bokstaden-swatch', 'aria-hidden': 'true' });
      swatch.style.background = THEMES[id].swatch;
      const b = el(
        'button',
        { type: 'button', class: 'bokstaden-chip', 'aria-pressed': String(id === current) },
        swatch,
        t(`theme.${id}`),
      );
      b.addEventListener('click', () => {
        onPick(id);
      });
      return b;
    }),
  );
}

/** What the town's symbols mean. */
export function renderLegend(container: HTMLElement, t: Translate, onClose: () => void): void {
  const keys: MessageKey[] = ['legend.windows', 'legend.boats', 'legend.lamps', 'legend.mist', 'legend.life'];
  const close = button('×', 'bokstaden-close', onClose);
  close.setAttribute('aria-label', t('close'));
  container.replaceChildren(close, el('h2', {}, t('howToRead')), el('ul', {}, ...keys.map((k) => el('li', {}, t(k)))));
}

/** Wires a full-screen toggle; hides the button where the browser does not allow it. */
export function setupFullscreen(
  toggle: HTMLButtonElement,
  target: HTMLElement,
  t: Translate,
  doc: Document = document,
): () => void {
  const label = (): void => {
    const on = doc.fullscreenElement === target;
    toggle.textContent = t(on ? 'exitFullscreen' : 'fullscreen');
    toggle.setAttribute('aria-pressed', String(on));
  };
  toggle.hidden = !doc.fullscreenEnabled;
  toggle.addEventListener('click', () => {
    if (doc.fullscreenElement) void doc.exitFullscreen();
    else target.requestFullscreen().catch(() => undefined);
  });
  doc.addEventListener('fullscreenchange', label);
  label();
  return () => {
    doc.removeEventListener('fullscreenchange', label);
  };
}
