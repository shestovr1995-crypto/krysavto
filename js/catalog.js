/** Справочники: вымышленные города, марки, поставщики и работы. */

export const PARTS = {
  oil: { id: "oil", name: "Моторное масло", unit: "л", size: 1, base: 220, unlock: 0 },
  filter: { id: "filter", name: "Масляный фильтр", unit: "шт", size: 1, base: 290, unlock: 0 },
  pads: { id: "pads", name: "Тормозные колодки", unit: "компл.", size: 2, base: 1450, unlock: 2 },
  plugs: { id: "plugs", name: "Свечи зажигания", unit: "компл.", size: 1, base: 920, unlock: 2 },
  tires: { id: "tires", name: "Комплект шин", unit: "компл.", size: 4, base: 6400, unlock: 6 },
  battery: { id: "battery", name: "Аккумулятор", unit: "шт", size: 3, base: 4900, unlock: 6 },
  suspension: { id: "suspension", name: "Детали подвески", unit: "компл.", size: 3, base: 5600, unlock: 12 },
};

export const PART_IDS = Object.keys(PARTS);

export const JOBS = {
  oil: {
    id: "oil",
    name: "Замена масла",
    parts: { oil: 4, filter: 1 },
    hours: 1,
    pay: 2800,
    equip: ["lift"],
    skill: 1,
  },
  filters: {
    id: "filters",
    name: "Замена фильтров",
    parts: { filter: 2 },
    hours: 0.6,
    pay: 1700,
    equip: ["lift"],
    skill: 1,
  },
  service: {
    id: "service",
    name: "Плановое ТО",
    parts: { oil: 4, filter: 1 },
    hours: 2.2,
    pay: 5400,
    equip: ["lift"],
    skill: 2,
  },
  plugs: {
    id: "plugs",
    name: "Замена свечей",
    parts: { plugs: 1 },
    hours: 1,
    pay: 2900,
    equip: [],
    equipAny: ["lift", "diag"],
    skill: 2,
  },
  brakes: {
    id: "brakes",
    name: "Замена колодок",
    parts: { pads: 1 },
    hours: 1.6,
    pay: 4600,
    equip: ["lift"],
    skill: 2,
  },
  tires: {
    id: "tires",
    name: "Шиномонтаж",
    parts: { tires: 1 },
    hours: 1.4,
    pay: 4410,
    equip: ["tire"],
    skill: 2,
  },
  battery: {
    id: "battery",
    name: "Замена аккумулятора",
    parts: { battery: 1 },
    hours: 0.8,
    pay: 6400,
    equip: ["diag"],
    skill: 2,
  },
  diag: {
    id: "diag",
    name: "Диагностика",
    parts: {},
    hours: 1,
    pay: 2700,
    equip: ["diag"],
    skill: 2,
  },
  suspension: {
    id: "suspension",
    name: "Ремонт подвески",
    parts: { suspension: 1 },
    hours: 3,
    pay: 10400,
    equip: ["lift"],
    skill: 3,
  },
};

export const JOB_IDS = Object.keys(JOBS);

export const EQUIPMENT = {
  lift: { id: "lift", name: "Подъёмник", cost: 48000, days: 2, hint: "Масло, фильтры, ТО, свечи, колодки и подвеска" },
  tire: { id: "tire", name: "Шиномонтажный станок", cost: 36000, days: 2, hint: "Шиномонтаж" },
  diag: { id: "diag", name: "Диагностический сканер", cost: 27000, days: 1, hint: "Свечи, аккумулятор и диагностика" },
};

export const STORAGE = [
  null,
  { level: 1, cap: 40, cost: 0, unlocks: ["oil", "filter"] },
  { level: 2, cap: 78, cost: 18000, unlocks: ["pads", "plugs"] },
  { level: 3, cap: 128, cost: 42000, unlocks: ["tires", "battery"] },
  { level: 4, cap: 190, cost: 68000, unlocks: ["suspension"] },
];

