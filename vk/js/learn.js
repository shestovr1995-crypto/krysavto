/** Постепенное открытие механик. Одна новая механика за шаг, старые сохранения открыты целиком. */

export const LEARN_STEPS = [
  { id: "accept", feature: null, goal: "Примите первый заказ: нажмите машину во дворе.", target: "offer" },
  { id: "earn", feature: null, goal: "Дождитесь конца ремонта и оплаты.", target: "bay" },
  { id: "cash", feature: "cash", goal: "Откройте кассу: нажмите баланс или кнопку «Касса».", target: "cash" },
  { id: "upgrade", feature: "build", goal: "Купите первое улучшение: нажмите «Стеллаж» внизу.", target: "build" },
  { id: "store", feature: "store", goal: "Закажите шины: стеллаж, поставщик, количество, «Заказать».", target: "store" },
  { id: "jobs", feature: "jobs", goal: "Нажмите стойку в гараже: там новые работы.", target: "counter" },
  { id: "rest", feature: "rest", goal: "Постройте комнату отдыха.", target: "rest" },
  { id: "hire", feature: "hire", goal: "Откройте найм.", target: "hire" },
  { id: "world", feature: "world", goal: "Откройте карту «Мир».", target: "world" },
  { id: "friends", feature: "friends", goal: "Откройте раздел «Друзья».", target: "friends" },
  { id: "shop", feature: "shop", goal: "Откройте магазин.", target: "shop" },
];

const ALL_FEATURES = ["cash", "build", "store", "jobs", "rest", "hire", "world", "friends", "shop", "demand", "net", "buy"];

export function learnDone(state) {
  return Boolean(state?.learnDone);
}

export function featureOpen(state, feature) {
  if (!feature || feature === "floor") return true;
  if (!state || state.learnDone || (state.shops || []).length > 1) {
    if (feature === "shop" || feature === "friends") return Boolean(state?.shopUnlocked);
    return true;
  }
  const open = new Set(state.learnOpen || []);
  if (feature === "shop" || feature === "friends") return open.has(feature) && Boolean(state.shopUnlocked);
  if (feature === "buy" || feature === "demand" || feature === "net") return false;
  return open.has(feature);
}

export function currentLearn(state) {
  if (!state || state.learnDone || !state.tutorialDone || (state.shops || []).length > 1) return null;
  return LEARN_STEPS[state.learnStep || 0] || null;
}

export function learnGoal(state) {
  const step = currentLearn(state);
  if (!step) return "";
  if (step.id === "shop" && !state.shopUnlocked) return "Рэджи: магазин откроется после первой рекламы.";
  if (step.id === "friends" && !state.shopUnlocked) return "Рэджи: друзья откроются после первой рекламы.";
  if (step.id === "earn" && state.paused) return "Рэджи: нажмите 1× — ремонт пойдёт сам.";
  return "Рэджи: " + step.goal;
}

function stepReady(state, step) {
  const shop = state.shops?.[0];
  if (!step || !shop) return false;
  if (step.id === "accept") return (shop.jobs || []).length > 0 || (state.stats?.jobsDone || 0) > 0;
  if (step.id === "earn") return (state.stats?.jobsDone || 0) >= 1;
  if (step.id === "cash") return Boolean(state.learnFlags?.cash);
  if (step.id === "upgrade") {
    const levels = Object.values(shop.upgrades || {}).some((level) => level > 0);
    return levels || (shop.builds || []).length > 0;
  }
  if (step.id === "store") return Boolean(state.learnFlags?.store);
  if (step.id === "jobs") return Boolean(state.learnFlags?.jobs);
  if (step.id === "rest") return (shop.upgrades?.rest || 0) >= 1;
  if (step.id === "hire") return Boolean(state.learnFlags?.hire);
  if (step.id === "world") return Boolean(state.learnFlags?.world);
  if (step.id === "friends") return Boolean(state.learnFlags?.friends);
  if (step.id === "shop") return Boolean(state.shopUnlocked) && Boolean(state.learnFlags?.shop);
  return false;
}

export function noteLearn(state, flag) {
  if (!state || state.learnDone) return;
  if (!state.learnFlags) state.learnFlags = {};
  state.learnFlags[flag] = true;
  advanceLearn(state);
}

export function advanceLearn(state) {
  if (!state || state.learnDone) return null;
  if (!state.learnOpen) state.learnOpen = [];
  if (!state.learnFlags) state.learnFlags = {};
  let guard = 0;
  while (guard < LEARN_STEPS.length) {
    guard += 1;
    const step = LEARN_STEPS[state.learnStep || 0];
    if (!step) {
      state.learnDone = true;
      state.learnOpen = [...ALL_FEATURES];
      return null;
    }
    if (step.feature && !state.learnOpen.includes(step.feature)) state.learnOpen.push(step.feature);
    if ((step.id === "shop" || step.id === "friends") && !state.shopUnlocked) return step;
    if (!stepReady(state, step)) return step;
    state.learnStep = (state.learnStep || 0) + 1;
  }
  state.learnDone = true;
  state.learnOpen = [...ALL_FEATURES];
  return null;
}

export function settleDistrictTutorial(state) {
  if (!state || (state.shops || []).length < 2) return false;
  const started = Boolean(state.learnDone || state.tutorialDone || (state.stats?.jobsDone || 0) > 0 || (state.day || 1) > 1 || (state.learnStep || 0) > 0);
  if (!started) return false;
  state.introDone = true;
  state.tutorialDone = true;
  const seen = new Set(state.guideSeen || []);
  seen.delete("legacy");
  for (const id of ["upgrades", "storage", "shop", "oil", "lift", "diag", "rest", "free-helper", "hire", "rent", "skins", "loot", "world", "persiy", "referral", "ads"]) seen.add(id);
  state.guideSeen = [...seen];
  return true;
}

export function migrateLearn(state) {
  if (state.learnDone == null) {
    const fresh = !state.tutorialDone && (state.stats?.jobsDone || 0) === 0 && (state.day || 1) <= 1;
    state.learnDone = !fresh;
  }
  if (!state.learnDone && state.learnRev !== 2) {
    if ((state.learnStep || 0) >= 2) state.learnStep = (state.learnStep || 0) + 1;
    state.learnRev = 2;
  }
  if (state.learnDone) {
    state.learnOpen = [...ALL_FEATURES];
    state.learnStep = LEARN_STEPS.length;
  } else {
    if (state.learnStep == null) state.learnStep = 0;
    if (!state.learnOpen) state.learnOpen = [];
    if (!state.learnFlags) state.learnFlags = {};
    if ((state.learnStep || 0) >= 3 && !state.learnOpen.includes("cash")) state.learnOpen.push("cash");
    advanceLearn(state);
  }
}
