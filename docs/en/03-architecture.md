# 3. Architecture

## Overview

```mermaid
flowchart LR
  subgraph Browser["Staff browser"]
    UI3D["3D town (three.js, WebGL)"]
    UI2D["2D / text view (HTML, ARIA)"]
    Store["World state (TypeScript)"]
    UI3D --- Store --- UI2D
  end
  subgraph Koha["Koha server"]
    Tool["Plugin tool page (Template Toolkit)"]
    Static["static_routes: bundled JS/CSS/assets"]
    API["api_routes: /api/v1/contrib/bokstaden/*"]
    Svc["Service::World (aggregation)"]
    Priv["Privacy (thresholds, HMAC pseudonyms)"]
    Cache["Koha::Caches (60 s)"]
    DB[("Koha DB: read-only queries\n+ plugin tables")]
    Cron["cronjob_nightly: game day, retention purge"]
  end
  Tool --> Static
  Store -- "GET /world, POST actions (JSON)" --> API --> Svc --> Cache
  Svc --> Priv
  Svc --> DB
  Cron --> DB
```

## Components

| Component | Responsibility | Notes |
|---|---|---|
| `Bokstaden.pm` | Plugin entry: metadata, `install`/`upgrade`/`uninstall`, `tool`, `configure`, `api_routes`, `api_namespace`, `static_routes`, `cronjob_nightly` | Thin; no business logic |
| `Bokstaden::Controller::World` | REST controller (Mojolicious + OpenAPI) | Validates input, calls service, renders JSON |
| `Bokstaden::Controller::Display` | REST controller of `GET /display` for lobby screens | No staff login; checks the screen's secret; same cache as `/world` |
| `Bokstaden::Controller::Game` | REST controller for the game actions and thanks | Checks CSRF, finds the branch the staff member is logged in at, maps refusals to 400/403/409/429 |
| `Bokstaden::Rules` | The game rules without a database: buildings, income, tasks, storms | Pure functions and constants; unit-tested |
| `Bokstaden::Game` | Applies the rules to the plugin tables: the game day, snapshot, actions | One transaction per action; guarded updates so resources never go below zero |
| `Bokstaden::Store` | Shared helpers for the plugin's own tables, including the audit row | Table names only through `get_qualified_table_name` |
| `Bokstaden::Snapshot` | Nightly copy of yesterday's counts per branch into `daily` | Counts only; idempotent |
| `Bokstaden::Screens` | Lobby screens: settings, secret links, last seen | Stores only the SHA-256 digest of a screen's secret |
| `Bokstaden::Display` | What a lobby screen may see: the town as drawn, from an allow list | Pure functions; counts become drawn quantities |
| `Bokstaden::Town` | Thanks: daily counts and limit per branch; optional once-a-day rule per session | Stores no sender; see privacy |
| `Bokstaden::Service::World` | Builds the world model from aggregates | Pure functions where possible; DB handle injected for testability |
| `Bokstaden::Metrics` | The metrics: activity, holds waiting, overdues, holds to pull, items in transit | Each returns counts per branch; reviewed SQL with placeholders |
| `Bokstaden::Privacy` | Small-number suppression | Pure functions |
| `Bokstaden::Crypto` | Random keys, versioned HMAC pseudonyms and digests | Used by the optional per-session thanks check and by lobby screen links |
| `Bokstaden::Retention` | Deletes data older than the configured retention | Run by `cronjob_nightly` |
| `Bokstaden::Config` | Typed, validated configuration with safe defaults | Stored via `store_data`/`retrieve_data` |
| Frontend (`frontend/`) | TypeScript, three.js, Vite build | Output copied into the plugin bundle; no external requests |

## Koha integration points

- **Tool page**: `plugins/run.pl?class=…&method=tool` renders a minimal page that loads the bundled frontend from `static_routes`.
- **REST API**: `api_routes` + `api_namespace = 'bokstaden'` → `/api/v1/contrib/bokstaden/world`. Authorisation through `x-koha-authorization` (staff access: `catalogue`). Configuration endpoints need the `plugins: configure` permission.
- **Lobby screens**: `display.html` is a static file of the bundle (`/api/v1/contrib/bokstaden/static/assets/display.html`). A screen's link ends in `#t=<secret>`; the page sends the secret to `GET /display` in the `X-Bokstaden-Display` header, without cookies. That route declares no `x-koha-authorization`, so Koha lets it through without a login, and the plugin checks the secret itself.
- **CSRF**: every state-changing form uses `op=cud-…` and `[% INCLUDE 'csrf-token.inc' %]`; the plugin's REST write routes check the session's CSRF token themselves, because Koha's REST API does not (see API below).
- **Nightly job**: `cronjob_nightly` starts the game day (income, tasks, the weekly storm), deletes the thanks marks of earlier days and purges data older than the configured retention.

