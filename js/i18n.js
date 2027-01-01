/** Язык интерфейса. Сайт и VK остаются на русском. Яндекс берёт язык из SDK. */

import { EN as BASE } from "./i18n-en.js?v=20270101e";
import { EN_MORE } from "./i18n-en-more.js?v=20270101e";

const EN = { ...BASE, ...EN_MORE };

let locale = "ru";
let templates = [];

export function getLocale() {
  return locale;
}

function escapeReg(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compileTemplates() {
  templates = Object.keys(EN)
    .filter((key) => /\{[a-zA-Z0-9_]+\}/.test(key))
    .map((ru) => {
      const keys = [];
      let pattern = "^";
      let last = 0;
      const marks = /\{([a-zA-Z0-9_]+)\}/g;
      let mark;
      while ((mark = marks.exec(ru))) {
        pattern += escapeReg(ru.slice(last, mark.index));
        keys.push(mark[1]);
        pattern += "(.+?)";
        last = mark.index + mark[0].length;
      }
      pattern += escapeReg(ru.slice(last)) + "$";
      return { ru, en: EN[ru], keys, re: new RegExp(pattern), weight: ru.replace(/\{[a-zA-Z0-9_]+\}/g, "").length };
    })
    .sort((a, b) => b.weight - a.weight || b.ru.length - a.ru.length);
}

export function setLocale(next) {
  locale = next === "en" ? "en" : "ru";
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
    document.title = locale === "en" ? "Krysavto" : "Крысавто";
  }
  if (locale === "en") compileTemplates();
  else templates = [];
  return locale;
}

export function t(text) {
  if (locale !== "en" || text == null) return text;
  return translate(String(text));
}

export function tf(template, vars = {}) {
  const raw = String(template ?? "");
  const source = locale === "en" ? (EN[raw] || raw) : raw;
  return source.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => {
    const value = vars[key] == null ? "" : String(vars[key]);
    return locale === "en" ? translate(value) : value;
  });
}

function applyPatterns(text) {
  let out = text;
  out = out.replace(/(\d+)\s*мин/g, "$1 min");
  out = out.replace(/(\d+)\s*с(?![А-Яа-яЁё])/g, "$1 s");
  out = out.replace(/(\d+)\s*ч(?![А-Яа-яЁё])/g, "$1 h");
  out = out.replace(/(\d+)\s*д(?![А-Яа-яЁё])/g, "$1 d");
  out = out.replace(/день\s+(\d+)/g, "day $1");
  out = out.replace(/День\s+(\d+)/g, "Day $1");
  out = out.replace(/ур\.\s*(\d+)/g, "lv. $1");
  out = out.replace(/(\d+)\s*ур\./g, "$1 lv.");
  out = out.replace(/(\d+)\s*дн\./g, "$1 d");
  out = out.replace(/(\d+)\s*г\./g, "$1 y");
  out = out.replace(/(\d+)\s*лет(?![А-Яа-яЁё])/g, "$1 years");
  out = out.replace(/(\d+)\s*пост\./g, "$1 bays");
  out = out.replace(/(\d+)\s*день(?![А-Яа-яЁё])/g, "$1 day");
  out = out.replace(/(\d+)\s*дня(?![А-Яа-яЁё])/g, "$1 days");
  out = out.replace(/(\d+)\s*дней(?![А-Яа-яЁё])/g, "$1 days");
  out = out.replace(/(\d+)\s*место(?![А-Яа-яЁё])/g, "$1 slot");
  out = out.replace(/(\d+)\s*места(?![А-Яа-яЁё])/g, "$1 slots");
  out = out.replace(/(\d+)\s*мест(?![А-Яа-яЁё])/g, "$1 slots");
  return out;
}

function translatePerson(name) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length < 2 || parts.length > 3) return name;
  const mapped = parts.map((part) => EN[part] || "");
  if (mapped.some((part) => !part)) return name;
  return mapped.join(" ");
}

