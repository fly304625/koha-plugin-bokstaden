# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning: [SemVer](https://semver.org).

## [Unreleased]

### Added
- Project foundation: documentation in English and Swedish, ADR-0001…0004, legal and privacy templates.
- Plugin skeleton: install/upgrade/uninstall, tool page, `GET /world` (team mode), privacy and crypto modules, nightly retention purge.
- Frontend skeleton: accessible 2D/text view, world state, i18n (en, sv, uk).
- 3D town: floating island with one district per branch, harbours, vans, people and a day/night cycle that follows the local clock; four styles (Cozy town, Winter, Desert planet, Neon night); library default style in the configuration and a personal style per browser; full-screen mode; district panel with quests; legend; text view that replaces the 3D scene when chosen.
- CI: Perl and TypeScript lint/tests, koha-testing-docker matrix, REUSE, docs parity, external-URL guard, SBOM.
