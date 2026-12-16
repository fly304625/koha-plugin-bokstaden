# 2. Speldesign

## Kärnslinga

1. Personalen öppnar staden (personalgränssnittet → Verktyg → Bokstaden).
2. Staden visar bibliotekets aktuella läge och uppdateras varje minut.
3. Uppdrag pekar på verkligt arbete ("12 reservationer har väntat mer än 5 dagar på filial A").
4. Personalen utför arbetet **i Koha**, inte i spelet.
5. Nästa uppdatering speglar förändringen: hamnen töms, lyktorna tänds igen, dimman lättar.
6. Laget tjänar **mynt** och **stadsförbättringar** (enbart kosmetiska).

## Koppling till Koha

| Koha-begrepp | I staden | Källa (endast läsning) |
|---|---|---|
| Filial (`branches`) | Stadsdel | `branches.branchcode`, `branchname` |
| Samlingskod / exemplartyp | Byggnader i en stadsdel | `statistics.ccode`, `statistics.itemtype` (endast antal) |
| Dagens utlån, omlån, återlämningar | Tända fönster, trafik | `statistics` grupperad på `branch`, `type`, dag |
| Reservationer som väntar på hyllan | Fartyg i hamnen; rost efter N dagar | `reserves` där `found = 'W'`, `waitingdate` |
| Försenade exemplar | Släckta gatlyktor | `issues.date_due < NOW()` grupperat per filial |
| Brister i datakvalitet | Dimma | Uppdragspaket med granskade mätvärden (fas 2) |
| Lagets prestationer | Monument, parker, festivaler | Pluginens egna tabeller |

## Lägen

| Läge | Standard | Vad lagras | Vem ser vad |
|---|---|---|---|
| **Lag** | ✅ på | Endast aggregat per filial | All personal ser staden; inga individuella uppgifter finns |
| **Personligt (självvy)** | av | Pseudonyma räknare per anställd för de egna åtgärderna | Var och en ser bara sina egna framsteg |
| **Topplista** | av, låst | Som personligt läge | Kräver personligt läge + uttrycklig intygan från administratören (se juridiska dokument) |

## Uppdrag

Ett uppdrag är ett litet, deklarativt JSON-dokument:

```json
{
  "id": "holds.waiting.long",
  "version": 1,
  "title": { "en": "Clear the harbour", "sv": "Töm hamnen", "uk": "Розвантаж гавань" },
  "metric": "holds_waiting_older_than_days",
  "params": { "days": 5 },
  "goal": { "type": "at_most", "value": 0 },
  "scope": "branch",
  "reward": { "coins": 30 }
}
```

- Mätvärden implementeras i Perl och granskas; uppdragsfiler väljer bara mätvärde och parametrar. **Uppdragspaket innehåller aldrig SQL** i fas 1–2, så ett importerat paket kan inte läcka data.
- Fas 2 lägger till mätvärden för datakvalitet (t.ex. poster utan ISBN, exemplar utan hyllsignum) som kod; uppdragspaketen väljer bara bland dem.

## Belöningar och motivation — etiska regler

- Mynt och förbättringar är **kosmetiska**. Inga belöningar i verkligheten, inga pengar, presentkort eller personalpolitiska konsekvenser.
- **Inga straff för avbrutna sviter.** En missad dag tar aldrig bort något.
- **Inga mörka mönster.** Inga tidsgränser som skapar press, ingen förlustaversion, inga aviseringar utanför personalgränssnittet.
- **Lugna timmar.** Staden visar aldrig "du ligger efter"; den visar vad laget har åstadkommit.
- **Fira laget.** Festivaler och monument är lagets händelser.

## Lagets stad: mynt, utsmyckningar och tack

- **Mynt.** Varje filials lag har en plånbok. Ett uppdrag som klaras en dag ger sina mynt en gång (per uppdrag, filial och dag). Plånboken sparar bara summor, så gallring av gamla data ändrar aldrig ett saldo.
- **Utsmyckningar.** Varje kvarter har 6 parktomter. Ett lag smyckar bara sitt eget kvarter (den filial den anställda är inloggad på) och betalar med sina egna mynt: bänk med lykta (20), blomsterrabatt (30), fontän (60), lusthus (90), staty (120). Att ta bort en utsmyckning är gratis; mynten kommer inte tillbaka.
- **Tack.** Alla anställda kan tacka ett annat filiallag en gång per dag och filial (sparas bara i webbläsaren). Kvarteret visar svävande lyktor för tacken under de senaste 7 dagarna (högst 12). Servern sparar bara hur många tack en filial fick per dag, aldrig vem som skickade dem, inte ens avsändarens filial. Det finns ingen fritext. En filial kan få högst 50 tack per dag.
- Allt är kosmetiskt och på lagnivå. Granskningsloggen visar vad som ändrades i staden, aldrig vem som ändrade det.

## Teman

Staden är en svävande ö i 3D: ett kvarter per filial, floder med hamnar, gator, skåpbilar och människor, med dagsljus som följer den lokala klockan. Fyra stilar finns: *Mysig stad* (inbyggd standard), *Vinter*, *Ökenplanet* (en egen miljö, inte baserad på någon bok eller film) och *Neonnatt*.

- En stil är bara data (färger, takform, träd, transportmedel: båt, släde eller rover, väder). Den ändrar aldrig spelreglerna eller vad siffrorna betyder.
- Biblioteket väljer standardstil i pluginets inställningar. Varje anställd kan välja en annan stil; valet sparas i den egna webbläsaren (`localStorage`), inte på servern.
- Staden kan visas i helskärm (Esc lämnar helskärm).
- Små antal förblir dolda i alla stilar: ett kvarter med färre än *k* händelser visar dimma i stället för att husen vaknar till liv, båtar står för grupper om 5 reservationer och släckta lyktor avslöjar aldrig ett antal under *k*.

## Tillgänglighet

- Varje 3D-scen har en synkroniserad **2D-/textvy** (tabeller, rubriker, ARIA live-region för förändringar).
- Full tangentbordsstyrning; synligt fokus; ingen information förmedlas enbart med färg.
- `prefers-reduced-motion` stänger av kamerarörelser och partikeleffekter.
- WebGL är valfritt: utan det visas textvyn. Textvyn kan också väljas när som helst, och då döljs 3D-scenen.
- Mål: WCAG 2.2 AA / EN 301 549.

## Språk

Gränssnitt: engelska, svenska och ukrainska från första release; fler via Weblate. Kohas aktuella gränssnittsspråk används automatiskt.
