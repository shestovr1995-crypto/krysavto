/**
 * Платформенный адаптер.
 * Обычный сайт: localStorage и прежняя рекламная заглушка.
 * Яндекс Игры и VK/OK: SDK площадки, облако и настоящие покупки.
 */

import { SAVE_KEY } from "./catalog.js?v=20270101i";
import { showRewardedAd as showStubAd } from "./ads.js?v=20270101i";
import { ADS_CONFIG } from "./ads-config.js?v=20270101i";
import { detectPlatform, idAfterSdkFailure, localeFor, platformDonations, platformHasAds, platformPayments, referralNetwork } from "./platform-id.js?v=20270101i";
import { setLocale } from "./i18n.js?v=20270101i";
import { setPlatformDonations, setPlatformPayments } from "./purchases.js?v=20270101i";

const memory = new Map();
const RESET_KEY = "rat-garage-reset-v1";
const RESET_VERSION = "20261230-reset";
const CLOUD_GAP_MS = 20000;
const FULLSCREEN_GAP_MS = 60000;
const VK_CHUNK = 1800;
const VK_CALL_MS = 4000;

const adListeners = new Set();

function storage() {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    /* private mode */
  }
  return {
    getItem: (k) => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: (k) => memory.delete(k),
  };
}

export function applyOneTimeReset() {
  const store = storage();
  try {
    if (store.getItem(RESET_KEY) === RESET_VERSION) return false;
    store.removeItem(SAVE_KEY);
    memory.delete(SAVE_KEY);
    store.setItem(RESET_KEY, RESET_VERSION);
    return true;
  } catch {
    memory.delete(SAVE_KEY);
    memory.set(RESET_KEY, RESET_VERSION);
    return true;
  }
}

function savedAtOf(raw) {
  try {
    return Number(JSON.parse(raw)?.savedAt) || 0;
  } catch {
    return 0;
  }
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("sdk"));
    document.head.append(script);
  });
}

