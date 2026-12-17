// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Every word of the game. English, Swedish and Ukrainian live here and are
// reviewed by the maintainers; the other languages live in ./lang, one file
// each, and are drafts until a native speaker has reviewed them (DRAFT_LANGS).
// "{k}" (the small-number threshold) and "{days}" (when a hold counts as old)
// are filled in by localize() with the library's own settings.

import type { BuildingId, KohaPage, Refusal, Res, StormKind } from './model';
import type { PickKind } from './town3d';
import type { ThemeId } from './themes';
import { ar } from './lang/ar';
import { de } from './lang/de';
import { es } from './lang/es';
import { fa } from './lang/fa';
import { fi } from './lang/fi';
import { fr } from './lang/fr';
import { hi } from './lang/hi';
import { nl } from './lang/nl';
import { pl } from './lang/pl';
import { ptBR } from './lang/pt-BR';
import { ptPT } from './lang/pt-PT';
import { zhHant } from './lang/zh-Hant';

/** BCP 47 tags, in the order the languages are offered. */
export const LANGS = [
  'en',
  'sv',
  'uk',
  'de',
  'es',
  'fr',
  'nl',
  'pl',
  'pt-BR',
  'pt-PT',
  'fi',
  'ar',
  'fa',
  'hi',
  'zh-Hant',
] as const;
export type Lang = (typeof LANGS)[number];

/** Each language's name in that language. */
export const LANG_NAMES: Readonly<Record<Lang, string>> = {
  en: 'English',
  sv: 'Svenska',
  uk: 'Українська',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  nl: 'Nederlands',
  pl: 'Polski',
  'pt-BR': 'Português (Brasil)',
  'pt-PT': 'Português (Portugal)',
  fi: 'Suomi',
  ar: 'العربية',
  fa: 'فارسی',
  hi: 'हिन्दी',
  'zh-Hant': '繁體中文',
};

/** Languages whose texts no native speaker has reviewed yet. */
export const DRAFT_LANGS: ReadonlySet<Lang> = new Set<Lang>([
  'de',
  'es',
  'fr',
  'nl',
  'pl',
  'pt-BR',
  'pt-PT',
  'fi',
  'ar',
  'fa',
  'hi',
  'zh-Hant',
]);

const RTL: ReadonlySet<Lang> = new Set<Lang>(['ar', 'fa']);

/** Writing direction of a language, for the dir attribute. */
export function textDirection(lang: Lang): 'ltr' | 'rtl' {
  return RTL.has(lang) ? 'rtl' : 'ltr';
}

type PerWorld<T> = Readonly<Record<ThemeId, T>>;
type N = (n: string) => string;

export interface Words {
  readonly title: string;
  readonly banner: string;
  readonly source: string;
  readonly badge: string;
  readonly worlds: PerWorld<string>;
  readonly worldLine: PerWorld<string>;
  readonly days: readonly string[];
  readonly week: (w: number, of: number) => string;
  readonly hours: string;
  readonly endDay: string;
  readonly youWork: string;
  readonly res: PerWorld<Readonly<Record<Res, string>>>;
  readonly cap: (n: number) => string;
  readonly storm: PerWorld<Readonly<Record<StormKind, string>>>;
  readonly stormGoal: Readonly<Record<StormKind, string>>;
  readonly stormBar: (q: string) => string;
  readonly dam: string;
  readonly damNote: (pct: number) => string;
  readonly chooseStorm: string;
  readonly things: PerWorld<Readonly<Record<'boat' | 'van' | 'lamp' | 'bird' | 'walker', string>>>;
  readonly buildings: Readonly<Record<BuildingId, string>>;
  readonly buildingsDunes: Partial<Record<BuildingId, string>>;
  readonly bonus: Readonly<Record<BuildingId, string>>;
  readonly pages: Readonly<Record<KohaPage, string>>;
  readonly tasks: Readonly<Record<KohaPage, string>>;
  readonly todayTasks: string;
  readonly noTasks: string;
  readonly work: Readonly<Record<KohaPage, string>>;
  readonly workDone: Readonly<Record<KohaPage, string>>;
  readonly noHours: string;
  readonly openKoha: string;
  readonly kohaNote: string;
  readonly kohaPath: string;
  readonly fewer: string;
  readonly boatCard: (n: string, boats: number, old: string) => string;
  readonly vanCard: (to: string, n: string) => string;
  readonly lampCard: (dark: boolean, n: string) => string;
  readonly birdCard: string;
  readonly thank: (name: string) => string;
  readonly thanked: (name: string) => string;
  readonly districtCard: (holds: string, overdues: string, transit: string) => string;
  readonly hints: readonly string[];
  readonly hintTask: (task: string) => string;
  readonly hintStorm: (storm: string, q: string) => string;
  readonly plotCard: string;
  readonly lockedNote: string;
  readonly build: string;
  readonly siteCard: (name: string) => string;
  readonly contribute: string;
  readonly shared: string;
  readonly helpers: (n: number, of: number) => string;
  readonly convert: string;
  readonly gift: (to: string) => string;
  readonly lampStreet: string;
  readonly lampStreetDone: string;
  readonly notEnough: string;
  readonly builtToast: (name: string, where: string) => string;
  readonly taskToast: (task: string, where: string) => string;
  readonly income: (parts: string) => string;
  readonly smallIncome: string;
  readonly weekWon: (storm: string, reward: string) => string;
  readonly weekPartial: (storm: string) => string;
  readonly weekPassed: (storm: string) => string;
  readonly chapters: PerWorld<readonly string[]>;
  readonly nextWeek: string;
  readonly close: string;
  readonly help: string;
  readonly intro: readonly string[];
  readonly start: string;
  readonly privacy: string;
  readonly yourBranch: string;
  readonly otherBranch: string;
  readonly cityLevel: (n: number) => string;
  readonly reacted: Readonly<Record<PickKind, string>>;
  readonly q: N;
  readonly appTitle: string;
  readonly introPlugin: readonly string[];
  readonly loading: string;
  readonly loadError: string;
  readonly refused: Readonly<Record<Refusal, string>>;
  readonly calm: string;
  readonly daysLeft: (n: number) => string;
  readonly kohaNewTab: string;
  readonly noBranch: string;
  readonly worldsLabel: string;
  readonly textView: string;
  readonly townView: string;
  readonly fullscreen: string;
  readonly exitFullscreen: string;
  readonly noWebgl: string;
  readonly districts: string;
  readonly resources: string;
  readonly plots: string;
  readonly plotState: (state: 'locked' | 'empty' | 'site' | 'built', name: string) => string;
  readonly weekReport: string;
  readonly progress: (q: string) => string;
  /** Accessible name of the language menu. */
  readonly language: string;
}