/** Уровни репутации: порядок от низшего к высшему. */
export const REPUTATION_LEVELS = [
  { id: "yard", name: "Дворовый мастер", min: 0, flow: 0.88, pay: 0.94, maxTier: 1, suppliers: ["kaplya", "vint"], cities: ["zavod"] },
  { id: "known", name: "Известный гараж", min: 48, flow: 1, pay: 1, maxTier: 2, suppliers: ["kaplya", "bolt", "vint", "protector"], cities: ["zavod", "sever"] },
  { id: "district", name: "Сервис района", min: 64, flow: 1.12, pay: 1.06, maxTier: 3, suppliers: ["kaplya", "bolt", "vint", "protector", "otsrochka"], cities: ["zavod", "sever", "kurort"] },
  { id: "city", name: "Имя в городе", min: 80, flow: 1.24, pay: 1.12, maxTier: 3, suppliers: ["kaplya", "bolt", "vint", "protector", "otsrochka"], cities: ["zavod", "sever", "kurort", "stolica"] },
  { id: "legend", name: "Легенда трассы", min: 92, flow: 1.36, pay: 1.18, maxTier: 3, suppliers: ["kaplya", "bolt", "vint", "protector", "otsrochka"], cities: ["zavod", "sever", "kurort", "stolica"] },
];

/** Пороги класса машин. Выше старых, чтобы дорогие машины приходили позже. */
export const CAR_UNLOCK_REP = { experienced: 48, epic: 64, legendary: 82 };

export const SUPPLIERS = {
  kaplya: {
    id: "kaplya",
    name: "Маслобаза «Капля»",
    blurb: "Дёшево, но везут неспешно и иногда недокладывают.",
    parts: ["oil", "filter"],
    priceMul: 0.8,
    days: 1,
    minOrder: 8,
    deferDays: 0,
    reliability: 0.84,
  },
  bolt: {
    id: "bolt",
    name: "ОптТорг «Болт»",
    blurb: "Ровные цены, отсрочка на неделю, поставки почти без срывов.",
    parts: ["oil", "filter", "pads", "plugs"],
    priceMul: 1,
    days: 1,
    minOrder: 4,
    deferDays: 7,
    reliability: 0.93,
  },
  protector: {
    id: "protector",
    name: "Шинный ряд «Протектор»",
    blurb: "Только шины. В сезон чуть дороже обычного опта.",
    parts: ["tires"],
    priceMul: 0.94,
    days: 2,
    minOrder: 2,
    deferDays: 0,
    reliability: 0.9,
  },
  vint: {
    id: "vint",
    name: "Склад «Надёжный винт»",
    blurb: "Всё есть, привозят быстро, берут дороже рынка.",
    parts: PART_IDS.slice(),
    priceMul: 1.24,
    days: 1,
    minOrder: 1,
    deferDays: 0,
    reliability: 0.99,
  },
  otsrochka: {
    id: "otsrochka",
    name: "КредитСнаб «Отсрочка»",
    blurb: "Платить можно через две недели, зато наценка и долгий путь.",
    parts: PART_IDS.slice(),
    priceMul: 1.16,
    days: 3,
    minOrder: 3,
    deferDays: 14,
    reliability: 0.84,
  },
};

