// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/** What the 3D town draws: suppressed branch aggregates, nothing more. */

/** A count after small-number suppression: `value` is null when it was below `below`. */
export interface Count {
  readonly value: number | null;
  readonly below?: number;
}

export interface Decoration {
  readonly slot: number;
  /** A building id, "site" for a building site or "plot" for a free plot. */
  readonly item: string;
}

export interface District {
  readonly code: string;
  readonly name: string;
  readonly holdsWaiting: Count;
  readonly overdues: Count;
  readonly light: number;
  readonly rust: number;
  readonly decor: readonly Decoration[];
  /** Thanks received in the last 7 days. Who sent them is not known. */
  readonly thanks: number;
}

export interface World {
  readonly districts: readonly District[];
}
