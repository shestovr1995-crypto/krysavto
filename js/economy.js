/** Чистые расчёты экономики. Без DOM и без сохранений. */

import {
  CITIES,
  DAY_END,
  DAY_START,
  EQUIPMENT,
  EVENTS,
  JOBS,
  ORDER_INCOME_MUL,
  PART_COST_MUL,
  RENT_MUL,
  WAGE_MUL,
  PARTS,
  PART_IDS,
  REPUTATION_LEVELS,
  SEASON_DEMAND,
  SEASON_LEN,
  SEASONS,
  SPECIALTIES,
  SPEED_UPGRADE_CAP,
  STORAGE,
  SUPPLIERS,
  UPGRADE_MAX,
  WORKER_TIERS,
} from "./catalog.js?v=20270101g";
import { skinBonus, shopSkinBonus } from "./skins.js?v=20270101g";
import { flowMul, incomeMul, speedBonus, storageCap, upgradeLevel } from "./upgrades.js?v=20270101g";

export function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

export function seasonOf(day) {
  const idx = Math.floor((Math.max(1, day) - 1) / SEASON_LEN) % 4;
  return SEASONS[idx];
}

export function seasonDay(day) {
  return ((Math.max(1, day) - 1) % SEASON_LEN) + 1;
}

export function nextSeason(season) {
  return SEASONS[(SEASONS.indexOf(season) + 1) % 4];
}

export function wholesaleDiscount(shopCount) {
  if (shopCount >= 4) return 0.14;
  if (shopCount >= 3) return 0.1;
  if (shopCount >= 2) return 0.06;
  return 0;
}

export function storageOf(level) {
  const safe = clamp(level || 0, 0, UPGRADE_MAX);
  return { level: safe, cap: storageCap(safe), cost: 0 };
}

export function unlockedParts(level) {
  return PART_IDS.filter((id) => (level || 0) >= PARTS[id].unlock);
}

export function inventorySlots(inventory, fine) {
  let used = 0;
  for (const id of PART_IDS) used += ((inventory?.[id] || 0) + (fine?.[id] || 0)) * PARTS[id].size;
  return used;
}

export function stockOf(shop, partId) {
  return (shop?.inventory?.[partId] || 0) + (shop?.fine?.[partId] || 0);
}

export function incomingSlots(deliveries, shopId) {
  let used = 0;
  for (const d of deliveries) {
    if (d.shopId !== shopId) continue;
    for (const id of PART_IDS) used += (d.items[id] || 0) * PARTS[id].size;
  }
  return used;
}

export function freeSlots(shop, deliveries) {
  return storageOf(shop.storageLevel).cap - inventorySlots(shop.inventory, shop.fine) - incomingSlots(deliveries, shop.id);
}

export function partOpenReason(shop, partId) {
  if (!shop) return "";
  if (partId === "tires" && !shop.equipment?.tire) return "Нужно построить: шиномонтажный станок";
  if ((partId === "oil" || partId === "filter" || partId === "pads" || partId === "suspension") && !shop.equipment?.lift) {
    return "Нужно построить: подъёмник";
  }
  if (partId === "plugs" && !shop.equipment?.lift && !shop.equipment?.diag) return "Нужно построить: подъёмник или сканер";
  if (partId === "battery" && !shop.equipment?.diag) return "Нужно построить: сканер";
  return "";
}

export function canStorePart(level, partId, shop) {
  if (shop) return !partOpenReason(shop, partId);
  const need = PARTS[partId]?.unlock ?? 99;
  return (level || 0) >= need;
}

export function eventPriceMul(event) {
  if (!event) return 1;
  return EVENTS[event.id]?.priceMul || 1;
}

export function partPrice(partId, supplierId, shopCount, event) {
  const supplier = SUPPLIERS[supplierId];
  const raw = PARTS[partId].base * supplier.priceMul * eventPriceMul(event) * PART_COST_MUL;
  return Math.max(1, Math.round(raw * (1 - wholesaleDiscount(shopCount))));
}

export function orderCost(items, supplierId, shopCount, event) {
  let sum = 0;
  for (const id of PART_IDS) {
    const qty = items[id] || 0;
    if (qty > 0) sum += qty * partPrice(id, supplierId, shopCount, event);
  }
  return sum;
}

export function orderUnits(items) {
  let n = 0;
  for (const id of PART_IDS) n += items[id] || 0;
  return n;
}

export function orderSlots(items) {
  let n = 0;
  for (const id of PART_IDS) n += (items[id] || 0) * PARTS[id].size;
  return n;
}

