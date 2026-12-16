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
  view3d: 'Show 3D town',
  view2d: 'Show text view',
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
  townCanvas: '3D view of the town. The same information is available in the text view.',
} as const;

export type MessageKey = keyof typeof en;
type Messages = Readonly<Record<MessageKey, string>>;

const sv: Messages = {
  title: 'Bokstaden',
  intro: 'Ditt bibliotek som en stad som laget bygger tillsammans. Uppdateras varje minut.',
  loading: 'Staden laddas…',
  loadError: 'Staden kunde inte laddas. Försök igen senare.',
  generatedAt: 'Uppdaterad {time}',
  view3d: 'Visa staden i 3D',
  view2d: 'Visa textvy',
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
  townCanvas: '3D-vy av staden. Samma information finns i textvyn.',
};

const uk: Messages = {
  title: 'Bokstaden',
  intro: 'Ваша бібліотека як місто, яке команда будує разом. Оновлюється щохвилини.',
  loading: 'Завантажуємо місто…',
  loadError: 'Не вдалося завантажити місто. Спробуйте пізніше.',
  generatedAt: 'Оновлено {time}',
  view3d: 'Показати 3D-місто',
  view2d: 'Показати текстовий вигляд',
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
  townCanvas: '3D-вигляд міста. Та сама інформація є в текстовому вигляді.',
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