const quarters = (q: string): string => q;

const uk: Words = {
  title: 'Bokstaden: демо',
  banner:
    'Демо гри. Вигадані філії й числа, усе рахується у вашому браузері; «Koha» тут лише імітація. Нічого нікуди не надсилається.',
  source: 'Вихідний код',
  badge: 'Демо',
  worlds: { city: 'Місто', dunes: 'Караван крізь дюни', deep: 'Підводна експедиція', sky: 'Небесні острови' },
  worldLine: {
    city: 'Бібліотека як місто, яке команда будує разом.',
    dunes: 'Бібліотеки-оази на бурштиновій планеті. Між ними ходять каравани з книжками.',
    deep: 'Станції-куполи на дні океану. Підводні човни возять книжки між ними.',
    sky: 'Кожна філія на своєму летючому острові. Між ними літають дирижаблі.',
  },
  days: ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота', 'Неділя'],
  week: (w, of) => `Тиждень ${String(w)} з ${String(of)}`,
  hours: 'Робочі години',
  endDay: 'Завершити день',
  youWork: 'Ви працюєте у філії',
  res: {
    city: { light: 'Світло', bricks: 'Цегла', cargo: 'Вантаж', sparks: 'Іскри' },
    dunes: { light: 'Сяйво', bricks: 'Глина', cargo: 'Вантаж каравану', sparks: 'Бурштин' },
    deep: { light: 'Сяйво', bricks: 'Корал', cargo: 'Вантаж', sparks: 'Перли' },
    sky: { light: 'Сонце', bricks: 'Деревина', cargo: 'Вантаж', sparks: "Пір'я" },
  },
  cap: (n) => `ліміт ${String(n)}; склад знімає ліміт`,
  storm: {
    city: { harbour: 'Шторм: переповнена гавань', lamps: 'Шторм: згаслі ліхтарі', transit: 'Шторм: застряглі вантажі' },
    dunes: {
      harbour: 'Піщана буря біля воріт оаз',
      lamps: 'Буря гасить вогні на дюнах',
      transit: 'Буря засипає караванні шляхи',
    },
    deep: { harbour: 'Мул у шлюзах', lamps: 'Темна течія', transit: 'Течія зносить батискафи' },
    sky: { harbour: 'Гроза над причалами', lamps: 'Гроза гасить сигнальні ліхтарі', transit: 'Вітер рве канати' },
  },
  stormGoal: {
    harbour: 'Цього тижня вдвічі менше броней, що чекають понад {days} днів (рахуються лише ті, що читачі забрали)',
    lamps: 'Цього тижня повернути половину прострочених примірників (зміна терміну не рахується)',
    transit: 'Цього тижня вдвічі менше перевезень, що в дорозі',
  },
  stormBar: (q) => `Місто відбило ${q} шторму`,
  dam: 'Вкласти 10 у дамбу',
  damNote: (pct) => `Дамба: ${String(pct)}%. Вона знижує мету шторму щонайбільше на 20%, але не замінює роботу.`,
  chooseStorm: 'Маяк бачить два шторми. Оберіть, який зустрічати:',
  things: {
    city: { boat: 'Корабель', van: 'Фургон', lamp: 'Ліхтар', bird: 'Птахи', walker: 'Мешканець' },
    dunes: {
      boat: 'Ровер каравану',
      van: 'Караван',
      lamp: 'Сигнальний вогонь',
      bird: 'Птахи',
      walker: 'Мешканець оази',
    },
    deep: {
      boat: 'Підводний човен',
      van: 'Батискаф',
      lamp: 'Маяк дна',
      bird: 'Зграя риб',
      walker: 'Мешканець станції',
    },
    sky: { boat: 'Дирижабль', van: 'Гондола', lamp: 'Сигнальний ліхтар', bird: 'Птахи', walker: 'Острів’янин' },
  },
  buildings: {
    workshop: 'Майстерня',
    warehouse: 'Склад',
    pier: 'Пристань',
    lighthouse: 'Маяк',
    bridge: 'Міст до сусіда',
    garden: 'Читальний сад',
    townhall: 'Ратуша',
    fountain: 'Фонтан',
    statue: 'Статуя',
    gazebo: 'Альтанка',
  },
  buildingsDunes: {
    warehouse: 'Колодязь роси',
    lighthouse: 'Сигнальна вежа',
    pier: 'Караван-сарай',
    townhall: 'Палац оаз',
  },
  bonus: {
    workshop: 'Раз на день: 3 найбільшого ресурсу → 1 іскра.',
    warehouse: 'Знімає ліміт 150 на кожен ресурс.',
    pier: 'Шторм гавані вимагає на 5% менше.',
    lighthouse: 'Показує два шторми наперед і дає вибрати.',
    bridge: 'Можна дарувати ресурси сусідній філії.',
    garden: 'Відкриває квести туману (якість даних, фаза 2).',
    townhall: 'Спільна будова 3+ філій: рівень міста й нова ділянка всім.',
    fountain: 'Рідкісна: лише за відбитий шторм.',
    statue: 'Рідкісна: лише за відбитий шторм.',
    gazebo: 'Рідкісна: лише за відбитий шторм.',
  },
  pages: {
    waiting: 'Броні до видачі',
    pending: 'Броні до виконання',
    overdue: 'Прострочки',
    transfers: 'Перевезення до отримання',
    circulation: 'Обіг',
  },
  tasks: {
    waiting: 'Розвантаж гавань: броні, що чекають понад {days} днів',
    pending: 'Зніми з полиць броні до виконання',
    overdue: 'Запали ліхтарі: поверни {k} прострочених',
    transfers: 'Прийми вантажі з дороги',
    circulation: 'Обіг',
  },
  todayTasks: 'Доручення дня',
  noTasks: 'Сьогодні проблем менше {k}. Відпочивайте.',
  work: {
    waiting: 'Зателефонувати читачам, чиї броні чекають понад {days} днів',
    pending: 'Зняти броні з полиць і поставити на полицю видачі',
    overdue: 'Надіслати нагадування про прострочки',
    transfers: 'Прийняти посилки, що прибули',
    circulation: 'Тут нічого робити: видачі залежать від читачів',
  },
  workDone: {
    waiting: 'Читачі прийшли й забрали броні. Кораблі відпливають.',
    pending: 'Броні на полиці видачі. У гавань прибули кораблі.',
    overdue: 'Частину прострочених повернули. Ліхтарі загоряються.',
    transfers: 'Посилки прийнято. Фургони вільні.',
    circulation: '',
  },
  noHours: 'Робочі години на сьогодні скінчились. Завершіть день.',
  openKoha: 'Відкрити в Koha',
  kohaNote:
    'Імітація Koha для демо. У плагіні ця кнопка відкриває справжню сторінку Koha з фільтром за філією, з правами працівника.',
  kohaPath: 'Сторінка',
  fewer: 'менше {k}',
  boatCard: (n, boats, old) =>
    `Броні на полиці: ${n}. Кораблів по 5 броней: ${String(boats)}. Чекають понад {days} днів: ${old}.`,
  vanCard: (to, n) => `Перевезення до ${to}: у дорозі ${n}.`,
  lampCard: (dark, n) =>
    dark ? `Ліхтар згас: у районі ${n} прострочених.` : 'Ліхтар світить. Прострочок у цьому кварталі немає.',
  birdCard: 'Птахи носять подяки. Кому з команд подякувати сьогодні?',
  thank: (name) => `Подякувати: ${name}`,
  thanked: (name) => `Подяку для ${name} надіслано. Над районом злетить ліхтарик.`,
  districtCard: (holds, overdues, transit) =>
    `Броні на полиці: ${holds}. Прострочки: ${overdues}. У дорозі: ${transit}.`,
  hints: [
    'Кожен корабель у гавані — це 5 броней. Іржаві чекають понад {days} днів.',
    'Ліхтарі гаснуть від прострочок. Натисни на темний ліхтар.',
    'Птахи носять подяки іншим філіям. Натисни на зграю.',
    'Порожня ділянка з табличкою чекає на будівлю.',
    'Ресурси не згорають. Пропущений день нічого не забирає.',
    'За клік ресурсів не дають. Лише за справжню роботу в Koha.',
  ],
  hintTask: (task) => `Сьогодні важливо: «${task}». Відкрий це в Koha з панелі зліва.`,
  hintStorm: (storm, q) => `${storm}! Місто вже відбило ${q}. Кожна філія допомагає своєю роботою.`,
  plotCard: 'Порожня ділянка. Що будуємо?',
  lockedNote: 'Нові ділянки відкривають ліхтарна вулиця й ратуша.',
  build: 'Закласти',
  siteCard: (name) => `Будується: ${name}.`,
  contribute: 'Докласти ресурси',
  shared: 'Спільна будова',
  helpers: (n, of) => `Допомагають філій: ${String(n)} із ${String(of)} потрібних`,
  convert: 'Переробити 3 → 1 іскру',
  gift: (to) => `Подарувати 10 найбільшого ресурсу філії ${to}`,
  lampStreet: 'Прокласти ліхтарну вулицю (30 світла): +1 ділянка',
  lampStreetDone: 'Ліхтарна вулиця вже є.',
  notEnough: 'Поки не вистачає ресурсів.',
  builtToast: (name, where) => `${where}: збудовано «${name}»!`,
  taskToast: (task, where) => `${where}: доручення «${task}» виконано, +2 іскри.`,
  income: (parts) => `За день філія заробила: ${parts}.`,
  smallIncome: 'Подій за день менше {k}, тому філія отримала фіксований мінімум.',
  weekWon: (storm, reward) =>
    `${storm}: відбито! Свято в усьому місті й рідкісна будівля «${reward}» кожній філії, у якої є вільна ділянка.`,
  weekPartial: (storm) => `${storm}: відбито наполовину. Кожна філія отримує 2 іскри.`,
  weekPassed: (storm) => `${storm} минув. Нічого не втрачено; наступного тижня — новий шанс.`,
  chapters: {
    city: ['Глава 1. Місто прокидається.', 'Глава 2. Перший корабель із далекої гавані.', 'Глава 3. Свято ліхтарів.'],
    dunes: [
      'Глава 1. Буря стихла, і з-під піску з’явилася стара карта караванних шляхів.',
      'Глава 2. Карта веде до забутої оази, де колись стояла бібліотека.',
      'Глава 3. Над дюнами знову горять сигнальні вогні: караван повертається.',
    ],
    deep: [
      'Глава 1. Течія відкрила вхід у підводну печеру зі старим кораблем.',
      'Глава 2. У трюмі корабля — скриня з бортовими журналами.',
      'Глава 3. Журнали ведуть до нової станції на краю западини.',
    ],
    sky: [
      'Глава 1. Після грози над хмарами з’явився новий острів.',
      'Глава 2. На острові — покинута вежа з картою вітрів.',
      'Глава 3. Карта вітрів показує шлях до далекого архіпелагу.',
    ],
  },
  nextWeek: 'Новий тиждень',
  close: 'Закрити',
  help: 'Як грати',
  intro: [
    'Ви — команда філії Hamnen. Робота в Koha дає філії ресурси.',
    'Зліва — доручення дня зі справжніх проблем. «Відкрити в Koha» веде на сторінку, де цю роботу роблять (тут імітація).',
    'Натискайте на все живе: кораблі, фургони, людей, ліхтарі, птахів, ділянки. Кожен об’єкт показує стан і дає дію.',
    'Раз на тиждень місто разом відбиває шторм. «Завершити день» прокручує час; тиждень проходить за кілька хвилин.',
  ],
  start: 'Почати',
  privacy: 'Лише суми по філіях; числа менше {k} приховано. Жодних назв, читачів чи працівників.',
  yourBranch: 'ваша філія',
  otherBranch: 'інша філія: будувати можна лише у своїй',
  cityLevel: (n) => `Рівень міста ${String(n)}`,
  reacted: {
    boat: 'Гу-ду!',
    van: 'Біп-біп!',
    walker: 'Привіт!',
    lamp: 'Блим…',
    bird: 'Фрр!',
    building: 'Тук-тук!',
    plot: 'Тут можна будувати',
    site: 'Стук молотків',
  },
  q: quarters,
  appTitle: 'Bokstaden',
  introPlugin: [
    'Ви — команда своєї філії. Робота в Koha дає філії ресурси: щоранку за вчорашній день.',
    'Зліва — доручення дня зі справжніх проблем філії. «Відкрити в Koha» веде на сторінку, де цю роботу роблять. Доручення зараховується, коли робота справді зроблена.',
    'Натискайте на все живе: кораблі, фургони, людей, ліхтарі, птахів, ділянки. Кожен об’єкт показує стан і дає дію.',
    'Раз на тиждень місто разом відбиває шторм. Шторм нічого не забирає; відбитий шторм дає рідкісну будівлю.',
  ],
  loading: 'Завантаження міста…',
  loadError: 'Не вдалося завантажити місто. Спробуйте оновити сторінку.',
  refused: {
    resources: 'Поки не вистачає ресурсів.',
    taken: 'Ця ділянка вже зайнята.',
    used: 'Сьогодні це вже зроблено.',
    done: 'Це вже збудовано.',
    full: 'Дамба вже повна.',
    no_storm: 'Цього тижня шторму немає.',
    choice: 'Шторм уже обрано.',
    again: 'Сьогодні ви вже дякували цій команді.',
    limit: 'Ця команда сьогодні вже отримала багато подяк.',
    csrf: 'Сесія застаріла. Оновіть сторінку.',
    no_branch: 'Увійдіть у Koha з філією, щоб будувати.',
    slot: 'Ця ділянка поки закрита.',
    item: 'Так не можна.',
    not_yours: 'Будувати можна лише у своїй філії.',
    change: 'Не вдалося. Спробуйте ще раз.',
  },
  calm: 'Цього тижня шторму немає: у бібліотеці спокійно.',
  daysLeft: (n) => `До кінця тижня: ${String(n)} дн.`,
  kohaNewTab: 'Відкривається в новій вкладці, з вашими правами в Koha.',
  noBranch: 'Ви не прив’язані до філії, тож можете дивитися, але не будувати.',
  worldsLabel: 'Світи',
  textView: 'Текстовий вигляд',
  townView: 'Показати місто',
  fullscreen: 'На весь екран',
  exitFullscreen: 'Вийти з повного екрана',
  noWebgl: 'Цей браузер не показує 3D, тому місто подано текстом.',
  districts: 'Філії',
  resources: 'Ресурси',
  plots: 'Ділянки',
  plotState: (state, name) =>
    state === 'locked' ? 'закрита' : state === 'empty' ? 'вільна' : state === 'site' ? `будується: ${name}` : name,
  weekReport: 'Підсумок тижня',
  progress: (q) => `Поступ: ${q}`,
  language: 'Мова',
};

