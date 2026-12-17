# 8. Roadmap

Estimates assume one developer working part time; they are planning aids, not promises. ✅ marks what is done; everything else is planned.

## Phase 0 — Foundation (done)

- ✅ Repository, licence, REUSE, governance, docs EN/SV/UK, ADRs
- ✅ CI: lint, unit tests, KTD matrix, REUSE, docs parity check, gitleaks, CodeQL
- ✅ The plugin installs, upgrades and uninstalls cleanly
- SBOM and Sigstore signature on every release (the release workflow makes them; releases up to 0.0.6 do not have them yet)

**Exit:** a `.kpz` built in CI installs on KTD for all supported Koha versions. Local check: `scripts/ktd-smoke.sh` (`KOHA_VERSION=25.11 scripts/ktd-smoke.sh` for a stable version).

## Phase 1 — MVP: team town (in progress)

- ✅ Metrics: activity per branch/day, holds waiting (+ age), overdues, holds to pull, items in transit
- ✅ Town game (since 0.0.4): resources from real work, 4 daily task types with links into Koha, buildings, a shared town hall, weekly storms with soft stakes, seasons and story chapters
- ✅ 3D town in four worlds + full 2D/text view, keyboard control, reduced motion
- ✅ Configuration page with safe defaults; retention purge via `cronjob_nightly`
- ✅ i18n: en, sv, uk; drafts for review by native speakers (0.0.6): `de`, `es`, `fr`, `nl`, `pl`, `pt-BR`, `pt-PT`, `fi`, `ar`, `fa`, `hi`, `zh-Hant`
- Security review, accessibility review, performance test
- **v0.1.0** release, signed

**Exit:** one pilot library uses it for a month; staff representatives give feedback.

## Phase 2 — Depth (8–10 weeks)

- Data-quality metrics and "fog" (records without ISBN, items without call number, duplicates…)
- Quest packs (JSON, schema-validated, no SQL) and a pack import/export UI
- Onboarding quests for new staff
- Personal self-view mode with all safeguards and templates
- More story seasons for the four worlds (original texts or public-domain books)
- Weblate for translations
- **v0.5.0**

## Phase 3 — Beyond the staff interface

- OPAC "reading garden" for patrons (opt-in, private)
- Federation: friendly challenges between libraries using signed, aggregated, non-personal data (hybrid PQ signatures)
- Quest API for other plugins
- **v1.0.0** with a defined support period

## Phase 4 — Community

- Listing in Koha plugin repositories, announcement on koha-devel and the Koha wiki
- Talk/demo at KohaCon or a regional Koha users' meeting
- Teaching kit for library schools