export function validateOrder(shop, deliveries, supplierId, items, money, shopCount, event) {
  const supplier = SUPPLIERS[supplierId];
  if (!supplier) return { ok: false, reason: "Нет такого поставщика" };
  const units = orderUnits(items);
  if (units <= 0) return { ok: false, reason: "Пустой заказ" };
  if (units < supplier.minOrder) {
    return { ok: false, reason: `Минимальный заказ: ${supplier.minOrder}` };
  }
  for (const id of PART_IDS) {
    const qty = items[id] || 0;
    if (qty <= 0) continue;
    if (!supplier.parts.includes(id)) return { ok: false, reason: "Поставщик не возит эту позицию" };
    if (!canStorePart(shop.storageLevel, id, shop)) {
      return { ok: false, reason: partOpenReason(shop, id) || `Стеллаж не хранит: ${PARTS[id].name}` };
    }
  }
  const need = orderSlots(items);
  if (need > freeSlots(shop, deliveries)) {
    return { ok: false, reason: "Не хватает места на складе" };
  }
  const cost = orderCost(items, supplierId, shopCount, event);
  if (supplier.deferDays <= 0 && money < cost) {
    return { ok: false, reason: "Не хватает денег" };
  }
  return { ok: true, cost, units, slots: need };
}

export function demandScore(cityId, jobId, season, event) {
  const city = CITIES[cityId];
  let score = (city.demand[jobId] || 1) * (SEASON_DEMAND[season][jobId] || 1);
  if (event) {
    const ev = EVENTS[event.id];
    if (ev?.demand?.[jobId]) score *= ev.demand[jobId];
  }
  return score;
}

export function demandTable(cityId, season, event) {
  return Object.keys(JOBS).map((jobId) => ({
    jobId,
    name: JOBS[jobId].name,
    score: demandScore(cityId, jobId, season, event),
  })).sort((a, b) => b.score - a.score);
}

export function forecastDemand(cityId, day, event) {
  const season = seasonOf(day);
  const next = nextSeason(season);
  return {
    season,
    next,
    now: demandTable(cityId, season, event),
    later: demandTable(cityId, next, null),
  };
}

export function reputationPayMul(reputation) {
  return 0.82 + clamp(reputation, 0, 100) / 250;
}

export function reputationLevel(reputation) {
  let current = REPUTATION_LEVELS[0];
  for (const level of REPUTATION_LEVELS) {
    if (reputation >= level.min) current = level;
  }
  return current;
}

export function reputationProgress(reputation) {
  const level = reputationLevel(reputation);
  const idx = REPUTATION_LEVELS.findIndex((l) => l.id === level.id);
  const next = REPUTATION_LEVELS[idx + 1] || null;
  if (!next) return { level, next: null, ratio: 1 };
  const span = next.min - level.min;
  return { level, next, ratio: clamp((reputation - level.min) / span, 0, 1) };
}

export function supplierUnlocked(reputation, supplierId) {
  return reputationLevel(reputation).suppliers.includes(supplierId);
}

export function cityUnlocked(reputation, cityId) {
  return reputationLevel(reputation).cities.includes(cityId);
}

export function jobPay(jobId, cityId, reputation, priceLevel = 1) {
  return Math.max(1, Math.round(JOBS[jobId].pay * CITIES[cityId].payMul * reputationPayMul(reputation) * priceLevel * reputationLevel(reputation).pay * ORDER_INCOME_MUL));
}

/** Длинный ремонт платит больше, но не линейно секундам: иначе одна легендарная машина ломает кассу. */
export function repairPayMul(jobId, tierId) {
  const sec = baseRepairSeconds(jobId, tierId);
  const oil = baseRepairSeconds("oil", "common");
  return Math.pow(Math.max(1, sec / oil), 0.36);
}

export function shopIncomeMul(shop, now = Date.now()) {
  return incomeMul(shop) * (1 + shopSkinBonus(shop, "income", now));
}

export function shopFlowMul(shop) {
  return flowMul(shop);
}

export function attractScore(price, rating, ads) {
  const safePrice = Math.max(0.7, price || 1);
  const safeRating = Math.max(1, rating || 3);
  return Math.pow(safeRating, 1.15) * Math.pow(1 / safePrice, 1.25) * (1 + Math.max(0, ads || 0));
}

export function marketShares(player, rivals) {
  const rows = [
    { id: "player", name: player.name, score: attractScore(player.price, player.rating, player.ads) },
    ...rivals.map((r) => ({ id: r.id, name: r.name, score: attractScore(r.price, r.rating, r.ads) })),
  ];
  const total = rows.reduce((sum, r) => sum + r.score, 0) || 1;
  return rows.map((r) => ({ ...r, share: r.score / total }));
}

