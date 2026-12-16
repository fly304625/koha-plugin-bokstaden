# 7. Kvalitet

## Definition av klart

En ändring är klar när:

1. Den följer SOLID/KISS/DRY och den befintliga strukturen; inga provisoriska lösningar utan en ADR.
2. Perl klarar `perltidy` (projektets `.perltidyrc`, i linje med Koha) och `perlcritic` (allvarlighetsgrad 3, projektets `.perlcriticrc`).
3. TypeScript klarar `tsc --strict`, ESLint och Prettier.
4. Tester finns och går igenom: enhetstester, databasberoende tester i koha-testing-docker, enhetstester för gränssnittet och helhetstester med tillgänglighetsskanning.
5. Testtäckningen minskar inte; `Privacy`, `Crypto` och `Metrics::*` håller ≥ 95 % satstäckning.
6. `openapi.json` är giltig och varje väg har `x-koha-authorization`.
7. Dokumentationen är uppdaterad **på engelska, svenska och ukrainska** (CI kontrollerar att alla tre träden innehåller samma numrerade kapitel).
8. CHANGELOG har en post; synliga texter finns på `en`, `sv`, `uk`.
9. Punkter i säkerhetskontrollen som påverkas av ändringen är genomgångna.

## Verktyg

| Område | Verktyg |
|---|---|
| Perl-formatering | perltidy (Koha-stil, 120 kolumner) |
| Perl-lint | Perl::Critic |
| Perl-tester | Test::More, Test::MockModule, `t::lib::TestBuilder` (Koha), Devel::Cover |
| Koha-integration | koha-testing-docker (KTD) i CI för flera Koha-versioner |
| Gränssnitt | TypeScript (strikt), ESLint, Prettier, Vitest |
| Helhetstest + tillgänglighet | Playwright + axe-core mot KTD |
| Statisk analys | Semgrep (Perl- och TS-regler), CodeQL (JS/TS), gitleaks |
| Beroenden | Renovate/Dependabot, OSV-Scanner, licenskontroll av SBOM |
| Licenser | REUSE lint |
| Leveranskedja | GitHub Actions fastlåsta på commit-SHA, OpenSSF Scorecard, SLSA-ursprungsintyg |

## Teststrategi

| Lager | Vad | Var |
|---|---|---|
| Enhet (Perl) | Beräkning av mätvärden, tröskelvärden för integritet, validering av konfiguration, kryptoformat | `prove` utan Koha-databas |
| Databasberoende (Perl) | Riktig SQL mot Kohas schema med genererade data (`t::lib::TestBuilder`) | KTD |
| API | OpenAPI-kontrakt, behörigheter (403 för icke-personal), CSRF på osäkra metoder | KTD + `Test::Mojo` |
| Gränssnitt, enhet | Världslägets reducerare, 2D-vyn, fullständiga översättningar | Vitest |
| Helhet | Inloggning → verktygssida → världen visas i 3D och 2D; väg med enbart tangentbord | Playwright |
| Tillgänglighet | axe-core: inga allvarliga/kritiska avvikelser | Playwright |
| Prestanda | `/world` mot en databas med 1 M rader i `statistics` | Nattligt CI-jobb |

## Versioner och releaser

- Semantisk versionering. Pluginens `$VERSION` är den enda sanningskällan; `package.json` synkroniseras med skript.
- Releaser byggs endast från taggar, reproducerbart, signeras två gånger (Sigstore + ML-DSA-65), med SBOM och ursprungsintyg.
- Conventional Commits för läsbar historik och automatiska utkast till ändringslogg.

## Granskning

- Varje pull request kräver ett godkännande från någon annan än upphovspersonen (när det finns två förvaltare; fram till dess en skriftlig självgranskning i PR:en).
- Ändringar i `Privacy`, `Crypto`, behörigheter i `openapi.json` eller lagringstider kräver etiketten "privacy-review" och en extra granskning.
