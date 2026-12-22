# 2. Game design

## Core loop

1. Staff open the town (staff interface → Tools → Bokstaden).
2. The town shows the current state of the library, refreshed every minute.
3. Quests point at real work ("12 holds waiting more than 5 days in Branch A").
4. Staff do the work **in Koha**, not in the game.
5. The next refresh reflects the change: the harbour clears, lamps come back on, fog lifts.
6. The team earns resources from yesterday's real work, builds in its district and holds back the weekly storm together with the other branches (all cosmetic).

## World mapping

| Koha concept | In the town | Source (read-only) |
|---|---|---|
| Branch (`branches`) | District | `branches.branchcode`, `branchname` |
| Checkouts, renewals, returns today | Lit windows, traffic | `statistics` grouped by `branch`, `type`, day |
| Holds waiting on the shelf | Ships in the harbour; rust after N days | `reserves` where `found = 'W'`, `waitingdate` |
| Overdue items | Dark street lamps | `issues.date_due < NOW()` grouped by branch |
| Data-quality issues | Fog | Quest packs with read-only SQL (phase 2) |
| Holds to pull | Today's task "Pull the holds" | `tmp_holdsqueue` grouped by `holdingbranch` |
| Items in transit | Vans on the road | `branchtransfers` not yet arrived |
| Team achievements | Buildings, rare buildings, story chapters | Plugin tables |

## Modes

| Mode | Default | What is stored | Who sees what |
|---|---|---|---|
| **Team** | ✅ on | Branch-level aggregates only | Every staff user sees the town; no individual data exists |
| **Personal (self-view)** — planned, phase 2 | off | Pseudonymous per-staff counters for actions the person did | Each person sees only their own progress |
| **Leaderboard** — planned, not before personal mode | off, locked | As personal | Requires personal mode + an explicit administrator attestation (see legal docs) |

Only team mode exists today.

## Quests

The game has four built-in daily tasks (see below). Quest packs are planned for phase 2. A quest will be a small, declarative JSON document:

```json
{
  "id": "holds.waiting.long",
  "version": 1,
  "title": { "en": "Clear the harbour", "sv": "Töm hamnen", "uk": "Розвантаж гавань" },
  "metric": "holds_waiting_older_than_days",
  "params": { "days": 5 },
  "goal": { "type": "at_most", "value": 0 },
  "scope": "branch",
  "reward": { "sparks": 2 }
}
```

- Metrics are implemented in Perl and reviewed; quest files only choose a metric and parameters. **Quest packs never contain SQL** in phases 1–2, so an imported pack cannot exfiltrate data.
- Phase 2 adds data-quality metrics (e.g. records without ISBN, items without call number) as code, again with quest packs only selecting them.

## Rewards and motivation — ethical rules

- Resources and buildings are **cosmetic**. No real-world rewards, money, gift cards or HR consequences.
- **No streak punishment.** Missing a day never removes anything.
- **No dark patterns.** No timers that create pressure, no loss-aversion mechanics, no notifications outside the staff interface. The weekly storm has soft stakes: missing it only means missing a rare building.
- **Quiet hours.** The town never shows "you are behind" messages; it shows what the team has achieved.
- **Celebrate teams.** Buildings, storms and story chapters are team events.

## The town game

Everything below is team-level and cosmetic. Clicking in the game never produces resources: only real work in Koha does.

### Resources

Each branch team has four resources. The names change with the world (in the dunes: radiance, clay, caravan cargo and amber), the rules do not.

| Resource | Earned from (yesterday, per branch) |
|---|---|
| Light | Checkouts, without items returned the same day |
| Bricks | Returns, without items checked out and back the same day |
| Cargo | Holds patrons picked up |
| Sparks | Only from tasks and storms |

- Every morning the team receives yesterday's income, measured against the branch's **own** usual day (the median of the last 28 days): a usual day gives 10, the best day 15. Branches are never compared with each other.
- A branch with fewer than *k* events of every kind gets a flat minimum (6 light, 6 bricks, 4 cargo), so a small branch cannot be read from its income.
- Light, bricks and cargo stop at 150 unless the team has a warehouse. The plugin stores totals only.

### Daily tasks

Every day each district gets up to three tasks from its own largest problems, each at least *k*:

| Task | Koha page it opens | Done when |
|---|---|---|
| Clear the harbour | `circ/waitingreserves.pl` | Half of the holds waiting too long were picked up |
| Pull the holds | `circ/view_holdsqueue.pl?branchlimit=<branch>` | The holds queue of the branch is empty |
| Light the lamps | `circ/overdue.pl?branch=<branch>` | *k* overdue items came back (renewing or changing the due date does not count) |
| Receive the cargo | `circ/transferstoreceive.pl` | Half of the items in transit arrived |

- The game links into Koha and never shows titles, patrons or staff. Koha's own permissions apply on every page it opens.
- A task counts only real fixes recorded by Koha. A done task pays 2 sparks, once.

### Buildings

Each district has 6 plots: 3 are open, one more opens with the lamp street (30 light) and one more with every town level. Anyone on the branch team builds in their own district (the branch they are logged in at), paid from the team's resources. Buildings are never taken away.

