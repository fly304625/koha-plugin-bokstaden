// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

export type Lang = 'en' | 'sv' | 'uk';
export const LANGS: readonly Lang[] = ['en', 'sv', 'uk'];

const en = {
  title: 'Bokstaden',
  intro: 'Your library as a town the team builds together. Updated every minute.',
  loading: 'Loading the town…',
  loadError: 'The town could not be loaded. Please try again later.',
  generatedAt: 'Updated {time}',
  district: 'District',
  checkouts: 'Checkouts today',
  renewals: 'Renewals today',
  returns: 'Returns today',
  localUse: 'Local use today',
  holdsWaiting: 'Holds waiting on the shelf',
  holdsOld: 'Holds waiting too long',
  overdues: 'Overdue items',
  fewerThan: 'fewer than {k}',
  quests: 'Quests',
  questDone: 'done',
  questOpen: 'in progress',
  coins: '{n} coins',
  questCompleted: '{district}: quest "{quest}" completed!',
  'quest.holds.waiting.long': 'Clear the harbour',
  'quest.overdues.down': 'Light the street lamps',
  'quest.town.awake': 'Wake up the town',
  townCanvas: 'The town in 3D. Each district is a branch. The same information is in the text view.',
  viewTown: 'Show the town',
  viewText: 'Show text view',
  fullscreen: 'Full screen',
  exitFullscreen: 'Exit full screen',
  theme: 'Style',
  'theme.cozy': 'Cozy town',
  'theme.winter': 'Winter',
  'theme.desert': 'Desert planet',
  'theme.neon': 'Neon night',
  timeOfDay: 'Time of day',
  now: 'Now',
  close: 'Close',
  wholeTown: 'Whole town',
  questsToday: '{done} of {total} quests',
  coinsToday: '{n} team coins',
  howToRead: 'What do I see?',
  'legend.windows': 'Lit windows show how busy a branch is today, in five levels.',
  'legend.boats': 'Each boat in the harbour is 5 holds waiting on the shelf. Rusty boats have waited too long.',
  'legend.lamps': 'A dark street lamp means overdue items in that branch.',
  'legend.mist': 'Mist over the harbour: fewer than 5 holds. Small numbers are never shown.',
  'legend.life': 'Vans and people on the streets follow the day’s activity.',
  noWebgl: 'This browser cannot show the 3D town. The text view has all the same information.',
} as const;

export type MessageKey = keyof typeof en;
type Messages = Readonly<Record<MessageKey, string>>;

const sv: Messages = {
  title: 'Bokstaden',
  intro: 'Ditt bibliotek som en stad som laget bygger tillsammans. Uppdateras varje minut.',
  loading: 'Staden laddas…',
  loadError: 'Staden kunde inte laddas. Försök igen senare.',
  generatedAt: 'Uppdaterad {time}',
  district: 'Stadsdel',
  checkouts: 'Utlån i dag',
  renewals: 'Omlån i dag',
  returns: 'Återlämningar i dag',
  localUse: 'Lokal användning i dag',
  holdsWaiting: 'Reservationer som väntar på hyllan',
  holdsOld: 'Reservationer som väntat för länge',
  overdues: 'Försenade exemplar',
  fewerThan: 'färre än {k}',
  quests: 'Uppdrag',
  questDone: 'klart',
  questOpen: 'pågår',
  coins: '{n} mynt',
  questCompleted: '{district}: uppdraget "{quest}" är klart!',
  'quest.holds.waiting.long': 'Töm hamnen',
  'quest.overdues.down': 'Tänd gatlyktorna',
  'quest.town.awake': 'Väck staden',
  townCanvas: 'Staden i 3D. Varje stadsdel är en filial. Samma information finns i textvyn.',
  viewTown: 'Visa staden',
  viewText: 'Visa textvy',
  fullscreen: 'Helskärm',
  exitFullscreen: 'Avsluta helskärm',
  theme: 'Stil',
  'theme.cozy': 'Mysig stad',
  'theme.winter': 'Vinter',
  'theme.desert': 'Ökenplanet',
  'theme.neon': 'Neonnatt',
  timeOfDay: 'Tid på dygnet',
  now: 'Nu',
  close: 'Stäng',
  wholeTown: 'Hela staden',
  questsToday: '{done} av {total} uppdrag',
  coinsToday: '{n} lagmynt',
  howToRead: 'Vad ser jag?',
  'legend.windows': 'Tända fönster visar hur mycket som händer i filialen i dag, i fem nivåer.',
  'legend.boats': 'Varje båt i hamnen är 5 reservationer på hyllan. Rostiga båtar har väntat för länge.',
  'legend.lamps': 'En släckt gatlykta betyder försenade exemplar i filialen.',
  'legend.mist': 'Dimma över hamnen: färre än 5 reservationer. Små tal visas aldrig.',
  'legend.life': 'Bilar och människor på gatorna följer dagens aktivitet.',
  noWebgl: 'Den här webbläsaren kan inte visa 3D-staden. Textvyn har samma information.',
};

