# ADR-0001: Ship as a Koha plugin with a bundled frontend

- Status: Accepted
- Date: 2026-12-16

## Context (EN)

The game needs Koha data and must be installable by any library without changes to Koha core. Options: (a) Koha plugin, (b) separate web application reading the Koha REST API, (c) patch to Koha core.

## Decision (EN)

Ship as a Koha plugin (`.kpz`) using the `tool`, `configure`, `api_routes`, `static_routes` and `cronjob_nightly` hooks. The frontend (TypeScript, three.js) is built with Vite and bundled inside the plugin; it talks only to the plugin's own REST endpoints.

## Consequences (EN)

- One-click install/uninstall, authentication and permissions come from Koha.
- No extra server or credentials to manage, nothing leaves the library's server.
- We depend on the stability of the Koha plugin API; CI tests every supported Koha version.

## Kontext (SV)

Spelet behöver data från Koha och ska kunna installeras av alla bibliotek utan ändringar i Kohas kärna. Alternativ: (a) Koha-plugin, (b) separat webbapplikation som läser Kohas REST-API, (c) ändring i Kohas kärna.

## Beslut (SV)

Leverera som Koha-plugin (`.kpz`) med krokarna `tool`, `configure`, `api_routes`, `static_routes` och `cronjob_nightly`. Gränssnittet (TypeScript, three.js) byggs med Vite och paketeras i pluginen; det kommunicerar bara med pluginens egna REST-ändpunkter.

## Konsekvenser (SV)

- Installation och avinstallation med ett klick; inloggning och behörigheter kommer från Koha.
- Ingen extra server eller inloggningsuppgifter, inget lämnar bibliotekets server.
- Vi är beroende av Kohas plugin-API; CI testar alla Koha-versioner som stöds.
