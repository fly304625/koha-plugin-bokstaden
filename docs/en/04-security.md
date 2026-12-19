# 4. Security

Target: **OWASP ASVS 5.0 Level 2** for the plugin's own code, plus Koha's coding guidelines.

## Threat model (STRIDE, summary)

| Threat | Example | Mitigation |
|---|---|---|
| **S**poofing | Unauthenticated access to `/world` | Koha session auth; `x-koha-authorization` on every route but one: `GET /display` for lobby screens, which checks a per-screen secret instead (see [Lobby screens](#lobby-screens)) |
| **T**ampering | Forged POST changes configuration | Koha CSRF (`cud-` ops + token); configuration requires `plugins: configure`; strict input validation |
| **R**epudiation | What changed in the town, and when? | Game actions write a plugin audit row with a timestamp and no staff id. Planned with personal mode: an audit row for enabling it and for the administrator attestation |
| **I**nformation disclosure | Re-identifying a staff member or patron from small counts | Team mode stores no per-person data; small-number suppression (k = 5 by default) for any breakdown; no titles or patron ids ever leave the DB |
| **I**nformation disclosure | Third-party requests leak IP addresses | No CDNs or external fonts; CSP-ready bundle; CI test fails on any absolute external URL in the bundle |
| **D**enial of service | Expensive aggregation on every request | 60 s cache, shared by staff pages and lobby screens; bounded date ranges; indexed columns; one recomputation per minute. `GET /display` builds nothing until the secret is known |
| **E**levation of privilege | SQL injection via quest packs | Quest packs contain no SQL; metrics are code with placeholders only; JSON schema validation of packs |
| Supply chain | Compromised npm/CPAN dependency | Lockfile, `npm ci --ignore-scripts`, gitleaks and CodeQL in CI, ML-DSA-65 release signature, CycloneDX SBOM, GitHub Actions pinned by commit SHA. Planned: Renovate (configured, not yet active), OSV-Scanner |

## Secure defaults

| Setting | Default |
|---|---|
| Mode | Team (no personal data) |
| Personal mode | Off (not implemented yet; the setting cannot be switched on) |
| Leaderboard | Does not exist |
| Small-number threshold k | 5 |
| Retention of daily aggregates | 400 days |
| Retention of personal counters | 90 days (for the planned personal mode) |
| External network access | None (no setting exists to enable it in phases 1–2) |
| Lobby screens | Off |

## Coding rules (enforced in review and CI)

1. SQL only with placeholders; prefer `Koha::Objects`/DBIx::Class. Table names only from `get_qualified_table_name`.
2. All Template Toolkit output filtered (`| html`, `| uri`, `| $raw` only with a written justification).
3. Frontend writes text with `textContent`, never `innerHTML` with data.
4. No `eval` of strings, no `system`/backticks, no file paths from user input.
5. Every endpoint declares its permission in `openapi.json`; a CI test fails if a route lacks `x-koha-authorization`. The only exception is `GET /display`, named in that test, which must answer `404` to anything but a valid screen secret.
6. Errors return generic messages to the client; details go to the Koha log without personal data.

## Lobby screens

A lobby screen shows the town without a staff login, so it is the one part of the plugin that anyone who can reach the Koha staff interface could call. It is built so that this exposes as little as possible:

- **Off by default.** The library switches lobby screens on in the configuration (`plugins: configure` permission). While they are off, `GET /display` answers `404` to everyone.
- **One secret per screen.** Each screen gets 32 random bytes from the OS CSPRNG, shown once as part of its link (`…/display.html#t=<secret>`). The plugin stores only the SHA-256 digest (`v1.sha256:<hex>`), so the database alone gives no working link. A new link or removing the screen makes the old link stop working at once.
- **The secret stays out of logs.** It is in the URL fragment, which browsers never send to a server or in a `Referer`. The page sends it only in the `X-Bokstaden-Display` header, with `credentials: 'omit'`, so a Koha session in the same browser is never used. The page sets `no-referrer` and a strict Content Security Policy.
- **Nothing to guess.** Lobby screens off, a missing or malformed secret, and an unknown secret all get the same `404`. With 256 random bits, guessing is not feasible.
- **Nothing from the caller is stored.** The route answers `GET` only. It writes the screen's *last seen* time (at most every ten minutes). When the town is not in the cache, building it does what the first staff visit of the day does: it moves the game to today (yesterday's income, today's tasks, the week's storm). A caller cannot choose or change any of this, so there is nothing for CSRF to forge.
- **A picture, not data.** The answer is built from an allow list (`Bokstaden::Display`), and the OpenAPI response schema forbids any other field: district names, light in quarters, number of boats, dark lamps and lanterns, buildings and the storm. No other counts, no tasks, resources or viewer data. See [privacy](06-privacy-and-legal.md#lobby-screens).
- **Same load as one staff member.** The answer comes from the same cache as `/world`, so any number of screens cause at most one recomputation per interval.
- **Audit.** Adding, changing, re-linking and removing a screen write an audit row, without a staff id.

Anyone who has a screen's link sees that screen's picture. Treat the link like a key to a notice board: if it leaks, make a new link.

## Content Security Policy

The Koha staff interface itself still contains inline scripts, so a plugin page cannot impose a strict policy on its own. Instead the frontend is **CSP-ready**: no inline scripts, no `eval`, no external origins, styles and scripts only from the plugin's own path. It therefore keeps working when the library (or a future Koha version) sets a strict policy for the staff interface, for example:
`default-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'`.
CI checks the bundle for external URLs.

## Release integrity

- Reproducible `.kpz` build (fixed timestamps, sorted entries) and a SHA-256 checksum on every release.
- ML-DSA-65 (post-quantum) signature, since 0.0.6. See [05-cryptography](05-cryptography.md).
- Sigstore signature (classical, keyless), CycloneDX SBOM and build provenance attestation, made by the release workflow, since 0.0.7.

## Vulnerability handling

See [SECURITY.md](../../SECURITY.md): private reporting via GitHub Security Advisories, acknowledgement within 3 working days, fix target 30 days for high/critical, coordinated disclosure, CVE through GitHub. This process is also designed to satisfy the EU Cyber Resilience Act if the project's legal status ever changes (see [06-privacy-and-legal](06-privacy-and-legal.md#eu-cyber-resilience-act-cra)).

## Security review checklist (per release)

- [ ] Threat model updated for new features
- [ ] CodeQL (JS/TS) and gitleaks clean or triaged
- [ ] Every route has `x-koha-authorization`, except `GET /display`, which answers `404` without a valid screen secret
- [ ] No external URLs in the bundle
- [ ] Retention purge tested
- [ ] Small-number suppression tested with edge cases (0, k-1, k)
- [ ] Checksum and ML-DSA-65 signature verified from a clean machine