## Data model (plugin tables)

All tables are created with `get_qualified_table_name()` and dropped on uninstall. Koha adds the plugin prefix, so `daily` becomes `koha_plugin_bokstaden_daily`. Tables from the 0.0.1 previews (`..._bokstaden_bokstaden_daily`) are renamed on upgrade, keeping their data. Versions up to 0.0.6 were published under another class name (`Koha::Plugin::Com::<name>::Bokstaden`); installing 0.0.7 takes over such an install: it renames its tables to the new names with their data, copies its settings and disables it. The old plugin can then be uninstalled without losing anything.

| Table | Purpose | Personal data? |
|---|---|---|
| `daily` | Per-branch, per-day aggregates (counts only) | No (branch level; small numbers suppressed in output) |
| `town` | Town-wide unlocks | No |
| `stock` | Resources per branch team (totals), lamp street, workshop used today | No |
| `plot` | Plots per branch: building site or building | No |
| `helper` | Branches that helped build a shared building | No |
| `task` | Today's tasks per branch: start value, goal, done | No |
| `storm` | One row per week: kind, goal, dam, outcome, reward, chapter | No |
| `season` | Season number, start, town level, storms held back | No |
| `thanks` | Thanks received per branch and day; the sender is not stored | No |
| `screen` | Lobby screens (since 0.0.8): name, settings, SHA-256 digest of the secret, created, last seen | No |
| `thanks_key`, `thanks_mark` | Only in the optional "one per session" thanks mode: random key of the day and keyed marks; deleted when the day changes, and emptied when the mode is off | No (see privacy) |
| `player` | **Planned personal mode** (phase 2): HMAC pseudonym, counters, opt-in flag | Yes (pseudonymous). Not created by any current version; uninstall drops it if an old preview left it |

Version 0.0.4 moves the 0.0.3 decorations to built plots (bench and flower bed become a reading garden), turns every 10 coins into 1 spark and drops `quest_state`, `wallet` and `decor`.

## API (v1)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/world` | `catalogue` | Current town: districts, metrics, quests, cosmetic state |
| GET | `/display` | None: the screen's secret in `X-Bokstaden-Display` | The town as a lobby screen draws it, without counts; `404` when lobby screens are off or the secret is unknown |
| POST | `/build` | `catalogue` | Build on a plot of your own district, or start a shared building |
| POST | `/contribute` | `catalogue` | Help build a shared building (the town hall) |
| POST | `/lamp-street` | `catalogue` | Light the lamp street: one more plot |
| POST | `/convert` | `catalogue` | Workshop: 3 of the largest resource to 1 spark, once a day |
| POST | `/gift` | `catalogue` | Bridge: give 10 of the largest resource to the neighbouring branch |
| POST | `/dam` | `catalogue` | Put 10 of the largest resource into this week's dam |
| POST | `/storm` | `catalogue` | Lighthouse: choose which of the two forecast storms the town meets |
| POST | `/thanks` | `catalogue` | Thank another branch's team, limited per receiving branch and day; the sender is not stored |

Planned with quest packs and personal mode (phase 2), not in the API yet: `GET /quests`, `GET /me`, `PUT /me/preferences`.

The OpenAPI document (`openapi.json`) is the contract; a unit test checks that it parses and that every route declares its permission, except `GET /display`, which the test names as the one public route.

## Performance budget

Targets; no performance test has been run yet (planned for phase 1).

| Item | Budget |
|---|---|
| `GET /world` p95 (cache miss, 1 M rows in `statistics`) | < 300 ms |
| `GET /world` p95 (cache hit) | < 20 ms |
| JS bundle (gzip) | < 400 KB |
| Frame rate on an integrated GPU | ≥ 30 fps, automatic quality downgrade below |
| DB load | Aggregation queries bounded by date range and indexed columns; at most one recomputation per minute per instance |

## Compatibility

- Koha: community-maintained versions at release time (CI matrix: `main`, `stable`, `oldstable`).
- Perl: whatever the supported Koha versions ship; no XS dependencies beyond those Koha already requires.
- Browsers: last two versions of Firefox, Chrome/Edge, Safari. WebGL 2 for 3D; graceful fallback to 2D.
