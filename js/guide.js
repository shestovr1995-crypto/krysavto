/** Короткие обучения от лица Рэджи. Очередь, один раз, можно пропустить. */

import { canStorePart } from "./economy.js?v=20270101e";
import { adsUnlocked, shopAvailable } from "./sim.js?v=20270101e";
import { featureOpen } from "./learn.js?v=20270101e";
import { garageStage, upgradeLevel } from "./upgrades.js?v=20270101e";

export const GUIDES = [
  {
    id: "upgrades",
    ready: () => true,
    steps: [
      { text: "Сарай сам себя не починит. Жми улучшение внизу — сначала хоть пол заделаем.", target: "[data-build]" },
      { text: "Пока строится одно, можно принять следующий заказ или начать другое улучшение.", target: "[data-build]" },
    ],
  },
  {
    id: "storage",
    ready: () => true,
    steps: [
      { text: "Склад открывается стеллажом в гараже. Шины тяжёлые, место кончается быстрее, чем кажется.", target: "[data-build='store']" },
    ],
  },
  {
    id: "shop",
    ready: (state) => shopAvailable(state) && featureOpen(state, "shop"),
    steps: [
      { text: "Магазин открывает скины и ящик. Загляни, когда касса позволит.", target: "[data-act='shop']" },
    ],
  },
  {
    id: "oil",
    ready: (state, shop) => upgradeLevel(shop, "lift") >= 1 && canStorePart(shop.storageLevel, "oil", shop),
    steps: [
      { text: "Подъёмник стоит. Теперь можно заказать масло и фильтры.", target: "[data-tab='buy']" },
    ],
  },
  {
    id: "lift",
    ready: (state, shop) => upgradeLevel(shop, "lift") >= 1,
    steps: [
      { text: "Подъёмник стоит. Теперь можно брать масло, фильтры, ТО, свечи, колодки и подвеску.", target: "[data-tab='counter']" },
    ],
  },
  {
    id: "diag",
    ready: (state, shop) => upgradeLevel(shop, "diag") >= 1,
    steps: [
      { text: "Сканер на месте. Свечи, диагностика и аккумуляторы больше не чужая работа.", target: "[data-tab='counter']" },
    ],
  },
  {
    id: "rest",
    ready: (state, shop) => upgradeLevel(shop, "rest") >= 1,
    steps: [
      { text: "Комната отдыха готова. Мастера сами уходят туда, когда выдыхаются.", target: "[data-act='hire']" },
      { text: "Уставший крутит медленнее, но ремонт не встаёт насовсем. Чем лучше комната, тем быстрее отдых и больше мест.", target: "[data-act='hire']" },
    ],
  },
  {
    id: "free-helper",
    ready: (state, shop) => Boolean(shop.freeHelperGranted) && (shop.staff || []).some((person) => person.freeHelper),
    steps: [
      { text: "Гараж на втором уровне, комната отдыха открыта. Тихон Колесо пришёл сам — обычный мастер, первое место его.", target: "[data-act='hire']" },
      { text: "Он тоже устаёт и сам ходит отдыхать. Следующих мастеров уже нанимай, когда появятся новые места.", target: "[data-act='hire']" },
    ],
  },
  {
    id: "hire",
    ready: (state, shop) => garageStage(shop) >= 1 && upgradeLevel(shop, "rest") >= 1,
    steps: [
      { text: "Места для мастеров растут с улучшениями, максимум восемь. Я в эти восемь не вхожу. Аренда тоже занимает место.", target: "[data-act='hire']" },
    ],
  },
  {
    id: "rent",
    ready: (state, shop) => shopAvailable(state) && featureOpen(state, "hire") && garageStage(shop) >= 1 && upgradeLevel(shop, "rest") >= 1,
    steps: [
      { text: "Если ремонт грозит затянуться, на доске найма можно арендовать легендарного мастера. Место он занимает так же, как свой.", target: "[data-act='hire']" },
    ],
  },
  {
    id: "skins",
    ready: (state) => shopAvailable(state) && featureOpen(state, "shop"),
    steps: [
      { text: "В магазине есть скины. Бесплатные открываются по ходу дела, платные дают бонус.", target: "[data-act='shop']" },
    ],
  },
  {
    id: "loot",
    ready: (state) => shopAvailable(state) && featureOpen(state, "shop"),
    steps: [
      { text: "Ящик Крысавто показывает шансы заранее. Главный приз редкий: без рекламы на 30 дней.", target: "[data-act='shop']" },
    ],
  },
  {
    id: "world",
    ready: () => true,
    steps: [
      { text: "Карта «Мир» — другие районы. Там свой сервис, свои люди и свой характер улицы.", target: "[data-act='world']" },
    ],
  },
  {
    id: "persiy",
    ready: (state) => (state.shops || []).length > 0,
    steps: [
      { text: "На карте сидит Персий, толстый рыжий кот. Говорит свысока и мастеров уводит с вежливым презрением. Своих не отдавай.", target: "[data-act='world']" },
    ],
  },
  {
    id: "referral",
    ready: (state) => shopAvailable(state),
    steps: [
      { text: "Приведи друга — неделя без рекламы. Код приглашения лежит в разделе «Друзья».", target: "[data-act='friends']" },
    ],
  },
  {
    id: "ads",
    ready: (state) => adsUnlocked(state) && shopAvailable(state),
    steps: [
      { text: "Реклама открылась. Ролик даёт бонус, а улучшения можно чуть ускорить.", target: "[data-act='shop']" },
    ],
  },
];

export function guideById(id) {
  return GUIDES.find((guide) => guide.id === id) || null;
}

export function nextGuide(state, shop) {
  if (!state?.tutorialDone || !state.introDone) return null;
  if (!state.learnDone) return null;
  if ((state.shops || []).length > 1) return null;
  const seen = new Set(state.guideSeen || []);
  if (seen.has("legacy")) {
    for (const guide of GUIDES) {
      if (guide.ready(state, shop)) seen.add(guide.id);
    }
    seen.delete("legacy");
    state.guideSeen = [...seen];
  }
  return GUIDES.find((guide) => !seen.has(guide.id) && guide.ready(state, shop)) || null;
}

export function markGuide(state, id) {
  if (!state.guideSeen) state.guideSeen = [];
  if (!state.guideSeen.includes(id)) state.guideSeen.push(id);
}