export const platform = {
  id: "web",
  lang: "ru",
  readyForAds: false,
  cloud: false,
  ysdk: null,
  player: null,
  payments: null,
  lastCloudAt: 0,
  lastFullscreenAt: 0,
  cloudRaw: "",
  cloudTimer: 0,
  initPromise: null,
  donations: true,
  ads: true,
  referralNet: true,
  crazy: null,
  gdReady: false,
  vkReady: false,

  init() {
    if (!this.initPromise) this.initPromise = this.start();
    return this.initPromise;
  },

  async start() {
    const forced = typeof window !== "undefined" ? window.RAT_PLATFORM : "";
    this.id = detectPlatform({
      forced,
      search: typeof location !== "undefined" ? location.search : "",
      hostname: typeof location !== "undefined" ? location.hostname : "",
      pathname: typeof location !== "undefined" ? location.pathname : "",
      yandexSdk: typeof window !== "undefined" && Boolean(window.YaGames),
    });
    this.applyGates();
    if (this.id === "yandex") await this.startYandex(forced);
    if (this.id === "vk") await this.startVk(forced);
    if (this.id === "crazygames") await this.startCrazy(forced);
    if (this.id === "poki") await this.startPoki(forced);
    if (this.id === "gamedistribution") await this.startGd(forced);
    if (this.id === "android") this.startAndroid();
    const browserLang = typeof navigator !== "undefined" ? (navigator.language || navigator.userLanguage || "") : "ru";
    let langHint = this.id === "crazygames" ? (this.crazyLocale || browserLang) : browserLang;
    if (this.id === "yandex") langHint = this.ysdk?.environment?.i18n?.lang || "ru";
    this.lang = localeFor(this.id, langHint);
    setLocale(this.lang);
    return this.id;
  },

  applyGates() {
    setPlatformPayments(platformPayments(this.id));
    setPlatformDonations(platformDonations(this.id));
    this.donations = platformDonations(this.id);
    this.ads = platformHasAds(this.id);
    this.referralNet = referralNetwork(this.id);
    if (typeof window !== "undefined") window.RAT_REFERRAL_OFF = !this.referralNet;
  },

  async startYandex(forced) {
    try {
      if (!window.YaGames) await loadScript("/sdk.js");
      this.ysdk = await window.YaGames.init();
      this.lang = this.ysdk?.environment?.i18n?.lang || "ru";
      try {
        this.player = await this.ysdk.getPlayer();
        this.cloud = Boolean(this.player);
      } catch {
        this.player = null;
      }
      try {
        this.payments = this.ysdk.getPayments ? await this.ysdk.getPayments() : this.ysdk.payments;
      } catch {
        this.payments = this.ysdk.payments || null;
      }
    } catch {
      this.id = idAfterSdkFailure(forced);
      this.cloud = false;
      this.applyGates();
    }
  },

  async startVk(forced) {
    try {
      if (!window.vkBridge) await loadScript("./vendor/vk-bridge.min.js");
      if (!vkClientPresent()) throw new Error("vk-offline");
      await vkSend("VKWebAppInit", {}, 8000);
      this.cloud = true;
      this.vkReady = true;
      vkSend("VKWebAppCheckNativeAds", { ad_format: "reward" }).catch(() => {});
      vkSend("VKWebAppCheckNativeAds", { ad_format: "interstitial" }).catch(() => {});
    } catch {
      this.vkReady = false;
      this.cloud = false;
      // Вне клиента VK страница остаётся обычной веб-игрой: localStorage, без окна оплаты.
      if (!forced || forced === "vk") this.id = "web";
      else this.id = idAfterSdkFailure(forced);
      this.applyGates();
    }
  },

  async startCrazy(forced) {
    try {
      if (!window.CrazyGames?.SDK) await loadScript("https://sdk.crazygames.com/crazygames-sdk-v3.js");
      await window.CrazyGames.SDK.init();
      this.crazy = window.CrazyGames.SDK;
      this.crazyLocale = this.crazy?.user?.systemInfo?.locale || "";
      try { this.crazy.game.loadingStart(); } catch { /* sdk */ }
      if (this.crazy?.data) this.cloud = true;
      if (this.crazy?.game?.settings?.muteAudio) this.notifyAd(true);
      this.crazy?.game?.addSettingsChangeListener?.((settings) => {
        if (settings?.muteAudio) this.notifyAd(true);
      });
    } catch {
      this.id = idAfterSdkFailure(forced);
      this.cloud = false;
      this.applyGates();
    }
  },

  async startPoki(forced) {
    try {
      if (!window.PokiSDK) await loadScript("https://game-cdn.poki.com/scripts/v2/poki-sdk.js");
      await window.PokiSDK.init();
    } catch {
      this.id = idAfterSdkFailure(forced);
      this.applyGates();
    }
  },

  async startGd(forced) {
    try {
      window.GD_OPTIONS = {
        gameId: ADS_CONFIG.gamedistribution.gameId,
        onEvent: (event) => this.onGdEvent(event),
      };
      if (!window.gdsdk) await loadScript("https://html5.api.gamedistribution.com/main.min.js");
      this.gdReady = true;
    } catch {
      this.id = idAfterSdkFailure(forced);
      this.applyGates();
    }
  },

  onGdEvent(event) {
    const name = event?.name || event;
    if (name === "SDK_GAME_PAUSE") {
      this.notifyAd(true);
      this.gameplay(false);
    }
    if (name === "SDK_GAME_START") {
      this.notifyAd(false);
      this.gameplay(true);
    }
  },

  startAndroid() {
    this.ads = Boolean(window.KrysAdsNative || window.KrysAds);
  },

  markReady() {
    if (this.readyForAds) return;
    this.readyForAds = true;
    try { this.ysdk?.features?.LoadingAPI?.ready(); } catch { /* sdk */ }
    try { this.crazy?.game?.loadingStop(); } catch { /* sdk */ }
    try { window.PokiSDK?.gameLoadingFinished?.(); } catch { /* sdk */ }
  },

  gameplay(active) {
    try {
      if (active) this.ysdk?.features?.GameplayAPI?.start();
      else this.ysdk?.features?.GameplayAPI?.stop();
    } catch { /* sdk */ }
    try {
      if (this.id === "crazygames" && this.crazy?.environment !== "disabled") {
        if (active) this.crazy.game.gameplayStart();
        else this.crazy.game.gameplayStop();
      }
    } catch { /* sdk */ }
    try {
      if (this.id === "poki") {
        if (active) window.PokiSDK?.gameplayStart?.();
        else window.PokiSDK?.gameplayStop?.();
      }
    } catch { /* sdk */ }
  },

  onAd(fn) {
    adListeners.add(fn);
    return () => adListeners.delete(fn);
  },

  notifyAd(active) {
    for (const fn of adListeners) fn(active);
  },

  save(raw) {
    storage().setItem(SAVE_KEY, raw);
    this.queueCloud(raw);
    return true;
  },

  load() {
    return storage().getItem(SAVE_KEY);
  },

  clear() {
    storage().removeItem(SAVE_KEY);
  },

  async loadBest() {
    const local = this.load();
    const cloud = await this.readCloud();
    if (cloud && savedAtOf(cloud) > savedAtOf(local || "")) return cloud;
    return local;
  },

  queueCloud(raw) {
    if (!this.cloud || !raw) return;
    this.cloudRaw = raw;
    const wait = Math.max(0, CLOUD_GAP_MS - (Date.now() - this.lastCloudAt));
    if (this.cloudTimer) return;
    this.cloudTimer = setTimeout(() => {
      this.cloudTimer = 0;
      this.flushCloud(false);
    }, wait);
  },

  async flushCloud(force = false) {
    if (!this.cloud || !this.cloudRaw) return;
    if (!force && Date.now() - this.lastCloudAt < CLOUD_GAP_MS) return;
    const raw = this.cloudRaw;
    try {
      if (this.id === "yandex" && this.player?.setData) {
        if (raw.length > 180000) return;
        await this.player.setData({ save: raw, savedAt: savedAtOf(raw) }, Boolean(force));
      } else if (this.id === "vk" && this.vkReady && window.vkBridge) {
        await writeVkSave(raw);
      } else if (this.id === "crazygames" && this.crazy?.data?.setItem) {
        if (raw.length > 900000) return;
        this.crazy.data.setItem(SAVE_KEY, raw);
      }
      this.lastCloudAt = Date.now();
    } catch {
      /* облако недоступно, локальная копия уже записана */
    }
  },

  async readCloud() {
    try {
      if (this.id === "yandex" && this.player?.getData) {
        const data = await this.player.getData(["save"]);
        return typeof data?.save === "string" ? data.save : "";
      }
      if (this.id === "vk" && this.vkReady && window.vkBridge) return await readVkSave();
      if (this.id === "crazygames" && this.crazy?.data?.getItem) {
        const raw = this.crazy.data.getItem(SAVE_KEY);
        return typeof raw === "string" ? raw : "";
      }
    } catch {
      return "";
    }
    return "";
  },

  async showRewardedAd() {
    if (this.id === "itch" || !this.ads) return { rewarded: false, reason: "Реклама на этой площадке выключена" };
    if (!this.readyForAds && this.id !== "web") return { rewarded: false, reason: "Игра ещё загружается" };
    if (this.id === "web") return showStubAd();
    this.notifyAd(true);
    this.gameplay(false);
    try {
      if (this.id === "yandex") return await showYandexRewarded(this.ysdk);
      if (this.id === "vk") return await showVkAd("reward");
      if (this.id === "crazygames") return await showCrazyAd("rewarded");
      if (this.id === "poki") return await showPokiRewarded();
      if (this.id === "gamedistribution") return await showGdAd(true);
      if (this.id === "android") return await showAndroidAd("rewarded");
      return showStubAd();
    } finally {
      this.notifyAd(false);
      this.gameplay(true);
    }
  },

  async showFullscreenAd(now = Date.now()) {
    if (this.id === "web" || this.id === "itch" || !this.ads || !this.readyForAds) return { shown: false };
    if (this.id !== "crazygames" && now - this.lastFullscreenAt < FULLSCREEN_GAP_MS) return { shown: false, skipped: true };
    this.lastFullscreenAt = now;
    this.notifyAd(true);
    this.gameplay(false);
    try {
      if (this.id === "yandex") return await showYandexFullscreen(this.ysdk);
      if (this.id === "vk") {
        const result = await showVkAd("interstitial");
        return { shown: Boolean(result.rewarded || result.shown) };
      }
      if (this.id === "crazygames") {
        const result = await showCrazyAd("midgame");
        return { shown: Boolean(result.rewarded || result.shown) };
      }
      if (this.id === "poki") return await showPokiCommercial();
      if (this.id === "gamedistribution") {
        const result = await showGdAd(false);
        return { shown: Boolean(result.shown || result.rewarded) };
      }
      if (this.id === "android") {
        const result = await showAndroidAd("interstitial");
        return { shown: Boolean(result.shown || result.rewarded) };
      }
      return { shown: false };
    } finally {
      this.notifyAd(false);
      this.gameplay(true);
    }
  },

  async purchase(productId) {
    if (!this.donations) return { ok: false, reason: "Донаты на этой площадке выключены" };
    if (this.id === "web" || !platformPayments(this.id)) {
      return { ok: false, reason: "Покупка площадки недоступна", web: true };
    }
    this.notifyAd(true);
    this.gameplay(false);
    try {
      if (this.id === "yandex") return await buyYandex(this.payments, productId);
      if (this.id === "vk") return await buyVk(productId);
      return { ok: false, reason: "Покупка недоступна" };
    } finally {
      this.notifyAd(false);
      this.gameplay(true);
    }
  },

  async restorePurchases() {
    if (this.id !== "yandex" || !this.payments?.getPurchases) return [];
    try {
      const list = await this.payments.getPurchases();
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  },

  async consumePurchase(token) {
    if (!token || !this.payments?.consumePurchase) return;
    try { await this.payments.consumePurchase(token); } catch { /* уже выдано */ }
  },

  async inviteFriends(code) {
    if (this.id !== "vk" || !this.vkReady || !window.vkBridge) return { ok: false, fallback: true };
    try {
      const data = await vkSend("VKWebAppShowInviteBox", {
        requestKey: String(code || "invite").slice(0, 32),
        message: "Заходи в Крысавто",
      }, 120000);
      return { ok: Boolean(data?.success) };
    } catch {
      return { ok: false, reason: "Приглашение не отправлено" };
    }
  },
};

function vkClientPresent() {
  const bridge = typeof window !== "undefined" ? window.vkBridge : null;
  if (!bridge) return false;
  const search = typeof location !== "undefined" ? location.search : "";
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (params.get("vk_app_id") || params.get("vk_platform") || params.get("vk_client") || params.get("vk_ok_app_id")) return true;
  try {
    // Любой iframe делает isEmbedded() истинным. Без параметров запуска VK это чужая рамка, и ждать VKWebAppInit нельзя.
    if (bridge.isWebView?.()) return true;
  } catch {
    /* мост без проверки окружения */
  }
  return false;
}

function vkSend(method, params, ms = VK_CALL_MS) {
  const bridge = window.vkBridge;
  if (!bridge?.send) return Promise.reject(new Error("vk-bridge"));
  let timer = 0;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("vk-timeout")), ms);
  });
  return Promise.race([bridge.send(method, params), timeout]).finally(() => clearTimeout(timer));
}

