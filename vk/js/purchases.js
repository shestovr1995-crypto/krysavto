/**
 * Каталог покупок и оплата.
 * Сейчас аренда списывает только игровые деньги или проходит через рекламу.
 * Реальные платежи сюда можно подключить позже: игра читает каталог и вызывает checkout,
 * не зная платёжного провайдера. Данные карт этот модуль не собирает и не хранит.
 */

export const PRODUCTS = [
  {
    id: "rent-legend-30m",
    kind: "rent-legendary",
    title: "Легендарный мастер на 30 минут",
    durationSec: 30 * 60,
    price: 12000,
    pay: "game",
  },
  {
    id: "rent-legend-2h",
    kind: "rent-legendary",
    title: "Легендарный мастер на 2 часа",
    durationSec: 2 * 3600,
    price: 32000,
    pay: "game",
  },
  {
    id: "rent-legend-8h",
    kind: "rent-legendary",
    title: "Легендарный мастер на 8 часов",
    durationSec: 8 * 3600,
    price: 78000,
    pay: "game",
  },
  {
    id: "rent-legend-ad",
    kind: "rent-legendary",
    title: "Легендарный мастер на 15 минут за рекламу",
    durationSec: 15 * 60,
    price: 0,
    pay: "ad",
  },
  {
    id: "lootbox-garage",
    kind: "lootbox",
    title: "Ящик Крысавто",
    price: 3800,
    pay: "game",
  },
  { id: "skin-suit-amber", kind: "skin", skinId: "suit-amber", title: "Янтарный комбинезон", price: 22000, pay: "game" },
  { id: "skin-coat-ink", kind: "skin", skinId: "coat-ink", title: "Чернильный халат", price: 26000, pay: "game" },
  { id: "skin-helm-brass", kind: "skin", skinId: "helm-brass", title: "Латунный шлем", price: 30000, pay: "game" },
  { id: "skin-jacket-night", kind: "skin", skinId: "jacket-night", title: "Ночная куртка", price: 36000, pay: "game" },
  { id: "skin-visor-lime", kind: "skin", skinId: "visor-lime", title: "Лаймовый козырёк", price: 24000, pay: "game" },
  { id: "skin-master-crimson", kind: "skin", skinId: "master-crimson", title: "Багровый мастер", price: 42000, pay: "game" },
  {
    id: "fine-parts",
    kind: "fine-parts",
    title: "Партия хороших деталей",
    price: 149,
    currency: "RUB",
    pay: "real",
  },
  {
    id: "shop-month",
    kind: "subscription",
    title: "Подписка Крысавто",
    price: 449,
    currency: "RUB",
    periodDays: 30,
    pay: "real",
  },
];

/** Подписка магазина. Реальные платежи не подключены, данные карт модуль не принимает. */
export const SUBSCRIPTION = {
  id: "shop-month",
  kind: "subscription",
  title: "Подписка Крысавто",
  price: 449,
  currency: "RUB",
  periodDays: 30,
  adsFreeDays: 30,
  skinDays: 21,
  skinId: "epic-garage",
  buildSpeed: 0.05,
  pay: "real",
};

/**
 * Тестовая активация только на локальной сборке.
 * На опубликованном сайте кнопки оплаты скрыты, площадки платят через свой SDK.
 */
export const PURCHASE_SETTINGS = {
  testMode: false,
};

export function localTestBuild(hostname) {
  const host = String(hostname ?? (typeof location !== "undefined" ? location.hostname : "")).trim().toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
}

let platformPayments = false;
let platformDonations = true;

export function setPlatformPayments(on) {
  platformPayments = Boolean(on);
}

export function setPlatformDonations(on) {
  platformDonations = Boolean(on);
}

export function donationsEnabled() {
  return platformDonations;
}

export function testPurchasesEnabled(hostname) {
  if (platformPayments || !platformDonations) return false;
  return localTestBuild(hostname);
}

/** Пока только игровые деньги и реклама. Позже здесь будет "real". */
export function paymentMode() {
  return "game";
}

export function listProducts(kind) {
  return PRODUCTS.filter((item) => !kind || item.kind === kind);
}

export function productById(id) {
  return PRODUCTS.find((item) => item.id === id) || null;
}

/**
 * Оплата товара.
 * wallet.charge(amount) списывает игровую валюту и возвращает { ok, reason }.
 * Для pay: "real" модуль пока отвечает отказом и ничего не списывает.
 */
export function checkout(productId, wallet, options = {}) {
  const product = productById(productId);
  if (!product) return { ok: false, reason: "Нет такого товара" };
  if (product.pay === "ad") return { ok: true, method: "ad", product, paid: 0 };
  if (product.pay === "real") {
    const wantsTest = options.testMode !== false;
    if (wantsTest && testPurchasesEnabled()) return { ok: true, method: "test", product, paid: 0, test: true };
    return { ok: false, reason: "Доступно в версии на Яндекс Играх" };
  }
  if (paymentMode() === "real") {
    return { ok: false, reason: "Реальная оплата ещё не подключена" };
  }
  if (product.pay !== "game") return { ok: false, reason: "Этот способ оплаты недоступен" };
  const charged = wallet.charge(product.price);
  if (!charged?.ok) return { ok: false, reason: charged?.reason || "Не хватает денег" };
  return { ok: true, method: "game", product, paid: product.price };
}
