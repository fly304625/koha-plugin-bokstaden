# 2. Game design

## Core loop

1. Staff open the town (staff interface → Tools → Bokstaden).
2. The town shows the current state of the library, refreshed every minute.
3. Quests point at real work ("12 holds waiting more than 5 days in Branch A").
4. Staff do the work **in Koha**, not in the game.
5. The next refresh reflects the change: the harbour clears, lamps come back on, fog lifts.
6. The team earns **coins** and **town upgrades** (cosmetic only).

## World mapping

| Koha concept | In the town | Source (read-only) |
|---|---|---|
| Branch (`branches`) | District | `branches.branchcode`, `branchname` |
| Collection code / item type | Buildings in a district | `statistics.ccode`, `statistics.itemtype` (counts only) |
| Checkouts, renewals, returns today | Lit windows, traffic | `statistics` grouped by `branch`, `type`, day |
| Holds waiting on the shelf | Ships in the harbour; rust after N days | `reserves` where `found = 'W'`, `waitingdate` |
| Overdue items | Dark street lamps | `issues.date_due < NOW()` grouped by branch |
| Data-quality issues | Fog | Quest packs with read-only SQL (phase 2) |
| Team achievements | Monuments, parks, festivals | Plugin tables |

## Modes

| Mode | Default | What is stored | Who sees what |
|---|---|---|---|
| **Team** | ✅ on | Branch-level aggregates only | Every staff user sees the town; no individual data exists |
| **Personal (self-view)** | off | Pseudonymous per-staff counters for actions the person did | Each person sees only their own progress |
| **Leaderboard** | off, locked | As personal | Requires personal mode + an explicit administrator attestation (see legal docs) |

## Quests

A quest is a small, declarative JSON document:

```json
{
  "id": "holds.waiting.long",
  "version": 1,
  "title": { "en": "Clear the harbour", "sv": "Töm hamnen", "uk": "Розвантаж гавань" },
  "metric": "holds_waiting_older_than_days",
  "params": { "days": 5 },
  "goal": { "type": "at_most", "value": 0 },
  "scope": "branch",
  "reward": { "coins": 30 }
}
```

- Metrics are implemented in Perl and reviewed; quest files only choose a metric and parameters. **Quest packs never contain SQL** in phases 1–2, so an imported pack cannot exfiltrate data.
- Phase 2 adds data-quality metrics (e.g. records without ISBN, items without call number) as code, again with quest packs only selecting them.

## Rewards and motivation — ethical rules

- Coins and upgrades are **cosmetic**. No real-world rewards, money, gift cards or HR consequences.
- **No streak punishment.** Missing a day never removes anything.
- **No dark patterns.** No timers that create pressure, no loss-aversion mechanics, no notifications outside the staff interface.
- **Quiet hours.** The town never shows "you are behind" messages; it shows what the team has achieved.
- **Celebrate teams.** Festivals and monuments are team events.

## Themes

The visual theme is pluggable. Planned: *Night town* (default), *Nordic winter village*, *Harbour town*, *Space station*. A theme is a data file + assets; it never changes game rules.

## Accessibility

- Every 3D scene has a synchronised **2D/text view** (tables, headings, ARIA live region for changes).
- Full keyboard control; visible focus; no information conveyed by colour alone.
- `prefers-reduced-motion` disables camera motion and particle effects.
- WebGL is optional: without it the 2D view is the default.
- Target: WCAG 2.2 AA / EN 301 549.

## Languages

UI: English, Swedish and Ukrainian from the first release; more via Weblate. Koha's current interface language is used automatically.
