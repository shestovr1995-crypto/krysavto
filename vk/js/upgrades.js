/** Улучшения гаража: 100 уровней, цена, срок и вехи. */

import { UPGRADE_MAX } from "./catalog.js?v=20270101d";

export const UPGRADE_TRACKS = {
  storage: { id: "storage", name: "Стеллаж", hint: "Место на складе и хранение деталей", base: 620, growth: 1.078 },
  income: { id: "income", name: "Касса", hint: "Платят чуть больше за каждый заказ", base: 780, growth: 1.082 },
  speed: { id: "speed", name: "Темп цеха", hint: "Ремонт идёт быстрее, но разряд мастера важнее", base: 860, growth: 1.084 },
  flow: { id: "flow", name: "Поток", hint: "У ворот чаще останавливаются машины", base: 740, growth: 1.08 },
  bay: { id: "bay", name: "Посты", hint: "Новый пост на вехах, между ними цех собраннее", base: 4200, growth: 1.09 },
  lift: { id: "lift", name: "Подъёмник", hint: "Открывает масло, фильтры, ТО, свечи, колодки и подвеску. Дальше эти работы быстрее", base: 2800, growth: 1.086 },
  tire: { id: "tire", name: "Шиномонтаж", hint: "Открывает шиномонтаж. Дальше эта работа быстрее", base: 2500, growth: 1.086 },
  diag: { id: "diag", name: "Сканер", hint: "Открывает свечи, аккумулятор и диагностику. Дальше эти работы быстрее", base: 2200, growth: 1.084 },
  rest: { id: "rest", name: "Комната отдыха", hint: "Без неё помощников не нанять. Дальше отдых быстрее и мест больше", base: 1800, growth: 1.08 },
};

export const UPGRADE_IDS = Object.keys(UPGRADE_TRACKS);

export function emptyUpgrades() {
  const levels = {};
  for (const id of UPGRADE_IDS) levels[id] = 0;
  return levels;
}

export function upgradeLevel(shop, id) {
  return Math.max(0, Math.min(UPGRADE_MAX, shop?.upgrades?.[id] || 0));
}

/** Цена следующего уровня. Первые уровни дешёвые, дальше кривая растёт плавно. */
export function upgradeCost(id, level) {
  const track = UPGRADE_TRACKS[id];
  if (!track || level >= UPGRADE_MAX) return null;
  if (id === "storage" && level <= 0) return 340;
  const raw = track.base * Math.pow(track.growth, level) * (1 + level / 36) * (1 + Math.max(0, level - 18) / 48);
  return Math.max(track.base, Math.round(raw / 10) * 10);
}

/**
 * Срок улучшения в реальных секундах.
 * Первые уровни — секунды. К шестому стеллажу срок около 1,5 часа, дальше дольше.
 */
export function upgradeSeconds(level) {
  if (level <= 6) return Math.max(2, Math.round(4 * Math.pow(3.3, level)));
  const anchor = Math.round(4 * Math.pow(3.3, 6));
  return Math.round(anchor * Math.pow(1.045, level - 6));
}

export function storageCap(level) {
  const L = Math.max(0, Math.min(UPGRADE_MAX, level || 0));
  const anchors = [[0, 120], [2, 140], [6, 168], [12, 200], [100, 240]];
  for (let i = 1; i < anchors.length; i++) {
    const [l0, c0] = anchors[i - 1];
    const [l1, c1] = anchors[i];
    if (L <= l1) {
      const t = (L - l0) / (l1 - l0);
      return Math.round(c0 + (c1 - c0) * t);
    }
  }
  return 240;
}

export function baysFromLevel(level) {
  if (level >= 85) return 9;
  if (level >= 70) return 8;
  if (level >= 55) return 7;
  if (level >= 40) return 6;
  if (level >= 28) return 5;
  if (level >= 16) return 4;
  if (level >= 8) return 3;
  if (level >= 1) return 2;
  return 1;
}

export function nextBayLevel(level) {
  if (level < 1) return 1;
  if (level < 8) return 8;
  if (level < 16) return 16;
  if (level < 28) return 28;
  if (level < 40) return 40;
  if (level < 55) return 55;
  if (level < 70) return 70;
  if (level < 85) return 85;
  return null;
}

export function garageScore(shop) {
  return UPGRADE_IDS.reduce((sum, id) => sum + upgradeLevel(shop, id), 0);
}

/** 0 сарай, 1 отремонтированный бокс, 2 мастерская с вывеской, 3 современный сервис. */
export function garageStage(shop) {
  const score = garageScore(shop);
  if (score >= 40) return 3;
  if (score >= 16) return 2;
  if (score >= 3) return 1;
  return 0;
}

