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
    Cron["cronjob_nightly: speldag, gallring"]
  end
  Tool --> Static
  Store -- "GET /world, POST-handlingar (JSON)" --> API --> Svc --> Cache
  Svc --> Priv
  Svc --> DB
  Cron --> DB
```

## Komponenter

| Komponent | Ansvar | Kommentar |
|---|---|---|
| `Bokstaden.pm` | Pluginens ingång: metadata, `install`/`upgrade`/`uninstall`, `tool`, `configure`, `api_routes`, `api_namespace`, `static_routes`, `cronjob_nightly` | Tunn; ingen affärslogik |
| `Bokstaden::Controller::World` | REST-kontroller (Mojolicious + OpenAPI) | Validerar indata, anropar tjänsten, returnerar JSON |
| `Bokstaden::Controller::Display` | REST-kontroller för `GET /display` till entréskärmar | Ingen inloggning för personal; kontrollerar skärmens hemlighet; samma cache som `/world` |
| `Bokstaden::Controller::Game` | REST-kontroller för spelets handlingar och tack | Kontrollerar CSRF, hittar filialen den anställda är inloggad på, översätter avslag till 400/403/409/429 |
| `Bokstaden::Rules` | Spelets regler utan databas: byggnader, inkomst, uppdrag, stormar | Rena funktioner och konstanter; enhetstestade |
| `Bokstaden::Game` | Tillämpar reglerna på pluginens tabeller: speldagen, ögonblicksbilden, handlingarna | En transaktion per handling; villkorade uppdateringar så att resurser aldrig blir negativa |
| `Bokstaden::Store` | Gemensamma hjälpfunktioner för pluginens egna tabeller, även granskningsraden | Tabellnamn bara via `get_qualified_table_name` |
| `Bokstaden::Snapshot` | Nattlig kopia av gårdagens antal per filial till `daily` | Endast antal; idempotent |
| `Bokstaden::Screens` | Entréskärmar: inställningar, hemliga länkar, senast sedd | Lagrar bara SHA-256-sammandraget av skärmens hemlighet |
| `Bokstaden::Display` | Vad en entréskärm får se: staden som den ritas, från en lista över tillåtna fält | Rena funktioner; antal blir saker att rita |
| `Bokstaden::Town` | Tack: antal och tak per filial och dag; valfri regel "en gång per dag" per session | Sparar ingen avsändare; se integritet |
| `Bokstaden::Service::World` | Bygger världsmodellen från aggregat | Rena funktioner där det går; databaskopplingen injiceras för testbarhet |
| `Bokstaden::Metrics` | Mätvärdena: aktivitet, väntande reservationer, försenade lån, reservationer att plocka, exemplar under transport | Returnerar antal per filial; granskad SQL med platshållare |
| `Bokstaden::Privacy` | Undertryckning av små tal | Rena funktioner |
| `Bokstaden::Crypto` | Slumpnycklar, versionerade HMAC-pseudonymer och sammandrag | Används av den valfria kontrollen av tack per session och av länkarna till entréskärmar |
| `Bokstaden::Retention` | Raderar data som är äldre än den inställda lagringstiden | Körs av `cronjob_nightly` |
| `Bokstaden::Config` | Typad, validerad konfiguration med säkra standardvärden | Lagras via `store_data`/`retrieve_data` |
| Gränssnitt (`frontend/`) | TypeScript, three.js, Vite | Byggresultatet kopieras in i pluginpaketet; inga externa anrop |

## Integration med Koha

- **Verktygssida**: `plugins/run.pl?class=…&method=tool` visar en minimal sida som laddar det paketerade gränssnittet från `static_routes`.
- **REST-API**: `api_routes` + `api_namespace = 'bokstaden'` → `/api/v1/contrib/bokstaden/world`. Behörighet via `x-koha-authorization` (åtkomst till personalgränssnittet: `catalogue`). Konfigurationsändpunkter kräver behörigheten `plugins: configure`.
- **Entréskärmar**: `display.html` är en statisk fil i paketet (`/api/v1/contrib/bokstaden/static/assets/display.html`). En skärms länk slutar med `#t=<hemlighet>`; sidan skickar hemligheten till `GET /display` i rubriken `X-Bokstaden-Display`, utan kakor. Den vägen anger ingen `x-koha-authorization`, så Koha släpper igenom den utan inloggning, och pluginen kontrollerar hemligheten själv.
- **CSRF**: alla formulär som ändrar läge använder `op=cud-…` och `[% INCLUDE 'csrf-token.inc' %]`; pluginets skrivande REST-vägar kontrollerar sessionens CSRF-token själva, eftersom Kohas REST-API inte gör det (se API nedan).
- **Nattjobb**: `cronjob_nightly` startar speldagen (inkomst, uppdrag, veckans storm), raderar tidigare dagars tackmärken och gallrar data som är äldre än den konfigurerade lagringstiden.

## Datamodell (pluginens tabeller)

