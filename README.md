# Bokstaden — a game layer for Koha

> **Working name.** "Bokstaden" (Swedish: *the book town*). Check name availability (EUIPO, PRV, GitHub, CPAN) before the first public release — see [docs/en/06-privacy-and-legal.md](docs/en/06-privacy-and-legal.md#trademarks-and-naming).

[Svenska](README.sv.md) · **English**

Bokstaden is a free, open-source plugin for the [Koha](https://koha-community.org) integrated library system. It turns everyday library work — checkouts, returns, holds, overdue follow-up, cataloguing, data cleanup — into a living 3D town that the staff build *together*.

Each library branch is a district. Real activity switches the lights on. The hold shelf is the harbour. Data-quality problems show up as fog that the team clears. Quests come from real backlogs, not invented chores.

It is designed for European public libraries from day one: privacy by design, team-level play by default, no external network calls, accessible without 3D, and documented in English and Swedish.

## Try it

A [public demo](https://fly304625.github.io/koha-plugin-bokstaden/) runs the plugin's 3D town in your browser on made-up branches and numbers. No Koha is needed and nothing is sent anywhere; reload the page to start over.

## Status

Pre-alpha. This repository currently contains the project foundation: documentation, architecture decisions, legal and privacy templates, a plugin skeleton and the CI pipeline. See the [roadmap](docs/en/08-roadmap.md).

## Principles

1. **Team first.** The default mode has no per-person data at all. Individual views are opt-in, self-only, and require the library to confirm its own legal checks.
2. **Read-only and minimal.** The plugin reads aggregates from Koha. It never reads titles, patron identities or loan histories in staff mode.
3. **Nothing leaves the server.** No CDNs, no telemetry, no web fonts from third parties, no "phone home".
4. **Accessible by default.** A full 2D/text view, keyboard control and reduced-motion support are part of the core, not an add-on.
5. **Crypto-agile and quantum-aware.** Where cryptography is used, algorithms are versioned and swappable; release artefacts carry a post-quantum signature next to the classical one.
6. **Quality is a feature.** Strict linting, tests in real Koha (koha-testing-docker), signed releases, SBOM, reproducible builds.

## Documentation

| Topic | English | Svenska |
|---|---|---|
| Vision | [01-vision](docs/en/01-vision.md) | [01-vision](docs/sv/01-vision.md) |
| Game design | [02-game-design](docs/en/02-game-design.md) | [02-speldesign](docs/sv/02-speldesign.md) |
| Architecture | [03-architecture](docs/en/03-architecture.md) | [03-arkitektur](docs/sv/03-arkitektur.md) |
| Security | [04-security](docs/en/04-security.md) | [04-sakerhet](docs/sv/04-sakerhet.md) |
| Cryptography & PQC | [05-cryptography](docs/en/05-cryptography.md) | [05-kryptografi](docs/sv/05-kryptografi.md) |
| Privacy & legal | [06-privacy-and-legal](docs/en/06-privacy-and-legal.md) | [06-integritet-och-juridik](docs/sv/06-integritet-och-juridik.md) |
| Quality | [07-quality](docs/en/07-quality.md) | [07-kvalitet](docs/sv/07-kvalitet.md) |
| Roadmap | [08-roadmap](docs/en/08-roadmap.md) | [08-fardplan](docs/sv/08-fardplan.md) |
| Ideas | [09-ideas](docs/en/09-ideas.md) | [09-ideer](docs/sv/09-ideer.md) |
| Templates for libraries | [templates](docs/en/templates.md) | [mallar](docs/sv/mallar.md) |
| Decisions (ADR) | [docs/adr](docs/adr/) | [docs/adr](docs/adr/) |

## Installing (once released)

1. Enable plugins in `koha-conf.xml` (`<enable_plugins>1</enable_plugins>`) and the `UseKohaPlugins` system preference.
2. Download the `.kpz` from the GitHub release and **verify its signatures** (see [docs/en/05-cryptography.md](docs/en/05-cryptography.md#verifying-a-release)).
3. Upload it under *Administration → Manage plugins*.
4. Read the [templates for libraries](docs/en/templates.md) before enabling anything beyond team mode.

Supported Koha versions: the versions maintained by the Koha community at release time (currently 24.11 and newer). The CI matrix is the source of truth.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: [SECURITY.md](SECURITY.md) — please do not open public issues for vulnerabilities.

## Licence

GPL-3.0-or-later, the same as Koha. See [LICENSE](LICENSE). Third-party components and their licences are listed in the SBOM attached to every release.

"Koha" is used descriptively under the [Koha Trademark Usage Policy](https://koha-community.org/?p=3144). Bokstaden is a community plugin and is not an official Koha product.
