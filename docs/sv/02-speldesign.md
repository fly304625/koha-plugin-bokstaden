# 2. Speldesign

## Kärnslinga

1. Personalen öppnar staden (personalgränssnittet → Verktyg → Bokstaden).
2. Staden visar bibliotekets aktuella läge och uppdateras varje minut.
3. Uppdrag pekar på verkligt arbete ("12 reservationer har väntat mer än 5 dagar på filial A").
4. Personalen utför arbetet **i Koha**, inte i spelet.
5. Nästa uppdatering speglar förändringen: hamnen töms, lyktorna tänds igen, dimman lättar.
6. Laget får resurser från gårdagens verkliga arbete, bygger i sitt kvarter och håller veckans storm tillbaka tillsammans med de andra filialerna (allt kosmetiskt).

## Koppling till Koha

| Koha-begrepp | I staden | Källa (endast läsning) |
|---|---|---|
| Filial (`branches`) | Stadsdel | `branches.branchcode`, `branchname` |
| Dagens utlån, omlån, återlämningar | Tända fönster, trafik | `statistics` grupperad på `branch`, `type`, dag |
| Reservationer som väntar på hyllan | Fartyg i hamnen; rost efter N dagar | `reserves` där `found = 'W'`, `waitingdate` |
| Försenade exemplar | Släckta gatlyktor | `issues.date_due < NOW()` grupperat per filial |
| Brister i datakvalitet | Dimma | Uppdragspaket med granskade mätvärden (fas 2) |
| Reservationer att plocka | Dagens uppdrag "Plocka reservationerna" | `tmp_holdsqueue` grupperad på `holdingbranch` |
| Exemplar under transport | Skåpbilar på vägen | `branchtransfers` som inte har kommit fram |
| Lagets prestationer | Byggnader, sällsynta byggnader, kapitel i berättelsen | Pluginens egna tabeller |

## Lägen

| Läge | Standard | Vad lagras | Vem ser vad |
|---|---|---|---|
| **Lag** | ✅ på | Endast aggregat per filial | All personal ser staden; inga individuella uppgifter finns |
| **Personligt (självvy)** — planerat, fas 2 | av | Pseudonyma räknare per anställd för de egna åtgärderna | Var och en ser bara sina egna framsteg |
| **Topplista** — planerad, inte före personligt läge | av, låst | Som personligt läge | Kräver personligt läge + uttrycklig intygan från administratören (se juridiska dokument) |

I dag finns bara lagläget.

## Uppdrag

Spelet har fyra inbyggda dagliga uppdrag (se nedan). Uppdragspaket planeras till fas 2. Ett uppdrag blir ett litet, deklarativt JSON-dokument:

```json
{
  "id": "holds.waiting.long",
  "version": 1,
  "title": { "en": "Clear the harbour", "sv": "Töm hamnen", "uk": "Розвантаж гавань" },
  "metric": "holds_waiting_older_than_days",
  "params": { "days": 5 },
  "goal": { "type": "at_most", "value": 0 },
  "scope": "branch",
  "reward": { "sparks": 2 }
}
```

- Mätvärden implementeras i Perl och granskas; uppdragsfiler väljer bara mätvärde och parametrar. **Uppdragspaket innehåller aldrig SQL** i fas 1–2, så ett importerat paket kan inte läcka data.
- Fas 2 lägger till mätvärden för datakvalitet (t.ex. poster utan ISBN, exemplar utan hyllsignum) som kod; uppdragspaketen väljer bara bland dem.

## Belöningar och motivation — etiska regler

- Resurser och byggnader är **kosmetiska**. Inga belöningar i verkligheten, inga pengar, presentkort eller personalpolitiska konsekvenser.
- **Inga straff för avbrutna sviter.** En missad dag tar aldrig bort något.
- **Inga mörka mönster.** Inga tidsgränser som skapar press, ingen förlustaversion, inga aviseringar utanför personalgränssnittet. Veckans storm har mjuka insatser: missar man den går man bara miste om en sällsynt byggnad.
- **Lugna timmar.** Staden visar aldrig "du ligger efter"; den visar vad laget har åstadkommit.
- **Fira laget.** Byggnader, stormar och kapitel i berättelsen är lagets händelser.

## Stadsspelet

Allt nedan är på lagnivå och kosmetiskt. Klick i spelet ger aldrig resurser: det gör bara verkligt arbete i Koha.

### Resurser

Varje filiallag har fyra resurser. Namnen följer världen (bland dynerna: glans, lera, karavanlast och bärnsten), reglerna gör det inte.