const en: Words = {
  ...uk,
  title: 'Bokstaden: demo',
  banner:
    'Game demo. Made-up branches and numbers, computed in your browser; "Koha" here is only a stand-in. Nothing is sent anywhere.',
  source: 'Source code',
  badge: 'Demo',
  worlds: { city: 'Town', dunes: 'Caravan across the dunes', deep: 'Undersea expedition', sky: 'Sky islands' },
  worldLine: {
    city: 'The library as a town the team builds together.',
    dunes: 'Oasis libraries on an amber planet, linked by caravans of books.',
    deep: 'Dome stations on the ocean floor; submarines carry the books.',
    sky: 'Each branch on its own floating island; airships fly between them.',
  },
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  week: (w, of) => `Week ${String(w)} of ${String(of)}`,
  hours: 'Work hours',
  endDay: 'End the day',
  youWork: 'You work at',
  res: {
    city: { light: 'Light', bricks: 'Bricks', cargo: 'Cargo', sparks: 'Sparks' },
    dunes: { light: 'Radiance', bricks: 'Clay', cargo: 'Caravan cargo', sparks: 'Amber' },
    deep: { light: 'Glow', bricks: 'Coral', cargo: 'Cargo', sparks: 'Pearls' },
    sky: { light: 'Sunlight', bricks: 'Timber', cargo: 'Cargo', sparks: 'Feathers' },
  },
  cap: (n) => `limit ${String(n)}; a warehouse lifts it`,
  storm: {
    city: { harbour: 'Storm: harbour overflow', lamps: 'Storm: lamps going out', transit: 'Storm: stranded cargo' },
    dunes: {
      harbour: 'Sandstorm at the oasis gates',
      lamps: 'Storm puts out the dune fires',
      transit: 'Storm buries the caravan roads',
    },
    deep: {
      harbour: 'Silt in the airlocks',
      lamps: 'The dark current',
      transit: 'Current sweeps the bathyscaphes away',
    },
    sky: {
      harbour: 'Thunder over the docks',
      lamps: 'Thunder puts out the signal lanterns',
      transit: 'Wind tears the cables',
    },
  },
  stormGoal: {
    harbour: 'This week, halve the holds waiting over {days} days (only holds patrons picked up count)',
    lamps: 'This week, bring back half of the overdue items (changing due dates does not count)',
    transit: 'This week, halve the items in transit',
  },
  stormBar: (q) => `The town has held back ${q} of the storm`,
  dam: 'Put 10 into the dam',
  damNote: (pct) => `Dam: ${String(pct)}%. It lowers the storm's goal by at most 20%; it never replaces the work.`,
  chooseStorm: 'The lighthouse sees two storms. Choose which to meet:',
  things: {
    city: { boat: 'Ship', van: 'Van', lamp: 'Street lamp', bird: 'Birds', walker: 'Townsperson' },
    dunes: { boat: 'Caravan rover', van: 'Caravan', lamp: 'Signal fire', bird: 'Birds', walker: 'Oasis dweller' },
    deep: {
      boat: 'Submarine',
      van: 'Bathyscaphe',
      lamp: 'Seabed beacon',
      bird: 'School of fish',
      walker: 'Station crew',
    },
    sky: { boat: 'Airship', van: 'Gondola', lamp: 'Signal lantern', bird: 'Birds', walker: 'Islander' },
  },
  buildings: {
    workshop: 'Workshop',
    warehouse: 'Warehouse',
    pier: 'Pier',
    lighthouse: 'Lighthouse',
    bridge: 'Bridge to a neighbour',
    garden: 'Reading garden',
    townhall: 'Town hall',
    fountain: 'Fountain',
    statue: 'Statue',
    gazebo: 'Gazebo',
  },
  buildingsDunes: {
    warehouse: 'Dew well',
    lighthouse: 'Signal tower',
    pier: 'Caravanserai',
    townhall: 'Hall of oases',
  },
  bonus: {
    workshop: 'Once a day: 3 of your largest resource → 1 spark.',
    warehouse: 'Lifts the 150 limit on every resource.',
    pier: 'The harbour storm needs 5% less.',
    lighthouse: 'Shows two storms ahead and lets the town choose.',
    bridge: 'Lets the team give resources to the neighbouring branch.',
    garden: 'Unlocks fog quests (data quality, phase 2).',
    townhall: 'Built by 3+ branches together: town level up and a new plot for everyone.',
    fountain: 'Rare: only for a storm held back.',
    statue: 'Rare: only for a storm held back.',
    gazebo: 'Rare: only for a storm held back.',
  },
  pages: {
    waiting: 'Holds awaiting pickup',
    pending: 'Holds to pull',
    overdue: 'Overdues',
    transfers: 'Transfers to receive',
    circulation: 'Circulation',
  },
  tasks: {
    waiting: 'Clear the harbour: holds waiting over {days} days',
    pending: 'Pull the holds from the shelves',
    overdue: 'Light the lamps: bring back {k} overdue items',
    transfers: 'Receive the cargo on the road',
    circulation: 'Circulation',
  },
  todayTasks: "Today's tasks",
  noTasks: 'Fewer than {k} problems today. Take it easy.',
  work: {
    waiting: 'Call the patrons whose holds have waited over {days} days',
    pending: 'Pull the holds and put them on the pickup shelf',
    overdue: 'Send overdue reminders',
    transfers: 'Receive the parcels that arrived',
    circulation: 'Nothing to do here: loans depend on patrons',
  },
  workDone: {
    waiting: 'Patrons came and picked up their holds. The ships sail away.',
    pending: 'Holds are on the pickup shelf. Ships arrive in the harbour.',
    overdue: 'Some overdue items came back. The lamps light up.',
    transfers: 'Parcels received. The vans are free.',
    circulation: '',
  },
  noHours: 'No work hours left today. End the day.',
  openKoha: 'Open in Koha',
  kohaNote:
    "A stand-in for Koha in this demo. In the plugin this button opens the real Koha page filtered to the branch, with the staff member's own permissions.",
  kohaPath: 'Page',
  fewer: 'fewer than {k}',
  boatCard: (n, boats, old) =>
    `${n} holds on the shelf (${String(boats)} × 5 on the ships). Waiting over {days} days: ${old}.`,
  vanCard: (to, n) => `Transfers to ${to}: ${n} on the road.`,
  lampCard: (dark, n) =>
    dark ? `The lamp is out: ${n} overdue items in this district.` : 'The lamp is lit. No overdues on this block.',
  birdCard: 'The birds carry thanks. Which team would you like to thank today?',
  thank: (name) => `Thank ${name}`,
  thanked: (name) => `Thanks sent to ${name}. A lantern rises over their district.`,
  districtCard: (holds, overdues, transit) =>
    `Holds on the shelf: ${holds}. Overdues: ${overdues}. In transit: ${transit}.`,
  hints: [
    'Each ship in the harbour is 5 holds. Rusty ones have waited over {days} days.',
    'Lamps go out for overdues. Click a dark lamp.',
    'The birds carry thanks to other branches. Click the flock.',
    'An empty plot with a sign is waiting for a building.',
    'Resources never expire. A missed day takes nothing away.',
    'Clicks earn nothing. Only real work in Koha does.',
  ],
  hintTask: (task) => `Important today: "${task}". Open it in Koha from the panel on the left.`,
  hintStorm: (storm, q) => `${storm}! The town has held back ${q}. Every branch helps with its own work.`,
  plotCard: 'An empty plot. What shall we build?',
  lockedNote: 'New plots come with the lamp street and the town hall.',
  build: 'Start building',
  siteCard: (name) => `Being built: ${name}.`,
  contribute: 'Add resources',
  shared: 'Shared building',
  helpers: (n, of) => `Branches helping: ${String(n)} of the ${String(of)} needed`,
  convert: 'Turn 3 into 1 spark',
  gift: (to) => `Give 10 of your largest resource to ${to}`,
  lampStreet: 'Lay a lamp street (30 light): +1 plot',
  lampStreetDone: 'The lamp street is built.',
  notEnough: 'Not enough resources yet.',
  builtToast: (name, where) => `${where}: "${name}" is built!`,
  taskToast: (task, where) => `${where}: task "${task}" done, +2 sparks.`,
  income: (parts) => `Today the branch earned: ${parts}.`,
  smallIncome: 'Fewer than {k} events today, so the branch got the flat minimum.',
  weekWon: (storm, reward) =>
    `${storm}: held back! A festival across the town, and a rare "${reward}" for every branch with a free plot.`,
  weekPartial: (storm) => `${storm}: half held back. Every branch gets 2 sparks.`,
  weekPassed: (storm) => `${storm} has passed. Nothing was lost; next week brings a new chance.`,
  chapters: {
    city: [
      'Chapter 1. The town wakes up.',
      'Chapter 2. The first ship from a far harbour.',
      'Chapter 3. The festival of lamps.',
    ],
    dunes: [
      'Chapter 1. The storm dies down and an old map of caravan roads lies uncovered in the sand.',
      'Chapter 2. The map leads to a forgotten oasis that once had a library.',
      'Chapter 3. Signal fires burn on the dunes again: the caravan is coming home.',
    ],
    deep: [
      'Chapter 1. The current opens an undersea cave with an old ship inside.',
      "Chapter 2. In the ship's hold: a chest of logbooks.",
      'Chapter 3. The logbooks lead to a new station at the edge of the trench.',
    ],
    sky: [
      'Chapter 1. After the thunder, a new island appears above the clouds.',
      'Chapter 2. On the island: an empty tower with a map of the winds.',
      'Chapter 3. The map of the winds shows the way to a far archipelago.',
    ],
  },
  nextWeek: 'New week',
  close: 'Close',
  help: 'How to play',
  intro: [
    'You are the team of the Hamnen branch. Work in Koha earns your branch resources.',
    'On the left: today\'s tasks, drawn from real problems. "Open in Koha" leads to the page where that work is done (a stand-in here).',
    'Click everything that lives: ships, vans, people, lamps, birds, plots. Each shows its state and offers an action.',
    'Once a week the whole town holds back a storm together. "End the day" moves time on; a week takes a few minutes.',
  ],
  start: 'Start',
  privacy: 'Branch totals only; numbers below {k} are hidden. No titles, patrons or staff.',
  yourBranch: 'your branch',
  otherBranch: 'another branch: you can build only in your own',
  cityLevel: (n) => `Town level ${String(n)}`,
  reacted: {
    boat: 'Toot!',
    van: 'Beep beep!',
    walker: 'Hello!',
    lamp: 'Flicker…',
    bird: 'Whoosh!',
    building: 'Knock knock!',
    plot: 'You can build here',
    site: 'Hammers at work',
  },
  appTitle: 'Bokstaden',
  introPlugin: [
    'You are the team of your branch. Work in Koha earns your branch resources, every morning for the day before.',
    'On the left: today\'s tasks, drawn from your branch\'s real problems. "Open in Koha" leads to the page where that work is done. A task counts when the work is really done.',
    'Click everything that lives: ships, vans, people, lamps, birds, plots. Each shows its state and offers an action.',
    'Once a week the whole town holds back a storm together. A storm takes nothing away; a storm held back brings a rare building.',
  ],
  loading: 'Loading the town…',
  loadError: 'Could not load the town. Try reloading the page.',
  refused: {
    resources: 'Not enough resources yet.',
    taken: 'This plot is taken.',
    used: 'Already done today.',
    done: 'Already built.',
    full: 'The dam is full.',
    no_storm: 'No storm this week.',
    choice: 'The storm has already been chosen.',
    again: 'You already thanked this team today.',
    limit: 'This team has had a lot of thanks today already.',
    csrf: 'Your session is out of date. Reload the page.',
    no_branch: 'Log in to Koha at a branch to build.',
    slot: 'This plot is not open yet.',
    item: 'That is not possible.',
    not_yours: 'You can only build in your own branch.',
    change: 'That did not work. Try again.',
  },
  calm: 'No storm this week: the library is calm.',
  daysLeft: (n) => `Days left this week: ${String(n)}`,
  kohaNewTab: 'Opens in a new tab, with your own Koha permissions.',
  noBranch: 'You are not logged in at a branch, so you can look but not build.',
  worldsLabel: 'Worlds',
  textView: 'Text view',
  townView: 'Show the town',
  fullscreen: 'Full screen',
  exitFullscreen: 'Exit full screen',
  noWebgl: 'This browser cannot show 3D, so the town is shown as text.',
  districts: 'Branches',
  resources: 'Resources',
  plots: 'Plots',
  plotState: (state, name) =>
    state === 'locked' ? 'locked' : state === 'empty' ? 'free' : state === 'site' ? `being built: ${name}` : name,
  weekReport: 'The week',
  progress: (q) => `Progress: ${q}`,
  language: 'Language',
};

