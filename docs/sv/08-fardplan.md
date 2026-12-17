# 8. Färdplan

Uppskattningarna förutsätter en utvecklare på deltid; de är planeringsstöd, inte löften. ✅ markerar det som är klart; allt annat är planerat.

## Fas 0 — Grund (klar)

- ✅ Förråd, licens, REUSE, styrning, dokumentation på engelska, svenska och ukrainska, ADR:er
- ✅ CI: lint, enhetstester, KTD-matris, REUSE, kontroll av dokumentationsparitet, gitleaks, CodeQL
- ✅ Pluginen installeras, uppgraderas och avinstalleras rent
- SBOM och Sigstore-signatur i varje release (releaseflödet skapar dem; releaserna till och med 0.0.6 har dem ännu inte)

**Klart när:** en `.kpz` som byggts i CI kan installeras i KTD för alla Koha-versioner som stöds. Lokal kontroll: `scripts/ktd-smoke.sh` (`KOHA_VERSION=25.11 scripts/ktd-smoke.sh` för en stabil version).

## Fas 1 — MVP: lagets stad (pågår)

- ✅ Mätvärden: aktivitet per filial och dag, väntande reservationer (+ ålder), försenade lån, reservationer att plocka, exemplar under transport
- ✅ Stadsspelet (sedan 0.0.4): resurser från verkligt arbete, 4 slags dagliga uppdrag med länkar in i Koha, byggnader, ett gemensamt rådhus, veckostormar med mjuka insatser, säsonger och kapitel i berättelsen
- ✅ 3D-stad i fyra världar + fullständig 2D-/textvy, tangentbordsstyrning, reducerad rörelse
- ✅ Konfigurationssida med säkra standardvärden; gallring via `cronjob_nightly`
- ✅ Språk: en, sv, uk; utkast för granskning av modersmålstalare (0.0.6): `de`, `es`, `fr`, `nl`, `pl`, `pt-BR`, `pt-PT`, `fi`, `ar`, `fa`, `hi`, `zh-Hant`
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
