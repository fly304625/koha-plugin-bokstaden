# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning: [SemVer](https://semver.org).

## [Unreleased]

### Fixed
- `scripts/build-kpz.sh` writes only the file name into the `.kpz.sha256`, not the path on the build machine, so `sha256sum -c` works for whoever downloads it.

## [0.0.10] - 2026-12-22

### Changed
- The configuration page shows one language, that of the Koha staff interface (English, Swedish or Ukrainian; English for any other), instead of all three side by side. Its words are in `templates/i18n/<language>.inc`. Settings that had no Ukrainian text now have one.

### Fixed
- The configuration page has Koha's staff interface styles, side menu and scripts again. A variable on the page overwrote Koha's own `theme`, so Koha did not find its stylesheets.

## [0.0.9] - 2026-12-19

### Added
- The `.kpz` carries the licence (`LICENSE`) and the notices of the third-party code in the bundle (`THIRD-PARTY-NOTICES.txt`, generated from the lockfile) in the plugin directory.
- Tests of the REST routes inside Koha (`t/db_dependent/routes.t`): login and permissions, the CSRF check on every change, and the same `404` for every refused lobby screen request.
- CI also tests the oldest Koha the plugin supports, and checks the Developer Certificate of Origin (`Signed-off-by`) on new commits.
- The release SBOM also lists Koha and the Perl modules it provides (`cpanfile`).
- Privacy chapter and templates: what a library should do before the first lobby screen, and an information note for staff (template G).

### Changed
- Releases no longer attach the public ML-DSA key: take it from `docs/keys/` at the tag and check its SHA-256.
- Every GitHub Action is pinned to a commit and the gitleaks image to a digest; workflow permissions are set per job; the SBOM tool comes from the lockfile.
- Installing takes over an earlier install only when it is Bokstaden 0.0.1 to 0.0.6 with its own tables, so another plugin with the same last name is left alone.
- The security and privacy chapters say that a lobby screen can move the game to today and that lanterns stand for the number of thanks.

## [0.0.8] - 2026-12-19

### Added
- Lobby screens: the town full screen for a screen where visitors can see it, without a login. A screen shows a picture only (lit windows, boats, dark lamps, lanterns, buildings, the storm), no numbers. Off by default; the library switches them on in the configuration and adds screens there. Each screen has its own secret link, shown once, and its own settings: name, the district the camera stays on, world, turning camera, district names. A new link or removing the screen stops the old link at once.
- `GET /display`, the one route without a staff login: it checks the screen's secret (only its SHA-256 digest is stored) and answers `404` to everything else. Table `screen`.

### Changed
- The bundle has two pages: the staff page and `display.html`. Code that both use is in `shared-<hash>.js`.

## [0.0.7] - 2026-12-17

### Changed
- The plugin's class is now `Koha::Plugin::Bokstaden`, so its tables are named `koha_plugin_bokstaden_*`. Installing 0.0.7 takes over an install of 0.0.6 or earlier, which used another class name: its tables are renamed with their data, its settings are copied and it is disabled. Uninstall the old plugin afterwards; nothing is lost.
- Security reports go through GitHub private vulnerability reporting; `GOVERNANCE.md` and `SECURITY.md` no longer list an e-mail address.
- The documentation (English, Swedish and Ukrainian) describes only what the plugin and its releases have today; planned work is marked as planned. The working-name notes are gone: the name check found no other use of "Bokstaden". `SECURITY.md` and `docs/keys/README.md` now also have Ukrainian.

### Added
- `scripts/check-forbidden.sh` checks files, paths, commit messages and authors against the maintainers' private list of words that must never be published, in CI and in the `scripts/pre-push` hook, which also allows pushing only to `main`.

## [0.0.6] - 2026-12-17

### Added
- The game speaks twelve more languages, the ones most translated in Koha itself: German, Spanish, French, Dutch, Polish, Portuguese (Brazil and Portugal), Finnish, Arabic, Persian, Hindi and Traditional Chinese. They are drafts that no native speaker has reviewed yet; corrections are welcome (see CONTRIBUTING.md). One file per language in `frontend/src/lang/`.
- Arabic and Persian are shown right to left: the panels are mirrored.
- Koha's language tags are matched with their region and script (`pt-BR` and `pt-PT`, `zh-Hant-TW`, `fr-CA`); a language the game does not speak falls back to English, and the game then marks its own text as English for screen readers.
- The public demo offers the languages in a menu instead of links.