export const CITIES = {
  zavod: {
    id: "zavod",
    name: "Промзона",
    kind: "промзона",
    rent: 1200,
    branchCost: 0,
    payMul: 1,
    volume: 1,
    repMul: 1,
    patienceMul: 1,
    feature: "Промышленные заказы платят на 20% больше, масло и фильтры здесь на 15% дешевле.",
    back: "Сюда возвращаются за дешёвым маслом и заводскими контрактами.",
    cars: "фургоны, пикапы и рабочие легковушки",
    clients: ["бригадир смены", "водитель базы", "механик автопарка"],
    demand: { oil: 1.25, filters: 1.15, service: 1.35, plugs: 1, brakes: 1.15, tires: 0.8, battery: 0.9, diag: 0.75, suspension: 1.4 },
  },
  sever: {
    id: "sever",
    name: "Спальный",
    kind: "спальный район",
    rent: 1800,
    branchCost: 52800,
    payMul: 1.02,
    volume: 1.08,
    repMul: 1.3,
    patienceMul: 1.15,
    feature: "Соседи оставляют отзывы охотнее: репутация растёт на 30% быстрее.",
    back: "Сюда возвращаются, чтобы поднять репутацию на постоянных клиентах.",
    cars: "хэтчбеки и семейные седаны",
    clients: ["сосед по двору", "мама с детьми", "пенсионер из дома напротив"],
    demand: { oil: 1.3, filters: 1.25, service: 1.15, plugs: 1.1, brakes: 1, tires: 0.9, battery: 1.05, diag: 0.85, suspension: 0.9 },
  },
  kurort: {
    id: "kurort",
    name: "Трасса",
    kind: "трасса",
    rent: 2600,
    branchCost: 72000,
    payMul: 1.1,
    volume: 1.28,
    repMul: 1,
    patienceMul: 0.78,
    feature: "Поток выше, шиномонтаж платит на 20% больше, но путники ждут меньше.",
    back: "Сюда возвращаются за шинным доходом и плотным потоком машин.",
    cars: "дорожные универсалы, пикапы и уставшие легковушки",
    clients: ["дальнобойщик", "таксист с трассы", "турист на перегоне"],
    demand: { oil: 1.05, filters: 1, service: 0.9, plugs: 0.95, brakes: 1.05, tires: 1.7, battery: 1.25, diag: 0.9, suspension: 1 },
  },
  stolica: {
    id: "stolica",
    name: "Центр",
    kind: "центр",
    rent: 4200,
    branchCost: 118800,
    payMul: 1.22,
    volume: 1.12,
    repMul: 0.9,
    patienceMul: 0.9,
    feature: "Дорогие машины платят ещё на 15% больше, диагностика здесь главный спрос.",
    back: "Сюда возвращаются за самым высоким чеком с дорогих машин.",
    cars: "деловые седаны и редкие дорогие машины",
    clients: ["офисный водитель", "курьер премиум", "владелец купе"],
    demand: { oil: 0.95, filters: 0.9, service: 1.2, plugs: 1, brakes: 1.1, tires: 0.85, battery: 1, diag: 1.55, suspension: 0.9 },
  },
};

/** Окружение и планировка района. Идентификаторы старых сохранений сохранены. */
export const DISTRICT_LOOK = {
  zavod: { wall: 0x2aa8a0, floor: 0xf3e0c0, accent: 0xff6b5a, trim: 0xf0b429, grass: 0x7aa37a, label: "Промзона", layout: "yard" },
  sever: { wall: 0xfff1d6, floor: 0xf6e2c4, accent: 0x2ec4b6, trim: 0xff6b5a, grass: 0x86b07a, label: "Спальный", layout: "court" },
  kurort: { wall: 0xff8a78, floor: 0xf4d7b0, accent: 0xf0b429, trim: 0x2ec4b6, grass: 0x8aaf72, label: "Трасса", layout: "road" },
  stolica: { wall: 0x1f7f8a, floor: 0xf7ead2, accent: 0xff6b5a, trim: 0xf0b429, grass: 0x6f9d78, label: "Центр", layout: "plaza" },
};

export const CAT_RIVAL = {
  id: "persik",
  name: "Персий",
  network: "Мурлыка-Сервис",
  blurb: "Рыжий толстый кот. Смотрит свысока и говорит так, будто крысиный гараж ему одолжили на вечер.",
  lines: [
    "Ваш гараж, признаться, пахнет спешкой. У меня мастер хотя бы увидит полированный пол.",
    "Крысиный сервис — милое занятие. Настоящая работа, увы, начинается за моей дверью.",
    "Я лишь предложил достойные условия. Он сам понял, где его ценят по-настоящему.",
    "Не благодарите. Я избавил вас от необходимости делать вид, что это мастерская.",
    "Ваши подъёмники скрипят. Мои молчат — из уважения к клиенту и к себе.",
    "Талант не держат в сарае. Я просто открыл дверь туда, где потолок выше.",
    "Передайте Рэджи моё почтение. И тряпку: у вас на вывеске пыль благороднее не становится.",
    "Он ушёл не от вас. Он ушёл к порядку. Разница, боюсь, для крыс неочевидна.",
    "Мурлыка-Сервис не переманивает. Он принимает тех, кто устал от любительского шарма.",
  ],
  dealLines: [
    "Пока вы считали мелочь, партия уже стояла у меня. Хорошие детали не ждут крысиной нерешительности.",
    "Я выкупил то, что вы не успели оценить. В вашем гараже им было бы тесно и неловко.",
    "Срок вышел. Благородные детали предпочитают полку, а не очередь у сарая.",
    "Не расстраивайтесь. Вам и обычных хватит — для вашего уровня работ этого довольно.",
    "Персий не торгуется с опозданием. Партия уехала туда, где её встретят как следует.",
    "Вы колебались. Я распорядился. Так обычно и бывает, когда вкус встречается с гаражом.",
  ],
};