const sv: Words = {
  ...en,
  title: 'Bokstaden: demo',
  banner:
    'Speldemo. Påhittade filialer och siffror som räknas fram i din webbläsare; ”Koha” är här bara en attrapp. Inget skickas någonstans.',
  source: 'Källkod',
  badge: 'Demo',
  worlds: { city: 'Staden', dunes: 'Karavanen över dynerna', deep: 'Undervattensexpeditionen', sky: 'Himmelsöarna' },
  worldLine: {
    city: 'Biblioteket som en stad som laget bygger tillsammans.',
    dunes: 'Oasbibliotek på en bärnstensplanet, förbundna av bokkaravaner.',
    deep: 'Kupolstationer på havsbotten; ubåtar fraktar böckerna.',
    sky: 'Varje filial på sin egen svävande ö; luftskepp flyger mellan dem.',
  },
  days: ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'],
  week: (w, of) => `Vecka ${String(w)} av ${String(of)}`,
  hours: 'Arbetstimmar',
  endDay: 'Avsluta dagen',
  youWork: 'Du arbetar på',
  res: {
    city: { light: 'Ljus', bricks: 'Tegel', cargo: 'Last', sparks: 'Gnistor' },
    dunes: { light: 'Glans', bricks: 'Lera', cargo: 'Karavanlast', sparks: 'Bärnsten' },
    deep: { light: 'Sken', bricks: 'Korall', cargo: 'Last', sparks: 'Pärlor' },
    sky: { light: 'Solljus', bricks: 'Virke', cargo: 'Last', sparks: 'Fjädrar' },
  },
  cap: (n) => `gräns ${String(n)}; ett förråd tar bort den`,
  storm: {
    city: { harbour: 'Storm: full hamn', lamps: 'Storm: lyktorna slocknar', transit: 'Storm: last som fastnat' },
    dunes: {
      harbour: 'Sandstorm vid oasernas portar',
      lamps: 'Stormen släcker eldarna på dynerna',
      transit: 'Stormen begraver karavanvägarna',
    },
    deep: { harbour: 'Slam i slussarna', lamps: 'Den mörka strömmen', transit: 'Strömmen sveper bort batyskaferna' },
    sky: { harbour: 'Åska över bryggorna', lamps: 'Åskan släcker signallyktorna', transit: 'Vinden sliter i linorna' },
  },
  stormGoal: {
    harbour:
      'Den här veckan: halvera reservationerna som väntat över {days} dagar (bara de som låntagare hämtat räknas)',
    lamps: 'Den här veckan: få tillbaka hälften av de försenade exemplaren (ändrade förfallodatum räknas inte)',
    transit: 'Den här veckan: halvera exemplaren under transport',
  },
  stormBar: (q) => `Staden har hållit emot ${q} av stormen`,
  dam: 'Lägg 10 i dammen',
  damNote: (pct) => `Damm: ${String(pct)} %. Den sänker stormens mål med högst 20 %; den ersätter aldrig arbetet.`,
  chooseStorm: 'Fyren ser två stormar. Välj vilken ni möter:',
  things: {
    city: { boat: 'Fartyg', van: 'Skåpbil', lamp: 'Gatlykta', bird: 'Fåglar', walker: 'Invånare' },
    dunes: { boat: 'Karavanrover', van: 'Karavan', lamp: 'Signaleld', bird: 'Fåglar', walker: 'Oasbo' },
    deep: { boat: 'Ubåt', van: 'Batyskaf', lamp: 'Bottenfyr', bird: 'Fiskstim', walker: 'Stationsbesättning' },
    sky: { boat: 'Luftskepp', van: 'Gondol', lamp: 'Signallykta', bird: 'Fåglar', walker: 'Öbo' },
  },
  buildings: {
    workshop: 'Verkstad',
    warehouse: 'Förråd',
    pier: 'Brygga',
    lighthouse: 'Fyr',
    bridge: 'Bro till grannen',
    garden: 'Lästrädgård',
    townhall: 'Rådhus',
    fountain: 'Fontän',
    statue: 'Staty',
    gazebo: 'Lusthus',
  },
  buildingsDunes: { warehouse: 'Daggbrunn', lighthouse: 'Signaltorn', pier: 'Karavanseraj', townhall: 'Oasernas hall' },
  bonus: {
    workshop: 'En gång om dagen: 3 av den största resursen → 1 gnista.',
    warehouse: 'Tar bort gränsen 150 för varje resurs.',
    pier: 'Hamnstormen kräver 5 % mindre.',
    lighthouse: 'Visar två stormar i förväg och låter staden välja.',
    bridge: 'Laget kan ge resurser till grannfilialen.',
    garden: 'Låser upp dimuppdrag (datakvalitet, fas 2).',
    townhall: 'Byggs av 3+ filialer tillsammans: staden går upp en nivå och alla får en ny tomt.',
    fountain: 'Sällsynt: bara för en storm som hållits tillbaka.',
    statue: 'Sällsynt: bara för en storm som hållits tillbaka.',
    gazebo: 'Sällsynt: bara för en storm som hållits tillbaka.',
  },
  pages: {
    waiting: 'Reservationer att hämta',
    pending: 'Reservationer att plocka',
    overdue: 'Försenade lån',
    transfers: 'Transporter att ta emot',
    circulation: 'Cirkulation',
  },
  tasks: {
    waiting: 'Töm hamnen: reservationer som väntat över {days} dagar',
    pending: 'Plocka reservationerna från hyllorna',
    overdue: 'Tänd lyktorna: få tillbaka {k} försenade',
    transfers: 'Ta emot lasten på vägen',
    circulation: 'Cirkulation',
  },
  todayTasks: 'Dagens uppdrag',
  noTasks: 'Färre än {k} problem i dag. Ta det lugnt.',
  work: {
    waiting: 'Ring låntagarna vars reservationer väntat över {days} dagar',
    pending: 'Plocka reservationerna och ställ dem på avhämtningshyllan',
    overdue: 'Skicka påminnelser om försenade lån',
    transfers: 'Ta emot paketen som kommit',
    circulation: 'Inget att göra här: lånen beror på låntagarna',
  },
  workDone: {
    waiting: 'Låntagarna kom och hämtade. Fartygen seglar iväg.',
    pending: 'Reservationerna står på hyllan. Fartyg anländer till hamnen.',
    overdue: 'En del försenade kom tillbaka. Lyktorna tänds.',
    transfers: 'Paketen mottagna. Bilarna är lediga.',
    circulation: '',
  },
  noHours: 'Inga arbetstimmar kvar i dag. Avsluta dagen.',
  openKoha: 'Öppna i Koha',
  kohaNote:
    'En attrapp av Koha i demon. I pluginet öppnar knappen den riktiga Koha-sidan filtrerad på filialen, med personalens egna behörigheter.',
  kohaPath: 'Sida',
  fewer: 'färre än {k}',
  boatCard: (n, boats, old) =>
    `${n} reservationer på hyllan (${String(boats)} × 5 på fartygen). Väntat över {days} dagar: ${old}.`,
  vanCard: (to, n) => `Transporter till ${to}: ${n} på vägen.`,
  lampCard: (dark, n) =>
    dark ? `Lyktan är släckt: ${n} försenade i stadsdelen.` : 'Lyktan lyser. Inga försenade i kvarteret.',
  birdCard: 'Fåglarna bär tack. Vilket lag vill du tacka i dag?',
  thank: (name) => `Tacka ${name}`,
  thanked: (name) => `Tack skickat till ${name}. En lykta stiger över stadsdelen.`,
  districtCard: (holds, overdues, transit) =>
    `Reservationer på hyllan: ${holds}. Försenade: ${overdues}. Under transport: ${transit}.`,
  hints: [
    'Varje fartyg i hamnen är 5 reservationer. Rostiga har väntat över {days} dagar.',
    'Lyktorna slocknar av försenade lån. Klicka på en släckt lykta.',
    'Fåglarna bär tack till andra filialer. Klicka på flocken.',
    'En tom tomt med en skylt väntar på en byggnad.',
    'Resurser förfaller aldrig. En missad dag tar inget ifrån er.',
    'Klick ger inget. Bara riktigt arbete i Koha gör det.',
  ],
  hintTask: (task) => `Viktigt i dag: ”${task}”. Öppna det i Koha från panelen till vänster.`,
  hintStorm: (storm, q) => `${storm}! Staden har hållit emot ${q}. Varje filial hjälper till med sitt eget arbete.`,
  plotCard: 'En tom tomt. Vad bygger vi?',
  lockedNote: 'Nya tomter kommer med lyktgatan och rådhuset.',
  build: 'Börja bygga',
  siteCard: (name) => `Byggs: ${name}.`,
  contribute: 'Lägg till resurser',
  shared: 'Gemensamt bygge',
  helpers: (n, of) => `Filialer som hjälper: ${String(n)} av ${String(of)} som behövs`,
  convert: 'Gör om 3 till 1 gnista',
  gift: (to) => `Ge 10 av den största resursen till ${to}`,
  lampStreet: 'Bygg en lyktgata (30 ljus): +1 tomt',
  lampStreetDone: 'Lyktgatan är byggd.',
  notEnough: 'Inte tillräckligt med resurser än.',
  builtToast: (name, where) => `${where}: ”${name}” är byggd!`,
  taskToast: (task, where) => `${where}: uppdraget ”${task}” klart, +2 gnistor.`,
  income: (parts) => `I dag tjänade filialen: ${parts}.`,
  smallIncome: 'Färre än {k} händelser i dag, så filialen fick det fasta minimum.',
  weekWon: (storm, reward) =>
    `${storm}: tillbakaslagen! Fest i hela staden och en sällsynt ”${reward}” till varje filial med en ledig tomt.`,
  weekPartial: (storm) => `${storm}: till hälften tillbakaslagen. Varje filial får 2 gnistor.`,
  weekPassed: (storm) => `${storm} har dragit förbi. Inget förlorades; nästa vecka blir en ny chans.`,
  chapters: {
    city: [
      'Kapitel 1. Staden vaknar.',
      'Kapitel 2. Det första fartyget från en fjärran hamn.',
      'Kapitel 3. Lyktornas fest.',
    ],
    dunes: [
      'Kapitel 1. Stormen lägger sig och en gammal karta över karavanvägarna ligger bar i sanden.',
      'Kapitel 2. Kartan leder till en glömd oas som en gång hade ett bibliotek.',
      'Kapitel 3. Signaleldarna brinner på dynerna igen: karavanen är på väg hem.',
    ],
    deep: [
      'Kapitel 1. Strömmen öppnar en undervattensgrotta med ett gammalt skepp.',
      'Kapitel 2. I skeppets lastrum: en kista med loggböcker.',
      'Kapitel 3. Loggböckerna leder till en ny station vid djuphavsgravens kant.',
    ],
    sky: [
      'Kapitel 1. Efter åskan dyker en ny ö upp ovanför molnen.',
      'Kapitel 2. På ön: ett övergivet torn med en karta över vindarna.',
      'Kapitel 3. Vindkartan visar vägen till en fjärran skärgård.',
    ],
  },
  nextWeek: 'Ny vecka',
  close: 'Stäng',
  help: 'Så spelar du',
  intro: [
    'Ni är laget på filialen Hamnen. Arbete i Koha ger filialen resurser.',
    'Till vänster: dagens uppdrag, hämtade från verkliga problem. ”Öppna i Koha” leder till sidan där arbetet görs (här en attrapp).',
    'Klicka på allt som lever: fartyg, bilar, människor, lyktor, fåglar, tomter. Allt visar sitt läge och erbjuder något att göra.',
    'En gång i veckan håller hela staden emot en storm tillsammans. ”Avsluta dagen” för tiden framåt; en vecka tar några minuter.',
  ],
  start: 'Börja',
  privacy: 'Bara summor per filial; tal under {k} döljs. Inga titlar, låntagare eller personal.',
  yourBranch: 'din filial',
  otherBranch: 'en annan filial: du kan bara bygga i din egen',
  cityLevel: (n) => `Stadens nivå ${String(n)}`,
  reacted: {
    boat: 'Tuut!',
    van: 'Pip pip!',
    walker: 'Hej!',
    lamp: 'Flimmer…',
    bird: 'Svisch!',
    building: 'Knack knack!',
    plot: 'Här kan ni bygga',
    site: 'Hammarslag',
  },
  appTitle: 'Bokstaden',
  introPlugin: [
    'Ni är laget på er filial. Arbete i Koha ger filialen resurser, varje morgon för dagen innan.',
    'Till vänster: dagens uppdrag, hämtade från filialens verkliga problem. ”Öppna i Koha” leder till sidan där arbetet görs. Ett uppdrag räknas när arbetet verkligen är gjort.',
    'Klicka på allt som lever: fartyg, bilar, människor, lyktor, fåglar, tomter. Allt visar sitt läge och erbjuder något att göra.',
    'En gång i veckan håller hela staden emot en storm tillsammans. En storm tar ingenting; en storm som hålls tillbaka ger en sällsynt byggnad.',
  ],
  loading: 'Staden laddas…',
  loadError: 'Det gick inte att ladda staden. Försök att ladda om sidan.',
  refused: {
    resources: 'Resurserna räcker inte än.',
    taken: 'Tomten är upptagen.',
    used: 'Redan gjort i dag.',
    done: 'Redan byggt.',
    full: 'Dammen är full.',
    no_storm: 'Ingen storm den här veckan.',
    choice: 'Stormen är redan vald.',
    again: 'Du har redan tackat det här laget i dag.',
    limit: 'Laget har redan fått många tack i dag.',
    csrf: 'Sessionen är för gammal. Ladda om sidan.',
    no_branch: 'Logga in i Koha på en filial för att bygga.',
    slot: 'Tomten är inte öppen än.',
    item: 'Det går inte.',
    not_yours: 'Du kan bara bygga i din egen filial.',
    change: 'Det gick inte. Försök igen.',
  },
  calm: 'Ingen storm den här veckan: biblioteket är lugnt.',
  daysLeft: (n) => `Dagar kvar av veckan: ${String(n)}`,
  kohaNewTab: 'Öppnas i en ny flik, med dina egna behörigheter i Koha.',
  noBranch: 'Du är inte inloggad på någon filial, så du kan titta men inte bygga.',
  worldsLabel: 'Världar',
  textView: 'Textvy',
  townView: 'Visa staden',
  fullscreen: 'Helskärm',
  exitFullscreen: 'Avsluta helskärm',
  noWebgl: 'Den här webbläsaren kan inte visa 3D, så staden visas som text.',
  districts: 'Filialer',
  resources: 'Resurser',
  plots: 'Tomter',
  plotState: (state, name) =>
    state === 'locked' ? 'stängd' : state === 'empty' ? 'ledig' : state === 'site' ? `byggs: ${name}` : name,
  weekReport: 'Veckan',
  progress: (q) => `Framsteg: ${q}`,
  language: 'Språk',
};