function translateInner(text, depth) {
  const raw = String(text ?? "");
  if (!raw || locale !== "en" || depth > 6) return raw;
  if (EN[raw] && !/\{[a-zA-Z0-9_]+\}/.test(raw)) return EN[raw];
  const trimmed = raw.trim();
  if (trimmed !== raw && EN[trimmed] && !/\{[a-zA-Z0-9_]+\}/.test(trimmed)) {
    return raw.replace(trimmed, EN[trimmed]);
  }
  if (trimmed.startsWith("✓ ")) {
    const rest = translateInner(trimmed.slice(2), depth + 1);
    if (rest !== trimmed.slice(2)) return raw.replace(trimmed, "✓ " + rest);
  }
  if (trimmed.startsWith("«") && trimmed.endsWith("»") && trimmed.length > 2) {
    const inner = translateInner(trimmed.slice(1, -1), depth + 1);
    if (inner !== trimmed.slice(1, -1)) return raw.replace(trimmed, "«" + inner + "»");
  }

  for (const item of templates) {
    const match = trimmed.match(item.re);
    if (!match) continue;
    let en = item.en;
    let ok = true;
    item.keys.forEach((key, index) => {
      const piece = match[index + 1];
      const translated = translateInner(piece, depth + 1);
      if (/[А-Яа-яЁё]/.test(translated)) ok = false;
      en = en.split(`{${key}}`).join(translated);
    });
    if (ok && !/[А-Яа-яЁё]/.test(en)) return raw === trimmed ? en : raw.replace(trimmed, en);
  }

  for (const sep of [" · ", " — ", ", ", "; "]) {
    if (!trimmed.includes(sep)) continue;
    const bits = trimmed.split(sep);
    if (bits.length < 2) continue;
    const next = bits.map((bit) => translateInner(bit, depth + 1));
    if (next.every((bit, index) => bit !== bits[index] || !/[А-Яа-яЁё]/.test(bit)) && next.every((bit) => !/[А-Яа-яЁё]/.test(bit))) {
      const joined = next.join(sep);
      return raw === trimmed ? joined : raw.replace(trimmed, joined);
    }
  }

  const patterned = applyPatterns(trimmed);
  if (patterned !== trimmed) {
    if (!/[А-Яа-яЁё]/.test(patterned)) return raw === trimmed ? patterned : raw.replace(trimmed, patterned);
    const again = translateInner(patterned, depth + 1);
    if (again !== patterned && !/[А-Яа-яЁё]/.test(again)) return raw === trimmed ? again : raw.replace(trimmed, again);
  }

  const person = translatePerson(trimmed);
  if (person !== trimmed) return raw === trimmed ? person : raw.replace(trimmed, person);
  return raw;
}

export function translate(text) {
  const raw = String(text ?? "");
  if (!raw || locale !== "en") return raw;
  return translateInner(raw, 0);
}

const ATTRS = ["title", "aria-label", "placeholder", "alt"];

export function localizeTree(root) {
  if (locale !== "en" || !root) return;
  const doc = root.ownerDocument || document;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (!node.nodeValue || !/[А-Яа-яЁё]/.test(node.nodeValue)) continue;
    const next = translate(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
  }
  const elements = root.querySelectorAll ? [root, ...root.querySelectorAll("*")] : [root];
  for (const el of elements) {
    if (!el.getAttribute) continue;
    for (const attr of ATTRS) {
      const value = el.getAttribute(attr);
      if (value && /[А-Яа-яЁё]/.test(value)) el.setAttribute(attr, translate(value));
    }
  }
}

function visible(el) {
  if (!el || el.nodeType !== 1) return false;
  if (el.closest("[hidden]")) return false;
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (!style) return true;
  if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
  return true;
}

export function leftoverCyrillic(root = document.body) {
  if (!root) return [];
  const found = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue || "";
    if (!/[А-Яа-яЁё]/.test(text)) continue;
    if (!visible(node.parentElement)) continue;
    found.add(text.trim());
  }
  const elements = root.querySelectorAll ? [root, ...root.querySelectorAll("*")] : [root];
  for (const el of elements) {
    if (!visible(el) || !el.getAttribute) continue;
    for (const attr of ATTRS) {
      const value = el.getAttribute(attr);
      if (value && /[А-Яа-яЁё]/.test(value)) found.add(value.trim());
    }
  }
  return [...found].filter(Boolean);
}