export function competitionFlowMul(share, rivalCount) {
  const fair = 1 / (rivalCount + 1);
  return clamp(share / fair, 0.62, 1.55);
}

export function hasEquipment(shop, jobId) {
  const job = JOBS[jobId];
  if (!shop || !job) return false;
  if (job.equipAny?.length && !job.equipAny.some((eq) => shop.equipment?.[eq])) return false;
  return (job.equip || []).every((eq) => shop.equipment?.[eq]);
}

export function vehiclePayMul(tierId) {
  return [1, 1.28, 1.72, 2.3][tierRank(tierId)] || 1;
}

export function partsNeed(jobId, tierId) {
  const mul = [1, 1.15, 1.4, 1.7][tierRank(tierId)] || 1;
  const need = {};
  for (const [id, qty] of Object.entries(JOBS[jobId].parts)) need[id] = Math.max(qty, Math.ceil(qty * mul));
  return need;
}

export function canRepairVehicle(worker, tierId) {
  if (!worker || worker.role === "manager") return false;
  void tierId;
  return true;
}

export function missingParts(shop, jobId, tierId) {
  const need = partsNeed(jobId, tierId);
  const miss = {};
  for (const id of Object.keys(need)) {
    const lack = need[id] - stockOf(shop, id);
    if (lack > 0) miss[id] = lack;
  }
  return miss;
}

export function freeStock(shop, partId) {
  const reserved = reservedParts(shop);
  return Math.max(0, stockOf(shop, partId) - (reserved[partId] || 0));
}

export function stockTone(shop, partId) {
  const free = freeStock(shop, partId);
  if (free <= 0) return "out";
  const needs = Object.values(JOBS).map((job) => job.parts[partId] || 0).filter((qty) => qty > 0);
  const line = needs.length ? Math.min(...needs) : 1;
  return free <= line ? "low" : "ok";
}

export function reservedParts(shop) {
  const reserved = {};
  for (const job of shop?.jobs || []) {
    if (job.status === "working") continue;
    const need = partsNeed(job.jobId, job.tierId);
    for (const [id, qty] of Object.entries(need)) reserved[id] = (reserved[id] || 0) + qty;
  }
  return reserved;
}

export function missingOfferParts(shop, jobId, tierId) {
  const need = partsNeed(jobId, tierId);
  const reserved = reservedParts(shop);
  const miss = {};
  for (const id of Object.keys(need)) {
    const free = Math.max(0, stockOf(shop, id) - (reserved[id] || 0));
    const lack = need[id] - free;
    if (lack > 0) miss[id] = lack;
  }
  return miss;
}

export function hasParts(shop, jobId, tierId) {
  return Object.keys(missingParts(shop, jobId, tierId)).length === 0;
}

export function consumeParts(shop, jobId, tierId) {
  if (!shop.fine) shop.fine = {};
  const need = partsNeed(jobId, tierId);
  const kinds = new Set();
  for (const id of Object.keys(need)) {
    let left = need[id];
    const fine = Math.min(left, shop.fine[id] || 0);
    if (fine > 0) {
      shop.fine[id] -= fine;
      left -= fine;
      kinds.add(shop.fineKind?.[id] || "speed");
    }
    shop.inventory[id] = (shop.inventory[id] || 0) - left;
  }
  return [...kinds];
}

export function tierOf(tierId) {
  return WORKER_TIERS.find((t) => t.id === tierId) || WORKER_TIERS[0];
}

export function tierRank(tierId) {
  const idx = WORKER_TIERS.findIndex((t) => t.id === tierId);
  return idx < 0 ? 0 : idx;
}

export function specialtyMatches(worker, jobId) {
  if (!worker) return false;
  if (worker.role === "owner") return true;
  return (worker.specialties || []).some((id) => (SPECIALTIES[id]?.jobs || []).includes(jobId));
}

export function xpToNext(level) {
  return 36 + Math.max(1, level) * 18;
}

export function jobXp(jobId) {
  return Math.round(12 + (JOBS[jobId]?.hours || 1) * 10);
}

/** База для обычного мастера на обычной машине, реальные секунды при 1×. */
const JOB_BASE_SEC = {
  filters: 18,
  oil: 27,
  battery: 36,
  diag: 48,
  plugs: 68,
  tires: 27,
  brakes: 170,
  service: 320,
  suspension: 540,
};

