import { applyOneTimeReset, platform } from "./platform.js?v=20270101i";
import {
  activateSubscription,
  adsSkipView,
  adsUnlocked,
  advanceRealtime,
  applyWallClock,
  currentShop,
  pauseFineOffer,
  resumeFineOffer,
  takeFineByAd,
  takeFineByDonate,
  tickFineOffer,
  deserialize,
  dismissSummary,
  grantAdReward,
  grantAdRental,
  noteFirstAd,
  shortenUpgrade,
  newGame,
  noteActivePlay,
  releaseExpiredRentals,
  serialize,
  takeDeliveryNotice,
  takeEquipNotice,
  tick,
  claimHolidayGift,
} from "./sim.js?v=20270101i";
import { createUi } from "./ui.js?v=20270101i";
import { applyInviteCode, captureInvite, referralView, syncReferral } from "./referral.js?v=20270101i";
import { testPurchasesEnabled } from "./purchases.js?v=20270101i";
import { armMusic, holdMusic, musicEnabled, setMusicEnabled, stopMusic } from "./music.js?v=20270101i";

const root = document.getElementById("app");
let state = null;
let ui = null;
let acc = 0;
let last = performance.now();
let leftGame = false;
let adOpen = false;

function showEquipNotice() {
  const text = takeEquipNotice(state);
  if (text) ui.toast(text);
}

function showDeliveryNotice() {
  const text = takeDeliveryNotice(state);
  if (text) ui.toast(text);
}

function uiBlocksPlay() {
  const modal = document.getElementById("modal");
  const overlay = document.getElementById("overlay");
  return Boolean((modal && !modal.hidden) || (overlay && !overlay.hidden));
}

function gameplayActive() {
  return Boolean(state) && !leftGame && !adOpen && !state.paused && !state.summary && state.tutorialDone && !document.hidden && !uiBlocksPlay();
}

let gameplayMarked = null;

function syncGameplay() {
  const active = gameplayActive();
  if (gameplayMarked === active) return;
  gameplayMarked = active;
  platform.gameplay(active);
}

