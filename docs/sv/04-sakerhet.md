# 4. Säkerhet

Mål: **OWASP ASVS 5.0 nivå 2** för pluginens egen kod, samt Kohas kodriktlinjer.

## Hotmodell (STRIDE, sammanfattning)

| Hot | Exempel | Åtgärd |
|---|---|---|
| **S**poofing (förfalskad identitet) | Oautentiserad åtkomst till `/world` | Kohas sessionsinloggning; `x-koha-authorization` på varje väg utom en: `GET /display` för entréskärmar, som i stället kontrollerar en hemlighet per skärm (se [Entréskärmar](#entréskärmar)) |
| **T**ampering (manipulation) | Förfalskad POST ändrar konfigurationen | Kohas CSRF-skydd (`cud-`-operationer + token); konfiguration kräver `plugins: configure`; strikt validering av indata |
| **R**epudiation (förnekande) | Vad ändrades i staden, och när? | Spelhandlingar skriver en granskningsrad i pluginen med tidpunkt och utan personal-id. Planerat med personligt läge: en granskningsrad när det aktiveras och för administratörens intygan |
| **I**nformationsläckage | Återidentifiering av anställd eller låntagare via små tal | Lagläget lagrar inga personuppgifter; små tal undertrycks (k = 5 som standard); titlar och låntagar-id lämnar aldrig databasen |
| **I**nformationsläckage | Anrop till tredje part läcker IP-adresser | Inga CDN:er eller externa typsnitt; CSP-förberett paket; CI fallerar vid absoluta externa adresser i paketet |
| **D**enial of service (överbelastning) | Dyr aggregering vid varje anrop | 60 s cache, gemensam för personalsidor och entréskärmar; begränsade datumintervall; indexerade kolumner; en omberäkning per minut. `GET /display` beräknar inget förrän hemligheten är känd |
| **E**levation of privilege (rättighetseskalering) | SQL-injektion via uppdragspaket | Uppdragspaket innehåller ingen SQL; mätvärden är kod med platshållare; JSON-schemavalidering av paket |
| Leveranskedja | Komprometterat npm-/CPAN-beroende | Låsfil, `npm ci --ignore-scripts`, gitleaks och CodeQL i CI, ML-DSA-65-signatur på releaser, CycloneDX-SBOM, GitHub Actions fastlåsta på commit-SHA. Planerat: Renovate (konfigurerat, ännu inte aktivt), OSV-Scanner |

## Säkra standardvärden

| Inställning | Standard |
|---|---|
| Läge | Lag (inga personuppgifter) |
| Personligt läge | Av (ännu inte implementerat; inställningen kan inte slås på) |
| Topplista | Finns inte |
| Tröskel för små tal k | 5 |
| Lagringstid för dagliga aggregat | 400 dagar |
| Lagringstid för personliga räknare | 90 dagar (för det planerade personliga läget) |
| Extern nätverksåtkomst | Ingen (inställning saknas helt i fas 1–2) |
| Entréskärmar | Av |

## Kodregler (kontrolleras i granskning och CI)

1. SQL endast med platshållare; använd helst `Koha::Objects`/DBIx::Class. Tabellnamn endast från `get_qualified_table_name`.
2. All utdata i Template Toolkit filtreras (`| html`, `| uri`; `| $raw` endast med skriftlig motivering).
3. Gränssnittet skriver text med `textContent`, aldrig `innerHTML` med data.
4. Ingen `eval` av strängar, inga `system`/backticks, inga filsökvägar från användarens indata.
5. Varje ändpunkt anger sin behörighet i `openapi.json`; ett CI-test fallerar om en väg saknar `x-koha-authorization`. Enda undantaget är `GET /display`, som testet namnger och som måste svara `404` på allt utom en giltig skärmhemlighet.
6. Fel ger generiska meddelanden till klienten; detaljer går till Kohas logg utan personuppgifter.

## Entréskärmar

En entréskärm visar staden utan inloggning för personal, så den är den enda delen av pluginen som alla som når Kohas personalgränssnitt kan anropa. Den är byggd för att avslöja så lite som möjligt:

- **Av som standard.** Biblioteket slår på entréskärmar i konfigurationen (behörigheten `plugins: configure`). Så länge de är av svarar `GET /display` `404` till alla.
- **En hemlighet per skärm.** Varje skärm får 32 slumpbyte från operativsystemets CSPRNG, som visas en gång som en del av länken (`…/display.html#t=<hemlighet>`). Pluginen lagrar bara SHA-256-sammandraget (`v1.sha256:<hex>`), så databasen ensam ger ingen fungerande länk. En ny länk eller att skärmen tas bort gör att den gamla länken slutar fungera direkt.
- **Hemligheten hamnar inte i loggar.** Den står i URL:ens fragment, som webbläsare aldrig skickar till en server eller i en `Referer`. Sidan skickar den bara i rubriken `X-Bokstaden-Display`, med `credentials: 'omit'`, så en Koha-session i samma webbläsare används aldrig. Sidan sätter `no-referrer` och en strikt Content Security Policy.
- **Inget att gissa.** Avstängda entréskärmar, en saknad eller felformad hemlighet och en okänd hemlighet får alla samma `404`. Med 256 slumpbitar går det inte att gissa.
- **Inget från anroparen sparas.** Vägen svarar bara på `GET`. Den skriver skärmens tid för *senast sedd* (högst var tionde minut). När staden inte finns i cachen gör bygget av den samma sak som dagens första besök av en anställd: spelet flyttas till i dag (gårdagens inkomst, dagens uppdrag, veckans storm). En anropare kan inte välja eller ändra något av detta, så det finns inget för CSRF att förfalska.
- **En bild, inte data.** Svaret byggs från en lista över tillåtna fält (`Bokstaden::Display`), och OpenAPI-schemat för svaret förbjuder alla andra fält: stadsdelarnas namn, ljus i fjärdedelar, antal båtar, släckta lyktor och tacklyktor, byggnader och stormen. Inga andra antal, inga uppdrag, resurser eller uppgifter om den som tittar. Se [integritet](06-integritet-och-juridik.md#entréskärmar).
- **Samma last som en anställd.** Svaret kommer från samma cache som `/world`, så hur många skärmar som helst ger högst en omberäkning per intervall.
- **Granskning.** När en skärm läggs till, ändras, får ny länk eller tas bort skrivs en granskningsrad, utan personal-id.

Den som har en skärms länk ser skärmens bild. Behandla länken som en nyckel till en anslagstavla: om den läcker, skapa en ny länk.

## Content Security Policy

Kohas personalgränssnitt innehåller fortfarande inbäddade skript, så en pluginsida kan inte själv införa en strikt policy. Gränssnittet är i stället **CSP-förberett**: inga inbäddade skript, ingen `eval`, inga externa ursprung, stilar och skript endast från pluginens egen sökväg. Det fungerar därför även när biblioteket (eller en framtida Koha-version) sätter en strikt policy för personalgränssnittet, till exempel:
`default-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'`.
CI kontrollerar att paketet inte innehåller externa adresser.

## Releasers integritet

- Reproducerbart `.kpz`-bygge (fasta tidsstämplar, sorterade poster) och en SHA-256-kontrollsumma i varje release.
- ML-DSA-65-signatur (kvantsäker), sedan 0.0.6. Se [05-kryptografi](05-kryptografi.md).
- Sigstore-signatur (klassisk, nyckellös), CycloneDX-SBOM och intyg om byggets ursprung, som releaseflödet skapar, sedan 0.0.7.

## Hantering av sårbarheter

Se [SECURITY.md](../../SECURITY.md): privat rapportering via GitHub Security Advisories, bekräftelse inom 3 arbetsdagar, mål för åtgärd 30 dagar för hög/kritisk allvarlighet, samordnat offentliggörande, CVE via GitHub. Processen är också utformad för att uppfylla EU:s cyberresiliensförordning om projektets rättsliga ställning någon gång ändras (se [06-integritet-och-juridik](06-integritet-och-juridik.md#eus-cyberresiliensförordning-cra)).

## Säkerhetskontroll inför varje release

- [ ] Hotmodellen uppdaterad för nya funktioner
- [ ] CodeQL (JS/TS) och gitleaks utan anmärkningar eller bedömda
- [ ] Varje väg har `x-koha-authorization`, utom `GET /display`, som svarar `404` utan en giltig skärmhemlighet
- [ ] Inga externa adresser i paketet
- [ ] Gallringen testad
- [ ] Undertryckning av små tal testad med gränsfall (0, k-1, k)
- [ ] Kontrollsumma och ML-DSA-65-signatur verifierade från en ren maskin
