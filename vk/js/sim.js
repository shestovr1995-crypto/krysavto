/** Состояние партии и все игровые действия. Без DOM. */

import { HOLIDAY_CAT_LINES, HOLIDAY_GIFT, holidayActive, holidaySeason } from "./holiday.js?v=20270101i";
import {
  AD_CAMPAIGNS,
  AD_RENT_COOLDOWN_SEC,
  AD_SHORTEN_COOLDOWN_SEC,
  ADS_MONTH_SEC,
  ADS_UNLOCK_ACTIVE_SEC,
  ADS_UNLOCK_LEGACY_SEC,
  CAR_UNLOCK_REP,
  CAT_RIVAL,
  CARS,
  VEHICLES,
  CITIES,
  CITY_IDS,
  COMMENTS,
  DAY_END,
  DAY_START,
  EQUIPMENT,
  EVENTS,
  JOBS,
  LATE_REPAIR_SEC,
  LOOTBOX,
  OFFER_SPAWN_EVERY_MIN,
  PARTS,
  PART_IDS,
  PAST_JOBS,
  PRICE_LEVELS,
  QUEUED_PATIENCE_SEC,
  REVIEW_LINES,
  RIVAL_SHOPS,
  SEASON_NAMES,
  SPECIALTIES,
  STAFF_NAMES,
  STAFF_NOTES,
  STAFF_SURNAME_PAIRS,
  genderedStaffName,
  staffNameIsFemale,
  SUPPLIERS,
  TICK_MINUTES,
  TICK_SECONDS,
  UPGRADE_MAX,
  WORKER_TIERS,
} from "./catalog.js?v=20270101i";
import { checkout, productById, SUBSCRIPTION } from "./purchases.js?v=20270101i";
import { migrateLearn, settleDistrictTutorial } from "./learn.js?v=20270101i";
import {
  SKINS,
  activeSkin,
  shopSkinBonus,
  skinById,
  skinUnlocked,
} from "./skins.js?v=20270101i";
import {
  UPGRADE_IDS,
  baysFromLevel,
  emptyUpgrades,
  legacyBayLevel,
  legacyStorageLevel,
  garageStage,
  hireGate,
  mechanicCap,
  milestoneCash,
  restRate,
  restSlots,
  upgradeCost,
  upgradeLevel,
  upgradeSeconds,
} from "./upgrades.js?v=20270101i";
import {
  applyDelivery,
  averageRating,
  canFulfillJob,
  canRepairVehicle,
  canStorePart,
  partsNeed,
  fatigueSpeed,
  cityUnlocked,
  clamp,
  competitionFlowMul,
  marketShares,
  reputationLevel,
  supplierUnlocked,
  consumeParts,
  dailyCosts,
  emptyInventory,
  forecastDemand,
  freeSlots,
  hasEquipment,
  hasParts,
  missingOfferParts,
  inspectionFine,
  jobPay,
  jobQualityMul,
  jobWeights,
  jobXp,
  missingParts,
  offerChance,
  orderCost,
  partPrice,
  pickWeighted,
  reviewReputationDelta,
  rollReviewStars,
  seasonOf,
  repairPayMul,
  shopFlowMul,
  shopIncomeMul,
  specialtyMatches,
  storageOf,
  tierOf,
  tierRank,
  vehiclePayMul,
  validateOrder,
  workSeconds,
  xpToNext,
} from "./economy.js?v=20270101i";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nid(state) {
  state.nextId += 1;
  return "id" + state.nextId;
}

function log(state, text) {
  state.log.unshift({ day: state.day, text });
  if (state.log.length > 40) state.log.length = 40;
}

function emptyCashDay(day) {
  return { day, orders: 0, parts: 0, wages: 0, rent: 0, upgrades: 0, otherIn: 0, otherOut: 0 };
}

export function ensureCash(state) {
  if (!state.cashDay || state.cashDay.day !== state.day) state.cashDay = emptyCashDay(state.day);
  if (!state.cashLog) state.cashLog = [];
}

export function noteCash(state, kind, amount, text) {
  const value = Math.round(Number(amount) || 0);
  if (!state || !value) return;
  ensureCash(state);
  const day = state.cashDay;
  if (kind === "orders") day.orders += value;
  else if (kind === "parts") day.parts += value;
  else if (kind === "wages") day.wages += value;
  else if (kind === "rent") day.rent += value;
  else if (kind === "upgrades") day.upgrades += value;
  else if (value > 0) day.otherIn += value;
  else day.otherOut += -value;
  const signed = kind === "parts" || kind === "wages" || kind === "rent" || kind === "upgrades" ? -Math.abs(value) : value;
  state.cashLog.unshift({ day: state.day, kind, amount: signed, text: text || "" });
  if (state.cashLog.length > 16) state.cashLog.length = 16;
}

export function cashView(state) {
  ensureCash(state);
  const day = state.cashDay;
  const income = (day.orders || 0) + (day.otherIn || 0);
  const expense = (day.parts || 0) + (day.wages || 0) + (day.rent || 0) + (day.upgrades || 0) + (day.otherOut || 0);
  const costs = dailyCosts(state);
  const upcoming = [
    { name: "Аренда в конце дня", amount: costs.rent },
    { name: "Зарплаты в конце дня", amount: costs.wages },
    ...(state.debts || []).map((debt) => ({
      name: `Долг ${SUPPLIERS[debt.supplierId]?.name || "поставщику"}, день ${debt.dueDay}`,
      amount: debt.amount,
    })),
  ];
  const history = (state.cashLog || []).length
    ? state.cashLog.slice(0, 8)
    : (state.log || []).filter((entry) => /₽/.test(entry.text)).slice(0, 8).map((entry) => ({ day: entry.day, amount: 0, text: entry.text }));
  return {
    money: state.money,
    day,
    income,
    expense,
    profit: income - expense,
    dayDelta: state.money - (state.dayOpenMoney ?? state.money),
    upcoming,
    history,
  };
}

function say(state, key) {
  state.comment = COMMENTS[key] || key;
}

function shopById(state, id) {
  return state.shops.find((s) => s.id === id);
}

export function currentShop(state) {
  return shopById(state, state.selectedShopId) || state.shops[0];
}

function pick(state, list) {
  return list[Math.floor(state.rng() * list.length)];
}

function rollTier(state, maxRank = WORKER_TIERS.length - 1) {
  const pool = WORKER_TIERS.slice(0, Math.max(1, maxRank + 1));
  const total = pool.reduce((sum, t) => sum + t.weight, 0);
  let roll = state.rng() * total;
  for (const tier of pool) {
    roll -= tier.weight;
    if (roll <= 0) return tier;
  }
  return pool[0];
}

function specialtyName(id) {
  return SPECIALTIES[id]?.name || id;
}

function staffFullName(state) {
  const first = pick(state, STAFF_NAMES);
  const pair = pick(state, STAFF_SURNAME_PAIRS);
  return `${first} ${staffNameIsFemale(first) ? pair.female : pair.male}`;
}

function alignStaffNames(state) {
  for (const candidate of [...(state.candidates || []), ...(state.rushCandidates || [])]) {
    if (candidate?.name) candidate.name = genderedStaffName(candidate.name);
  }
  for (const shop of state.shops || []) {
    for (const person of shop.staff || []) {
      if (person?.name && person.role !== "owner") person.name = genderedStaffName(person.name);
    }
  }
  if (state.poach?.name) state.poach.name = genderedStaffName(state.poach.name);
}

export function makeCandidate(state, roleHint) {
  const tier = rollTier(state, reputationLevel(state.reputation).maxTier);
  const role = roleHint || (state.rng() < 0.22 ? "manager" : "mechanic");
  const specs = Object.keys(SPECIALTIES).filter((id) => id !== "manage");
  const specialties = role === "manager" ? ["manage"] : [pick(state, specs)];
  if (role === "mechanic" && tierRankSafe(tier) >= 2 && state.rng() < 0.45) {
    const extra = pick(state, specs.filter((id) => id !== specialties[0]));
    specialties.push(extra);
  }
  const age = 22 + Math.floor(state.rng() * 28) + tierRankSafe(tier) * 2;
  const years = Math.max(1, Math.min(age - 18, 2 + tier.skill * 2 + Math.floor(state.rng() * 6)));
  const speed = Math.round((0.92 + state.rng() * 0.16 + tierRankSafe(tier) * 0.04) * 100) / 100;
  const skill = Math.min(5, tier.skill + (state.rng() < 0.35 ? 1 : 0));
  const baseSalary = role === "manager" ? 2800 : 1500 + skill * 180;
  const salary = Math.round(baseSalary * tier.salaryMul * (0.94 + speed * 0.08));
  const hireCost = Math.round((role === "manager" ? 9000 : 4500) * tier.hireMul);
  const past = [pick(state, PAST_JOBS)];
  if (years > 4) past.push(pick(state, PAST_JOBS.filter((j) => j !== past[0])));
  return {
    id: nid(state),
    name: staffFullName(state),
    age,
    years,
    role,
    tierId: tier.id,
    specialties,
    skill,
    speed,
    salary,
    hireCost,
    pastJobs: past,
    note: pick(state, STAFF_NOTES),
    level: 1,
    xp: 0,
    loyalty: 58,
    hiredDay: 0,
    listedDay: state.day,
  };
}

function tierRankSafe(tier) {
  return WORKER_TIERS.findIndex((t) => t.id === tier.id);
}

function fillMarket(state) {
  if (!state.candidates) state.candidates = [];
  while (state.candidates.length < 5) {
    const needManager = !state.candidates.some((c) => c.role === "manager") && state.candidates.length >= 3;
    state.candidates.push(makeCandidate(state, needManager ? "manager" : null));
  }
}

export function refreshMarket(state, force) {
  attachRng(state);
  if (!state.candidates) state.candidates = [];
  if (!force && state.day - (state.marketDay || 0) < 2) {
    fillMarket(state);
    return;
  }
  state.candidates = state.candidates.filter((c) => state.day - (c.listedDay || state.day) < 3);
  if (force) state.candidates = state.candidates.slice(0, 2);
  fillMarket(state);
  state.marketDay = state.day;
  log(state, "На доске найма новые резюме.");
}

function ensureWorker(person) {
  if (person.level == null) person.level = 1;
  if (person.xp == null) person.xp = 0;
  if (!person.tierId) person.tierId = person.role === "owner" ? "experienced" : "common";
  if (!person.speed) person.speed = 1;
  if (!person.specialties) person.specialties = person.role === "manager" ? ["manage"] : ["engine"];
  if (person.trainingUntil == null) person.trainingUntil = 0;
  if (person.loyalty == null) person.loyalty = person.role === "owner" ? 100 : 58;
  if (person.praiseDay == null) person.praiseDay = 0;
  if (person.bonusDay == null) person.bonusDay = 0;
  if (person.raiseDay == null) person.raiseDay = 0;
  if (person.boostDay == null) person.boostDay = 0;
  if (person.hiredDay == null) person.hiredDay = 1;
  if (person.fatigue == null) person.fatigue = 0;
  if (person.resting == null) person.resting = false;
  return person;
}

function grantXp(state, person, amount) {
  if (!person || person.role === "manager") return;
  ensureWorker(person);
  person.xp += amount;
  while (person.level < 10 && person.xp >= xpToNext(person.level)) {
    person.xp -= xpToNext(person.level);
    person.level += 1;
    if (person.level % 2 === 0) person.skill = Math.min(5, (person.skill || 1) + 1);
    if (person.salary) person.salary = Math.round(person.salary * 1.03);
    log(state, `${person.name}: уровень ${person.level}`);
  }
}

function makeShop(state, cityId, isHome) {
  const city = CITIES[cityId];
  const inv = emptyInventory();
  if (isHome) {
    inv.tires = 8;
  }
  return {
    id: nid(state),
    cityId,
    name: isHome ? "Крысавто" : "Филиал · " + city.name,
    isHome,
    bays: 1,
    equipment: { lift: false, tire: true, diag: false },
    tireKit: true,
    legacyJobs: false,
    freeHelperGranted: false,
    storageLevel: isHome ? 0 : 2,
    upgrades: { ...emptyUpgrades(), storage: isHome ? 0 : 2 },
    builds: [],
    inventory: inv,
    fine: emptyInventory(),
    fineKind: {},
    staff: isHome
      ? [{
          id: "rat",
          name: "Рэджи",
          role: "owner",
          skill: 3,
          salary: 0,
          trainingUntil: 0,
          tierId: "experienced",
          specialties: ["engine", "suspension", "tires", "electrics"],
          speed: 1.05,
          level: 1,
          xp: 0,
          loyalty: 100,
          skinId: "bandana",
        }]
      : [],
    jobs: [],
  };
}

export function newGame(seed = Date.now() % 1e9) {
  const state = {
    v: 1,
    seed,
    rngState: seed,
    money: 0,
    day: 1,
    minute: DAY_START,
    paused: true,
    speed: 1,
    reputation: 36,
    selectedShopId: null,
    shops: [],
    offers: [],
    deliveries: [],
    debts: [],
    gearOrders: [],
    event: null,
    nextEventDay: 9,
    log: [],
    nextId: 10,
    adsDay: 0,
    tutorialDone: false,
    introDone: false,
    guideSeen: [],
    lootCredits: 0,
    referralStarterApplied: false,
    referralClaimed: [],
    comment: COMMENTS.start,
    summary: null,
    dayOpenMoney: 0,
    stats: { jobsDone: 0, jobsLost: 0, earned: 0, spent: 0 },
    blockedSupplierUntil: {},
    candidates: [],
    marketDay: 0,
    reviews: [],
    campaign: null,
    priceLevel: 1,
    rivals: makeRivals(),
    poach: null,
    customerLoss: null,
    repairPace: 4,
    savedAt: Date.now(),
    activePlaySec: 0,
    adRentAt: 0,
    rushCandidates: [],
    catNextDay: 4,
    catNotices: [],
    catLine: -1,
    catDealLine: -1,
    fineOffer: null,
    fineNextAt: 0,
    fineAdDay: 0,
    fineAdCount: 0,
    adsPace: 2,
    adsRemovedForever: false,
    adsFreeUntil: 0,
    ownedSkins: ["bandana"],
    lootOpens: 0,
    lootPity: 0,
    skinOffers: [],
    adShortenAt: 0,
    firstAdSeen: false,
    shopUnlocked: false,
    subscriptionUntil: 0,
    subscriptionSkinUntil: 0,
    subscriptionTest: false,
    learnStep: 0,
    learnDone: false,
    learnOpen: [],
    learnFlags: {},
    learnRev: 2,
    cashDay: emptyCashDay(1),
    cashLog: [],
  };
  state.rng = mulberry32(seed);
  const home = makeShop(state, "zavod", true);
  state.shops.push(home);
  state.selectedShopId = home.id;
  log(state, "Рэджи открыл гараж в Промзоне.");
  spawnOffers(state, true);
  refreshMarket(state, true);
  return state;
}

function makeRivals() {
  const rivals = {};
  for (const cityId of Object.keys(RIVAL_SHOPS)) {
    rivals[cityId] = RIVAL_SHOPS[cityId].map((r) => ({
      ...r,
      basePrice: r.price,
      baseAds: r.ads,
      promoLeft: 0,
      cutLeft: 0,
    }));
  }
  return rivals;
}

