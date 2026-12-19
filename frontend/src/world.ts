// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * What the 3D town draws: quantities to draw, made from suppressed branch
 * aggregates (model.ts for the staff page, the server for a lobby screen).
 */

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

/** Boats in a district's harbour for holds waiting. */
export interface Harbour {
  /** Number of carriers drawn; each stands for HOLDS_PER_CARRIER holds. */
  readonly carriers: number;
  /** How many of them are rusty (holds waiting too long). */
  readonly rusty: number;
  /** Mist means "some, but too few to show": suppressed, or fewer than one carrier. */
  readonly mist: boolean;
}

export interface District {
  readonly code: string;
  readonly name: string;
  /** 0 … 1 in quarters. */
  readonly light: number;
  readonly harbour: Harbour;
  /** Dark street lamps for overdue items, 0 … LAMPS. */
  readonly darkLamps: number;
  /** Lanterns for thanks received in the last 7 days. Who sent them is not known. */
  readonly lanterns: number;
  readonly decor: readonly Decoration[];
}

export interface World {
  readonly districts: readonly District[];
}
