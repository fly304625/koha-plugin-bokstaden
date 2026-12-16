# Contributing / Bidra

## English

Thank you for helping! Please read [docs/en/07-quality.md](docs/en/07-quality.md) first.

1. **Discuss first** for anything larger than a bug fix: open an issue describing the problem.
2. **Set up**: koha-testing-docker with plugins enabled, then `npm ci --ignore-scripts` in `frontend/`.
3. **Branch** from `main`; use [Conventional Commits](https://www.conventionalcommits.org).
4. **Sign off** every commit (`git commit -s`) — this certifies the [Developer Certificate of Origin](https://developercertificate.org).
5. **Tests and lint** must pass locally: `make check`.
6. **Docs in both languages**: if you change behaviour, update `docs/en` and `docs/sv`. If you cannot write Swedish (or English), say so in the PR — a maintainer or translator will help; the PR is merged only when both are done.
7. **Privacy-sensitive changes** (privacy, crypto, permissions, retention) get the `privacy-review` label.

AI-assisted code is welcome if you have reviewed it and can vouch for it under the DCO.

Translations of the interface: via Weblate (link will be added in phase 2).

Community rules: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Svenska

Tack för att du vill hjälpa till! Läs först [docs/sv/07-kvalitet.md](docs/sv/07-kvalitet.md).

1. **Diskutera först** allt som är större än en buggrättning: öppna ett ärende som beskriver problemet.
2. **Förbered**: koha-testing-docker med plugins aktiverade, därefter `npm ci --ignore-scripts` i `frontend/`.
3. **Förgrena** från `main`; använd [Conventional Commits](https://www.conventionalcommits.org).
4. **Signera** varje commit (`git commit -s`) — det intygar [Developer Certificate of Origin](https://developercertificate.org).
5. **Tester och lint** måste gå igenom lokalt: `make check`.
6. **Dokumentation på båda språken**: om du ändrar beteende, uppdatera `docs/en` och `docs/sv`. Om du inte kan skriva svenska (eller engelska), skriv det i PR:en — en förvaltare eller översättare hjälper till; PR:en slås ihop först när båda är klara.
7. **Integritetskänsliga ändringar** (integritet, kryptografi, behörigheter, lagringstid) får etiketten `privacy-review`.

AI-assisterad kod välkomnas om du har granskat den och kan stå för den enligt DCO.

Översättning av gränssnittet: via Weblate (länk läggs till i fas 2).

Gemenskapens regler: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
