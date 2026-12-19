# 7. Quality

## Definition of Done

A change is done when:

1. It follows SOLID/KISS/DRY and the existing structure; no workarounds without an ADR.
2. Perl passes `perltidy` (project `.perltidyrc`, aligned with Koha) and `perlcritic` (severity 3, project `.perlcriticrc`).
3. TypeScript passes `tsc --strict`, ESLint and Prettier.
4. Tests exist and pass: unit tests, DB-dependent tests in koha-testing-docker and frontend unit tests. End-to-end tests with an accessibility scan are planned.
5. Planned: coverage is measured and does not drop; `Privacy`, `Crypto` and `Metrics` stay at ≥ 95 % statement coverage.
6. `openapi.json` is valid and every route has `x-koha-authorization`.
7. Documentation is updated **in English, Swedish and Ukrainian** (CI checks that all three trees contain the same numbered chapters).
8. The CHANGELOG has an entry; user-visible strings exist in `en`, `sv`, `uk`.
9. Security checklist items affected by the change are reviewed.

## Tooling

| Area | In use | Planned |
|---|---|---|
| Perl formatting | perltidy (Koha style, 120 columns) | |
| Perl lint | Perl::Critic | |
| Perl tests | Test::More, Test::Exception, `t::lib::TestBuilder` (Koha) | Devel::Cover |
| Koha integration | koha-testing-docker (KTD) in CI: Koha `main`, `stable`, `oldstable` and the oldest supported version (`$MINIMUM_VERSION`) | |
| Frontend | TypeScript (strict), ESLint, Prettier, Vitest | |
| E2E + a11y | | Playwright + axe-core against KTD |
| Static analysis | CodeQL (JS/TS), gitleaks | Semgrep (Perl + TS rules) |
| Dependencies | Lockfile, `npm ci --ignore-scripts` (release tools too); Renovate configured; `THIRD-PARTY-NOTICES.txt` generated from the lockfile and shipped in the `.kpz` | Renovate active, OSV-Scanner, licence check on an SBOM |
| Licensing | REUSE lint; Developer Certificate of Origin check on new commits | |
| Publishing hygiene | A check against the maintainers' private list of words that must never be published (files, paths, commit messages, authors), in CI and as a pre-push hook that also allows pushing only to `main`; the list is kept outside the repository | |
| Supply chain | Reproducible `.kpz`, ML-DSA-65 release signature, Sigstore signature, CycloneDX SBOM (npm and Perl), build provenance attestation; GitHub Actions pinned by commit SHA, workflow permissions per job | OpenSSF Scorecard |

## Testing strategy

| Layer | What | Where |
|---|---|---|
| Unit (Perl) | Metric math, privacy thresholds, config validation, crypto format | Plain `prove`, no Koha DB |
| DB-dependent (Perl) | Real SQL against Koha schema with generated data (`t::lib::TestBuilder`) | KTD |
| API | OpenAPI contract and permissions (unit test); login, permissions, CSRF on every change and the lobby screen's `404`s (`t/db_dependent/routes.t`, `Test::Mojo`) | KTD |
| Frontend unit | World state reducers, 2D view rendering, i18n completeness | Vitest |
| E2E (planned) | Login → tool page → world renders in 3D and 2D; keyboard-only path | Playwright |
| Accessibility (planned) | axe-core: zero serious/critical violations | Playwright |
| Performance (planned) | `/world` against a seeded DB with 1 M statistics rows | Nightly CI job |

## Versioning and releases

- Semantic Versioning. Plugin `$VERSION` is the single source of truth, `package.json` is synced by script.
- Releases are built reproducibly and signed with ML-DSA-65 on the offline signing machine. Since 0.0.7 the release workflow adds a Sigstore signature, an SBOM and a build provenance attestation.
- Commit messages: a short English subject in the imperative, a body that says why.

## Review

- Every pull request needs one approving review that is not the author's (once there are two maintainers; until then, a written self-review checklist in the PR).
- Changes in `Privacy`, `Crypto`, `openapi.json` permissions or retention need the "privacy-review" label and a second look.
