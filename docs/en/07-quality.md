# 7. Quality

## Definition of Done

A change is done when:

1. It follows SOLID/KISS/DRY and the existing structure; no workarounds without an ADR.
2. Perl passes `perltidy` (project `.perltidyrc`, aligned with Koha) and `perlcritic` (severity 3, project `.perlcriticrc`).
3. TypeScript passes `tsc --strict`, ESLint and Prettier.
4. Tests exist and pass: unit tests, DB-dependent tests in koha-testing-docker, frontend unit tests and end-to-end tests with an accessibility scan.
5. Coverage does not drop; `Privacy`, `Crypto` and `Metrics::*` stay at ≥ 95 % statement coverage.
6. `openapi.json` is valid and every route has `x-koha-authorization`.
7. Documentation is updated **in English, Swedish and Ukrainian** (CI checks that all three trees contain the same numbered chapters).
8. The CHANGELOG has an entry; user-visible strings exist in `en`, `sv`, `uk`.
9. Security checklist items affected by the change are reviewed.

## Tooling

| Area | Tool |
|---|---|
| Perl formatting | perltidy (Koha style, 120 columns) |
| Perl lint | Perl::Critic |
| Perl tests | Test::More, Test::MockModule, `t::lib::TestBuilder` (Koha), Devel::Cover |
| Koha integration | koha-testing-docker (KTD) in CI across Koha versions |
| Frontend | TypeScript (strict), ESLint, Prettier, Vitest |
| E2E + a11y | Playwright + axe-core against KTD |
| Static analysis | Semgrep (Perl + TS rules), CodeQL (JS/TS), gitleaks |
| Dependencies | Renovate/Dependabot, OSV-Scanner, licence check on SBOM |
| Licensing | REUSE lint |
| Supply chain | GitHub Actions pinned by commit SHA, OpenSSF Scorecard, SLSA provenance |

## Testing strategy

| Layer | What | Where |
|---|---|---|
| Unit (Perl) | Metric math, privacy thresholds, config validation, crypto format | Plain `prove`, no Koha DB |
| DB-dependent (Perl) | Real SQL against Koha schema with generated data (`t::lib::TestBuilder`) | KTD |
| API | OpenAPI contract, permissions (403 for non-staff), CSRF on unsafe methods | KTD + `Test::Mojo` |
| Frontend unit | World state reducers, 2D view rendering, i18n completeness | Vitest |
| E2E | Login → tool page → world renders in 3D and 2D; keyboard-only path | Playwright |
| Accessibility | axe-core: zero serious/critical violations | Playwright |
| Performance | `/world` against a seeded DB with 1 M statistics rows | Nightly CI job |

## Versioning and releases

- Semantic Versioning. Plugin `$VERSION` is the single source of truth, `package.json` is synced by script.
- Releases are built from tags only, reproducibly, signed twice (Sigstore + ML-DSA-65), with SBOM and provenance.
- Conventional Commits for readable history and automatic changelog drafts.

## Review

- Every pull request needs one approving review that is not the author's (once there are two maintainers; until then, a written self-review checklist in the PR).
- Changes in `Privacy`, `Crypto`, `openapi.json` permissions or retention need the "privacy-review" label and a second look.
