# 4. Security

Target: **OWASP ASVS 5.0 Level 2** for the plugin's own code, plus Koha's coding guidelines.

## Threat model (STRIDE, summary)

| Threat | Example | Mitigation |
|---|---|---|
| **S**poofing | Unauthenticated access to `/world` | Koha session auth; `x-koha-authorization` on every route; no anonymous endpoints |
| **T**ampering | Forged POST changes configuration | Koha CSRF (`cud-` ops + token); configuration requires `plugins: configure`; strict input validation |
| **R**epudiation | Who enabled personal mode? | Config changes logged via Koha `action_logs` (module `PLUGINS` where available) + plugin audit row with staff id and timestamp |
| **I**nformation disclosure | Re-identifying a staff member or patron from small counts | Team mode stores no per-person data; small-number suppression (k = 5 by default) for any breakdown; no titles or patron ids ever leave the DB |
| **I**nformation disclosure | Third-party requests leak IP addresses | No CDNs or external fonts; CSP-ready bundle; CI test fails on any absolute external URL in the bundle |
| **D**enial of service | Expensive aggregation on every request | 60 s cache; bounded date ranges; indexed columns; one recomputation per minute |
| **E**levation of privilege | SQL injection via quest packs | Quest packs contain no SQL; metrics are code with placeholders only; JSON schema validation of packs |
| Supply chain | Compromised npm/CPAN dependency | Lockfiles, `npm ci --ignore-scripts`, pinned GitHub Actions by SHA, Dependabot/Renovate, OSV-Scanner, SBOM, signed releases |

## Secure defaults

| Setting | Default |
|---|---|
| Mode | Team (no personal data) |
| Personal mode | Off |
| Leaderboard | Off and locked |
| Small-number threshold k | 5 |
| Retention of daily aggregates | 400 days |
| Retention of personal counters | 90 days |
| External network access | None (no setting exists to enable it in phases 1–2) |

## Coding rules (enforced in review and CI)

1. SQL only with placeholders; prefer `Koha::Objects`/DBIx::Class. Table names only from `get_qualified_table_name`.
2. All Template Toolkit output filtered (`| html`, `| uri`, `| $raw` only with a written justification).
3. Frontend writes text with `textContent`, never `innerHTML` with data.
4. No `eval` of strings, no `system`/backticks, no file paths from user input.
5. Every endpoint declares its permission in `openapi.json`; a CI test fails if a route lacks `x-koha-authorization`.
6. Errors return generic messages to the client; details go to the Koha log without personal data.

## Content Security Policy

The Koha staff interface itself still contains inline scripts, so a plugin page cannot impose a strict policy on its own. Instead the frontend is **CSP-ready**: no inline scripts, no `eval`, no external origins, styles and scripts only from the plugin's own path. It therefore keeps working when the library (or a future Koha version) sets a strict policy for the staff interface, for example:
`default-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'`.
CI checks the bundle for external URLs.

## Release integrity

- Reproducible `.kpz` build (fixed timestamps, sorted entries).
- SBOM (CycloneDX) attached to each release.
- Build provenance attestation (SLSA level 3 target via GitHub Actions).
- Two independent signatures: Sigstore (classical) **and** ML-DSA-65 (post-quantum). See [05-cryptography](05-cryptography.md).

## Vulnerability handling

See [SECURITY.md](../../SECURITY.md): private reporting via GitHub Security Advisories, acknowledgement within 3 working days, fix target 30 days for high/critical, coordinated disclosure, CVE through GitHub. This process is also designed to satisfy the EU Cyber Resilience Act if the project's legal status ever changes (see [06-privacy-and-legal](06-privacy-and-legal.md#eu-cyber-resilience-act-cra)).

## Security review checklist (per release)

- [ ] Threat model updated for new features
- [ ] Semgrep, CodeQL (JS/TS), gitleaks, OSV-Scanner clean or triaged
- [ ] Every route has `x-koha-authorization`
- [ ] No external URLs in the bundle
- [ ] Retention purge tested
- [ ] Small-number suppression tested with edge cases (0, k-1, k)
- [ ] Signatures and SBOM produced and verified from a clean machine