export function cityMarket(state, cityId) {
  const rivals = (state.rivals && state.rivals[cityId]) || [];
  const ads = state.campaign ? (AD_CAMPAIGNS.find((c) => c.id === state.campaign.id)?.flow || 1) - 1 : 0;
  const player = {
    name: "Вы",
    price: state.priceLevel || 1,
    rating: averageRating(state.reviews),
    ads,
  };
  return marketShares(player, rivals);
}

export function canShopTake(shop, jobId) {
  if (!shop || !JOBS[jobId]) return false;
  if (!hasEquipment(shop, jobId)) return false;
  return Object.keys(JOBS[jobId].parts).every((id) => canStorePart(shop.storageLevel, id, shop));
}

export function dropUnavailableOffers(state) {
  state.offers = (state.offers || []).filter((offer) => {
    const shop = shopById(state, offer.shopId);
    return canShopTake(shop, offer.jobId);
  });
  for (const shop of state.shops || []) {
    shop.jobs = (shop.jobs || []).filter((job) => job.status === "working" || canShopTake(shop, job.jobId));
  }
}

export function takeEquipNotice(state) {
  const text = state?.equipNotice || "";
  if (state) state.equipNotice = "";
  return text;
}

export function attachRng(state) {
  if (typeof state.rng !== "function") {
    state.rng = mulberry32(state.rngState || state.seed || 1);
  }
  return state;
}

function persistRng(state) {
  state.rngState = (state.rngState + 1) >>> 0;
}

function pickVehicle(state, opening, shop) {
  const rep = state.reputation || 0;
  let maxRank = 0;
  if (!opening && rep >= CAR_UNLOCK_REP.experienced) maxRank = 1;
  if (!opening && rep >= CAR_UNLOCK_REP.epic) maxRank = 2;
  if (!opening && rep >= CAR_UNLOCK_REP.legendary) maxRank = 3;
  if (shop?.cityId === "stolica" && !opening && rep >= CAR_UNLOCK_REP.epic) maxRank = Math.min(3, maxRank + (rep >= CAR_UNLOCK_REP.legendary ? 0 : 1));
  let pool = VEHICLES.filter((v) => tierRank(v.tierId) <= maxRank);
  if (shop?.cityId === "sever") pool = pool.filter((v) => v.kind === "легковая");
  if (shop?.cityId === "zavod" && pool.some((v) => v.kind !== "легковая" || v.tierId === "common")) {
    pool = pool.filter((v) => v.kind !== "эксклюзив");
  }
  if (shop?.cityId === "kurort") pool = pool.filter((v) => v.kind !== "эксклюзив");
  if (!pool.length) pool = VEHICLES.filter((v) => v.tierId === "common");
  const weights = pool.map((v) => {
    let w = 4 - tierRank(v.tierId);
    if (shop?.cityId === "zavod" && v.kind === "грузовик") w += 3;
    if (shop?.cityId === "zavod" && v.tierId === "common") w += 1;
    if (shop?.cityId === "stolica" && tierRank(v.tierId) >= 2) w += 2;
    if (shop?.cityId === "kurort" && (v.name.includes("Универсал") || v.kind === "грузовик")) w += 3;
    if (shop?.cityId === "sever" && (v.name.includes("Хэтч") || v.name.includes("Седан") || v.name.includes("Минивэн"))) w += 2;
    return { id: v.name, w, vehicle: v };
  });
  const name = pickWeighted(weights, state.rng);
  return pool.find((v) => v.name === name) || pool[0];
}

function quoteOfferPay(state, shop, jobId, tierId) {
  const districtPay = shop.cityId === "zavod" && ["service", "suspension", "brakes"].includes(jobId) ? 1.2
    : shop.cityId === "kurort" && jobId === "tires" ? 1.2
    : shop.cityId === "stolica" && tierRank(tierId) >= 2 ? 1.15
    : 1;
  return Math.round(jobPay(jobId, shop.cityId, state.reputation, state.priceLevel || 1) * vehiclePayMul(tierId) * repairPayMul(jobId, tierId) * shopIncomeMul(shop) * districtPay);
}

function refreshOpenOffers(state) {
  for (const offer of state.offers || []) {
    const shop = shopById(state, offer.shopId);
    if (!shop || !offer.jobId) continue;
    offer.pay = quoteOfferPay(state, shop, offer.jobId, offer.tierId || "common");
  }
}

function spawnOffers(state, opening) {
  const season = seasonOf(state.day);
  for (const shop of state.shops) {
    const pending = state.offers.filter((o) => o.shopId === shop.id).length;
    const cap = 4 + shop.bays;
    if (pending >= cap) continue;
    const shares = cityMarket(state, shop.cityId);
    const mine = shares.find((s) => s.id === "player")?.share || 0.33;
    const rivalCount = ((state.rivals && state.rivals[shop.cityId]) || []).length;
    const loss = state.customerLoss ? 1 - state.customerLoss.amount : 1;
    let chance = opening ? 1 : offerChance(shop, state.reputation, state.event, {
      rating: averageRating(state.reviews),
      adFlow: state.campaign ? AD_CAMPAIGNS.find((c) => c.id === state.campaign.id)?.flow || 1 : 1,
    }) * competitionFlowMul(mine, rivalCount) * loss * shopFlowMul(shop);
    if (!opening && shop.isHome && state.day <= 16) chance = Math.min(0.64, chance * 1.75);
    const rolls = opening ? 3 : 1;
    for (let i = 0; i < rolls; i++) {
      if (state.offers.filter((o) => o.shopId === shop.id).length >= cap) break;
      if (!opening && state.rng() > chance) continue;
      const available = jobWeights(shop, season, state.event).filter((item) => canShopTake(shop, item.id));
      if (!available.length) continue;
      let jobId = pickWeighted(available, state.rng);
      if (opening && shop.legacyJobs === false && canShopTake(shop, "tires")) jobId = "tires";
      else if (opening && i < 2) {
        const preferred = i === 0 ? "oil" : "filters";
        if (canShopTake(shop, preferred)) jobId = preferred;
      }
      if (!canShopTake(shop, jobId)) continue;
      const vehicle = pickVehicle(state, opening, shop);
      const car = vehicle.name;
      const clients = CITIES[shop.cityId]?.clients || ["клиент"];
      const client = clients[Math.floor(state.rng() * clients.length)];
      const patience = Math.round((240 + Math.floor(state.rng() * 80)) * (CITIES[shop.cityId]?.patienceMul || 1));
      state.offers.push({
        id: nid(state),
        shopId: shop.id,
        jobId,
        car,
        client,
        tierId: vehicle.tierId,
        kind: vehicle.kind,
        pay: quoteOfferPay(state, shop, jobId, vehicle.tierId),
        patience,
        wait: 0,
      });
    }
  }
}

function mechanicsOf(shop) {
  return shop.staff.filter((s) => (s.role === "owner" || s.role === "mechanic") && s.trainingUntil <= 0);
}

function busyIds(shop) {
  return new Set(shop.jobs.filter((j) => j.status === "working" && j.mechanicId).map((j) => j.mechanicId));
}

function freeMechanic(shop, job) {
  const busy = busyIds(shop);
  const free = mechanicsOf(shop).filter((m) => !busy.has(m.id) && !m.resting);
  if (job?.assignedId) {
    const chosen = free.find((m) => m.id === job.assignedId);
    if (chosen) return chosen;
    if (shop.staff.some((s) => s.id === job.assignedId)) return null;
  }
  const able = free.filter((m) => canRepairVehicle(m, job?.tierId));
  able.sort((a, b) => workSeconds(job?.jobId, a, job?.tierId, shop) - workSeconds(job?.jobId, b, job?.tierId, shop));
  return able[0] || null;
}

function jobNeed(state, job, mech, shop) {
  let need = workSeconds(job.jobId, mech, job.tierId, shop);
  if ((mech.loyalty || 60) < 40) need = Math.round(need * 1.14);
  if ((mech.boostDay || 0) >= state.day) need = Math.max(1, Math.round(need * 0.9));
  return Math.max(1, need);
}

function retargetJob(state, job, mech, shop) {
  const frac = job.need > 0 ? Math.min(1, (job.progress || 0) / job.need) : 0;
  const need = jobNeed(state, job, mech, shop);
  job.mechanicId = mech.id;
  job.need = need;
  job.progress = Math.min(need, frac * need);
}

function workingCount(shop) {
  return shop.jobs.filter((j) => j.status === "working").length;
}

function tryStartJobs(state, shop) {
  for (const job of shop.jobs) {
    if (job.status !== "queued" && job.status !== "waiting_parts") continue;
    if (!hasEquipment(shop, job.jobId)) {
      job.status = "queued";
      job.block = "equip";
      continue;
    }
    if (!hasParts(shop, job.jobId, job.tierId)) {
      job.status = "waiting_parts";
      job.block = "parts";
      continue;
    }
    if (!shop.staff.some((s) => (s.role === "owner" || s.role === "mechanic") && canRepairVehicle(s, job.tierId))) {
      job.status = "queued";
      job.block = "tier";
      continue;
    }
    if (workingCount(shop) >= shop.bays) {
      job.status = "queued";
      job.block = "bay";
      continue;
    }
    const mech = freeMechanic(shop, job);
    if (!mech) {
      job.status = "queued";
      job.block = "hands";
      continue;
    }
    const fineKinds = consumeParts(shop, job.jobId, job.tierId);
    job.fineKinds = fineKinds;
    job.status = "working";
    job.block = null;
    job.mechanicId = mech.id;
    const usedBays = new Set(shop.jobs.filter((j) => j.status === "working" && j.id !== job.id).map((j) => j.bayIndex));
    let bay = 0;
    while (usedBays.has(bay)) bay += 1;
    job.bayIndex = bay;
    job.need = jobNeed(state, job, mech, shop);
    if (fineKinds.includes("speed")) job.need = Math.max(1, Math.round(job.need * 0.85));
    if (!job.payScaled) {
      job.pay = Math.round(job.pay * jobQualityMul(mech));
      if (fineKinds.includes("pay")) job.pay = Math.round(job.pay * 1.12);
      job.payScaled = true;
    }
    job.progress = job.progress || 0;
    job.repairElapsed = job.repairElapsed || 0;
    if (!job.startedAt) job.startedAt = Date.now();
    job.onBay = true;
  }
}

function tickFatigue(shop, seconds) {
  const slots = restSlots(shop);
  let resting = 0;
  for (const person of shop.staff || []) {
    if (person.role !== "owner" && person.role !== "mechanic") continue;
    ensureWorker(person);
    if (person.resting) resting += 1;
  }
  for (const person of shop.staff || []) {
    if (person.role !== "owner" && person.role !== "mechanic") continue;
    ensureWorker(person);
    const working = (shop.jobs || []).some((j) => j.status === "working" && j.mechanicId === person.id);
    if (person.resting) {
      person.fatigue = Math.max(0, (person.fatigue || 0) - restRate(shop) * seconds);
      if (person.fatigue <= 24) person.resting = false;
      continue;
    }
    if (working) {
      person.fatigue = Math.min(100, (person.fatigue || 0) + (100 / (20 * 60)) * seconds);
      if (person.fatigue >= 92 && resting < slots) {
        person.resting = true;
        resting += 1;
      }
      continue;
    }
    if ((person.fatigue || 0) >= 76 && resting < slots) {
      person.resting = true;
      resting += 1;
      continue;
    }
    const idleRate = slots > 0 ? restRate(shop) * 0.3 : 0.4;
    person.fatigue = Math.max(0, (person.fatigue || 0) - idleRate * seconds);
  }
}

function tickJobs(state, shop, seconds) {
  tickFatigue(shop, seconds);
  tryStartJobs(state, shop);
  for (const job of [...shop.jobs]) {
    if (job.status === "working") {
      if (job.onBay === false) continue;
      const worker = shop.staff.find((s) => s.id === job.mechanicId);
      job.repairElapsed = (job.repairElapsed || 0) + seconds;
      if (!worker?.resting) job.progress += seconds * fatigueSpeed(worker?.fatigue);
      if (job.progress >= job.need) finishJob(state, shop, job);
    } else if (job.status === "queued" || job.status === "waiting_parts") {
      job.wait = (job.wait || 0) + seconds;
      if (job.wait >= job.patience) loseJob(state, shop, job);
    }
  }
  tryStartJobs(state, shop);
}

function finishJob(state, shop, job) {
  shop.jobs = shop.jobs.filter((j) => j.id !== job.id);
  state.money += job.pay;
  state.stats.earned += job.pay;
  state.stats.jobsDone += 1;
  noteCash(state, "orders", job.pay, `${JOBS[job.jobId].name}: +${job.pay} ₽`);
  const worker = shop.staff.find((s) => s.id === job.mechanicId);
  grantXp(state, worker, jobXp(job.jobId));
  const late = (job.repairElapsed || 0) > LATE_REPAIR_SEC;
  const stars = late ? 1 : rollReviewStars(worker, state.rng);
  const lines = REVIEW_LINES[stars];
  const text = late ? "Ремонт занял больше четырёх часов. Больше так не приеду." : lines[Math.floor(state.rng() * lines.length)];
  if (!state.reviews) state.reviews = [];
  state.reviews.unshift({
    day: state.day,
    shop: shop.name,
    car: job.car,
    job: JOBS[job.jobId].name,
    worker: worker?.name || "мастер",
    stars,
    text,
  });
  if (state.reviews.length > 30) state.reviews.length = 30;
  const repBonus = late ? 0 : shopSkinBonus(shop, "rep");
  const repMul = late ? 1 : (CITIES[shop.cityId]?.repMul || 1);
  state.reputation = clamp(state.reputation + reviewReputationDelta(stars) * repMul + repBonus, 0, 100);
  if (late) log(state, `${shop.name}: клиент оставил негативный отзыв за долгий ремонт`);
  if (worker && worker.role !== "owner") {
    ensureWorker(worker);
    worker.loyalty = clamp(worker.loyalty + (stars >= 4 ? 2 : stars <= 2 ? -4 : 0), 5, 100);
  }
  log(state, `${shop.name}: ${JOBS[job.jobId].name} · ${job.car} · +${job.pay} ₽ · отзыв ${stars}/5`);
  if (shop.isHome) say(state, stars <= 2 ? "leave" : "done");
}

function loseJob(state, shop, job) {
  shop.jobs = shop.jobs.filter((j) => j.id !== job.id);
  state.stats.jobsLost += 1;
  state.reputation = clamp(state.reputation - 2.2, 0, 100);
  log(state, `${shop.name}: клиент уехал — ${JOBS[job.jobId].name}, ${job.car}`);
  say(state, "leave");
}

function managerAct(state, shop) {
  const manager = shop.staff.find((s) => s.role === "manager" && s.trainingUntil <= 0);
  if (!manager) return;
  if (!mechanicsOf(shop).length) return;
  const offers = state.offers.filter((o) => o.shopId === shop.id);
  for (const offer of offers) {
    if (shop.jobs.length >= shop.bays + 1) break;
    if (!hasEquipment(shop, offer.jobId)) continue;
    if (Object.keys(missingOfferParts(shop, offer.jobId, offer.tierId)).length) continue;
    if (!mechanicsOf(shop).some((m) => canRepairVehicle(m, offer.tierId))) continue;
    acceptOffer(state, offer.id, true);
  }
}