async function waitUntilPlayable() {
  const started = Date.now();
  while (Date.now() - started < 25000) {
    const load = document.getElementById("scene-load");
    if (load?.hidden) return;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}

async function watchRewarded() {
  if (adsSkipView(state)) return { rewarded: true };
  return platform.showRewardedAd();
}

async function inviteFriend() {
  if (!platform.referralNet) {
    ui.toast("Приглашения и внешние ссылки здесь выключены.");
    return;
  }
  if (platform.id === "vk") {
    const invited = await platform.inviteFriends(referralView.code || "invite");
    ui.toast(invited.ok ? "Приглашение отправлено" : (invited.reason || "Приглашение не отправлено"));
    return;
  }
  if (platform.id === "yandex") {
    const code = referralView.code || "";
    if (!code) {
      ui.toast("Код приглашения ещё не выдан");
      return;
    }
    navigator.clipboard?.writeText(code).then(() => ui.toast("Код скопирован"), () => ui.toast(`Код: ${code}`));
    return;
  }
  const unlocked = Boolean(state.firstAdSeen);
  const url = unlocked && referralView.link ? referralView.link : `${location.origin}${location.pathname}`;
  const payload = { title: "Крысавто", text: "Крысавто", url };
  const copy = () => navigator.clipboard?.writeText(url).then(() => ui.toast("Ссылка скопирована"), () => ui.toast("Ссылка готова"));
  if (navigator.share) navigator.share(payload).catch(() => copy());
  else copy();
}

async function payProduct(productId) {
  if (!platform.donations) return { ok: false, reason: "Донаты на этой площадке выключены" };
  if (platform.id === "web") {
    if (!testPurchasesEnabled()) return { ok: false, reason: "Доступно в версии на Яндекс Играх" };
    return { ok: true, test: true, web: true };
  }
  pauseFineOffer(state);
  const paid = await platform.purchase(productId);
  resumeFineOffer(state);
  return paid;
}

async function restorePaid() {
  const list = await platform.restorePurchases();
  let changed = false;
  for (const item of list) {
    const id = item.productID || item.productId;
    if (id === "fine-parts" && state.fineOffer) {
      const grant = takeFineByDonate(state, { paid: true });
      if (grant.ok) changed = true;
    }
    if (id === "shop-month") {
      const grant = activateSubscription(state, Date.now(), { paid: true });
      if (grant.ok) changed = true;
    }
    if (item.purchaseToken) await platform.consumePurchase(item.purchaseToken);
  }
  if (changed) save();
}

function loadOrNew(raw) {
  try {
    if (raw) {
      const loaded = deserialize(raw);
      applyWallClock(loaded);
      resumeFineOffer(loaded);
      return loaded;
    }
  } catch {
    /* битое сохранение */
  }
  return newGame();
}

function save() {
  try {
    platform.save(serialize(state));
  } catch {
    /* нет места */
  }
}

function frame(now) {
  const dt = Math.min(1500, now - last);
  last = now;
  const playing = gameplayActive();
  if (playing) {
    noteActivePlay(state, dt / 1000);
    acc += dt;
    let stepped = false;
    while (acc >= 1000) {
      acc -= 1000;
      tick(state, 1);
      stepped = true;
      if (state.summary) break;
    }
    if (stepped) {
      const adBefore = state.firstAdSeen;
      if (platform.id === "itch" && adsUnlocked(state) && !state.shopUnlocked) noteFirstAd(state);
      ui.render(state);
      showDeliveryNotice();
      if (state.summary) save();
      else if (!adBefore && state.firstAdSeen) save();
    }
  }
  ui.frame(now, state.paused ? 0 : 1, state.paused || Boolean(state.summary) || !state.tutorialDone || adOpen);
  syncGameplay();
  requestAnimationFrame(frame);
}

async function boot() {
  await platform.init();
  applyOneTimeReset();
  state = loadOrNew(await platform.loadBest());
  const holidayGift = claimHolidayGift(state);
  armMusic();
  platform.onAd((active) => {
    adOpen = active;
    holdMusic(active || document.hidden || leftGame);
    if (active) pauseFineOffer(state);
    else if (!document.hidden && !leftGame) resumeFineOffer(state);
    syncGameplay();
  });

  ui = createUi(root, {
    onRender: () => ui.render(state),
    onSpeed: (speed) => {
      if (speed === 0) {
        state.paused = true;
        pauseFineOffer(state);
      } else {
        state.paused = false;
        state.speed = 1;
        resumeFineOffer(state);
      }
      ui.render(state);
      syncGameplay();
      save();
    },
    onAction: async (act, id, data) => {
      if (act === "confirm-new") {
        platform.clear();
        state = newGame();
        ui.hideModal();
        ui.render(state);
        save();
        return;
      }
      if (act === "ad") {
        if (!adsUnlocked(state)) {
          ui.toast("Реклама откроется после 40 минут игры");
          return;
        }
        ui.hideModal();
        noteFirstAd(state);
        const result = await watchRewarded();
        if (result.rewarded) {
          const grant = grantAdReward(state);
          ui.toast(grant.ok ? "Бонус начислен" : grant.reason);
          save();
        }
        ui.render(state);
        return;
      }
      if (act === "summary") {
        dismissSummary(state);
        if (adsUnlocked(state) && state.firstAdSeen) await platform.showFullscreenAd();
      }
      if (act === "menu-music") {
        setMusicEnabled(!musicEnabled());
        ui.render(state);
        ui.showMenu(state);
        return;
      }
      if (act === "exit-game") {
        save();
        platform.flushCloud(true);
        stopMusic();
        leftGame = true;
        ui.hideModal();
        ui.showExit(true);
        syncGameplay();
        try { window.close(); } catch { /* браузер может не дать закрыть вкладку */ }
        return;
      }
      if (act === "resume-game") {
        leftGame = false;
        ui.showExit(false);
        applyWallClock(state);
        holdMusic(false);
        ui.render(state);
        syncGameplay();
        save();
        return;
      }
      const local = ui.handleLocal(state, act, id, data);
      if (!local) return;
      if (local.adShorten) {
        if (!adsUnlocked(state)) {
          ui.toast("Реклама откроется после 40 минут игры");
          return;
        }
        const result = await watchRewarded();
        if (result.rewarded) {
          const grant = shortenUpgrade(state, currentShop(state).id, local.adShorten);
          ui.toast(grant.ok ? "Срок улучшения сокращён" : grant.reason);
          save();
        }
        ui.render(state);
        return;
      }
      if (local.fineAd || local.fineDonate) {
        if (local.fineAd && !adsUnlocked(state)) {
          ui.toast("Реклама откроется после 40 минут игры");
          return;
        }
        pauseFineOffer(state);
        if (local.fineAd) {
          const result = await watchRewarded();
          if (result.rewarded) {
            const grant = takeFineByAd(state);
            ui.toast(grant.ok ? "Хорошие детали на складе" : grant.reason);
            if (grant.ok) ui.hideModal();
          } else ui.toast("Реклама не засчитана");
        } else {
          const paid = await payProduct("fine-parts");
          if (!paid.ok) ui.toast(paid.reason || "Покупка не завершена");
          else {
            const grant = takeFineByDonate(state, paid.web ? {} : { paid: true, test: false });
            ui.toast(grant.ok ? (grant.test ? "тестовый режим, деньги не списываются" : "Хорошие детали на складе") : grant.reason);
            if (grant.ok) ui.hideModal();
          }
        }
        resumeFineOffer(state);
        save();
        ui.render(state);
        return;
      }
      if (local.subscribe) {
        const paid = await payProduct("shop-month");
        if (!paid.ok) ui.toast(paid.reason || "Покупка не завершена");
        else {
          const res = activateSubscription(state, Date.now(), paid.web ? {} : { paid: true, test: false });
          ui.toast(res.ok ? (res.test ? "тестовый режим, деньги не списываются" : "Подписка включена") : res.reason);
          save();
        }
        ui.render(state);
        return;
      }
      if (local.invite) {
        await inviteFriend();
        return;
      }
      if (local.adRent) {
        if (!adsUnlocked(state)) {
          ui.toast("Реклама откроется после 40 минут игры");
          return;
        }
        const result = await watchRewarded();
        if (result.rewarded) {
          const grant = grantAdRental(state, currentShop(state).id);
          ui.toast(grant.ok ? "Легендарный мастер вышел на работу" : grant.reason);
          save();
        }
        ui.render(state);
        return;
      }
      if (act === "save-rank-name" && local.save) {
        const synced = await syncReferral(state);
        if (!synced.ok) ui.toast(synced.reason || "Имя сохранено на этом устройстве");
      }
      if (local.applyRef) {
        const applied = await applyInviteCode(state, local.applyRef);
        ui.toast(applied.ok ? "Код принят" : applied.reason);
        save();
        ui.render(state);
        return;
      }
      if (local.save) save();
      if (local.redraw) ui.render(state);
      syncGameplay();
    },
    onScene: (hit, id) => {
      const local = ui.handleScene(state, hit, id);
      if (local?.redraw) ui.render(state);
    },
  });

  captureInvite();
  ui.render(state);
  if (holidayGift.ok) {
    ui.toast(holidayGift.text);
    save();
  }
  showEquipNotice();
  showDeliveryNotice();
  await waitUntilPlayable();
  platform.markReady();
  syncGameplay();
  await restorePaid();
  if (platform.referralNet) {
    syncReferral(state).then((res) => {
      if (res.changed) {
        save();
        ui.render(state);
      }
    });
    setInterval(() => {
      syncReferral(state).then((res) => {
        if (res.changed) {
          save();
          ui.render(state);
        }
      });
    }, 20000);
  }
  requestAnimationFrame(frame);
  setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const shop of state.shops) {
      const before = shop.staff.length;
      releaseExpiredRentals(state, shop, now);
      if (shop.staff.length !== before) changed = true;
    }
    const buildsBefore = state.shops.reduce((n, shop) => n + (shop.builds || []).length, 0);
    if (!leftGame && !adOpen) {
      advanceRealtime(state, now);
      tickFineOffer(state, now, !state.paused && state.tutorialDone);
    }
    const buildsAfter = state.shops.reduce((n, shop) => n + (shop.builds || []).length, 0);
    if (buildsBefore !== buildsAfter) changed = true;
    for (const shop of state.shops) {
      if ((shop.builds || []).length) changed = true;
    }
    if ((changed || state.fineOffer) && !leftGame) ui.render(state);
    showEquipNotice();
  }, 1000);
  setInterval(save, 5000);
  const pauseAway = () => {
    pauseFineOffer(state);
    save();
    platform.flushCloud(true);
    holdMusic(true);
    platform.gameplay(false);
  };
  const resumeBack = () => {
    if (leftGame || adOpen) return;
    applyWallClock(state);
    resumeFineOffer(state);
    holdMusic(false);
    ui.render(state);
    showEquipNotice();
    showDeliveryNotice();
    save();
    syncGameplay();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseAway();
    else resumeBack();
  });
  window.addEventListener("blur", () => {
    holdMusic(true);
    platform.gameplay(false);
  });
  window.addEventListener("focus", () => {
    if (!document.hidden && !leftGame && !adOpen) {
      holdMusic(false);
      syncGameplay();
    }
  });
  window.addEventListener("pagehide", () => {
    pauseFineOffer(state);
    save();
    platform.flushCloud(true);
  });
  const onBack = () => {
    if (!ui) return false;
    const result = ui.handleBack();
    if (result === "redraw") {
      ui.render(state);
      syncGameplay();
      return true;
    }
    if (result) {
      ui.render(state);
      syncGameplay();
      return true;
    }
    return false;
  };
  window.krysavtoBack = onBack;
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (onBack()) event.preventDefault();
  });
}

boot();
