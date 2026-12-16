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
    Cron["cronjob_nightly: retention purge"]
  end
  Tool --> Static
  Store -- "GET /world (JSON)" --> API --> Svc --> Cache
  Svc --> Priv
  Svc --> DB
  Cron --> DB
```

## Components

| Component | Responsibility | Notes |
|---|---|---|
| `Bokstaden.pm` | Plugin entry: metadata, `install`/`upgrade`/`uninstall`, `tool`, `configure`, `api_routes`, `api_namespace`, `static_routes`, `cronjob_nightly` | Thin; no business logic |
| `Bokstaden::Controller::World` | REST controller (Mojolicious + OpenAPI) | Validates input, calls service, renders JSON |
| `Bokstaden::Service::World` | Builds the world model from aggregates | Pure functions where possible; DB handle injected for testability |
| `Bokstaden::Metrics::*` | One module per metric (holds waiting, overdues, activity…) | Each returns counts per branch; reviewed SQL with placeholders |
| `Bokstaden::Privacy` | Small-number suppression, HMAC pseudonyms, retention rules | The only module allowed to touch staff identifiers |
| `Bokstaden::Config` | Typed, validated configuration with safe defaults | Stored via `store_data`/`retrieve_data` |
| Frontend (`frontend/`) | TypeScript, three.js, Vite build | Output copied into the plugin bundle; no external requests |

## Koha integration points

- **Tool page**: `plugins/run.pl?class=…&method=tool` renders a minimal page that loads the bundled frontend from `static_routes`.
- **REST API**: `api_routes` + `api_namespace = 'bokstaden'` → `/api/v1/contrib/bokstaden/world`. Authorisation through `x-koha-authorization` (staff access: `catalogue`). Configuration endpoints need the `plugins: configure` permission.
- **CSRF**: every state-changing form uses `op=cud-…` and `[% INCLUDE 'csrf-token.inc' %]`; the plugin's REST write routes check the session's CSRF token themselves, because Koha's REST API does not (see API below).
- **Nightly job**: `cronjob_nightly` purges data older than the configured retention.

## Data model (plugin tables)

All tables are created with `get_qualified_table_name()` and dropped on uninstall. Koha adds the plugin prefix, so `daily` becomes `koha_plugin_bokstaden_daily`. Tables from the 0.0.1 previews (`..._bokstaden_bokstaden_daily`) are renamed on upgrade, keeping their data.

| Table | Purpose | Personal data? |
|---|---|---|
| `daily` | Per-branch, per-day aggregates (counts only) | No (branch level; small numbers suppressed in output) |
| `quest_state` | Quest progress per branch / team | No |
| `town` | Cosmetic upgrades, unlocked monuments | No |
| `wallet` | Team coins per branch: totals earned and spent | No |
| `decor` | Decorations per branch and plot | No |
| `thanks` | Thanks received per branch and day; the sender is not stored | No |
| `player` | **Personal mode only**: HMAC pseudonym, counters, opt-in flag | Yes (pseudonymous) — created only when personal mode is enabled |

## API (v1)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/world` | `catalogue` | Current town: districts, metrics, quests, cosmetic state |
| POST | `/decor` | `catalogue` | Build a decoration in the district of the branch you are logged in at, paid with team coins |
| DELETE | `/decor/{slot}` | `catalogue` | Clear a plot in your own district (no refund) |
| POST | `/thanks` | `catalogue` | Thank another branch's team; the sender is not stored |
| GET | `/quests` | `catalogue` | Active quests with progress |
| GET | `/me` | `catalogue` | Personal mode only: own progress (404 when disabled) |
| PUT | `/me/preferences` | `catalogue` | Personal mode only: theme, reduced motion, opt-out |

The OpenAPI document (`openapi.json`) is the contract and is validated in CI.

## Performance budget

| Item | Budget |
|---|---|
| `GET /world` p95 (cache miss, 1 M rows in `statistics`) | < 300 ms |
| `GET /world` p95 (cache hit) | < 20 ms |
| JS bundle (gzip) | < 400 KB |
| Frame rate on an integrated GPU | ≥ 30 fps, automatic quality downgrade below |
| DB load | Aggregation queries bounded by date range and indexed columns; at most one recomputation per minute per instance |

## Compatibility

- Koha: community-maintained versions at release time (CI matrix: `main`, `stable`, `oldstable`, plus the oldest supported).
- Perl: whatever the supported Koha versions ship; no XS dependencies beyond those Koha already requires.
- Browsers: last two versions of Firefox, Chrome/Edge, Safari. WebGL 2 for 3D; graceful fallback to 2D.