| Resurs | Kommer från (i går, per filial) |
|---|---|
| Ljus | Utlån, utom exemplar som lämnades tillbaka samma dag |
| Tegel | Återlämningar, utom exemplar som lånades och lämnades samma dag |
| Last | Reservationer som låntagare hämtat |
| Gnistor | Bara från uppdrag och stormar |

- Varje morgon får laget gårdagens inkomst, mätt mot filialens **egen** vanliga dag (medianen för de senaste 28 dagarna): en vanlig dag ger 10, den bästa 15. Filialer jämförs aldrig med varandra.
- En filial med färre än *k* händelser av varje slag får ett fast minimum (6 ljus, 6 tegel, 4 last), så en liten filial kan inte läsas ut av sin inkomst.
- Ljus, tegel och last stannar vid 150 om laget inte har ett förråd. Pluginet sparar bara summor.

### Dagens uppdrag

Varje dag får varje kvarter upp till tre uppdrag från sina egna största problem, vart och ett minst *k*:

| Uppdrag | Koha-sida som öppnas | Klart när |
|---|---|---|
| Töm hamnen | `circ/waitingreserves.pl` | Hälften av reservationerna som väntat för länge har hämtats |
| Plocka reservationerna | `circ/view_holdsqueue.pl?branchlimit=<filial>` | Filialens reservationskö är tom |
| Tänd lyktorna | `circ/overdue.pl?branch=<filial>` | *k* försenade exemplar har kommit tillbaka (omlån eller ändrat förfallodatum räknas inte) |
| Ta emot lasten | `circ/transferstoreceive.pl` | Hälften av exemplaren under transport har kommit fram |

- Spelet länkar in i Koha och visar aldrig titlar, låntagare eller personal. Kohas egna behörigheter gäller på varje sida som öppnas.
- Ett uppdrag räknar bara verkliga åtgärder som Koha registrerat. Ett klart uppdrag ger 2 gnistor, en gång.

### Byggnader

Varje kvarter har 6 tomter: 3 är öppna, en till öppnas med lyktgatan (30 ljus) och en till med varje stadsnivå. Alla i filialens lag bygger i sitt eget kvarter (den filial de är inloggade på) och betalar med lagets resurser. Byggnader tas aldrig bort.

| Byggnad | Kostnad | Vad den gör |
|---|---|---|
| Verkstad | 40 tegel | En gång om dagen: 3 av den största resursen blir 1 gnista |
| Förråd | 50 tegel, 20 last | Tar bort gränsen 150 |
| Brygga | 60 last | Hamnstormen kräver 5 % mindre (högst 20 % med flera bryggor) |
| Bro till grannen | 40 tegel, 40 last | Laget kan ge 10 av sin största resurs till nästa filial |
| Lästrädgård | 10 gnistor | Reserverad för dimuppdragen om datakvalitet i fas 2 |
| Fyr | 80 ljus, 5 gnistor | Visar två stormar i förväg och låter staden välja |
| Rådhus | 60 ljus, 60 tegel, 40 last | Gemensamt: byggs i det mest besökta kvarteret med hjälp av 3 filialer (färre om biblioteket har färre); höjer stadsnivån, vilket öppnar en tomt för alla |
| Fontän, staty, lusthus | — | Sällsynta: bara för en storm som hållits tillbaka |

### Veckans storm

- Varje måndag väljer stormen bibliotekets största problem i förhållande till dess egen vanliga storlek: reservationer som väntat för länge (hamnen), försenade exemplar (lyktorna) eller exemplar under transport (vägarna). Är alla problem under *k* blir veckan lugn.
- För att hålla stormen tillbaka halverar hela biblioteket problemet med verkliga åtgärder under veckan. En stapel visar varje filials andel; en filial med färre än *k* åtgärder visas som 0.
- Lagen kan också lägga 10 av sin största resurs i dammen. Dammen sänker målet med högst 20 %; den ersätter aldrig arbetet.
- Hållen tillbaka: varje filial får 5 gnistor, en sällsynt byggnad och nästa kapitel i världens berättelse. Till hälften: 2 gnistor var. Passerad: ingenting. **En storm tar aldrig bort något.**

### Säsonger och berättelse

En säsong varar 12 veckor och staden finns kvar. Varje storm som hålls tillbaka öppnar ett kort kapitel i världens berättelse (tre per värld, egna texter).

### Dagar

Speldagen är bibliotekets verkliga dag. Dagens första besök (eller det nattliga cron-jobbet) lägger till gårdagens inkomst, sätter dagens uppdrag och stänger på måndagar förra veckans storm och startar en ny. Det finns ingen knapp för att avsluta en dag; den publika demon har en, så att besökare kan spela en vecka på några minuter.

