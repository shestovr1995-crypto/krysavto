/** Определение площадки по сборке и параметрам запуска. Без SDK. */

const YANDEX_HOST = /(^|\.)yandex\.(ru|com|by|kz|uz)$/i;

export const PLATFORM_IDS = [
  "web",
  "yandex",
  "vk",
  "android",
  "crazygames",
  "poki",
  "gamedistribution",
  "itch",
];

const FOREIGN = new Set(["crazygames", "poki", "gamedistribution", "itch"]);
const PACKED = new Set(PLATFORM_IDS.filter((id) => id !== "web"));

export function detectPlatform(input = {}) {
  const forced = String(input.forced || "").trim().toLowerCase();
  if (PLATFORM_IDS.includes(forced)) return forced;

  const search = String(input.search || "");
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const host = String(input.hostname || "").toLowerCase();
  const path = String(input.pathname || "");
  const queryPlatform = String(params.get("platform") || "").trim().toLowerCase();
  if (PLATFORM_IDS.includes(queryPlatform) && queryPlatform !== "web") return queryPlatform;

  if (params.get("vk_app_id") || params.get("vk_platform") || params.get("vk_ok_app_id") || params.get("vk_client") === "ok") {
    return "vk";
  }
  if (params.get("platform") === "yandex" || params.get("yandex") === "1") return "yandex";
  if (YANDEX_HOST.test(host) && (path.includes("/games/") || params.has("app-id") || input.yandexSdk)) return "yandex";
  if (input.yandexSdk && !params.get("vk_app_id")) return "yandex";
  return "web";
}

export function platformPayments(id) {
  return id === "yandex" || id === "vk";
}

/** Реальные донаты и подписка. На Android и зарубежных порталах выключены. */
export function platformDonations(id) {
  return id === "web" || id === "yandex" || id === "vk";
}

export function isForeignPortal(id) {
  return FOREIGN.has(id);
}

/** Сайт и Яндекс/VK ходят на свой сервер приглашений. Остальные сборки — нет. */
export function referralNetwork(id) {
  return id === "web" || id === "yandex" || id === "vk";
}

export function platformHasAds(id) {
  return id !== "itch";
}

/** Сборка площадки остаётся сборкой площадки, даже если SDK не ответил. */
export function idAfterSdkFailure(forced) {
  const id = String(forced || "").trim().toLowerCase();
  if (PACKED.has(id)) return id;
  return "web";
}

export function localeFor(id, browserLang) {
  const lang = String(browserLang || "").toLowerCase();
  if (id === "yandex") {
    if (!lang || lang.startsWith("ru")) return "ru";
    return "en";
  }
  if (!isForeignPortal(id)) return "ru";
  return lang.startsWith("ru") ? "ru" : "en";
}
