# Bokstaden — ett spellager för Koha

> **Arbetsnamn.** Kontrollera att namnet är ledigt (EUIPO, PRV, GitHub, CPAN) före första publika release — se [docs/sv/06-integritet-och-juridik.md](docs/sv/06-integritet-och-juridik.md#varumärken-och-namn).

[English](README.md) · **Svenska** · [Українська](README.uk.md)

Bokstaden är en fri plugin med öppen källkod för bibliotekssystemet [Koha](https://koha-community.org). Den förvandlar det vardagliga biblioteksarbetet — utlån, återlämningar, reservationer, uppföljning av försenade lån, katalogisering, datastädning — till en levande 3D-stad som personalen bygger *tillsammans*.

Varje filial är en stadsdel. Verklig aktivitet tänder ljusen. Reservationshyllan är hamnen. Brister i datakvaliteten syns som dimma som teamet skingrar. Uppdragen kommer från verkliga arbetsköer, inte från påhittade sysslor.

Pluginen är byggd för europeiska folkbibliotek från första dagen: inbyggt integritetsskydd, lagspel som standard, inga externa nätverksanrop, tillgänglig även utan 3D och dokumenterad på engelska, svenska och ukrainska.

## Prova

En [publik demo](https://fly304625.github.io/koha-plugin-bokstaden/) kör pluginens 3D-stad i din webbläsare med påhittade filialer och siffror. Ingen Koha behövs och inget skickas någonstans; ladda om sidan för att börja om.

## Så ser det ut

Skärmbilderna använder påhittade filialer och siffror.

| Mysig stad | Vinter |
|---|---|
| ![Stilen Mysig stad: en svävande ö med fem kvarter, floder med båtar, gator och parker i dagsljus](docs/images/style-cozy.jpg) | ![Stilen Vinter: samma stad under snö, med snötäckta tak och granar](docs/images/style-winter.jpg) |
| **Ökenplanet** | **Neonnatt** |
| ![Stilen Ökenplanet i skymning: kupolhus, palmer och lysande fönster under en lila himmel](docs/images/style-desert.jpg) | ![Stilen Neonnatt: mörka torn med lysande kanter och tända fönster](docs/images/style-neon.jpg) |

| Kvarter och uppdrag | Bygga en utsmyckning |
|---|---|
| ![Kvarterspanel med dagens siffror, små tal visas som "färre än 5", och förloppsstaplar för uppdrag](docs/images/sv/panel.jpg) | ![Det egna kvarteret: lagmynt, byggda utsmyckningar med knappen Ta bort och ett formulär för att bygga på en ledig tomt](docs/images/sv/build.jpg) |
| **Tacka ett annat lag** | **Textvy** |
| ![Ett annat kvarter efter ett tack: lyktor svävar över det och knappen säger att laget har tackats i dag](docs/images/sv/thanks.jpg) | ![Textvy med samma information som 3D-staden, ett kort per filial](docs/images/sv/text.jpg) |

## Status

Pre-alfa (0.0.3). Lagets 3D-stad fungerar i Koha: fyra stilar, uppdrag, lagmynt, utsmyckningar och tack, plus en fullständig textvy. Se [färdplanen](docs/sv/08-fardplan.md).

## Principer

1. **Laget först.** Standardläget innehåller inga uppgifter per person. Individuella vyer är frivilliga, visar bara den egna personen och kräver att biblioteket bekräftar sina egna juridiska kontroller.
2. **Endast läsning, minimalt.** Pluginen läser aggregat från Koha. I personalläget läser den aldrig titlar, låntagares identitet eller lånehistorik.
3. **Inget lämnar servern.** Inga CDN:er, ingen telemetri, inga typsnitt från tredje part, ingen "ring hem"-funktion.
4. **Tillgänglig som standard.** En fullständig 2D-/textvy, tangentbordsstyrning och stöd för reducerad rörelse ingår i kärnan.
5. **Kryptoflexibel och kvantmedveten.** Där kryptografi används är algoritmerna versionerade och utbytbara; releaser har en kvantsäker signatur bredvid den klassiska.
6. **Kvalitet är en funktion.** Strikt lintning, tester i riktig Koha (koha-testing-docker), signerade releaser, SBOM, reproducerbara byggen.

## Dokumentation

| Ämne | Svenska | English | Українська |
|---|---|---|---|
| Vision | [01-vision](docs/sv/01-vision.md) | [01-vision](docs/en/01-vision.md) | [01-vision](docs/uk/01-vision.md) |
| Speldesign | [02-speldesign](docs/sv/02-speldesign.md) | [02-game-design](docs/en/02-game-design.md) | [02-game-design](docs/uk/02-game-design.md) |
| Arkitektur | [03-arkitektur](docs/sv/03-arkitektur.md) | [03-architecture](docs/en/03-architecture.md) | [03-architecture](docs/uk/03-architecture.md) |
| Säkerhet | [04-sakerhet](docs/sv/04-sakerhet.md) | [04-security](docs/en/04-security.md) | [04-security](docs/uk/04-security.md) |
| Kryptografi och PQC | [05-kryptografi](docs/sv/05-kryptografi.md) | [05-cryptography](docs/en/05-cryptography.md) | [05-cryptography](docs/uk/05-cryptography.md) |
| Integritet och juridik | [06-integritet-och-juridik](docs/sv/06-integritet-och-juridik.md) | [06-privacy-and-legal](docs/en/06-privacy-and-legal.md) | [06-privacy-and-legal](docs/uk/06-privacy-and-legal.md) |
| Kvalitet | [07-kvalitet](docs/sv/07-kvalitet.md) | [07-quality](docs/en/07-quality.md) | [07-quality](docs/uk/07-quality.md) |
| Färdplan | [08-fardplan](docs/sv/08-fardplan.md) | [08-roadmap](docs/en/08-roadmap.md) | [08-roadmap](docs/uk/08-roadmap.md) |
| Idéer | [09-ideer](docs/sv/09-ideer.md) | [09-ideas](docs/en/09-ideas.md) | [09-ideas](docs/uk/09-ideas.md) |
| Mallar för bibliotek | [mallar](docs/sv/mallar.md) | [templates](docs/en/templates.md) | [шаблони](docs/uk/templates.md) |
| Beslut (ADR) | [docs/adr](docs/adr/) | [docs/adr](docs/adr/) | [docs/adr](docs/adr/) |

## Installation (efter första release)

1. Aktivera plugins i `koha-conf.xml` (`<enable_plugins>1</enable_plugins>`) och systeminställningen `UseKohaPlugins`.
2. Ladda ner `.kpz` från GitHub-releasen och **verifiera signaturerna** (se [docs/sv/05-kryptografi.md](docs/sv/05-kryptografi.md#verifiera-en-release)).
3. Ladda upp den under *Administration → Hantera plugins*.
4. Läs [mallarna för bibliotek](docs/sv/mallar.md) innan du aktiverar något utöver lagläget.

Koha-versioner som stöds: de versioner som Koha-gemenskapen underhåller vid releasetillfället (för närvarande 24.11 och senare). CI-matrisen är den gällande källan.

## Bidra

Se [CONTRIBUTING.md](CONTRIBUTING.md). Säkerhetsproblem: [SECURITY.md](SECURITY.md) — öppna inte publika ärenden om sårbarheter.

## Licens

GPL-3.0-or-later, samma som Koha. Se [LICENSE](LICENSE). Komponenter från tredje part och deras licenser finns i SBOM som bifogas varje release.

"Koha" används beskrivande enligt [Kohas policy för varumärkesanvändning](https://koha-community.org/?p=3144). Bokstaden är en plugin från gemenskapen och ingen officiell Koha-produkt.
