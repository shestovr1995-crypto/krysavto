import {
  AD_CAMPAIGNS,
  CAT_RIVAL,
  CITIES,
  CITY_IDS,
  DISTRICT_LOOK,
  EQUIPMENT,
  INTRO,
  LOOTBOX,
  REFERRAL,
  JOBS,
  PARTS,
  PART_IDS,
  WAGE_MUL,
  PRICE_LEVELS,
  SEASON_NAMES,
  SUPPLIERS,
  WORKER_TIERS,
} from "./catalog.js?v=20270101i";
import {
  averageRating,
  canStorePart,
  partOpenReason,
  cityUnlocked,
  dailyCosts,
  formatClock,
  formatMoney,
  freeSlots,
  inventorySlots,
  orderCost,
  orderSlots,
  partPrice,
  reputationProgress,
  seasonOf,
  storageOf,
  supplierUnlocked,
  wholesaleDiscount,
  estimateRepairMinutes,
  formatDuration,
  rankSpeedMul,
  xpToNext,
  missingOfferParts,
  freeStock,
  stockOf,
  stockTone,
  partsNeed,
} from "./economy.js?v=20270101i";
import { jobIcon, partIcon } from "./icons.js?v=20270101i";
import { donationsEnabled, listProducts, SUBSCRIPTION, testPurchasesEnabled } from "./purchases.js?v=20270101i";
import { platform } from "./platform.js?v=20270101i";
import { localizeTree, t, tf } from "./i18n.js?v=20270101i";
import { holidayActive } from "./holiday.js?v=20270101i";
import { advanceLearn, currentLearn, featureOpen, learnGoal, noteLearn } from "./learn.js?v=20270101i";
import { SKINS, activeSkin, bonusText, skinPreview, skinUnlocked, unlockHint } from "./skins.js?v=20270101i";
import { UPGRADE_IDS, UPGRADE_TRACKS, garageStage, mechanicCap, masterSlotsUsed, trackEffectText, upgradeCost, upgradeLevel, upgradeSeconds } from "./upgrades.js?v=20270101i";
import { guideById, markGuide, nextGuide } from "./guide.js?v=20270101i";
import { applyInviteCode, rankNameDraft, referralView, saveRankName } from "./referral.js?v=20270101i";
import { musicEnabled } from "./music.js?v=20270101i";
import {
  acceptOffer,
  adRentReady,
  adsUnlocked,
  assignJob,
  buildSeconds,
  deliveryLeftSec,
  bayPrice,
  bonusStaff,
  advanceRealtime,
  buyBay,
  buyEquipment,
  buyFineOffer,
  buySkin,
  buyUpgrade,
  cashView,
  canAccept,
  dismissSkinOffer,
  equipSkin,
  cityMarket,
  currentShop,
  ensureRushCandidates,
  fineAdLeft,
  fineOfferLeftMs,
  fireStaff,
  freeBayCount,
  hireBlockReason,
  hireCandidate,
  hireRushMaster,
  lootChances,
  maxAffordable,
  moveStaff,
  openLootbox,
  offerHint,
  openBranch,
  placeOrder,
  refuseFineOffer,
  praiseStaff,
  quickRestock,
  raiseStaff,
  rejectOffer,
  rentLegendary,
  repairRisksLate,
  retainWorker,
  selectShop,
  setPriceLevel,
  shopAlerts,
  shopAvailable,
  shortenUpgrade,
  subscriptionView,
  snapshotDemand,
  specialtyLabel,
  staffMoodText,
  staffStatus,
  startCampaign,
  talkToStaff,
  trainStaff,
  upgradeQuote,
  upgradeStorage,
} from "./sim.js?v=20270101i";
import { ratSvg } from "./art.js?v=20270101i";
import { createScene } from "./scene.js?v=20270101i";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

const TABS = [
  { id: "floor", label: "Цех" },
  { id: "store", label: "Склад" },
  { id: "counter", label: "Стойка" },
  { id: "buy", label: "Закуп" },
  { id: "hire", label: "Найм" },
  { id: "demand", label: "Спрос" },
  { id: "net", label: "Сеть" },
];