export const CITY_IDS = Object.keys(CITIES);

export const PRICE_LEVELS = [
  { id: "low", name: "Дешевле рынка", mul: 0.86 },
  { id: "mid", name: "Как у рынка", mul: 1 },
  { id: "high", name: "Дороже рынка", mul: 1.16 },
];

export const RIVAL_SHOPS = {
  zavod: [
    { id: "gaika", name: "Сервис «Гайка»", price: 0.98, rating: 3.5, ads: 0.15 },
    { id: "rzhav", name: "Бокс «Ржавый ключ»", price: 0.86, rating: 3.0, ads: 0.05 },
  ],
  kurort: [
    { id: "trakt", name: "Бокс «Тракт»", price: 1.02, rating: 3.5, ads: 0.22 },
    { id: "plyazh", name: "Шиномонтаж «Обочина»", price: 0.94, rating: 3.3, ads: 0.2 },
  ],
  sever: [
    { id: "dvor", name: "Сервис «Двор»", price: 0.96, rating: 3.6, ads: 0.1 },
    { id: "sosed", name: "Бокс «Сосед»", price: 0.9, rating: 3.2, ads: 0.08 },
  ],
  stolica: [
    { id: "porshen", name: "Сеть «Поршень»", price: 1.12, rating: 4.0, ads: 0.35 },
    { id: "mur", name: "Мурлыка-Сервис", price: 1.16, rating: 4.1, ads: 0.4 },
  ],
};

export const SEASONS = ["spring", "summer", "autumn", "winter"];
export const SEASON_NAMES = {
  spring: "Весна",
  summer: "Лето",
  autumn: "Осень",
  winter: "Зима",
};
export const SEASON_LEN = 7;

export const SEASON_DEMAND = {
  spring: { oil: 1.05, filters: 1, service: 1.1, plugs: 1, brakes: 1, tires: 1.55, battery: 0.9, diag: 1, suspension: 1.15 },
  summer: { oil: 1.15, filters: 1.1, service: 1, plugs: 0.95, brakes: 1.05, tires: 0.75, battery: 0.8, diag: 1.05, suspension: 0.9 },
  autumn: { oil: 1, filters: 1, service: 1.05, plugs: 1, brakes: 1.1, tires: 1.6, battery: 1.15, diag: 1, suspension: 1.05 },
  winter: { oil: 0.95, filters: 0.95, service: 0.95, plugs: 1.1, brakes: 1, tires: 1.25, battery: 1.7, diag: 1.1, suspension: 1 },
};

/** Машины тех же четырёх классов, что и разряды работников. Класс берётся из WORKER_TIERS. */
export const VEHICLES = [
  { name: "Лада-Вектор", tierId: "common", kind: "легковая" },
  { name: "Искра-Хэтч", tierId: "common", kind: "легковая" },
  { name: "Ручей-Компакт", tierId: "common", kind: "легковая" },
  { name: "Байкал-Седан", tierId: "experienced", kind: "легковая" },
  { name: "Волгарь-Универсал", tierId: "experienced", kind: "легковая" },
  { name: "Кедр-Минивэн", tierId: "experienced", kind: "легковая" },
  { name: "Тайга-Пикап", tierId: "epic", kind: "грузовик" },
  { name: "Степь-Фургон", tierId: "epic", kind: "грузовик" },
  { name: "Норд-Тягач", tierId: "epic", kind: "грузовик" },
  { name: "Заря-Купе", tierId: "legendary", kind: "эксклюзив" },
  { name: "Аврора-Гран", tierId: "legendary", kind: "эксклюзив" },
];