/** Класс машины растягивает срок плавно: обычное масло остаётся секундами, тяжёлая легендарная работа — сутки. */
const CAR_TIME = {
  common: 1,
  experienced: 4.2,
  epic: 28,
  legendary: 160,
};

export function baseRepairSeconds(jobId, tierId = "common") {
  return (JOB_BASE_SEC[jobId] || 27) * (CAR_TIME[tierId] || 1);
}

export function rankSpeedMul(tierId) {
  return tierOf(tierId).speedMul || 1;
}

export function shopSpeedMul(shop, worker, now = Date.now()) {
  if (!shop) return 1;
  const gear = Math.min(SPEED_UPGRADE_CAP, 1 + speedBonus(shop) + skinBonus(worker, "speed", now));
  const boost = shop.boostUntil && shop.boostUntil > now ? (shop.boostMul || 1) : 1;
  return gear * boost;
}

export function workSeconds(jobId, skillOrWorker, tierId = "common", shop = null) {
  const worker = skillOrWorker && typeof skillOrWorker === "object" ? skillOrWorker : null;
  let sec = baseRepairSeconds(jobId, tierId);
  if (worker) {
    const tier = tierOf(worker.tierId || "common");
    sec /= (tier.speedMul || 1) * (worker.speed || 1);
    if (specialtyMatches(worker, jobId)) sec *= 0.86;
    sec *= 1 - Math.min(0.22, ((worker.level || 1) - 1) * 0.025);
  }
  if (shop) sec /= shopSpeedMul(shop, worker);
  return Math.max(1, Math.round(sec));
}

/** Совместимость со старыми вызовами: теперь это реальные секунды. */
export function workMinutes(jobId, skillOrWorker, tierId = "common") {
  return workSeconds(jobId, skillOrWorker, tierId);
}

export function estimateRepairSeconds(shop, jobId, tierId) {
  const hands = (shop?.staff || []).filter((person) => (person.role === "owner" || person.role === "mechanic") && canRepairVehicle(person, tierId));
  if (!hands.length) return workSeconds(jobId, { tierId: "common", speed: 1, level: 1, specialties: [] }, tierId, shop);
  return Math.min(...hands.map((person) => workSeconds(jobId, person, tierId, shop)));
}

