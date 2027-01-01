/** Понятные значки работ и деталей. Один набор для сцены, склада и карточки заказа. */

const ICONS = {
  tires: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#2a2420"/><circle cx="24" cy="24" r="11" fill="#d9d3c7"/><circle cx="24" cy="24" r="4" fill="#2a2420"/><path d="M24 8v6M24 34v6M8 24h6M34 24h6" stroke="#f4efe6" stroke-width="2"/></svg>`,
  oil: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6c8 12 14 18 14 26a14 14 0 1 1-28 0c0-8 6-14 14-26z" fill="#e0a24a"/><path d="M18 30c2 4 8 5 12 1" fill="none" stroke="#fff6c8" stroke-width="2"/></svg>`,
  filter: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="12" y="10" width="24" height="28" rx="6" fill="#c4453c"/><rect x="16" y="16" width="16" height="4" fill="#ffe08a"/><rect x="16" y="24" width="16" height="4" fill="#ffe08a"/><rect x="16" y="32" width="16" height="3" fill="#ffe08a"/></svg>`,
  pads: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="16" fill="#8d8a86"/><circle cx="24" cy="24" r="7" fill="#2a2420"/><path d="M30 12h8v10h-6z" fill="#c4453c"/></svg>`,
  plugs: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="18" y="6" width="12" height="10" rx="2" fill="#d9d3c7"/><path d="M20 16h8v10l-4 4-4-4z" fill="#f0b429"/><path d="M24 30v10" stroke="#5ad7ff" stroke-width="3"/><path d="M18 36h12" stroke="#5ad7ff" stroke-width="2"/></svg>`,
  battery: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="14" width="32" height="22" rx="3" fill="#1f7f78"/><rect x="18" y="10" width="5" height="5" fill="#d9d3c7"/><rect x="26" y="10" width="5" height="5" fill="#d9d3c7"/><path d="M16 25h6M19 22v6M27 25h6" stroke="#fff6c8" stroke-width="2"/></svg>`,
  suspension: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 8h16M18 8v6c0 4 12 4 12 8s-12 4-12 8 12 4 12 8v4H16" fill="none" stroke="#5ad7ff" stroke-width="3"/><rect x="14" y="38" width="20" height="4" rx="1" fill="#8d8a86"/></svg>`,
  diag: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="10" width="32" height="22" rx="3" fill="#243044"/><path d="M12 24h6l3-7 4 12 3-5h8" fill="none" stroke="#2ec4b6" stroke-width="2"/><rect x="20" y="34" width="8" height="4" fill="#8d8a86"/></svg>`,
  service: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="12" y="8" width="24" height="32" rx="3" fill="#fff6e4" stroke="#c4453c" stroke-width="2"/><path d="M18 18h12M18 24h12M18 30h8" stroke="#243044" stroke-width="2"/><path d="M30 32l3 3 6-7" fill="none" stroke="#1f7a43" stroke-width="2"/></svg>`,
};

const JOB_ICON = {
  tires: "tires",
  oil: "oil",
  filters: "filter",
  service: "service",
  plugs: "plugs",
  brakes: "pads",
  battery: "battery",
  diag: "diag",
  suspension: "suspension",
};

export function partIcon(partId) {
  return ICONS[partId] || ICONS.service;
}

export function jobIcon(jobId) {
  return ICONS[JOB_ICON[jobId] || "service"] || ICONS.service;
}