export const CARS = VEHICLES.map((v) => v.name);

export const STAFF_NAMES = ["Миша", "Галя", "Толян", "Вера", "Борис", "Нина", "Сёма", "Лида", "Паша", "Оля", "Игорь", "Рита", "Костя", "Жанна"];
export const STAFF_FEMALE_NAMES = ["Галя", "Вера", "Нина", "Лида", "Оля", "Рита", "Жанна"];
export const STAFF_SURNAME_PAIRS = [
  { male: "Котов", female: "Котова" },
  { male: "Лебедев", female: "Лебедева" },
  { male: "Сухов", female: "Сухова" },
  { male: "Ершов", female: "Ершова" },
  { male: "Пнин", female: "Пнина" },
  { male: "Грач", female: "Грач" },
  { male: "Юдин", female: "Юдина" },
  { male: "Савин", female: "Савина" },
  { male: "Белов", female: "Белова" },
  { male: "Тихий", female: "Тихая" },
];
export const STAFF_SURNAMES = STAFF_SURNAME_PAIRS.flatMap((pair) => [pair.male, pair.female]);

export function staffNameIsFemale(first) {
  return STAFF_FEMALE_NAMES.includes(first);
}

export function genderedSurname(first, surname) {
  const pair = STAFF_SURNAME_PAIRS.find((item) => item.male === surname || item.female === surname);
  if (!pair) return surname;
  return staffNameIsFemale(first) ? pair.female : pair.male;
}

export function genderedStaffName(name) {
  const parts = String(name || "").trim().split(/\s+/);
  if (parts.length < 2) return name;
  const first = parts[0];
  const surname = parts.slice(1).join(" ");
  return `${first} ${genderedSurname(first, surname)}`;
}

/** Разряды работников: порядок от низшего к высшему. Имена и порядок меняются только здесь. */
export const WORKER_TIERS = [
  { id: "common", name: "Обычный", weight: 62, skill: 1, speedMul: 1, salaryMul: 1, hireMul: 1, quality: 0 },
  { id: "experienced", name: "Опытный", weight: 26, skill: 2, speedMul: 2, salaryMul: 1.28, hireMul: 1.45, quality: 0.04 },
  { id: "epic", name: "Эпический", weight: 10, skill: 3, speedMul: 4, salaryMul: 1.65, hireMul: 2.1, quality: 0.09 },
  { id: "legendary", name: "Легендарный", weight: 2, skill: 4, speedMul: 8, salaryMul: 2.15, hireMul: 3.2, quality: 0.15 },
];

export const SPECIALTIES = {
  engine: { id: "engine", name: "Двигатель", jobs: ["oil", "filters", "service", "plugs"] },
  suspension: { id: "suspension", name: "Подвеска", jobs: ["brakes", "suspension"] },
  tires: { id: "tires", name: "Шины", jobs: ["tires"] },
  electrics: { id: "electrics", name: "Электрика", jobs: ["battery", "diag"] },
  manage: { id: "manage", name: "Управление", jobs: [] },
};

export const PAST_JOBS = [
  "Сервис «Ключ на 12»",
  "Гараж при автобазе",
  "Шинный двор Курортного",
  "Мастерская «Тихий ход»",
  "Сеть «Быстрый болт»",
  "Частный бокс у рынка",
  "Диагностика «Искра»",
];

export const AD_CAMPAIGNS = [
  { id: "flyer", name: "Листовки у рынка", cost: 3200, days: 2, flow: 1.22 },
  { id: "radio", name: "Ролик на местном радио", cost: 8400, days: 3, flow: 1.42 },
  { id: "billboard", name: "Щит у трассы", cost: 15000, days: 4, flow: 1.68 },
];

