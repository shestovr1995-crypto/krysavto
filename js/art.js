/** Портрет Рэджи: обрезанная морда. В сцене — узнаваемый силуэт без средневекового фона. */

import { holidayActive } from "./holiday.js?v=20270101h";

export const REGGIE_PORTRAIT = "assets/reggie.jpg";

export function ratSvg(size = 72) {
  const hat = holidayActive() ? `<i class="ny-hat" aria-hidden="true"></i>` : "";
  return `<span class="rat-wrap">${hat}<img class="rat" src="${REGGIE_PORTRAIT}" width="${size}" height="${size}" alt="Рэджи"></span>`;
}

export function reggieSprite() {
  return `<svg class="reggie-sprite" viewBox="0 0 64 84" aria-hidden="true">
    <ellipse cx="32" cy="80" rx="14" ry="3" fill="rgba(0,0,0,.28)"/>
    <ellipse cx="32" cy="58" rx="16" ry="18" fill="#8a5a3c"/>
    <ellipse cx="18" cy="28" rx="8" ry="10" fill="#c98478"/>
    <ellipse cx="46" cy="26" rx="8" ry="10" fill="#c98478"/>
    <ellipse cx="32" cy="34" rx="18" ry="16" fill="#9a6848"/>
    <ellipse cx="34" cy="42" rx="10" ry="7" fill="#c4a088"/>
    <path d="M14 24c6-12 16-16 22-16 8 0 16 5 20 14-8-3-14-4-22-4s-14 2-20 6z" fill="#c4332c"/>
    <path d="M46 22c8 2 14 10 16 18" fill="none" stroke="#c4332c" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="24" cy="32" rx="7" ry="6" fill="#1a1412"/>
    <path d="M18 30h14" stroke="#1a1412" stroke-width="2"/>
    <circle cx="40" cy="32" r="3.2" fill="#2a211c"/>
    <circle cx="41" cy="31" r="1.1" fill="#f4efe6"/>
    <ellipse cx="36" cy="42" rx="2.4" ry="1.8" fill="#6a4038"/>
    <path d="M30 46c3 3 8 3 11-1" fill="none" stroke="#5a3830" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="33" y="46" width="2.2" height="3.2" fill="#f3ead2"/>
    <rect x="36" y="46" width="2.2" height="3.2" fill="#f3ead2"/>
    <path d="M22 40h-10M23 44h-11M46 40h10M45 44h11" stroke="#d8c2b0" stroke-width="1"/>
  </svg>`;
}

export function carSvg() {
  return `<svg class="car-ico" viewBox="0 0 64 28" aria-hidden="true">
    <path d="M8 18h48l-4-8H20L14 18z" fill="#2ec4b6"/>
    <path d="M22 11h12v6H18z" fill="#7ad7ff"/>
    <path d="M36 11h12l3 6H36z" fill="#4db7ff"/>
    <circle cx="18" cy="20" r="4" fill="#2a2420"/>
    <circle cx="46" cy="20" r="4" fill="#2a2420"/>
  </svg>`;
}
