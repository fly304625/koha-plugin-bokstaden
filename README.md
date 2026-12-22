# Bokstaden — a game layer for Koha

**English** · [Svenska](README.sv.md) · [Українська](README.uk.md)

Bokstaden is a free, open-source plugin for the [Koha](https://koha-community.org) integrated library system. It turns everyday library work — checkouts, returns, holds, overdue follow-up, cataloguing, data cleanup — into a living 3D town that the staff build *together*.

Each library branch is a district. Real activity switches the lights on. The hold shelf is the harbour. Data-quality problems show up as fog that the team clears. Quests come from real backlogs, not invented chores.

It is designed for European public libraries from day one: privacy by design, team-level play by default, no external network calls, accessible without 3D, and documented in English, Swedish and Ukrainian.

## Try it

A [public demo](https://fly304625.github.io/koha-plugin-bokstaden/) runs the game in your browser on made-up branches and numbers. No Koha is needed and nothing is sent anywhere; "Koha" there is only a stand-in, and an "End the day" button lets you play a week in a few minutes. Reload the page to start over.

## What it looks like

The screenshots use made-up branches and numbers.

| Town | Caravan across the dunes |
|---|---|
| ![Town world: a floating island with five districts, rivers with boats, the storm card and today's tasks with "Open in Koha" buttons](docs/images/world-city.jpg) | ![Caravan across the dunes: oasis libraries with domed houses on an amber planet, with the same storm and tasks](docs/images/world-dunes.jpg) |
| **Undersea expedition** | **Sky islands** |
| ![Undersea expedition: dome stations on the ocean floor with submarines between them](docs/images/world-deep.jpg) | ![Sky islands: each branch on its own floating island, with airships between them](docs/images/world-sky.jpg) |

| District and links into Koha | Week report |
|---|---|
| ![District card of the own branch: holds, overdues and items in transit, buttons that open the matching Koha pages, and the lamp street to build](docs/images/en/district.jpg) | ![Week report after a storm held back: a rare fountain for every branch and the first chapter of the story](docs/images/en/storm.jpg) |
| **Text view** | |
| ![Text view with the same information as the 3D town: counts, resources, plots and today's tasks, one card per branch](docs/images/en/text.jpg) | |

## Languages

The game speaks the language of the Koha staff interface, falling back to English. English, Swedish and Ukrainian are reviewed by the maintainers. German, Spanish, French, Dutch, Polish, Portuguese (Brazil and Portugal), Finnish, Arabic, Persian, Hindi and Traditional Chinese, the languages most translated in Koha itself, are **drafts that no native speaker has reviewed yet**; Arabic and Persian are shown right to left. If you speak one of them, corrections are very welcome: see [Contributing](CONTRIBUTING.md#translations-of-the-interface). The documentation stays in English, Swedish and Ukrainian.

## Status

Pre-alpha (0.0.10). The town game works in Koha: four worlds, resources from yesterday's real work, daily tasks that open the right Koha pages, buildings, a weekly storm the whole library holds back together, and story chapters, plus a full text view. Lobby screens (off by default) show the town full screen without a login: a picture only, no numbers. See the [game design](docs/en/02-game-design.md) and the [roadmap](docs/en/08-roadmap.md).

## Principles

1. **Team first.** The default mode has no per-person data at all. Individual views are opt-in, self-only, and require the library to confirm its own legal checks.
2. **Read-only and minimal.** The plugin reads aggregates from Koha. It never reads titles, patron identities or loan histories in staff mode.
3. **Nothing leaves the server.** No CDNs, no telemetry, no web fonts from third parties, no "phone home".
4. **Accessible by default.** A full 2D/text view, keyboard control and reduced-motion support are part of the core, not an add-on.
5. **Crypto-agile and quantum-aware.** Where cryptography is used, algorithms are versioned and swappable; releases carry a post-quantum signature (ML-DSA-65, since 0.0.6).
6. **Quality is a feature.** Strict linting, tests in real Koha (koha-testing-docker), reproducible builds, signed releases.

## Documentation

| Topic | English | Svenska | Українська |
|---|---|---|---|
| Vision | [01-vision](docs/en/01-vision.md) | [01-vision](docs/sv/01-vision.md) | [01-vision](docs/uk/01-vision.md) |
| Game design | [02-game-design](docs/en/02-game-design.md) | [02-speldesign](docs/sv/02-speldesign.md) | [02-game-design](docs/uk/02-game-design.md) |
| Architecture | [03-architecture](docs/en/03-architecture.md) | [03-arkitektur](docs/sv/03-arkitektur.md) | [03-architecture](docs/uk/03-architecture.md) |
| Security | [04-security](docs/en/04-security.md) | [04-sakerhet](docs/sv/04-sakerhet.md) | [04-security](docs/uk/04-security.md) |
| Cryptography & PQC | [05-cryptography](docs/en/05-cryptography.md) | [05-kryptografi](docs/sv/05-kryptografi.md) | [05-cryptography](docs/uk/05-cryptography.md) |
| Privacy & legal | [06-privacy-and-legal](docs/en/06-privacy-and-legal.md) | [06-integritet-och-juridik](docs/sv/06-integritet-och-juridik.md) | [06-privacy-and-legal](docs/uk/06-privacy-and-legal.md) |
| Quality | [07-quality](docs/en/07-quality.md) | [07-kvalitet](docs/sv/07-kvalitet.md) | [07-quality](docs/uk/07-quality.md) |
| Roadmap | [08-roadmap](docs/en/08-roadmap.md) | [08-fardplan](docs/sv/08-fardplan.md) | [08-roadmap](docs/uk/08-roadmap.md) |
| Ideas | [09-ideas](docs/en/09-ideas.md) | [09-ideer](docs/sv/09-ideer.md) | [09-ideas](docs/uk/09-ideas.md) |
| Templates for libraries | [templates](docs/en/templates.md) | [mallar](docs/sv/mallar.md) | [шаблони](docs/uk/templates.md) |
| Decisions (ADR) | [docs/adr](docs/adr/) | [docs/adr](docs/adr/) | [docs/adr](docs/adr/) |

## Installing

1. Enable plugins in `koha-conf.xml` (`<enable_plugins>1</enable_plugins>`) and the `UseKohaPlugins` system preference.
2. Download the `.kpz` from the [GitHub releases](https://github.com/fly304625/koha-plugin-bokstaden/releases) and **verify it** (see [docs/en/05-cryptography.md](docs/en/05-cryptography.md#verifying-a-release)).
3. Upload it under *Administration → Manage plugins*. If you have 0.0.6 or earlier installed, it was published under another class name: the new version takes over its tables and settings and disables it, and you can then uninstall the old one.
4. Read the [templates for libraries](docs/en/templates.md) before enabling anything beyond team mode.

Supported Koha versions: the versions maintained by the Koha community at release time. The CI matrix (`main`, `stable`, `oldstable`) is the source of truth.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: [SECURITY.md](SECURITY.md) — please do not open public issues for vulnerabilities.

## Licence

GPL-3.0-or-later, the same as Koha. See [LICENSE](LICENSE). Third-party components are listed in `frontend/package-lock.json`; an SBOM with their licences on every release is planned.

"Koha" is used descriptively under the [Koha Trademark Usage Policy](https://koha-community.org/?p=3144). Bokstaden is a community plugin and is not an official Koha product.