export const REVIEW_LINES = {
  1: ["Сделали кое-как, больше не приеду.", "После ремонта стук только громче.", "Зря отдал машину."],
  2: ["Долго и небрежно.", "Вроде едет, но осадок остался.", "Ожидал большего."],
  3: ["Нормально, без восторга.", "Сделали, претензий почти нет.", "Обычный сервис."],
  4: ["Аккуратно и в срок.", "Мастер знает дело.", "Приеду ещё."],
  5: ["Как новая. Спасибо.", "Редко встречаешь такую работу.", "Отличный сервис, советую."],
};

export const STAFF_NOTES = [
  "Любит тишину в боксе и чистый инструмент.",
  "Берётся за срочное, если запчасти уже на полке.",
  "Говорит мало, зато не бросает машину на полпути.",
  "Просит понятный график и оплату без задержек.",
  "Хорошо ладит с клиентами, спорит только с подъёмником.",
  "Ищет место, где можно расти, а не только крутить гайки.",
];

export const EVENTS = {
  tire_rush: {
    id: "tire_rush",
    name: "Шинный аврал",
    text: "Все разом вспомнили про сезонную резину. Шиномонтаж нарасхват.",
    days: 3,
    demand: { tires: 1.8 },
  },
  price_hike: {
    id: "price_hike",
    name: "Поставщики подняли цены",
    text: "Оптовики переписали прайс. Закупка временно дороже.",
    days: 3,
    priceMul: 1.22,
  },
  inspection: {
    id: "inspection",
    name: "Проверка технадзора",
    text: "Инспектор смотрит оборудование, склад и жалобы клиентов.",
    days: 1,
  },
  frost: {
    id: "frost",
    name: "Ударили морозы",
    text: "Аккумуляторы садятся один за другим.",
    days: 3,
    demand: { battery: 1.7, diag: 1.25 },
  },
  payday: {
    id: "payday",
    name: "Зарплатный поток",
    text: "В районе выдали зарплату — машин у ворот больше обычного.",
    days: 2,
    volume: 1.45,
  },
};

export const COMMENTS = {
  start: "Шины сами себя не перебортируют.",
  accept: "Беру в работу. Главное — чтобы запчасти не подвели.",
  reject: "Клиент уехал, ждём следующую машину.",
  done: "Готово. Клиент уехал, касса звякнула.",
  stall: "Стою без детали. Клиент уже смотрит на часы.",
  leave: "Ушёл, не дождался. Репутация это запомнит.",
  order: "Заявку поставщику отправил. Теперь ждём машину.",
  hire: "Новые руки в цехе. Научу, если будет слушать.",
  branch: "Ещё одна вывеска. Сеть сама себя не откроет.",
  season: "Сезон сменился — и спрос вместе с ним.",
  lowstock: "На складе пустеет. Без масла далеко не уедем.",
  inspect_ok: "Проверку прошли. Можно работать спокойно.",
  inspect_bad: "Инспектор нашёл, к чему придраться.",
  broke: "В кассе тонко. Надо считать каждую деталь.",
  ad: "Короткая пауза — и снова к подъёмнику.",
};

export const DAY_START = 8 * 60;
export const DAY_END = 20 * 60;
/** Один тик — одна реальная секунда на скорости 1× и одна игровая минута. День длится 12 реальных минут. */
export const TICK_MINUTES = 1;
export const TICK_SECONDS = 1;
export const SAVE_KEY = "rat-garage-save-v1";
/** Ремонт дольше этого срока даёт один негативный отзыв. */
export const LATE_REPAIR_SEC = 4 * 3600;
/** Доход с заказов. 0.1 — на 90% меньше прежней оплаты. */
export const ORDER_INCOME_MUL = 0.1;
/**
 * Цены деталей. Стартовый шиномонтаж платит 300–500 ₽, поэтому закупка снижена
 * в той же пропорции: заказ остаётся прибыльным даже у дорогого поставщика.
 */