export function createUi(root, handlers) {
  const view = root.querySelector("#view");
  const overlay = root.querySelector("#overlay");
  const overlayBody = root.querySelector("#overlay-body");
  const overlayTitle = root.querySelector("#overlay-title");
  const nav = root.querySelector("#nav");
  const stats = root.querySelector("#stats");
  const comment = root.querySelector("#comment");
  const clock = root.querySelector("#clock");
  const eventBox = root.querySelector("#event");
  const toastEl = root.querySelector("#toast");
  const modal = root.querySelector("#modal");
  root.querySelector("#portrait").innerHTML = ratSvg(48);

  let tab = "floor";
  let panel = null;
  let staffOpen = null;
  const scene = createScene(root.querySelector("#scene"), (hit, id) => handlers.onScene(hit, id));
  const buildbar = root.querySelector("#buildbar");
  let buildKind = null;
  let focusPart = "";
  let menuOpen = false;
  let poachLater = "";
  let adLater = false;
  const stockPrev = {};
  const stockFlash = {};
  let cart = emptyCart();
  let supplierId = "vint";
  let defer = false;
  let storeSupplierPicked = false;
  let storeHtml = "";
  let checkoutHtml = "";
  let coachScrollKey = "";
  let toastTimer = 0;
  let resumeId = null;
  let hireShopId = null;
  let introStep = 0;
  let introReplay = false;
  let guideStep = 0;
  let guideId = null;
  let referralDraft = "";
  let coachState = null;
  let openOfferId = null;

  function paintNav(state) {
    const tabs = TABS.filter((item) => {
      if (item.id === "floor") return true;
      if (item.id === "buy" || item.id === "demand" || item.id === "net") return Boolean(state.learnDone);
      if (item.id === "counter") return featureOpen(state, "jobs");
      return featureOpen(state, item.id);
    });
    nav.innerHTML = tabs.map((t) => `<button class="tab" data-tab="${t.id}">${t.label}</button>`).join("");
  }
  nav.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tab]");
    if (!btn) return;
    tab = btn.dataset.tab;
    panel = tab === "floor" ? null : tab;
    overlayBody.scrollTop = 0;
    handlers.onRender();
  });

  root.querySelector(".toolbar").addEventListener("click", (e) => {
    const menu = e.target.closest("[data-act='menu']");
    if (menu) {
      handlers.onAction("menu");
      return;
    }
    const world = e.target.closest("[data-act='world']");
    if (world) {
      panel = "world";
      overlayBody.scrollTop = 0;
      handlers.onRender();
      return;
    }
    const friends = e.target.closest("[data-act='friends']");
    if (friends) {
      if (friends.hidden) return;
      panel = "friends";
      overlayBody.scrollTop = 0;
      handlers.onRender();
      return;
    }
    const shopBtn = e.target.closest("[data-act='shop']");
    if (shopBtn) {
      if (shopBtn.hidden) return;
      panel = "shop";
      overlayBody.scrollTop = 0;
      handlers.onRender();
      return;
    }
    const hireBtn = e.target.closest("[data-act='hire']");
    if (hireBtn) {
      panel = "hire";
      overlayBody.scrollTop = 0;
      handlers.onRender();
      return;
    }
    const cashBtn = e.target.closest("[data-act='cash']");
    if (cashBtn) {
      handlers.onAction("cash");
      return;
    }
    const adsBtn = e.target.closest("[data-act='ad']");
    if (adsBtn) {
      if (adsBtn.hidden) return;
      handlers.onAction("ad");
      return;
    }
    const btn = e.target.closest("[data-speed]");
    if (!btn) return;
    handlers.onSpeed(Number(btn.dataset.speed));
  });

  buildbar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-build]");
    if (!btn) return;
    buildKind = buildKind === btn.dataset.build ? null : btn.dataset.build;
    scene.setBuild(buildKind);
    handlers.onRender();
  });

  root.querySelector(".top").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act='cash']");
    if (!btn) return;
    handlers.onAction("cash");
  });

  bindAct(overlayBody);
  bindAct(overlay, (btn) => overlayBody.contains(btn));
  root.querySelector("#fine-deal")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    handlers.onAction(btn.dataset.act, btn.dataset.id, btn.dataset);
  });

  root.querySelector("#stock")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    handlers.onAction(btn.dataset.act, btn.dataset.id, btn.dataset);
  });

  function bindAct(el, skip) {
    let start = null;
    let skipClick = false;
    el.addEventListener("pointerdown", (e) => {
      skipClick = false;
      start = { x: e.clientX, y: e.clientY };
    });
    const fire = (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn || btn.disabled || !btn.isConnected) return;
      if (skip?.(btn)) return;
      handlers.onAction(btn.dataset.act, btn.dataset.id, btn.dataset);
    };
    el.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 16) return;
      const btn = e.target.closest("[data-act]");
      if (!btn || btn.disabled || !btn.isConnected) return;
      if (skip?.(btn)) return;
      skipClick = true;
      fire(e);
    });
    el.addEventListener("pointercancel", () => {
      start = null;
    });
    el.addEventListener("click", (e) => {
      if (skipClick) {
        skipClick = false;
        return;
      }
      fire(e);
    });
  }

  function tireSupplierId(state) {
    const open = Object.values(SUPPLIERS).filter((item) => supplierUnlocked(state.reputation, item.id) && item.parts.includes("tires"));
    return open.find((item) => item.id === "vint")?.id || open[0]?.id || "vint";
  }

  function supplierPriceText(item) {
    const pct = Math.round((item.priceMul - 1) * 100);
    if (pct === 0) return t("как на рынке");
    if (pct < 0) return tf("дешевле рынка на {n}%", { n: Math.abs(pct) });
    return tf("дороже рынка на {n}%", { n: pct });
  }

  function dayWord(days) {
    const n = Math.abs(Number(days) || 0);
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} день`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} дня`;
    return `${n} дней`;
  }

  function slotWord(count) {
    const n = Math.abs(Math.round(Number(count) || 0));
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} место`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} места`;
    return `${n} мест`;
  }

  function emptyCart() {
    const c = {};
    for (const id of PART_IDS) c[id] = 0;
    return c;
  }

  function toast(text) {
    toastEl.hidden = false;
    toastEl.classList.toggle("over-modal", !modal.hidden);
    toastEl.textContent = text;
    localizeTree(toastEl);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2200);
  }

  function showModal(html) {
    modal.hidden = false;
    const next = `<div class="sheet">${html}</div>`;
    if (modal.dataset.html !== next) {
      const prev = modal.querySelector(".sheet");
      const prevBody = modal.querySelector(".resume-body");
      const top = prev ? prev.scrollTop : 0;
      const bodyTop = prevBody ? prevBody.scrollTop : 0;
      modal.innerHTML = next;
      modal.dataset.html = next;
      const sheet = modal.querySelector(".sheet");
      if (sheet) sheet.scrollTop = top;
      const body = modal.querySelector(".resume-body");
      if (body) body.scrollTop = bodyTop;
    }
    localizeTree(modal);
  }

  function hideModal() {
    staffOpen = null;
    openOfferId = null;
    menuOpen = false;
    modal.hidden = true;
    modal.innerHTML = "";
    modal.dataset.html = "";
  }

  function handleBack() {
    const exit = root.querySelector("#exit-screen");
    if (exit && !exit.hidden) {
      root.querySelector("[data-act='resume-game']")?.click();
      return true;
    }
    const ad = root.querySelector("#ad-stub");
    if (ad && !ad.hidden) {
      ad.querySelector("[data-ad-cancel]")?.click();
      return true;
    }
    if (!modal.hidden) {
      if (modal.querySelector("[data-act='intro-skip'], [data-act='intro-next']")) return true;
      const closer = modal.querySelector("[data-act='close-resume'], [data-act='menu-continue'], [data-act='cancel-new'], [data-act='ad-later'], [data-act='poach-later'], [data-act='guide-skip'], [data-act='summary'], [data-act='dismiss-skin'], [data-act='cat-notice']");
      if (closer) closer.click();
      else hideModal();
      resumeId = null;
      return true;
    }
    if (panel) {
      panel = null;
      tab = "floor";
      return "redraw";
    }
    return false;
  }

  function offerActions(state, shop, offer) {
    const miss = missingOfferParts(shop, offer.jobId, offer.tierId);
    const lack = Object.keys(miss).length > 0;
    const accept = lack
      ? `<button class="btn primary" data-act="order-parts" data-id="${offer.id}">Заказать детали на складе</button>`
      : `<button class="btn good" data-act="accept" data-id="${offer.id}" ${canAccept(shop, offer) ? "" : "disabled"}>Принять</button>`;
    return `${accept}<button class="btn danger" data-act="reject" data-id="${offer.id}">Отказать</button>`;
  }

  root.querySelector("#exit-screen")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    handlers.onAction(btn.dataset.act, btn.dataset.id, btn.dataset);
  });

  modal.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    handlers.onAction(btn.dataset.act, btn.dataset.id, btn.dataset);
  });

  function shopSwitch(state) {
    if (state.shops.length < 2) return "";
    return `<div class="shop-switch span-2">${state.shops
      .map((s) => `<button class="mini ${s.id === state.selectedShopId ? "speed on" : ""}" data-act="shop" data-id="${s.id}">${CITIES[s.cityId].name}</button>`)
      .join("")}</div>`;
  }

  function renderFloor(state) {
    const shop = currentShop(state);
    const offers = state.offers.filter((o) => o.shopId === shop.id);
    const alerts = shopAlerts(state, shop);
    const offerHtml = offers.length
      ? offers.map((o) => {
          const job = JOBS[o.jobId];
          const ok = canAccept(shop, o);
          return `<article class="card">
            <div class="job-title"><i class="job-mark">${jobIcon(o.jobId)}</i><div><b>${job.name}</b><div class="muted">${o.car} · ${o.kind || "легковая"} · <span class="tier-${o.tierId || "common"}">${(WORKER_TIERS.find((t) => t.id === (o.tierId || "common")) || WORKER_TIERS[0]).name}</span></div>${o.client ? `<div class="muted">${o.client}</div>` : ""}</div></div>
            <div class="row" style="margin-top:8px"><span>${formatMoney(o.pay)}</span><span class="tag">${leftText(Math.max(0, (o.patience || 0) - (o.wait || 0)))} на ответ</span></div>
            <div class="muted">Ремонт около ${leftText(estimateRepairMinutes(shop, o.jobId, o.tierId))}</div>
            <div class="muted">${stockLine(shop, o.jobId, o.tierId)}</div>
            <div class="muted">${offerHint(shop, o)}</div>
            ${lateOfferHtml(state, shop, o.jobId, o.tierId, null)}
            <div class="actions">
              <button class="btn good" data-act="accept" data-id="${o.id}" ${ok ? "" : "disabled"}>Принять</button>
              <button class="btn danger" data-act="reject" data-id="${o.id}">Отказать</button>
            </div>
          </article>`;
        }).join("")
      : `<div class="card"><p class="muted">Пока тихо. Новые машины появятся в течение дня.</p></div>`;

    const jobsHtml = shop.jobs.length
      ? shop.jobs.map((j) => {
          const job = JOBS[j.jobId];
          const pct = j.need ? Math.min(100, Math.round((j.progress / j.need) * 100)) : 0;
          const status = j.status === "working" ? "в работе" : j.status === "waiting_parts" ? "ждёт детали" : "в очереди";
          const cls = j.status === "waiting_parts" ? "bad" : j.status === "working" ? "ok" : "wait";
          const hands = shop.staff.filter((p) => p.role !== "manager");
          const assign = j.status !== "working"
            ? `<div class="actions">${hands.map((p) => `<button class="mini" data-act="assign" data-id="${j.id}" data-staff="${p.id}">${p.name.split(" ")[0]}</button>`).join("")}</div>`
            : `<div class="muted">Делает ${shop.staff.find((p) => p.id === j.mechanicId)?.name || "мастер"}</div>`;
          return `<article class="card">
            <div class="job-title"><i class="job-mark">${jobIcon(j.jobId)}</i><div><b>${job.name}</b><div class="muted">${j.car} · <span class="tier-${j.tierId || "common"}">${(WORKER_TIERS.find((t) => t.id === (j.tierId || "common")) || WORKER_TIERS[0]).name}</span></div></div></div>
            <div class="muted">${stockLine(shop, j.jobId, j.tierId, j)}</div>
            <div class="row" style="margin-top:8px"><span class="tag ${cls}">${status}</span><span>${formatMoney(j.pay)}</span></div>
            ${j.status === "working" ? `<div class="muted">осталось ${leftText((j.need || 0) - (j.progress || 0))} из ${leftText(j.need || 0)}</div><div class="bar"><span style="width:${pct}%"></span></div>` : `<div class="muted">Ремонт около ${leftText(estimateRepairMinutes(shop, j.jobId, j.tierId))} · клиент ждёт ${leftText(Math.max(0, (j.patience || 0) - (j.wait || 0)))}</div>`}
            ${lateOfferHtml(state, shop, j.jobId, j.tierId, j)}
            ${assign}
          </article>`;
        }).join("")
      : `<div class="card"><p class="muted">Посты свободны.</p></div>`;

    const rating = averageRating(state.reviews);
    const reviews = (state.reviews || []).slice(0, 4).map((r) => `<div class="review"><b>${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</b> ${r.text}<div class="muted">${r.car} · ${r.worker}</div></div>`).join("") || `<p class="muted">Отзывов пока нет.</p>`;
    const poach = state.poach ? poachCard(state) : "";
    return `${shopSwitch(state)}
      <section>
        ${poach}
        <div class="card">
          <div class="row"><h2>${shop.name}</h2><span class="tag">${shop.bays} пост.</span></div>
          <p class="muted">${CITIES[shop.cityId].name} · механиков: ${shop.staff.filter((s) => s.role !== "manager").length}</p>
          ${alerts.map((a) => `<div class="tag bad">${a}</div>`).join(" ")}
        </div>
        <h3>Входящие заказы</h3>
        ${offerHtml}
      </section>
      <section>
        <h3>В работе</h3>
        ${jobsHtml}
        <div class="card">
          <div class="row"><h3>Отзывы</h3><span>${rating.toFixed(1)} / 5</span></div>
          ${reviews}
        </div>
        <div class="card">
          <h3>Журнал</h3>
          ${state.log.slice(0, 6).map((l) => `<div class="muted">Д${l.day}: ${l.text}</div>`).join("")}
        </div>
      </section>`;
  }

  function leftMs(readyAt) {
    return Math.max(0, Math.ceil(((readyAt || 0) - Date.now()) / 1000));
  }

  function formatChance(chance) {
    const pct = (chance || 0) * 100;
    if (pct > 0 && pct < 0.1) return `${pct.toFixed(2).replace(".", ",")}%`;
    if (Math.abs(pct - Math.round(pct)) < 0.001) return `${Math.round(pct)}%`;
    return `${pct.toFixed(2).replace(".", ",")}%`;
  }

  function upgradeCard(state, shop, track) {
    const def = UPGRADE_TRACKS[track];
    const level = upgradeLevel(shop, track);
    const build = (shop.builds || []).find((b) => b.track === track);
    const cost = upgradeCost(track, level);
    const ten = upgradeQuote(shop, track, 10);
    const max = maxAffordable(state, shop, track);
    const nextMark = level < 100 ? (Math.floor(level / 10) + 1) * 10 : null;
    const timer = build
      ? `<div class="muted">Строится: ${formatDuration(leftMs(build.readyAt))}${build.queued ? ` · в очереди ещё ${build.queued}` : ""}</div>
         <div class="bar"><span style="width:${Math.min(100, Math.round((1 - leftMs(build.readyAt) / Math.max(1, build.durationSec)) * 100))}%"></span></div>
         ${platform.ads && adsUnlocked(state) ? `<button class="mini" data-act="shorten" data-id="${track}">Сократить за рекламу</button>` : ""}`
      : "";
    const buy = level >= 100 ? `<p class="muted">Максимум.</p>` : `<div class="actions">
      <button class="mini" data-act="upgrade" data-id="${track}" data-count="1">×1 · ${formatMoney(cost)}</button>
      <button class="mini" data-act="upgrade" data-id="${track}" data-count="10" ${ten.count ? "" : "disabled"}>×10 · ${formatMoney(ten.cost)}</button>
      <button class="mini" data-act="upgrade" data-id="${track}" data-count="max" ${max ? "" : "disabled"}>${tf("Макс {n}", { n: max || "" })}</button>
    </div>`;
    return `<article class="card upgrade-card">
      <div class="row"><b>${def.name}</b><span>${level}/100</span></div>
      <div class="muted">${def.hint}. Сейчас: ${trackEffectText(shop, track)}. Следующий срок ${formatDuration(buildSeconds(state, level))}.</div>
      ${nextMark ? `<div class="muted">Веха на ${nextMark} ур.</div>` : ""}
      ${timer}${buy}
    </article>`;
  }

  function catPortrait() {
    return `<svg class="cat-portrait" viewBox="0 0 120 150" aria-hidden="true">
      <ellipse cx="60" cy="142" rx="28" ry="5" fill="rgba(0,0,0,.25)"/>
      <path d="M86 108c18 2 24 16 16 28" fill="none" stroke="#e08a3c" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="60" cy="104" rx="34" ry="30" fill="#e08a3c"/>
      <ellipse cx="60" cy="112" rx="20" ry="16" fill="#f0c27a"/>
      <ellipse cx="42" cy="128" rx="8" ry="6" fill="#e08a3c"/>
      <ellipse cx="78" cy="128" rx="8" ry="6" fill="#e08a3c"/>
      <circle cx="60" cy="58" r="28" fill="#e08a3c"/>
      <path d="M36 42 L40 14 L54 38 Z" fill="#e08a3c"/>
      <path d="M84 42 L80 14 L66 38 Z" fill="#e08a3c"/>
      <path d="M40 36 L43 22 L50 36 Z" fill="#f3b4a8"/>
      <path d="M80 36 L77 22 L70 36 Z" fill="#f3b4a8"/>
      <path d="M42 52c6-5 12-4 16 0" fill="none" stroke="#6a4030" stroke-width="2"/>
      <path d="M64 50c5-4 12-3 16 2" fill="none" stroke="#6a4030" stroke-width="2"/>
      <path d="M46 58h12" stroke="#1a1412" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M66 57h12" stroke="#1a1412" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="60" cy="66" rx="3.2" ry="2.2" fill="#c4493a"/>
      <path d="M50 74c6-3 14-3 20 1" fill="none" stroke="#6a4030" stroke-width="1.6"/>
      <path d="M38 78c-8 2-12 8-8 12" fill="none" stroke="#f0c27a" stroke-width="1.4"/>
      <path d="M82 78c8 2 12 8 8 12" fill="none" stroke="#f0c27a" stroke-width="1.4"/>
      ${holidayActive() ? `<path d="M36 88c10 12 38 12 48 0" fill="none" stroke="#c4332c" stroke-width="7" stroke-linecap="round"/><path d="M76 90c6 8 4 18-2 24" fill="none" stroke="#a82824" stroke-width="6" stroke-linecap="round"/>` : ""}
    </svg>`;
  }

  function catNoticeHtml(state) {
    const notices = state.catNotices || [];
    if (!notices.length) return "";
    const lines = notices.map((row) => `<p class="cat-line">«${row.line}»</p>`).join("");
    const left = notices.filter((row) => row.kind !== "deal").map((row) => row.name);
    const deals = notices.filter((row) => row.kind === "deal").map((row) => row.name);
    const who = [
      left.length ? (left.length > 1 ? `Ушли: ${left.join(", ")}` : `Ушёл: ${left[0]}`) : "",
      deals.length ? `Персий выкупил: ${deals.join(", ")}` : "",
    ].filter(Boolean).join(". ");
    return `<div class="cat-leave">${catPortrait()}<h2>Персий</h2><p><b>${who}</b></p>${lines}<button class="btn primary" data-act="cat-notice">Понятно</button></div>`;
  }

  function renderWorld(state) {
    const cards = CITY_IDS.map((id) => {
      const city = CITIES[id];
      const shop = state.shops.find((s) => s.cityId === id);
      const open = cityUnlocked(state.reputation, id);
      const here = shop && shop.id === state.selectedShopId;
      const need = open ? "" : `Нужна репутация и ${formatMoney(city.branchCost)}`;
      const action = shop
        ? `<button class="btn ${here ? "" : "primary"}" data-act="shop-go" data-id="${shop.id}">${here ? "Вы здесь" : "Перейти"}</button>`
        : `<button class="btn primary" data-act="branch" data-id="${id}" ${open ? "" : "disabled"}>Открыть · ${formatMoney(city.branchCost)}</button>`;
      return `<article class="card district-${id}">
        <div class="row"><b>${city.name}</b><span class="muted">${city.kind}</span></div>
        <p class="muted">${city.feature}</p>
        <p class="muted">Машины: ${city.cars}. ${city.back}</p>
        <p class="muted">${shop ? `Сервис работает, даже если вы в другом районе. Постов: ${shop.bays}.` : open ? "Район можно открыть." : need}</p>
        ${action}
      </article>`;
    }).join("");
    return `<section class="card span-2"><div class="row"><div><h2>Карта города</h2><p class="muted">Четыре района. В каждом свой сервис, люди и улучшения. Мастеров между районами не переводят.</p></div>${catPortrait()}</div>
      <p><b>${CAT_RIVAL.name}</b> · ${CAT_RIVAL.network}</p><p class="muted">${CAT_RIVAL.blurb}</p><p class="cat-line">«${holidayActive() ? "Снег вам к лицу. Жаль, порядок в гараже от этого не появляется." : "Крысиный гараж я, разумеется, уважаю. На расстоянии."}»</p></section>${cards}`;
  }

  function renderShop(state) {
    advanceRealtime(state);
    const sub = subscriptionView(state);
    const platformPay = platform.id === "yandex" || platform.id === "vk";
    const donations = donationsEnabled();
    const realPayOpen = donations && (testPurchasesEnabled() || platformPay);
    const testNote = !donations
      ? `<p class="muted">Донаты на этой площадке выключены.</p>`
      : testPurchasesEnabled()
      ? `<p class="muted">тестовый режим, деньги не списываются</p>`
      : platformPay
        ? `<p class="muted">Оплата проходит через магазин площадки.</p>`
        : `<p class="muted">Доступно в версии на Яндекс Играх</p>`;
    const subBtn = realPayOpen
      ? `<button class="btn primary" data-act="subscribe">${sub.active ? "Продлить" : "Включить подписку"} · ${SUBSCRIPTION.price} ₽</button>`
      : "";
    const subCard = donations ? `<section class="card span-2"><h2>Подписка · ${SUBSCRIPTION.price} ₽ в месяц</h2>
      <p>Без рекламы на 30 дней. Эпический скин «${sub.skinName}» с бонусами на 21 день. Постройка улучшений быстрее на 5%, пока подписка действует.</p>
      ${sub.active ? `<p>Подписка: осталось ${formatDuration(sub.buildLeft)}.</p>
      <p>Без рекламы: осталось ${formatDuration(sub.adsLeft)}.</p>
      <p>Скин: осталось ${formatDuration(sub.skinLeft)}.</p>
      <p>Ускорение постройки: осталось ${formatDuration(sub.buildLeft)}.</p>` : `<p class="muted">Подписка не активна.</p>`}
      ${sub.test ? `<p class="muted">тестовый режим, деньги не списываются</p>` : testNote}
      ${subBtn}</section>` : "";
    const chances = lootChances().map((p) => `<div class="row"><span>${p.name}</span><b>${formatChance(p.chance)}</b></div>`).join("");
    const freeLeft = Math.max(0, Math.ceil(((state.adsFreeUntil || 0) - Date.now()) / 1000));
    const adsLine = freeLeft ? `Без рекламы ещё ${formatDuration(freeLeft)}. Награды приходят сразу, лимиты частоты остаются.` : "";
    const loot = state.lastLoot ? `<p class="prize-reveal">Выпало: ${state.lastLoot.text}</p>` : "";
    const wearers = currentShop(state).staff.filter((p) => p.role !== "manager");
    const skins = SKINS.map((skin) => {
      const open = skin.subscription ? false : skin.paid ? (state.ownedSkins || []).includes(skin.id) : skinUnlocked(state, skin);
      const wearer = state.shops.flatMap((s) => s.staff).find((p) => p.skinId === skin.id);
      const left = wearer?.skinUntil ? formatDuration(Math.max(0, Math.ceil((wearer.skinUntil - Date.now()) / 1000))) : "";
      const trial = state.shops.flatMap((s) => s.staff).some((p) => p.skinId === skin.id && p.skinUntil > Date.now());
      return `<article class="card skin-card">${skinPreview(skin)}<b>${skin.name}</b><div class="muted">${skin.paid ? bonusText(skin) : "без бонуса"} · ${open || trial ? "открыт" : unlockHint(skin)}</div>
        ${left ? `<div class="muted">осталось ${left}</div>` : ""}
        <div class="actions">
          ${skin.paid && !skin.subscription && !open ? `<button class="mini" data-act="buy-skin" data-id="${skin.id}">Купить · ${formatMoney(skin.price)}</button>` : ""}
          ${open || trial ? wearers.map((p) => `<button class="mini" data-act="equip-skin" data-id="${skin.id}" data-staff="${p.id}">${p.name.split(" ")[0]}</button>`).join("") : ""}
        </div></article>`;
    }).join("");
    const staffPick = currentShop(state).staff.filter((p) => p.role !== "manager").map((p) => `<span class="muted">${p.name}: ${activeSkin(p).name}</span>`).join(" · ");
    return `${subCard}<section class="card span-2"><h2>Ящик</h2><p class="muted">Ящик Крысавто · ${formatMoney(LOOTBOX.price)}. Главный приз — без рекламы на 30 дней.</p>
      <div class="lootbox ${state.lastLoot ? "open" : ""}">▣</div>${loot}${adsLine ? `<p class="muted">${adsLine}</p>` : ""}
      <button class="btn primary" data-act="lootbox">Открыть</button>
      <h3>Шансы</h3>${chances}</section>
      <section class="card span-2"><h2>Скины</h2><p class="muted">${staffPick}</p><div class="skin-grid">${skins}</div></section>
      ${renderUpgrades(state)}`;
  }

  function renderUpgrades(state) {
    const shop = currentShop(state);
    return `<section class="span-2"><h2>Улучшения · ${shop.name}</h2>${UPGRADE_IDS.map((id) => upgradeCard(state, shop, id)).join("")}</section>`;
  }

  function deliveryBits(delivery) {
    return PART_IDS.filter((id) => delivery.items?.[id]).map((id) => `${PARTS[id].name} ×${delivery.items[id]}`).join(", ") || "пусто";
  }

  function deliveryProgress(state, delivery) {
    const left = deliveryLeftSec(state, delivery);
    const total = Math.max(1, delivery.startLeftSec || (SUPPLIERS[delivery.supplierId]?.days || 1) * 720);
    return { left, done: Math.max(0, Math.min(100, Math.round((1 - left / total) * 100))) };
  }

  function deliveryCard(state, delivery) {
    const prog = deliveryProgress(state, delivery);
    return `<div class="delivery-card"><b>${SUPPLIERS[delivery.supplierId]?.name || "Поставка"}</b><div>${deliveryBits(delivery)}</div><div class="muted">осталось ${formatDuration(prog.left)}</div><div class="bar"><span style="width:${prog.done}%"></span></div></div>`;
  }

  function stockLine(shop, jobId, tierId, job) {
    const need = partsNeed(jobId, tierId);
    const ids = Object.keys(need);
    if (!ids.length) return "Детали не нужны";
    const reserved = job && job.status !== "working" ? need : {};
    return ids.map((id) => {
      const free = freeStock(shop, id);
      const held = reserved[id] || 0;
      return `${PARTS[id].name}: на складе ${shop.inventory[id] || 0}, свободно ${free}${held ? `, под этот заказ ${held}` : ""}, нужно ${need[id]}`;
    }).join(" · ");
  }

  function incomingPart(state, shopId, partId) {
    return (state.deliveries || []).some((delivery) => delivery.shopId === shopId && (delivery.items?.[partId] || 0) > 0);
  }

  function renderStock(state) {
    const box = root.querySelector("#stock");
    if (!box) return;
    const shop = currentShop(state);
    const open = PART_IDS.filter((id) => canStorePart(shop.storageLevel, id, shop));
    box.hidden = Boolean(panel) || open.length === 0;
    if (box.hidden) {
      box.innerHTML = "";
      box.dataset.sig = "";
      return;
    }
    const toolbar = root.querySelector(".toolbar");
    const top = toolbar ? Math.ceil(toolbar.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 6) : 120;
    box.style.top = `${top}px`;
    if (!state.stockOutSeen) state.stockOutSeen = {};
    const now = Date.now();
    const html = open.map((id) => {
      const free = freeStock(shop, id);
      const prev = stockPrev[id];
      if (prev != null && free < prev) stockFlash[id] = { text: `−${prev - free}`, until: now + 1500 };
      stockPrev[id] = free;
      if (free <= 0 && !state.stockOutSeen[id]) {
        state.stockOutSeen[id] = true;
        toast(`${PARTS[id].name} закончились`);
      }
      if (free > 0) state.stockOutSeen[id] = false;
      const flash = stockFlash[id] && stockFlash[id].until > now ? `<em>${stockFlash[id].text}</em>` : "";
      const way = incomingPart(state, shop.id, id) ? `<small>в пути</small>` : "";
      return `<button type="button" class="stock-chip ${stockTone(shop, id)}" data-act="stock-part" data-id="${id}"><i>${partIcon(id)}</i><b>${free}</b>${flash}${way}</button>`;
    }).join("");
    if (box.dataset.sig !== html) {
      box.dataset.sig = html;
      box.innerHTML = html;
    }
  }

  function renderDeliveries(state) {
    const box = root.querySelector("#deliveries");
    if (!box) return;
    const shop = currentShop(state);
    const list = (state.deliveries || []).filter((delivery) => delivery.shopId === shop.id);
    box.hidden = list.length === 0 || Boolean(panel);
    box.innerHTML = list.map((delivery) => deliveryCard(state, delivery)).join("");
    const build = root.querySelector("#buildbar");
    const buildH = build && !build.hidden ? Math.ceil(build.getBoundingClientRect().height) : 12;
    box.style.bottom = `${buildH + 8}px`;
  }

  function renderStoreCheckout(state) {
    const box = root.querySelector("#store-checkout");
    if (!box) return;
    if (panel !== "store") {
      box.hidden = true;
      box.innerHTML = "";
      checkoutHtml = "";
      return;
    }
    const shop = currentShop(state);
    if (!SUPPLIERS[supplierId] || !supplierUnlocked(state.reputation, supplierId)) supplierId = tireSupplierId(state);
    const cost = orderCost(cart, supplierId, state.shops.length, state.event);
    const slots = orderSlots(cart);
    const space = freeSlots(shop, state.deliveries);
    const lackMoney = cost > state.money;
    const lackSpace = slots > space;
    const warn = [lackMoney ? "не хватает денег" : "", lackSpace ? "не хватает места" : ""].filter(Boolean).join(" · ");
    box.hidden = false;
    const hint = storeLearnHint(state);
    const supplier = SUPPLIERS[supplierId];
    const deferBox = supplier?.deferDays ? `<label class="muted"><input type="checkbox" data-act="defer" ${defer ? "checked" : ""}/> Взять с отсрочкой</label>` : "";
    const html = `${hint ? `<p class="store-hint">Рэджи: ${hint}</p>` : ""}${deferBox}<div class="row"><b>Итого ${formatMoney(cost)}</b><button class="btn primary" data-act="order" type="button">Заказать</button></div>${warn ? `<p class="lack">${warn}</p>` : ""}`;
    if (html !== checkoutHtml) {
      checkoutHtml = html;
      box.innerHTML = html;
    }
  }

  function openPartsOf(state) {
    const shop = currentShop(state);
    return PART_IDS.filter((id) => canStorePart(shop.storageLevel, id, shop));
  }

  function carrierForPart(state, partId) {
    return Object.values(SUPPLIERS).find((item) => supplierUnlocked(state.reputation, item.id) && item.parts.includes(partId)) || null;
  }

  function supplierCarriesOpenPart(state, id = supplierId) {
    const supplier = SUPPLIERS[id];
    if (!supplier) return false;
    return openPartsOf(state).some((partId) => supplier.parts.includes(partId));
  }

  function storeLearnHint(state) {
    if (currentLearn(state)?.id !== "store") return "";
    if (panel !== "store") return "Нажмите стеллаж в гараже: откроется склад.";
    if (!storeSupplierPicked) return "Нажмите поставщика «Надёжный винт»: он возит шины. «Капля» шины не возит.";
    if (!supplierCarriesOpenPart(state)) {
      const carrier = carrierForPart(state, openPartsOf(state)[0]);
      return carrier
        ? tf("{name} не возит открытые детали, поэтому количество не ставится. Нажмите «{other}».", { name: SUPPLIERS[supplierId]?.name || "Этот поставщик", other: carrier.name })
        : "Этот поставщик не возит открытые детали.";
    }
    const picked = openPartsOf(state).some((id) => (cart[id] || 0) > 0);
    if (!picked) return "Нажмите «+» у нужной детали и поставьте количество.";
    return "Количество стоит. Нажмите «Заказать» внизу.";
  }

  function fineBonusText(bonus) {
    return bonus === "pay" ? "оплата выше на 12%" : "ремонт быстрее на 15%";
  }

  function fineOfferCard(state) {
    const offer = state.fineOffer;
    if (!offer) return "";
    const left = Math.ceil(fineOfferLeftMs(state) / 1000);
    const ads = fineAdLeft(state);
    return `<section class="card span-2 fine-card">
      <h3>Хорошие детали</h3>
      <p>${PARTS[offer.partId].name} ×${offer.qty}. Без брака. Бонус: ${fineBonusText(offer.bonus)}.</p>
      <p>Цена ${formatMoney(offer.price)}. Осталось ${formatDuration(left)}.</p>
      <div class="actions">
        <button class="btn primary" data-act="fine-buy">Купить · ${formatMoney(offer.price)}</button>
        ${platform.ads ? `<button class="btn" data-act="fine-ad" ${ads ? "" : "disabled"}>За рекламу · сегодня ещё ${ads}</button>` : ""}
        ${donationsEnabled() && (testPurchasesEnabled() || platform.id === "yandex" || platform.id === "vk") ? `<button class="btn" data-act="fine-donate">Донат · 149 ₽</button>` : ""}
        <button class="btn" data-act="fine-refuse">Отказаться</button>
      </div>
      ${!donationsEnabled() ? `<p class="muted">Донаты на этой площадке выключены.</p>` : testPurchasesEnabled() ? `<p class="muted">тестовый режим, деньги не списываются</p>` : (platform.id === "yandex" || platform.id === "vk") ? `<p class="muted">Оплата проходит через магазин площадки.</p>` : `<p class="muted">Доступно в версии на Яндекс Играх</p>`}
    </section>`;
  }

  function showFineOffer(state) {
    if (!state.fineOffer) return;
    showModal(fineOfferCard(state));
  }

  function renderFineBadge(state) {
    const box = root.querySelector("#fine-deal");
    if (!box) return;
    const offer = state.fineOffer;
    box.hidden = !offer || Boolean(panel);
    if (!offer) {
      box.innerHTML = "";
      return;
    }
    const stock = root.querySelector("#stock");
    const top = stock && !stock.hidden ? Math.ceil(stock.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 6) : 120;
    box.style.top = `${top}px`;
    const label = `Хорошие детали · ${formatDuration(Math.ceil(fineOfferLeftMs(state) / 1000))}`;
    const btn = box.querySelector("button");
    if (btn) btn.textContent = label;
    else box.innerHTML = `<button type="button" data-act="fine-open">${label}</button>`;
  }

  function renderStore(state) {
    const shop = currentShop(state);
    const cap = storageOf(shop.storageLevel).cap;
    const used = inventorySlots(shop.inventory, shop.fine);
    const incoming = cap - used - freeSlots(shop, state.deliveries);
    const next = upgradeLevel(shop, "storage") < 100 ? { level: upgradeLevel(shop, "storage") + 1, cost: upgradeCost("storage", upgradeLevel(shop, "storage")) } : null;
    if (!SUPPLIERS[supplierId] || !supplierUnlocked(state.reputation, supplierId)) supplierId = tireSupplierId(state);
    const supplier = SUPPLIERS[supplierId];
    const openParts = PART_IDS.filter((id) => canStorePart(shop.storageLevel, id, shop));
    const missing = openParts.filter((id) => !supplier.parts.includes(id));
    const supplierCards = Object.values(SUPPLIERS).map((item) => {
      const open = supplierUnlocked(state.reputation, item.id);
      const on = item.id === supplierId;
      const lacks = openParts.filter((id) => !item.parts.includes(id)).map((id) => PARTS[id].name);
      const carriesOpen = openParts.some((id) => item.parts.includes(id));
      return `<button class="card supplier-card ${on ? "on" : ""}" data-act="supplier" data-id="${item.id}" type="button" ${open ? "" : "disabled"} aria-pressed="${on ? "true" : "false"}">
        <span class="supplier-head"><b>${on ? "✓ " : ""}${t(item.name)}</b>${on ? `<em>${t("Выбран")}</em>` : ""}</span>
        <div class="muted">${open ? t(item.blurb) : t("Откроется с ростом репутации")}</div>
        <div class="supplier-terms">${tf("Цена: {price} · доставка {days} · минимум {n} шт. · надёжность {rel}%", { price: supplierPriceText(item), days: dayWord(item.days), n: item.minOrder, rel: Math.round(item.reliability * 100) })}</div>
        ${open && !carriesOpen ? `<div class="lack">Не возит открытые сейчас детали. Количество у них поставить нельзя.</div>` : ""}
        ${open && carriesOpen && lacks.length ? `<div class="muted">Не возит: ${lacks.join(", ")}</div>` : ""}
      </button>`;
    }).join("");
    const rows = PART_IDS.map((id) => {
      const open = canStorePart(shop.storageLevel, id, shop);
      if (!open) {
        return `<div class="row part-row" id="part-${id}" style="margin:8px 0"><span>${PARTS[id].name}<div class="muted">${partOpenReason(shop, id) || "Пока закрыто"}</div></span><b>закрыто</b></div>`;
      }
      const price = supplier.parts.includes(id) ? partPrice(id, supplierId, state.shops.length, state.event) : null;
      const picked = cart[id] || 0;
      const carrier = price == null ? carrierForPart(state, id) : null;
      const qtyHtml = price == null
        ? (carrier
          ? `<button class="btn primary" data-act="supplier" data-id="${carrier.id}" type="button">${t("Выбрать поставщика для этой детали")}</button>`
          : `<b>нет поставщика</b>`)
        : `<div class="qty">
          <button class="mini qty-btn" data-act="cart-dec" data-id="${id}" type="button">−</button>
          <b>${picked}</b>
          <button class="mini qty-btn" data-act="cart-inc" data-id="${id}" type="button">+</button>
          <button class="mini qty-btn" data-act="cart-add" data-id="${id}" data-count="5" type="button">×5</button>
          <button class="mini qty-btn" data-act="cart-add" data-id="${id}" data-count="10" type="button">×10</button>
        </div>`;
      return `<div class="row part-row ${focusPart === id ? "part-focus" : ""}" id="part-${id}" style="margin:8px 0">
        <div>${PARTS[id].name} <span class="muted">${PARTS[id].unit}</span><div class="muted">на складе ${shop.inventory[id] || 0}, свободно ${freeStock(shop, id)}${(shop.fine?.[id] || 0) ? `, хороших ${shop.fine[id]}` : ""}${price == null ? " · этот поставщик не возит" : " · " + formatMoney(price)}</div></div>
        ${qtyHtml}
      </div>`;
    }).join("");
    const slots = orderSlots(cart);
    const cost = orderCost(cart, supplierId, state.shops.length, state.event);
    const space = freeSlots(shop, state.deliveries);
    const dels = state.deliveries.filter((d) => d.shopId === shop.id);
    const deliveryText = (delivery) => deliveryCard(state, delivery);
    const learnHint = storeLearnHint(state);
    const deadEnd = !supplierCarriesOpenPart(state);
    const rescue = deadEnd ? carrierForPart(state, openParts[0]) : null;
    return `${shopSwitch(state)}${fineOfferCard(state)}
      ${learnHint ? `<p class="store-hint">Рэджи: ${learnHint}</p>` : ""}
      ${deadEnd && rescue ? `<p class="lack">${tf("{name} не возит детали, которые уже можно хранить. Нажмите «{other}», затем «+».", { name: supplier.name, other: rescue.name })}</p><button class="btn primary" data-act="supplier" data-id="${rescue.id}" type="button">${t("Выбрать поставщика")}</button>` : ""}
      <section class="card span-2">
        <div class="row"><h2>Склад ${shop.storageLevel} ур.</h2><span>${used}/${cap} мест</span></div>
        <div class="bar ${used / cap > 0.9 ? "warn" : ""}"><span style="width:${Math.min(100, (used / cap) * 100)}%"></span></div>
        <p class="muted">Свободно ${slotWord(space)}. Заказ займёт ${slotWord(slots)}. Сверх ёмкости заказать нельзя.</p>
        ${upgradeCard(state, shop, "storage")}
      </section>
      <section class="card span-2"><h3>${t("Поставщик")}</h3>
        <p class="muted">${t("Нажмите поставщика — он переключится, а цены и срок в заказе обновятся сразу.")}</p>
        ${supplierCards}
      </section>
      <section class="card span-2"><h3>${t("Заказ")}</h3>
        <p class="supplier-now">${tf("Выбран: {name}. Доставка {days}. Цены ниже уже от этого поставщика.", { name: supplier.name, days: dayWord(supplier.days) })}</p>
        ${missing.length ? `<p class="muted">${supplier.name} не возит открытые детали: ${missing.map((id) => PARTS[id].name).join(", ")}. Их нельзя добавить в этот заказ.</p>` : `<p class="muted">${supplier.name} возит все открытые сейчас детали.</p>`}
        ${rows}
      </section>
      <section class="card">
        <h3>Поставки</h3>
        ${dels.length ? dels.map(deliveryText).join("") : `<p class="muted">Ничего не едет.</p>`}
        ${state.gearOrders.filter((g) => g.shopId === shop.id).map((g) => `<div class="muted">${EQUIPMENT[g.eqId].name} · день ${g.arriveDay}</div>`).join("")}
      </section>`;
  }

  function renderBuy(state) {
    const shop = currentShop(state);
    const supplier = SUPPLIERS[supplierId];
    const cards = Object.values(SUPPLIERS).map((s) => {
      const open = supplierUnlocked(state.reputation, s.id);
      return `<button class="card" data-act="supplier" data-id="${s.id}" ${open ? "" : "disabled"} style="width:100%;text-align:left;${s.id === supplierId ? "border-color:#c4843d" : ""}">
      <b>${s.name}</b>
      <div class="muted">${open ? s.blurb : "Откроется с ростом репутации"}</div>
      <div class="muted">Срок ${s.days} дн. · мин. ${s.minOrder} · ${s.deferDays ? "отсрочка " + s.deferDays + " дн." : "оплата сразу"} · надёжность ${Math.round(s.reliability * 100)}%</div>
    </button>`;
    }).join("");

    const lines = supplier.parts.map((id) => {
      const locked = !canStorePart(shop.storageLevel, id, shop);
      const price = partPrice(id, supplier.id, state.shops.length, state.event);
      return `<div class="row" style="margin:8px 0">
        <div>${PARTS[id].name}<div class="muted">${locked ? (partOpenReason(shop, id) || "Пока закрыто") : formatMoney(price)}</div></div>
        <div class="qty">
          <button class="mini qty-btn" data-act="cart-dec" data-id="${id}" type="button" ${locked ? "disabled" : ""}>−</button>
          <b>${cart[id] || 0}</b>
          <button class="mini qty-btn" data-act="cart-inc" data-id="${id}" type="button" ${locked ? "disabled" : ""}>+</button>
        </div>
      </div>`;
    }).join("");

    const cost = orderCost(cart, supplier.id, state.shops.length, state.event);
    return `${shopSwitch(state)}
      <section class="card" id="order-form">
        <h2>${supplier.name}</h2>
        <p class="muted">Оптовая скидка сети: ${Math.round(wholesaleDiscount(state.shops.length) * 100)}%</p>
        ${lines}
        ${supplier.deferDays ? `<label class="muted"><input type="checkbox" data-act="defer" ${defer ? "checked" : ""}/> Взять с отсрочкой</label>` : ""}
        <div class="row" style="margin-top:10px"><b>${formatMoney(cost)}</b><button class="btn primary" data-act="order">Заказать</button></div>
      </section>
      <section>${cards}</section>`;
  }

  function renderDemand(state) {
    const shop = currentShop(state);
    const snap = snapshotDemand(state, shop);
    const block = (title, rows) => `<section class="card"><h2>${title}</h2>${rows.map((r) => {
      const pct = Math.min(100, Math.round(r.score * 42));
      return `<div class="demand-row"><div class="row"><span>${r.name}</span><span>${r.score.toFixed(2)}</span></div><div class="bar"><span style="width:${pct}%"></span></div></div>`;
    }).join("")}</section>`;
    const shares = cityMarket(state, shop.cityId);
    const rivals = (state.rivals?.[shop.cityId] || []).map((r) => {
      const share = shares.find((s) => s.id === r.id);
      return `<div class="row" style="margin:6px 0"><span>${r.name}<div class="muted">цена ${r.price.toFixed(2)} · оценка ${r.rating.toFixed(1)}</div></span><b>${Math.round((share?.share || 0) * 100)}%</b></div>`;
    }).join("");
    const mine = shares.find((s) => s.id === "player");
    const prices = PRICE_LEVELS.map((p) => `<button class="mini ${Math.abs((state.priceLevel || 1) - p.mul) < 0.001 ? "speed on" : ""}" data-act="price" data-id="${p.id}">${p.name}</button>`).join("");
    return `${shopSwitch(state)}
      <section class="card span-2">
        <div class="row"><h2>Рынок · ${CITIES[shop.cityId].name}</h2><b>наша доля ${Math.round((mine?.share || 0) * 100)}%</b></div>
        <div class="actions">${prices}</div>
        ${rivals}
      </section>
      ${block("Сейчас · " + SEASON_NAMES[snap.season], snap.now)}
      ${block("Прогноз · " + SEASON_NAMES[snap.next], snap.later)}
      <section class="card span-2">
        <h3>Как читать спрос</h3>
        <p class="muted">Цифра выше — чаще приедут с этой работой. На Трассе больше шин, в Центре — диагностики, в Промзоне — подвески и ТО.</p>
      </section>`;
  }

  function signedMoney(n) {
    const value = Math.round(n || 0);
    return (value > 0 ? "+" : "") + formatMoney(value);
  }

  function tierName(id) {
    return WORKER_TIERS.find((t) => t.id === id)?.name || WORKER_TIERS[0].name;
  }

  function leftText(seconds) {
    return formatDuration(seconds);
  }

  function speedText(person) {
    return `скорость ×${rankSpeedMul(person?.tierId)}`;
  }

  function rentLeft(person, now = Date.now()) {
    if (!person?.rented || !person.rentUntil) return "";
    return formatDuration(Math.max(0, Math.ceil((person.rentUntil - now) / 1000)));
  }

  function lateOfferHtml(state, shop, jobId, tierId, job) {
    const estimate = job?.status === "working"
      ? (job.repairElapsed || 0) + Math.max(0, (job.need || 0) - (job.progress || 0))
      : estimateRepairMinutes(shop, jobId, tierId);
    if (!repairRisksLate(estimate) && !(job && (job.repairElapsed || 0) > 0 && repairRisksLate((job.repairElapsed || 0) + Math.max(0, (job.need || 0) - (job.progress || 0))))) {
      return "";
    }
    ensureRushCandidates(state);
    const blocked = hireBlockReason(shop, "mechanic");
    const cards = (state.rushCandidates || []).map((c) => {
      const time = formatDuration(estimateRepairMinutes({ staff: [c] }, jobId, tierId));
      return `<div class="card"><b>${c.name}</b> · ${tierName(c.tierId)} · ${speedText(c)}
        <div class="muted">Найм ${formatMoney(c.hireCost)} · оклад ${formatMoney(Math.round((c.salary || 0) * WAGE_MUL))}/день · ремонт ${time}</div>
        ${blocked ? `<p class="muted">${blocked}</p>` : ""}
        <button class="btn primary" data-act="hire-rush" data-id="${c.id}" data-job="${job?.id || ""}" data-shop="${shop.id}" ${blocked ? "disabled" : ""}>Нанять и ускорить</button></div>`;
    }).join("");
    const rentLink = shopAvailable(state) ? `<button class="btn" data-act="open-rent">Магазин аренды легендарных мастеров</button>` : "";
    return `<div class="warnline">Ремонт может занять больше 4 часов. Тогда клиент оставит один негативный отзыв.</div>${cards}${rentLink}`;
  }

  function jobMeter(person, shop) {
    const job = shop.jobs.find((j) => j.status === "working" && j.mechanicId === person.id);
    if (job) {
      const pct = job.need ? Math.min(100, Math.round((job.progress / job.need) * 100)) : 0;
      const left = (job.need || 0) - (job.progress || 0);
      return `<div class="jobmeter"><b>${JOBS[job.jobId]?.name || "Ремонт"}</b><span>осталось ${leftText(left)} из ${leftText(job.need || 0)}</span><div class="bar work"><span style="width:${pct}%"></span></div></div>`;
    }
    const stalled = shop.jobs.find((j) => j.assignedId === person.id && j.status !== "working");
    if (!stalled) return "";
    const reason = { equip: "Нет оборудования", parts: "Нет деталей", tier: "Нет мастера нужного разряда", bay: "Нет свободного поста", hands: "Нет свободного мастера" }[stalled.block] || "Работа стоит";
    const icon = { equip: "🔧", parts: "📦", tier: "⭐", bay: "🅿️", hands: "🐀" }[stalled.block] || "🐀";
    return `<div class="stallnote">${icon} ${reason}</div>`;
  }

  function refreshStaffMeter(state) {
    if (!staffOpen || modal.hidden) return;
    const shop = state.shops.find((s) => s.staff.some((p) => p.id === staffOpen));
    const person = shop?.staff.find((p) => p.id === staffOpen);
    if (!person) return;
    const html = jobMeter(person, shop);
    const current = modal.querySelector(".jobmeter, .stallnote");
    if (!html) {
      current?.remove();
      return;
    }
    if (current) current.outerHTML = html;
    else modal.querySelector(".sheet .muted")?.insertAdjacentHTML("afterend", html);
  }

  function workerLine(state, p, shop) {
    const need = xpToNext(p.level || 1);
    const pct = Math.min(100, Math.round(((p.xp || 0) / need) * 100));
    const place = shop || currentShop(state);
    return `<div class="muted">${roleName(p.role)} · ${tierName(p.tierId)} · ур. ${p.level || 1} · ${specialtyLabel(p.specialties)} · ${speedText(p)} · лояльность ${Math.round(p.loyalty || 0)}</div>
      ${p.rented ? `<div class="rentline">Аренда: осталось ${rentLeft(p)}</div>` : ""}
      <div class="muted">Усталость ${Math.round(p.fatigue || 0)}%${p.resting ? " · отдыхает" : (p.fatigue || 0) >= 55 ? " · работает медленнее" : ""}</div>
      <div class="bar fatigue"><span style="width:${Math.round(p.fatigue || 0)}%"></span></div>
      ${jobMeter(p, place)}
      <div class="bar"><span style="width:${pct}%"></span></div>
      <div class="muted">${staffStatus(place, p, state.day)} · ${staffMoodText(p, state.day)} · ${p.salary ? formatMoney(Math.round(p.salary * WAGE_MUL)) + "/день" : "без оклада"}</div>`;
  }

  function renderCounter(state) {
    const shop = currentShop(state);
    const offers = state.offers.filter((o) => o.shopId === shop.id);
    const prog = reputationProgress(state.reputation);
    const reviews = (state.reviews || []).slice(0, 6).map((r) => `<div class="review"><b>${"★".repeat(r.stars)}</b> ${r.text}<div class="muted">${r.car} · ${r.worker}</div></div>`).join("") || `<p class="muted">Отзывов пока нет.</p>`;
    const list = offers.map((o) => `<article class="card"><div class="job-title"><i class="job-mark">${jobIcon(o.jobId)}</i><div><b>${JOBS[o.jobId].name}</b><div class="muted">${o.car} · ${tierName(o.tierId)} · ${formatMoney(o.pay)}${o.client ? " · " + o.client : ""}</div></div></div><div class="muted">Ремонт около ${leftText(estimateRepairMinutes(shop, o.jobId, o.tierId))}</div><div class="muted">${stockLine(shop, o.jobId, o.tierId)}</div><div class="muted">${offerHint(shop, o)}</div>${lateOfferHtml(state, shop, o.jobId, o.tierId, null)}<div class="actions">${offerActions(state, shop, o)}</div></article>`).join("") || `<p class="muted">У стойки пусто.</p>`;
    return `<section class="card"><h2>${prog.level.name}</h2><p>Репутация ${Math.round(state.reputation)}. ${prog.next ? "До «" + prog.next.name + "»" : "Высший уровень"}.</p></section>${list}<section class="card"><h3>Отзывы</h3>${reviews}</section>`;
  }

  function renderCash(state) {
    const view = cashView(state);
    const day = view.day;
    const lines = [
      ["Заказы", day.orders, true],
      ["Прочее поступление", day.otherIn, true],
      ["Детали", day.parts, false],
      ["Зарплаты", day.wages, false],
      ["Аренда", day.rent, false],
      ["Улучшения", day.upgrades, false],
      ["Прочие расходы", day.otherOut, false],
    ].filter((row) => row[1]);
    const dayRows = lines.length
      ? lines.map(([name, amount, income]) => `<div class="cash-row"><span>${name}</span><b class="${income ? "in" : "out"}">${income ? "+" : "−"}${formatMoney(amount)}</b></div>`).join("")
      : `<p class="muted">За этот день операций пока нет.</p>`;
    const upcoming = view.upcoming.map((item) => `<div class="cash-row"><span>${item.name}</span><b class="out">−${formatMoney(item.amount)}</b></div>`).join("");
    const history = view.history.length
      ? view.history.map((item) => `<div class="cash-row"><span>${item.text || "Операция"}</span><b class="${item.amount > 0 ? "in" : item.amount < 0 ? "out" : ""}">${item.amount ? signedMoney(item.amount) : ""}</b></div>`).join("")
      : `<p class="muted">История пока пустая.</p>`;
    const adBtn = !platform.ads ? `<p class="muted">На этой площадке реклама выключена.</p>` : adsUnlocked(state) ? `<button class="btn" data-act="ad">Бонус за ролик</button>` : `<p class="muted">Реклама откроется после 40 минут активной игры.</p>`;
    const shopLink = shopAvailable(state) && featureOpen(state, "shop") ? `<button class="btn" data-act="open-shop">Скины и ящик</button>` : "";
    const worldLink = featureOpen(state, "world") ? `<button class="btn" data-act="open-world">Мир</button>` : "";
    return `<section class="card cash-card">
      <h2>Касса</h2>
      <p class="cash-now"><i class="coin" aria-hidden="true"></i>${formatMoney(view.money)}</p>
      <p class="muted">Заработано за всё время ${formatMoney(state.stats.earned)}. Потрачено ${formatMoney(state.stats.spent)}.</p>
      <h3>День ${state.day}</h3>
      <div class="cash-row"><span>Доход</span><b class="in">+${formatMoney(view.income)}</b></div>
      <div class="cash-row"><span>Расход</span><b class="out">−${formatMoney(view.expense)}</b></div>
      ${dayRows}
      <div class="cash-row cash-profit"><span>Прибыль</span><b class="${view.profit >= 0 ? "in" : "out"}">${signedMoney(view.profit)}</b></div>
      <h3>Ближайшие платежи</h3>
      ${upcoming}
      <h3>История</h3>
      ${history}
      ${adBtn}
      <div class="actions">${shopLink}${worldLink}</div>
    </section>`;
  }

  function renderAds(state) {
    const ads = AD_CAMPAIGNS.map((c) => `<div class="row" style="margin:6px 0"><span>${c.name}<div class="muted">${c.days} дн. · поток выше</div></span><button class="mini" data-act="campaign" data-id="${c.id}" ${state.campaign ? "disabled" : ""}>${formatMoney(c.cost)}</button></div>`).join("");
    return `<section class="card"><h2>Рекламный щит</h2>${state.campaign ? `<p class="muted">Идёт: ${state.campaign.name}, ещё ${state.campaign.left} дн.</p>` : `<p class="muted">Щит свободен. Кампания приводит больше машин.</p>`}${ads}</section>`;
  }

  function renderGear(state) {
    const shop = currentShop(state);
    return `<section class="card"><h2>Оборудование</h2>${["lift", "tire", "diag", "bay"].map((id) => upgradeCard(state, shop, id)).join("")}</section>`;
  }

  function staffCard(state, staffId) {
    const shop = state.shops.find((s) => s.staff.some((p) => p.id === staffId)) || currentShop(state);
    const person = shop.staff.find((p) => p.id === staffId);
    if (!person) return "";
    const jobs = shop.jobs.filter((j) => j.status !== "working").map((j) => `<button class="mini" data-act="move" data-id="${person.id}" data-job="${j.id}" data-shop="${shop.id}">На ${JOBS[j.jobId].name}</button>`).join("");
    const owner = person.role === "owner";
    return `<h2>${person.name}</h2>
      ${workerLine(state, person, shop)}
      <p class="muted">${person.lastLine || "Нажмите «Поговорить», чтобы услышать, что на уме."}</p>
      <div class="actions">
        <button class="btn" data-act="talk" data-id="${person.id}" data-shop="${shop.id}">Поговорить</button>
        ${owner ? "" : `<button class="btn" data-act="praise" data-id="${person.id}" data-shop="${shop.id}">Похвалить</button>
        <button class="btn" data-act="bonus" data-id="${person.id}" data-shop="${shop.id}">Премия</button>
        <button class="btn" data-act="raise" data-id="${person.id}" data-shop="${shop.id}">Поднять зарплату</button>
        <button class="btn" data-act="train" data-id="${person.id}" data-shop="${shop.id}">Обучение</button>
        <button class="btn danger" data-act="fire" data-id="${person.id}" data-shop="${shop.id}">Уволить</button>`}
      </div>
      ${owner || person.role === "manager" ? "" : `<p class="muted">Переставить на другой пост:</p><div class="actions">${jobs || "<span class='muted'>Очереди нет.</span>"}</div>`}
      ${state.poach?.staffId === person.id ? poachActions(state) : ""}
      <button class="btn" data-act="close-resume">Закрыть</button>`;
  }

  function clearGuideMark() {
    root.querySelectorAll(".guide-on").forEach((el) => el.classList.remove("guide-on"));
  }

  function poachActions(state) {
    if (!state.poach) return "";
    return `<div class="actions"><button class="btn primary" data-act="retain" data-id="raise">Оклад · ${formatMoney(state.poach.cost)}</button>${state.poach.cat ? `<button class="btn" data-act="retain" data-id="bonus">Премия · ${formatMoney(state.poach.bonus || 0)}</button><button class="btn" data-act="retain" data-id="promise">Пообещать долю</button>` : ""}</div>`;
  }

  function poachCard(state) {
    if (!state.poach) return "";
    return `<div class="card"><b>${state.poach.rival} зовёт ${state.poach.name}</b><p class="muted">${state.poach.cat ? CAT_RIVAL.blurb : "Конкурент переманивает мастера."}</p>${poachActions(state)}</div>`;
  }

  function showPoach(state) {
    showModal(`<h2>${state.poach.rival} зовёт ${state.poach.name}</h2><p class="muted">${state.poach.cat ? CAT_RIVAL.blurb : "Конкурент переманивает мастера."}</p>${poachActions(state)}<button class="btn" data-act="poach-later">Позже</button>`);
  }

  function showMenu() {
    menuOpen = true;
    showModal(`<div class="menu-sheet"><h2>Меню</h2><div class="actions">
      <button class="btn primary" data-act="menu-continue">Продолжить</button>
      ${platform.referralNet ? `<button class="btn" data-act="menu-invite">Пригласить друга</button>` : ""}
      <button class="btn" data-act="menu-music">Музыка: ${musicEnabled() ? "вкл" : "выкл"}</button>
      <button class="btn" data-act="exit-game">Выход</button>
    </div></div>`);
  }

  function showExit(on) {
    const screen = root.querySelector("#exit-screen");
    if (screen) screen.hidden = !on;
  }

  function showIntro() {
    const step = INTRO[Math.min(introStep, INTRO.length - 1)];
    showModal(`<div class="intro-card">${ratSvg(92)}<div><h2>${step.title}</h2><p>${step.text}</p>
      <p class="muted">${introStep + 1} / ${INTRO.length}</p>
      <div class="actions">
        <button class="btn primary" data-act="intro-next">${introStep >= INTRO.length - 1 ? "За работу" : "Дальше"}</button>
        <button class="btn" data-act="intro-skip">Пропустить</button>
      </div></div></div>`);
  }

  function showGuide(state) {
    if ((state.shops || []).length > 1) {
      guideId = null;
      clearGuideMark();
      return false;
    }
    const shop = currentShop(state);
    const guide = guideId ? guideById(guideId) : nextGuide(state, shop);
    if (!guide) {
      clearGuideMark();
      return false;
    }
    guideId = guide.id;
    const step = guide.steps[Math.min(guideStep, guide.steps.length - 1)];
    clearGuideMark();
    const target = step.target ? root.querySelector(step.target) : null;
    if (target) target.classList.add("guide-on");
    showModal(`<div class="intro-card">${ratSvg(72)}<div><h2>Рэджи</h2><p>${step.text}</p>
      <div class="actions">
        <button class="btn primary" data-act="guide-next">${guideStep >= guide.steps.length - 1 ? "Понятно" : "Дальше"}</button>
        <button class="btn" data-act="guide-skip">Пропустить</button>
      </div></div></div>`);
    return true;
  }

  function renderFriends(state) {
    const invited = (referralView.invited || []).map((row) => `<div class="row"><span>${escapeHtml(row.name)}</span><b>${escapeHtml(row.status)}</b></div>`).join("") || `<p class="muted">Пока никого нет.</p>`;
    const board = referralView.leaderboard || [];
    const friendsOnly = board.filter((row) => !row.self);
    const rank = board.length
      ? `<div class="rank">${board.map((row) => `<div class="rank-row ${row.self ? "me" : ""}"><b>${Number(row.place) || 0}</b><span>${escapeHtml(row.name)}</span><span>реп. ${Number(row.reputation) || 0}</span><span>${escapeHtml(formatMoney(row.earned))}</span></div>`).join("")}</div>`
      : "";
    const empty = !friendsOnly.length
      ? `<p class="muted">${!platform.referralNet ? "Рейтинг друзей на этой площадке работает без сервера сайта." : platform.id === "vk" ? "Друзей пока нет. Пригласите друга кнопкой ниже." : platform.id === "yandex" ? "Друзей пока нет. Отправьте код приглашения." : "Друзей пока нет. Отправьте код или ссылку: в рейтинг попадают только те, кто подтвердил приглашение."}</p>`
      : "";
    const code = escapeHtml(referralView.code || "—");
    const link = platform.id === "web" ? escapeHtml(referralView.link || "") : "";
    if (!platform.referralNet) {
      return `<section class="card span-2"><h3>Друзья</h3><p class="muted">Приглашения и внешние ссылки здесь выключены.</p></section>`;
    }
    const name = escapeHtml(rankNameDraft());
    return `<section class="card span-2">
      <h3>Рейтинг друзей</h3>
      <label class="muted" for="rank-name">Имя в рейтинге</label>
      <input id="rank-name" maxlength="20" value="${name}" />
      <button class="btn" data-act="save-rank-name">Сохранить имя</button>
      <p class="muted">От 2 до 20 знаков. Почта и другие личные данные не показываются.</p>
      ${empty}${rank}
      <p>За каждого подтверждённого друга — 7 реальных дней без рекламы. Дни суммируются. Награда приходит только после подтверждения сервером.</p>
      <p class="muted">Друг получает стартовый бонус ${formatMoney(REFERRAL.starterMoney)}. Подтверждение: ${REFERRAL.confirmJobs} заказов и ${Math.round(REFERRAL.confirmActiveSec / 60)} минут игры. Нельзя пригласить себя, код один, награда не больше чем за ${REFERRAL.rewardLimit} друзей.</p>
      <p>Ваш код: <b>${code}</b></p>
      ${platform.id === "web" ? `<p class="muted">${link || "Ссылка появится, когда сервер выдаст код."}</p>` : ""}
      <div class="actions">
        <button class="btn" data-act="copy-ref" data-id="code" ${referralView.code ? "" : "disabled"}>Скопировать код</button>
        ${platform.id === "web" ? `<button class="btn" data-act="copy-ref" data-id="link" ${link ? "" : "disabled"}>Скопировать</button>` : ""}
        <button class="btn primary" data-act="share-ref">${platform.id === "vk" ? "Пригласить друзей" : platform.id === "yandex" ? "Скопировать код" : "Поделиться"}</button>
      </div>
      <p class="muted">${escapeHtml(referralView.note || (referralView.offline ? "Сервер приглашений недоступен." : `Подтверждено друзей: ${referralView.confirmed || 0}`))}</p>
      <label class="muted" for="ref-code">Код друга</label>
      <input id="ref-code" maxlength="12" value="${escapeHtml(referralDraft)}" />
      <button class="btn" data-act="apply-ref">Принять код</button>
      <h3>Приглашённые</h3>${invited}
      ${state.referralStarterApplied ? `<p class="muted">Стартовый бонус уже получен.</p>` : ""}
    </section>`;
  }

  function renderHire(state) {
    const shop = currentShop(state);
    if (!hireShopId) hireShopId = shop.id;
    const gate = hireBlockReason(shop, "mechanic");
    const cards = (state.candidates || []).map((c) => `<article class="card">
      <div class="row"><b>${c.name}</b><span class="tag tier-${c.tierId}">${tierName(c.tierId)}</span></div>
      <div class="muted">${c.role === "manager" ? "управляющий" : "механик"} · навык ${c.skill} · ${specialtyLabel(c.specialties)}</div>
      <div class="muted">${speedText(c)} · ${formatMoney(Math.round((c.salary || 0) * WAGE_MUL))}/день</div>
      <button class="btn" data-act="resume" data-id="${c.id}">Резюме</button>
    </article>`).join("");
    const hireNote = `<section class="card span-2"><h2>Найм</h2><p>Места для мастеров: ${masterSlotsUsed(shop)}/${mechanicCap(shop)}. Рэджи в лимит не входит. Топовый гараж держит до 8 мастеров.</p><p class="muted">${gate || "Можно нанимать. Арендованный мастер тоже занимает место."}</p><p class="muted">Гараж: ${["сарай", "отремонтированный бокс", "мастерская", "современный сервис"][garageStage(shop)]}. Комната отдыха: ${upgradeLevel(shop, "rest")}/100.</p></section>`;
    const staff = state.shops.flatMap((s) => s.staff.filter((p) => p.role !== "owner").map((p) => `<article class="card">
      <b>${p.name}</b>
      <div class="muted">${CITIES[s.cityId].name}</div>
      ${workerLine(state, p, s)}
      <div class="actions">
        <button class="mini" data-act="train" data-id="${p.id}" data-shop="${s.id}">Курс</button>
        <button class="mini danger" data-act="fire" data-id="${p.id}" data-shop="${s.id}">Уволить</button>
        <span class="muted">В другой район мастера не переводят</span>
      </div>
    </article>`)).join("") || `<p class="muted">Пока работает только Рэджи.</p>`;
    return `${shopSwitch(state)}
      ${hireNote}
      ${shopAvailable(state) ? renderRent(state) : ""}
      <section><h3>Кандидаты</h3><p class="muted">Доска обновляется раз в два дня. Сначала откройте резюме.</p>${cards}</section>
      <section><h3>Штат</h3>${staff}</section>`;
  }

  function renderRent(state) {
    const shop = currentShop(state);
    const rented = shop.staff.filter((p) => p.rented);
    const ad = adRentReady(state);
    const rentBlock = hireBlockReason(shop, "mechanic");
    const products = listProducts("rent-legendary").map((item) => {
      if (item.pay === "ad") {
        if (!platform.ads || !adsUnlocked(state)) return "";
        const label = rentBlock ? "Пока нельзя" : (ad.ok ? "Взять за рекламу" : ad.reason);
        return `<div class="row rent-row" style="margin:8px 0"><span>${item.title}<div class="muted">короткий срок, не чаще раза в 3 часа</div></span><button class="mini" data-act="rent-ad" ${ad.ok && !rentBlock ? "" : "disabled"}>${label}</button></div>`;
      }
      return `<div class="row rent-row" style="margin:8px 0"><span>${item.title}<div class="muted">игровые деньги, без реальной оплаты</div></span><button class="mini" data-act="rent" data-id="${item.id}" ${rentBlock ? "disabled" : ""}>${rentBlock ? "Пока нельзя" : formatMoney(item.price)}</button></div>`;
    }).join("");
    const active = rented.map((p) => `<div class="rentline">${p.name}: осталось ${rentLeft(p)}</div>`).join("") || `<p class="muted">Сейчас никто не арендован.</p>`;
    return `<section class="card span-2"><h2>Аренда легендарных мастеров</h2><p class="muted">Скорость ×8. Мастер сразу берётся за работу. Таймер идёт и при закрытой игре. Оплата только игровыми деньгами.</p>${active}${products}</section>`;
  }

  function resumeHtml(state) {
    const c = (state.candidates || []).find((x) => x.id === resumeId);
    if (!c) return "";
    const shops = state.shops.map((s) => `<button class="mini ${s.id === hireShopId ? "speed on" : ""}" data-act="hire-shop" data-id="${s.id}">${CITIES[s.cityId].name}</button>`).join("");
    const block = hireBlockReason(state.shops.find((s) => s.id === hireShopId) || currentShop(state), c.role);
    return `<div class="resume-card">
      <div class="resume-body">
        <h2>${c.name}</h2>
        <p><span class="tag tier-${c.tierId}">${tierName(c.tierId)}</span> · ${c.age} лет · опыт ${c.years} г.</p>
        <p>Специальности: ${specialtyLabel(c.specialties)}</p>
        <p>Прошлые места: ${c.pastJobs.join(", ")}</p>
        <p>${speedText(c)}. Ожидает ${formatMoney(Math.round((c.salary || 0) * WAGE_MUL))} в день. Найм ${formatMoney(c.hireCost)}.</p>
        <p class="muted">${c.note}</p>
        <div class="actions">${shops}</div>
        ${block ? `<p class="muted">${block}</p>` : ""}
      </div>
      <div class="actions resume-actions">
        <button class="btn primary" data-act="hire" data-id="${c.id}" type="button" ${block ? "disabled" : ""}>Нанять</button>
        <button class="btn" data-act="close-resume" type="button">Закрыть</button>
      </div>
    </div>`;
  }

  function renderNet(state) {
    const shop = currentShop(state);
    const costs = dailyCosts(state);
    const gear = `<p class="muted">${CITIES[shop.cityId].feature}</p>${shopAvailable(state) && featureOpen(state, "shop") ? `<button class="btn" data-act="open-shop">Все улучшения, скины и ящик</button>` : ""}`;

    const staff = shop.staff.map((p) => `<div style="margin:8px 0"><b>${p.name}</b>${workerLine(state, p, shop)}</div>`).join("");
    const ads = AD_CAMPAIGNS.map((c) => `<div class="row" style="margin:6px 0"><span>${c.name}<div class="muted">${c.days} дн. · поток ×${c.flow}</div></span><button class="mini" data-act="campaign" data-id="${c.id}" ${state.campaign ? "disabled" : ""}>${formatMoney(c.cost)}</button></div>`).join("");

    const cities = CITY_IDS.filter((id) => !state.shops.some((s) => s.cityId === id)).map((id) => {
      const c = CITIES[id];
      const open = cityUnlocked(state.reputation, id);
      return `<div class="row" style="margin:8px 0">
        <div><b>${c.name}</b><div class="muted">${open ? "аренда " + formatMoney(c.rent) + "/день" : "нужна выше репутация"}</div></div>
        <button class="mini" data-act="branch" data-id="${id}" ${open ? "" : "disabled"}>${formatMoney(c.branchCost)}</button>
      </div>`;
    }).join("") || `<p class="muted">Все доступные города уже в сети.</p>`;

    return `${shopSwitch(state)}
      <section class="card">
        <h2>Оборудование</h2>
        ${gear}
        <div class="row" style="margin-top:8px"><span>Ещё один пост</span><button class="mini" data-act="bay">Купить</button></div>
      </section>
      <section class="card">
        <h2>Люди</h2>
        ${staff}
        <p class="muted">Управляющий сам принимает подходящие заказы, пока вы заняты или в другом городе. Гайки он не крутит. Без него филиал получает меньше машин.</p>
        <p class="muted">Найм, курсы и переводы — на доске найма.</p>
      </section>
      <section class="card">
        <h2>Реклама сервиса</h2>
        ${state.campaign ? `<p class="muted">Идёт: ${state.campaign.name}, ещё ${state.campaign.left} дн.</p>` : ""}
        ${ads}
      </section>
      <section class="card span-2">
        <h2>Филиалы</h2>
        <p class="muted">Каждый день сеть платит ${formatMoney(costs.total)}: аренда ${formatMoney(costs.rent)}, зарплаты ${formatMoney(costs.wages)}. С двумя сервисами поставщики дают оптовую скидку.</p>
        ${cities}
        <div class="actions">
          ${platform.ads && adsUnlocked(state) ? `<button class="btn" data-act="ad">Бонус за ролик</button>` : ""}
          <button class="btn" data-act="replay-intro">Вступление</button>
          <button class="btn danger" data-act="new-game">Новая игра</button>
        </div>
      </section>`;
  }

  function roleName(role) {
    if (role === "owner") return "владелец";
    if (role === "manager") return "управляющий";
    return "механик";
  }

  function sceneSpotReady() {
    return Boolean(root.querySelector("#scene")?.dataset.spot);
  }

  function coachTarget(state) {
    const step = currentLearn(state);
    if (!step) return null;
    if (step.id === "earn" && state.paused) return root.querySelector("button.speed[data-speed='1']");
    if (step.target === "offer") return document.querySelector("[data-act='accept']");
    if (step.target === "bay") return root.querySelector(".jobtag");
    if (step.target === "build") {
      if (sceneSpotReady()) return null;
      return root.querySelector("[data-build='store']") || root.querySelector("[data-build]");
    }
    if (step.id === "store") {
      if (panel !== "store") return null;
      if (!storeSupplierPicked || !supplierCarriesOpenPart(state)) {
        const carrier = carrierForPart(state, openPartsOf(state)[0]) || SUPPLIERS.vint;
        return root.querySelector(`[data-act='supplier'][data-id='${carrier.id}']`);
      }
      const picked = openPartsOf(state).some((id) => (cart[id] || 0) > 0);
      if (!picked) {
        const partId = openPartsOf(state).find((id) => SUPPLIERS[supplierId]?.parts.includes(id));
        return partId ? root.querySelector(`[data-act='cart-inc'][data-id='${partId}']`) : null;
      }
      return root.querySelector("#store-checkout [data-act='order']");
    }
    if (step.target === "counter") return null;
    if (step.target === "rest") {
      if (sceneSpotReady()) return null;
      return root.querySelector("[data-build='rest']");
    }
    if (step.target === "cash") return root.querySelector("#cash-btn") || root.querySelector("#balance");
    if (step.target === "hire") return root.querySelector("#hire-btn");
    if (step.target === "world") return root.querySelector("#world-btn");
    if (step.target === "friends") return root.querySelector("#friends-btn");
    if (step.target === "shop") return root.querySelector("#shop-btn");
    return null;
  }

  function placeCoach(state) {
    const coach = root.querySelector("#coach");
    if (currentLearn(state)?.id === "rest" && !sceneSpotReady()) {
      root.querySelector("[data-build='rest']")?.scrollIntoView({ inline: "center", block: "nearest" });
    }
    root.querySelectorAll(".guide-on").forEach((el) => el.classList.remove("guide-on"));
    const step = currentLearn(state);
    const target = coachTarget(state);
    const host = root.getBoundingClientRect();
    let left = null;
    let top = null;
    if (target && !target.hidden && target.getBoundingClientRect().width > 2) {
      target.classList.add("guide-on");
      const scrollKey = `${step?.id || ""}:${target.dataset.act || ""}:${target.dataset.id || ""}`;
      if (scrollKey !== coachScrollKey) {
        coachScrollKey = scrollKey;
        target.scrollIntoView({ block: "center", inline: "nearest" });
      }
      const box = target.getBoundingClientRect();
      left = box.left - host.left + box.width / 2 - 10;
      top = box.top - host.top - 22;
    } else if (step) {
      const kind = (step.id === "upgrade" || step.id === "rest") && sceneSpotReady() ? "spot" : step.target;
      const mark = scene.marker?.(kind);
      if (mark) {
        left = mark.left - host.left - 10;
        top = mark.top - host.top - 28;
      }
    }
    if (!coach || left == null) {
      if (coach) coach.hidden = true;
      return;
    }
    coach.hidden = false;
    coach.style.left = `${left}px`;
    coach.style.top = `${top}px`;
  }

  function render(state) {
    coachState = state;
    state.heldOfferId = openOfferId;
    if (openOfferId && !(state.offers || []).some((offer) => offer.id === openOfferId)) hideModal();
    advanceLearn(state);
    paintNav(state);
    const shopBtn = root.querySelector("#shop-btn");
    const hireBtn = root.querySelector("#hire-btn");
    const friendsBtn = root.querySelector("#friends-btn");
    const worldBtn = root.querySelector("#world-btn");
    const cashBtn = root.querySelector("#cash-btn");
    const balance = root.querySelector("#balance");
    const balanceValue = root.querySelector("#balance-value");
    if (shopBtn) shopBtn.hidden = !(featureOpen(state, "shop") && shopAvailable(state));
    if (hireBtn) hireBtn.hidden = !featureOpen(state, "hire");
    if (friendsBtn) friendsBtn.hidden = !featureOpen(state, "friends");
    if (worldBtn) worldBtn.hidden = !featureOpen(state, "world");
    const adsBtn = root.querySelector("#ads-btn");
    if (adsBtn) adsBtn.hidden = !(platform.ads && adsUnlocked(state) && !state.firstAdSeen);
    if (cashBtn) cashBtn.hidden = !featureOpen(state, "cash");
    const moneyText = formatMoney(state.money);
    if (balanceValue) balanceValue.textContent = moneyText;
    if (balance) {
      balance.classList.toggle("long", moneyText.length > 10);
      balance.classList.toggle("huge", moneyText.length > 14);
      balance.setAttribute("aria-label", "Касса, баланс " + moneyText);
    }
    if (panel === "shop" && !shopAvailable(state)) panel = null;
    if (panel === "friends" && !featureOpen(state, "friends")) panel = null;
    if (panel === "cash" && !featureOpen(state, "cash")) panel = null;
    if (panel === "cash") noteLearn(state, "cash");
    if (panel === "store" && currentLearn(state)?.id !== "store") noteLearn(state, "store");
    if (panel === "counter") noteLearn(state, "jobs");
    if (panel === "hire") noteLearn(state, "hire");
    if (panel === "world") noteLearn(state, "world");
    if (panel === "friends") noteLearn(state, "friends");
    if (panel === "shop") noteLearn(state, "shop");
    const season = seasonOf(state.day);
    const prog = reputationProgress(state.reputation);
    stats.innerHTML = `
      <span class="chip ${state.reputation < 35 ? "bad" : "ok"}">${prog.level.name} · ${Math.round(state.reputation)}</span>
      <span class="chip">день ${state.day}</span>
      <span class="chip">${CITIES[currentShop(state).cityId].name}</span>
      <span class="chip">${SEASON_NAMES[season]}</span>
      <span class="repbar" title="${prog.next ? "до «" + prog.next.name + "»" : "высший уровень"}"><i style="width:${Math.round(prog.ratio * 100)}%"></i></span>`;
    const storeHint = storeLearnHint(state);
    comment.textContent = storeHint ? "Рэджи: " + storeHint : (learnGoal(state) || state.comment);
    const head = root.querySelector(".top");
    if (head) root.style.setProperty("--head", `${Math.ceil(head.getBoundingClientRect().height)}px`);
    root.style.setProperty("--comment-h", `${Math.max(28, Math.ceil(comment.getBoundingClientRect().height || 28))}px`);
    toastEl.classList.toggle("over-modal", !modal.hidden);
    clock.textContent = formatClock(state.minute);
    if (state.event) {
      eventBox.hidden = false;
      eventBox.textContent = state.event.name + ". " + state.event.text;
    } else eventBox.hidden = true;

    nav.querySelectorAll(".tab").forEach((el) => el.classList.toggle("on", el.dataset.tab === tab));
    root.querySelectorAll(".speed").forEach((el) => {
      const sp = Number(el.dataset.speed);
      el.classList.toggle("on", sp === 0 ? state.paused : !state.paused && state.speed === sp);
    });

    scene.sync(state);
    scene.resize?.();
    const shopNow = currentShop(state);
    const cards = ["storage", "bay", "lift", "tire", "diag", "income", "speed", ...(featureOpen(state, "rest") ? ["rest"] : [])].map((id) => {
      const level = upgradeLevel(shopNow, id);
      if (level >= 100) return null;
      const build = (shopNow.builds || []).find((b) => b.track === id);
      return { id: id === "storage" ? "store" : id, track: id, name: UPGRADE_TRACKS[id].name, price: build ? 0 : upgradeCost(id, level), timer: build ? formatDuration(leftMs(build.readyAt)) : "" };
    }).filter(Boolean);
    const icons = { bay: "🛠️", lift: "⬆️", tire: "🛞", diag: "📟", store: "📦", income: "₽", speed: "⏱", rest: "🛋" };
    const shown = cards;
    buildbar.innerHTML = shown.map((c) => `<button class="build-card ${buildKind === c.id ? "on" : ""}" data-build="${c.id}" type="button"><i>${icons[c.id] || "＋"}</i><b>${c.name}</b><span>${c.timer || formatMoney(c.price)}</span></button>`).join("");
    const titles = { store: "Склад", buy: "Приёмка", hire: "Найм", rent: "Аренда", demand: "Спрос", net: "Сеть", counter: "Стойка", cash: "Касса", ads: "Реклама", gear: "Оборудование", world: "Мир", shop: "Магазин", friends: REFERRAL.title };
    buildbar.hidden = Boolean(panel) || !featureOpen(state, "build");
    if (!panel) {
      overlay.hidden = true;
    } else {
      overlay.hidden = false;
      overlayTitle.textContent = titles[panel] || "Меню";
      if (panel === "store") {
        const html = renderStore(state) + `<button class="btn primary" data-act="restock">Быстрый дозаказ для открытых работ</button>`;
        if (html !== storeHtml) {
          const top = overlayBody.scrollTop;
          overlayBody.innerHTML = html;
          overlayBody.scrollTop = top;
          storeHtml = html;
        }
      } else {
        storeHtml = "";
        if (panel === "buy") overlayBody.innerHTML = renderBuy(state);
        else if (panel === "hire" || panel === "rent") overlayBody.innerHTML = renderHire(state);
        else if (panel === "demand" || panel === "map") overlayBody.innerHTML = renderDemand(state) + renderNet(state);
        else if (panel === "counter") overlayBody.innerHTML = renderCounter(state);
        else if (panel === "cash") overlayBody.innerHTML = renderCash(state);
        else if (panel === "ads") overlayBody.innerHTML = renderAds(state);
        else if (panel === "gear") overlayBody.innerHTML = renderGear(state) + renderUpgrades(state);
        else if (panel === "world") overlayBody.innerHTML = renderWorld(state);
        else if (panel === "shop") overlayBody.innerHTML = shopAvailable(state) ? renderShop(state) : `<p class="muted">Магазин откроется после первой рекламы.</p>`;
        else if (panel === "friends") overlayBody.innerHTML = renderFriends(state);
        else overlayBody.innerHTML = renderNet(state);
      }
    }

    refreshStaffMeter(state);

    if (menuOpen) {
      showMenu();
    } else if (!state.introDone || introReplay) {
      showIntro();
    } else if (showGuide(state)) {
      /* обучение идёт по одному */
    } else if (platform.ads && adsUnlocked(state) && !state.firstAdSeen && !adLater) {
      showModal(`<h2>Реклама открылась</h2><p>Можно посмотреть ролик и получить бонус. Магазин откроется после этого показа.</p><div class="actions"><button class="btn primary" data-act="ad">Смотреть ролик</button><button class="btn" data-act="ad-later">Позже</button></div>`);
    } else if (state.skinOffers?.length && shopAvailable(state)) {
      const offer = state.skinOffers[0];
      const skin = SKINS.find((s) => s.id === offer.skinId);
      showModal(`<h2>Пробный скин закончился</h2><p>${skin?.name || "Скин"} снова можно купить навсегда. Бонус пропадёт, если не купить.</p><div class="actions"><button class="btn primary" data-act="buy-skin" data-id="${offer.skinId}">Купить · ${formatMoney(skin?.price || 0)}</button><button class="btn" data-act="dismiss-skin" data-id="${offer.skinId}">Не сейчас</button></div>`);
    } else if (state.summary) {
      const s = state.summary;
      showModal(`<h2>День ${s.day} закрыт</h2>
        <p>За день: ${signedMoney(s.dayDelta ?? s.moneyDelta ?? 0)}</p>
        <p>Ночью: ${signedMoney(s.nightDelta ?? 0)}</p>
        <p>Касса: ${formatMoney(s.money)}</p>
        <p>Репутация: ${s.reputation}</p>
        <button class="btn primary" data-act="summary">К следующему дню</button>`);
    } else if (resumeId) {
      const html = resumeHtml(state);
      if (html) showModal(html);
      else resumeId = null;
    } else if ((state.catNotices || []).length && state.introDone && state.tutorialDone && !currentLearn(state)) {
      showModal(catNoticeHtml(state));
    } else if (state.poach && poachLater !== state.poach.staffId && state.introDone && state.tutorialDone && !currentLearn(state)) {
      showPoach(state);
    }
    renderDeliveries(state);
    renderStock(state);
    renderFineBadge(state);
    renderStoreCheckout(state);
    placeCoach(state);
    localizeTree(root);
  }

  function handleLocal(state, act, id, data) {
    if (act === "supplier") {
      if (!SUPPLIERS[id] || !supplierUnlocked(state.reputation, id)) return { redraw: true };
      supplierId = id;
      cart = emptyCart();
      storeSupplierPicked = true;
      return { redraw: true };
    }
    if (act === "cart-inc") {
      cart[id] = (cart[id] || 0) + 1;
      return { redraw: true };
    }
    if (act === "cart-add") {
      cart[id] = (cart[id] || 0) + Math.max(1, Number(data.count || 1));
      return { redraw: true };
    }
    if (act === "cart-dec") {
      cart[id] = Math.max(0, (cart[id] || 0) - 1);
      return { redraw: true };
    }
    if (act === "defer") {
      defer = !defer;
      return { redraw: true };
    }
    if (act === "order") {
      const res = placeOrder(state, currentShop(state).id, supplierId, cart, defer);
      if (!res.ok) toast(res.reason);
      else {
        toast("Заказ ушёл поставщику");
        cart = emptyCart();
        scene.playTruck();
        noteLearn(state, "store");
      }
      return { redraw: true, save: true };
    }
    if (act === "restock") {
      const res = quickRestock(state, currentShop(state).id);
      toast(res.ok ? "Дозаказ ушёл поставщику" : res.reason);
      if (res.ok) {
        scene.playTruck();
        noteLearn(state, "store");
      }
      return { redraw: true, save: true };
    }
    if (act === "close-overlay") {
      panel = null;
      tab = "floor";
      return { redraw: true };
    }
    if (act === "talk" || act === "praise" || act === "bonus" || act === "raise") {
      const shopId = data.shop || currentShop(state).id;
      const res = act === "talk" ? talkToStaff(state, shopId, id)
        : act === "praise" ? praiseStaff(state, shopId, id)
        : act === "bonus" ? bonusStaff(state, shopId, id)
        : raiseStaff(state, shopId, id);
      if (!res.ok) toast(res.reason);
      else {
        scene.say(id, res.line);
        staffOpen = id;
        showModal(staffCard(state, id));
      }
      return { redraw: true, save: act !== "talk" };
    }
    if (act === "move") {
      const res = moveStaff(state, data.shop || currentShop(state).id, id, data.job);
      toast(res.ok ? "Мастер переставлен" : res.reason);
      if (!res.ok && res.needBay) showModal(bayOffer(state, res.reason));
      return { redraw: true, save: true };
    }
    if (act === "place-hire") {
      const shop = currentShop(state);
      const job = shop.jobs.find((j) => j.status !== "working");
      const res = job ? assignJob(state, shop.id, job.id, id) : { ok: false, reason: "Пока нет машины в очереди" };
      toast(res.ok ? "Мастер на посту" : res.reason);
      hideModal();
      return { redraw: true, save: true };
    }
    if (act === "accept") {
      const res = acceptOffer(state, id);
      hideModal();
      if (!res.ok && !res.gone && res.reason) toast(res.reason);
      return { redraw: true, save: true };
    }
    if (act === "reject") {
      rejectOffer(state, id);
      hideModal();
      return { redraw: true, save: true };
    }
    if (act === "stock-part") {
      if (!featureOpen(state, "store")) {
        toast("Склад откроется после первого стеллажа");
        return { redraw: true };
      }
      focusPart = id;
      const shop = currentShop(state);
      const carrier = Object.values(SUPPLIERS).find((item) => supplierUnlocked(state.reputation, item.id) && item.parts.includes(id));
      if (carrier && !SUPPLIERS[supplierId]?.parts.includes(id)) supplierId = carrier.id;
      panel = "store";
      tab = "store";
      overlayBody.scrollTop = 0;
      return { redraw: true };
    }
    if (act === "save-rank-name") {
      const input = root.querySelector("#rank-name");
      const saved = saveRankName(input?.value || "");
      if (!saved.ok) {
        toast(saved.reason);
        return { redraw: true };
      }
      toast("Имя сохранено");
      return { redraw: true, save: true };
    }
    if (act === "order-job-parts") {
      const shop = currentShop(state);
      const job = shop.jobs.find((item) => item.id === id);
      if (!job) {
        hideModal();
        return { redraw: true };
      }
      if (!featureOpen(state, "store")) {
        toast("Склад откроется после первого стеллажа");
        return { redraw: true };
      }
      const need = partsNeed(job.jobId, job.tierId);
      cart = emptyCart();
      for (const [partId, qty] of Object.entries(need)) {
        const lack = Math.max(0, qty - (shop.inventory[partId] || 0));
        if (lack) cart[partId] = lack;
      }
      hideModal();
      panel = "store";
      tab = "store";
      overlayBody.scrollTop = 0;
      return { redraw: true };
    }
    if (act === "order-parts") {
      const offer = state.offers.find((item) => item.id === id);
      const shop = currentShop(state);
      if (!offer) {
        hideModal();
        return { redraw: true };
      }
      if (!featureOpen(state, "store")) {
        toast("Склад откроется после первого стеллажа");
        return { redraw: true };
      }
      const miss = missingOfferParts(shop, offer.jobId, offer.tierId);
      offer.keepWaiting = true;
      cart = emptyCart();
      for (const [partId, qty] of Object.entries(miss)) cart[partId] = qty;
      hideModal();
      panel = "store";
      tab = "store";
      overlayBody.scrollTop = 0;
      return { redraw: true };
    }
    if (act === "shop") {
      selectShop(state, id);
      return { redraw: true };
    }
    if (act === "upgrade-store") {
      const res = buyUpgrade(state, currentShop(state).id, "storage", 1);
      toast(res.ok ? "Стеллаж начали улучшать" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "upgrade") {
      const count = data.count === "max" ? Math.max(1, maxAffordable(state, currentShop(state), id)) : Number(data.count || 1);
      const res = buyUpgrade(state, currentShop(state).id, id, count);
      toast(res.ok ? "Улучшение началось" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "shorten") {
      return { redraw: true, save: true, adShorten: id };
    }
    if (act === "lootbox") {
      const res = openLootbox(state);
      toast(res.ok ? res.text : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "buy-skin") {
      const res = buySkin(state, id);
      toast(res.ok ? "Скин куплен" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "equip-skin") {
      const res = equipSkin(state, data.staff, id);
      toast(res.ok ? "Скин надет" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "dismiss-skin") {
      dismissSkinOffer(state, id);
      hideModal();
      return { redraw: true, save: true };
    }
    if (act === "shop-go") {
      selectShop(state, id);
      panel = null;
      return { redraw: true };
    }
    if (act === "open-shop") {
      if (!shopAvailable(state) || !featureOpen(state, "shop")) return { redraw: true };
      panel = "shop";
      noteLearn(state, "shop");
      return { redraw: true };
    }
    if (act === "subscribe") {
      return { redraw: false, subscribe: true };
    }
    if (act === "open-world") {
      panel = "world";
      return { redraw: true };
    }
    if (act === "cash") {
      if (!featureOpen(state, "cash")) {
        toast("Рэджи покажет кассу позже");
        return { redraw: true };
      }
      panel = "cash";
      tab = "cash";
      overlayBody.scrollTop = 0;
      noteLearn(state, "cash");
      return { redraw: true };
    }
    if (act === "gear") {
      const res = buyEquipment(state, currentShop(state).id, id);
      toast(res.ok ? "Оборудование начали ставить" : res.reason);
      if (res.ok) scene.playTruck();
      return { redraw: true, save: true };
    }
    if (act === "resume") {
      resumeId = id;
      hireShopId = currentShop(state).id;
      return { redraw: true };
    }
    if (act === "close-resume") {
      resumeId = null;
      hideModal();
      return { redraw: true };
    }
    if (act === "ad-later") {
      adLater = true;
      hideModal();
      return { redraw: true };
    }
    if (act === "poach-later") {
      poachLater = state.poach?.staffId || "";
      hideModal();
      return { redraw: true };
    }
    if (act === "hire-shop") {
      hireShopId = id;
      return { redraw: true };
    }
    if (act === "open-rent") {
      if (!shopAvailable(state)) return { redraw: true };
      panel = "rent";
      tab = "hire";
      hideModal();
      overlayBody.scrollTop = 0;
      return { redraw: true };
    }
    if (act === "rent") {
      const res = rentLegendary(state, currentShop(state).id, id);
      toast(res.ok ? "Легендарный мастер вышел на работу" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "rent-ad") {
      return { redraw: false, adRent: true };
    }
    if (act === "hire-rush") {
      const res = hireRushMaster(state, data.shop || currentShop(state).id, data.job, id);
      toast(res.ok ? "Мастер нанят и ускоряет ремонт" : res.reason);
      if (res.ok) hideModal();
      return { redraw: true, save: true };
    }
    if (act === "hire") {
      const res = hireCandidate(state, id, hireShopId || currentShop(state).id);
      toast(res.ok ? "Сотрудник нанят" : res.reason);
      if (res.ok) {
        resumeId = null;
        hideModal();
        const shop = currentShop(state);
        if (res.role === "manager") {
          showModal(`<h2>Управляющий на месте</h2><p>Он сам принимает подходящие заказы, пока вы заняты. Гайки управляющий не крутит.</p><button class="btn primary" data-act="close-resume">Понятно</button>`);
        } else if (freeBayCount(shop) <= 0) {
          showModal(bayOffer(state, "Все посты заняты, новому мастеру некуда встать."));
        } else {
          showModal(`<h2>Поставить на пост?</h2><p>Свободный пост есть. Можно сразу дать мастеру машину из очереди.</p><div class="actions"><button class="btn primary" data-act="place-hire" data-id="${res.staffId}">Поставить на пост</button><button class="btn" data-act="close-resume">Позже</button></div>`);
        }
      }
      return { redraw: true, save: true };
    }
    if (act === "train") {
      const res = trainStaff(state, data.shop || currentShop(state).id, id);
      toast(res.ok ? "Курс начался" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "fire") {
      const res = fireStaff(state, data.shop || currentShop(state).id, id);
      toast(res.ok ? "Сотрудник уволен" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "transfer") {
      const res = transferStaff(state, id, data.shop);
      toast(res.ok ? "Сотрудник переведён" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "assign") {
      const res = assignJob(state, currentShop(state).id, id, data.staff);
      toast(res.ok ? "Мастер назначен" : res.reason);
      if (!res.ok && res.needBay) showModal(bayOffer(state, res.reason));
      else if (res.ok) hideModal();
      return { redraw: true, save: true };
    }
    if (act === "bay") {
      const res = buyBay(state, currentShop(state).id);
      toast(res.ok ? "Пост построен" : res.reason);
      if (res.ok) {
        hideModal();
        panel = null;
        tab = "floor";
      }
      return { redraw: true, save: true };
    }
    if (act === "campaign") {
      const res = startCampaign(state, id);
      toast(res.ok ? "Реклама запущена" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "price") {
      const res = setPriceLevel(state, id);
      toast(res.ok ? "Цены обновлены" : res.reason);
      return { redraw: true, save: true };
    }
    if (act === "retain") {
      const res = retainWorker(state, id || "raise");
      toast(res.ok ? "Мастер остался" : res.reason);
      if (res.ok) {
        poachLater = "";
        hideModal();
      }
      return { redraw: true, save: true };
    }
    if (act === "branch") {
      const res = openBranch(state, id);
      toast(res.ok ? "Филиал открыт" : res.reason);
      if (res.ok) selectShop(state, res.shopId);
      return { redraw: true, save: true };
    }
    if (act === "intro-next" || act === "intro-skip") {
      if (act === "intro-skip" || introStep >= INTRO.length - 1) {
        state.introDone = true;
        state.tutorialDone = true;
        introReplay = false;
        introStep = 0;
        hideModal();
      } else introStep += 1;
      return { redraw: true, save: true };
    }
    if (act === "replay-intro") {
      introReplay = true;
      introStep = 0;
      return { redraw: true };
    }
    if (act === "guide-next" || act === "guide-skip") {
      const guide = guideById(guideId);
      if (act === "guide-skip" || !guide || guideStep >= guide.steps.length - 1) {
        if (guideId) markGuide(state, guideId);
        guideId = null;
        guideStep = 0;
        clearGuideMark();
        hideModal();
      } else guideStep += 1;
      return { redraw: true, save: true };
    }
    if (act === "menu") {
      showMenu();
      return { redraw: false };
    }
    if (act === "menu-continue" || act === "close-resume") {
      menuOpen = false;
    }
    if (act === "menu-continue") {
      hideModal();
      return { redraw: true };
    }
    if (act === "menu-invite") {
      return { redraw: false, invite: true };
    }
    if (act === "copy-ref") {
      const text = id === "code" ? referralView.code : referralView.link;
      navigator.clipboard?.writeText(text || "").then(() => toast("Скопировано"), () => toast("Не удалось скопировать"));
      return { redraw: false };
    }
    if (act === "share-ref") {
      return { redraw: false, invite: true };
    }
    if (act === "apply-ref") {
      const input = overlayBody.querySelector("#ref-code");
      referralDraft = input?.value || referralDraft;
      return { redraw: true, save: true, applyRef: referralDraft };
    }
    if (act === "tutorial") {
      state.tutorialDone = true;
      state.introDone = true;
      hideModal();
      return { redraw: true, save: true };
    }
    if (act === "summary") {
      state.summary = null;
      hideModal();
      return { redraw: true, save: true };
    }
    if (act === "fine-open") {
      showFineOffer(state);
      return { redraw: false };
    }
    if (act === "fine-buy") {
      const res = buyFineOffer(state);
      toast(res.ok ? "Хорошие детали на складе" : res.reason);
      if (res.ok) hideModal();
      return { redraw: true, save: true };
    }
    if (act === "fine-refuse") {
      refuseFineOffer(state);
      hideModal();
      toast("Предложение отклонено");
      return { redraw: true, save: true };
    }
    if (act === "fine-ad") return { redraw: false, fineAd: true };
    if (act === "fine-donate") return { redraw: false, fineDonate: true };
    if (act === "cat-notice") {
      state.catNotices = [];
      hideModal();
      return { redraw: true, save: true };
    }
    if (act === "new-game") {
      showModal(`<h2>Начать заново?</h2><p>Текущее сохранение пропадёт.</p>
        <div class="actions"><button class="btn danger" data-act="confirm-new">Да, с нуля</button>
        <button class="btn" data-act="cancel-new">Отмена</button></div>`);
      return { redraw: false };
    }
    if (act === "cancel-new") {
      hideModal();
      return { redraw: true };
    }
    return null;
  }

  function bayOffer(state, text) {
    const price = bayPrice(currentShop(state));
    return `<h2>Постов не хватает</h2><p>${text}</p>${price ? `<button class="btn primary" data-act="bay">Купить пост · ${formatMoney(price)}</button>` : ""}<button class="btn" data-act="close-resume">Закрыть</button>`;
  }

  function handleScene(state, hit, id) {
    const shop = currentShop(state);
    if (hit === "offer") {
      const offer = state.offers.find((o) => o.id === id);
      if (!offer) {
        hideModal();
        toast("Машина уже уезжает");
        return { redraw: true };
      }
      openOfferId = offer.id;
      state.heldOfferId = offer.id;
      showModal(`<div class="job-title"><i class="job-mark">${jobIcon(offer.jobId)}</i><h2>${JOBS[offer.jobId].name}</h2></div><p>${offer.car} · ${tierName(offer.tierId)} · ${formatMoney(offer.pay)}</p><p>Ремонт около ${leftText(estimateRepairMinutes(shop, offer.jobId, offer.tierId))}</p><p>${stockLine(shop, offer.jobId, offer.tierId)}</p><p class="muted">${offerHint(shop, offer)}</p>${lateOfferHtml(state, shop, offer.jobId, offer.tierId, null)}<div class="actions">${offerActions(state, shop, offer)}<button class="btn" data-act="close-resume">Закрыть</button></div>`);
      return { redraw: true };
    }
    if (hit === "job" || hit === "bay") {
      const job = hit === "job" ? shop.jobs.find((j) => j.id === id) : shop.jobs.find((j) => j.status !== "working");
      if (hit === "bay" && Number(id) >= shop.bays) {
        showModal(bayOffer(state, "Этого поста ещё нет."));
        return { redraw: false };
      }
      if (!job) {
        toast(freeBayCount(shop) ? "Пост свободен, очереди нет" : "Пост занят");
        return { redraw: false };
      }
      const hands = shop.staff.filter((p) => p.role !== "manager");
      const worker = shop.staff.find((p) => p.id === job.mechanicId);
      const need = partsNeed(job.jobId, job.tierId);
      const missing = Object.entries(need).filter(([partId, qty]) => stockOf(shop, partId) < qty).map(([partId]) => PARTS[partId].name);
      const status = job.status === "working" ? "В ремонте" : missing.length || job.status === "waiting_parts" ? "Ждёт детали" : "В очереди";
      const left = job.status === "working" ? `осталось ${leftText(Math.max(0, (job.need || 0) - (job.progress || 0)))}` : `ремонт около ${leftText(estimateRepairMinutes(shop, job.jobId, job.tierId))}`;
      const master = worker ? `Мастер: ${worker.name}` : "Мастер ещё не назначен";
      const lack = missing.length ? `<p>Не хватает: ${missing.join(", ")}</p>` : "";
      const order = missing.length || job.status === "waiting_parts" ? `<button class="btn primary" data-act="order-job-parts" data-id="${job.id}">Заказать детали</button>` : "";
      const assign = job.status === "working" ? "" : `<div class="actions">${hands.map((p) => `<button class="btn" data-act="assign" data-id="${job.id}" data-staff="${p.id}">${p.name.split(" ")[0]} · ${staffStatus(shop, p, state.day)}</button>`).join("")}</div>`;
      showModal(`<div class="job-title"><i class="job-mark">${jobIcon(job.jobId)}</i><h2>${JOBS[job.jobId].name}</h2></div><p>${job.car}</p><p>${status}. ${master}. ${left}.</p><p>${stockLine(shop, job.jobId, job.tierId, job)}</p>${lack}${assign}<div class="actions">${order}<button class="btn" data-act="close-resume">Закрыть</button></div>`);
      return { redraw: false };
    }
    if (hit === "build-spot") {
      const gear = id === "lift" || id === "tire" || id === "diag";
      const act = id === "bay" ? "bay" : id === "store" ? "upgrade-store" : gear ? "gear" : "upgrade";
      const local = handleLocal(state, act, id === "bay" || id === "store" ? null : id, { count: 1 });
      buildKind = null;
      scene.setBuild(null);
      return local || { redraw: true };
    }
    if (hit === "buy-bay") {
      showModal(bayOffer(state, "Можно построить ещё один пост."));
      return { redraw: false };
    }
    if (hit === "worker") {
      staffOpen = id;
      showModal(staffCard(state, id));
      return { redraw: false };
    }
    const panels = { shelves: "store", gate: "buy", board: "hire", ads: "ads", map: "demand", cash: "cash", counter: "counter", gear: "gear", sign: "counter", rest: "gear" };
    if (panels[hit]) {
      const need = { store: "store", buy: "buy", hire: "hire", ads: "shop", demand: "demand", counter: "jobs", gear: "build", cash: "cash" }[panels[hit]];
      if (need && !featureOpen(state, need)) {
        toast("Рэджи покажет это позже");
        return { redraw: true };
      }
      if (panels[hit] === "ads" && !shopAvailable(state)) {
        toast("Магазин откроется после первой рекламы");
        return { redraw: true };
      }
      panel = panels[hit];
      tab = panel;
      if (panel === "store") {
        focusPart = "";
        storeSupplierPicked = false;
        if (!supplierCarriesOpenPart(state)) supplierId = tireSupplierId(state);
      }
      overlayBody.scrollTop = 0;
      return { redraw: true };
    }
    return { redraw: false };
  }

  function frame(now, speed, paused) {
    scene.frame(now, speed, paused);
    if (coachState) placeCoach(coachState);
    localizeTree(root.querySelector("#bubbles"));
    localizeTree(root.querySelector("#build-hint"));
    localizeTree(root.querySelector("#scene-load"));
  }

  return { render, handleLocal, handleScene, handleBack, frame, toast, hideModal, showModal, showMenu, showExit };
}