### Tack

- Alla anställda kan tacka ett annat filiallag en gång per dag och filial. Kvarteret visar svävande lyktor för tacken under de senaste 7 dagarna (högst 12). Det finns ingen fritext. En filial kan få högst 20 tack per dag (biblioteket kan välja ett annat antal).
- Som standard räknar servern tack bara per filial och sparar inget om vem som tackade; webbläsaren minns vilka filialer den tackat i dag. Ett bibliotek kan slå på en striktare kontroll per Koha-session: se [integritet](06-integritet-och-juridik.md#gdpr--personalens-uppgifter).
- Granskningsloggen visar vad som ändrades i staden, aldrig vem som ändrade det.

## Världar

Fyra världar berättar samma spel i olika miljöer. En värld är bara data (färger, byggnader, fordon, namn, berättelse); den ändrar aldrig reglerna eller vad siffrorna betyder.

| Värld | Miljö |
|---|---|
| Staden (inbyggd standard) | Biblioteket som en stad som laget bygger tillsammans |
| Karavanen över dynerna | Oasbibliotek på en bärnstensplanet, förbundna av bokkaravaner |
| Undervattensexpeditionen | Kupolstationer på havsbotten; ubåtar fraktar böckerna |
| Himmelsöarna | Varje filial på sin egen svävande ö; luftskepp flyger mellan dem |

- Alla världar, namn och texter är egna och bygger inte på någon bok, film eller spel.
- Allt som rör sig reagerar på ett klick och leder till något användbart: en båt till reservationerna på hyllan, en skåpbil till transporterna, en släckt lykta till de försenade lånen, en invånare till ett tips, fåglarna till tacken, en byggnad till dess uppgradering, rådhuset till stormen. Figurerna föreställer aldrig verkliga personer.
- Biblioteket väljer standardvärld i pluginets inställningar. Varje anställd kan välja en annan värld; valet sparas i den egna webbläsaren (`localStorage`), inte på servern. Stilarna från 0.0.3 blir världar: Mysig stad, Vinter och Neonnatt blir Staden; Ökenplanet blir Karavanen över dynerna.
- Staden kan visas i helskärm (Esc lämnar helskärm).
- **Entréskärmar.** Ett bibliotek kan visa staden på en skärm där besökare och volontärer ser den, till exempel i en filials entré. En entréskärm visar bara en bild: staden i helskärm med tända fönster, båtar, släckta lyktor, lyktor för tack, byggnader och stormen, men inga siffror, inga knappar, inga uppdrag och inga resurser. Den behöver ingen inloggning: varje skärm har en egen hemlig länk, som skapas på konfigurationssidan, och egna inställningar: ett namn för personalen, stadsdelen som kameran stannar vid (eller hela staden), världen (eller bibliotekets standard), om kameran vrids långsamt och om stadsdelarnas namn visas. Skärmen laddar om staden med uppdateringsintervallet och följer tiden på dygnet. Entréskärmar är avstängda tills biblioteket slår på dem. Se [säkerhet](04-sakerhet.md#entréskärmar) och [integritet](06-integritet-och-juridik.md#entréskärmar).
- Små antal förblir dolda i alla världar: ett kvarter med färre än *k* händelser visar dimma, båtar står för grupper om 5 reservationer, framsteg rör sig i fjärdedelar och släckta lyktor avslöjar aldrig ett antal under *k*.

## Tillgänglighet

- Varje 3D-scen har en synkroniserad **2D-/textvy** (tabeller, rubriker, ARIA live-region för förändringar).
- Full tangentbordsstyrning; synligt fokus; ingen information förmedlas enbart med färg.
- `prefers-reduced-motion` stänger av kamerarörelser och partikeleffekter.
- WebGL är valfritt: utan det visas textvyn. Textvyn kan också väljas när som helst, och då döljs 3D-scenen.
- Mål: WCAG 2.2 AA / EN 301 549.

## Språk

Gränssnitt: engelska, svenska och ukrainska, granskade av förvaltarna; och, som utkast som väntar på granskning av modersmålstalare, de språk som är mest översatta i Koha självt: tyska, spanska, franska, nederländska, polska, portugisiska (Brasilien och Portugal), finska, arabiska, persiska, hindi och traditionell kinesiska. Arabiska och persiska visas från höger till vänster. Kohas aktuella gränssnittsspråk används automatiskt; för ett språk som spelet inte talar används engelska. Pluginets inställningssida gör likadant, men finns bara på engelska, svenska och ukrainska. Fler språk senare via Weblate.