const uk: Messages = {
  title: 'Bokstaden',
  intro: 'Ваша бібліотека як місто, яке команда будує разом. Оновлюється щохвилини.',
  loading: 'Завантажуємо місто…',
  loadError: 'Не вдалося завантажити місто. Спробуйте пізніше.',
  generatedAt: 'Оновлено {time}',
  district: 'Район',
  checkouts: 'Видачі сьогодні',
  renewals: 'Продовження сьогодні',
  returns: 'Повернення сьогодні',
  localUse: 'Використання в бібліотеці сьогодні',
  holdsWaiting: 'Броні, що чекають на полиці',
  holdsOld: 'Броні, що чекають задовго',
  overdues: 'Прострочені примірники',
  fewerThan: 'менше ніж {k}',
  quests: 'Квести',
  questDone: 'виконано',
  questOpen: 'триває',
  coins: '{n} монет',
  questCompleted: '{district}: квест «{quest}» виконано!',
  'quest.holds.waiting.long': 'Розвантаж гавань',
  'quest.overdues.down': 'Запали ліхтарі',
  'quest.town.awake': 'Розбуди місто',
  townCanvas: 'Місто в 3D. Кожен район — це філія. Та сама інформація є в текстовому вигляді.',
  viewTown: 'Показати місто',
  viewText: 'Показати текстовий вигляд',
  fullscreen: 'На весь екран',
  exitFullscreen: 'Вийти з повноекранного режиму',
  theme: 'Стиль',
  'theme.cozy': 'Затишне місто',
  'theme.winter': 'Зима',
  'theme.desert': 'Пустельна планета',
  'theme.neon': 'Неонова ніч',
  timeOfDay: 'Час доби',
  now: 'Зараз',
  close: 'Закрити',
  wholeTown: 'Усе місто',
  questsToday: '{done} з {total} квестів',
  coinsToday: '{n} монет команди',
  howToRead: 'Що я бачу?',
  'legend.windows': 'Світло у вікнах показує, наскільки жвавий день у філії, п’ятьма рівнями.',
  'legend.boats': 'Кожен човен у гавані означає 5 броней на полиці. Іржаві човни чекають задовго.',
  'legend.lamps': 'Згаслий ліхтар означає прострочені примірники у філії.',
  'legend.mist': 'Туман над гаванню: менше ніж 5 броней. Малих чисел ніколи не видно.',
  'legend.life': 'Фургончики й люди на вулицях відповідають активності дня.',
  noWebgl: 'Цей браузер не може показати 3D-місто. У текстовому вигляді та сама інформація.',
};

export const MESSAGES: Readonly<Record<Lang, Messages>> = { en, sv, uk };

/** Picks the UI language from a BCP 47 tag such as Koha's `<html lang="sv-SE">`. */
export function detectLang(tag: string | null | undefined): Lang {
  const primary = (tag ?? '').toLowerCase().split(/[-_]/)[0];
  return LANGS.find((l) => l === primary) ?? 'en';
}

export type Translate = (key: MessageKey, params?: Readonly<Record<string, string | number>>) => string;

export function translator(lang: Lang): Translate {
  const messages = MESSAGES[lang];
  return (key, params = {}) =>
    messages[key].replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = params[name];
      return value === undefined ? match : String(value);
    });
}

/** Quest titles are looked up by id; unknown ids fall back to the id itself. */
export function questTitle(t: Translate, id: string): string {
  const key = `quest.${id}`;
  return key in en ? t(key as MessageKey) : id;
}