export function estimateRepairMinutes(shop, jobId, tierId) {
  return estimateRepairSeconds(shop, jobId, tierId);
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.ceil(seconds || 0));
  if (s < 60) return `${s} с`;
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r ? `${m} мин ${r} с` : `${m} мин`;
  }
  if (s >= 48 * 3600) {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    return h ? `${d} д ${h} ч` : `${d} д`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h} ч ${m} мин`;
}

export function jobQualityMul(worker) {
  if (!worker) return 1;
  const tier = tierOf(worker.tierId);
  return 1 + (tier.quality || 0) + Math.max(0, (worker.level || 1) - 1) * 0.012;
}

export function dailyCosts(state) {
  let rent = 0;
  let wages = 0;
  for (const shop of state.shops) {
    rent += Math.round(CITIES[shop.cityId].rent * RENT_MUL);
    for (const person of shop.staff) wages += Math.round((person.salary || 0) * WAGE_MUL);
  }
  return { rent, wages, total: rent + wages };
}

export function offerChance(shop, reputation, event, extras = {}) {
  const city = CITIES[shop.cityId];
  const repLevel = reputationLevel(reputation);
  let volume = city.volume * (0.72 + reputation / 180) * repLevel.flow;
  if (event && EVENTS[event.id]?.volume) volume *= EVENTS[event.id].volume;
  if (extras.rating) volume *= 0.64 + extras.rating / 7.2;
  if (extras.adFlow) volume *= extras.adFlow;
  const managers = shop.staff.filter((s) => s.role === "manager").length;
  if (!shop.isHome && managers === 0) volume *= 0.45;
  return clamp(0.34 * volume, 0.12, 0.74);
}

export function rollReviewStars(worker, rng) {
  const rank = worker?.role === "owner" ? Math.max(1, tierRank(worker?.tierId)) : tierRank(worker?.tierId);
  const level = worker?.level || 1;
  const trained = level >= 4 ? 1 : 0;
  const pools = [
    [1, 1, 2, 2, 2, 3, 3, 4],
    [2, 3, 3, 3, 4, 4, 5],
    [3, 4, 4, 4, 5, 5],
    [4, 4, 5, 5, 5],
  ];
  const pool = pools[clamp(rank + trained, 0, 3)];
  let stars = pool[Math.floor(rng() * pool.length)];
  if (level >= 7 && stars < 5 && rng() < 0.35) stars += 1;
  if (rank === 0 && level <= 2 && rng() < 0.28) stars = Math.max(1, stars - 1);
  if (worker?.role === "owner") stars = Math.max(3, stars);
  return clamp(stars, 1, 5);
}

export function reviewReputationDelta(stars) {
  if (stars >= 5) return 1.6;
  if (stars === 4) return 0.8;
  if (stars === 3) return 0.1;
  if (stars === 2) return -1.2;
  return -2.2;
}

export function averageRating(reviews) {
  if (!reviews || !reviews.length) return 3.6;
  const slice = reviews.slice(0, 20);
  return slice.reduce((sum, r) => sum + r.stars, 0) / slice.length;
}

export function pickWeighted(weights, rng) {
  let total = 0;
  for (const w of weights) total += w.w;
  let roll = rng() * total;
  for (const w of weights) {
    roll -= w.w;
    if (roll <= 0) return w.id;
  }
  return weights[weights.length - 1].id;
}

export function canFulfillJob(shop, jobId) {
  if (!hasEquipment(shop, jobId)) return false;
  return Object.keys(JOBS[jobId].parts).every((partId) => canStorePart(shop.storageLevel, partId, shop));
}

export function jobWeights(shop, season, event) {
  return Object.keys(JOBS).map((id) => {
    let w = demandScore(shop.cityId, id, season, event);
    if (!hasEquipment(shop, id)) w *= 0.18;
    if (!Object.keys(JOBS[id].parts).every((partId) => canStorePart(shop.storageLevel, partId, shop))) w *= 0.08;
    return { id, w };
  });
}

export function fatigueSpeed(fatigue) {
  const f = Math.max(0, Math.min(100, fatigue || 0));
  if (f < 40) return 1;
  return Math.max(0.55, 1 - (f - 40) / 110);
}

export function defectChance(supplier, units) {
  const reliability = supplier?.reliability ?? 1;
  const cheap = Math.max(0, 1 - (supplier?.priceMul || 1));
  let chance = (1 - reliability) * 0.55 + cheap * 0.4;
  if ((units || 0) <= 1) chance = Math.min(chance, 0.12);
  return Math.max(0.02, Math.min(0.34, chance));
}

export function applyDelivery(shop, items, reliability, rng, options = {}) {
  const supplier = options.supplier || { reliability, priceMul: 1 };
  const received = {};
  const lost = {};
  const defect = {};
  for (const id of PART_IDS) {
    const qty = items[id] || 0;
    if (qty <= 0) continue;
    let ok = qty;
    if (!options.skipDefect && rng() < defectChance(supplier, qty)) {
      const spoiled = qty <= 1 ? 1 : Math.max(1, Math.min(qty - 1, Math.round(qty * (0.15 + rng() * 0.25))));
      ok = qty - spoiled;
      defect[id] = spoiled;
      lost[id] = spoiled;
    }
    const room = Math.max(0, storageOf(shop.storageLevel).cap - inventorySlots(shop.inventory, shop.fine));
    const fit = Math.min(ok, Math.floor(room / PARTS[id].size));
    shop.inventory[id] = (shop.inventory[id] || 0) + fit;
    received[id] = fit;
    if (fit < ok) lost[id] = (lost[id] || 0) + (ok - fit);
  }
  return { received, lost, defect };
}

export function inspectionFine(shop, reputation) {
  let fine = 0;
  const notes = [];
  if (!shop.equipment.lift && shop.storageLevel >= 6) {
    fine += 2500;
    notes.push("нет подъёмника");
  }
  if (reputation < 28) {
    fine += 1800;
    notes.push("жалобы клиентов");
  }
  if (inventorySlots(shop.inventory) > storageOf(shop.storageLevel).cap) {
    fine += 2000;
    notes.push("склад переполнен");
  }
  return { fine, notes, ok: fine === 0 };
}

export function formatMoney(n) {
  const sign = n < 0 ? "−" : "";
  return sign + Math.abs(Math.round(n)).toLocaleString("ru-RU") + " ₽";
}

export function formatClock(minute) {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

export function isWorkTime(minute) {
  return minute >= DAY_START && minute < DAY_END;
}

export function emptyInventory() {
  const inv = {};
  for (const id of PART_IDS) inv[id] = 0;
  return inv;
}

export function emptyCart() {
  return emptyInventory();
}

export { EQUIPMENT, PARTS, STORAGE, SUPPLIERS, WORKER_TIERS, upgradeLevel };
