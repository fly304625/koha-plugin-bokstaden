# 3. Arkitektur

## Översikt

```mermaid
flowchart LR
  subgraph Browser["Personalens webbläsare"]
    UI3D["3D-stad (three.js, WebGL)"]
    UI2D["2D-/textvy (HTML, ARIA)"]
    Store["Världsläge (TypeScript)"]
    UI3D --- Store --- UI2D
  end
  subgraph Koha["Koha-server"]
    Tool["Pluginens verktygssida (Template Toolkit)"]
    Static["static_routes: paketerad JS/CSS/resurser"]
    API["api_routes: /api/v1/contrib/bokstaden/*"]
    Svc["Service::World (aggregering)"]
    Priv["Privacy (tröskelvärden, HMAC-pseudonymer)"]
    Cache["Koha::Caches (60 s)"]
    DB[("Kohas databas: endast läsfrågor\n+ pluginens tabeller")]
    Cron["cronjob_nightly: gallring"]
  end
  Tool --> Static
  Store -- "GET /world (JSON)" --> API --> Svc --> Cache
  Svc --> Priv
  Svc --> DB
  Cron --> DB
```

## Komponenter

| Komponent | Ansvar | Kommentar |
|---|---|---|
| `Bokstaden.pm` | Pluginens ingång: metadata, `install`/`upgrade`/`uninstall`, `tool`, `configure`, `api_routes`, `api_namespace`, `static_routes`, `cronjob_nightly` | Tunn; ingen affärslogik |
| `Bokstaden::Controller::World` | REST-kontroller (Mojolicious + OpenAPI) | Validerar indata, anropar tjänsten, returnerar JSON |
| `Bokstaden::Service::World` | Bygger världsmodellen från aggregat | Rena funktioner där det går; databaskopplingen injiceras för testbarhet |
| `Bokstaden::Metrics::*` | En modul per mätvärde (väntande reservationer, försenade lån, aktivitet …) | Returnerar antal per filial; granskad SQL med platshållare |
| `Bokstaden::Privacy` | Undertryckning av små tal, HMAC-pseudonymer, gallringsregler | Enda modulen som får hantera personalens identiteter |
| `Bokstaden::Config` | Typad, validerad konfiguration med säkra standardvärden | Lagras via `store_data`/`retrieve_data` |
| Gränssnitt (`frontend/`) | TypeScript, three.js, Vite | Byggresultatet kopieras in i pluginpaketet; inga externa anrop |

## Integration med Koha

- **Verktygssida**: `plugins/run.pl?class=…&method=tool` visar en minimal sida som laddar det paketerade gränssnittet från `static_routes`.
- **REST-API**: `api_routes` + `api_namespace = 'bokstaden'` → `/api/v1/contrib/bokstaden/world`. Behörighet via `x-koha-authorization` (åtkomst till personalgränssnittet: `catalogue`). Konfigurationsändpunkter kräver behörigheten `plugins: configure`.
- **CSRF**: alla formulär som ändrar läge använder `op=cud-…` och `[% INCLUDE 'csrf-token.inc' %]`; pluginets skrivande REST-vägar kontrollerar sessionens CSRF-token själva, eftersom Kohas REST-API inte gör det (se API nedan).
- **Nattjobb**: `cronjob_nightly` gallrar data som är äldre än den konfigurerade lagringstiden.

## Datamodell (pluginens tabeller)

Alla tabeller skapas med `get_qualified_table_name()` och tas bort vid avinstallation. Koha lägger till pluginets prefix, så `daily` blir `koha_plugin_bokstaden_daily`. Tabeller från förhandsversionerna 0.0.1 (`..._bokstaden_bokstaden_daily`) byter namn vid uppgradering, och deras data behålls.

| Tabell | Syfte | Personuppgifter? |
|---|---|---|
| `daily` | Aggregat per filial och dag (endast antal) | Nej (filialnivå; små tal undertrycks i utdata) |
| `quest_state` | Uppdragsframsteg per filial/lag | Nej |
| `town` | Kosmetiska förbättringar, upplåsta monument | Nej |
| `wallet` | Lagets mynt per filial: summor intjänade och använda | Nej |
| `decor` | Utsmyckningar per filial och tomt | Nej |
| `thanks` | Mottagna tack per filial och dag; avsändaren sparas inte | Nej |
| `player` | **Endast personligt läge**: HMAC-pseudonym, räknare, samtyckesflagga | Ja (pseudonymt) — skapas först när personligt läge aktiveras |

## API (v1)

| Metod | Sökväg | Behörighet | Syfte |
|---|---|---|---|
| GET | `/world` | `catalogue` | Aktuell stad: stadsdelar, mätvärden, uppdrag, kosmetiskt läge |
| POST | `/decor` | `catalogue` | Bygg en utsmyckning i kvarteret för den filial du är inloggad på, betald med lagets mynt |
| DELETE | `/decor/{slot}` | `catalogue` | Töm en tomt i det egna kvarteret (inga mynt tillbaka) |
| POST | `/thanks` | `catalogue` | Tacka ett annat filiallag; avsändaren sparas inte |
| GET | `/quests` | `catalogue` | Aktiva uppdrag med framsteg |
| GET | `/me` | `catalogue` | Endast personligt läge: egna framsteg (404 när avstängt) |
| PUT | `/me/preferences` | `catalogue` | Endast personligt läge: tema, reducerad rörelse, avregistrering |

OpenAPI-dokumentet (`openapi.json`) är kontraktet och valideras i CI.

## Prestandabudget

| Post | Budget |
|---|---|
| `GET /world` p95 (utan cache, 1 M rader i `statistics`) | < 300 ms |
| `GET /world` p95 (med cache) | < 20 ms |
| JS-paket (gzip) | < 400 KB |
| Bildfrekvens på integrerad grafik | ≥ 30 fps, automatisk kvalitetssänkning under det |
| Databaslast | Aggregeringsfrågor begränsade med datumintervall och indexerade kolumner; högst en omberäkning per minut och instans |

## Kompatibilitet

- Koha: de versioner gemenskapen underhåller vid releasetillfället (CI-matris: `main`, `stable`, `oldstable` samt den äldsta som stöds).
- Perl: det som de stödda Koha-versionerna levererar; inga XS-beroenden utöver dem Koha redan kräver.
- Webbläsare: de två senaste versionerna av Firefox, Chrome/Edge, Safari. WebGL 2 för 3D; smidig återgång till 2D.
