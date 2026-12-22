# Bokstaden — ett spellager för Koha

[English](README.md) · **Svenska** · [Українська](README.uk.md)

Bokstaden är en fri plugin med öppen källkod för bibliotekssystemet [Koha](https://koha-community.org). Den förvandlar det vardagliga biblioteksarbetet — utlån, återlämningar, reservationer, uppföljning av försenade lån, katalogisering, datastädning — till en levande 3D-stad som personalen bygger *tillsammans*.

Varje filial är en stadsdel. Verklig aktivitet tänder ljusen. Reservationshyllan är hamnen. Brister i datakvaliteten syns som dimma som teamet skingrar. Uppdragen kommer från verkliga arbetsköer, inte från påhittade sysslor.

Pluginen är byggd för europeiska folkbibliotek från första dagen: inbyggt integritetsskydd, lagspel som standard, inga externa nätverksanrop, tillgänglig även utan 3D och dokumenterad på engelska, svenska och ukrainska.

## Prova

En [publik demo](https://fly304625.github.io/koha-plugin-bokstaden/) kör spelet i din webbläsare med påhittade filialer och siffror. Ingen Koha behövs och inget skickas någonstans; "Koha" där är bara en attrapp, och knappen "Avsluta dagen" låter dig spela en vecka på några minuter. Ladda om sidan för att börja om.

## Så ser det ut

Skärmbilderna använder påhittade filialer och siffror.

| Staden | Karavanen över dynerna |
|---|---|
| ![Världen Staden: en svävande ö med fem kvarter, floder med båtar, stormkortet och dagens uppdrag med knappar till Koha](docs/images/world-city.jpg) | ![Karavanen över dynerna: oasbibliotek med kupolhus på en bärnstensplanet, med samma storm och uppdrag](docs/images/world-dunes.jpg) |
| **Undervattensexpeditionen** | **Himmelsöarna** |
| ![Undervattensexpeditionen: kupolstationer på havsbotten med ubåtar mellan dem](docs/images/world-deep.jpg) | ![Himmelsöarna: varje filial på sin egen svävande ö, med luftskepp mellan dem](docs/images/world-sky.jpg) |

| Kvarter och länkar in i Koha | Veckans rapport |
|---|---|
| ![Kvarterskortet för den egna filialen: reservationer, försenade lån och transporter, knappar som öppnar rätt Koha-sidor och lyktgatan att bygga](docs/images/sv/district.jpg) | ![Veckans rapport efter en storm som hållits tillbaka: en sällsynt fontän till varje filial och berättelsens första kapitel](docs/images/sv/storm.jpg) |
| **Textvy** | |
| ![Textvy med samma information som 3D-staden: antal, resurser, tomter och dagens uppdrag, ett kort per filial](docs/images/sv/text.jpg) | |

## Språk

Spelet talar samma språk som Kohas personalgränssnitt, annars engelska. Engelska, svenska och ukrainska granskas av förvaltarna. Tyska, spanska, franska, nederländska, polska, portugisiska (Brasilien och Portugal), finska, arabiska, persiska, hindi och traditionell kinesiska, de språk som är mest översatta i Koha självt, är **utkast som ingen modersmålstalare har granskat än**; arabiska och persiska visas från höger till vänster. Talar du något av dem välkomnas rättelser varmt: se [Bidra](CONTRIBUTING.md#översättning-av-gränssnittet). Dokumentationen finns på engelska, svenska och ukrainska.

## Status

Pre-alfa (0.0.10). Stadsspelet fungerar i Koha: fyra världar, resurser från gårdagens verkliga arbete, dagliga uppdrag som öppnar rätt Koha-sidor, byggnader, en veckostorm som hela biblioteket håller tillbaka tillsammans och kapitel i en berättelse, plus en fullständig textvy. Entréskärmar (avstängda som standard) visar staden i helskärm utan inloggning: bara en bild, inga siffror. Se [speldesignen](docs/sv/02-speldesign.md) och [färdplanen](docs/sv/08-fardplan.md).

## Principer

1. **Laget först.** Standardläget innehåller inga uppgifter per person. Individuella vyer är frivilliga, visar bara den egna personen och kräver att biblioteket bekräftar sina egna juridiska kontroller.
2. **Endast läsning, minimalt.** Pluginen läser aggregat från Koha. I personalläget läser den aldrig titlar, låntagares identitet eller lånehistorik.
3. **Inget lämnar servern.** Inga CDN:er, ingen telemetri, inga typsnitt från tredje part, ingen "ring hem"-funktion.
4. **Tillgänglig som standard.** En fullständig 2D-/textvy, tangentbordsstyrning och stöd för reducerad rörelse ingår i kärnan.
5. **Kryptoflexibel och kvantmedveten.** Där kryptografi används är algoritmerna versionerade och utbytbara; releaser har en kvantsäker signatur (ML-DSA-65, sedan 0.0.6).
6. **Kvalitet är en funktion.** Strikt lintning, tester i riktig Koha (koha-testing-docker), reproducerbara byggen, signerade releaser.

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

## Installation

1. Aktivera plugins i `koha-conf.xml` (`<enable_plugins>1</enable_plugins>`) och systeminställningen `UseKohaPlugins`.
2. Ladda ner `.kpz` från [GitHub-releaserna](https://github.com/fly304625/koha-plugin-bokstaden/releases) och **verifiera den** (se [docs/sv/05-kryptografi.md](docs/sv/05-kryptografi.md#verifiera-en-release)).
3. Ladda upp den under *Administration → Hantera plugins*. Har du 0.0.6 eller äldre installerad publicerades den under ett annat klassnamn: den nya versionen tar över dess tabeller och inställningar och inaktiverar den, och sedan kan du avinstallera den gamla.
4. Läs [mallarna för bibliotek](docs/sv/mallar.md) innan du aktiverar något utöver lagläget.

Koha-versioner som stöds: de versioner som Koha-gemenskapen underhåller vid releasetillfället. CI-matrisen (`main`, `stable`, `oldstable`) är den gällande källan.

## Bidra

Se [CONTRIBUTING.md](CONTRIBUTING.md). Säkerhetsproblem: [SECURITY.md](SECURITY.md) — öppna inte publika ärenden om sårbarheter.

## Licens

GPL-3.0-or-later, samma som Koha. Se [LICENSE](LICENSE). Komponenter från tredje part finns i `frontend/package-lock.json`; en SBOM med deras licenser i varje release är planerad.

"Koha" används beskrivande enligt [Kohas policy för varumärkesanvändning](https://koha-community.org/?p=3144). Bokstaden är en plugin från gemenskapen och ingen officiell Koha-produkt.
