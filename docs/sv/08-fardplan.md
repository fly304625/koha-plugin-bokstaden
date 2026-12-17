# 8. Färdplan

Uppskattningarna förutsätter en utvecklare på deltid; de är planeringsstöd, inte löften.

## Fas 0 — Grund (2–3 veckor)

- Förråd, licens, REUSE, styrning, dokumentation på engelska, svenska och ukrainska, ADR:er
- CI: lint, enhetstester, KTD-matris, REUSE, kontroll av dokumentationsparitet, SBOM
- Plugin-skelettet installeras och avinstalleras rent, visar en "hej stad"-sida och `/world` med statiska data
- Namnkontroll (EUIPO, PRV, GitHub, CPAN, npm)

**Klart när:** en `.kpz` som byggts i CI kan installeras i KTD för alla Koha-versioner som stöds. Lokal kontroll: `scripts/ktd-smoke.sh` (`KOHA_VERSION=25.11 scripts/ktd-smoke.sh` för en stabil version).

## Fas 1 — MVP: lagets stad (6–8 veckor)

- Mätvärden: aktivitet per filial och dag, väntande reservationer (+ ålder), försenade lån
- Stadsspelet (i 0.0.4): resurser från verkligt arbete, 4 slags dagliga uppdrag med länkar in i Koha, byggnader, ett gemensamt rådhus, veckostormar med mjuka insatser, säsonger och kapitel i berättelsen
- 3D-stad i fyra världar + fullständig 2D-/textvy, tangentbordsstyrning, reducerad rörelse
- Konfigurationssida med säkra standardvärden; gallring via `cronjob_nightly`
- Språk: en, sv, uk; utkast för granskning av modersmålstalare: `de`, `es`, `fr`, `nl`, `pl`, `pt-BR`, `pt-PT`, `fi`, `ar`, `fa`, `hi`, `zh-Hant`
- Säkerhetsgranskning, tillgänglighetsgranskning, prestandatest
- **v0.1.0**, signerad

**Klart när:** ett pilotbibliotek har använt pluginen i en månad och personalens företrädare har lämnat återkoppling.

## Fas 2 — Djup (8–10 veckor)

- Mätvärden för datakvalitet och "dimma" (poster utan ISBN, exemplar utan hyllsignum, dubbletter …)
- Uppdragspaket (JSON, schemavaliderade, utan SQL) och gränssnitt för import/export
- Introduktionsuppdrag för nyanställda
- Personligt självvyläge med alla skydd och mallar
- Fler berättelsesäsonger för de fyra världarna (egna texter eller fria klassiker)
- Weblate för översättningar
- **v0.5.0**

## Fas 3 — Bortom personalgränssnittet

- "Lästrädgård" i OPAC för låntagare (frivillig, privat)
- Federation: vänskapliga utmaningar mellan bibliotek med signerade, aggregerade, icke-personliga data (hybrida kvantsäkra signaturer)
- Uppdrags-API för andra plugins
- **v1.0.0** med definierad supportperiod

## Fas 4 — Gemenskap

- Listning i Kohas plugin-förråd, presentation på koha-devel och Koha-wikin
- Föredrag/demo på KohaCon eller en regional Koha-användarträff
- Undervisningspaket för biblioteks- och informationsvetenskapliga utbildningar
