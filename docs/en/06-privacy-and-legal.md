# 6. Privacy and legal

> **Not legal advice.** This document records the project's analysis and design choices. Every library that installs Bokstaden is responsible for its own legal assessment. Templates are in [templates.md](templates.md).

## Roles

| Party | Role |
|---|---|
| The library (municipality, university, …) | Data **controller** for everything processed in its Koha |
| The Bokstaden project | Software author. Processes **no** personal data: no hosting, no telemetry, no support access by default. Therefore **not** a processor |
| A company offering paid hosting/support of Bokstaden | Possibly a processor under its own contract with the library — outside this project |

## Licensing

- **GPL-3.0-or-later**, same as Koha. The plugin loads Koha's Perl modules, so a GPL-compatible licence is required in practice.
- Every file carries an SPDX header; the repository is [REUSE](https://reuse.software)-compliant (checked in CI).
- Dependencies must be GPL-3.0-compatible (MIT, BSD, Apache-2.0, LGPL, OFL for fonts). Licences are checked by hand when a dependency is added; an automated check on an SBOM is planned.
- Contributions are accepted under the **Developer Certificate of Origin** (`Signed-off-by`), no CLA.
- AI-assisted contributions are welcome but must be reviewed by a human who can vouch for them under the DCO; generated code must not reproduce third-party code with incompatible licences.

## Trademarks and naming

- "Koha" is a trademark held in trust by Horowhenua Library Trust. Its usage policy allows descriptive use. We use "for Koha"/"a game layer for Koha" and never put "Koha" first in the product name or logo.
- "Bokstaden" (Swedish: *the book town*) is the name of the project. It is not registered as a trademark; the project uses it consistently. A search on 2026-12-17 in TMview (EUIPO and national offices, including the Swedish PRV), GitHub, npm and CPAN found no other use of the name.

## GDPR — staff data

### Team mode (default)

Only branch-level aggregates are read and stored (e.g. "Branch A: 143 checkouts today"). For most branches this is not personal data. **Edge case:** a one-person branch makes branch counts effectively personal. Mitigation: small-number suppression (k = 5) on breakdowns. Planned: a warning on the configuration page when a branch has very few active staff accounts.


The town game (resources, buildings, tasks, storms, thanks) stores branch codes and counts only: no staff or patron identifier, and for thanks not even the sending branch. The audit trail has no staff identifier. Tasks and storms count real fixes per branch; a count below *k* is never shown, and progress is shown in quarters.

**Thanks without a trace of the sender.** By default the server only counts how many thanks a branch received per day and caps that number (20 a day unless the library sets another). It stores nothing about who thanked: no staff member, no session, no sending branch. The browser remembers which branches it thanked today, so the button is offered once. Someone who opens another browser could thank twice; thanks are cosmetic and give no resources, so the plugin accepts that.

**Optional: one thanks per login session, checked on the server.** A library can switch this on in the configuration. The server then stores a *mark* for each thanks: a keyed hash (HMAC-SHA-256) of the Koha session id and the thanked branch, under a random key that exists for one day only. Neither the session id, the staff member nor the sending branch is stored. When the day changes, the key and all marks of the previous day are deleted, so older thanks cannot be linked to anyone. **Limit:** during the same day, someone with access to the database and to Koha's session table could recompute the marks and find out which branches a given session thanked that day. The configuration page says so next to the choice. Switching back to the default deletes all marks at once.

### Lobby screens

A lobby screen (off by default) shows the town where visitors can see it, so it shows less than the staff page: no numbers on the screen. The plugin sends a screen only what it draws: district names (Koha's branch names), how lit each district is (in quarters), the number of boats (one per 5 holds waiting, at most 6) and how many of them are rusty, dark street lamps (one per 10 overdues, at most 5), thanks lanterns (one per thanks the district got in the last 7 days, at most 12), the buildings and the week's storm. Holds, overdues and light come from the same suppressed branch aggregates as the staff town: a count below *k* shows as mist or not at all. Lanterns are not suppressed, as on the staff page: a thanks goes from one branch team to another and the plugin never stores who sent it. No titles, patrons or staff, no other counts, no tasks or resources.

For each screen the plugin stores its name, its settings, the digest of its secret, the day it was added and when it last asked for the town. Nothing about the people who look at the screen. The screen's page sends no cookies; like any page of the staff interface, it is served by the library's own Koha server.

**Before switching lobby screens on.** A screen shows the state of each branch where the public can see it, for example dark lamps for overdues. Where a branch has only one or two staff, that tells visitors something about named employees, so it is personal data shown in public. Before the first screen: (1) decide the purpose and legal basis; (2) inform the staff (template G in [templates](templates.md)); (3) in Sweden, inform the unions and negotiate under MBL § 11 where the screens change how work is followed up; (4) do a DPIA or record why one is not needed, especially if branches are small; (5) remember that every screen draws every district, even when its camera stays on one; a screen can hide district names, but it cannot leave a branch out.

### Personal mode (opt-in, planned)

Personal mode is not in the plugin yet; it is planned for phase 2. This section is the design it must follow. When enabled, the plugin counts actions per staff member. That is personal data and — in an employment context — can be **monitoring of employees**. Built-in safeguards:

- self-view only; nobody, including administrators, sees another person's counters in the UI;
- pseudonymised storage (HMAC with a key outside the database where possible);
- short retention (90 days default);
- each employee can opt out at any time without consequence;
- a leaderboard is technically locked until an administrator attests that the steps below are done.

### What a Swedish library must do before personal mode (checklist, see templates)

1. **Legal basis and purpose** — usually legitimate interest or public-interest task; consent is weak in employment relationships because of the power imbalance.
2. **DPIA** (GDPR art. 35) — systematic monitoring of employees is a typical trigger in IMY's list; do it before enabling.
3. **Information to staff** (GDPR art. 13).
4. **Co-determination** — under the Swedish Co-determination Act (MBL §§ 11, 19), introducing systems that monitor or follow up employees is normally a matter for information and negotiation with the unions *before* the decision.
5. **Work environment** — Arbetsmiljöverket's rules on organisational and social work environment: gamification must not create stress or unhealthy competition.
6. **Public access to official documents** — data stored in a Swedish public authority's systems can become *allmänna handlingar* under the Freedom of the Press Act. Per-person scores could in principle be requested by the public. Another reason for team mode, short retention and pseudonymisation.

IMY has stated that monitoring aimed at how employees *perform* is normally not acceptable for camera surveillance; the same reasoning is likely to be applied to digital performance tracking. **Recommendation shipped with the plugin: use team mode.**

## Patron data (phase 3, OPAC "reading garden")

- In Sweden, information in library registers about an individual's loans, reservations and IT use is protected by secrecy under the Public Access to Information and Secrecy Act (OSL 40 ch. 3 §). Similar protections exist in other countries.
- Design rules: strictly opt-in; computed only for the logged-in patron; nothing shown to staff or other patrons; no titles in any shared or aggregated output; honours Koha's anonymisation settings (`OPACPrivacy`, patron privacy preference).
- Children: in Sweden the GDPR age for consent to information society services is 13. Under-13 participation must be handled by the library's own process; the feature stays off for patron categories the library marks as children unless explicitly enabled.

## Accessibility law

Public libraries in Sweden are covered by the Act on Accessibility to Digital Public Services (DOS-lagen, implementing EU Directive 2016/2102, technical standard EN 301 549). Staff intranets have partial exemptions, but new intranet/extranet services are expected to comply. Bokstaden targets WCAG 2.2 AA so that no library has to argue about exemptions.

## Third-party requests and IP addresses

Loading fonts or scripts from third-party servers sends the visitor's IP address to them. A German court (LG München, 20 January 2022, 3 O 17493/20) found this unlawful without a legal basis in the Google Fonts case. Bokstaden bundles everything; CI fails on external URLs.

## EU Cyber Resilience Act (CRA)

- Non-monetised free and open-source software developed outside a commercial activity is **outside** the CRA.
- If an organisation supports the project on a sustained basis for commercial use by others, it may become an **open-source software steward** (light obligations; steward reporting from 11 December 2027).
- If anyone **monetises** the plugin itself (paid licences, paid-only features, charging for the product), that party is likely a **manufacturer**, with vulnerability and incident reporting obligations already applying since 11 September 2026 and full obligations from 11 December 2027.
- Project policy: the plugin is never sold; paid services (installation, hosting, custom quests) are offered, if at all, separately by service providers. Regardless of legal status, we already follow CRA-style practices: SECURITY.md, coordinated disclosure, defined support period (each minor version supported until the next minor + 6 months), security updates free of charge.

## Public procurement (information for service providers)

The plugin is free. Paid services around it (installation, hosting, development) sold to Swedish public bodies may fall under the Public Procurement Act (LOU) thresholds; that is a matter for the buyer and the provider, not the project.

## Sources

- Koha Trademark Usage Policy — https://koha-community.org/?p=3144
- OSL 40 kap. 3 § — https://lagen.nu/2009:400
- DOS-lagen (SFS 2018:1937) — https://lagen.nu/2018:1937
- IMY, camera surveillance of employees — https://www.imy.se/en/organisations/camera-surveillance/videosurveillance-of-employees/
- European Commission, CRA and open source — https://digital-strategy.ec.europa.eu/en/policies/cra-open-source
- LG München I, 3 O 17493/20 (Google Fonts)

_Last reviewed: 2026-12-16. Review this document at least once a year and before each major release._
