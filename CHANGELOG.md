# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning: [SemVer](https://semver.org).

## [Unreleased]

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
- CI: Perl and TypeScript lint/tests, koha-testing-docker matrix, REUSE, docs parity, external-URL guard, SBOM.
