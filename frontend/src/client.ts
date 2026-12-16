// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * What the page can ask the game to do. The plugin answers over its REST API
 * (api.ts); the public demo answers in the browser (demo/sim.ts).
 */

import type { BuildingId, GameState, Refusal, StormKind } from './model';

export type Action =
  | { readonly type: 'build'; readonly slot: number; readonly item: BuildingId }
  | { readonly type: 'contribute'; readonly branch: string; readonly slot: number }
  | { readonly type: 'lampStreet' }
  | { readonly type: 'convert' }
  | { readonly type: 'gift' }
  | { readonly type: 'dam' }
  | { readonly type: 'chooseStorm'; readonly kind: StormKind }
  | { readonly type: 'thank'; readonly to: string };

export interface GameClient {
  load(): Promise<GameState>;
  /** Resolves when the change was made; rejects with `Refused` when the game said no. */
  act(action: Action): Promise<void>;
}

const REFUSALS: readonly Refusal[] = [
  'resources',
  'taken',
  'used',
  'done',
  'full',
  'no_storm',
  'choice',
  'again',
  'limit',
  'csrf',
  'no_branch',
  'slot',
  'item',
  'not_yours',
];

/** The game said no, with a reason it explains to the player. */
export class Refused extends Error {
  readonly reason: Refusal;
  constructor(reason: string) {
    super(`Refused: ${reason}`);
    this.name = 'Refused';
    this.reason = (REFUSALS as readonly string[]).includes(reason) ? (reason as Refusal) : 'change';
  }
}
