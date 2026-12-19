# Contributing / Bidra / Як долучитися

## English

Thank you for helping! Please read [docs/en/07-quality.md](docs/en/07-quality.md) first.

1. **Discuss first** for anything larger than a bug fix: open an issue describing the problem.
2. **Set up**: koha-testing-docker with plugins enabled, then `npm ci --ignore-scripts` in `frontend/`.
3. **Branch** from `main`; write commit messages with a short English subject in the imperative.
4. **Sign off** every commit (`git commit -s`) — this certifies the [Developer Certificate of Origin](https://developercertificate.org). CI refuses a commit without it.
5. **Tests and lint** must pass locally: `make check`.
6. **Docs in all three languages**: if you change behaviour, update `docs/en`, `docs/sv` and `docs/uk` (English is the primary version). If you cannot write one of the languages, say so in the PR — a maintainer or translator will help; the PR is merged only when all three are done.
7. **Privacy-sensitive changes** (privacy, crypto, permissions, retention) get the `privacy-review` label.

AI-assisted code is welcome if you have reviewed it and can vouch for it under the DCO.

### Translations of the interface

English, Swedish and Ukrainian are reviewed by the maintainers. The other languages are **drafts that no native speaker has reviewed yet**: German (`de`), Spanish (`es`), French (`fr`), Dutch (`nl`), Polish (`pl`), Portuguese (`pt-BR`, `pt-PT`), Finnish (`fi`), Arabic (`ar`), Persian (`fa`), Hindi (`hi`) and Traditional Chinese (`zh-Hant`). Wrong or clumsy wording there is expected; corrections from librarians who speak the language are very welcome.

- Each draft language is one file, `frontend/src/lang/<code>.ts`. Fix the texts there and open a PR; small fixes need no issue first.
- Keep the placeholders `{k}` and `{days}` and the `${…}` parts as they are. Use the words your Koha translation uses (holds, overdues, transfers).
- `npm test` in `frontend/` checks that every text exists, is not left in English and keeps its placeholders.
- When a native speaker has reviewed a whole language, say so in the PR: the language is then removed from `DRAFT_LANGS` in `frontend/src/i18n.ts` and the draft note at the top of its file.
- A new language is welcome too: copy `frontend/src/lang/de.ts`, translate it and add the language to `LANGS`, `LANG_NAMES`, `DRAFT_LANGS` and `WORDS` in `frontend/src/i18n.ts`. Later the translations will move to Weblate (phase 2).

Community rules: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Svenska

Tack för att du vill hjälpa till! Läs först [docs/sv/07-kvalitet.md](docs/sv/07-kvalitet.md).

1. **Diskutera först** allt som är större än en buggrättning: öppna ett ärende som beskriver problemet.
2. **Förbered**: koha-testing-docker med plugins aktiverade, därefter `npm ci --ignore-scripts` i `frontend/`.
3. **Förgrena** från `main`; skriv commit-meddelanden med en kort engelsk rubrik i imperativ.
4. **Signera** varje commit (`git commit -s`) — det intygar [Developer Certificate of Origin](https://developercertificate.org). CI avvisar en commit utan det.
5. **Tester och lint** måste gå igenom lokalt: `make check`.
6. **Dokumentation på alla tre språken**: om du ändrar beteende, uppdatera `docs/en`, `docs/sv` och `docs/uk` (engelska är huvudversionen). Om du inte kan skriva något av språken, skriv det i PR:en — en förvaltare eller översättare hjälper till; PR:en slås ihop först när alla tre är klara.
7. **Integritetskänsliga ändringar** (integritet, kryptografi, behörigheter, lagringstid) får etiketten `privacy-review`.

AI-assisterad kod välkomnas om du har granskat den och kan stå för den enligt DCO.

### Översättning av gränssnittet

Engelska, svenska och ukrainska granskas av förvaltarna. De övriga språken är **utkast som ingen modersmålstalare har granskat än**: tyska (`de`), spanska (`es`), franska (`fr`), nederländska (`nl`), polska (`pl`), portugisiska (`pt-BR`, `pt-PT`), finska (`fi`), arabiska (`ar`), persiska (`fa`), hindi (`hi`) och traditionell kinesiska (`zh-Hant`). Fel eller klumpiga formuleringar är att vänta där; rättelser från bibliotekarier som talar språket välkomnas varmt.

- Varje utkastspråk är en fil, `frontend/src/lang/<kod>.ts`. Rätta texterna där och öppna en PR; små rättelser behöver inget ärende först.
- Behåll platshållarna `{k}` och `{days}` och delarna `${…}` som de är. Använd de ord som din Koha-översättning använder (reservationer, försenade lån, transporter).
- `npm test` i `frontend/` kontrollerar att varje text finns, inte är kvar på engelska och behåller sina platshållare.
- När en modersmålstalare har granskat ett helt språk, skriv det i PR:en: språket tas då bort från `DRAFT_LANGS` i `frontend/src/i18n.ts`, liksom utkastnoten överst i dess fil.
- Ett nytt språk är också välkommet: kopiera `frontend/src/lang/de.ts`, översätt den och lägg till språket i `LANGS`, `LANG_NAMES`, `DRAFT_LANGS` och `WORDS` i `frontend/src/i18n.ts`. Senare flyttar översättningarna till Weblate (fas 2).

Gemenskapens regler: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Українська

Дякуємо, що хочете допомогти! Спершу прочитайте [docs/uk/07-quality.md](docs/uk/07-quality.md).

1. **Спершу обговоріть** усе, що більше за виправлення помилки: відкрийте issue з описом проблеми.
2. **Підготуйте середовище**: koha-testing-docker з увімкненими плагінами, потім `npm ci --ignore-scripts` у `frontend/`.
3. **Відгалужуйтеся** від `main`; пишіть повідомлення комітів із коротким англійським заголовком у наказовому способі.
4. **Підписуйте** кожен коміт (`git commit -s`) — це засвідчує [Developer Certificate of Origin](https://developercertificate.org). CI відхиляє коміт без підпису.
5. **Тести й лінтинг** мають проходити локально: `make check`.
6. **Документація всіма трьома мовами**: якщо ви змінюєте поведінку, оновіть `docs/en`, `docs/sv` і `docs/uk` (англійська — основна версія). Якщо ви не можете писати однією з мов, напишіть про це в PR — супровідник чи перекладач допоможе; PR зливається лише тоді, коли готові всі три.
7. **Зміни, чутливі до приватності** (приватність, криптографія, дозволи, терміни зберігання), отримують мітку `privacy-review`.

Код, написаний за допомогою ШІ, вітається, якщо ви його переглянули й можете поручитися за нього за DCO.

### Переклади інтерфейсу

Англійську, шведську й українську перевіряють супровідники. Решта мов — це **чернетки, яких ще не перевірив жоден носій мови**: німецька (`de`), іспанська (`es`), французька (`fr`), нідерландська (`nl`), польська (`pl`), португальська (`pt-BR`, `pt-PT`), фінська (`fi`), арабська (`ar`), перська (`fa`), гінді (`hi`) і традиційна китайська (`zh-Hant`). Помилки чи незграбні формулювання там очікувані; виправлення від бібліотекарів, які говорять цією мовою, дуже вітаються.

- Кожна мова-чернетка — це один файл, `frontend/src/lang/<код>.ts`. Виправте тексти там і відкрийте PR; для дрібних виправлень спершу створювати issue не треба.
- Залиште заповнювачі `{k}` і `{days}` та частини `${…}` як є. Використовуйте слова, які вживає ваш переклад Koha (броні, прострочки, перевезення).
- `npm test` у `frontend/` перевіряє, що кожен текст є, не залишився англійською і зберігає свої заповнювачі.
- Коли носій мови перевірить усю мову, напишіть про це в PR: тоді мову прибирають із `DRAFT_LANGS` у `frontend/src/i18n.ts`, а також примітку про чернетку на початку її файлу.
- Нова мова теж вітається: скопіюйте `frontend/src/lang/de.ts`, перекладіть і додайте мову до `LANGS`, `LANG_NAMES`, `DRAFT_LANGS` і `WORDS` у `frontend/src/i18n.ts`. Згодом переклади переїдуть у Weblate (фаза 2).

Правила спільноти: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
