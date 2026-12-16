// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { questTitle, type MessageKey, type Translate } from './i18n';
import type { Count, District, World } from './world';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className !== undefined) node.className = className;
  return node;
}

export function formatCount(t: Translate, c: Count): string {
  return c.value === null ? t('fewerThan', { k: c.below ?? 0 }) : String(c.value);
}

function row(dl: HTMLDListElement, t: Translate, label: MessageKey, c: Count): void {
  dl.append(el('dt', t(label)), el('dd', formatCount(t, c)));
}

function renderDistrict(t: Translate, d: District, headingLevel: 'h3'): HTMLElement {
  const section = el('section', undefined, 'bokstaden-district');
  section.setAttribute('aria-labelledby', `bokstaden-d-${d.code}`);

  const heading = el(headingLevel, d.name);
  heading.id = `bokstaden-d-${d.code}`;
  section.append(heading);

  const dl = el('dl', undefined, 'bokstaden-metrics');
  row(dl, t, 'checkouts', d.activity.issue);
  row(dl, t, 'returns', d.activity.return);
  row(dl, t, 'renewals', d.activity.renew);
  row(dl, t, 'localUse', d.activity.localuse);
  row(dl, t, 'holdsWaiting', d.holdsWaiting);
  row(dl, t, 'holdsOld', d.holdsOld);
  row(dl, t, 'overdues', d.overdues);
  section.append(dl);

  section.append(el('h4', t('quests')));
  const list = el('ul', undefined, 'bokstaden-quests');
  for (const q of d.quests) {
    const item = el('li', undefined, `bokstaden-quest bokstaden-quest--${q.status}`);
    item.append(
      el('span', questTitle(t, q.id), 'bokstaden-quest__title'),
      el('span', ` — ${t(q.status === 'done' ? 'questDone' : 'questOpen')}`),
      el('span', ` (${t('coins', { n: q.coins })})`),
    );
    const progress = el('progress');
    progress.max = 1;
    progress.value = q.progress;
    progress.setAttribute('aria-label', questTitle(t, q.id));
    item.append(progress);
    list.append(item);
  }
  section.append(list);

  return section;
}

/** Renders the full, accessible text view. Replaces the container's content. */
export function renderWorld2D(
  container: HTMLElement,
  world: World,
  t: Translate,
  locale: string,
  team?: (d: District) => HTMLElement,
): void {
  const time = new Date(world.generatedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const fragment = document.createDocumentFragment();
  fragment.append(el('p', t('generatedAt', { time }), 'bokstaden-updated'));
  for (const d of world.districts) {
    const section = renderDistrict(t, d, 'h3');
    if (team) section.append(team(d));
    fragment.append(section);
  }
  container.replaceChildren(fragment);
}