export function acceptOffer(state, offerId, silent) {
  attachRng(state);
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) return { ok: false, gone: true };
  const shop = shopById(state, offer.shopId);
  if (!hasEquipment(shop, offer.jobId)) {
    return { ok: false, reason: "Нет нужного оборудования" };
  }
  if (hasParts(shop, offer.jobId, offer.tierId) && Object.keys(missingOfferParts(shop, offer.jobId, offer.tierId)).length) {
    return { ok: false, reason: "Эти детали уже заняты принятым заказом" };
  }
  state.offers = state.offers.filter((o) => o.id !== offerId);
  shop.jobs.push({
    id: offer.id,
    shopId: shop.id,
    jobId: offer.jobId,
    car: offer.car,
    tierId: offer.tierId || "common",
    kind: offer.kind || "легковая",
    pay: offer.pay,
    patience: QUEUED_PATIENCE_SEC,
    wait: 0,
    status: "queued",
    progress: 0,
    need: 0,
    mechanicId: null,
    block: null,
    repairElapsed: 0,
  });
  tryStartJobs(state, shop);
  if (!silent) {
    log(state, `Принят заказ: ${JOBS[offer.jobId].name}, ${offer.car}`);
    say(state, hasParts(shop, offer.jobId) || shop.jobs.find((j) => j.id === offer.id)?.status === "working" ? "accept" : "stall");
  }
  return { ok: true };
}

export function rejectOffer(state, offerId) {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) return { ok: false, gone: true };
  state.offers = state.offers.filter((o) => o.id !== offerId);
  state.reputation = clamp(state.reputation - 0.15, 0, 100);
  say(state, "reject");
  return { ok: true };
}

const FINE_TIMER_MS = 10 * 60 * 1000;
const FINE_COOLDOWN_MS = 15 * 60 * 1000;
export const FINE_AD_LIMIT = 2;
export const FINE_DONATE_RUB = 149;

export function fineOfferPrice(state, partId, qty) {
  const regular = partPrice(partId, "vint", state.shops.length, state.event);
  const progress = 1
    + Math.max(0, (state.day || 1) - 1) * 0.08
    + Math.max(0, (state.reputation || 36) - 36) * 0.02
    + Math.max(0, (state.shops?.length || 1) - 1) * 0.75;
  const batch = Math.max(regular * qty * 10, Math.round(regular * qty * 7 * progress));
  return Math.max(batch, Math.round(1200 * progress));
}

function openFineParts(state) {
  const ids = [];
  for (const shop of state.shops || []) {
    const jobs = [
      ...(state.offers || []).filter((offer) => offer.shopId === shop.id),
      ...(shop.jobs || []).filter((job) => job.status !== "working"),
    ];
    for (const job of jobs) {
      for (const partId of Object.keys(partsNeed(job.jobId, job.tierId))) {
        if (canStorePart(shop.storageLevel, partId, shop) && !ids.includes(partId)) ids.push(partId);
      }
    }
  }
  return ids;
}

function noteDealLeave(state, partName) {
  const lines = CAT_RIVAL.dealLines || [];
  if (!lines.length) return;
  let index = Math.floor(state.rng() * lines.length);
  if (lines.length > 1 && index === state.catDealLine) index = (index + 1) % lines.length;
  state.catDealLine = index;
  if (!state.catNotices) state.catNotices = [];
  state.catNotices.push({ kind: "deal", name: partName, line: lines[index] });
}

function expireFineOffer(state, now = Date.now()) {
  const offer = state.fineOffer;
  if (!offer) return;
  state.fineOffer = null;
  state.fineNextAt = now + FINE_COOLDOWN_MS;
  noteDealLeave(state, PARTS[offer.partId]?.name || "детали");
}

export function pauseFineOffer(state, now = Date.now()) {
  const offer = state.fineOffer;
  if (!offer || offer.pausedLeft != null) return;
  offer.pausedLeft = Math.max(0, offer.until - now);
}

export function resumeFineOffer(state, now = Date.now()) {
  const offer = state.fineOffer;
  if (!offer || offer.pausedLeft == null) return;
  offer.until = now + offer.pausedLeft;
  offer.pausedLeft = null;
}

export function fineOfferLeftMs(state, now = Date.now()) {
  const offer = state.fineOffer;
  if (!offer) return 0;
  if (offer.pausedLeft != null) return offer.pausedLeft;
  return Math.max(0, offer.until - now);
}

export function tickFineOffer(state, now = Date.now(), spawn = true) {
  if (!state) return;
  if (state.fineOffer && state.fineOffer.pausedLeft == null && now >= state.fineOffer.until) expireFineOffer(state, now);
  if (!spawn || state.fineOffer) return;
  if (!state.firstAdSeen || !state.shopUnlocked || !state.learnDone || !state.tutorialDone || !state.introDone) return;
  if (now < (state.fineNextAt || 0)) return;
  const parts = openFineParts(state);
  if (!parts.length) {
    state.fineNextAt = now + 60 * 1000;
    return;
  }
  if (state.rng() > 0.28) {
    state.fineNextAt = now + 90 * 1000;
    return;
  }
  const partId = parts[Math.floor(state.rng() * parts.length)];
  const shop = currentShop(state);
  const qty = Math.max(1, partsNeed(
    (shop.jobs.find((job) => partsNeed(job.jobId, job.tierId)[partId]) || state.offers.find((offer) => partsNeed(offer.jobId, offer.tierId)[partId]) || { jobId: "tires", tierId: "common" }).jobId,
    "common",
  )[partId] || 1);
  const bonus = state.rng() < 0.5 ? "speed" : "pay";
  state.fineOffer = {
    shopId: shop.id,
    partId,
    qty,
    bonus,
    price: fineOfferPrice(state, partId, qty),
    until: now + FINE_TIMER_MS,
    pausedLeft: null,
  };
}

function grantFineParts(state) {
  const offer = state.fineOffer;
  if (!offer) return { ok: false, reason: "Предложения уже нет" };
  const shop = shopById(state, offer.shopId) || currentShop(state);
  if (!shop.fine) shop.fine = emptyInventory();
  if (!shop.fineKind) shop.fineKind = {};
  const room = freeSlots(shop, state.deliveries);
  const need = (PARTS[offer.partId]?.size || 1) * offer.qty;
  if (room < need) return { ok: false, reason: "На складе нет места" };
  shop.fine[offer.partId] = (shop.fine[offer.partId] || 0) + offer.qty;
  shop.fineKind[offer.partId] = offer.bonus;
  state.fineOffer = null;
  state.fineNextAt = Date.now() + FINE_COOLDOWN_MS;
  return { ok: true };
}

export function buyFineOffer(state) {
  const offer = state.fineOffer;
  if (!offer) return { ok: false, reason: "Предложения уже нет" };
  if (state.money < offer.price) return { ok: false, reason: "Не хватает денег" };
  const granted = grantFineParts(state);
  if (!granted.ok) return granted;
  state.money -= offer.price;
  state.stats.spent += offer.price;
  noteCash(state, "parts", offer.price, `Хорошие детали: −${offer.price} ₽`);
  return { ok: true };
}

export function refuseFineOffer(state, now = Date.now()) {
  if (!state.fineOffer) return { ok: false, reason: "Предложения уже нет" };
  state.fineOffer = null;
  state.fineNextAt = now + FINE_COOLDOWN_MS;
  return { ok: true };
}

