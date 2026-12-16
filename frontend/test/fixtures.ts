// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

export function apiWorld(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schema_version: 1,
    generated_at: '2026-06-16T12:00:00Z',
    mode: 'team',
    k: 5,
    districts: [
      {
        code: 'CPL',
        name: 'Centerville',
        activity: {
          issue: { value: 40 },
          renew: { value: null, below: 5 },
          return: { value: 60 },
          localuse: { value: 0 },
        },
        holds: { waiting: { value: 8 }, old: { value: 6 } },
        overdues: { value: null, below: 5 },
        light: 1,
        rust: 0.75,
        quests: [
          { id: 'holds.waiting.long', status: 'open', progress: 0, reward: { coins: 30 } },
          { id: 'town.awake', status: 'done', progress: 1, reward: { coins: 10 } },
        ],
      },
    ],
    ...overrides,
  };
}
