// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * The game page: the 3D town with its HUD, a card for every clickable thing,
 * and a text view of the same state. It knows nothing about where the state
 * comes from: the plugin passes its REST client, the public demo a
 * simulation. Plain DOM; every text goes in with textContent.
 */

import { Refused, type Action, type GameClient } from './client';
import { button, el } from './dom';
import { localize, textDirection, WORDS, type Lang, type Words } from './i18n';
import { kohaPath } from './koha';
import {
  branchOf,
  HALL_HELPERS,
  largest,
  LAMP_STREET_COST,
  PAGES,
  quarters,
  RESOURCES,
  toWorld,
  type Bag,
  type Branch,
  type BuildingId,
  type GameState,
  type KohaPage,
  type Plot,
  type Res,
} from './model';
import { THEME_IDS, THEMES, type ThemeId } from './themes';
import type { PickHit, Town } from './town3d';
import { darkLampPositions, darkLamps, HOLDS_PER_CARRIER } from './townModel';
import type { Count } from './world';

const RES_ICON: Readonly<Record<Res, string>> = { light: '✦', bricks: '▰', cargo: '⬢', sparks: '✧' };

/** Small key-value memory of this browser (or of the page, in the demo). Never sent anywhere. */
export interface Memory {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

/** Extra controls of the public demo, where time is simulated. */
export interface DemoControls {
  readonly weekDays: number;
  hoursLeft(): number;
  readonly hoursTotal: number;
  /** Simulated work on a Koha page; false when no hours are left. */
  work(page: KohaPage): boolean;
  /** Ends the day; the page then reloads the state. */
  endDay(): void;
}

export interface AppOptions {
  readonly root: HTMLElement;
  readonly client: GameClient;
  readonly lang: Lang;
  readonly theme: ThemeId;
  readonly memory: Memory;
  /** Remembers the person's world (in this browser only). */
  saveTheme(id: ThemeId): void;
  /** The demo shows a stand-in for Koha; the plugin opens the real page. */
  readonly demo?: DemoControls;
  /** How often the plugin reloads the town (ms). */
  readonly refreshMs?: number;
  /** Shown above the stage, e.g. the demo banner. */
  readonly before?: HTMLElement;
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

const localDay = (): string => {
  const d = new Date();
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1)}-${String(d.getDate())}`;
};

export async function startApp(options: AppOptions): Promise<void> {
  const { root, client, memory, demo } = options;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let worldId = options.theme;
  let w: Words = WORDS[options.lang];
  // The game may speak another language than the page around it (Koha falls back to English for
  // languages the game lacks), so it carries its own language and writing direction.
  root.lang = options.lang;
  root.dir = textDirection(options.lang);

  /* ---------------- layout ---------------- */

  const live = el('p', { class: 'bokstaden-live', role: 'status' }, w.loading);
  const stage = el('section', { class: 'bokstaden-stage game-stage', 'aria-label': w.appTitle });
  const canvas = el('canvas', { class: 'bokstaden-canvas', 'aria-hidden': 'true' });
  const labels = el('div', { class: 'bokstaden-labels' });
  const topbar = el('div', { class: 'game-hud game-top' });
  const left = el('aside', { class: 'game-hud game-left' });
  const card = el('aside', { class: 'game-hud game-card', 'aria-live': 'polite' });
  card.hidden = true;
  const bubble = el('div', { class: 'game-bubble', role: 'status' });
  bubble.hidden = true;
  const toasts = el('div', { class: 'game-toasts', role: 'status', 'aria-live': 'polite' });
  const worlds = el('nav', { class: 'game-hud game-worlds', 'aria-label': w.worldsLabel });
  const tools = el('div', { class: 'game-hud game-tools' });
  const modal = el('div', { class: 'game-modal', role: 'dialog', 'aria-modal': 'true' });
  modal.hidden = true;
  stage.append(canvas, labels, topbar, left, card, bubble, toasts, worlds, tools, modal);
  const textView = el('div', { class: 'bokstaden-text' });
  textView.hidden = true;
  root.replaceChildren(...(options.before ? [options.before] : []), live, stage, textView);

  /* ---------------- state ---------------- */

  let state: GameState | null = null;
  let town: Town | null = null;
  let hour = demo ? 9 : localHour();
  let hintIndex = 0;

  const me = (): Branch | undefined => (state ? branchOf(state, state.you) : undefined);
  const branch = (code: string): Branch | undefined => state?.branches.find((b) => b.code === code);
  const nameOf = (code: string | null): string => (code === null ? '' : (branch(code)?.name ?? code));
  const shown = (c: Count): string => (c.value === null ? w.fewer : String(c.value));
  const bName = (id: BuildingId): string => (worldId === 'dunes' ? w.buildingsDunes[id] : undefined) ?? w.buildings[id];
  const resName = (r: Res): string => w.res[worldId][r];
  const costText = (cost: Bag): string =>
    RESOURCES.filter((r) => cost[r] > 0)
      .map((r) => `${String(cost[r])} ${resName(r)}`)
      .join(', ');
  const costOf = (id: BuildingId): Bag | undefined => state?.catalog.find((c) => c.id === id)?.cost;
  const isShared = (id: BuildingId): boolean => state?.catalog.find((c) => c.id === id)?.kind === 'shared';

  /* ---------------- small pieces ---------------- */

  function toast(text: string): void {
    const t = el('p', { class: 'game-toast' }, text);
    toasts.append(t);
    window.setTimeout(() => {
      t.remove();
    }, 5200);
  }

  let sayTimer = 0;
  function say(text: string, x: number, y: number): void {
    bubble.textContent = text;
    bubble.style.left = `${String(Math.round(x))}px`;
    bubble.style.top = `${String(Math.round(y))}px`;
    bubble.hidden = false;
    bubble.classList.remove('pop');
    bubble.getBoundingClientRect(); // restart the pop animation
    bubble.classList.add('pop');
    window.clearTimeout(sayTimer);
    sayTimer = window.setTimeout(() => {
      bubble.hidden = true;
    }, 4200);
  }

  function setHour(h: number): void {
    hour = h;
    town?.setHour(h);
  }

  function stormLevel(): number {
    if (!state?.storm.kind) return 0;
    const days = demo?.weekDays ?? 7;
    return (1 - state.storm.progress) * (0.35 + (0.6 * state.day) / days);
  }

  /** Runs a change, then reloads; a refusal is explained. */
  async function act(action: Action, done?: string): Promise<boolean> {
    try {
      await client.act(action);
      if (done) toast(done);
      await refresh();
      return true;
    } catch (error) {
      toast(error instanceof Refused ? w.refused[error.reason] : w.refused.change);
      return false;
    }
  }

  /** The way into Koha: a link to the real page, or the demo's stand-in. */
  function kohaLink(page: KohaPage, code: string, style: 'primary' | 'small' | 'named' = 'primary'): HTMLElement {
    const cls = `game-btn${style === 'primary' ? ' game-primary' : ' game-small-btn'}`;
    const text = style === 'named' ? `${w.openKoha}: ${w.pages[page]}` : w.openKoha;
    if (demo) {
      return button(text, cls, () => {
        openKoha(page, code);
      });
    }
    return el(
      'a',
      { class: cls, href: kohaPath(page, code), target: '_blank', rel: 'noopener', title: w.kohaNewTab },
      text,
    );
  }

  /* ---------------- top bar ---------------- */

  function renderTop(): void {
    if (!state) return;
    const mine = me();
    const clock = demo
      ? `${String(Math.floor(hour)).padStart(2, '0')}:00`
      : new Date().toLocaleTimeString(options.lang, { hour: '2-digit', minute: '2-digit' });
    const parts: HTMLElement[] = [
      el(
        'div',
        { class: 'game-when' },
        el('strong', {}, `${w.days[state.day] ?? ''} ${clock}`),
        el('span', {}, `${w.week(state.season.week, state.season.weeks)} · ${w.cityLevel(state.season.cityLevel)}`),
      ),
    ];
    if (mine) {
      parts.push(el('div', { class: 'game-who' }, el('span', {}, w.youWork), el('strong', {}, mine.name)));
      const res = el('ul', { class: 'game-res', 'aria-label': w.resources });
      for (const r of RESOURCES) {
        const capNote = mine.cap === null || r === 'sparks' ? '' : ` (${w.cap(mine.cap)})`;
        res.append(
          el(
            'li',
            { title: `${resName(r)}${capNote}`, class: `res-${r}` },
            el('span', { class: 'game-icon', 'aria-hidden': 'true' }, RES_ICON[r]),
            el('span', { class: 'game-res-name' }, resName(r)),
            el('strong', {}, String(mine.stock[r])),
          ),
        );
      }
      parts.push(res);
    } else {
      parts.push(el('div', { class: 'game-who' }, el('span', {}, w.noBranch)));
    }
    if (demo) {
      const left = demo.hoursLeft();
      const dots = el('span', {
        class: 'game-hours',
        'aria-label': `${w.hours}: ${String(left)}/${String(demo.hoursTotal)}`,
      });
      for (let k = 0; k < demo.hoursTotal; k++) dots.append(el('i', { class: k < left ? 'on' : '' }));
      parts.push(
        el('div', { class: 'game-hourbox' }, el('span', {}, w.hours), dots),
        button(w.endDay, 'game-btn game-primary', () => void endDay()),
      );
    }
    parts.push(button(w.help, 'game-btn', showIntro));
    topbar.replaceChildren(...parts);
    tools.replaceChildren(
      button(w.textView, 'game-world', () => {
        showText(true);
      }),
      fullscreenButton(),
    );
  }

  function fullscreenButton(): HTMLButtonElement {
    const inFull = document.fullscreenElement === stage;
    const b = button(inFull ? w.exitFullscreen : w.fullscreen, 'game-world', () => {
      const change = document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen();
      change.catch(() => undefined);
    });
    b.hidden = !document.fullscreenEnabled;
    b.setAttribute('aria-pressed', String(inFull));
    return b;
  }
  document.addEventListener('fullscreenchange', renderTop);

  /* ---------------- left panel: storm and tasks ---------------- */

  function renderLeft(): void {
    if (!state) return;
    const s = state.storm;
    const stormBox = el('section', { class: 'game-storm' });
    if (!s.kind) {
      stormBox.append(el('h2', {}, w.calm));
    } else {
      const bar = el('div', {
        class: 'game-bar',
        role: 'progressbar',
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-valuenow': String(s.progress * 100),
      });
      const fill = el('div', { class: 'game-bar-fill' });
      fill.style.width = `${String(s.progress * 100)}%`;
      state.branches.forEach((b, k) => {
        const part = s.shares[b.code] ?? 0;
        if (!part) return;
        const seg = el('span', { class: `seg seg-${String(k % 6)}`, title: b.name });
        seg.style.width = `${String(part)}%`;
        fill.append(seg);
      });
      bar.append(fill);
      const days = demo?.weekDays ?? 7;
      stormBox.append(
        el('h2', {}, w.storm[worldId][s.kind]),
        el('p', { class: 'game-muted' }, w.stormGoal[s.kind]),
        bar,
        el('p', {}, w.stormBar(quarters(s.progress))),
        el('p', { class: 'game-days' }, w.daysLeft(Math.max(0, days - state.day))),
      );
      const legend = el('ul', { class: 'game-legend' });
      state.branches.forEach((b, k) => {
        legend.append(el('li', {}, el('i', { class: `seg-${String(k % 6)}` }), b.name));
      });
      stormBox.append(legend);
      if (s.choice.length > 1 && me()) {
        const pickBox = el('div', { class: 'game-choice' }, el('p', {}, w.chooseStorm));
        for (const kind of s.choice)
          pickBox.append(button(w.storm[worldId][kind], 'game-btn', () => void act({ type: 'chooseStorm', kind })));
        stormBox.append(pickBox);
      }
      if (me()) {
        stormBox.append(
          el(
            'div',
            { class: 'game-row' },
            button(w.dam, 'game-btn', () => void act({ type: 'dam' })),
          ),
        );
      }
      stormBox.append(el('p', { class: 'game-small' }, w.damNote(s.dam)));
    }

    const tasks = el('section', { class: 'game-tasks' }, el('h2', {}, w.todayTasks));
    const mine = me();
    if (!mine?.tasks.length) tasks.append(el('p', { class: 'game-muted' }, w.noTasks));
    for (const task of mine?.tasks ?? []) {
      const row = el(
        'div',
        { class: `game-task${task.done ? ' done' : ''}` },
        el('span', { class: 'game-check', 'aria-hidden': 'true' }, task.done ? '✓' : quarters(task.progress)),
        el('span', {}, w.tasks[task.page]),
      );
      if (!task.done && mine) row.append(kohaLink(task.page, mine.code, 'small'));
      tasks.append(row);
    }
    left.replaceChildren(stormBox, tasks, el('p', { class: 'game-small game-muted' }, w.privacy));
  }

  /* ---------------- cards ---------------- */

  function showCard(title: string, ...body: (Node | string)[]): void {
    card.replaceChildren(
      el(
        'header',
        {},
        el('h2', {}, title),
        button('×', 'game-x', () => {
          card.hidden = true;
        }),
      ),
      ...body,
    );
    card.hidden = false;
  }

  const thankedKey = (): string => `bokstaden.thanked.${localDay()}`;
  const thankedToday = (code: string): boolean => (memory.get(thankedKey()) ?? '').split(',').includes(code);

  function cardFor(hit: PickHit): void {
    if (!state) return;
    window.dispatchEvent(new CustomEvent('bokstaden-pick', { detail: hit.kind }));
    const things = w.things[worldId];
    const b = (hit.district ? branch(hit.district) : undefined) ?? me() ?? state.branches[0];
    if (!b) return;
    switch (hit.kind) {
      case 'boat': {
        const n = b.holdsWaiting.value ?? 0;
        say(w.reacted.boat, hit.x, hit.y);
        showCard(
          `${things.boat} · ${b.name}`,
          el('p', {}, w.boatCard(shown(b.holdsWaiting), Math.floor(n / HOLDS_PER_CARRIER), shown(b.holdsOld))),
          kohaLink('waiting', b.code),
        );
        break;
      }
      case 'van':
        say(w.reacted.van, hit.x, hit.y);
        showCard(
          `${things.van} · ${b.name}`,
          el('p', {}, w.vanCard(b.name, shown(b.transit))),
          kohaLink('transfers', b.code),
        );
        break;
      case 'lamp': {
        const dark = darkLampPositions(darkLamps(b.overdues)).has(hit.index);
        say(w.reacted.lamp, hit.x, hit.y);
        showCard(
          `${things.lamp} · ${b.name}`,
          el('p', {}, w.lampCard(dark, shown(b.overdues))),
          kohaLink('overdue', b.code),
        );
        break;
      }
      case 'walker': {
        const open = me()?.tasks.find((t) => !t.done);
        const kind = state.storm.kind;
        const options = [
          ...(kind ? [w.hintStorm(w.storm[worldId][kind], quarters(state.storm.progress))] : []),
          ...(open ? [w.hintTask(w.tasks[open.page])] : []),
          ...w.hints,
        ];
        const text = options[hintIndex++ % options.length] ?? '';
        say(`${w.reacted.walker} ${text}`, hit.x, hit.y);
        card.hidden = true;
        break;
      }
      case 'bird':
        say(w.reacted.bird, hit.x, hit.y);
        birdCard();
        break;
      case 'plot':
        say(w.reacted.plot, hit.x, hit.y);
        plotCard(b, hit.index);
        break;
      case 'site':
        say(w.reacted.site, hit.x, hit.y);
        siteCard(b.code, hit.index);
        break;
      case 'building':
        say(w.reacted.building, hit.x, hit.y);
        buildingCard(b.code, hit.index);
        break;
    }
  }

  function birdCard(): void {
    if (!state) return;
    const list = el('div', { class: 'game-list' });
    for (const other of state.branches) {
      if (other.code === state.you) continue;
      const done = thankedToday(other.code);
      const b = button(done ? w.thanked(other.name) : w.thank(other.name), 'game-btn', () => {
        void act({ type: 'thank', to: other.code }, w.thanked(other.name)).then((ok) => {
          if (ok || !thankedToday(other.code)) {
            memory.set(thankedKey(), [...(memory.get(thankedKey()) ?? '').split(','), other.code].join(','));
          }
          birdCard();
        });
      });
      b.disabled = done;
      list.append(b);
    }
    showCard(w.things[worldId].bird, el('p', {}, w.birdCard), list);
  }

  const plotAt = (code: string, slot: number): Plot | undefined => branch(code)?.plots.find((p) => p.slot === slot);

  function plotCard(b: Branch, slot: number): void {
    const mine = me();
    if (b.code !== mine?.code) {
      showCard(b.name, el('p', {}, w.plotCard), el('p', { class: 'game-muted' }, w.otherBranch));
      return;
    }
    const hasBridge = mine.plots.some((p) => (p.state === 'site' || p.state === 'built') && p.item === 'bridge');
    const list = el('div', { class: 'game-build' });
    for (const def of state?.catalog ?? []) {
      if (def.kind !== '' || (def.id === 'bridge' && hasBridge)) continue;
      const go = button(w.build, 'game-btn game-small-btn', () => {
        void act({ type: 'build', slot, item: def.id }).then(() => {
          siteOrBuilding(mine.code, slot);
        });
      });
      go.disabled = !RESOURCES.some((r) => def.cost[r] > 0 && mine.stock[r] > 0);
      list.append(
        el(
          'div',
          { class: 'game-build-row' },
          el('strong', {}, bName(def.id)),
          el('span', { class: 'game-small' }, costText(def.cost)),
          el('span', { class: 'game-small game-muted' }, w.bonus[def.id]),
          go,
        ),
      );
    }
    showCard(b.name, el('p', {}, w.plotCard), list, el('p', { class: 'game-small game-muted' }, w.lockedNote));
  }

  function siteOrBuilding(code: string, slot: number): void {
    const p = plotAt(code, slot);
    if (p?.state === 'site') siteCard(code, slot);
    else if (p?.state === 'built') buildingCard(code, slot);
  }

  function siteCard(code: string, slot: number): void {
    const p = plotAt(code, slot);
    const cost = p?.state === 'site' ? costOf(p.item) : undefined;
    if (p?.state !== 'site' || !cost) return;
    const rows = el('ul', { class: 'game-paid' });
    for (const r of RESOURCES) {
      if (!cost[r]) continue;
      const meter = el('span', { class: 'game-meter' });
      const fill = el('i');
      fill.style.width = `${String(Math.min(100, (p.paid[r] / cost[r]) * 100))}%`;
      meter.append(fill);
      rows.append(el('li', {}, `${resName(r)}: ${String(p.paid[r])} / ${String(cost[r])}`, meter));
    }
    const shared = isShared(p.item);
    const mine = me();
    const body: (Node | string)[] = [
      el('p', {}, w.siteCard(bName(p.item))),
      el('p', { class: 'game-small game-muted' }, w.bonus[p.item]),
      rows,
    ];
    if (shared) {
      const needed = Math.min(HALL_HELPERS, state?.branches.length ?? HALL_HELPERS);
      body.push(el('p', { class: 'game-small' }, `${w.shared}. ${w.helpers(p.helpers ?? 0, needed)}`));
    }
    if (mine && (code === mine.code || shared))
      body.push(
        button(w.contribute, 'game-btn game-primary', () => {
          void act({ type: 'contribute', branch: code, slot }).then(() => {
            siteOrBuilding(code, slot);
          });
        }),
      );
    else body.push(el('p', { class: 'game-muted' }, w.otherBranch));
    showCard(`${bName(p.item)} · ${nameOf(code)}`, ...body);
  }

  function buildingCard(code: string, slot: number): void {
    const p = plotAt(code, slot);
    if (p?.state !== 'built') return;
    const mine = me();
    const body: (Node | string)[] = [el('p', {}, w.bonus[p.item])];
    if (mine?.code === code && p.item === 'workshop') {
      const go = button(w.convert, 'game-btn', () => void act({ type: 'convert' }));
      go.disabled = !mine.workshop;
      body.push(go);
    }
    if (mine?.code === code && p.item === 'bridge' && mine.neighbour) {
      const to = nameOf(mine.neighbour);
      body.push(
        button(
          w.gift(to),
          'game-btn',
          () => void act({ type: 'gift' }, `${w.thanked(to)} (+10 ${resName(largest(mine.stock))})`),
        ),
      );
    }
    showCard(`${bName(p.item)} · ${nameOf(code)}`, ...body);
  }

  function districtCard(code: string): void {
    const b = branch(code);
    if (!b) return;
    const mine = me();
    const links = el('div', { class: 'game-list' });
    for (const page of [...PAGES, 'circulation'] as const) links.append(kohaLink(page, b.code, 'named'));
    const body: (Node | string)[] = [
      el('p', {}, w.districtCard(shown(b.holdsWaiting), shown(b.overdues), shown(b.transit))),
      el('p', { class: 'game-small game-muted' }, b.code === mine?.code ? w.yourBranch : w.otherBranch),
      links,
    ];
    if (mine && b.code === mine.code) {
      if (b.lampStreet) body.push(el('p', { class: 'game-small' }, w.lampStreetDone));
      else {
        const go = button(w.lampStreet, 'game-btn', () => {
          void act({ type: 'lampStreet' }).then(() => {
            districtCard(code);
          });
        });
        go.disabled = b.stock.light < LAMP_STREET_COST;
        body.push(go);
      }
    }
    showCard(b.name, ...body);
  }

  /* ---------------- the demo's stand-in for Koha ---------------- */

  function openKoha(page: KohaPage, code: string): void {
    const b = branch(code);
    if (!b || !demo) return;
    const facts: Readonly<Record<KohaPage, string[]>> = {
      waiting: [`${w.pages.waiting}: ${shown(b.holdsWaiting)}`, `${w.tasks.waiting}: ${shown(b.holdsOld)}`],
      pending: [`${w.pages.pending}: ${shown(b.pending)}`],
      overdue: [`${w.pages.overdue}: ${shown(b.overdues)}`],
      transfers: [`${w.pages.transfers}: ${shown(b.transit)}`],
      circulation: [],
    };
    const result = el('p', { class: 'game-result', role: 'status' });
    const body = el(
      'div',
      { class: 'koha' },
      el('div', { class: 'koha-top' }, el('strong', {}, 'Koha'), el('span', {}, ` › ${w.pages[page]} › ${b.name}`)),
      el('code', { class: 'koha-path' }, kohaPath(page, b.code)),
      el('ul', {}, ...facts[page].map((f) => el('li', {}, f))),
    );
    if (page !== 'circulation' && b.code === state?.you) {
      const run = button(w.work[page], 'game-btn game-primary', () => {
        if (!demo.work(page)) {
          result.textContent = w.noHours;
          return;
        }
        result.textContent = w.workDone[page];
        run.disabled = true;
        setHour(Math.min(17, 9 + (demo.hoursTotal - demo.hoursLeft()) * 2));
        void refresh();
      });
      run.disabled = demo.hoursLeft() <= 0;
      body.append(
        run,
        el('p', { class: 'game-small' }, `${w.hours}: ${String(demo.hoursLeft())}/${String(demo.hoursTotal)}`),
      );
    } else body.append(el('p', { class: 'game-muted' }, page === 'circulation' ? w.work.circulation : w.otherBranch));
    body.append(result, el('p', { class: 'game-small game-muted' }, w.kohaNote));
    openModal(w.pages[page], body);
  }

  /* ---------------- modal ---------------- */

  function openModal(title: string, body: Node, action?: string): void {
    const close = button(action ?? w.close, 'game-btn game-primary', () => {
      modal.hidden = true;
    });
    modal.replaceChildren(
      el('div', { class: 'game-sheet' }, el('h2', {}, title), body, el('div', { class: 'game-row' }, close)),
    );
    modal.hidden = false;
    close.focus();
  }

  function showIntro(): void {
    const lines = demo ? w.intro : w.introPlugin;
    const list = el('ol', { class: 'game-intro' }, ...lines.map((line) => el('li', {}, line)));
    openModal(
      w.worlds[worldId],
      el('div', {}, el('p', {}, w.worldLine[worldId]), list, el('p', { class: 'game-small game-muted' }, w.privacy)),
      w.start,
    );
  }

  /* ---------------- what changed since the last look ---------------- */

  function announce(before: GameState | null, now: GameState): void {
    const mine = branchOf(now, now.you);
    const old = before ? branchOf(before, before.you) : undefined;
    if (mine && old) {
      for (const task of mine.tasks) {
        const was = old.tasks.find((t) => t.page === task.page);
        if (task.done && was && !was.done) {
          toast(w.taskToast(w.tasks[task.page], mine.name));
          town?.celebrate(mine.code);
        }
      }
    }
    if (before) {
      for (const b of now.branches) {
        const was = branchOf(before, b.code);
        for (const p of b.plots) {
          const prior = was?.plots.find((x) => x.slot === p.slot);
          if (p.state === 'built' && prior?.state === 'site') {
            toast(w.builtToast(bName(p.item), b.name));
            town?.celebrate(b.code);
          }
        }
      }
    }
    // Yesterday's income: once per game day in this browser.
    const dayKey = `${String(now.season.number)}.${String(now.season.week)}.${String(now.day)}`;
    if (mine?.income && memory.get('bokstaden.income') !== dayKey) {
      memory.set('bokstaden.income', dayKey);
      const parts = (['light', 'bricks', 'cargo'] as const)
        .filter((r) => (mine.income?.[r] ?? 0) > 0)
        .map((r) => `+${String(mine.income?.[r] ?? 0)} ${resName(r)}`)
        .join(', ');
      if (parts) toast(w.income(parts));
      if (mine.income.small) toast(w.smallIncome);
    }
    // Last week's storm: reported once.
    const last = now.lastStorm;
    if (last && memory.get('bokstaden.week') !== last.week) {
      memory.set('bokstaden.week', last.week);
      const storm = w.storm[worldId][last.kind];
      const text =
        last.outcome === 'won'
          ? w.weekWon(storm, last.reward ? bName(last.reward) : '')
          : last.outcome === 'partial'
            ? w.weekPartial(storm)
            : w.weekPassed(storm);
      const body = el('div', {}, el('p', {}, text));
      if (last.outcome === 'won' && last.chapter) {
        const chapters = w.chapters[worldId];
        body.append(el('p', { class: 'game-chapter' }, chapters[(last.chapter - 1) % chapters.length] ?? ''));
        for (const b of now.branches) town?.celebrate(b.code);
      }
      openModal(w.weekReport, body, w.nextWeek);
    }
  }

  /* ---------------- text view ---------------- */

  const has3d = webglAvailable();

  function showText(on: boolean): void {
    const text = on || !has3d;
    stage.hidden = text;
    textView.hidden = !text;
    if (text) renderText();
    if (on) textView.querySelector('button')?.focus();
  }

  function renderText(): void {
    if (!state || textView.hidden) return;
    const header = el('header', {}, el('h2', {}, w.appTitle));
    if (has3d)
      header.append(
        button(w.townView, 'btn btn-default', () => {
          showText(false);
        }),
      );
    const s = state.storm;
    header.append(
      el('p', {}, `${w.week(state.season.week, state.season.weeks)} · ${w.cityLevel(state.season.cityLevel)}`),
      el(
        'p',
        {},
        s.kind ? `${w.storm[worldId][s.kind]}. ${w.stormGoal[s.kind]}. ${w.stormBar(quarters(s.progress))}` : w.calm,
      ),
    );
    const items: HTMLElement[] = [header];
    for (const b of state.branches) {
      const metrics = el(
        'dl',
        { class: 'bokstaden-metrics' },
        el('dt', {}, w.pages.waiting),
        el('dd', {}, shown(b.holdsWaiting)),
        el('dt', {}, w.pages.overdue),
        el('dd', {}, shown(b.overdues)),
        el('dt', {}, w.pages.transfers),
        el('dd', {}, shown(b.transit)),
        ...RESOURCES.flatMap((r) => [el('dt', {}, resName(r)), el('dd', {}, String(b.stock[r]))]),
      );
      const plots = el(
        'ul',
        {},
        ...b.plots.map((p) =>
          el('li', {}, w.plotState(p.state, p.state === 'built' || p.state === 'site' ? bName(p.item) : '')),
        ),
      );
      const section = el(
        'section',
        { class: 'bokstaden-district' },
        el('h3', {}, b.name),
        metrics,
        el('h4', {}, w.plots),
        plots,
      );
      if (b.code === state.you) {
        section.append(
          el('h4', {}, w.todayTasks),
          el(
            'ul',
            {},
            ...b.tasks.map((t) =>
              el(
                'li',
                {},
                `${t.done ? '✓ ' : ''}${w.tasks[t.page]} (${w.progress(quarters(t.progress))}) `,
                kohaLink(t.page, b.code, 'small'),
              ),
            ),
          ),
        );
      }
      items.push(section);
    }
    textView.replaceChildren(...items);
  }

  /* ---------------- loading ---------------- */

  async function refresh(): Promise<void> {
    let next: GameState;
    try {
      next = await client.load();
    } catch {
      live.textContent = w.loadError;
      return;
    }
    const before = state;
    state = next;
    w = localize(WORDS[options.lang], { k: next.k, days: next.holdsDays });
    live.textContent = '';
    if (has3d && !town) {
      const { createTown } = await import('./town3d');
      town = createTown(canvas, labels, toWorld(next), worldId, {
        reducedMotion,
        onSelect: (code) => {
          town?.select(code);
          districtCard(code);
        },
        describe: (d) => d.name,
        onPick: cardFor,
      });
      setHour(hour);
    } else {
      town?.update(toWorld(next));
    }
    town?.setStorm(stormLevel());
    renderTop();
    renderLeft();
    renderText();
    announce(before, next);
  }

  /* ---------------- time ---------------- */

  function tweenHour(from: number, to: number, ms: number): Promise<void> {
    if (reducedMotion) {
      setHour(to);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now: number): void => {
        const k = Math.min(1, (now - start) / ms);
        setHour(from + (to - from) * k);
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  let busy = false;
  async function endDay(): Promise<void> {
    if (busy || !demo) return;
    busy = true;
    card.hidden = true;
    await tweenHour(hour, 21, 1400);
    demo.endDay();
    await refresh();
    await tweenHour(-3, 9, 1200);
    hour = 9;
    renderTop();
    busy = false;
  }

  /* ---------------- worlds ---------------- */

  function renderWorlds(): void {
    worlds.replaceChildren(
      ...THEME_IDS.map((id) => {
        const b = button(w.worlds[id], 'game-world', () => {
          worldId = id;
          options.saveTheme(id);
          town?.setTheme(id);
          town?.setStorm(stormLevel());
          renderWorlds();
          renderTop();
          renderLeft();
          renderText();
          card.hidden = true;
          toast(w.worldLine[id]);
        });
        b.setAttribute('aria-pressed', String(id === worldId));
        const dot = el('i', { 'aria-hidden': 'true' });
        dot.style.background = THEMES[id].swatch;
        b.prepend(dot);
        return b;
      }),
    );
  }

  /* ---------------- start ---------------- */

  stage.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.fullscreenElement) return;
    if (!modal.hidden) modal.hidden = true;
    else card.hidden = true;
  });
  if (!has3d) root.insertBefore(el('p', { class: 'bokstaden-note' }, w.noWebgl), textView);
  showText(!has3d);
  renderWorlds();
  await refresh();
  const modalOpen = (): boolean => !modal.hidden;
  if (!modalOpen() && (demo || memory.get('bokstaden.intro') !== '1')) {
    memory.set('bokstaden.intro', '1');
    showIntro();
  }
  if (!demo) {
    window.setInterval(() => void refresh(), options.refreshMs ?? 60_000);
    window.setInterval(() => {
      setHour(localHour());
      renderTop();
    }, 60_000);
  }
}
