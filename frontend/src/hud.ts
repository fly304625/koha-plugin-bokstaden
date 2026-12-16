// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Controls and panels drawn over the 3D town. Plain DOM; every value is set
 * with textContent, never parsed as HTML.
 */

import { decorName, questTitle, type MessageKey, type Translate } from './i18n';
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

/** What the viewer can do for the teams. The page performs the changes and re-renders. */
export interface TeamActions {
  build(slot: number, item: string): void;
  remove(slot: number): void;
  thank(code: string): void;
  /** True if this browser already thanked the branch today. */
  thanked(code: string): boolean;
}

/**
 * Coins, decorations and thanks of a district, with the controls the viewer
 * may use: building and removing only in their own district, thanking only
 * other teams. Used both in the 3D panel and in the text view.
 */
export function renderTeam(
  world: World,
  d: District,
  t: Translate,
  actions: TeamActions,
  heading: 'h3' | 'h4' = 'h3',
): HTMLElement {
  const own = world.you.branch === d.code;
  const section = el(
    'section',
    { class: 'bokstaden-team' },
    el(heading, {}, t('team')),
    el('p', { class: 'bokstaden-team__coins' }, t('teamCoins', { n: d.coins })),
    el('p', {}, t('thanksWeek', { n: d.thanks })),
  );

  const list = el('ul', { class: 'bokstaden-decor', 'aria-label': t('decorations') });
  for (const item of d.decor) {
    const li = el('li', {}, `${t('plot', { n: item.slot + 1 })}: ${decorName(t, item.item)}`);
    if (own) {
      const remove = button(t('remove'), 'bokstaden-chip bokstaden-chip--small', () => {
        if (remove.dataset['confirm'] === 'yes') {
          actions.remove(item.slot);
          return;
        }
        remove.dataset['confirm'] = 'yes';
        remove.textContent = t('confirmRemove');
      });
      li.append(' ', remove);
    }
    list.append(li);
  }
  section.append(d.decor.length > 0 ? list : el('p', { class: 'bokstaden-muted' }, t('noDecor')));

  if (own) {
    section.append(buildForm(world, d, t, actions));
  } else {
    const thanked = actions.thanked(d.code);
    const thank = button(thanked ? t('thanked') : t('sayThanks'), 'bokstaden-chip bokstaden-thank', () => {
      actions.thank(d.code);
    });
    thank.disabled = thanked;
    section.append(thank);
    if (world.you.branch === null) section.append(el('p', { class: 'bokstaden-muted' }, t('buildOwnOnly')));
  }
  return section;
}

function buildForm(world: World, d: District, t: Translate, actions: TeamActions): HTMLElement {
  const taken = new Set(d.decor.map((x) => x.slot));
  const free: number[] = [];
  for (let slot = 0; slot < world.slots; slot++) if (!taken.has(slot)) free.push(slot);
  if (free.length === 0) return el('p', { class: 'bokstaden-muted' }, t('allPlotsTaken'));

  const item = el('select', { name: 'item' });
  for (const c of world.catalog) {
    const option = el('option', { value: c.id }, t('costCoins', { item: decorName(t, c.id), n: c.cost }));
    option.disabled = c.cost > d.coins;
    item.append(option);
  }
  const affordable = world.catalog.find((c) => c.cost <= d.coins);
  if (affordable) item.value = affordable.id;

  const plot = el('select', { name: 'plot' });
  for (const slot of free) plot.append(el('option', { value: String(slot) }, t('plot', { n: slot + 1 })));

  const submit = el('button', { type: 'submit', class: 'bokstaden-chip bokstaden-build' }, t('build'));
  submit.disabled = !affordable;
  const form = el(
    'form',
    { class: 'bokstaden-build-form' },
    el('label', {}, t('decorItem'), item),
    el('label', {}, t('plotLabel'), plot),
    submit,
  );
  if (!affordable) form.append(el('p', { class: 'bokstaden-muted' }, t('error.coins')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    actions.build(Number(plot.value), item.value);
  });
  return form;
}

/** Fills the district panel. Replaces the container's content. */
export function renderDistrictPanel(
  container: HTMLElement,
  d: District,
  t: Translate,
  onClose: () => void,
  team?: HTMLElement,
): void {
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
    ...(team ? [team] : []),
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
  const keys: MessageKey[] = [
    'legend.windows',
    'legend.boats',
    'legend.lamps',
    'legend.mist',
    'legend.life',
    'legend.decor',
    'legend.lanterns',
  ];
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
