/** Клиент реферальной программы. Награду пригласившему выдаёт только после ответа сервера. */

import { REFERRAL } from "./catalog.js?v=20270101g";
import { noteCash } from "./sim.js?v=20270101g";

const listeners = new Set();
const PLAYER_KEY = "rat-garage-player";
const NAME_KEY = "rat-garage-rank-name";

export const referralView = {
  ready: false,
  offline: false,
  code: "",
  link: "",
  invited: [],
  confirmed: 0,
  note: "",
  pendingCode: "",
  leaderboard: [],
};

function emit() {
  for (const fn of listeners) fn(referralView);
}

export function onReferral(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function inviteLink(code) {
  const url = new URL(location.href);
  url.searchParams.set("ref", code);
  return url.toString();
}

const REF_KEY = "rat-garage-ref";

export function playerKey() {
  try {
    const saved = localStorage.getItem(PLAYER_KEY) || "";
    if (/^[a-f0-9]{64}$/.test(saved)) return saved;
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    const key = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(PLAYER_KEY, key);
    return key;
  } catch {
    return "";
  }
}

export function rankNameDraft() {
  try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; }
}

export function checkRankName(name) {
  const clean = String(name || "").replace(/\s+/g, " ").trim();
  if (clean.length < 2 || clean.length > 20) return { ok: false, reason: "Имя: от 2 до 20 знаков" };
  if (/[<>&@"'`$\\{}\u0000-\u001f]/.test(clean)) return { ok: false, reason: "В имени нельзя использовать @ и знаки разметки" };
  return { ok: true, name: clean };
}

export function saveRankName(name) {
  const checked = checkRankName(name);
  if (!checked.ok) return checked;
  try { localStorage.setItem(NAME_KEY, checked.name); } catch { /* private mode */ }
  return checked;
}

export function captureInvite() {
  const code = new URLSearchParams(location.search).get("ref");
  if (code) {
    referralView.pendingCode = code.trim().toUpperCase();
    try { localStorage.setItem(REF_KEY, referralView.pendingCode); } catch { /* private mode */ }
  } else if (!referralView.pendingCode) {
    try { referralView.pendingCode = localStorage.getItem(REF_KEY) || ""; } catch { /* private mode */ }
  }
  return referralView.pendingCode;
}

function playerBody(state, extra = {}) {
  return {
    playerKey: playerKey(),
    name: rankNameDraft(),
    reputation: Math.round(state?.reputation || 0),
    earned: Math.floor(state?.stats?.earned || 0),
    jobsDone: state?.stats?.jobsDone || 0,
    activePlaySec: Math.floor(state?.activePlaySec || 0),
    ...extra,
  };
}

export function referralApiEnabled(hostname = typeof location !== "undefined" ? location.hostname : "") {
  if (typeof window !== "undefined" && window.RAT_REFERRAL_OFF) return false;
  if (typeof window !== "undefined" && window.RAT_REFERRAL_API) return true;
  const host = String(hostname || "").trim().toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
}

async function api(body) {
  if (!referralApiEnabled()) {
    throw new Error("Учёт приглашений сейчас недоступен. Награда пригласившему не выдаётся без подтверждения сервера.");
  }
  const key = playerKey();
  const res = await fetch("/api/referral", {
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    headers: {
      "x-rat-player": key,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.reason || "Сервер приглашений недоступен");
  return data;
}

export function applyReferralRewards(state, rewards) {
  const got = [];
  for (const reward of rewards || []) {
    if (!reward?.id || (state.referralClaimed || []).includes(reward.id)) continue;
    if (reward.kind === "ads") {
      const now = Date.now();
      state.adsFreeUntil = Math.max(state.adsFreeUntil || 0, now) + (reward.seconds || REFERRAL.weekSec) * 1000;
      got.push(reward.name || "Неделя без рекламы");
    } else if (reward.kind === "cash") {
      state.money += reward.money || 0;
      state.stats.earned += reward.money || 0;
      noteCash(state, "other", reward.money || 0, `Премия за друга: +${reward.money || 0} ₽`);
      got.push(reward.name || "Премия");
    } else if (reward.kind === "loot") {
      state.lootCredits = (state.lootCredits || 0) + (reward.count || 1);
      got.push(reward.name || "Ящик");
    }
    state.referralClaimed.push(reward.id);
  }
  return got;
}

function takeSnapshot(data) {
  referralView.ready = true;
  referralView.offline = false;
  referralView.code = data.code || "";
  referralView.link = data.code ? inviteLink(data.code) : "";
  referralView.invited = data.invited || [];
  referralView.confirmed = data.confirmed || 0;
  referralView.leaderboard = data.leaderboard || [];
}

export async function syncReferral(state) {
  captureInvite();
  let linked = false;
  if (referralView.pendingCode && !state.referralStarterApplied) {
    const applied = await applyInviteCode(state, referralView.pendingCode, false);
    if (applied.ok || applied.reason === "Код уже принят") {
      linked = applied.ok;
      referralView.pendingCode = "";
      try { localStorage.removeItem(REF_KEY); } catch { /* private mode */ }
    }
  }
  try {
    const data = await api({ action: "sync", ...playerBody(state) });
    takeSnapshot(data);
    referralView.note = "";
    if (data.starter && !state.referralStarterApplied) {
      state.money += data.starter.money || REFERRAL.starterMoney;
      noteCash(state, "other", data.starter.money || REFERRAL.starterMoney, `Стартовый бонус: +${data.starter.money || REFERRAL.starterMoney} ₽`);
      state.referralStarterApplied = true;
      referralView.note = "Стартовый бонус друга получен.";
    }
    const claimed = await api({ action: "claim", ...playerBody(state) });
    const got = applyReferralRewards(state, claimed.rewards || []);
    if (got.length) referralView.note = got.join(". ");
    emit();
    return { ok: true, changed: Boolean(linked || data.starter || got.length) };
  } catch (error) {
    referralView.ready = false;
    referralView.offline = true;
    referralView.note = "Учёт приглашений сейчас недоступен. Награда пригласившему не выдаётся без подтверждения сервера.";
    emit();
    return { ok: false, reason: error.message };
  }
}

export async function applyInviteCode(state, code, resync = true) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return { ok: false, reason: "Введите код" };
  try {
    const data = await api({
      action: "apply",
      code: clean,
      ...playerBody(state),
    });
    if (data.starter && !state.referralStarterApplied) {
      state.money += data.starter.money || REFERRAL.starterMoney;
      noteCash(state, "other", data.starter.money || REFERRAL.starterMoney, `Стартовый бонус: +${data.starter.money || REFERRAL.starterMoney} ₽`);
      state.referralStarterApplied = true;
    }
    if (resync) await syncReferral(state);
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}
