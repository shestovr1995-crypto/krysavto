/** Скины Рэджи и мастеров. Бесплатные — только вид, платные дают умеренный бонус. */

export const SKINS = [
  { id: "bandana", name: "Красная бандана", paid: false, unlock: "start", fur: 0x8a5536, belly: 0xc4a07a, suit: 0x8a3b32, hat: "bandana", band: 0xd1322c, bonus: {} },
  { id: "kerchief-blue", name: "Синяя косынка", paid: false, unlock: "jobs3", fur: 0x8a5536, belly: 0xc4a07a, suit: 0x2f5f86, hat: "bandana", band: 0x3d7ea6, bonus: {} },
  { id: "cap-canvas", name: "Холщовая кепка", paid: false, unlock: "jobs8", fur: 0x7a6248, belly: 0xd2b79a, suit: 0x6d5a3c, hat: "cap", band: 0xc4a46a, bonus: {} },
  { id: "apron-grey", name: "Серый фартук", paid: false, unlock: "storage2", fur: 0x6b5344, belly: 0xd7c2ae, suit: 0x8d8a86, hat: null, band: 0x8d8a86, bonus: {} },
  { id: "scarf-stripe", name: "Полосатый шарф", paid: false, unlock: "rep48", fur: 0xa67c52, belly: 0xe0c4a4, suit: 0x3f6b4a, hat: "scarf", band: 0xd4a017, bonus: {} },
  { id: "fur-ash", name: "Пепельная шерсть", paid: false, unlock: "rep64", fur: 0x8d8a86, belly: 0xd9d3cb, suit: 0x4a5560, hat: null, band: 0x8d8a86, bonus: {} },
  { id: "suit-amber", name: "Янтарный комбинезон", paid: true, price: 22000, fur: 0x8a5536, belly: 0xc4a07a, suit: 0xd0892a, hat: "cap", band: 0xf0c27a, bonus: { speed: 0.04 } },
  { id: "coat-ink", name: "Чернильный халат", paid: true, price: 26000, fur: 0x5c4638, belly: 0xcbb39a, suit: 0x243044, hat: null, band: 0x7ea0b5, bonus: { income: 0.05 } },
  { id: "helm-brass", name: "Латунный шлем", paid: true, price: 30000, fur: 0x8a5536, belly: 0xc4a07a, suit: 0x6a5330, hat: "helm", band: 0xd4a017, bonus: { speed: 0.03, rep: 0.1 } },
  { id: "jacket-night", name: "Ночная куртка", paid: true, price: 36000, fur: 0x4a4038, belly: 0xc4b49a, suit: 0x1d2a44, hat: "visor", band: 0x7ea0b5, bonus: { income: 0.04, speed: 0.02 } },
  { id: "visor-lime", name: "Лаймовый козырёк", paid: true, price: 24000, fur: 0x7d746c, belly: 0xe7cfc0, suit: 0x3f8a4a, hat: "visor", band: 0xb6e36a, bonus: { rep: 0.18 } },
  { id: "master-crimson", name: "Багровый мастер", paid: true, price: 42000, fur: 0x8a5536, belly: 0xc4a07a, suit: 0x8e2430, hat: "helm", band: 0xc4493a, bonus: { speed: 0.05 } },
  { id: "epic-garage", name: "Эпический комбинезон", paid: true, subscription: true, price: 0, fur: 0x6a3f78, belly: 0xe0c4a4, suit: 0x5b2d86, hat: "helm", band: 0xd4a017, bonus: { speed: 0.06, income: 0.04 } },
];

export function skinById(id) {
  return SKINS.find((skin) => skin.id === id) || SKINS[0];
}

export function skinUnlocked(state, skin) {
  if (!skin || skin.paid) return Boolean(state?.ownedSkins?.includes(skin.id));
  if (skin.unlock === "start") return true;
  if (skin.unlock === "jobs3") return (state.stats?.jobsDone || 0) >= 3;
  if (skin.unlock === "jobs8") return (state.stats?.jobsDone || 0) >= 8;
  if (skin.unlock === "storage2") return (state.shops || []).some((shop) => (shop.upgrades?.storage || shop.storageLevel || 0) >= 2);
  if (skin.unlock === "rep48") return (state.reputation || 0) >= 48;
  if (skin.unlock === "rep64") return (state.reputation || 0) >= 64;
  return false;
}

export function unlockHint(skin) {
  if (skin.subscription) return "по подписке";
  if (skin.paid) return "покупается навсегда";
  return {
    start: "доступен сразу",
    jobs3: "после 3 заказов",
    jobs8: "после 8 заказов",
    storage2: "после 2 ур. стеллажа",
    rep48: "репутация 48",
    rep64: "репутация 64",
  }[skin.unlock] || "";
}

export function activeSkin(person, now = Date.now()) {
  if (!person) return skinById("bandana");
  if (person.skinUntil && person.skinUntil <= now) return skinById(person.skinPrev || person.skinId || "bandana");
  return skinById(person.skinId || (person.role === "owner" ? "bandana" : "apron-grey"));
}

export function skinBonus(person, key, now = Date.now()) {
  const skin = activeSkin(person, now);
  return skin?.bonus?.[key] || 0;
}

export function shopSkinBonus(shop, key, now = Date.now()) {
  let best = 0;
  for (const person of shop?.staff || []) best = Math.max(best, skinBonus(person, key, now));
  return best;
}

export function skinPreview(skin) {
  const fur = "#" + skin.fur.toString(16).padStart(6, "0");
  const suit = "#" + skin.suit.toString(16).padStart(6, "0");
  const band = "#" + skin.band.toString(16).padStart(6, "0");
  const hat = skin.hat === "cap" || skin.hat === "helm"
    ? `<ellipse cx="32" cy="16" rx="14" ry="6" fill="${band}"/><rect x="20" y="10" width="24" height="8" rx="3" fill="${band}"/>`
    : skin.hat === "visor"
      ? `<path d="M16 20h32l-4 6H20z" fill="${band}"/>`
      : skin.hat === "scarf"
        ? `<path d="M18 28c8 8 20 8 28 0" fill="none" stroke="${band}" stroke-width="4"/>`
        : skin.hat === "bandana"
          ? `<path d="M14 22c8-10 28-10 36 0-8-2-14-3-18-3s-12 1-18 3z" fill="${band}"/>`
          : "";
  return `<svg class="skin-preview" viewBox="0 0 64 72" aria-hidden="true">
    <ellipse cx="32" cy="66" rx="12" ry="3" fill="rgba(0,0,0,.25)"/>
    <ellipse cx="32" cy="46" rx="14" ry="16" fill="${suit}"/>
    <ellipse cx="32" cy="28" rx="15" ry="13" fill="${fur}"/>
    <ellipse cx="18" cy="24" rx="6" ry="8" fill="#c98478"/>
    <ellipse cx="46" cy="24" rx="6" ry="8" fill="#c98478"/>
    ${hat}
    <circle cx="27" cy="28" r="2.2" fill="#1a1412"/>
    <circle cx="37" cy="28" r="2.2" fill="#1a1412"/>
  </svg>`;
}

export function bonusText(skin) {
  const bits = [];
  if (skin.bonus?.speed) bits.push(`скорость +${Math.round(skin.bonus.speed * 100)}%`);
  if (skin.bonus?.income) bits.push(`доход +${Math.round(skin.bonus.income * 100)}%`);
  if (skin.bonus?.rep) bits.push(`репутация +${skin.bonus.rep}`);
  return bits.join(", ") || "без бонуса";
}