Alla tabeller skapas med `get_qualified_table_name()` och tas bort vid avinstallation. Koha lägger till pluginets prefix, så `daily` blir `koha_plugin_bokstaden_daily`. Tabeller från förhandsversionerna 0.0.1 (`..._bokstaden_bokstaden_daily`) byter namn vid uppgradering, och deras data behålls. Versioner till och med 0.0.6 publicerades under ett annat klassnamn (`Koha::Plugin::Com::<namn>::Bokstaden`); när 0.0.7 installeras tar den över en sådan installation: tabellerna byter namn till de nya med sina data, inställningarna kopieras och den gamla pluginen inaktiveras. Den gamla pluginen kan sedan avinstalleras utan att något går förlorat.

| Tabell | Syfte | Personuppgifter? |
|---|---|---|
| `daily` | Aggregat per filial och dag (endast antal) | Nej (filialnivå; små tal undertrycks i utdata) |
| `town` | Upplåsningar för hela staden | Nej |
| `stock` | Resurser per filiallag (summor), lyktgata, verkstaden använd i dag | Nej |
| `plot` | Tomter per filial: byggplats eller byggnad | Nej |
| `helper` | Filialer som hjälpt till att bygga en gemensam byggnad | Nej |
| `task` | Dagens uppdrag per filial: startvärde, mål, klart | Nej |
| `storm` | En rad per vecka: slag, mål, damm, utfall, belöning, kapitel | Nej |
| `season` | Säsongsnummer, start, stadsnivå, stormar som hållits tillbaka | Nej |
| `thanks` | Mottagna tack per filial och dag; avsändaren sparas inte | Nej |
| `screen` | Entréskärmar (sedan 0.0.8): namn, inställningar, SHA-256-sammandrag av hemligheten, skapad, senast sedd | Nej |
| `thanks_key`, `thanks_mark` | Bara i det valfria tackläget "ett per inloggning": dagens slumpnyckel och nyckelade märken; raderas när dagen byts och töms när läget är av | Nej (se integritet) |
| `player` | **Planerat personligt läge** (fas 2): HMAC-pseudonym, räknare, samtyckesflagga | Ja (pseudonymt). Skapas inte av någon nuvarande version; avinstallationen tar bort den om en gammal förhandsversion lämnat den |

Version 0.0.4 flyttar utsmyckningarna från 0.0.3 till byggda tomter (bänk och blomsterrabatt blir en lästrädgård), gör var tionde mynt till 1 gnista och tar bort `quest_state`, `wallet` och `decor`.

## API (v1)

| Metod | Sökväg | Behörighet | Syfte |
|---|---|---|---|
| GET | `/world` | `catalogue` | Aktuell stad: stadsdelar, mätvärden, uppdrag, kosmetiskt läge |
| GET | `/display` | Ingen: skärmens hemlighet i `X-Bokstaden-Display` | Staden som en entréskärm ritar den, utan antal; `404` när entréskärmar är avstängda eller hemligheten är okänd |
| POST | `/build` | `catalogue` | Bygg på en tomt i det egna kvarteret eller påbörja en gemensam byggnad |
| POST | `/contribute` | `catalogue` | Hjälp till att bygga en gemensam byggnad (rådhuset) |
| POST | `/lamp-street` | `catalogue` | Tänd lyktgatan: en tomt till |
| POST | `/convert` | `catalogue` | Verkstad: 3 av den största resursen till 1 gnista, en gång om dagen |
| POST | `/gift` | `catalogue` | Bro: ge 10 av den största resursen till grannfilialen |
| POST | `/dam` | `catalogue` | Lägg 10 av den största resursen i veckans damm |
| POST | `/storm` | `catalogue` | Fyr: välj vilken av de två förutsagda stormarna staden möter |
| POST | `/thanks` | `catalogue` | Tacka ett annat filiallag, med ett tak per mottagande filial och dag; avsändaren sparas inte |

Planerat med uppdragspaket och personligt läge (fas 2), ännu inte i API:t: `GET /quests`, `GET /me`, `PUT /me/preferences`.

OpenAPI-dokumentet (`openapi.json`) är kontraktet; ett enhetstest kontrollerar att det går att läsa och att varje väg anger sin behörighet, utom `GET /display`, som testet namnger som den enda öppna vägen.

## Prestandabudget

Mål; inget prestandatest har körts ännu (planerat i fas 1).

| Post | Budget |
|---|---|
| `GET /world` p95 (utan cache, 1 M rader i `statistics`) | < 300 ms |
| `GET /world` p95 (med cache) | < 20 ms |
| JS-paket (gzip) | < 400 KB |
| Bildfrekvens på integrerad grafik | ≥ 30 fps, automatisk kvalitetssänkning under det |
| Databaslast | Aggregeringsfrågor begränsade med datumintervall och indexerade kolumner; högst en omberäkning per minut och instans |

## Kompatibilitet

- Koha: de versioner gemenskapen underhåller vid releasetillfället (CI-matris: `main`, `stable`, `oldstable`).
- Perl: det som de stödda Koha-versionerna levererar; inga XS-beroenden utöver dem Koha redan kräver.
- Webbläsare: de två senaste versionerna av Firefox, Chrome/Edge, Safari. WebGL 2 för 3D; smidig återgång till 2D.
