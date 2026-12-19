# 6. Integritet och juridik

> **Ingen juridisk rådgivning.** Dokumentet beskriver projektets analys och designval. Varje bibliotek som installerar Bokstaden ansvarar för sin egen juridiska bedömning. Mallar finns i [mallar.md](mallar.md).

## Roller

| Part | Roll |
|---|---|
| Biblioteket (kommun, lärosäte …) | **Personuppgiftsansvarig** för allt som behandlas i dess Koha |
| Bokstaden-projektet | Upphov till programvaran. Behandlar **inga** personuppgifter: ingen drift, ingen telemetri, ingen supportåtkomst som standard. Därför **inte** personuppgiftsbiträde |
| Ett företag som säljer drift/support för Bokstaden | Eventuellt personuppgiftsbiträde enligt eget avtal med biblioteket — utanför projektet |

## Licens

- **GPL-3.0-or-later**, samma som Koha. Pluginen laddar Kohas Perl-moduler, så en GPL-kompatibel licens krävs i praktiken.
- Varje fil har ett SPDX-huvud; förrådet följer [REUSE](https://reuse.software) (kontrolleras i CI).
- Beroenden måste vara kompatibla med GPL-3.0 (MIT, BSD, Apache-2.0, LGPL, OFL för typsnitt). Licenser kontrolleras för hand när ett beroende läggs till; en automatisk kontroll mot en SBOM är planerad.
- Bidrag tas emot enligt **Developer Certificate of Origin** (`Signed-off-by`), utan CLA.
- AI-assisterade bidrag välkomnas men måste granskas av en människa som kan stå för dem enligt DCO; genererad kod får inte återge tredjepartskod med inkompatibel licens.

## Varumärken och namn

- "Koha" är ett varumärke som förvaltas av Horowhenua Library Trust. Policyn tillåter beskrivande användning. Vi skriver "för Koha"/"ett spellager för Koha" och sätter aldrig "Koha" först i produktnamn eller logotyp.
- "Bokstaden" är projektets namn. Det är inte registrerat som varumärke; projektet använder det konsekvent. En sökning 2026-12-17 i TMview (EUIPO och nationella myndigheter, även PRV), på GitHub, npm och CPAN hittade ingen annan användning av namnet.

## GDPR — personalens uppgifter

### Lagläge (standard)

Endast aggregat per filial läses och lagras (t.ex. "Filial A: 143 utlån i dag"). För de flesta filialer är detta inte personuppgifter. **Gränsfall:** på en filial med en enda anställd blir filialens siffror i praktiken personliga. Åtgärd: undertryckning av små tal (k = 5) i uppdelningar. Planerat: en varning på konfigurationssidan när en filial har mycket få aktiva personalkonton.


Stadsspelet (resurser, byggnader, uppdrag, stormar, tack) sparar bara filialkoder och antal: ingen identitet för personal eller låntagare, och för tack inte ens den avsändande filialen. Granskningsloggen har ingen personalidentitet. Uppdrag och stormar räknar verkliga åtgärder per filial; ett antal under *k* visas aldrig, och framsteg visas i fjärdedelar.

**Tack utan spår av avsändaren.** Som standard räknar servern bara hur många tack en filial fått per dag och har ett tak för antalet (20 per dag om biblioteket inte väljer något annat). Den sparar inget om vem som tackade: ingen anställd, ingen session, ingen avsändande filial. Webbläsaren minns vilka filialer den tackat i dag, så knappen erbjuds en gång. Den som öppnar en annan webbläsare kan tacka två gånger; tack är kosmetiska och ger inga resurser, så pluginet godtar det.

**Valfritt: ett tack per inloggning, kontrollerat på servern.** Ett bibliotek kan slå på detta i inställningarna. Servern sparar då ett *märke* för varje tack: en nyckelad hash (HMAC-SHA-256) av Koha-sessionens id och den tackade filialen, med en slumpnyckel som bara finns en dag. Varken sessionens id, den anställda eller den avsändande filialen sparas. När dagen byts raderas nyckeln och alla märken från föregående dag, så äldre tack kan inte kopplas till någon. **Begränsning:** under samma dag kan den som har åtkomst till databasen och Kohas sessionstabell räkna om märkena och se vilka filialer en viss session tackade den dagen. Inställningssidan säger det bredvid valet. Att gå tillbaka till standardläget raderar alla märken direkt.

### Entréskärmar

En entréskärm (avstängd som standard) visar staden där besökare kan se den, så den visar mindre än personalsidan: inga siffror på skärmen. Pluginen skickar till en skärm bara det som ritas: stadsdelarnas namn (filialernas namn i Koha), hur upplyst varje stadsdel är (i fjärdedelar), antal båtar (en per 5 väntande reservationer, högst 6) och hur många av dem som är rostiga, släckta gatlyktor (en per 10 försenade lån, högst 5), lyktor för tack (en per tack som stadsdelen fått de senaste 7 dagarna, högst 12), byggnaderna och veckans storm. Reservationer, försenade lån och ljus kommer från samma undertryckta aggregat per filial som personalens stad: ett antal under *k* syns som dimma eller inte alls. Lyktorna undertrycks inte, precis som på personalsidan: ett tack går från ett filiallag till ett annat och pluginen sparar aldrig vem som skickade det. Inga titlar, låntagare eller anställda, inga andra antal, inga uppdrag eller resurser.

För varje skärm lagrar pluginen dess namn, inställningar, sammandraget av hemligheten, dagen den lades till och när den senast hämtade staden. Inget om de människor som tittar på skärmen. Skärmens sida skickar inga kakor; som alla sidor i personalgränssnittet levereras den av bibliotekets egen Koha-server.

**Innan entréskärmar slås på.** En skärm visar läget i varje filial där allmänheten kan se det, till exempel släckta lyktor för försenade lån. Där en filial bara har en eller två anställda säger det besökarna något om namngivna anställda, så det är personuppgifter som visas offentligt. Före den första skärmen: (1) bestäm ändamål och rättslig grund; (2) informera personalen (mall G i [mallar](mallar.md)); (3) informera facken och förhandla enligt MBL § 11 där skärmarna ändrar hur arbetet följs upp; (4) gör en konsekvensbedömning eller dokumentera varför ingen behövs, särskilt om filialerna är små; (5) kom ihåg att varje skärm ritar alla stadsdelar, även när kameran stannar vid en; en skärm kan dölja stadsdelarnas namn men kan inte lämna en filial utanför.

### Personligt läge (frivilligt, planerat)

Personligt läge finns ännu inte i pluginen; det är planerat till fas 2. Det här avsnittet är den design det måste följa. När läget är aktiverat räknar pluginen åtgärder per anställd. Det är personuppgifter och — i en anställning — kan det vara **övervakning av anställda**. Inbyggda skydd:

- endast självvy; ingen, inte heller administratörer, ser någon annans räknare i gränssnittet;
- pseudonymiserad lagring (HMAC med nyckel utanför databasen där det går);
- kort lagringstid (90 dagar som standard);
- varje anställd kan när som helst avregistrera sig utan konsekvenser;
- topplistan är tekniskt låst tills en administratör intygar att stegen nedan är gjorda.

### Vad ett svenskt bibliotek måste göra före personligt läge (checklista, se mallar)

1. **Rättslig grund och ändamål** — oftast berättigat intresse eller uppgift av allmänt intresse; samtycke är svagt i anställningsförhållanden på grund av beroendeställningen.
2. **Konsekvensbedömning** (GDPR art. 35) — systematisk övervakning av anställda är ett typiskt fall i IMY:s förteckning; gör den innan aktivering.
3. **Information till personalen** (GDPR art. 13).
4. **Medbestämmande** — enligt medbestämmandelagen (MBL 11 och 19 §§) är införandet av system som övervakar eller följer upp anställda normalt en fråga för information och förhandling med de fackliga organisationerna *innan* beslut fattas.
5. **Arbetsmiljö** — Arbetsmiljöverkets regler om organisatorisk och social arbetsmiljö: spelifiering får inte skapa stress eller ohälsosam konkurrens.
6. **Offentlighetsprincipen** — uppgifter som lagras i en svensk myndighets system kan bli allmänna handlingar enligt tryckfrihetsförordningen. Poäng per person skulle i princip kunna begäras ut av allmänheten. Ytterligare ett skäl för lagläge, kort lagringstid och pseudonymisering.

IMY har angett att kamerabevakning som syftar till att kontrollera hur anställda *presterar* normalt inte är tillåten; samma resonemang kommer sannolikt att tillämpas på digital prestationsuppföljning. **Rekommendation som följer med pluginen: använd lagläget.**

## Låntagaruppgifter (fas 3, "lästrädgård" i OPAC)

- I Sverige gäller sekretess i biblioteksverksamhet för uppgifter i register om en enskilds lån, reservationer och användning av informationsteknik (offentlighets- och sekretesslagen, OSL 40 kap. 3 §). Liknande skydd finns i andra länder.
- Designregler: strikt frivilligt; beräknas endast för den inloggade låntagaren; inget visas för personal eller andra låntagare; inga titlar i delade eller aggregerade utdata; följer Kohas anonymiseringsinställningar (`OPACPrivacy`, låntagarens integritetsval).
- Barn: i Sverige är åldersgränsen för samtycke till informationssamhällets tjänster enligt GDPR 13 år. Deltagande för barn under 13 år hanteras i bibliotekets egen process; funktionen är avstängd för låntagarkategorier som biblioteket markerar som barn, om den inte uttryckligen aktiveras.

## Tillgänglighetslagstiftning

Folkbibliotek i Sverige omfattas av lagen om tillgänglighet till digital offentlig service (DOS-lagen, som genomför EU-direktiv 2016/2102, teknisk standard EN 301 549). Intranät har vissa undantag, men nya intranät- och extranättjänster förväntas uppfylla kraven. Bokstaden siktar på WCAG 2.2 AA så att inget bibliotek behöver diskutera undantag.

## Anrop till tredje part och IP-adresser

Att ladda typsnitt eller skript från tredjepartsservrar skickar besökarens IP-adress till dem. En tysk domstol (LG München, 20 januari 2022, 3 O 17493/20) bedömde detta som olagligt utan rättslig grund i Google Fonts-målet. Bokstaden paketerar allt; CI fallerar vid externa adresser.

## EU:s cyberresiliensförordning (CRA)

- Fri programvara med öppen källkod som inte tjänas pengar på och utvecklas utanför kommersiell verksamhet ligger **utanför** CRA.
- Om en organisation varaktigt stöder projektet för andras kommersiella användning kan den bli **förvaltare av programvara med öppen källkod** (lätta skyldigheter; rapportering för förvaltare från den 11 december 2027).
- Om någon **tjänar pengar på** själva pluginen (betalda licenser, funktioner endast mot betalning, betalning för produkten) är den parten sannolikt **tillverkare**, med skyldighet att rapportera sårbarheter och incidenter redan från den 11 september 2026 och fullständiga skyldigheter från den 11 december 2027.
- Projektets policy: pluginen säljs aldrig; betaltjänster (installation, drift, egna uppdrag) erbjuds i så fall separat av tjänsteleverantörer. Oavsett rättslig ställning följer vi redan CRA-liknande rutiner: SECURITY.md, samordnat offentliggörande, definierad supportperiod (varje mindre version stöds till nästa mindre version + 6 månader), kostnadsfria säkerhetsuppdateringar.

## Offentlig upphandling (information till tjänsteleverantörer)

Pluginen är gratis. Betalda tjänster runt den (installation, drift, utveckling) som säljs till svenska offentliga organ kan omfattas av lagen om offentlig upphandling (LOU) beroende på tröskelvärden; det är en fråga för köparen och leverantören, inte för projektet.

## Källor

- Kohas policy för varumärkesanvändning — https://koha-community.org/?p=3144
- OSL 40 kap. 3 § — https://lagen.nu/2009:400
- DOS-lagen (SFS 2018:1937) — https://lagen.nu/2018:1937
- IMY, kamerabevakning av anställda — https://www.imy.se/en/organisations/camera-surveillance/videosurveillance-of-employees/
- Europeiska kommissionen, CRA och öppen källkod — https://digital-strategy.ec.europa.eu/en/policies/cra-open-source
- LG München I, 3 O 17493/20 (Google Fonts)

_Senast granskad: 2026-12-16. Granska dokumentet minst en gång om året och före varje större release._
