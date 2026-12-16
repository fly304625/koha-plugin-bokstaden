# Security policy / Säkerhetspolicy

## English

### Reporting a vulnerability

Please **do not** open a public issue. Report privately through GitHub: *Security → Report a vulnerability* in this repository (GitHub Security Advisories). If that is not possible, open an issue that asks for a private contact, without any details of the problem.

Include: affected version, Koha version, steps to reproduce, impact. Do not include real patron or staff data.

### What to expect

| Step | Target |
|---|---|
| Acknowledgement | within 3 working days |
| Initial assessment (severity, CVSS) | within 10 working days |
| Fix for critical/high | within 30 days |
| Fix for medium/low | next regular release |
| Public advisory + CVE | when a fix is available, coordinated with the reporter |

We credit reporters who wish to be credited.

### Supported versions

The latest minor release, and the previous minor release for 6 months after a new one. Security fixes are always free of charge.

### Scope

In scope: the plugin's Perl code, templates, REST routes, frontend bundle, build and release pipeline.
Out of scope: vulnerabilities in Koha itself (report to the [Koha security team](https://koha-community.org)), and library server configuration.

## Svenska

### Rapportera en sårbarhet

Öppna **inte** ett publikt ärende. Rapportera privat via GitHub: *Security → Report a vulnerability* i detta förråd (GitHub Security Advisories). Om det inte går, öppna ett ärende och be om en privat kontakt, utan detaljer om problemet.

Ange: berörd version, Koha-version, steg för att återskapa, konsekvens. Skicka inga verkliga uppgifter om låntagare eller personal.

### Vad du kan förvänta dig

| Steg | Mål |
|---|---|
| Bekräftelse | inom 3 arbetsdagar |
| Första bedömning (allvarlighet, CVSS) | inom 10 arbetsdagar |
| Åtgärd för kritisk/hög | inom 30 dagar |
| Åtgärd för medel/låg | nästa ordinarie release |
| Publik säkerhetsrekommendation + CVE | när en åtgärd finns, i samråd med rapportören |

Vi anger rapportörer som vill bli nämnda.

### Versioner som stöds

Den senaste mindre versionen samt den föregående i 6 månader efter att en ny släppts. Säkerhetsuppdateringar är alltid kostnadsfria.

### Omfattning

Ingår: pluginens Perl-kod, mallar, REST-vägar, gränssnittspaket, bygg- och releaseflöde.
Ingår inte: sårbarheter i Koha självt (rapportera till [Kohas säkerhetsteam](https://koha-community.org)) och bibliotekets serverkonfiguration.