export const PART_COST_MUL = 0.0296;
/** Аренда и оклады после урезания дохода. Стартовый шиномонтаж должен закрывать аренду дня. */
export const RENT_MUL = 0.3;
export const WAGE_MUL = 0.35;
/** Реклама открывается после 40 минут суммарного активного времени. */
export const ADS_UNLOCK_ACTIVE_SEC = 40 * 60;
/** Прежний порог: сохранения, где реклама уже открылась, не закрываем снова. */
export const ADS_UNLOCK_LEGACY_SEC = 20 * 60;
export const UPGRADE_MAX = 100;
export const SPEED_UPGRADE_CAP = 1.36;
export const AD_SHORTEN_COOLDOWN_SEC = 10 * 60;

/**
 * Лутбокс. Веса — шансы выпадения в процентах, сумма 100.
 * Главный приз — без рекламы на 30 реальных дней, шанс 0,01%.
 * Утешительный приз — самая дешёвая пачка денег, он самый частый. Гарантии главного приза нет.
 */
export const ADS_MONTH_SEC = 30 * 24 * 3600;
export const LOOTBOX = {
  id: "lootbox-garage",
  title: "Ящик Крысавто",
  price: 3800,
  prizes: [
    { id: "ads5", kind: "ads-temp", seconds: 300, weight: 1, name: "Без рекламы на 5 минут" },
    { id: "cash-s", kind: "cash", amount: 2500, weight: 57.9414, name: "Пачка денег" },
    { id: "cash-l", kind: "cash", amount: 9000, weight: 7.3677, name: "Толстая пачка" },
    { id: "boost", kind: "boost", seconds: 600, mul: 1.12, weight: 8.4202, name: "Ускорение цеха на 10 минут" },
    { id: "rent", kind: "rent", seconds: 900, weight: 6.3152, name: "Аренда легендарного мастера на 15 минут" },
    { id: "skin-temp", kind: "skin-temp", seconds: [3600, 14400, 43200, 86400], weight: 8.4202, name: "Временный скин" },
    { id: "skin-trial", kind: "skin-trial", seconds: [3600, 14400, 43200, 86400], weight: 10.5253, name: "Платный скин на пробу" },
    { id: "ads-month", kind: "ads-temp", seconds: ADS_MONTH_SEC, weight: 0.01, name: "Без рекламы на 30 дней" },
  ],
};
export const REFERRAL = {
  title: "Приведи друга — неделя без рекламы",
  weekDays: 7,
  weekSec: 7 * 24 * 3600,
  rewardLimit: 10,
  starterMoney: 12000,
  confirmJobs: 6,
  confirmActiveSec: 12 * 60,
  milestones: [
    { friends: 3, id: "m3", kind: "cash", money: 18000, name: "3 друга: премия" },
    { friends: 5, id: "m5", kind: "loot", count: 1, name: "5 друзей: ящик Крысавто" },
    { friends: 10, id: "m10", kind: "ads", seconds: 3 * 24 * 3600, name: "10 друзей: ещё 3 дня без рекламы" },
  ],
};

export const INTRO = [
  { title: "Я Рэджи", text: "Один глаз, красная бандана и характер, который не лезет в чужой карман. Зато в свой гараж лезет целиком." },
  { title: "Сарай, а не сервис", text: "Гараж мне достался по случаю: трещины, ямы, лужи и дверь, которая держится на честном слове. Соседи зовут это «помещением»." },
  { title: "Сначала шины", text: "Пока умею только шиномонтаж. Масло, диагностика и подвеска подождут, пока я не подниму этот сарай до мастерской." },
  { title: "Лучший сервис города", text: "Хочу, чтобы сюда ехали не от безысходности, а потому что Крысавто чинит честно и вовремя. Даже если сейчас тут хлюпает под ногами." },
  { title: "Рыжий сосед", text: "Через дорогу сидит толстый рыжий кот Персий. Смотрит свысока, говорит изысканно и чужих мастеров уводит так, будто делает им одолжение. Пусть попробует увести моих." },
];

export const AD_RENT_COOLDOWN_SEC = 3 * 3600;
export const OFFER_SPAWN_EVERY_MIN = 8;
export const QUEUED_PATIENCE_SEC = 12 * 3600;