async function writeVkSave(raw) {
  const chunks = [];
  for (let i = 0; i < raw.length; i += VK_CHUNK) chunks.push(raw.slice(i, i + VK_CHUNK));
  const prev = await vkSend("VKWebAppStorageGet", { keys: ["rat_save_meta"] }).catch(() => null);
  const prevMeta = parseMeta(prev);
  await vkSend("VKWebAppStorageSet", {
    key: "rat_save_meta",
    value: JSON.stringify({ n: chunks.length, len: raw.length, savedAt: savedAtOf(raw) }),
  });
  for (let i = 0; i < chunks.length; i++) {
    await vkSend("VKWebAppStorageSet", { key: `rat_save_${i}`, value: chunks[i] });
  }
  const oldCount = prevMeta?.n || 0;
  for (let i = chunks.length; i < oldCount; i++) {
    await vkSend("VKWebAppStorageSet", { key: `rat_save_${i}`, value: "" });
  }
}

async function readVkSave() {
  const metaRaw = await vkSend("VKWebAppStorageGet", { keys: ["rat_save_meta"] });
  const meta = parseMeta(metaRaw);
  if (!meta?.n) return "";
  const keys = Array.from({ length: meta.n }, (_, i) => `rat_save_${i}`);
  const data = await vkSend("VKWebAppStorageGet", { keys });
  const map = keyMap(data);
  let raw = "";
  for (const key of keys) raw += map[key] || "";
  if (meta.len && raw.length !== meta.len) return "";
  return raw;
}

