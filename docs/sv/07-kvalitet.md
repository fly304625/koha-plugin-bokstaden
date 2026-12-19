# 7. Kvalitet

## Definition av klart

En ändring är klar när:

1. Den följer SOLID/KISS/DRY och den befintliga strukturen; inga provisoriska lösningar utan en ADR.
2. Perl klarar `perltidy` (projektets `.perltidyrc`, i linje med Koha) och `perlcritic` (allvarlighetsgrad 3, projektets `.perlcriticrc`).
3. TypeScript klarar `tsc --strict`, ESLint och Prettier.
4. Tester finns och går igenom: enhetstester, databasberoende tester i koha-testing-docker, enhetstester för gränssnittet. Helhetstester med tillgänglighetsskanning är planerade.
5. Planerat: testtäckningen mäts och minskar inte; `Privacy`, `Crypto` och `Metrics` håller ≥ 95 % satstäckning.
6. `openapi.json` är giltig och varje väg har `x-koha-authorization`.
7. Dokumentationen är uppdaterad **på engelska, svenska och ukrainska** (CI kontrollerar att alla tre träden innehåller samma numrerade kapitel).
8. CHANGELOG har en post; synliga texter finns på `en`, `sv`, `uk`.
9. Punkter i säkerhetskontrollen som påverkas av ändringen är genomgångna.

## Verktyg

| Område | Används | Planerat |
|---|---|---|
| Perl-formatering | perltidy (Koha-stil, 120 kolumner) | |
| Perl-lint | Perl::Critic | |
| Perl-tester | Test::More, Test::Exception, `t::lib::TestBuilder` (Koha) | Devel::Cover |
| Koha-integration | koha-testing-docker (KTD) i CI: Koha `main`, `stable`, `oldstable` och den äldsta version som stöds (`$MINIMUM_VERSION`) | |
| Gränssnitt | TypeScript (strikt), ESLint, Prettier, Vitest | |
| Helhetstest + tillgänglighet | | Playwright + axe-core mot KTD |
| Statisk analys | CodeQL (JS/TS), gitleaks | Semgrep (Perl- och TS-regler) |
| Beroenden | Låsfil, `npm ci --ignore-scripts` (även releaseverktygen); Renovate konfigurerat; `THIRD-PARTY-NOTICES.txt` genereras från låsfilen och följer med i `.kpz` | Renovate aktivt, OSV-Scanner, licenskontroll mot en SBOM |
| Licenser | REUSE lint; kontroll av Developer Certificate of Origin på nya commits | |
| Publiceringshygien | En kontroll mot förvaltarnas privata lista över ord som aldrig får publiceras (filer, sökvägar, commit-meddelanden, författare), i CI och som pre-push-krok som också bara tillåter push till `main`; listan hålls utanför förrådet | |
| Leveranskedja | Reproducerbart `.kpz`, ML-DSA-65-signatur på releaser, Sigstore-signatur, CycloneDX-SBOM (npm och Perl), intyg om byggets ursprung; GitHub Actions fastlåsta på commit-SHA, behörigheter per jobb | OpenSSF Scorecard |

## Teststrategi

| Lager | Vad | Var |
|---|---|---|
| Enhet (Perl) | Beräkning av mätvärden, tröskelvärden för integritet, validering av konfiguration, kryptoformat | `prove` utan Koha-databas |
| Databasberoende (Perl) | Riktig SQL mot Kohas schema med genererade data (`t::lib::TestBuilder`) | KTD |
| API | OpenAPI-kontrakt och behörigheter (enhetstest); inloggning, behörigheter, CSRF på varje ändring och entréskärmens `404` (`t/db_dependent/routes.t`, `Test::Mojo`) | KTD |
| Gränssnitt, enhet | Världslägets reducerare, 2D-vyn, fullständiga översättningar | Vitest |
| Helhet (planerat) | Inloggning → verktygssida → världen visas i 3D och 2D; väg med enbart tangentbord | Playwright |
| Tillgänglighet (planerat) | axe-core: inga allvarliga/kritiska avvikelser | Playwright |
| Prestanda (planerat) | `/world` mot en databas med 1 M rader i `statistics` | Nattligt CI-jobb |

## Versioner och releaser

- Semantisk versionering. Pluginens `$VERSION` är den enda sanningskällan; `package.json` synkroniseras med skript.
- Releaser byggs reproducerbart och signeras med ML-DSA-65 på den frånkopplade signeringsmaskinen. Sedan 0.0.7 lägger releaseflödet till en Sigstore-signatur, en SBOM och ett intyg om byggets ursprung.
- Commit-meddelanden: en kort engelsk rubrik i imperativ, en brödtext som säger varför.

## Granskning

- Varje pull request kräver ett godkännande från någon annan än upphovspersonen (när det finns två förvaltare; fram till dess en skriftlig självgranskning i PR:en).
- Ändringar i `Privacy`, `Crypto`, behörigheter i `openapi.json` eller lagringstider kräver etiketten "privacy-review" och en extra granskning.