| Building | Cost | What it does |
|---|---|---|
| Workshop | 40 bricks | Once a day: 3 of the largest resource become 1 spark |
| Warehouse | 50 bricks, 20 cargo | Lifts the 150 limit |
| Pier | 60 cargo | The harbour storm needs 5% less (at most 20% with several piers) |
| Bridge to a neighbour | 40 bricks, 40 cargo | The team can give 10 of its largest resource to the next branch |
| Reading garden | 10 sparks | Reserved for the data-quality "fog" tasks of phase 2 |
| Lighthouse | 80 light, 5 sparks | Shows two storms ahead and lets the town choose |
| Town hall | 60 light, 60 bricks, 40 cargo | Shared: built in the busiest district with help from 3 branches (fewer if the library has fewer); raises the town level, which opens a plot for everyone |
| Fountain, statue, gazebo | — | Rare: only for a storm held back |

### Weekly storm

- Each Monday the storm picks the library's biggest problem relative to its own usual size: holds waiting too long (harbour), overdue items (lamps) or items in transit (transit). If every problem is below *k*, the week is calm.
- To hold it back, the whole library halves the problem with real fixes during the week. A bar shows each branch's share; a branch with fewer than *k* fixes shows as 0.
- Teams can also put 10 of their largest resource into the dam. The dam lowers the goal by at most 20%; it never replaces the work.
- Held back: every branch gets 5 sparks, a rare building and the next chapter of the world's story. Half held back: 2 sparks each. Passed: nothing. **A storm never takes anything away.**

### Seasons and story

A season lasts 12 weeks and keeps the town. Each storm held back opens a short chapter of the world's story (three per world, original texts).

### Days

The game day is the library's real day. The first visit of the day (or the nightly cron job) adds yesterday's income, sets today's tasks and, on Monday, closes last week's storm and starts a new one. There is no button to end a day; the public demo has one so visitors can play a week in a few minutes.

### Thanks

- Any staff member can thank another branch's team once a day per branch. The district shows floating lanterns for the thanks of the last 7 days (at most 12). There is no free text. A branch can receive at most 20 thanks a day (the library can set another number).
- By default the server counts thanks per branch only and stores nothing about who thanked; the browser remembers which branches it thanked today. A library can switch on a stricter check per Koha session: see [privacy](06-privacy-and-legal.md#gdpr--staff-data).
- The audit trail records what changed in the town, never who changed it.

## Worlds

Four worlds tell the same game in different settings. A world is data only (palette, buildings, carriers, names, story); it never changes the rules or what the numbers mean.

| World | Setting |
|---|---|
| Town (built-in default) | The library as a town the team builds together |
| Caravan across the dunes | Oasis libraries on an amber planet, linked by caravans of books |
| Undersea expedition | Dome stations on the ocean floor; submarines carry the books |
| Sky islands | Each branch on its own floating island; airships fly between them |

- All worlds, names and texts are original and not based on any book, film or game.
- Every moving thing reacts to a click and leads somewhere useful: a boat to the holds on the shelf, a van to the transfers, a dark lamp to the overdues, a resident to a hint, birds to the thanks, a building to its upgrade, the town hall to the storm. Figures never stand for real people.
- The library sets the default world in the plugin configuration. Each staff member can pick another world; the choice is kept in their own browser (`localStorage`), not on the server. The 0.0.3 styles map to worlds: Cozy town, Winter and Neon night become Town; Desert planet becomes Caravan across the dunes.
- The town can be shown full screen (Esc leaves full screen).
- **Lobby screens.** A library can show the town on a screen where visitors and volunteers see it, for example in a branch's lobby. A lobby screen shows a picture only: the town full screen with lit windows, boats, dark lamps, lanterns, buildings and the storm, but no numbers, no buttons, no tasks and no resources. It needs no login: each screen has its own secret link, made on the configuration page, and its own settings: a name for the staff, the district the camera stays on (or the whole town), the world (or the library's default), whether the camera turns slowly, and whether district names are shown. The screen reloads the town at the refresh interval and follows the time of day. Lobby screens are off until the library switches them on. See [security](04-security.md#lobby-screens) and [privacy](06-privacy-and-legal.md#lobby-screens).
- Small counts stay hidden in every world: a district with fewer than *k* events shows mist, boats stand for groups of 5 holds, progress moves in quarters and dark lamps never reveal a count below *k*.

## Accessibility

- Every 3D scene has a synchronised **2D/text view** (tables, headings, ARIA live region for changes).
- Full keyboard control; visible focus; no information conveyed by colour alone.
- `prefers-reduced-motion` disables camera motion and particle effects.
- WebGL is optional: without it the text view is shown. The text view can also be chosen at any time, and then the 3D scene is hidden.
- Target: WCAG 2.2 AA / EN 301 549.

## Languages

UI: English, Swedish and Ukrainian, reviewed by the maintainers; and, as drafts awaiting review by native speakers, the languages most translated in Koha itself: German, Spanish, French, Dutch, Polish, Portuguese (Brazil and Portugal), Finnish, Arabic, Persian, Hindi and Traditional Chinese. Arabic and Persian are shown right to left. Koha's current interface language is used automatically; for a language the game does not speak, it falls back to English. The plugin's configuration page does the same, but only has English, Swedish and Ukrainian. More languages later via Weblate.
