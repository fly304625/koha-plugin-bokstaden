# 4. Säkerhet

Mål: **OWASP ASVS 5.0 nivå 2** för pluginens egen kod, samt Kohas kodriktlinjer.

## Hotmodell (STRIDE, sammanfattning)

| Hot | Exempel | Åtgärd |
|---|---|---|
| **S**poofing (förfalskad identitet) | Oautentiserad åtkomst till `/world` | Kohas sessionsinloggning; `x-koha-authorization` på varje väg; inga anonyma ändpunkter |
| **T**ampering (manipulation) | Förfalskad POST ändrar konfigurationen | Kohas CSRF-skydd (`cud-`-operationer + token); konfiguration kräver `plugins: configure`; strikt validering av indata |
| **R**epudiation (förnekande) | Vad ändrades i staden, och när? | Spelhandlingar skriver en granskningsrad i pluginen med tidpunkt och utan personal-id. Planerat med personligt läge: en granskningsrad när det aktiveras och för administratörens intygan |
| **I**nformationsläckage | Återidentifiering av anställd eller låntagare via små tal | Lagläget lagrar inga personuppgifter; små tal undertrycks (k = 5 som standard); titlar och låntagar-id lämnar aldrig databasen |
| **I**nformationsläckage | Anrop till tredje part läcker IP-adresser | Inga CDN:er eller externa typsnitt; CSP-förberett paket; CI fallerar vid absoluta externa adresser i paketet |
| **D**enial of service (överbelastning) | Dyr aggregering vid varje anrop | 60 s cache; begränsade datumintervall; indexerade kolumner; en omberäkning per minut |
| **E**levation of privilege (rättighetseskalering) | SQL-injektion via uppdragspaket | Uppdragspaket innehåller ingen SQL; mätvärden är kod med platshållare; JSON-schemavalidering av paket |
| Leveranskedja | Komprometterat npm-/CPAN-beroende | Låsfil, `npm ci --ignore-scripts`, gitleaks och CodeQL i CI, ML-DSA-65-signatur på releaser. Planerat: GitHub Actions fastlåsta på SHA, Renovate (konfigurerat, ännu inte aktivt), OSV-Scanner, SBOM |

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

## Kodregler (kontrolleras i granskning och CI)

1. SQL endast med platshållare; använd helst `Koha::Objects`/DBIx::Class. Tabellnamn endast från `get_qualified_table_name`.
2. All utdata i Template Toolkit filtreras (`| html`, `| uri`; `| $raw` endast med skriftlig motivering).
3. Gränssnittet skriver text med `textContent`, aldrig `innerHTML` med data.
4. Ingen `eval` av strängar, inga `system`/backticks, inga filsökvägar från användarens indata.
5. Varje ändpunkt anger sin behörighet i `openapi.json`; ett CI-test fallerar om en väg saknar `x-koha-authorization`.
6. Fel ger generiska meddelanden till klienten; detaljer går till Kohas logg utan personuppgifter.

## Content Security Policy

Kohas personalgränssnitt innehåller fortfarande inbäddade skript, så en pluginsida kan inte själv införa en strikt policy. Gränssnittet är i stället **CSP-förberett**: inga inbäddade skript, ingen `eval`, inga externa ursprung, stilar och skript endast från pluginens egen sökväg. Det fungerar därför även när biblioteket (eller en framtida Koha-version) sätter en strikt policy för personalgränssnittet, till exempel:
`default-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'`.
CI kontrollerar att paketet inte innehåller externa adresser.

## Releasers integritet

- Reproducerbart `.kpz`-bygge (fasta tidsstämplar, sorterade poster) och en SHA-256-kontrollsumma i varje release.
- ML-DSA-65-signatur (kvantsäker), sedan 0.0.6. Se [05-kryptografi](05-kryptografi.md).
- Planerat: en Sigstore-signatur (klassisk), en CycloneDX-SBOM och ett intyg om byggets ursprung i varje release. Releaseflödet skapar dem, men releaserna till och med 0.0.6 har dem inte.

## Hantering av sårbarheter

Se [SECURITY.md](../../SECURITY.md): privat rapportering via GitHub Security Advisories, bekräftelse inom 3 arbetsdagar, mål för åtgärd 30 dagar för hög/kritisk allvarlighet, samordnat offentliggörande, CVE via GitHub. Processen är också utformad för att uppfylla EU:s cyberresiliensförordning om projektets rättsliga ställning någon gång ändras (se [06-integritet-och-juridik](06-integritet-och-juridik.md#eus-cyberresiliensförordning-cra)).

## Säkerhetskontroll inför varje release

- [ ] Hotmodellen uppdaterad för nya funktioner
- [ ] CodeQL (JS/TS) och gitleaks utan anmärkningar eller bedömda
- [ ] Varje väg har `x-koha-authorization`
- [ ] Inga externa adresser i paketet
- [ ] Gallringen testad
- [ ] Undertryckning av små tal testad med gränsfall (0, k-1, k)
- [ ] Kontrollsumma och ML-DSA-65-signatur verifierade från en ren maskin