export function restSlots(shop) {
  const level = upgradeLevel(shop, "rest");
  if (level < 1) return 0;
  if (level >= 50) return 8;
  if (level >= 36) return 7;
  if (level >= 24) return 6;
  if (level >= 16) return 5;
  if (level >= 10) return 4;
  if (level >= 6) return 3;
  if (level >= 3) return 2;
  return 1;
}

export function restRate(shop) {
  const level = upgradeLevel(shop, "rest");
  if (level < 1) return 0.45;
  return 2.2 + level * 0.06;
}

export function mechanicCap(shop) {
  if (upgradeLevel(shop, "rest") < 1 || garageStage(shop) < 1) return 0;
  const rest = upgradeLevel(shop, "rest");
  const bay = upgradeLevel(shop, "bay");
  let cap = 1;
  if (rest >= 3 || bay >= 1) cap = 2;
  if (rest >= 6 || bay >= 8) cap = 3;
  if (rest >= 10 || bay >= 16) cap = 4;
  if (rest >= 16 || bay >= 28) cap = 5;
  if (rest >= 24 || bay >= 40) cap = 6;
  if (rest >= 36 || bay >= 55) cap = 7;
  if (rest >= 50 || bay >= 70) cap = 8;
  return cap;
}

export function masterSlotsUsed(shop) {
  return (shop?.staff || []).filter((s) => s.role === "mechanic").length;
}

export function hireGate(shop) {
  if (garageStage(shop) < 1) return "Сначала улучшите гараж: нужно хотя бы 3 уровня любых улучшений.";
  if (upgradeLevel(shop, "rest") < 1) return "Сначала постройте комнату отдыха.";
  if (masterSlotsUsed(shop) >= mechanicCap(shop)) {
    return `Мест для мастеров ${masterSlotsUsed(shop)}/${mechanicCap(shop)}. Рэджи в лимит не входит. Улучшите комнату отдыха или посты.`;
  }
  return "";
}

function diminish(level, cap, pace) {
  return cap * (1 - Math.exp(-Math.max(0, level) / pace));
}

export function incomeMul(shop) {
  const level = upgradeLevel(shop, "income");
  const milestone = Math.floor(level / 10) * 0.012;
  return 1 + diminish(level, 0.72, 34) + milestone;
}

export function flowMul(shop) {
  return 1 + diminish(upgradeLevel(shop, "flow"), 0.38, 36);
}

export function speedBonus(shop) {
  const speed = diminish(upgradeLevel(shop, "speed"), 0.22, 32);
  const bay = diminish(upgradeLevel(shop, "bay"), 0.06, 40);
  const gear = ["lift", "tire", "diag"].reduce((sum, id) => sum + diminish(Math.max(0, upgradeLevel(shop, id) - 1), 0.03, 28), 0);
  return speed + bay + gear;
}

export function milestoneCash(level) {
  if (level <= 0 || level % 10 !== 0) return 0;
  return 600 * (level / 10);
}

export function majorMilestone(level) {
  return level === 10 || level === 25 || level === 50 || level === 75 || level === 100;
}

export function trackEffectText(shop, id) {
  const level = upgradeLevel(shop, id);
  if (id === "storage") return `${storageCap(level)} мест`;
  if (id === "income") return `доход ×${incomeMul(shop).toFixed(2)}`;
  if (id === "speed") return `темп +${Math.round(speedBonus(shop) * 100)}%`;
  if (id === "flow") return `поток ×${flowMul(shop).toFixed(2)}`;
  if (id === "bay") return `${baysFromLevel(level)} пост.`;
  if (id === "rest") return level < 1 ? "ещё нет" : `${restSlots(shop)} мест, отдых ×${restRate(shop).toFixed(1)}`;
  if (level < 1) return "ещё не стоит";
  return `ур. ${level}, работы открыты`;
}

export function legacyStorageLevel(oldLevel) {
  if (oldLevel >= 4) return 12;
  if (oldLevel >= 3) return 6;
  if (oldLevel >= 2) return 2;
  return 0;
}

export function legacyBayLevel(bays) {
  if (bays >= 9) return 85;
  if (bays >= 8) return 70;
  if (bays >= 7) return 55;
  if (bays >= 6) return 40;
  if (bays >= 5) return 28;
  if (bays >= 4) return 16;
  if (bays >= 3) return 8;
  if (bays >= 2) return 1;
  return 0;
}