export const WORDS: Readonly<Record<Lang, Words>> = {
  en,
  sv,
  uk,
  de,
  es,
  fr,
  nl,
  pl,
  'pt-BR': ptBR,
  'pt-PT': ptPT,
  fi,
  ar,
  fa,
  hi,
  'zh-Hant': zhHant,
};

const isLang = (tag: string): tag is Lang => (LANGS as readonly string[]).includes(tag);

/**
 * The language the plugin speaks for one tag (as Koha or a browser writes it:
 * "pt-BR", "zh-Hant-TW", "fr-CA", "ar-Arab"), or null when it speaks none.
 * Portuguese other than Brazilian falls to European Portuguese; Chinese
 * matches only in Traditional script (Hant, or Taiwan, Hong Kong, Macau).
 */
export function matchLang(tag: string): Lang | null {
  const parts = tag.toLowerCase().replaceAll('_', '-').split('-');
  const base = parts[0] ?? '';
  if (base === 'pt') return parts.includes('br') ? 'pt-BR' : 'pt-PT';
  if (base === 'zh') return parts.some((p) => ['hant', 'tw', 'hk', 'mo'].includes(p)) ? 'zh-Hant' : null;
  return isLang(base) ? base : null;
}

/** The first of the given language tags (most preferred first) that the plugin speaks, or English. */
export function pickLang(tags: readonly string[]): Lang {
  for (const tag of tags) {
    const lang = matchLang(tag);
    if (lang) return lang;
  }
  return 'en';
}

export function detectLang(tag: string | null | undefined): Lang {
  return matchLang(tag ?? '') ?? 'en';
}

/** Fills "{k}" and "{days}" in every text, including texts made by functions. */
export function localize(words: Words, numbers: { readonly k: number; readonly days: number }): Words {
  const fill = (text: string): string =>
    text.replaceAll('{k}', String(numbers.k)).replaceAll('{days}', String(numbers.days));
  const walk = (value: unknown): unknown => {
    if (typeof value === 'string') return fill(value);
    if (typeof value === 'function')
      return (...args: unknown[]): unknown => walk((value as (...a: unknown[]) => unknown)(...args));
    if (Array.isArray(value)) return value.map(walk);
    if (typeof value === 'object' && value !== null)
      return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, walk(v)]));
    return value;
  };
  return walk(words) as Words;
}