### Fixed
- A unit test of the thanks privacy could fail by chance (about one run in twenty): its session ids were made of hex digits that a random HMAC may contain.

## [0.0.5] - 2026-12-16

### Changed
- Thanks are limited per receiving branch and day only (20 by default, set in the configuration); the server stores nothing about who thanked, and the browser remembers which branches it thanked today. The "one per login session" check from 0.0.4 is now an option in the configuration, with a privacy note next to it. Upgrading deletes the session marks of 0.0.4 unless that option was chosen.
- The public demo picks the first of the browser's preferred languages that it speaks (English otherwise), and its badge is translated.

## [0.0.4] and earlier - 2026-12-16

### Added
- Project foundation: documentation in English and Swedish, ADR-0001…0004, legal and privacy templates.
- Plugin skeleton: install/upgrade/uninstall, tool page, `GET /world` (team mode), privacy and crypto modules, nightly retention purge.
- Frontend skeleton: accessible 2D/text view, world state, i18n (en, sv, uk).
- 3D town: floating island with one district per branch, harbours, vans, people and a day/night cycle that follows the local clock; four styles (Cozy town, Winter, Desert planet, Neon night); library default style in the configuration and a personal style per browser; full-screen mode; district panel with quests; legend; text view that replaces the 3D scene when chosen.
- Frontend files carry a content hash in their names (`app-<hash>.js`); the tool page finds them through `bundle.json`. This replaces the `?v=` query string, which Koha's static route rejected with 400.
- Plugin tables use short names (`daily`, `quest_state`, `town`, `audit`); Koha adds the plugin prefix. Tables from the 0.0.1 previews with a doubled prefix are renamed by the plugin's `upgrade()`, keeping their data.
- Team town (0.0.3): team coins per branch from quests, cosmetic decorations on 6 park plots of the team's own district, thanks to other teams shown as lanterns. No staff identifiers are stored; the sender of thanks is not stored. New tables `wallet`, `decor`, `thanks`; table definitions and migrations moved into the main plugin class.
- Public demo on GitHub Pages (`frontend/demo`, `npm run build:demo`): the unchanged frontend runs on made-up branches and numbers through an in-browser stand-in for the API that applies the same rules (k=5 suppression, light levels, quests, coins, decorations, thanks). No requests leave the browser; a reload starts over. Not part of the .kpz.
- Documentation in Ukrainian (`README.uk.md`, `docs/uk/`) next to English (primary) and Swedish; the docs parity check covers all three. Screenshots of the four styles and of the panel, decorations, thanks and text view in each language (`docs/images/`, made from made-up data).
- Town game (0.0.4): four resources per branch team from yesterday's real work, measured against the branch's own usual day; up to three daily tasks per district from real problems (holds waiting too long, holds to pull, overdues, transfers), each with a link to the matching Koha page and completed only by real fixes; buildings on plots (workshop, warehouse, pier, bridge, reading garden, lighthouse, lamp street) and a town hall built by several branches together; a weekly storm from the library's biggest problem with soft stakes (it never takes anything away) and a dam; 12-week seasons that keep the town; story chapters for storms held back. Every moving thing in the town reacts to a click and leads to a card or a Koha page. New tables `stock`, `plot`, `helper`, `task`, `storm`, `season`, `thanks_key`, `thanks_mark`; new routes `POST /build`, `/contribute`, `/lamp-street`, `/convert`, `/gift`, `/dam`, `/storm`.
- Four worlds: Town, Caravan across the dunes, Undersea expedition and Sky islands (original settings and texts), chosen per browser with a library default.
- Thanks once a day per branch is now also enforced on the server, per Koha session, with keyed marks under a random key of the day that is deleted with the marks when the day changes. Who thanked is still not stored.
- The nightly cron job also starts the game day and deletes old thanks marks.
- CI: Perl and TypeScript lint/tests, koha-testing-docker matrix, REUSE, docs parity, external-URL guard, SBOM.

### Changed
- Upgrading from 0.0.3 keeps the town: decorations become built plots (bench with lamp and flower bed become a reading garden), every 10 team coins become 1 spark. The styles Cozy town, Winter and Neon night become the Town world; Desert planet becomes Caravan across the dunes.
- `GET /world` returns schema version 2 (resources, plots, tasks, storm, season).
- The public demo runs the new game with an "End the day" button; the plugin follows the library's real day.

### Removed
- Quests with coins, the `quest_state`, `wallet` and `decor` tables, and the `/decor` routes (replaced by the town game).