function fineAdDayKey(now = Date.now()) {
  const date = new Date(now);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function fineAdLeft(state, now = Date.now()) {
  if (state.fineAdDay !== fineAdDayKey(now)) return FINE_AD_LIMIT;
  return Math.max(0, FINE_AD_LIMIT - (state.fineAdCount || 0));
}

export function takeFineByAd(state, now = Date.now()) {
  if (!adsUnlocked(state, now)) return { ok: false, reason: "Реклама откроется после 40 минут игры" };
  if (!state.fineOffer) return { ok: false, reason: "Предложения уже нет" };
  if (fineAdLeft(state, now) <= 0) return { ok: false, reason: "На сегодня реклама за детали уже использована" };
  const granted = grantFineParts(state);
  if (!granted.ok) return granted;
  const key = fineAdDayKey(now);
  if (state.fineAdDay !== key) {
    state.fineAdDay = key;
    state.fineAdCount = 0;
  }
  state.fineAdCount += 1;
  return { ok: true };
}

export function takeFineByDonate(state, options = {}) {
  if (!shopAvailable(state)) return { ok: false, reason: "Магазин ещё закрыт" };
  const offer = state.fineOffer;
  if (!offer) return { ok: false, reason: "Предложения уже нет" };
  const shop = shopById(state, offer.shopId) || currentShop(state);
  const room = freeSlots(shop, state.deliveries);
  if (room < (PARTS[offer.partId]?.size || 1) * offer.qty) return { ok: false, reason: "На складе нет места" };
  const paid = options.paid
    ? { ok: true, test: Boolean(options.test) }
    : checkout("fine-parts", null, { testMode: options.testMode });
  if (!paid.ok) return paid;
  const granted = grantFineParts(state);
  if (!granted.ok) return granted;
  return { ok: true, test: Boolean(paid.test) };
}

export function placeOrder(state, shopId, supplierId, items, useDefer) {
  attachRng(state);
  const shop = shopById(state, shopId);
  const supplier = SUPPLIERS[supplierId];
  if (!supplierUnlocked(state.reputation, supplierId)) return { ok: false, reason: "Поставщик пока не работает с таким сервисом" };
  if ((state.blockedSupplierUntil[supplierId] || 0) >= state.day) {
    return { ok: false, reason: "Поставщик не отгружает, пока не закрыт долг" };
  }
  const check = validateOrder(shop, state.deliveries, supplierId, items, state.money, state.shops.length, state.event);
  if (!check.ok) return check;
  if (shop.cityId === "zavod") {
    let cut = 0;
    for (const id of ["oil", "filter"]) {
      const qty = items[id] || 0;
      if (qty > 0) cut += Math.round(qty * partPrice(id, supplierId, state.shops.length, state.event) * 0.15);
    }
    check.cost = Math.max(0, check.cost - cut);
  }
  const defer = Boolean(useDefer && supplier.deferDays > 0);
  if (!defer && state.money < check.cost) return { ok: false, reason: "Не хватает денег" };
  if (!defer) {
    state.money -= check.cost;
    state.stats.spent += check.cost;
    noteCash(state, "parts", check.cost, `Детали: −${check.cost} ₽`);
  } else {
    state.debts.push({
      id: nid(state),
      supplierId,
      amount: check.cost,
      dueDay: state.day + supplier.deferDays,
    });
  }
  const clean = emptyInventory();
  for (const id of PART_IDS) clean[id] = items[id] || 0;
  const delivery = {
    id: nid(state),
    shopId,
    supplierId,
    items: clean,
    arriveDay: state.day + supplier.days,
    cost: check.cost,
  };
  delivery.startLeftSec = deliveryLeftSec(state, delivery);
  state.deliveries.push(delivery);
  log(state, `${supplier.name}: заказ на ${check.cost} ₽, срок ${supplier.days} дн.`);
  say(state, "order");
  return { ok: true, cost: check.cost };
}

function syncShopUpgrades(shop) {
  if (!shop.upgrades) shop.upgrades = emptyUpgrades();
  if (!shop.builds) shop.builds = [];
  shop.storageLevel = upgradeLevel(shop, "storage");
  shop.bays = baysFromLevel(upgradeLevel(shop, "bay"));
  shop.equipment.lift = upgradeLevel(shop, "lift") >= 1;
  shop.equipment.tire = Boolean(shop.tireKit) || upgradeLevel(shop, "tire") >= 1;
  shop.equipment.diag = upgradeLevel(shop, "diag") >= 1;
}

function buildOf(shop, track) {
  return (shop.builds || []).find((b) => b.track === track) || null;
}

export function upgradeQuote(shop, track, count = 1, timeMul = 1) {
  const level = upgradeLevel(shop, track);
  const room = UPGRADE_MAX - level - (buildOf(shop, track)?.queued || 0) - (buildOf(shop, track) ? 1 : 0);
  const n = Math.max(0, Math.min(count, room));
  let cost = 0;
  let seconds = 0;
  for (let i = 0; i < n; i++) {
    cost += upgradeCost(track, level + i) || 0;
    seconds += scaledBuildSeconds(level + i, timeMul);
  }
  return { count: n, cost, seconds, level };
}

export function maxAffordable(state, shop, track) {
  const level = upgradeLevel(shop, track);
  const busy = buildOf(shop, track);
  const start = level + (busy ? 1 + (busy.queued || 0) : 0);
  let money = state.money;
  let count = 0;
  while (count < 10 && start + count < UPGRADE_MAX) {
    const cost = upgradeCost(track, start + count);
    if (cost == null || cost > money) break;
    money -= cost;
    count += 1;
  }
  return count;
}

function scaledBuildSeconds(level, timeMul = 1) {
  return Math.max(1, Math.round(upgradeSeconds(level) * timeMul));
}

export function subscriptionActive(state, now = Date.now()) {
  return (state?.subscriptionUntil || 0) > now;
}

export function buildTimeMul(state, now = Date.now()) {
  return subscriptionActive(state, now) ? 1 - SUBSCRIPTION.buildSpeed : 1;
}

export function buildSeconds(state, level, now = Date.now()) {
  return scaledBuildSeconds(level, buildTimeMul(state, now));
}

function startBuild(state, shop, track, now) {
  const level = upgradeLevel(shop, track);
  const seconds = buildSeconds(state, level, now);
  const build = {
    track,
    queued: 0,
    startedAt: now,
    readyAt: now + seconds * 1000,
    durationSec: seconds,
    subBoost: subscriptionActive(state, now),
  };
  shop.builds.push(build);
  return build;
}

function syncSubscriptionBuilds(state, now) {
  const active = subscriptionActive(state, now);
  const speed = SUBSCRIPTION.buildSpeed;
  for (const shop of state.shops || []) {
    for (const build of shop.builds || []) {
      if (active && !build.subBoost) {
        const left = Math.max(0, build.readyAt - now);
        build.readyAt = now + Math.round(left * (1 - speed));
        build.durationSec = Math.max(1, Math.round((build.durationSec || 1) * (1 - speed)));
        build.subBoost = true;
      } else if (!active && build.subBoost) {
        const left = Math.max(0, build.readyAt - now);
        build.readyAt = now + Math.round(left / (1 - speed));
        build.durationSec = Math.max(1, Math.round((build.durationSec || 1) / (1 - speed)));
        build.subBoost = false;
      }
    }
  }
}

function makeFreeHelper(state) {
  return {
    id: nid(state),
    name: "Тихон Колесо",
    age: 24,
    years: 2,
    role: "mechanic",
    tierId: "common",
    specialties: ["tires"],
    skill: 1,
    speed: 1,
    salary: 1500,
    hireCost: 0,
    pastJobs: ["Шиномонтаж во дворе"],
    note: "Пришёл сам, когда гараж перестал быть сараем.",
    level: 1,
    xp: 0,
    loyalty: 64,
    hiredDay: state.day,
    trainingUntil: 0,
    fatigue: 0,
    resting: false,
    freeHelper: true,
  };
}

export function maybeGrantFreeHelper(state, shop) {
  if (!shop || garageStage(shop) < 1) return false;
  if (!shop.upgrades) shop.upgrades = emptyUpgrades();
  if (upgradeLevel(shop, "rest") < 1) {
    shop.upgrades.rest = 1;
    syncShopUpgrades(shop);
  }
  if (shop.freeHelperGranted) return false;
  const masters = (shop.staff || []).filter((person) => person.role === "mechanic");
  shop.freeHelperGranted = true;
  if (masters.length > 0) return false;
  const helper = makeFreeHelper(state);
  shop.staff.push(helper);
  log(state, `${shop.name}: пришёл первый помощник, ${helper.name}, обычный мастер`);
  if (shop.isHome) say(state, "hire");
  return true;
}

function applyUpgradeLevel(state, shop, track) {
  shop.upgrades[track] = upgradeLevel(shop, track) + 1;
  syncShopUpgrades(shop);
  maybeGrantFreeHelper(state, shop);
  const level = shop.upgrades[track];
  const cash = milestoneCash(level);
  if (cash) {
    state.money += cash;
    noteCash(state, "other", cash, `Веха: +${cash} ₽`);
    log(state, `${shop.name}: веха ${level} ур. «${track}», премия ${cash} ₽`);
  } else {
    log(state, `${shop.name}: ${track} улучшен до ${level} ур.`);
  }
  if (level === 1 && (track === "lift" || track === "tire" || track === "diag")) {
    state.equipNotice = equipmentNotice(shop, track);
  }
}

function equipmentNotice(shop, track) {
  if (track === "tire") return "Шиномонтаж стоит. Открыт шиномонтаж.";
  if (track === "diag") return "Сканер стоит. Открыты свечи, аккумулятор и диагностика.";
  const ready = canStorePart(shop.storageLevel, "oil", shop) && canStorePart(shop.storageLevel, "filter", shop);
  return ready
    ? "Подъёмник стоит. Открыты масло, фильтры, ТО, свечи, колодки и подвеска."
    : "Подъёмник стоит. Масло, фильтры и ТО откроются, когда стеллаж сможет их хранить.";
}

export function buyUpgrade(state, shopId, track, count = 1, now = Date.now()) {
  const shop = shopById(state, shopId);
  if (!shop || !UPGRADE_IDS.includes(track)) return { ok: false, reason: "Нет такого улучшения" };
  syncShopUpgrades(shop);
  advanceRealtime(state, now);
  const want = Math.max(1, Math.min(10, Math.floor(count) || 1));
  const quote = upgradeQuote(shop, track, want, buildTimeMul(state, now));
  if (quote.count <= 0) return { ok: false, reason: "Дальше улучшать некуда" };
  if (state.money < quote.cost) return { ok: false, reason: "Не хватает денег" };
  state.money -= quote.cost;
  state.stats.spent += quote.cost;
  noteCash(state, "upgrades", quote.cost, `Улучшение: −${quote.cost} ₽`);
  const existing = buildOf(shop, track);
  if (existing) existing.queued = (existing.queued || 0) + quote.count;
  else {
    const build = startBuild(state, shop, track, now);
    build.queued = quote.count - 1;
  }
  log(state, `${shop.name}: начато улучшение, в очереди ${quote.count}`);
  return { ok: true, ...quote };
}

export function upgradeStorage(state, shopId) {
  return buyUpgrade(state, shopId, "storage", 1);
}

export function buyEquipment(state, shopId, eqId) {
  if (!EQUIPMENT[eqId]) return { ok: false, reason: "Нет такого оборудования" };
  return buyUpgrade(state, shopId, eqId, 1);
}

export function bayPrice(shop) {
  if (!shop) return null;
  syncShopUpgrades(shop);
  if (upgradeLevel(shop, "bay") >= UPGRADE_MAX) return null;
  return upgradeCost("bay", upgradeLevel(shop, "bay"));
}

export function freeBayCount(shop) {
  return Math.max(0, (shop?.bays || 0) - (shop?.jobs || []).filter((j) => j.status === "working").length);
}

function staffFemale(person) {
  const first = String(person?.name || "").trim().split(/\s+/)[0];
  return staffNameIsFemale(first);
}

function staffWord(person, male, female) {
  return staffFemale(person) ? female : male;
}

export function staffStatus(shop, person, day) {
  if (!person) return "свободен";
  if ((person.trainingUntil || 0) >= day) return "на курсе";
  if (person.role === "manager") return "принимает заказы";
  if (person.resting) return "отдыхает";
  if ((shop?.jobs || []).some((j) => j.status === "working" && j.mechanicId === person.id)) return "работает";
  return staffWord(person, "свободен", "свободна");
}

export function hireBlockReason(shop, role = "mechanic") {
  if (!shop) return "Нет такого сервиса";
  if (role === "manager") {
    if (garageStage(shop) < 1) return "Сначала улучшите гараж: нужно хотя бы 3 уровня любых улучшений.";
    if (upgradeLevel(shop, "rest") < 1) return "Сначала постройте комнату отдыха.";
    if (shop.staff.some((s) => s.role === "manager")) return "Управляющий уже есть";
    return "";
  }
  return hireGate(shop);
}

export function buyBay(state, shopId) {
  return buyUpgrade(state, shopId, "bay", 1);
}

export function hireCandidate(state, candidateId, shopId) {
  attachRng(state);
  refreshMarket(state, false);
  const shop = shopById(state, shopId);
  const candidate = (state.candidates || []).find((c) => c.id === candidateId);
  if (!shop || !candidate) return { ok: false, reason: "Кандидат уже ушёл" };
  const blocked = hireBlockReason(shop, candidate.role);
  if (blocked) return { ok: false, reason: blocked, needUpgrade: true };
  if (state.money < candidate.hireCost) return { ok: false, reason: "Не хватает денег на найм" };
  state.money -= candidate.hireCost;
  state.stats.spent += candidate.hireCost;
  noteCash(state, "other", -candidate.hireCost, `Найм: −${candidate.hireCost} ₽`);
  state.candidates = state.candidates.filter((c) => c.id !== candidateId);
  shop.staff.push({
    ...candidate,
    trainingUntil: 0,
    loyalty: 56 + tierOf(candidate.tierId).skill * 2,
    hiredDay: state.day,
  });
  fillMarket(state);
  const hired = shop.staff[shop.staff.length - 1];
  log(state, `${shop.name}: ${staffWord(candidate, "нанят", "нанята")} ${candidate.name}, ${tierOf(candidate.tierId).name}`);
  say(state, "hire");
  return { ok: true, staffId: hired.id, role: hired.role, shopId: shop.id };
}

export function hire(state, shopId, role) {
  attachRng(state);
  refreshMarket(state, false);
  const pool = (state.candidates || [])
    .filter((c) => c.role === role)
    .sort((a, b) => a.hireCost - b.hireCost);
  if (!pool.length) {
    state.candidates.push(makeCandidate(state, role));
    return hire(state, shopId, role);
  }
  return hireCandidate(state, pool[0].id, shopId);
}

export function trainStaff(state, shopId, staffId) {
  const shop = shopById(state, shopId);
  const person = shop.staff.find((s) => s.id === staffId);
  if (!person) return { ok: false, reason: "Сотрудник не найден" };
  if (person.role === "owner") return { ok: false, reason: "Рэджи учится на своих машинах" };
  ensureWorker(person);
  if (person.level >= 10) return { ok: false, reason: "Выше курс уже не нужен" };
  if (person.trainingUntil >= state.day) return { ok: false, reason: "Уже на курсе" };
  if (shop.jobs.some((j) => j.mechanicId === staffId && j.status === "working")) {
    return { ok: false, reason: "Сначала закончите текущую работу" };
  }
  const cost = 3800 + person.level * 700 + tierOf(person.tierId).skill * 400;
  if (state.money < cost) return { ok: false, reason: "Не хватает денег" };
  state.money -= cost;
  state.stats.spent += cost;
  noteCash(state, "other", -cost, `Курс: −${cost} ₽`);
  person.trainingUntil = state.day + 1;
  person.courseXp = 26 + person.level * 4;
  log(state, `${person.name} ${staffWord(person, "записан", "записана")} на курс до завтра`);
  return { ok: true };
}

export function fireStaff(state, shopId, staffId) {
  const shop = shopById(state, shopId);
  const person = shop?.staff.find((s) => s.id === staffId);
  if (!person) return { ok: false, reason: "Сотрудник не найден" };
  if (person.role === "owner") return { ok: false, reason: "Рэджи не уволить" };
  if (person.rented) return { ok: false, reason: "Арендованный мастер уйдёт сам по окончании срока" };
  if (shop.jobs.some((j) => j.mechanicId === staffId && j.status === "working")) {
    return { ok: false, reason: "Сотрудник сейчас на работе" };
  }
  shop.staff = shop.staff.filter((s) => s.id !== staffId);
  for (const job of shop.jobs) if (job.assignedId === staffId) job.assignedId = null;
  log(state, `${person.name} больше не работает в ${shop.name}`);
  return { ok: true };
}

export function transferStaff(state, staffId, toShopId) {
  void state;
  void staffId;
  void toShopId;
  return { ok: false, reason: "Мастеров между районами не переводят. В новом районе нанимают своих." };
}

export function assignJob(state, shopId, jobId, staffId) {
  const shop = shopById(state, shopId);
  const job = shop?.jobs.find((j) => j.id === jobId);
  const person = shop?.staff.find((s) => s.id === staffId);
  if (!job || !person) return { ok: false, reason: "Некого назначить" };
  if (job.status === "working") return { ok: false, reason: "Работа уже идёт" };
  if (person.role === "manager") return { ok: false, reason: "Управляющий не крутит гайки" };
  if (!canRepairVehicle(person, job.tierId)) return { ok: false, reason: "Этот сотрудник не встаёт на пост" };
  if (person.trainingUntil >= state.day) return { ok: false, reason: "Сотрудник на курсе" };
  if (freeBayCount(shop) <= 0) {
    const price = bayPrice(shop);
    return {
      ok: false,
      needBay: Boolean(price),
      bayCost: price,
      reason: price
        ? `Все посты заняты. Ещё один пост стоит ${price} ₽.`
        : "Все посты заняты.",
    };
  }
  if (shop.jobs.some((j) => j.status === "working" && j.mechanicId === staffId)) {
    return { ok: false, reason: "Этот мастер уже на посту" };
  }
  job.assignedId = staffId;
  tryStartJobs(state, shop);
  log(state, `${person.name} ${staffWord(person, "назначен", "назначена")} на ${JOBS[job.jobId].name}`);
  return { ok: true };
}

export function openBranch(state, cityId) {
  attachRng(state);
  if (!CITIES[cityId]) return { ok: false, reason: "Нет такого города" };
  if (!cityUnlocked(state.reputation, cityId)) return { ok: false, reason: "Город откроется при более высокой репутации" };
  if (state.shops.some((s) => s.cityId === cityId)) return { ok: false, reason: "Там уже есть сервис" };
  const city = CITIES[cityId];
  if (state.money < city.branchCost + 1200) {
    return { ok: false, reason: "Нужен запас на открытие и первую неделю" };
  }
  state.money -= city.branchCost;
  state.stats.spent += city.branchCost;
  noteCash(state, "other", -city.branchCost, `Филиал: −${city.branchCost} ₽`);
  const shop = makeShop(state, cityId, false);
  shop.inventory.oil = 8;
  shop.inventory.filter = 6;
  shop.inventory.pads = 2;
  shop.inventory.plugs = 2;
  state.shops.push(shop);
  settleDistrictTutorial(state);
  log(state, `Открыт филиал в городе ${city.name}`);
  say(state, "branch");
  return { ok: true, shopId: shop.id };
}

export function selectShop(state, shopId) {
  if (shopById(state, shopId)) state.selectedShopId = shopId;
}

function cheapestPartPrice(state, partId) {
  const ids = Object.keys(SUPPLIERS).filter((id) => SUPPLIERS[id].parts.includes(partId));
  return Math.min(...ids.map((id) => partPrice(partId, id, state.shops.length, state.event)));
}

function rescueStuckGarage(state) {
  if (!state || state.rescueDay === state.day) return false;
  let rescued = false;
  for (const shop of state.shops || []) {
    if ((shop.jobs || []).length) continue;
    const needed = new Map();
    for (const offer of state.offers || []) {
      if (offer.shopId !== shop.id) continue;
      for (const [id, qty] of Object.entries(partsNeed(offer.jobId, offer.tierId))) {
        needed.set(id, Math.max(needed.get(id) || 0, qty));
      }
    }
    if (!needed.size) needed.set("tires", 1);
    for (const [id, qty] of needed) {
      if ((shop.inventory[id] || 0) > 0) continue;
      if ((state.deliveries || []).some((d) => d.shopId === shop.id && (d.items?.[id] || 0) > 0)) continue;
      if (state.money >= cheapestPartPrice(state, id)) continue;
      shop.inventory[id] = (shop.inventory[id] || 0) + Math.max(1, qty);
      rescued = true;
      log(state, `Рэджи выпросил ${PARTS[id].name.toLowerCase()} ×${Math.max(1, qty)}: в кассе не хватило на заказ`);
    }
  }
  if (rescued) state.rescueDay = state.day;
  return rescued;
}

function protectDeliveryDeadlock(state, shop, result) {
  const needed = new Set();
  for (const job of shop.jobs || []) {
    if (job.status === "working") continue;
    for (const id of Object.keys(partsNeed(job.jobId, job.tierId))) needed.add(id);
  }
  for (const offer of state.offers || []) {
    if (offer.shopId !== shop.id) continue;
    for (const id of Object.keys(partsNeed(offer.jobId, offer.tierId))) needed.add(id);
  }
  if (!needed.size) needed.add("tires");
  for (const id of needed) {
    if ((shop.inventory[id] || 0) > 0) continue;
    if ((state.deliveries || []).some((d) => d.shopId === shop.id && (d.items?.[id] || 0) > 0)) continue;
    if (state.money >= cheapestPartPrice(state, id)) continue;
    const back = result.defect?.[id] || 0;
    if (back <= 0) continue;
    shop.inventory[id] = (shop.inventory[id] || 0) + back;
    result.received[id] = (result.received[id] || 0) + back;
    delete result.defect[id];
    if (result.lost[id]) {
      result.lost[id] -= back;
      if (result.lost[id] <= 0) delete result.lost[id];
    }
  }
}

function defectText(defect) {
  return Object.keys(defect || {}).map((id) => `${PARTS[id].name} ×${defect[id]}`).join(", ");
}

function arriveGoods(state) {
  attachRng(state);
  const today = state.deliveries.filter((d) => d.arriveDay <= state.day);
  state.deliveries = state.deliveries.filter((d) => d.arriveDay > state.day);
  const notes = [];
  for (const d of today) {
    const shop = shopById(state, d.shopId);
    const supplier = SUPPLIERS[d.supplierId];
    if (!shop || !supplier) continue;
    const result = applyDelivery(shop, d.items, supplier.reliability, state.rng, {
      supplier,
      skipDefect: !state.learnDone,
    });
    protectDeliveryDeadlock(state, shop, result);
    const spoiled = defectText(result.defect);
    if (spoiled) {
      const text = `${supplier.name}: брак ${spoiled}`;
      log(state, `${text}. В ${shop.name} принято меньше.`);
      notes.push(text);
    } else {
      log(state, `${supplier.name}: поставка пришла в ${shop.name}`);
    }
    tryStartJobs(state, shop);
  }
  if (notes.length) state.deliveryNotice = notes.join(". ");
  const gear = state.gearOrders.filter((g) => g.arriveDay <= state.day);
  state.gearOrders = state.gearOrders.filter((g) => g.arriveDay > state.day);
  for (const g of gear) {
    const shop = shopById(state, g.shopId);
    if (shop && upgradeLevel(shop, g.eqId) < 1) {
      shop.upgrades[g.eqId] = 1;
      syncShopUpgrades(shop);
    }
    log(state, `${shop.name}: установлен ${EQUIPMENT[g.eqId].name}`);
  }
}

function settleDebts(state) {
  const due = state.debts.filter((d) => d.dueDay <= state.day);
  state.debts = state.debts.filter((d) => d.dueDay > state.day);
  for (const debt of due) {
    if (state.money >= debt.amount) {
      state.money -= debt.amount;
      state.stats.spent += debt.amount;
      noteCash(state, "parts", debt.amount, `Долг за детали: −${debt.amount} ₽`);
      log(state, `Оплачен долг ${SUPPLIERS[debt.supplierId].name}: ${debt.amount} ₽`);
    } else {
      state.reputation = clamp(state.reputation - 6, 0, 100);
      state.blockedSupplierUntil[debt.supplierId] = state.day + 4;
      state.debts.push({ ...debt, dueDay: state.day + 2 });
      log(state, `Нечем закрыть долг ${SUPPLIERS[debt.supplierId].name}`);
    }
  }
}

function payDaily(state) {
  const costs = dailyCosts(state);
  state.money -= costs.total;
  state.stats.spent += costs.total;
  noteCash(state, "rent", costs.rent, `Аренда: −${costs.rent} ₽`);
  noteCash(state, "wages", costs.wages, `Зарплаты: −${costs.wages} ₽`);
  log(state, `День закрыт: аренда ${costs.rent} ₽, зарплаты ${costs.wages} ₽`);
  if (state.money < 0) say(state, "broke");
}

function finishTraining(state) {
  for (const shop of state.shops) {
    for (const person of shop.staff) {
      if (person.trainingUntil && person.trainingUntil <= state.day) {
        person.trainingUntil = 0;
        grantXp(state, person, person.courseXp || 28);
        person.courseXp = 0;
        log(state, `${person.name} ${staffWord(person, "закончил", "закончила")} курс`);
      }
    }
  }
}

function maybeEvent(state) {
  if (state.event) {
    state.event.left -= 1;
    if (state.event.id === "inspection" && state.event.left <= 0) {
      runInspection(state);
    }
    if (state.event.left <= 0) state.event = null;
  }
  if (!state.event && state.day >= state.nextEventDay) {
    const season = seasonOf(state.day);
    const pool = ["price_hike", "inspection", "payday"];
    if (season === "spring" || season === "autumn") pool.push("tire_rush");
    if (season === "winter") pool.push("frost");
    const id = pool[Math.floor(state.rng() * pool.length)];
    const def = EVENTS[id];
    state.event = { id, left: def.days, name: def.name, text: def.text };
    state.nextEventDay = state.day + 4 + Math.floor(state.rng() * 3);
    log(state, "Событие: " + def.name);
    if (id === "inspection") runInspection(state);
  }
}

function runInspection(state) {
  let total = 0;
  const notes = [];
  for (const shop of state.shops) {
    const res = inspectionFine(shop, state.reputation);
    total += res.fine;
    if (res.notes.length) notes.push(shop.name + ": " + res.notes.join(", "));
  }
  if (total > 0) {
    state.money -= total;
    noteCash(state, "other", -total, `Штраф: −${total} ₽`);
    state.reputation = clamp(state.reputation - 2, 0, 100);
    log(state, `Проверка: штраф ${total} ₽. ${notes.join("; ")}`);
    say(state, "inspect_bad");
  } else {
    state.reputation = clamp(state.reputation + 2, 0, 100);
    log(state, "Проверка прошла без замечаний");
    say(state, "inspect_ok");
  }
}

function expireOffers(state, minutes) {
  const keep = [];
  for (const offer of state.offers) {
    if (offer.id === state.heldOfferId || offer.keepWaiting) {
      keep.push(offer);
      continue;
    }
    offer.wait += minutes;
    if (offer.wait >= offer.patience) {
      state.reputation = clamp(state.reputation - 0.2, 0, 100);
    } else keep.push(offer);
  }
  state.offers = keep;
}

export function endDay(state) {
  attachRng(state);
  state.minute = DAY_END;
  const before = state.money;
  const opened = state.dayOpenMoney ?? before;
  arriveGoods(state);
  settleDebts(state);
  payDaily(state);
  state.day += 1;
  state.minute = DAY_START;
  finishTraining(state);
  refreshMarket(state, false);
  if (state.campaign) {
    state.campaign.left -= 1;
    if (state.campaign.left <= 0) {
      log(state, "Рекламная кампания закончилась.");
      state.campaign = null;
    }
  }
  rivalTurn(state);
  tryCatPoach(state);
  resolvePoach(state);
  maybeQuit(state);
  if (state.customerLoss) {
    state.customerLoss.left -= 1;
    if (state.customerLoss.left <= 0) state.customerLoss = null;
  }
  const prevSeason = seasonOf(state.day - 1);
  const nowSeason = seasonOf(state.day);
  maybeEvent(state);
  if (prevSeason !== nowSeason) {
    log(state, "Наступил сезон: " + SEASON_NAMES[nowSeason]);
    say(state, "season");
  }
  for (const shop of state.shops) {
    managerAct(state, shop);
    tryStartJobs(state, shop);
  }
  arriveGoods(state);
  spawnOffers(state, false);
  state.summary = {
    day: state.day - 1,
    dayDelta: before - opened,
    nightDelta: state.money - before,
    money: state.money,
    reputation: Math.round(state.reputation),
  };
  state.dayOpenMoney = state.money;
  persistRng(state);
  return state.summary;
}

export function tick(state, steps = 1, now = Date.now()) {
  attachRng(state);
  dropUnavailableOffers(state);
  if (state.summary) return;
  for (let i = 0; i < steps; i++) {
    if (state.minute >= DAY_END) {
      endDay(state);
      return;
    }
    state.minute += TICK_MINUTES;
    expireOffers(state, TICK_MINUTES);
    if (state.minute % OFFER_SPAWN_EVERY_MIN === 0) spawnOffers(state, false);
    rescueStuckGarage(state);
    advanceRealtime(state, now);
    tickFineOffer(state, now, true);
    for (const shop of state.shops) {
      managerAct(state, shop);
      tickJobs(state, shop, TICK_SECONDS);
      releaseExpiredRentals(state, shop, now);
    }
    if (state.minute >= DAY_END) {
      endDay(state);
      return;
    }
  }
  persistRng(state);
}

export function dismissSummary(state) {
  state.summary = null;
}

function rivalTurn(state) {
  if (!state.rivals) state.rivals = makeRivals();
  for (const cityId of Object.keys(state.rivals)) {
    for (const rival of state.rivals[cityId]) {
      if (rival.cutLeft > 0) {
        rival.cutLeft -= 1;
        if (rival.cutLeft <= 0) rival.price = rival.basePrice;
      }
      if (rival.promoLeft > 0) {
        rival.promoLeft -= 1;
        if (rival.promoLeft <= 0) rival.ads = rival.baseAds;
      }
    }
  }
  if (state.rng() > 0.42) return;
  const cities = state.shops.map((s) => s.cityId);
  const cityId = cities[Math.floor(state.rng() * cities.length)];
  const rival = state.rivals[cityId][Math.floor(state.rng() * state.rivals[cityId].length)];
  const roll = state.rng();
  if (roll < 0.4) {
    rival.price = Math.round(rival.basePrice * 0.88 * 100) / 100;
    rival.cutLeft = 3;
    log(state, `${rival.name} в городе ${CITIES[cityId].name} снизил цены.`);
  } else if (roll < 0.75) {
    rival.ads = rival.baseAds + 0.45;
    rival.promoLeft = 2;
    log(state, `${rival.name} запустил свою рекламу.`);
  } else {
    tryPoach(state, rival);
  }
}

function hiredMechanics(state) {
  const list = [];
  for (const shop of state.shops) {
    for (const person of shop.staff) {
      if (person.role === "mechanic") list.push({ shop, person });
    }
  }
  return list;
}

export function quitRisk(person, pressured) {
  ensureWorker(person);
  const fair = Math.max(1200, (person.skill || 1) * 700);
  const salaryGap = clamp((fair - (person.salary || fair)) / fair, -0.3, 0.6);
  const tenure = Math.max(0, 8 - Math.min(8, (person.level || 1)));
  let risk = 0.04 + (70 - person.loyalty) / 220 + salaryGap * 0.35 + tenure * 0.004;
  if (pressured) risk += 0.16;
  return clamp(risk, 0.02, 0.55);
}

function customerSteal(person, day) {
  const rank = Math.max(0, WORKER_TIERS.findIndex((t) => t.id === person.tierId));
  const served = Math.max(0, day - (person.hiredDay || day));
  return clamp(0.04 + rank * 0.035 + Math.min(0.1, served * 0.008) + ((person.level || 1) - 1) * 0.008, 0.04, 0.28);
}

function leaveToRival(state, shop, person, rivalName) {
  const stolen = customerSteal(person, state.day);
  shop.staff = shop.staff.filter((p) => p.id !== person.id);
  for (const job of shop.jobs) if (job.assignedId === person.id) job.assignedId = null;
  state.customerLoss = { amount: stolen, left: 4 };
  const cityRivals = state.rivals?.[shop.cityId];
  const rival = cityRivals?.find((r) => r.name === rivalName) || cityRivals?.[0];
  if (rival) rival.ads = (rival.ads || 0) + stolen;
  const rivalTo = rivalName === "Персий" || rivalName === "Персик Жмых" ? "Персию" : rivalName;
  log(state, `${person.name} ${staffWord(person, "ушёл", "ушла")} к ${rivalTo} и ${staffWord(person, "унёс", "унесла")} ${Math.round(stolen * 100)}% клиентов.`);
  state.comment = staffFemale(person)
    ? "Мастер ушла к конкуренту. Часть клиентов ушла следом."
    : "Мастер ушёл к конкуренту. Часть клиентов ушла следом.";
  if (rivalName === "Персий" || rivalName === "Персик Жмых" || rivalName === "Мурлыка-Сервис") noteCatLeave(state, person.name);
}

function noteCatLeave(state, name) {
  const lines = holidayActive() ? [...(CAT_RIVAL.lines || []), ...HOLIDAY_CAT_LINES] : (CAT_RIVAL.lines || []);
  if (!lines.length) return;
  let index = Math.floor(state.rng() * lines.length);
  if (lines.length > 1 && index === state.catLine) index = (index + 1) % lines.length;
  state.catLine = index;
  if (!state.catNotices) state.catNotices = [];
  state.catNotices.push({ name, line: lines[index] });
}

function legendaryPool(state) {
  const list = [];
  for (const shop of state.shops) {
    for (const person of shop.staff) {
      if (person.role === "mechanic" && person.tierId === "legendary" && !person.rented) list.push({ shop, person });
    }
  }
  return list;
}

function tryCatPoach(state) {
  if (state.poach) return;
  if (state.day < (state.catNextDay || 4)) return;
  const pool = legendaryPool(state);
  if (!pool.length) return;
  if (state.rng() > 0.55) {
    state.catNextDay = state.day + 2;
    return;
  }
  const pickOne = pool[Math.floor(state.rng() * pool.length)];
  ensureWorker(pickOne.person);
  state.poach = {
    staffId: pickOne.person.id,
    shopId: pickOne.shop.id,
    name: pickOne.person.name,
    rival: "Персий",
    cat: true,
    cost: Math.round((pickOne.person.salary || 2400) * 2.8),
    bonus: Math.round((pickOne.person.salary || 2400) * 1.6),
    untilDay: state.day + 1,
  };
  state.catNextDay = state.day + 4;
  log(state, `Персий зовёт легендарного мастера ${pickOne.person.name} в Мурлыка-Сервис.`);
  state.comment = "Персий смотрит свысока и зовёт легендарного мастера к себе. Можно удержать окладом, премией или обещанием.";
}

function tryPoach(state, rival) {
  const pool = hiredMechanics(state).filter((row) => row.person.tierId !== "legendary" && !row.person.rented);
  if (!pool.length || state.poach) return;
  const pickOne = pool[Math.floor(state.rng() * pool.length)];
  ensureWorker(pickOne.person);
  if (state.rng() < quitRisk(pickOne.person, true)) {
    state.poach = {
      staffId: pickOne.person.id,
      shopId: pickOne.shop.id,
      name: pickOne.person.name,
      rival: rival.name,
      cost: Math.round((pickOne.person.salary || 1800) * 2.4),
      untilDay: state.day + 1,
    };
    log(state, `${rival.name} переманивает ${pickOne.person.name}.`);
    state.comment = "Конкурент зовёт нашего мастера. Можно удержать прибавкой.";
  }
}

function maybeQuit(state) {
  if (state.poach) return;
  for (const shop of state.shops) {
    for (const person of [...shop.staff]) {
      if (person.role !== "mechanic" && person.role !== "manager") continue;
      ensureWorker(person);
      const fair = Math.max(1200, (person.skill || 1) * 700);
      if ((person.salary || 0) < fair) person.loyalty = clamp(person.loyalty - 2, 5, 100);
      else person.loyalty = clamp(person.loyalty + 0.4, 5, 100);
      if (state.rng() < quitRisk(person, false) * 0.35) {
        const rivals = state.rivals?.[shop.cityId] || [];
        const rival = rivals[Math.floor(state.rng() * Math.max(1, rivals.length))];
        leaveToRival(state, shop, person, rival?.name || "конкуренту");
        return;
      }
    }
  }
}

function resolvePoach(state) {
  if (!state.poach) return;
  if (state.day <= state.poach.untilDay) return;
  const shop = state.shops.find((s) => s.id === state.poach.shopId);
  const person = shop?.staff.find((p) => p.id === state.poach.staffId);
  if (shop && person) leaveToRival(state, shop, person, state.poach.rival);
  state.poach = null;
}

export function setPriceLevel(state, levelId) {
  const level = PRICE_LEVELS.find((p) => p.id === levelId);
  if (!level) return { ok: false, reason: "Нет такого уровня цен" };
  state.priceLevel = level.mul;
  log(state, "Цены сервиса: " + level.name);
  return { ok: true };
}

function findStaff(state, shopId, staffId) {
  const shop = shopById(state, shopId) || state.shops.find((s) => s.staff.some((p) => p.id === staffId));
  const person = shop?.staff.find((p) => p.id === staffId);
  if (person) ensureWorker(person);
  return { shop, person };
}

export function staffMood(person, day) {
  if (!person) return "спокоен";
  if ((person.trainingUntil || 0) >= day) return "на курсе";
  const loyalty = person.loyalty ?? (person.role === "owner" ? 100 : 58);
  if (loyalty >= 78) return "доволен";
  if (loyalty >= 52) return "спокоен";
  if (loyalty >= 32) return "недоволен";
  return "злится";
}

export function staffMoodText(person, day) {
  const mood = staffMood(person, day);
  if (mood === "доволен") return staffWord(person, "доволен", "довольна");
  if (mood === "спокоен") return staffWord(person, "спокоен", "спокойна");
  if (mood === "недоволен") return staffWord(person, "недоволен", "недовольна");
  return mood;
}

export function talkToStaff(state, shopId, staffId) {
  const { shop, person } = findStaff(state, shopId, staffId);
  if (!person) return { ok: false, reason: "Сотрудник не найден" };
  const mood = staffMood(person, state.day);
  let line = "Работаю. Если что нужно — скажите прямо.";
  if (person.role === "owner") {
    if ((shop.inventory.oil || 0) < 4 || (shop.inventory.filter || 0) < 2) {
      line = "Масла или фильтров мало. Загляни на склад или в приёмку.";
    } else if (freeBayCount(shop) <= 0 && shop.jobs.some((j) => j.status !== "working")) {
      line = "Очередь стоит, а пост один. Второй пост даст работу ещё одному мастеру.";
    } else {
      const lines = [
        "Смотри на посты: одна машина — один мастер.",
        "Клиенты ждут у ворот. Бери только те заказы, что можем закрыть.",
        "Касса любит порядок: сначала детали, потом ремонт.",
      ];
      person.talkCount = (person.talkCount || 0) + 1;
      line = lines[person.talkCount % lines.length];
    }
  } else if (state.poach?.staffId === person.id) {
    line = `${state.poach.rival} зовёт к себе. Если останусь, нужен нормальный оклад.`;
  } else if ((person.trainingUntil || 0) >= state.day) {
    line = "Я на курсе до завтра. После вернусь к постам.";
  } else if ((person.loyalty || 0) < 32) {
    line = "Честно: мне тут тесно. Соседний сервис уже спрашивал, сколько я стою.";
  } else if ((person.salary || 0) < Math.max(1200, (person.skill || 1) * 700)) {
    line = "Оклад ниже, чем на соседней улице. Так долго не протяну.";
  } else if (staffStatus(shop, person, state.day) === "работает") {
    line = "Сейчас руки в масле. Машина на посту, не отвлекайте надолго.";
  } else if (freeBayCount(shop) <= 0) {
    line = staffFemale(person)
      ? "Я свободна, а посты заняты. Без нового поста мне некуда встать."
      : "Я свободен, а посты заняты. Без нового поста мне некуда встать.";
  } else if ((person.loyalty || 0) >= 78) {
    line = "Мне здесь нравится. Дайте машину — сделаю аккуратно.";
  } else if (person.role === "manager") {
    line = "Я сам приму подходящие заказы, пока вы заняты. Гайки я не кручу.";
  }
  person.lastLine = line;
  return { ok: true, line, mood, staffId: person.id };
}

export function praiseStaff(state, shopId, staffId) {
  const { person } = findStaff(state, shopId, staffId);
  if (!person) return { ok: false, reason: "Сотрудник не найден" };
  if (person.role === "owner") return { ok: false, reason: "Рэджи и так старается" };
  if (person.praiseDay === state.day) return { ok: false, reason: "Сегодня этого мастера уже хвалили" };
  person.praiseDay = state.day;
  person.loyalty = clamp((person.loyalty || 50) + 5, 5, 100);
  person.boostDay = state.day;
  const line = "Спасибо. Сегодня постараюсь быстрее.";
  person.lastLine = line;
  log(state, `${person.name}: похвала, лояльность ${Math.round(person.loyalty)}`);
  return { ok: true, line };
}

export function bonusStaff(state, shopId, staffId) {
  const { person } = findStaff(state, shopId, staffId);
  if (!person) return { ok: false, reason: "Сотрудник не найден" };
  if (person.role === "owner") return { ok: false, reason: "Рэджи берёт долю из кассы сам" };
  if (person.bonusDay === state.day) return { ok: false, reason: "Премию сегодня уже выдавали" };
  const cost = 700 + (person.level || 1) * 120;
  if (state.money < cost) return { ok: false, reason: "Не хватает денег на премию" };
  state.money -= cost;
  state.stats.spent += cost;
  noteCash(state, "wages", cost, `Премия: −${cost} ₽`);
  person.bonusDay = state.day;
  person.loyalty = clamp((person.loyalty || 50) + 9, 5, 100);
  person.boostDay = state.day;
  const line = "Премия кстати. Буду держаться этого гаража.";
  person.lastLine = line;
  log(state, `${person.name}: премия ${cost} ₽`);
  return { ok: true, line, cost };
}

export function raiseStaff(state, shopId, staffId) {
  const { person } = findStaff(state, shopId, staffId);
  if (!person) return { ok: false, reason: "Сотрудник не найден" };
  if (person.role === "owner") return { ok: false, reason: "У Рэджи нет оклада" };
  if (person.raiseDay === state.day) return { ok: false, reason: "Оклад сегодня уже поднимали" };
  person.raiseDay = state.day;
  person.salary = Math.round((person.salary || 1500) * 1.08);
  person.loyalty = clamp((person.loyalty || 50) + 8, 5, 100);
  const line = "Другое дело. С таким окладом можно работать спокойно.";
  person.lastLine = line;
  log(state, `${person.name}: оклад ${person.salary} ₽`);
  return { ok: true, line };
}

export function moveStaff(state, shopId, staffId, jobId) {
  const { shop, person } = findStaff(state, shopId, staffId);
  if (!person || !shop) return { ok: false, reason: "Сотрудник не найден" };
  if (person.role === "manager") return { ok: false, reason: "Управляющий не встаёт на пост" };
  if (shop.jobs.some((j) => j.status === "working" && j.mechanicId === staffId)) {
    return { ok: false, reason: "Сначала мастер закончит текущую машину" };
  }
  const job = jobId
    ? shop.jobs.find((j) => j.id === jobId)
    : shop.jobs.find((j) => j.status !== "working");
  if (!job) return { ok: false, reason: "Нет машины, на которую можно переставить" };
  return assignJob(state, shop.id, job.id, staffId);
}

export function neededParts(state, shop) {
  const need = emptyInventory();
  const jobs = [
    ...(state.offers || []).filter((offer) => offer.shopId === shop.id),
    ...(shop.jobs || []).filter((job) => job.status !== "working"),
  ];
  for (const job of jobs) {
    if (!canFulfillJob(shop, job.jobId)) continue;
    const parts = partsNeed(job.jobId, job.tierId);
    for (const [id, qty] of Object.entries(parts)) {
      if (!canStorePart(shop.storageLevel, id, shop)) continue;
      need[id] = Math.max(need[id] || 0, qty);
    }
  }
  const items = emptyInventory();
  for (const id of PART_IDS) {
    const lack = (need[id] || 0) - (shop.inventory[id] || 0);
    if (lack > 0) items[id] = lack;
  }
  return items;
}

function supplierForItems(state, items) {
  const ids = PART_IDS.filter((id) => (items[id] || 0) > 0);
  const open = Object.keys(SUPPLIERS).filter((id) => supplierUnlocked(state.reputation, id));
  const fit = open.filter((id) => ids.every((part) => SUPPLIERS[id].parts.includes(part)));
  const pool = fit.length ? fit : open;
  pool.sort((a, b) => (SUPPLIERS[a].priceMul - SUPPLIERS[b].priceMul) || (SUPPLIERS[a].days - SUPPLIERS[b].days));
  return pool[0] || "vint";
}

export function quickRestock(state, shopId) {
  const shop = shopById(state, shopId);
  if (!shop) return { ok: false, reason: "Нет такого сервиса" };
  const items = neededParts(state, shop);
  const supplierId = supplierForItems(state, items);
  const supplier = SUPPLIERS[supplierId];
  let units = PART_IDS.reduce((sum, id) => sum + (items[id] || 0), 0);
  if (units <= 0) return { ok: false, reason: "Для открытых работ деталей хватает" };
  if (supplier && units < supplier.minOrder) {
    const fill = PART_IDS.find((id) => canStorePart(shop.storageLevel, id, shop) && supplier.parts.includes(id));
    if (fill) items[fill] = (items[fill] || 0) + (supplier.minOrder - units);
  }
  return placeOrder(state, shopId, supplierId, items, false);
}

export function setJobOnBay(state, jobId, ready) {
  for (const shop of state.shops || []) {
    const job = (shop.jobs || []).find((item) => item.id === jobId);
    if (job && job.status === "working") job.onBay = Boolean(ready);
  }
}

export function deliveryLeftSec(state, delivery) {
  const days = Math.max(0, (delivery?.arriveDay || state.day) - state.day);
  const minutesLeftToday = Math.max(0, DAY_END - (state.minute || DAY_START));
  const minutes = days <= 0 ? 0 : (days - 1) * (DAY_END - DAY_START) + minutesLeftToday;
  return minutes * TICK_SECONDS;
}

export function activateSubscription(state, now = Date.now(), options = {}) {
  if (!shopAvailable(state)) return { ok: false, reason: "Магазин ещё закрыт" };
  const paid = options.paid
    ? { ok: true, test: Boolean(options.test) }
    : checkout(SUBSCRIPTION.id, null, options);
  if (!paid.ok) return paid;
  const monthMs = SUBSCRIPTION.periodDays * 24 * 3600 * 1000;
  const adsMs = SUBSCRIPTION.adsFreeDays * 24 * 3600 * 1000;
  const skinMs = SUBSCRIPTION.skinDays * 24 * 3600 * 1000;
  state.subscriptionUntil = Math.max(state.subscriptionUntil || 0, now) + monthMs;
  state.adsFreeUntil = Math.max(state.adsFreeUntil || 0, now) + adsMs;
  state.subscriptionSkinUntil = Math.max(state.subscriptionSkinUntil || 0, now) + skinMs;
  state.subscriptionTest = Boolean(paid.test);
  const shop = currentShop(state);
  const person = shop?.staff.find((p) => p.role === "owner") || shop?.staff[0];
  if (person) {
    if (!person.skinUntil) person.skinPrev = person.skinId || "bandana";
    person.skinId = SUBSCRIPTION.skinId;
    person.skinUntil = state.subscriptionSkinUntil;
    person.skinTrial = false;
  }
  syncSubscriptionBuilds(state, now);
  log(state, paid.test ? "Подписка включена в тестовом режиме, деньги не списываются" : "Подписка Крысавто оформлена");
  return { ok: true, test: Boolean(paid.test), until: state.subscriptionUntil };
}

export function subscriptionView(state, now = Date.now()) {
  const left = (until) => Math.max(0, Math.ceil(((until || 0) - now) / 1000));
  return {
    active: subscriptionActive(state, now),
    test: Boolean(state.subscriptionTest) && subscriptionActive(state, now),
    price: SUBSCRIPTION.price,
    buildLeft: left(state.subscriptionUntil),
    adsLeft: left(Math.max(state.adsFreeUntil || 0, 0)),
    skinLeft: left(state.subscriptionSkinUntil),
    skinName: skinById(SUBSCRIPTION.skinId).name,
  };
}

export function retainWorker(state, way = "raise") {
  if (!state.poach) return { ok: false, reason: "Никто не уходит" };
  const shop = state.shops.find((s) => s.id === state.poach.shopId);
  const person = shop?.staff.find((p) => p.id === state.poach.staffId);
  if (person?.rented) {
    state.poach = null;
    return { ok: false, reason: "Арендованного мастера не переманивают" };
  }
  if (way === "bonus") {
    const cost = state.poach.bonus || Math.round((person?.salary || 1800) * 1.4);
    if (state.money < cost) return { ok: false, reason: "Не хватает денег на премию" };
    state.money -= cost;
    state.stats.spent += cost;
    noteCash(state, "wages", cost, `Премия мастеру: −${cost} ₽`);
    if (person) person.loyalty = clamp((person.loyalty || 50) + 16, 5, 100);
    log(state, `${state.poach.name} остался после премии ${cost} ₽.`);
  } else if (way === "promise") {
    if ((person?.promised || 0) >= 2) return { ok: false, reason: "Обещаниям уже не верят, нужна оплата" };
    if (person) {
      person.loyalty = clamp((person.loyalty || 50) + 10, 5, 100);
      person.promised = (person.promised || 0) + 1;
    }
    log(state, `${state.poach.name} остался после обещания доли.`);
  } else {
    if (state.money < state.poach.cost) return { ok: false, reason: "Не хватает денег удержать мастера" };
    state.money -= state.poach.cost;
    state.stats.spent += state.poach.cost;
    noteCash(state, "wages", state.poach.cost, `Удержание мастера: −${state.poach.cost} ₽`);
    if (person) {
      person.salary = Math.round(person.salary * 1.1);
      person.loyalty = clamp((person.loyalty || 50) + 14, 5, 100);
    }
    log(state, `${state.poach.name} остался, оклад вырос.`);
  }
  state.poach = null;
  return { ok: true };
}

export function startCampaign(state, campaignId) {
  const campaign = AD_CAMPAIGNS.find((c) => c.id === campaignId);
  if (!campaign) return { ok: false, reason: "Нет такой кампании" };
  if (state.campaign) return { ok: false, reason: "Кампания уже идёт" };
  if (state.money < campaign.cost) return { ok: false, reason: "Не хватает денег" };
  state.money -= campaign.cost;
  state.stats.spent += campaign.cost;
  noteCash(state, "other", -campaign.cost, `Реклама: −${campaign.cost} ₽`);
  state.campaign = { id: campaign.id, left: campaign.days, name: campaign.name };
  log(state, `Запущена реклама: ${campaign.name}`);
  state.comment = "Пусть о гараже узнают те, кто ещё ездит мимо.";
  return { ok: true };
}

export function adFreeActive(state, now = Date.now()) {
  return Boolean(state?.adsRemovedForever) || (state?.adsFreeUntil || 0) > now;
}

export function adsUnlocked(state, now = Date.now()) {
  void now;
  return (state.activePlaySec || 0) >= ADS_UNLOCK_ACTIVE_SEC;
}

export function shopWasUsed(state) {
  if (!state) return false;
  if ((state.lootOpens || 0) > 0 || (state.lootCredits || 0) > 0 || state.lastLoot) return true;
  if ((state.ownedSkins || []).some((id) => id && id !== "bandana")) return true;
  if ((state.skinOffers || []).length) return true;
  if (state.adsDay || state.adRentAt || (state.adsFreeUntil || 0) > 0) return true;
  if ((state.subscriptionUntil || 0) > 0) return true;
  const seen = state.guideSeen || [];
  if (seen.some((id) => id === "shop" || id === "skins" || id === "loot" || id === "rent" || id === "ads")) return true;
  for (const shop of state.shops || []) {
    if ((shop.staff || []).some((person) => person.rented || person.skinUntil)) return true;
  }
  return false;
}

export function shopAvailable(state) {
  return Boolean(state?.shopUnlocked);
}

/** Первое рекламное предложение или ролик. Магазин открывается только после этого показа. */
export function noteFirstAd(state) {
  if (!state || state.firstAdSeen) return false;
  if (!adsUnlocked(state) && !state.shopUnlocked) return false;
  state.firstAdSeen = true;
  state.shopUnlocked = true;
  return true;
}

export function adsSkipView(state, now = Date.now()) {
  return adFreeActive(state, now);
}

export function noteActivePlay(state, seconds) {
  if (!state || !(seconds > 0)) return;
  state.activePlaySec = (state.activePlaySec || 0) + seconds;
}

export function grantAdReward(state) {
  if (!adsUnlocked(state)) return { ok: false, reason: "Реклама откроется после 40 минут игры" };
  if (state.adsDay === state.day) return { ok: false, reason: "Сегодня бонус уже получен" };
  state.adsDay = state.day;
  const bonus = 4500 + state.shops.length * 800;
  state.money += bonus;
  noteCash(state, "other", bonus, `Рекламный бонус: +${bonus} ₽`);
  say(state, "ad");
  log(state, `Рекламный бонус: +${bonus} ₽`);
  return { ok: true, bonus };
}

function makeRushCandidate(state, tierId) {
  const candidate = makeCandidate(state, "mechanic");
  const tier = tierOf(tierId);
  candidate.tierId = tier.id;
  candidate.skill = Math.max(candidate.skill, tier.skill);
  candidate.speed = Math.round((1 + tierRank(tier.id) * 0.03) * 100) / 100;
  candidate.salary = Math.round((1500 + candidate.skill * 180) * tier.salaryMul);
  candidate.hireCost = Math.round(4500 * tier.hireMul);
  candidate.rush = true;
  return candidate;
}

export function ensureRushCandidates(state) {
  attachRng(state);
  if (!state.rushCandidates) state.rushCandidates = [];
  for (const tierId of ["epic", "legendary"]) {
    if (!state.rushCandidates.some((c) => c.tierId === tierId)) {
      state.rushCandidates.push(makeRushCandidate(state, tierId));
    }
  }
  return state.rushCandidates;
}

export function repairRisksLate(seconds) {
  return (seconds || 0) > LATE_REPAIR_SEC;
}

export function hireRushMaster(state, shopId, jobId, candidateId) {
  attachRng(state);
  ensureRushCandidates(state);
  const shop = shopById(state, shopId);
  const job = jobId ? shop?.jobs.find((j) => j.id === jobId) : null;
  const candidate = (state.rushCandidates || []).find((c) => c.id === candidateId);
  if (!shop || !candidate || (jobId && !job)) return { ok: false, reason: "Предложение найма уже не действует" };
  const blocked = hireBlockReason(shop, "mechanic");
  if (blocked) return { ok: false, reason: blocked, needUpgrade: true };
  if (state.money < candidate.hireCost) return { ok: false, reason: "Не хватает денег на найм" };
  state.money -= candidate.hireCost;
  state.stats.spent += candidate.hireCost;
  noteCash(state, "other", -candidate.hireCost, `Найм: −${candidate.hireCost} ₽`);
  state.rushCandidates = state.rushCandidates.filter((c) => c.id !== candidateId);
  const hired = {
    ...candidate,
    trainingUntil: 0,
    loyalty: 60,
    hiredDay: state.day,
  };
  shop.staff.push(hired);
  if (job) takeOverJob(state, shop, job, hired);
  else placeRentedMaster(state, shop, hired);
  log(state, `${shop.name}: ${staffWord(hired, "нанят", "нанята")} ${hired.name}, ${tierOf(hired.tierId).name}, сразу на текущий ремонт`);
  say(state, "hire");
  return { ok: true, staffId: hired.id };
}

function takeOverJob(state, shop, job, mech) {
  if (job.status === "working") {
    const prev = shop.staff.find((s) => s.id === job.mechanicId);
    retargetJob(state, job, mech, shop);
    if (prev && prev.id !== mech.id) log(state, `${mech.name} ${staffWord(mech, "подключился", "подключилась")} к ремонту вместо ${prev.name}`);
    return;
  }
  job.assignedId = mech.id;
  tryStartJobs(state, shop);
}

function placeRentedMaster(state, shop, person) {
  const working = shop.jobs
    .filter((j) => j.status === "working")
    .sort((a, b) => ((b.need || 0) - (b.progress || 0)) - ((a.need || 0) - (a.progress || 0)));
  if (freeBayCount(shop) > 0) {
    const queued = shop.jobs.find((j) => j.status !== "working");
    if (queued) {
      queued.assignedId = person.id;
      tryStartJobs(state, shop);
      if (shop.jobs.some((j) => j.mechanicId === person.id)) return;
    }
  }
  const slow = working[0];
  if (slow) takeOverJob(state, shop, slow, person);
  else tryStartJobs(state, shop);
}

function handOffJob(state, shop, job, leavingId) {
  const free = mechanicsOf(shop).filter((m) => m.id !== leavingId && !busyIds(shop).has(m.id));
  free.sort((a, b) => workSeconds(job.jobId, a, job.tierId, shop) - workSeconds(job.jobId, b, job.tierId, shop));
  const next = free[0];
  if (next) {
    retargetJob(state, job, next, shop);
    log(state, `${next.name} ${staffWord(next, "принял", "приняла")} работу после ухода арендованного мастера`);
    return;
  }
  job.status = "queued";
  job.mechanicId = null;
  job.block = "hands";
  job.assignedId = null;
  log(state, `${shop.name}: аренда кончилась, ремонт ждёт другого мастера`);
}

export function releaseExpiredRentals(state, shop, now = Date.now()) {
  for (const person of [...shop.staff]) {
    if (!person.rented || !person.rentUntil || person.rentUntil > now) continue;
    const job = shop.jobs.find((j) => j.status === "working" && j.mechanicId === person.id);
    if (job) {
      const left = Math.max(0, (job.need || 0) - (job.progress || 0));
      if (left <= 120) {
        person.rentGrace = true;
        continue;
      }
      handOffJob(state, shop, job, person.id);
    }
    shop.staff = shop.staff.filter((s) => s.id !== person.id);
    log(state, `${person.name}: аренда закончилась, мастер ${staffWord(person, "ушёл", "ушла")}`);
  }
  for (const person of [...shop.staff]) {
    if (!person.rented || !person.rentGrace) continue;
    const busy = shop.jobs.some((j) => j.status === "working" && j.mechanicId === person.id);
    if (!busy) {
      shop.staff = shop.staff.filter((s) => s.id !== person.id);
      log(state, `${person.name}: ${staffWord(person, "доделал", "доделала")} работу и ${staffWord(person, "ушёл", "ушла")}`);
    }
  }
}

function addRentedMaster(state, shop, durationSec, now) {
  attachRng(state);
  const tier = tierOf("legendary");
  const person = {
    id: nid(state),
    name: staffFullName(state),
    role: "mechanic",
    tierId: "legendary",
    specialties: ["engine", "suspension", "tires", "electrics"],
    skill: 5,
    speed: 1.08,
    salary: 0,
    hireCost: 0,
    level: 4,
    xp: 0,
    loyalty: 80,
    trainingUntil: 0,
    hiredDay: state.day,
    rented: true,
    rentUntil: now + durationSec * 1000,
    rentGrace: false,
  };
  shop.staff.push(person);
  placeRentedMaster(state, shop, person);
  log(state, `${shop.name}: арендован ${person.name}, легендарный мастер, скорость ×${tier.speedMul}`);
  return person;
}

export function rentLegendary(state, shopId, productId, now = Date.now()) {
  const shop = shopById(state, shopId);
  const product = productById(productId);
  if (!shop || !product || product.kind !== "rent-legendary") return { ok: false, reason: "Нет такого срока аренды" };
  const blocked = hireBlockReason(shop, "mechanic");
  if (blocked) return { ok: false, reason: blocked, needUpgrade: true };
  if (product.pay === "ad") return { ok: false, reason: "Этот срок берётся за рекламу", needAd: true, productId };
  const paid = checkout(productId, {
    charge(amount) {
      if (state.money < amount) return { ok: false, reason: "Не хватает игровых денег" };
      state.money -= amount;
      state.stats.spent += amount;
      noteCash(state, "wages", amount, `Аренда мастера: −${amount} ₽`);
      return { ok: true };
    },
  });
  if (!paid.ok) return paid;
  const person = addRentedMaster(state, shop, product.durationSec, now);
  return { ok: true, staffId: person.id, rentUntil: person.rentUntil };
}

export function adRentReady(state, now = Date.now()) {
  if (!adsUnlocked(state)) return { ok: false, reason: "Реклама откроется после 40 минут игры" };
  const last = state.adRentAt || 0;
  const wait = AD_RENT_COOLDOWN_SEC * 1000 - (now - last);
  if (last && wait > 0) return { ok: false, reason: "Рекламная аренда будет доступна позже", waitSec: Math.ceil(wait / 1000) };
  return { ok: true };
}

export function grantAdRental(state, shopId, now = Date.now()) {
  const ready = adRentReady(state, now);
  if (!ready.ok) return ready;
  const product = productById("rent-legend-ad");
  const shop = shopById(state, shopId);
  if (!shop || !product) return { ok: false, reason: "Нет такого сервиса" };
  const blocked = hireBlockReason(shop, "mechanic");
  if (blocked) return { ok: false, reason: blocked, needUpgrade: true };
  state.adRentAt = now;
  const person = addRentedMaster(state, shop, product.durationSec, now);
  return { ok: true, staffId: person.id, rentUntil: person.rentUntil };
}

export function applyWallClock(state, now = Date.now()) {
  const prev = state.savedAt || now;
  const elapsed = Math.max(0, Math.min(48 * 3600, Math.floor((now - prev) / 1000)));
  state.savedAt = now;
  if (!elapsed) {
    for (const shop of state.shops || []) releaseExpiredRentals(state, shop, now);
    arriveGoods(state);
    dropUnavailableOffers(state);
    tickFineOffer(state, now, false);
    return 0;
  }
  for (const shop of state.shops || []) {
    for (const job of shop.jobs || []) {
      if (job.status === "working") job.onBay = true;
    }
    let left = elapsed;
    while (left > 0) {
      const step = Math.min(15, left);
      const at = now - left * 1000 + step * 1000;
      releaseExpiredRentals(state, shop, at);
      tickJobs(state, shop, step);
      left -= step;
    }
    releaseExpiredRentals(state, shop, now);
    tryStartJobs(state, shop);
  }
  advanceRealtime(state, now);
  arriveGoods(state);
  dropUnavailableOffers(state);
  tickFineOffer(state, now, false);
  return elapsed;
}

export function takeDeliveryNotice(state) {
  const text = state?.deliveryNotice || "";
  if (state) state.deliveryNotice = "";
  return text;
}

function migrateShop(shop) {
  if (!shop.fine) shop.fine = emptyInventory();
  if (!shop.fineKind) shop.fineKind = {};
  if (!shop.equipment) shop.equipment = { lift: false, tire: false, diag: false };
  if (!shop.upgrades) {
    const upgrades = emptyUpgrades();
    const oldStorage = shop.storageLevel || 1;
    upgrades.storage = oldStorage > 4 ? Math.min(UPGRADE_MAX, oldStorage) : legacyStorageLevel(oldStorage);
    upgrades.bay = legacyBayLevel(shop.bays || 1);
    upgrades.lift = shop.equipment.lift ? 1 : 0;
    upgrades.tire = shop.equipment.tire ? 1 : 0;
    upgrades.diag = shop.equipment.diag ? 1 : 0;
    shop.upgrades = upgrades;
  }
  if (!shop.builds) shop.builds = [];
  if (shop.legacyJobs == null) shop.legacyJobs = true;
  if (shop.tireKit == null) shop.tireKit = Boolean(shop.equipment?.tire);
  if (!shop.upgrades) shop.upgrades = emptyUpgrades();
  if (shop.upgrades.rest == null) shop.upgrades.rest = 0;
  const masters = (shop.staff || []).filter((s) => s.role === "mechanic").length;
  if (masters > 0 && shop.upgrades.rest < 1) shop.upgrades.rest = 1;
  if (shop.freeHelperGranted == null) shop.freeHelperGranted = masters > 0;
  syncShopUpgrades(shop);
  for (const person of shop.staff || []) {
    ensureWorker(person);
    if (!person.skinId) person.skinId = person.role === "owner" ? "bandana" : "apron-grey";
  }
}

function expireSkins(state, now) {
  if (!state.skinOffers) state.skinOffers = [];
  for (const shop of state.shops || []) {
    for (const person of shop.staff || []) {
      if (!person.skinUntil || person.skinUntil > now) continue;
      const skin = skinById(person.skinId);
      person.skinId = person.skinPrev || (person.role === "owner" ? "bandana" : "apron-grey");
      person.skinPrev = null;
      person.skinUntil = 0;
      person.skinTrial = false;
      if (skin?.paid && !skin.subscription && !(state.ownedSkins || []).includes(skin.id)) {
        if (!state.skinOffers.some((offer) => offer.skinId === skin.id)) {
          state.skinOffers.push({ skinId: skin.id, staffId: person.id, shopId: shop.id });
        }
      }
      log(state, `${person.name}: временный скин закончился`);
    }
  }
}

export function advanceRealtime(state, now = Date.now()) {
  if (!state?.shops) return;
  expireSkins(state, now);
  syncSubscriptionBuilds(state, now);
  for (const shop of state.shops) {
    migrateShop(shop);
    if (shop.boostUntil && shop.boostUntil <= now) {
      shop.boostUntil = 0;
      shop.boostMul = 1;
    }
    for (const build of shop.builds) {
      let guard = 0;
      while (!build.done && build.readyAt <= now && guard < 20) {
        guard += 1;
        applyUpgradeLevel(state, shop, build.track);
        if ((build.queued || 0) > 0 && upgradeLevel(shop, build.track) < UPGRADE_MAX) {
          build.queued -= 1;
          const sec = buildSeconds(state, upgradeLevel(shop, build.track), build.readyAt);
          build.durationSec = sec;
          build.startedAt = build.readyAt;
          build.readyAt += sec * 1000;
          build.subBoost = subscriptionActive(state, build.startedAt);
        } else {
          build.done = true;
        }
      }
    }
    shop.builds = shop.builds.filter((build) => !build.done);
  }
}

function prizeWeightSum() {
  return LOOTBOX.prizes.reduce((sum, prize) => sum + prize.weight, 0);
}

function rollPrize(state) {
  let roll = state.rng() * prizeWeightSum();
  for (const prize of LOOTBOX.prizes) {
    roll -= prize.weight;
    if (roll <= 0) return prize;
  }
  return LOOTBOX.prizes[0];
}

function grantTempSkin(state, paid, seconds, now) {
  const pool = SKINS.filter((skin) => Boolean(skin.paid) === Boolean(paid) && skin.id !== "bandana" && !skin.subscription);
  const skin = pool[Math.floor(state.rng() * pool.length)] || SKINS[1];
  const shop = currentShop(state);
  const person = shop.staff.find((p) => p.role === "owner") || shop.staff[0];
  if (!person) return { skin, seconds };
  if (!person.skinUntil) person.skinPrev = person.skinId || "bandana";
  person.skinId = skin.id;
  person.skinUntil = Math.max(person.skinUntil || 0, now) + seconds * 1000;
  person.skinTrial = Boolean(paid);
  return { skin, seconds };
}

function applyPrize(state, prize, now) {
  if (prize.kind === "ads-temp") {
    state.adsFreeUntil = Math.max(state.adsFreeUntil || 0, now) + prize.seconds * 1000;
    return prize.name;
  }
  if (prize.kind === "cash") {
    state.money += prize.amount;
    state.stats.earned += prize.amount;
    noteCash(state, "other", prize.amount, `${prize.name}: +${prize.amount} ₽`);
    return `${prize.name}: +${prize.amount} ₽`;
  }
  if (prize.kind === "boost") {
    const shop = currentShop(state);
    shop.boostUntil = Math.max(shop.boostUntil || 0, now) + prize.seconds * 1000;
    shop.boostMul = prize.mul;
    return prize.name;
  }
  if (prize.kind === "rent") {
    addRentedMaster(state, currentShop(state), prize.seconds, now);
    return prize.name;
  }
  if (prize.kind === "skin-temp" || prize.kind === "skin-trial") {
    const options = prize.seconds;
    const seconds = options[Math.floor(state.rng() * options.length)];
    const got = grantTempSkin(state, prize.kind === "skin-trial", seconds, now);
    return `${got.skin.name} на ${Math.round(seconds / 3600)} ч`;
  }
  return prize.name;
}

export function openLootbox(state, now = Date.now()) {
  attachRng(state);
  advanceRealtime(state, now);
  const paid = (state.lootCredits || 0) > 0
    ? { ok: true }
    : checkout(LOOTBOX.id, {
      charge(amount) {
        if (state.money < amount) return { ok: false, reason: "Не хватает денег" };
        state.money -= amount;
        state.stats.spent += amount;
        noteCash(state, "other", -amount, `Ящик: −${amount} ₽`);
        return { ok: true };
      },
    });
  if (!paid.ok) return paid;
  if ((state.lootCredits || 0) > 0) state.lootCredits -= 1;
  state.lootOpens = (state.lootOpens || 0) + 1;
  const prize = rollPrize(state);
  const text = applyPrize(state, prize, now);
  state.lastLoot = { prizeId: prize.id, kind: prize.kind, text, at: now };
  log(state, `Ящик Крысавто: ${text}`);
  return { ok: true, prize, text };
}

export function buySkin(state, skinId) {
  const skin = skinById(skinId);
  if (!skin?.paid || skin.subscription) return { ok: false, reason: "Этот скин не продаётся" };
  if ((state.ownedSkins || []).includes(skin.id)) return { ok: false, reason: "Скин уже куплен" };
  const product = productById("skin-" + skin.id);
  if (!product) return { ok: false, reason: "Нет такого товара" };
  const paid = checkout(product.id, {
    charge(amount) {
      if (state.money < amount) return { ok: false, reason: "Не хватает денег" };
      state.money -= amount;
      state.stats.spent += amount;
      noteCash(state, "other", -amount, `Скин: −${amount} ₽`);
      return { ok: true };
    },
  });
  if (!paid.ok) return paid;
  if (!state.ownedSkins) state.ownedSkins = ["bandana"];
  state.ownedSkins.push(skin.id);
  state.skinOffers = (state.skinOffers || []).filter((offer) => offer.skinId !== skin.id);
  log(state, `Куплен скин «${skin.name}»`);
  return { ok: true };
}

export function equipSkin(state, staffId, skinId, now = Date.now()) {
  advanceRealtime(state, now);
  const shop = state.shops.find((s) => s.staff.some((p) => p.id === staffId)) || currentShop(state);
  const person = shop?.staff.find((p) => p.id === staffId);
  const skin = skinById(skinId);
  if (!person || !skin) return { ok: false, reason: "Некого одевать" };
  const owned = skin.paid ? (state.ownedSkins || []).includes(skin.id) : skinUnlocked(state, skin);
  const trial = person.skinId === skin.id && person.skinUntil > now;
  if (!owned && !trial) return { ok: false, reason: "Скин ещё закрыт" };
  person.skinId = skin.id;
  if (owned) {
    person.skinUntil = 0;
    person.skinTrial = false;
    person.skinPrev = null;
  }
  return { ok: true };
}

export function dismissSkinOffer(state, skinId) {
  state.skinOffers = (state.skinOffers || []).filter((offer) => offer.skinId !== skinId);
  return { ok: true };
}

export function shortenUpgrade(state, shopId, track, now = Date.now()) {
  if (!adsUnlocked(state, now)) return { ok: false, reason: "Реклама откроется после 40 минут игры" };
  const last = state.adShortenAt || 0;
  if (last && now - last < AD_SHORTEN_COOLDOWN_SEC * 1000) return { ok: false, reason: "Сокращение будет доступно позже" };
  const shop = shopById(state, shopId);
  const build = shop && buildOf(shop, track);
  if (!build) return { ok: false, reason: "Сейчас ничего не строится" };
  const left = Math.max(0, build.readyAt - now);
  build.readyAt = now + Math.round(left * 0.5);
  state.adShortenAt = now;
  advanceRealtime(state, now);
  log(state, `${shop.name}: срок улучшения сокращён`);
  return { ok: true };
}

export function lootChances() {
  const total = prizeWeightSum();
  return LOOTBOX.prizes.map((prize) => ({ ...prize, chance: prize.weight / total }));
}

/** Один новогодний подарок за сезон. Деньги небольшие, без бустеров. */
export function claimHolidayGift(state, now = new Date()) {
  if (!state || !holidayActive(now)) return { ok: false };
  const season = holidaySeason(now);
  if (state.nyGiftSeason === season) return { ok: false };
  state.nyGiftSeason = season;
  state.money += HOLIDAY_GIFT;
  state.stats.earned = (state.stats.earned || 0) + HOLIDAY_GIFT;
  noteCash(state, "other", HOLIDAY_GIFT, `Новогодний подарок: +${HOLIDAY_GIFT} ₽`);
  state.comment = "С Новым годом. В кассе небольшой подарок, без ускорений.";
  return { ok: true, amount: HOLIDAY_GIFT, text: `Новогодний подарок: +${HOLIDAY_GIFT} ₽` };
}

export function serialize(state) {
  state.savedAt = Date.now();
  const copy = { ...state };
  delete copy.rng;
  return JSON.stringify(copy);
}

export function deserialize(raw) {
  const state = typeof raw === "string" ? JSON.parse(raw) : raw;
  attachRng(state);
  if (!state.blockedSupplierUntil) state.blockedSupplierUntil = {};
  if (!state.candidates) state.candidates = [];
  if (!state.reviews) state.reviews = [];
  if (state.campaign === undefined) state.campaign = null;
  if (!state.priceLevel) state.priceLevel = 1;
  if (!state.rivals) state.rivals = makeRivals();
  if (state.poach === undefined) state.poach = null;
  if (state.customerLoss === undefined) state.customerLoss = null;
  if (state.dayOpenMoney == null) state.dayOpenMoney = state.money;
  for (const shop of state.shops || []) {
    if (shop.isHome) shop.name = "Крысавто";
    for (const person of shop.staff || []) {
      ensureWorker(person);
      if (person.role === "owner" || person.name === "Крыс") person.name = "Рэджи";
    }
  }
  alignStaffNames(state);
  for (const review of state.reviews || []) {
    if (review.worker === "Крыс") review.worker = "Рэджи";
  }
  if (state.activePlaySec == null) {
    state.activePlaySec = (state.day > 1 || (state.stats?.jobsDone || 0) > 0) ? ADS_UNLOCK_ACTIVE_SEC : 0;
  }
  if ((state.adsPace || 1) < 2) {
    if ((state.activePlaySec || 0) >= ADS_UNLOCK_LEGACY_SEC) {
      state.activePlaySec = Math.max(state.activePlaySec || 0, ADS_UNLOCK_ACTIVE_SEC);
    }
    state.adsPace = 2;
  }
  if (!state.rushCandidates) state.rushCandidates = [];
  if (state.adRentAt == null) state.adRentAt = 0;
  if (state.adsRemovedForever) {
    state.adsRemovedForever = false;
    state.adsFreeUntil = Math.max(state.adsFreeUntil || 0, Date.now() + ADS_MONTH_SEC * 1000);
  } else if (state.adsRemovedForever == null) {
    state.adsRemovedForever = false;
  }
  if (state.adsFreeUntil == null) state.adsFreeUntil = 0;
  if (!state.ownedSkins) state.ownedSkins = ["bandana"];
  if (!state.skinOffers) state.skinOffers = [];
  if (state.lootPity == null) state.lootPity = 0;
  if (state.introDone == null) state.introDone = Boolean(state.tutorialDone);
  if (!state.guideSeen) state.guideSeen = state.tutorialDone ? ["legacy"] : [];
  if (state.lootCredits == null) state.lootCredits = 0;
  if (state.shopUnlocked == null) {
    state.shopUnlocked = adsUnlocked(state) || shopWasUsed(state);
  }
  if (state.firstAdSeen == null) state.firstAdSeen = Boolean(state.shopUnlocked);
  if (state.subscriptionUntil == null) state.subscriptionUntil = 0;
  if (state.subscriptionSkinUntil == null) state.subscriptionSkinUntil = 0;
  if (state.subscriptionTest == null) state.subscriptionTest = false;
  ensureCash(state);
  migrateLearn(state);
  settleDistrictTutorial(state);
  for (const shop of state.shops || []) {
    for (const job of shop.jobs || []) {
      if (job.status === "working" && job.onBay == null) job.onBay = true;
    }
  }
  if (state.referralStarterApplied == null) state.referralStarterApplied = false;
  if (!state.referralClaimed) state.referralClaimed = [];
  if (state.catNextDay == null) state.catNextDay = state.day + 3;
  if (!state.catNotices) state.catNotices = [];
  if (state.catLine == null) state.catLine = -1;
  if (state.catDealLine == null) state.catDealLine = -1;
  if (state.fineOffer === undefined) state.fineOffer = null;
  if (state.fineNextAt == null) state.fineNextAt = 0;
  if (state.fineAdDay == null) state.fineAdDay = 0;
  if (state.fineAdCount == null) state.fineAdCount = 0;
  state.speed = 1;
  for (const shop of state.shops || []) {
    migrateShop(shop);
    maybeGrantFreeHelper(state, shop);
  }
  if ((state.repairPace || 1) < 4) {
    for (const shop of state.shops || []) {
      for (const job of shop.jobs || []) {
        const frac = job.need > 0 ? Math.min(1, (job.progress || 0) / job.need) : 0;
        if (job.status === "working" && job.need > 0) {
          const mech = (shop.staff || []).find((person) => person.id === job.mechanicId);
          const next = mech ? jobNeed(state, job, mech, shop) : workSeconds(job.jobId, { tierId: "common", speed: 1, level: 1 }, job.tierId, shop);
          job.need = next;
          job.progress = Math.min(next, frac * next);
        }
      }
    }
    state.repairPace = 4;
  }
  if ((state.repairPace || 1) < 3) {
    for (const shop of state.shops || []) {
      for (const job of shop.jobs || []) {
        const frac = job.need > 0 ? Math.min(1, (job.progress || 0) / job.need) : 0;
        if (job.status === "working" && job.need > 0) {
          const mech = (shop.staff || []).find((person) => person.id === job.mechanicId);
          const next = mech ? jobNeed(state, job, mech, shop) : workSeconds(job.jobId, { tierId: "common", speed: 1, level: 1 }, job.tierId, shop);
          job.need = next;
          job.progress = Math.min(next, frac * next);
          job.repairElapsed = job.repairElapsed || 0;
          job.payScaled = true;
        }
        if (job.status === "queued" || job.status === "waiting_parts") {
          job.patience = QUEUED_PATIENCE_SEC;
          job.wait = 0;
        }
      }
    }
    for (const offer of state.offers || []) {
      offer.patience = 240;
      offer.wait = 0;
    }
    state.repairPace = 3;
  }
  if (!state.savedAt) state.savedAt = Date.now();
  if (typeof state.comment === "string") {
    state.comment = state.comment.replaceAll("Крыс", "Рэджи").replaceAll("к Персик Жмых", "к Персию").replaceAll("Персик Жмых", "Персий").replaceAll("Персиком Жмыхом", "Персием").replaceAll("Персика Жмыха", "Персия").replaceAll("Персику Жмыху", "Персию");
  }
  if (state.poach?.rival === "Персик Жмых") state.poach.rival = "Персий";
  for (const entry of state.log || []) {
    if (entry.text) {
      entry.text = entry.text.replaceAll("Крыс", "Рэджи").replaceAll("к Персик Жмых", "к Персию").replaceAll("Персик Жмых", "Персий").replaceAll("к Персий", "к Персию").replaceAll("Персиком Жмыхом", "Персием").replaceAll("Персика Жмыха", "Персия").replaceAll("Персику Жмыху", "Персию");
    }
  }
  refreshMarket(state, false);
  refreshOpenOffers(state);
  dropUnavailableOffers(state);
  if (state.comment === "Этот заказ нам пока не по зубам.") state.comment = COMMENTS.start;
  return state;
}

export function specialtyLabel(ids) {
  return (ids || []).map(specialtyName).join(", ");
}

export function snapshotDemand(state, shop) {
  return forecastDemand(shop.cityId, state.day, state.event);
}

export function shopAlerts(state, shop) {
  const alerts = [];
  if (freeSlots(shop, state.deliveries) < 6) alerts.push("Склад почти полон");
  if ((shop.inventory.oil || 0) < 4 || (shop.inventory.filter || 0) < 2) alerts.push("Мало масла или фильтров");
  if (shop.jobs.some((j) => j.status === "waiting_parts")) alerts.push("Ремонт ждёт детали");
  if (!shop.isHome && !shop.staff.some((s) => s.role === "manager")) alerts.push("Нет управляющего");
  return alerts;
}

export function canAccept(shop, offer) {
  return hasEquipment(shop, offer.jobId);
}

export function offerHint(shop, offer) {
  if (!hasEquipment(shop, offer.jobId)) return "Нужно оборудование";
  const tier = WORKER_TIERS.find((t) => t.id === (offer.tierId || "common"));
  const able = shop.staff.some((s) => (s.role === "owner" || s.role === "mechanic") && canRepairVehicle(s, offer.tierId));
  const miss = missingOfferParts(shop, offer.jobId, offer.tierId);
  const ids = Object.keys(miss);
  const tierText = `класс ${tier?.name || "Обычный"}`;
  if (!able) return `${tierText}. Нужен свободный мастер`;
  if (!ids.length) return `${tierText}. Детали на складе. Мастер любого разряда справится, высокий разряд быстрее`;
  return `${tierText}. Не хватает: ` + ids.map((id) => PARTS[id].name + ", " + miss[id] + " шт.").join(", ");
}

export function unlockedForShop(shop) {
  return PART_IDS.filter((id) => canStorePart(shop.storageLevel, id, shop));
}

export { CITY_IDS, dailyCosts, freeSlots, storageOf };