function keyMap(data) {
  const map = {};
  for (const row of data?.keys || []) map[row.key] = row.value || "";
  return map;
}

function parseMeta(data) {
  const raw = keyMap(data).rat_save_meta;
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function showYandexRewarded(ysdk) {
  return new Promise((resolve) => {
    if (!ysdk?.adv?.showRewardedVideo) {
      resolve({ rewarded: false });
      return;
    }
    let rewarded = false;
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    ysdk.adv.showRewardedVideo({
      callbacks: {
        onRewarded: () => { rewarded = true; },
        onClose: () => done({ rewarded }),
        onError: () => done({ rewarded: false }),
      },
    });
  });
}

function showYandexFullscreen(ysdk) {
  return new Promise((resolve) => {
    if (!ysdk?.adv?.showFullscreenAdv) {
      resolve({ shown: false });
      return;
    }
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    ysdk.adv.showFullscreenAdv({
      callbacks: {
        onClose: (wasShown) => done({ shown: Boolean(wasShown) }),
        onError: () => done({ shown: false }),
      },
    });
  });
}

async function showVkAd(format) {
  try {
    const checked = await vkSend("VKWebAppCheckNativeAds", { ad_format: format, use_waterfall: false }, 8000);
    if (!checked?.result) return { rewarded: false, shown: false };
    const shown = await vkSend("VKWebAppShowNativeAds", { ad_format: format, use_waterfall: false }, 120000);
    return { rewarded: Boolean(shown?.result), shown: Boolean(shown?.result) };
  } catch {
    return { rewarded: false, shown: false };
  }
}

async function buyYandex(payments, productId) {
  if (!payments?.purchase) return { ok: false, reason: "Покупки сейчас недоступны" };
  try {
    const purchase = await payments.purchase({ id: productId });
    if (purchase?.purchaseToken && payments.consumePurchase) {
      try { await payments.consumePurchase(purchase.purchaseToken); } catch { /* выдадим и так */ }
    }
    return { ok: true, productId: purchase?.productID || productId, token: purchase?.purchaseToken || "" };
  } catch {
    return { ok: false, reason: "Покупка не завершена" };
  }
}

async function buyVk(productId) {
  try {
    const data = await vkSend("VKWebAppShowOrderBox", { type: "item", item: productId }, 180000);
    if (!data?.success) return { ok: false, reason: "Покупка не завершена" };
    return { ok: true, productId, orderId: data.order_id || "" };
  } catch {
    return { ok: false, reason: "Покупка не завершена" };
  }
}

function showCrazyAd(kind) {
  return new Promise((resolve) => {
    const sdk = window.CrazyGames?.SDK;
    if (!sdk?.ad?.requestAd || sdk.environment === "disabled") {
      resolve({ rewarded: false, shown: false });
      return;
    }
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    try {
      sdk.ad.requestAd(kind, {
        adStarted: () => {},
        adFinished: () => done({ rewarded: kind === "rewarded", shown: true }),
        adError: () => done({ rewarded: false, shown: false }),
      });
    } catch {
      done({ rewarded: false, shown: false });
    }
  });
}

async function showPokiRewarded() {
  try {
    const ok = await window.PokiSDK.rewardedBreak();
    return { rewarded: Boolean(ok), shown: Boolean(ok) };
  } catch {
    return { rewarded: false, shown: false };
  }
}

async function showPokiCommercial() {
  try {
    await window.PokiSDK.commercialBreak();
    return { shown: true };
  } catch {
    return { shown: false };
  }
}

function showGdAd(rewarded) {
  return new Promise((resolve) => {
    const sdk = window.gdsdk;
    if (!sdk?.showAd) {
      resolve({ rewarded: false, shown: false });
      return;
    }
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const prev = window.GD_OPTIONS?.onEvent;
    window.GD_OPTIONS = window.GD_OPTIONS || {};
    window.GD_OPTIONS.onEvent = (event) => {
      prev?.(event);
      const name = event?.name || event;
      if (rewarded && name === "SDK_REWARDED_WATCH_COMPLETE") done({ rewarded: true, shown: true });
      if (name === "SDK_GAME_START") done({ rewarded: false, shown: true });
      if (name === "SDK_ERROR") done({ rewarded: false, shown: false });
    };
    Promise.resolve(rewarded ? sdk.showAd("rewarded") : sdk.showAd()).catch(() => done({ rewarded: false, shown: false }));
    setTimeout(() => done({ rewarded: false, shown: false }), 120000);
  });
}

function showAndroidAd(kind) {
  return new Promise((resolve) => {
    if (window.KrysAds?.show) {
      Promise.resolve(window.KrysAds.show(kind)).then((result) => {
        resolve({ rewarded: Boolean(result?.rewarded), shown: Boolean(result?.shown || result?.rewarded) });
      }).catch(() => resolve({ rewarded: false, shown: false }));
      return;
    }
    if (!window.KrysAdsNative?.show) {
      resolve({ rewarded: false, shown: false });
      return;
    }
    const id = `ad${Date.now()}`;
    const timer = setTimeout(() => {
      window.__krysAdDone = null;
      resolve({ rewarded: false, shown: false });
    }, 120000);
    window.__krysAdDone = (callbackId, rewarded, shown) => {
      if (callbackId !== id) return;
      clearTimeout(timer);
      window.__krysAdDone = null;
      resolve({ rewarded: Boolean(rewarded), shown: Boolean(shown || rewarded) });
    };
    try {
      window.KrysAdsNative.show(kind, id);
    } catch {
      clearTimeout(timer);
      resolve({ rewarded: false, shown: false });
    }
  });
}

export function createPlatform(kind = "web") {
  if (kind === "web" || kind === "local") return platform;
  return platform;
}
