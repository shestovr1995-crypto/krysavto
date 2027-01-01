/** Изометрический автосервис: маршруты, камера, интерьер и двор. */

import * as THREE from "three";
import { DISTRICT_LOOK, JOBS } from "./catalog.js?v=20270101i";
import { jobIcon } from "./icons.js?v=20270101i";
import { formatDuration, freeStock, inventorySlots, partsNeed, storageOf } from "./economy.js?v=20270101i";
import { activeSkin } from "./skins.js?v=20270101i";
import { carKeyFor, carModel, hashSeed, loadModels, modelsReady, prop, tintCar } from "./models.js?v=20270101i";
import { currentShop, setJobOnBay, staffMood } from "./sim.js?v=20270101i";
import { featureOpen } from "./learn.js?v=20270101i";
import { UPGRADE_TRACKS, garageStage, restSlots, upgradeLevel } from "./upgrades.js?v=20270101i";
import { createFloorNav, PERSON_RADIUS } from "./nav.js?v=20270101i";
import { DRIVE_Z, IN_LANE_Z, OUT_LANE_Z, PARK_GAP, ROAD_Z, STALL_DEPTH, parkCapacity, parkOrder, parkPad, parkSlots } from "./lot.js?v=20270101i";
import { t } from "./i18n.js?v=20270101i";
import { holidayActive } from "./holiday.js?v=20270101i";

const FURN = 2.7;
const CHAR = 2.15;
const TREE = 2.4;
const APRON_Z = 6.55;
const BAY_Z = 0.45;
const EXIT_X = 26;

const MOOD = {
  доволен: "😊",
  спокоен: "🙂",
  недоволен: "😕",
  злится: "😠",
  "на курсе": "📘",
};

const STALL = {
  equip: { icon: "🔧", text: "Нет оборудования" },
  parts: { icon: "📦", text: "Нет деталей" },
  tier: { icon: "⭐", text: "Нет мастера нужного разряда" },
  bay: { icon: "🅿️", text: "Нет свободного поста" },
  hands: { icon: "🐀", text: "Нет свободного мастера" },
};

const FUR = [0x8d8a86, 0x6b5344, 0xc4b49a, 0x4a4038, 0xa67c52, 0x7d746c];
const SUIT = {
  common: 0x3d6f9a,
  experienced: 0x3f8a4a,
  epic: 0x7a4db0,
  legendary: 0xd4a017,
  manager: 0x2f7d78,
};

function leftText(seconds) {
  return formatDuration(seconds);
}

function mat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.02, ...extras });
}

function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addHitPad(car) {
  if (car.userData.hitPad) return car.userData.hitPad;
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 2.1, 3.6),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  pad.position.set(0, 1.05, 0);
  car.add(pad);
  car.userData.hitPad = pad;
  return pad;
}

function mark(obj, hit, id) {
  obj.userData.hit = hit;
  if (id != null) obj.userData.id = String(id);
  obj.traverse((child) => {
    child.userData.hit = hit;
    if (id != null) child.userData.id = String(id);
  });
  return obj;
}

function canvasTexture(draw, w = 256, h = 256, repeat = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function restSign() {
  return canvasTexture((ctx) => {
    ctx.fillStyle = "#f4efe6";
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = "#243044";
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(t("Комната отдыха"), 128, 42);
  }, 256, 64);
}

function signTexture(district = "") {
  return canvasTexture((ctx) => {
    ctx.fillStyle = "#14343c";
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = "#ff4fd8";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.strokeStyle = "#4de1ff";
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 480, 128);
    ctx.fillStyle = "#ffe08a";
    ctx.font = "bold 78px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t("Крысавто"), 256, district ? 70 : 86);
    if (district) {
      ctx.font = "bold 28px Trebuchet MS, sans-serif";
      ctx.fillText(t(district), 256, 122);
    }
  }, 512, 160);
}

function concreteTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#f0dcc0";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(70,80,90,${0.04 + (i % 5) * 0.015})`;
      ctx.fillRect((i * 47) % w, (i * 91) % h, 8, 3);
    }
    ctx.strokeStyle = "rgba(90,100,110,0.25)";
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }, 256, 256, 4);
}

function wallTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#fff4de";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#2ec4b6";
    ctx.fillRect(0, h - 28, w, 28);
    ctx.strokeStyle = "rgba(180,160,130,0.35)";
    for (let y = 18; y < h - 28; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }, 128, 128, 3);
}

function asphaltTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#3d4654";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      const n = 70 + (i * 13) % 40;
      ctx.fillStyle = `rgba(${n},${n + 4},${n + 8},0.35)`;
      ctx.fillRect((i * 29) % w, (i * 53) % h, 2, 2);
    }
  }, 128, 128, 8);
}

function limb(color, radius, length, pawColor = color) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 12), mat(color));
  mesh.position.y = -length / 2 - radius * 0.15;
  mesh.castShadow = true;
  const paw = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.35, 12, 10), mat(pawColor));
  paw.scale.set(1.15, 0.62, 1.45);
  paw.position.set(0, -length - radius * 0.85, 0.06);
  paw.castShadow = true;
  pivot.add(mesh, paw);
  return pivot;
}

function makeTail(color) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.05, 0.05, -0.14),
    new THREE.Vector3(0.16, 0.03, -0.3),
    new THREE.Vector3(0.24, 0.01, -0.46),
    new THREE.Vector3(0.16, 0.04, -0.62),
    new THREE.Vector3(0.04, 0.09, -0.76),
  ]);
  const tubular = 32;
  const radial = 8;
  const frames = curve.computeFrenetFrames(tubular, false);
  const positions = [];
  const normals = [];
  const indices = [];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const point = curve.getPointAt(t);
    const radius = 0.062 * (1 - t) * (1 - t) + 0.014 * t + 0.028 * (1 - t) * t;
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const angle = (j / radial) * Math.PI * 2;
      const nx = Math.cos(angle) * normal.x + Math.sin(angle) * binormal.x;
      const ny = Math.cos(angle) * normal.y + Math.sin(angle) * binormal.y;
      const nz = Math.cos(angle) * normal.z + Math.sin(angle) * binormal.z;
      positions.push(point.x + radius * nx, point.y + radius * ny, point.z + radius * nz);
      normals.push(nx, ny, nz);
    }
  }
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo, mat(color));
  mesh.castShadow = true;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), mat(color));
  tip.position.copy(curve.getPointAt(1));
  tip.castShadow = true;
  const tail = new THREE.Group();
  tail.position.set(0.02, 0.5, -0.24);
  tail.add(mesh, tip);
  return tail;
}

function makeRat(opts = {}) {
  const g = new THREE.Group();
  const furColor = opts.fur ?? 0x8a5536;
  const bellyColor = opts.belly ?? 0xc4a07a;
  const suitColor = opts.suit ?? null;
  const bandColor = opts.band ?? 0xd1322c;
  const fur = mat(furColor);
  const belly = mat(bellyColor);
  const cloth = suitColor ? mat(suitColor) : fur;
  const pawColor = opts.owner ? 0xc4a07a : 0xe7cfc0;

  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), cloth);
  hips.scale.set(1.05, 0.78, 0.9);
  hips.position.y = 0.5;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), cloth);
  body.scale.set(0.92, 1.18, 0.78);
  body.position.y = 0.78;
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), suitColor ? mat(suitColor) : belly);
  tummy.scale.set(0.78, 1.15, 0.48);
  tummy.position.set(0, 0.74, 0.16);
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), fur);
  neck.position.set(0, 1.08, 0.04);

  const head = new THREE.Group();
  head.position.set(0, 1.28, 0.06);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), fur);
  skull.scale.set(1.02, 0.92, 0.95);
  const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), fur);
  cheekL.position.set(-0.16, -0.04, 0.1);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.16;
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), belly);
  snout.scale.set(0.58, 0.5, 2.9);
  snout.position.set(0, -0.06, 0.4);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), mat(0xe39a92));
  nose.scale.set(1.05, 0.8, 0.9);
  nose.position.set(0, -0.03, 0.74);
  const toothL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 4, 8), mat(0xfff8ea));
  toothL.position.set(-0.04, -0.22, 0.68);
  toothL.rotation.x = 0.15;
  const toothR = toothL.clone();
  toothR.position.x = 0.04;
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), fur);
  earL.scale.set(1, 1.08, 0.42);
  earL.position.set(-0.34, 0.3, 0.02);
  earL.rotation.y = 0.55;
  earL.rotation.z = 0.25;
  const earR = earL.clone();
  earR.position.x = 0.34;
  earR.rotation.y = -0.55;
  earR.rotation.z = -0.25;
  const earInL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat(0xf3b4a8));
  earInL.scale.set(1, 1.08, 0.28);
  earInL.position.set(-0.34, 0.3, 0.1);
  earInL.rotation.y = 0.55;
  earInL.rotation.z = 0.25;
  const earInR = earInL.clone();
  earInR.position.x = 0.34;
  earInR.rotation.y = -0.55;
  earInR.rotation.z = -0.25;
  const eyeWhiteL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mat(0xf7f4ee));
  eyeWhiteL.position.set(-0.1, 0.05, 0.2);
  const eyeWhiteR = eyeWhiteL.clone();
  eyeWhiteR.position.x = 0.11;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mat(0x241e1a));
  eyeL.position.set(-0.1, 0.05, 0.245);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  const whiskMat = new THREE.MeshBasicMaterial({ color: 0xf7f1e6 });
  const whiskers = [];
  for (const side of [-1, 1]) {
    for (const tilt of [-0.28, 0.02, 0.32]) {
      const whisk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.58, 5), whiskMat);
      whisk.rotation.z = side * (Math.PI / 2 + tilt * 0.35);
      whisk.rotation.x = tilt;
      whisk.position.set(side * 0.34, -0.05, 0.46);
      whiskers.push(whisk);
    }
  }
  head.add(skull, cheekL, cheekR, snout, nose, toothL, toothR, earL, earR, earInL, earInR, eyeWhiteL, eyeWhiteR, eyeL, eyeR, ...whiskers);

  const armL = limb(furColor, 0.07, 0.3, pawColor);
  armL.position.set(-0.32, 0.96, 0.06);
  armL.rotation.z = 0.42;
  const armR = limb(furColor, 0.07, 0.3, pawColor);
  armR.position.set(0.32, 0.96, 0.06);
  armR.rotation.z = -0.42;
  const legL = limb(suitColor || furColor, 0.075, 0.24, pawColor);
  legL.position.set(-0.12, 0.4, 0.03);
  const legR = limb(suitColor || furColor, 0.075, 0.24, pawColor);
  legR.position.set(0.12, 0.4, 0.03);

  const tail = makeTail(opts.owner ? 0xd7b09a : 0xe2b7a4);

  const wrench = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.22, 4, 8), mat(0xd5dde4, { metalness: 0.55, roughness: 0.28 }));
  const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 8, 12), mat(0xe7edf2, { metalness: 0.5, roughness: 0.3 }));
  jaw.position.set(0, -0.16, 0);
  wrench.add(shaft, jaw);
  wrench.position.set(0.02, -0.28, 0.06);
  wrench.rotation.set(0.9, 0.2, 0.15);
  wrench.visible = false;
  armR.add(wrench);

  const scanner = new THREE.Group();
  const scannerBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.06), mat(0x2c3338, { roughness: 0.45 }));
  const scannerScreen = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.02), mat(0x7dcea0, { emissive: 0x3d8f62, emissiveIntensity: 0.7 }));
  scannerScreen.position.set(0, 0.03, 0.035);
  scanner.add(scannerBody, scannerScreen);
  scanner.position.set(0.02, -0.4, 0.08);
  scanner.visible = false;
  armL.add(scanner);

  const parts = [hips, body, tummy, neck];
  if (suitColor) {
    const strapL = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.26, 4, 8), mat(suitColor));
    strapL.position.set(-0.11, 1.02, 0.16);
    strapL.rotation.z = 0.22;
    const strapR = strapL.clone();
    strapR.position.x = 0.11;
    strapR.rotation.z = -0.22;
    const pocket = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(suitColor));
    pocket.scale.set(1.1, 0.7, 0.35);
    pocket.position.set(0.1, 0.7, 0.2);
    parts.push(strapL, strapR, pocket);
  }
  if (opts.hat === "cap" || opts.hat === "helm") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(bandColor));
    cap.position.set(0, 0.08, 0.02);
    head.add(cap);
  } else if (opts.hat === "visor") {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.16), mat(bandColor));
    visor.position.set(0, 0.12, 0.22);
    head.add(visor);
  } else if (opts.hat === "scarf") {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 16), mat(bandColor));
    scarf.position.set(0, -0.16, 0.02);
    scarf.rotation.x = Math.PI / 2;
    head.add(scarf);
  }
  if (opts.owner && holidayActive()) {
    const hat = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 8), mat(0xc4332c));
    cone.position.set(0.02, 0.32, -0.02);
    cone.rotation.z = -0.35;
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 12), mat(0xf4f0e6));
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 0.13;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xf4f0e6));
    pom.position.set(0.15, 0.5, -0.08);
    hat.add(cone, brim, pom);
    head.add(hat);
  }
  if (opts.owner && (!opts.hat || opts.hat === "bandana")) {
    const band = new THREE.Mesh(new THREE.SphereGeometry(0.262, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.34), mat(bandColor));
    band.position.set(0, 0.01, 0.02);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mat(0xb4231f));
    knot.position.set(0.22, 0.1, -0.1);
    const tailBand = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.34, 4, 8), mat(0xd1322c));
    tailBand.position.set(0.32, -0.02, -0.12);
    tailBand.rotation.z = -0.9;
    const tailBand2 = tailBand.clone();
    tailBand2.position.set(0.28, -0.12, -0.02);
    tailBand2.rotation.z = -0.4;
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), mat(0x1a1412));
    patch.scale.set(1.2, 1, 0.36);
    patch.position.set(0.12, 0.05, 0.23);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 18, Math.PI * 1.2), mat(0x1a1412));
    strap.position.set(0.02, 0.06, 0.02);
    strap.rotation.set(0.7, 0.15, -0.85);
    eyeWhiteR.visible = false;
    eyeR.visible = false;
    head.add(band, knot, tailBand, tailBand2, patch, strap);
  }
  for (const part of parts) {
    part.castShadow = true;
    g.add(part);
  }
  head.traverse((child) => { child.castShadow = true; });
  g.add(head, armL, armR, legL, legR, tail);
  g.userData.legs = [legL, legR];
  g.userData.arms = [armL, armR];
  g.userData.tail = tail;
  g.userData.head = head;
  g.userData.wrench = wrench;
  g.userData.scanner = scanner;
  g.userData.height = 2.15;
  g.scale.setScalar(opts.scale ?? 1.15);
  return g;
}

function repairKind(jobId) {
  if (jobId === "tires") return "tires";
  if (jobId === "diag") return "diag";
  if (jobId === "brakes" || jobId === "suspension") return "under";
  return "hood";
}

function sparksFit(jobId) {
  return jobId === "brakes" || jobId === "suspension";
}

function animateRat(rig, mode, now, pose = "hood") {
  if (!rig) return;
  const t = now / 1000;
  const legs = rig.userData.legs || [];
  const arms = rig.userData.arms || [];
  const tail = rig.userData.tail;
  const head = rig.userData.head;
  const wrench = rig.userData.wrench;
  const scanner = rig.userData.scanner;
  const working = mode === "repair";
  if (wrench) wrench.visible = working && pose !== "diag";
  if (scanner) scanner.visible = working && pose === "diag";
  if (mode === "walk") {
    const swing = Math.sin(t * 10);
    legs.forEach((leg, i) => {
      leg.rotation.x = (i ? -swing : swing) * 0.8;
      leg.rotation.z = 0;
    });
    arms.forEach((arm, i) => {
      arm.rotation.x = (i ? swing : -swing) * 0.6;
      arm.rotation.z = i ? -0.42 : 0.42;
      arm.rotation.y = 0;
    });
    rig.position.y = Math.abs(swing) * 0.04;
    rig.rotation.x = 0.05;
    rig.scale.y = 1;
    if (head) {
      head.rotation.x = 0.04;
      head.rotation.y = 0;
    }
  } else if (working && pose === "tires") {
    const turn = Math.sin(t * 9);
    legs.forEach((leg, i) => {
      leg.rotation.x = i ? 1.2 : 0.42;
      leg.rotation.z = i ? 0.16 : -0.1;
    });
    if (arms[0]) {
      arms[0].rotation.x = 1.22;
      arms[0].rotation.z = 0.08;
      arms[0].rotation.y = 0.04;
    }
    if (arms[1]) {
      arms[1].rotation.x = 1.28 + turn * 0.22;
      arms[1].rotation.z = -0.02;
      arms[1].rotation.y = -0.12;
    }
    if (wrench) {
      wrench.rotation.x = 0.05;
      wrench.rotation.y = turn * 0.35;
      wrench.rotation.z = 0;
    }
    rig.position.y = -0.28;
    rig.rotation.x = 0.12;
    rig.scale.y = 0.78;
    if (head) {
      head.rotation.x = 0.48;
      head.rotation.y = 0.08;
    }
  } else if (working && pose === "under") {
    const turn = Math.sin(t * 8);
    legs.forEach((leg) => {
      leg.rotation.x = 1.12;
      leg.rotation.z = 0;
    });
    if (arms[0]) {
      arms[0].rotation.x = 1.55;
      arms[0].rotation.z = 0.22;
      arms[0].rotation.y = 0.05;
    }
    if (arms[1]) {
      arms[1].rotation.x = 1.72 + turn * 0.22;
      arms[1].rotation.z = -0.16;
      arms[1].rotation.y = -0.04;
    }
    if (wrench) {
      wrench.rotation.x = 0.35;
      wrench.rotation.y = turn * 0.4;
      wrench.rotation.z = 0;
    }
    rig.position.y = -0.36;
    rig.rotation.x = 0.12;
    rig.scale.y = 0.68;
    if (head) {
      head.rotation.x = -0.42;
      head.rotation.y = 0;
    }
  } else if (working && pose === "diag") {
    const blink = Math.sin(t * 3);
    legs.forEach((leg) => {
      leg.rotation.x = 0.04;
      leg.rotation.z = 0;
    });
    if (arms[0]) {
      arms[0].rotation.x = 0.95;
      arms[0].rotation.z = 0.12;
      arms[0].rotation.y = 0.08;
    }
    if (arms[1]) {
      arms[1].rotation.x = 0.28 + blink * 0.06;
      arms[1].rotation.z = -0.28;
      arms[1].rotation.y = 0;
    }
    rig.position.y = 0;
    rig.rotation.x = 0.04;
    rig.scale.y = 1;
    if (head) {
      head.rotation.x = 0.22;
      head.rotation.y = 0.12;
    }
  } else if (working) {
    const turn = Math.sin(t * 7);
    legs.forEach((leg) => {
      leg.rotation.x = 0.18;
      leg.rotation.z = 0;
    });
    if (arms[0]) {
      arms[0].rotation.x = 1.15 + turn * 0.1;
      arms[0].rotation.z = 0.16;
      arms[0].rotation.y = 0.06;
    }
    if (arms[1]) {
      arms[1].rotation.x = 1.28 - turn * 0.16;
      arms[1].rotation.z = -0.14;
      arms[1].rotation.y = -0.05;
    }
    if (wrench) {
      wrench.rotation.x = 0.22;
      wrench.rotation.y = turn * 0.28;
      wrench.rotation.z = 0;
    }
    rig.position.y = -0.02;
    rig.rotation.x = 0.42;
    rig.scale.y = 0.96;
    if (head) {
      head.rotation.x = 0.5;
      head.rotation.y = 0;
    }
  } else {
    const breath = Math.sin(t * 2.2);
    legs.forEach((leg) => { leg.rotation.x = 0; });
    arms.forEach((arm, i) => {
      arm.rotation.x = 0.08 + breath * (i ? -0.04 : 0.04);
      arm.rotation.z = i ? -0.12 : 0.12;
    });
    rig.position.y = breath * 0.018;
    rig.rotation.x = 0;
    rig.scale.y = 1;
    legs.forEach((leg) => { leg.rotation.z = 0; });
    arms.forEach((arm) => { arm.rotation.y = 0; });
    if (head) {
      head.rotation.x = breath * 0.05;
      head.rotation.y = 0;
    }
  }
  if (tail) {
    const amp = mode === "walk" ? 0.34 : mode === "repair" ? 0.1 : 0.2;
    const speed = mode === "walk" ? 7.2 : 2.5;
    tail.rotation.y = Math.sin(t * speed) * amp;
    tail.rotation.x = Math.sin(t * speed * 0.65) * amp * 0.28;
  }
}

function makeLift() {
  const g = new THREE.Group();
  const yellow = 0xf0b429;
  g.add(box(0.18, 2.35, 0.18, yellow, -0.85, 1.18, -0.7));
  g.add(box(0.18, 2.35, 0.18, yellow, 0.85, 1.18, -0.7));
  g.add(box(1.9, 0.14, 0.18, yellow, 0, 2.28, -0.7));
  const deck = box(1.9, 0.1, 1.35, 0x8e99a6, 0, 0.08, 0);
  g.add(deck);
  g.userData.deck = deck;
  return g;
}

function makeTireStack(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 14), mat(0x2a2e33));
    tire.position.y = 0.1 + i * 0.17;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.17, 10), mat(0xc5ced6));
    rim.position.y = tire.position.y;
    g.add(tire, rim);
  }
  g.position.set(x, 0.12, z);
  return g;
}

function makeBarrel(x, z) {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.7, 12), mat(0x3d6f9a));
  drum.position.y = 0.35;
  drum.castShadow = true;
  g.add(drum);
  g.add(box(0.58, 0.05, 0.58, 0xd0d5da, 0, 0.68, 0));
  g.position.set(x, 0.12, z);
  return g;
}

function playAction(node, name, fade = 0.18) {
  const actions = node.userData.actions;
  if (!actions || !actions[name]) return;
  if (node.userData.anim === name) return;
  const next = actions[name];
  const prev = node.userData.anim && actions[node.userData.anim];
  next.reset().fadeIn(fade).play();
  if (prev) prev.fadeOut(fade);
  node.userData.anim = name;
}

export function createScene(root, onTap) {
  root.innerHTML = `<canvas id="gl"></canvas><div id="bubbles"></div><div id="build-hint" hidden></div><button id="cam-reset" type="button">Камера</button><div id="scene-load">Собираем сервис…</div>`;
  const canvas = root.querySelector("#gl");
  const bubbles = root.querySelector("#bubbles");
  bubbles.addEventListener("click", (event) => {
    const btn = event.target.closest(".jobico");
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    onTap(btn.dataset.hit, btn.dataset.id);
  });
  const hint = root.querySelector("#build-hint");
  const loadEl = root.querySelector("#scene-load");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffb07a);
  scene.fog = new THREE.Fog(0xffb07a, 48, 86);

  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 140);
  const home = { x: 0.15, z: 2.4, zoom: 0.7 };
  const target = new THREE.Vector3(home.x, 0.2, home.z);
  let zoom = home.zoom;
  let inertia = { x: 0, z: 0 };

  function placeCamera() {
    camera.position.set(target.x + 18, 18, target.z + 18);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  placeCamera();

  scene.add(new THREE.HemisphereLight(0xffd2a8, 0xc46a58, 1.08));
  const sun = new THREE.DirectionalLight(0xffc48a, 1.5);
  sun.position.set(14, 24, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 70;
  sun.shadow.camera.left = -26;
  sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 26;
  sun.shadow.camera.bottom = -26;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.16));
  const lamp = new THREE.PointLight(0xffe2b0, 0.55, 16);
  lamp.position.set(0, 3.2, 0.4);
  scene.add(lamp);

  const world = new THREE.Group();
  scene.add(world);
  const environs = new THREE.Group();
  world.add(environs);
  const lot = new THREE.Group();
  world.add(lot);
  const building = new THREE.Group();
  world.add(building);
  let snowField = null;
  let snowVel = null;

  function syncSnow() {
    if (!holidayActive()) {
      if (snowField) {
        scene.remove(snowField);
        snowField.geometry.dispose();
        snowField.material.dispose();
        snowField = null;
        snowVel = null;
      }
      return;
    }
    if (snowField) return;
    const count = 64;
    const positions = new Float32Array(count * 3);
    snowVel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 36;
      positions[i * 3 + 1] = Math.random() * 12;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
      snowVel[i] = 0.7 + Math.random() * 0.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    snowField = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xf7fbff,
      size: 3.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }));
    snowField.frustumCulled = false;
    scene.add(snowField);
  }

  function stepSnow(dt) {
    syncSnow();
    if (!snowField) return;
    const pos = snowField.geometry.attributes.position;
    for (let i = 0; i < snowVel.length; i++) {
      let y = pos.getY(i) - snowVel[i] * dt;
      let x = pos.getX(i) + Math.sin((performance.now() / 700) + i) * dt * 0.25;
      if (y < 0) y = 11;
      pos.setY(i, y);
      pos.setX(i, x);
    }
    pos.needsUpdate = true;
  }
  const works = new THREE.Group();
  world.add(works);
  let buildFx = [];
  let districtKey = "";
  let lotCount = 0;
  let booted = false;
  const solids = [];
  const nav = createFloorNav(0.34);

  const cars = new Map();
  const people = new Map();
  const lifts = [];
  let buildKind = null;
  let focusBuild = false;
  let lastJobs = 0;
  let truck = null;
  let truckRun = null;
  let moneyBits = [];
  let doneFx = [];
  const sparks = [];
  let shopKey = "";
  let pending = null;
  let ready = false;
  let builtOnce = false;
  let walls = { left: -8, right: 8, back: -5.2 };
  const clock = new THREE.Clock();
  const floorMap = concreteTexture();
  const wallMap = wallTexture();
  const roadMap = asphaltTexture();

  function resize() {
    const w = root.clientWidth || 360;
    const h = root.clientHeight || 640;
    renderer.setSize(w, h, false);
    const aspect = w / Math.max(1, h);
    const halfW = 7.4 / zoom;
    const halfH = Math.max(9.6 / zoom, halfW / aspect);
    camera.left = -halfH * aspect;
    camera.right = halfH * aspect;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
    placeCamera();
  }
  resize();
  window.addEventListener("resize", resize);

  function addProp(parent, key, scale, x, y, z, rot = 0, hit, id) {
    const node = prop(key, scale);
    node.position.set(x, y, z);
    node.rotation.y = rot;
    if (hit) mark(node, hit, id);
    parent.add(node);
    return node;
  }

  function dressWorld(cityId = "zavod", stage = 0) {
    environs.clear();
    const look = DISTRICT_LOOK[cityId] || DISTRICT_LOOK.zavod;
    const tidy = stage >= 3;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(78, 64), mat(look.grass || 0x74c056));
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.03, 2);
    grass.receiveShadow = true;
    environs.add(grass);

    const roadW = cityId === "kurort" ? 7.2 : cityId === "stolica" ? 5.2 : 4.4;
    const nearWalk = ROAD_Z - roadW / 2 - 0.72;
    const farWalk = ROAD_Z + roadW / 2 + 0.78;
    const road = new THREE.Mesh(new THREE.BoxGeometry(52, 0.08, roadW), new THREE.MeshStandardMaterial({ map: roadMap, roughness: 0.9 }));
    road.position.set(0, 0.02, ROAD_Z);
    road.receiveShadow = true;
    environs.add(road);
    const walk = cityId === "zavod" ? 0xf0d2b0 : cityId === "stolica" ? 0xffe6c8 : 0xfff1d6;
    environs.add(box(52, 0.05, 1.35, walk, 0, 0.04, nearWalk));
    environs.add(box(52, 0.05, 1.2, walk, 0, 0.04, farWalk));
    for (let i = -10; i <= 10; i++) environs.add(box(1.35, 0.03, 0.14, cityId === "kurort" ? 0xf0b429 : 0xfff6e4, i * 2.4, 0.08, ROAD_Z));

    const park = cityId === "zavod" ? 0xc9b49a : cityId === "stolica" ? 0xd7c4ae : 0xe2cbb0;
    environs.add(box(3.2, 0.04, 3.4, park, 0.2, 0.03, APRON_Z));
    lotCount = 0;
    dressLot(parkCapacity(1), park);

    if (cityId === "zavod") {
      environs.add(box(10, 4.4, 5.2, 0x2aa8a0, -15.2, 2.2, 27.4));
      environs.add(box(9.2, 3.6, 4.6, 0xff8a78, -4.2, 1.8, 28.2));
      environs.add(box(8.4, 5.1, 4.8, 0xf0b429, 6.4, 2.55, 28.0));
      environs.add(box(1.1, 6.4, 1.1, 0xc4453c, 9.4, 3.2, 26.2));
      environs.add(box(8.6, 3.8, 4.4, 0xfff1d6, -16.2, 1.9, 3.4));
      environs.add(box(8.2, 3.2, 4.2, 0x1f8f86, 16.4, 1.6, 2.8));
      environs.add(box(7.4, 2.8, 3.8, 0xff6b5a, -15.6, 1.4, -7.2));
      environs.add(box(7.8, 3.4, 4.0, 0x2ec4b6, 15.8, 1.7, -7.6));
      for (let i = 0; i < 6; i++) environs.add(box(0.18, 1.6, 2.4, 0xf0b429, -12.4, 0.8, -3.2 + i * 2.1));
      for (let i = 0; i < 6; i++) environs.add(box(0.18, 1.6, 2.4, 0xf0b429, 12.5, 0.8, -3.4 + i * 2.1));
      addProp(environs, "dumpster", 1.9, 11.6, 0, 7.4, 0.2);
      addProp(environs, "dumpster", 1.8, -11.6, 0, 6.6, -0.3);
      addProp(environs, "crateBig", 1.7, 11.4, 0, -4.4, 0.2);
      addProp(environs, "crateBig", 1.5, -11.2, 0, -5.2, -0.2);
      addProp(environs, "roadCone", 1.5, -11.2, 0, nearWalk);
      addProp(environs, "roadCone", 1.5, 8.6, 0, nearWalk + 0.1);
      addProp(environs, "pine", TREE * 0.8, -18.2, 0, -11.4, 0.2);
      addProp(environs, "pine", TREE * 0.75, 18.4, 0, -11.2, -0.2);
    } else if (cityId === "sever") {
      const houses = [
        ["houseA", -9.2, 28.4, 3.7, 0],
        ["houseB", -3.1, 28.8, 3.6, 0],
        ["houseC", 3.2, 28.6, 3.7, 0],
        ["houseD", 9.4, 28.3, 3.6, 0],
        ["houseA", -15.4, 4.2, 3.8, 1.35],
        ["houseC", 15.6, 3.6, 3.8, -1.35],
        ["houseB", -15.2, -6.2, 3.7, 1.2],
        ["houseD", 15.4, -6.6, 3.7, -1.2],
      ];
      for (const [key, x, z, scale, rot] of houses) addProp(environs, key, scale, x, 0, z, rot);
      for (let i = 0; i < 5; i++) addProp(environs, "fence", 2.1, -12.2, 0, -2.2 + i * 2.2, Math.PI / 2);
      for (let i = 0; i < 5; i++) addProp(environs, "fence", 2.1, 12.3, 0, -2.4 + i * 2.2, Math.PI / 2);
      addProp(environs, "planter", 2.6, -10.6, 0, nearWalk);
      addProp(environs, "planter", 2.6, 8.8, 0, nearWalk);
      addProp(environs, "planter", 2.8, -12.8, 0, 7.2);
      addProp(environs, "planter", 2.8, 12.8, 0, 7.4);
      addProp(environs, "bench", 1.8, -6.4, 0, farWalk + 1.3, 0);
      addProp(environs, "bench", 1.8, 6.8, 0, farWalk + 1.4, Math.PI);
      const trees = [
        ["tree", -17.6, 28.4], ["oak", 17.8, 28.6], ["pine", -18.4, -1.2], ["tree", 18.6, -0.6],
        ["oak", -16.8, 8.4], ["pine", 17.2, 8.8], ["tree", -16.5, -11.2], ["oak", 16.8, -11.4],
      ];
      for (const [key, x, z] of trees) addProp(environs, key, TREE, x, 0, z, (x + z) * 0.15);
      addProp(environs, "bush", 1.7, -11.4, 0, farWalk + 1.2);
      addProp(environs, "bushBig", 2.1, 11.2, 0, farWalk + 1.1);
      addProp(environs, "bushBig", 2.0, -13.2, 0, nearWalk);
      addProp(environs, "streetLamp", 4.2, -8.6, 0, nearWalk, Math.PI);
      addProp(environs, "streetLamp", 4.2, 2.4, 0, nearWalk, Math.PI);
      addProp(environs, "streetLamp", 4.2, -8.6, 0, farWalk, 0);
      addProp(environs, "streetLamp", 4.2, 2.4, 0, farWalk, 0);
    } else if (cityId === "kurort") {
      environs.add(box(22, 0.06, 7.4, 0xc9a27a, 0, 0.03, ROAD_Z));
      environs.add(box(6.4, 2.4, 3.2, 0xff8a78, -15.4, 1.2, 28.2));
      environs.add(box(5.8, 2.2, 3.0, 0x2ec4b6, 15.6, 1.1, 28.0));
      environs.add(box(4.6, 0.18, 3.4, 0xf0b429, -14.8, 2.6, 8.6));
      environs.add(box(0.18, 2.4, 0.18, 0xc4453c, -16.6, 1.2, 7.4));
      environs.add(box(0.18, 2.4, 0.18, 0xc4453c, -13.0, 1.2, 7.4));
      environs.add(box(3.6, 1.8, 0.16, 0xf0b429, 11.2, 1.6, farWalk + 1.6));
      environs.add(box(0.16, 2.6, 0.16, 0x1f8f86, 11.2, 1.3, farWalk + 1.6));
      environs.add(box(3.2, 1.5, 0.14, 0xff6b5a, -10.4, 1.5, farWalk + 1.8));
      addProp(environs, "roadCone", 1.6, -8.4, 0, nearWalk);
      addProp(environs, "roadCone", 1.6, -4.2, 0, nearWalk + 0.08);
      addProp(environs, "roadCone", 1.6, 6.8, 0, nearWalk + 0.08);
      addProp(environs, "roadCone", 1.6, 10.4, 0, nearWalk);
      environs.add(makeTireStack(-13.6, 5.3));
      environs.add(makeTireStack(13.8, 5.2));
      environs.add(makeTireStack(14.2, 4.6));
      addProp(environs, "pine", TREE * 0.7, -18.4, 0, -10.6, 0.1);
      addProp(environs, "pine", TREE * 0.7, 18.6, 0, -10.8, -0.1);
      addProp(environs, "streetLamp", 4.4, -8.6, 0, nearWalk, Math.PI);
      addProp(environs, "streetLamp", 4.4, 4.2, 0, farWalk, 0);
    } else {
      environs.add(box(7.2, 8.4, 4.6, 0x1f8f86, -15.2, 4.2, 28.0));
      environs.add(box(6.4, 10.2, 4.2, 0xff6b5a, -7.4, 5.1, 28.4));
      environs.add(box(6.8, 9.1, 4.4, 0xf0b429, 1.2, 4.55, 28.2));
      environs.add(box(7.0, 11.0, 4.5, 0x2aa8a0, 9.6, 5.5, 28.0));
      environs.add(box(6.2, 7.6, 4.0, 0xfff1d6, -16.0, 3.8, 3.2));
      environs.add(box(6.0, 8.8, 3.8, 0xff8a78, 16.2, 4.4, 2.6));
      environs.add(box(18, 0.05, 4.2, 0xf3e0c0, 0, 0.04, 7.55));
      environs.add(box(8.4, 0.04, 2.4, 0xfff6e4, 0, 0.05, 7.15));
      addProp(environs, "planter", 2.8, -12.8, 0, 6.55);
      addProp(environs, "planter", 2.8, 12.8, 0, 6.55);
      addProp(environs, "streetLamp", 4.8, -8.6, 0, nearWalk, Math.PI);
      addProp(environs, "streetLamp", 4.8, 2.4, 0, nearWalk, Math.PI);
      addProp(environs, "streetLamp", 4.8, -8.6, 0, farWalk, 0);
      addProp(environs, "streetLamp", 4.8, 2.4, 0, farWalk, 0);
      addProp(environs, "streetLamp", 4.6, 0, 0, nearWalk, 0);
      addProp(environs, "tree", TREE * 0.85, -17.4, 0, 10.2, 0.2);
      addProp(environs, "tree", TREE * 0.85, 17.6, 0, 10.0, -0.2);
      addProp(environs, "bench", 1.7, -12.4, 0, 6.7, 0);
      addProp(environs, "bench", 1.7, 12.6, 0, 6.7, Math.PI);
    }
    if (tidy) {
      addProp(environs, "plant", 1.8, -13.4, 0, 6.6);
      addProp(environs, "plant", 1.8, 13.6, 0, 6.5);
      addProp(environs, "bench", 1.6, 13.2, 0, 6.8, Math.PI);
      environs.add(box(18, 0.04, 1.1, look.trim, 0, 0.05, 6.95));
    } else if (stage <= 0) {
      environs.add(box(2.4, 0.05, 1.6, 0x5a4632, -12.6, 0.04, 6.7));
      environs.add(box(1.8, 0.04, 1.2, 0x3d4a38, 12.8, 0.04, 6.8));
    }
    if (holidayActive()) dressHolidayGround(environs);
    districtKey = `${cityId}:${stage}`;
    clearLotProps(lotCount || parkCapacity(1));
  }

  function dressHolidayGround(parent) {
    const snow = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 26),
      new THREE.MeshStandardMaterial({ color: 0xf7fafc, roughness: 0.96, transparent: true, opacity: 0.7, depthWrite: false }),
    );
    snow.rotation.x = -Math.PI / 2;
    snow.position.set(0, 0.012, 0.4);
    snow.receiveShadow = false;
    snow.castShadow = false;
    parent.add(snow);
    const drift = (w, d, x, z) => {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), mat(0xf4f7fb, { roughness: 0.95 }));
      mound.scale.set(w, 0.16, d);
      mound.position.set(x, 0.08, z);
      mound.castShadow = false;
      mound.receiveShadow = false;
      parent.add(mound);
    };
    drift(2.4, 0.7, -11.6, 5.6);
    drift(2.1, 0.65, 11.8, 5.8);
    drift(1.6, 0.55, -8.4, -7.4);
  }

  function dressHolidayShop(width, depth, backZ, stage) {
    const capY = stage >= 2 ? 2.62 : 2.4;
    const cap = (w, d, x, y, z) => {
      const snow = box(w, 0.12, d, 0xf7fafc, x, y, z);
      snow.castShadow = false;
      building.add(snow);
    };
    cap(width + 0.28, 0.42, 0, capY, backZ);
    cap(0.42, depth - 0.2, -width / 2, capY - 0.02, 0.2);
    cap(0.42, depth - 1.5, width / 2, capY - 0.02, -0.4);
    const colors = [0xff4d4d, 0xffd24a, 0x4ad27a, 0x4aa3ff];
    const hang = (x, y, z) => {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 7, 6),
        mat(colors[building.children.length % colors.length], { emissive: colors[building.children.length % colors.length], emissiveIntensity: 0.85 }),
      );
      bulb.position.set(x, y, z);
      bulb.castShadow = false;
      building.add(bulb);
    };
    const span = Math.min(width - 1.4, 9.2);
    const backY = stage >= 2 ? 2.42 : 2.18;
    for (let i = 0; i < 10; i++) hang(-span / 2 + (span * i) / 9, backY, backZ + 0.32);
    const frontZ = depth / 2 - 0.15;
    for (let i = 0; i < 7; i++) hang(-span / 2 + (span * i) / 6, 2.02, frontZ);
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.36, 6), mat(0x6a4630));
    trunk.position.y = 0.18;
    const leafA = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.72, 7), mat(0x2f7a45));
    leafA.position.y = 0.68;
    const leafB = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.55, 7), mat(0x3d9154));
    leafB.position.y = 1.12;
    const star = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat(0xffd24a, { emissive: 0xffd24a, emissiveIntensity: 0.7 }));
    star.position.y = 1.46;
    const ballA = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), mat(0xff4d4d, { emissive: 0xff4d4d, emissiveIntensity: 0.35 }));
    ballA.position.set(0.22, 0.78, 0.16);
    const ballB = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), mat(0x4aa3ff, { emissive: 0x4aa3ff, emissiveIntensity: 0.35 }));
    ballB.position.set(-0.18, 1.05, 0.12);
    tree.add(trunk, leafA, leafB, star, ballA, ballB);
    tree.traverse((node) => { node.castShadow = false; });
    tree.position.set(width / 2 - 2.35, 0.12, depth / 2 - 2.15);
    building.add(tree);
  }

  function dressLot(count, color) {
    const n = Math.max(4, count | 0);
    if (n === lotCount && lot.children.length) return;
    lotCount = n;
    lot.clear();
    const pad = parkPad(n);
    const tone = color || 0x7d868e;
    lot.add(box(pad.width, 0.05, pad.depth, tone, pad.x, 0.03, pad.z));
    const drawn = new Set();
    for (const slot of parkSlots(n)) {
      for (const edge of [-1, 1]) {
        const x = slot.x + edge * PARK_GAP / 2;
        const key = `${x.toFixed(2)}:${slot.z.toFixed(2)}`;
        if (drawn.has(key)) continue;
        drawn.add(key);
        lot.add(box(0.08, 0.03, STALL_DEPTH - 0.15, 0xfff4dc, x, 0.07, slot.z));
      }
    }
    clearLotProps(n);
  }

  function clearLotProps(count) {
    const pad = parkPad(Math.max(4, count | 0));
    const minX = pad.minX - 0.35;
    const maxX = pad.maxX + 0.35;
    const minZ = pad.minZ - 0.25;
    const maxZ = pad.maxZ + 0.25;
    for (const node of environs.children) {
      const span = Math.max(
        node.geometry?.parameters?.width || 0,
        node.geometry?.parameters?.depth || 0,
        node.geometry?.parameters?.height || 0,
      );
      if (span > 6) continue;
      const x = node.position.x;
      const z = node.position.z;
      if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
      const side = x >= 0 ? 1 : -1;
      node.position.x = side * (maxX + 1.7);
    }
  }

  function bayLayout(count) {
    const xs = [];
    const span = 3.15;
    const start = -((Math.max(1, count) - 1) * span) / 2;
    for (let i = 0; i < count; i++) xs.push(start + i * span);
    return xs;
  }

  function parkSlot(index, count = lotCount || 6) {
    const slots = parkOrder(Math.max(count, index + 1));
    return slots[Math.max(0, Math.min(slots.length - 1, index))];
  }

  function solid(x, z, w, d) {
    solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  function refreshNav() {
    const carsNow = [];
    for (const car of cars.values()) {
      if (car.userData.role !== "bay" && car.userData.role !== "leave") continue;
      const yaw = car.rotation.y || 0;
      const alongX = Math.abs(Math.sin(yaw)) > 0.65;
      const len = (car.userData.length || 2.7) * 0.5;
      const wid = (car.userData.width || 1.5) * 0.5;
      const hx = alongX ? len : wid;
      const hz = alongX ? wid : len;
      carsNow.push({
        minX: car.position.x - hx,
        maxX: car.position.x + hx,
        minZ: car.position.z - hz,
        maxZ: car.position.z + hz,
      });
    }
    nav.setBlockers(solids.concat(carsNow));
  }

  function dressRuin(parent, stage, look, left, right, depth) {
    if (stage >= 2) return;
    const cracks = stage <= 0 ? 7 : 2;
    for (let i = 0; i < cracks; i++) {
      parent.add(box(1.4 + (i % 3) * 0.4, 0.03, 0.08, 0x3a342c, left + 2.2 + i * 1.5, 0.15, -1.4 + (i % 2) * 1.8));
      parent.add(box(0.08, 0.7, 0.04, 0x4a4036, left + 0.2, 1.1, -2.4 + i * 0.7));
    }
    if (stage <= 0) {
      parent.add(box(1.3, 0.05, 1.1, 0x2c2824, -1.6, 0.08, 1.2));
      parent.add(box(1.1, 0.05, 0.9, 0x2a2622, 2.2, 0.08, -0.4));
      const puddle = box(1.6, 0.03, 1.1, 0x4d6d78, 0.8, 0.14, 2.1);
      puddle.material = mat(0x4d6d78, { transparent: true, opacity: 0.72, roughness: 0.2 });
      parent.add(puddle);
      const puddle2 = box(1.1, 0.03, 0.8, 0x456068, -2.8, 0.14, -2.2);
      puddle2.material = mat(0x456068, { transparent: true, opacity: 0.68, roughness: 0.2 });
      parent.add(puddle2);
      parent.add(box(1.8, 0.04, 1.2, 0x5a4630, right - 2.4, 0.14, 1.6));
      parent.add(box(1.2, 0.18, 0.7, 0x4a3b2c, left + 1.6, 0.2, 3.4));
    }
    void look;
    void depth;
  }

  function addWall(parent, x, z, w, d, h = 2.15, color = 0xffffff, trim = 0xe0b15a) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: wallMap, color, roughness: 0.78 }));
    wall.position.set(x, 0.12 + h / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    parent.add(wall);
    parent.add(box(w + 0.04, 0.1, d + 0.04, trim, x, 0.12 + h, z));
  }

  function rebuildShop(shop, animate) {
    building.clear();
    lifts.length = 0;
    solids.length = 0;
    const bays = shop.bays;
    const width = 12.2 + bays * 3.2;
    const depth = 11.2;
    const left = -width / 2;
    const right = width / 2;
    walls = { left, right, back: -depth / 2 + 0.15 };

    const look = DISTRICT_LOOK[shop.cityId] || DISTRICT_LOOK.zavod;
    const stage = garageStage(shop);
    const floorColor = stage <= 0 ? 0xc4a888 : stage === 1 ? 0xd8c0a0 : look.floor;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.16, depth + 0.4), new THREE.MeshStandardMaterial({ map: floorMap, color: floorColor, roughness: stage <= 0 ? 0.96 : 0.86 }));
    slab.position.set(0, 0.02, 0.3);
    slab.receiveShadow = true;
    building.add(slab);

    if (stage >= 2) {
      const zones = [
        [left + 2.3, -2.6, 4.2, 4.4, 0xf0b429],
        [right - 2.4, -2.7, 4.0, 4.2, 0x7ee0ea],
        [left + 2.4, 2.5, 4.2, 3.4, 0xff8a78],
      ];
      for (const [x, z, w, d, color] of zones) building.add(box(w, 0.04, d, color, x, 0.12, z));
    }
    dressRuin(building, stage, look, left, right, depth);

    const backZ = -depth / 2 + 0.15;
    const wallColor = stage <= 0 ? 0xd7b49a : stage === 1 ? 0xe7c8ae : look.wall;
    addWall(building, 0, backZ, width, 0.22, look.layout === "yard" ? 2.45 : look.layout === "plaza" ? 2.35 : 2.15, wallColor, stage >= 2 ? look.trim : 0xf0b429);
    addWall(building, left, 0.2, 0.22, depth - 0.4, look.layout === "yard" ? 2.45 : 2.15, wallColor, stage >= 2 ? look.trim : 0xf0b429);
    addWall(building, right, -0.6, 0.22, depth - 2.2, look.layout === "yard" ? 2.45 : 2.15, wallColor, stage >= 2 ? look.trim : 0xf0b429);
    solid(0, backZ, width, 0.42);
    solid(left, 0.2, 0.42, depth - 0.4);
    solid(right, -0.6, 0.42, depth - 2.2);
    building.add(box(0.9, 0.7, 0.08, 0x7ad7ff, -2.4, 1.35, backZ + 0.12));
    building.add(box(0.9, 0.7, 0.08, 0x7ad7ff, 2.2, 1.35, backZ + 0.12));
    building.add(box(0.08, 0.7, 0.9, 0x7ad7ff, left - 0.12, 1.35, -1.6));
    building.add(box(0.08, 0.7, 0.9, 0x7ad7ff, right + 0.12, 1.35, -2.2));

    if (stage >= 2) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.12), new THREE.MeshStandardMaterial({
        map: signTexture(look.label),
        roughness: 0.45,
        emissive: 0x2a1830,
        emissiveIntensity: 0.16,
      }));
      sign.position.set(0.2, 2.55, backZ + 0.2);
      sign.castShadow = true;
      building.add(mark(sign, "sign"));
      const neonTube = (w, h, d, color, x, y, z) => {
        const tube = box(w, h, d, color, x, y, z);
        tube.material = mat(color, { emissive: color, emissiveIntensity: 1.25, roughness: 0.28 });
        tube.castShadow = false;
        building.add(tube);
      };
      neonTube(3.78, 0.09, 0.09, 0xff4fd8, 0.2, 3.04, backZ + 0.28);
      neonTube(3.78, 0.09, 0.09, 0xff4fd8, 0.2, 2.06, backZ + 0.28);
      neonTube(0.09, 1.07, 0.09, 0xff4fd8, -1.69, 2.55, backZ + 0.28);
      neonTube(0.09, 1.07, 0.09, 0xff4fd8, 2.09, 2.55, backZ + 0.28);
      neonTube(3.52, 0.05, 0.05, 0x4de1ff, 0.2, 2.94, backZ + 0.3);
      neonTube(3.52, 0.05, 0.05, 0x4de1ff, 0.2, 2.16, backZ + 0.3);
    } else {
      const board = box(2.2, 0.55, 0.08, 0xff8a78, 0.2, 2.2, backZ + 0.18);
      building.add(board);
    }
    if (stage >= 2) {
      building.add(box(0.18, 2.1, 0.18, 0x4a4038, left + 0.7, 1.15, depth / 2 - 0.2));
      building.add(box(0.18, 2.1, 0.18, 0x4a4038, right - 0.7, 1.15, depth / 2 - 0.2));
      building.add(box(right - left - 1.6, 0.16, 0.12, look.trim, 0, 2.15, depth / 2 - 0.2));
    } else {
      building.add(box(0.12, 1.7, 1.5, 0x6a5340, left + 1.1, 0.95, depth / 2 - 0.35));
    }
    if (holidayActive()) dressHolidayShop(width, depth, backZ, stage);

    const xs = bayLayout(bays);
    xs.forEach((x, i) => {
      const pad = box(2.7, 0.04, 3.2, stage <= 0 ? 0xc4a888 : 0xf3e0c4, x, 0.16, BAY_Z);
      mark(pad, "bay", String(i));
      building.add(pad);
      if (stage >= 2) {
        building.add(box(2.4, 0.02, 0.08, 0xf0b429, x, 0.19, -1.15));
        building.add(box(2.4, 0.02, 0.08, 0xf0b429, x, 0.19, 1.8));
        building.add(box(0.08, 0.02, 2.8, 0xf0b429, x - 1.15, 0.19, BAY_Z));
        building.add(box(0.08, 0.02, 2.8, 0xf0b429, x + 1.15, 0.19, BAY_Z));
      }
      if (shop.equipment.lift) {
        const lift = makeLift();
        lift.position.set(x, 0.12, 0.3);
        mark(lift, "bay", String(i));
        building.add(lift);
        lifts[i] = lift;
      }
      addProp(building, "crate", 1.15, x + 1.35, 0.14, -1.45, 0.3);
      solid(x + 1.35, -1.45, 0.85, 0.85);
      building.add(makeTireStack(x - 1.38, 1.9));
      solid(x - 1.38, 1.9, 0.78, 0.78);
      building.add(makeBarrel(x + 1.42, -1.72));
      solid(x + 1.42, -1.72, 0.7, 0.7);
      const cart = new THREE.Group();
      cart.position.set(x - 1.45, 0.14, 1.45);
      cart.add(box(0.55, 0.08, 0.38, 0xd0d5da, 0, 0.42, 0));
      cart.add(box(0.5, 0.28, 0.32, 0xff6b5a, 0, 0.58, 0));
      cart.add(box(0.08, 0.42, 0.08, 0x5c6770, -0.2, 0.22, 0.12));
      cart.add(box(0.08, 0.42, 0.08, 0x5c6770, 0.2, 0.22, 0.12));
      building.add(cart);
      solid(x - 1.45, 1.45, 0.72, 0.58);
    });

    const shelfCount = Math.min(8, 2 + Math.floor((shop.storageLevel || 0) / 12));
    const shelves = new THREE.Group();
    if (look.layout === "yard") shelves.position.set(left + 1.5, 0.12, -3.6);
    else if (look.layout === "road") shelves.position.set(right - 2.1, 0.12, -3.4);
    else if (look.layout === "plaza") shelves.position.set(left + 1.6, 0.12, -2.4);
    else shelves.position.set(left + 1.7, 0.12, -3.3);
    for (let i = 0; i < shelfCount; i++) {
      addProp(shelves, i % 2 ? "shelfBoxes" : "shelf", i % 2 ? 2.3 : FURN, 0, 0, i * 0.95, Math.PI / 2);
      addProp(shelves, "box", FURN, 0.55, 0, i * 0.95 + 0.15, 0.3);
    }
    addProp(shelves, "boxOpen", FURN, -0.7, 0, 0.2, -0.4);
    addProp(shelves, "crateBig", 1.3, 0.9, 0, shelfCount * 0.9, 0.2);
    mark(shelves, "shelves");
    building.add(shelves);
    solid(shelves.position.x, shelves.position.z + shelfCount * 0.42, 1.7, shelfCount * 0.95 + 1.1);

    const desk = new THREE.Group();
    if (look.layout === "road") desk.position.set(right - 3.4, 0.12, 2.5);
    else if (look.layout === "plaza") desk.position.set(-0.6, 0.12, 3.15);
    else desk.position.set(left + 2.3, 0.12, 2.7);
    addProp(desk, "counter", FURN * 1.15, 0, 0, 0, 0);
    addProp(desk, "counter", FURN * 1.15, 1.15, 0, 0, 0);
    addProp(desk, "stool", FURN, 0.2, 0, 0.85, Math.PI);
    addProp(desk, "laptop", FURN, 0.15, 0.95, 0, 0.2);
    mark(desk, "counter");
    building.add(desk);
    solid(desk.position.x + 0.55, desk.position.z, 2.7, 1.35);
    solid(desk.position.x + 0.2, desk.position.z + 0.85, 0.55, 0.55);
    if (look.layout !== "yard") {
      addProp(building, "bench", FURN, look.layout === "plaza" ? 1.8 : left + 2.2, 0.12, 4.15, Math.PI, "counter");
      solid(look.layout === "plaza" ? 1.8 : left + 2.2, 4.15, 1.7, 0.7);
    }
    if (look.layout === "court" || look.layout === "plaza") {
      addProp(building, "plant", FURN, left + 0.7, 0.12, 3.6);
      solid(left + 0.7, 3.6, 0.7, 0.7);
    }
    addProp(building, "bin", FURN * 0.7, left + 3.5, 0.12, 3.7);
    solid(left + 3.5, 3.7, 0.55, 0.55);

    const cashX = look.layout === "road" ? right - 2.2 : look.layout === "plaza" ? 1.1 : left + 3.7;
    const cash = addProp(building, "cash", 1.7, cashX, 0.95, 2.55, 0.1, "cash");
    cash.position.y = 0.95;

    const office = new THREE.Group();
    if (look.layout === "yard") office.position.set(right - 2.1, 0.12, 2.4);
    else if (look.layout === "road") office.position.set(left + 2.2, 0.12, -2.6);
    else office.position.set(right - 2.3, 0.12, -2.8);
    addProp(office, "desk", FURN, 0, 0, 0, Math.PI);
    addProp(office, "chair", FURN, 0, 0, 0.85, 0);
    addProp(office, "screen", FURN, -0.15, 0.95, -0.15, Math.PI);
    addProp(office, "shelfWide", FURN, 1.3, 0, -0.8, -Math.PI / 2);
    addProp(office, "lamp", FURN, -1.1, 0, 0.6);
    addProp(office, "plant", FURN, 1.2, 0, 0.9);
    mark(office, "map");
    building.add(office);
    solid(office.position.x + 0.2, office.position.z, 2.6, 2.2);

    const bench = new THREE.Group();
    bench.position.set(look.layout === "road" ? right - 2.4 : left + 2.1, 0.12, look.layout === "yard" ? -1.1 : -0.4);
    addProp(bench, "desk", FURN * 0.9, 0, 0, 0, 0);
    addProp(bench, "box", FURN, 0.4, 0.7, 0, 0.2);
    building.add(bench);
    solid(bench.position.x, bench.position.z, 1.8, 1.05);

    const board = addProp(building, "shelfWide", FURN * 0.9, left + 0.35, 0.7, 1.5, Math.PI / 2, "board");
    board.position.y = 0.55;
    const bill = box(1.5, 0.9, 0.1, 0x2ec4b6, left + 3.4, 1.7, backZ + 0.2);
    building.add(mark(bill, "ads"));

    const dock = new THREE.Group();
    dock.position.set(right + 1.8, 0, 2.6);
    dock.add(box(2.6, 0.12, 2.2, 0xb7c0c8, 0, 0.08, 0));
    addProp(dock, "handTruck", 1.8, -0.6, 0.12, 0.2, 0.4);
    addProp(dock, "crate", 1.6, 0.5, 0.12, -0.3, 0.2);
    addProp(dock, "box", FURN, 0.7, 0.12, 0.5, -0.3);
    mark(dock, "gate");
    building.add(dock);

    const gear = [
      ["tire", look.layout === "road" ? left + 2.4 : right - 3.55, look.layout === "road" ? 2.9 : 2.7],
      ["diag", look.layout === "plaza" ? left + 2.6 : right - 3.55, 0.55],
      ["lift", xs[0] || 0, -1.7],
    ];
    for (const [id, x, z] of gear) {
      const have = shop.equipment[id];
      if (have && id === "tire") {
        const zone = new THREE.Group();
        zone.position.set(x, 0.12, z);
        if (stage >= 2 || upgradeLevel(shop, "tire") >= 1) addProp(zone, "machine", 1.15, 0, 0, 0, Math.PI);
        zone.add(makeTireStack(-0.75, 0.7));
        zone.add(makeTireStack(0.8, 0.55));
        zone.add(box(0.7, 0.08, 0.18, 0x8a9096, 0.1, 0.2, 0.2));
        mark(zone, "gear", id);
        building.add(zone);
        solid(x, z, 2.3, 1.8);
      } else if (have && id === "diag") {
        const zone = new THREE.Group();
        zone.position.set(x, 0.12, z);
        addProp(zone, "scanner", 1.2, 0, 0, 0, Math.PI / 2);
        addProp(zone, "screen", FURN, 0.85, 0.7, 0.15, -0.4);
        mark(zone, "gear", id);
        building.add(zone);
        solid(x, z, 1.9, 1.5);
      }
    }

    if (stage >= 2) {
      for (const x of [-2.4, 0.4, 3.1]) {
        const light = box(1.6, 0.08, 0.28, 0xfff4d2, x, 2.05, -4.4);
        light.material = mat(0xfff4d2, { emissive: 0xffe7a8, emissiveIntensity: stage >= 3 ? 1.05 : 0.7 });
        building.add(light);
      }
    } else {
      const bulb = box(0.28, 0.12, 0.28, 0xc8b48a, 0.2, 2.05, -4.2);
      bulb.material = mat(0xc8b48a, { emissive: 0x8a7040, emissiveIntensity: 0.25 });
      building.add(bulb);
    }
    if (upgradeLevel(shop, "rest") >= 1 && (!pending || featureOpen(pending, "rest") || pending.learnDone)) {
      const floorY = 2.72;
      const rest = new THREE.Group();
      rest.position.set(0, 0, backZ + 1.55);
      rest.add(box(Math.min(7.2, width - 3.2), 0.12, 2.7, stage >= 2 ? 0xd7c4ae : 0x8a7a68, 0, floorY, 0));
      rest.add(box(Math.min(7.2, width - 3.2), 1.15, 0.1, wallColor, 0, floorY + 0.62, -1.28));
      rest.add(box(0.1, 1.15, 2.7, wallColor, -Math.min(3.55, width / 2 - 1.7), floorY + 0.62, 0));
      rest.add(box(0.1, 1.15, 2.7, wallColor, Math.min(3.55, width / 2 - 1.7), floorY + 0.62, 0));
      addProp(rest, "bench", 1.5, -1.3, floorY, 0.15, 0);
      rest.add(box(1.15, 0.08, 0.7, 0x8a5a32, 1.15, floorY + 0.42, 0.1));
      rest.add(box(0.08, 0.4, 0.08, 0x5c4030, 0.75, floorY + 0.2, -0.12));
      rest.add(box(0.08, 0.4, 0.08, 0x5c4030, 1.5, floorY + 0.2, 0.28));
      const plate = box(3.15, 0.52, 0.08, 0xf4efe6, 0, floorY + 1.42, 1.28);
      rest.add(plate);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 0.46), new THREE.MeshBasicMaterial({ map: restSign(), transparent: true }));
      label.position.set(0, floorY + 1.42, 1.34);
      rest.add(label);
      const stairX = Math.min(3.9, width / 2 - 1.3);
      for (let step = 0; step < 7; step++) {
        rest.add(box(1.05, 0.1, 0.38, 0x8d8174, stairX, 0.22 + step * 0.36, 1.55 - step * 0.28));
      }
      mark(rest, "rest");
      building.add(rest);
      building.userData.rest = { x: 0, z: backZ + 1.55, y: floorY + 0.12, stairX, stairZ: backZ + 3.05 };
    } else {
      building.userData.rest = null;
    }
    building.add(box(width - 1.2, 0.02, 0.08, look.accent, 0, 0.15, 4.55));
    if (look.layout === "yard") {
      building.add(box(width - 1.4, 0.03, 0.18, 0xd0a24a, 0, 0.16, 4.2));
      building.add(makeBarrel(left + 1.1, 4.3));
      building.add(makeBarrel(right - 1.2, 4.2));
      addProp(building, "crateBig", 1.35, right - 1.4, 0.12, 3.8, 0.3);
      solid(left + 1.1, 4.3, 0.7, 0.7);
      solid(right - 1.2, 4.2, 0.7, 0.7);
      solid(right - 1.4, 3.8, 1.1, 1.1);
    } else if (look.layout === "court") {
      addProp(building, "plant", FURN, right - 1.1, 0.12, 4.1);
      addProp(building, "plant", FURN, left + 4.4, 0.12, 4.2);
      addProp(building, "bench", FURN, right - 2.6, 0.12, 4.15, Math.PI);
      addProp(building, "planter", 1.6, left + 0.6, 0.12, -4.4);
      solid(right - 1.1, 4.1, 0.7, 0.7);
      solid(left + 4.4, 4.2, 0.7, 0.7);
      solid(right - 2.6, 4.15, 1.7, 0.7);
      solid(left + 0.6, -4.4, 0.9, 0.9);
    } else if (look.layout === "road") {
      building.add(makeTireStack(left + 1.1, 4.2));
      building.add(makeTireStack(left + 1.8, 4.2));
      building.add(makeTireStack(right - 1.3, 4.15));
      solid(left + 1.45, 4.2, 1.5, 0.8);
      solid(right - 1.3, 4.15, 0.8, 0.8);
      building.add(box(width + 1.2, 0.12, 2.2, look.trim, 0, 2.35, 5.3));
      building.add(box(0.16, 2.2, 0.16, 0x6a5330, left + 0.4, 1.2, 5.3));
      building.add(box(0.16, 2.2, 0.16, 0x6a5330, right - 0.4, 1.2, 5.3));
    } else if (look.layout === "plaza") {
      building.add(box(width - 0.8, 0.03, 1.4, 0xd5dde4, 0, 0.14, 3.9));
      addProp(building, "plant", FURN, right - 1.2, 0.12, 4.15);
      addProp(building, "lamp", FURN, left + 0.8, 0.12, 4.2);
      addProp(building, "lamp", FURN, right - 0.8, 0.12, 3.5);
      solid(right - 1.2, 4.15, 0.7, 0.7);
      solid(left + 0.8, 4.2, 0.45, 0.45);
      solid(right - 0.8, 3.5, 0.45, 0.45);
      building.add(box(2.4, 0.08, 0.7, look.accent, 0.2, 2.15, backZ - 0.2));
    }
    const markLevel = Math.max(shop.upgrades?.storage || 0, shop.upgrades?.bay || 0, shop.upgrades?.speed || 0);
    if (markLevel >= 10) building.add(box(1.2, 0.08, 1.2, look.trim, right - 1.1, 0.18, -4.3));
    if (markLevel >= 25) addProp(building, "shelfWide", FURN, right - 1.3, 0.12, -4.2, Math.PI);
    if (markLevel >= 50) building.add(box(width - 2, 0.08, 0.16, look.accent, 0, 2.2, backZ + 0.2));
    dressBuildPad(shop, look);

    if (animate && builtOnce) {
      building.scale.set(1, 0.02, 1);
      building.userData.grow = 0;
    } else {
      building.scale.set(1, 1, 1);
      building.userData.grow = 1;
    }
    nav.setBounds({
      minX: left + 0.62,
      maxX: right - 0.62,
      minZ: backZ + 0.62,
      maxZ: 5.72,
    });
    refreshNav();
    dressLot(parkCapacity(shop.bays), look.layout === "yard" ? 0x6f675f : look.layout === "plaza" ? 0x9aa7b4 : 0x8d97a2);
    builtOnce = true;
    shopKey = keyOf(shop);
  }

  function keyOf(shop) {
    return `${shop.id}:${shop.cityId}:${shop.bays}:${shop.storageLevel}:${shop.equipment.lift}:${shop.equipment.tire}:${shop.equipment.diag}:${shop.upgrades?.lift || 0}:${shop.upgrades?.speed || 0}:${shop.upgrades?.bay || 0}:${shop.upgrades?.rest || 0}:${garageStage(shop)}:${buildKind}`;
  }

  function carSettled(car) {
    if (!car || car.userData.role !== "bay") return false;
    const bayX = car.userData.bayX;
    if (!Number.isFinite(bayX)) return false;
    if (Math.abs(car.position.x - bayX) > 0.34 || Math.abs(car.position.z - BAY_Z) > 0.34) return false;
    const path = car.userData.path || [];
    return !path.some((point) => Math.hypot(point.x - car.position.x, point.z - car.position.z) > 0.22);
  }

  function settleWorkers() {
    if (!pending) return;
    const shop = currentShop(pending);
    const xs = bayLayout(shop.bays);
    for (const person of shop.staff) {
      const node = people.get(person.id);
      if (!node) continue;
      const job = shop.jobs.find((item) => item.status === "working" && item.mechanicId === person.id);
      if (!job) continue;
      const car = cars.get(job.id);
      node.userData.busy = true;
      if (!carSettled(car)) {
        const bay = Math.min(job.bayIndex || 0, Math.max(0, xs.length - 1));
        const free = nav.nearestFree((xs[bay] ?? 0) + 1.7, 5.05, PERSON_RADIUS);
        node.userData.tx = free.x;
        node.userData.tz = free.z;
        node.userData.ready = false;
        continue;
      }
      if (car.userData.path?.length) car.userData.path.length = 0;
      car.position.x = car.userData.bayX;
      car.position.z = BAY_Z;
      car.rotation.y = 0;
      const spot = workStation(car, job.jobId);
      const free = nav.nearestFree(spot.x, spot.z, PERSON_RADIUS);
      node.userData.tx = free.x;
      node.userData.tz = free.z;
      node.userData.face = spot.face;
      node.userData.pose = spot.kind;
      node.userData.ready = true;
      node.userData.goalX = spot.tx;
      node.userData.goalZ = spot.tz;
    }
  }

  function setPath(car, points, face) {
    const last = points[points.length - 1];
    const goal = `${last.x.toFixed(2)}:${last.z.toFixed(2)}:${face || ""}`;
    if (car.userData.goal === goal && car.userData.path?.length) return;
    car.userData.goal = goal;
    const path = [];
    let px = car.position.x;
    let pz = car.position.z;
    for (const point of points) {
      if (Math.hypot(point.x - px, point.z - pz) < 0.12) continue;
      path.push({ x: point.x, z: point.z });
      px = point.x;
      pz = point.z;
    }
    car.userData.path = path;
    car.userData.face = face;
  }

  function dressRepairBits(car) {
    if (car.userData.hood) return;
    car.updateMatrixWorld(true);
    const box3 = new THREE.Box3().setFromObject(car);
    const bounds = {
      minX: box3.min.x - car.position.x,
      maxX: box3.max.x - car.position.x,
      minY: box3.min.y - car.position.y,
      maxY: box3.max.y - car.position.y,
      minZ: box3.min.z - car.position.z,
      maxZ: box3.max.z - car.position.z,
    };
    car.userData.bounds = bounds;
    const width = Math.max(0.8, bounds.maxX - bounds.minX);
    const length = Math.max(1.6, bounds.maxZ - bounds.minZ);
    const height = Math.max(0.9, bounds.maxY - bounds.minY);
    let hoodColor = 0x4a5560;
    car.traverse((node) => {
      if (hoodColor !== 0x4a5560 || !node.isMesh || !node.material?.color) return;
      if (String(node.name || "").startsWith("wheel") || String(node.parent?.name || "").startsWith("wheel")) return;
      hoodColor = node.material.color.getHex();
    });
    const hoodDepth = length * 0.26;
    const hood = new THREE.Group();
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.7, 0.035, hoodDepth),
      mat(hoodColor, { metalness: 0.22, roughness: 0.46 }),
    );
    panel.position.z = hoodDepth * 0.5;
    panel.castShadow = true;
    hood.add(panel);
    const hoodY = bounds.minY + height * 0.74;
    const hoodRear = bounds.maxZ - hoodDepth - length * 0.06;
    hood.position.set((bounds.minX + bounds.maxX) / 2, hoodY, hoodRear);
    hood.visible = false;
    car.add(hood);
    const engine = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.52, 0.08, hoodDepth * 0.72),
      mat(0x2a3138, { roughness: 0.7 }),
    );
    engine.position.set((bounds.minX + bounds.maxX) / 2, hoodY - 0.08, hoodRear + hoodDepth * 0.42);
    engine.visible = false;
    car.add(engine);
    car.userData.hood = hood;
    car.userData.engine = engine;
    car.userData.hoodPoint = new THREE.Vector3((bounds.minX + bounds.maxX) / 2, hoodY, hoodRear + hoodDepth * 0.45);
    const wheel = (car.userData.wheels || []).find((node) => node.name === "wheel-front-left")
      || (car.userData.wheels || []).find((node) => String(node.name || "").includes("front"))
      || car.userData.wheels?.[0];
    if (wheel) {
      car.userData.workWheel = wheel;
      car.userData.wheelHome = wheel.position.clone();
    }
  }

  function wheelWorld(car, point) {
    const wheel = car.userData.workWheel;
    if (wheel && car.userData.wheelHome && wheel.parent) {
      point.copy(car.userData.wheelHome);
      wheel.parent.localToWorld(point);
      return point;
    }
    const bounds = car.userData.bounds;
    const z = bounds ? car.position.z + bounds.maxZ * 0.55 : car.position.z + 0.7;
    point.set(car.position.x + 0.3, 0.3 + car.position.y, z);
    return point;
  }

  function workStation(car, jobId) {
    car.updateMatrixWorld(true);
    const kind = repairKind(jobId);
    const bounds = car.userData.bounds || {
      minX: -(car.userData.width || 1.5) / 2,
      maxX: (car.userData.width || 1.5) / 2,
      minZ: -(car.userData.length || 2.7) / 2,
      maxZ: (car.userData.length || 2.7) / 2,
    };
    const clear = 0.64;
    const point = wheelWorld(car, new THREE.Vector3());
    const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    if (kind === "tires" || kind === "under") {
      const side = point.x >= car.position.x ? 1 : -1;
      const x = side > 0 ? car.position.x + bounds.maxX + clear : car.position.x + bounds.minX - clear;
      const z = point.z;
      return { x, z, face: faceTo(x, z, point.x, point.z), kind, tx: point.x, tz: point.z };
    }
    if (kind === "diag") {
      const x = car.position.x + bounds.maxX + clear;
      const z = car.position.z + bounds.maxZ * 0.38;
      const tx = car.position.x + bounds.maxX * 0.35;
      const tz = car.position.z + bounds.maxZ * 0.55;
      return { x, z, face: faceTo(x, z, tx, tz), kind, tx, tz };
    }
    const x = car.position.x + (bounds.minX + bounds.maxX) / 2;
    const z = car.position.z + bounds.maxZ + clear + 0.12;
    const hood = car.userData.hoodPoint;
    const tx = car.position.x + (hood ? hood.x : 0);
    const tz = car.position.z + (hood ? hood.z : bounds.maxZ * 0.7);
    return { x, z, face: faceTo(x, z, tx, tz), kind: "hood", tx, tz };
  }

  function ensureCar(id, offer, hit) {
    let car = cars.get(id);
    if (car) {
      car.userData.hit = hit;
      mark(car, hit, id);
      if (car.userData.hitPad) {
        car.userData.hitPad.userData.hit = hit;
        car.userData.hitPad.userData.id = String(id);
      }
      return car;
    }
    car = carModel(carKeyFor(offer));
    tintCar(car, hashSeed(offer.id || offer.car || "car"));
    mark(car, hit, id);
    car.userData.fresh = true;
    car.userData.length = car.userData.length || 2.7;
    car.userData.width = car.userData.width || 1.5;
    addHitPad(car);
    if (car.userData.hitPad) {
      car.userData.hitPad.userData.hit = hit;
      car.userData.hitPad.userData.id = String(id);
    }
    dressRepairBits(car);
    car.position.set(-18, 0.06, IN_LANE_Z);
    car.rotation.y = Math.PI / 2;
    world.add(car);
    cars.set(id, car);
    return car;
  }

  function buildSpot(shop, track) {
    const xs = bayLayout(shop.bays);
    if (track === "storage") return { x: walls.left + 2.2, z: -1.2 };
    if (track === "bay") return { x: (xs[xs.length - 1] || 0) + 3.1, z: BAY_Z };
    if (track === "lift") return { x: xs[0] || 0, z: -1.6 };
    if (track === "tire") return { x: walls.right - 3.4, z: 2.6 };
    if (track === "diag") return { x: walls.right - 3.4, z: 0.5 };
    if (track === "rest") return { x: 0, z: walls.back + 1.6 };
    if (track === "speed") return { x: 1.6, z: 1.8 };
    return { x: -1.4, z: 2.2 };
  }

  function dressBuilds(shop) {
    const now = Date.now();
    const live = new Set();
    for (const build of shop.builds || []) {
      live.add(build.track);
      let node = works.getObjectByName("build-" + build.track);
      if (!node) {
        node = new THREE.Group();
        node.name = "build-" + build.track;
        const spot = buildSpot(shop, build.track);
        node.position.set(spot.x, 0.12, spot.z);
        node.add(box(2.2, 0.08, 1.6, 0xc4a46a, 0, 0.04, 0));
        node.add(box(0.08, 1.5, 0.08, 0xd8c48a, -0.9, 0.8, -0.6));
        node.add(box(0.08, 1.5, 0.08, 0xd8c48a, 0.9, 0.8, -0.6));
        node.add(box(1.9, 0.08, 0.08, 0xd8c48a, 0, 1.45, -0.6));
        node.add(box(0.28, 0.22, 0.28, 0xe07a2f, -0.7, 0.2, 0.55));
        node.add(box(0.28, 0.22, 0.28, 0xe07a2f, 0.7, 0.2, 0.55));
        const hammer = box(0.12, 0.42, 0.12, 0x6a5340, 0.2, 1.1, 0.1);
        hammer.name = "hammer";
        node.add(hammer);
        const rise = box(1.4, 0.7, 0.9, 0xb7c2cc, 0, 0.2, 0);
        rise.name = "rise";
        node.add(rise);
        works.add(node);
        node.userData.born = now;
      }
      const left = Math.max(0, (build.readyAt || now) - now);
      const total = Math.max(2500, (build.durationSec || 0) * 1000);
      const done = 1 - Math.min(1, left / total);
      const rise = node.getObjectByName("rise");
      if (rise) rise.scale.y = 0.25 + done * 0.9;
      node.userData.left = left;
      node.userData.track = build.track;
    }
    for (const node of [...works.children]) {
      const track = node.name.replace("build-", "");
      if (live.has(track)) continue;
      const age = now - (node.userData.born || now);
      if (age < 2500) {
        node.userData.left = 0;
        node.userData.finishing = true;
        continue;
      }
      works.remove(node);
      buildFx.push({ x: node.position.x, z: node.position.z, life: 1.4 });
    }
  }

  function sync(state) {
    pending = state;
    if (!ready) return;
    const shop = currentShop(state);
    const stageNow = garageStage(shop);
    if (shop.cityId !== districtKey || districtKey !== `${shop.cityId}:${stageNow}`) dressWorld(shop.cityId, stageNow);
    const key = keyOf(shop);
    if (key !== shopKey) rebuildShop(shop, shopKey !== "");

    const offers = state.offers.filter((o) => o.shopId === shop.id);
    const queued = shop.jobs.filter((j) => j.status !== "working");
    const working = shop.jobs.filter((j) => j.status === "working");
    const keepCars = new Set();
    const xs = bayLayout(shop.bays);
    const waitingCount = offers.length + queued.length;
    const spots = parkCapacity(shop.bays, waitingCount);
    dressLot(spots, shop.cityId === "zavod" ? 0xc9b49a : shop.cityId === "stolica" ? 0xd7c4ae : 0xe2cbb0);
    clearLotProps(spots);
    dressBuilds(shop);

    const parkWaiting = (car, slot, hit) => {
      if (car.userData.fresh) {
        if (!booted || state.paused) {
          car.position.set(slot.x, 0.06, slot.z);
          car.rotation.y = 0;
        } else {
          let spawnX = slot.x - 12;
          for (const other of cars.values()) {
            if (other === car || Math.abs(other.position.z - IN_LANE_Z) > 1.1) continue;
            spawnX = Math.min(spawnX, other.position.x - 4.2);
          }
          car.position.set(spawnX, 0.06, IN_LANE_Z);
          car.rotation.y = Math.PI / 2;
        }
        car.userData.fresh = false;
      }
      const onPark = Math.abs(car.position.z - slot.z) < 0.42 && Math.abs(car.position.x - slot.x) < 0.42;
      const path = onPark
        ? [{ x: slot.x, z: slot.z }]
        : car.position.z > DRIVE_Z - 0.2
          ? [{ x: car.position.x, z: IN_LANE_Z }, { x: slot.x, z: IN_LANE_Z }, { x: slot.x, z: slot.z }]
          : [{ x: car.position.x, z: car.position.z }, { x: slot.x, z: car.position.z }, { x: slot.x, z: slot.z }];
      setPath(car, path, 0);
      car.userData.lift = 0;
      car.userData.role = "park";
      car.userData.hit = hit;
    };

    offers.forEach((offer, i) => {
      keepCars.add(offer.id);
      const car = ensureCar(offer.id, offer, "offer");
      parkWaiting(car, parkSlot(i, spots), "offer");
      car.userData.block = null;
      car.userData.jobName = "";
      car.userData.workKind = offer.jobId;
      car.userData.tierId = offer.tierId || "common";
    });
    queued.forEach((job, i) => {
      keepCars.add(job.id);
      const car = ensureCar(job.id, job, "job");
      parkWaiting(car, parkSlot(offers.length + i, spots), "job");
      car.userData.block = job.block || (job.status === "waiting_parts" ? "parts" : "hands");
      car.userData.jobName = JOBS[job.jobId]?.name || "Ремонт";
      car.userData.workKind = job.jobId;
      car.userData.tierId = job.tierId || "common";
    });
    working.forEach((job) => {
      keepCars.add(job.id);
      const car = ensureCar(job.id, job, "job");
      const bay = Math.min(job.bayIndex || 0, xs.length - 1);
      const x = xs[bay] ?? 0;
      if (car.userData.fresh) {
        car.position.set(x, 0.06, BAY_Z);
        car.rotation.y = 0;
        car.userData.fresh = false;
      }
      const inBay = Math.abs(car.position.x - x) < 0.4 && car.position.z < APRON_Z - 0.5;
      const path = inBay
        ? [{ x, z: BAY_Z }]
        : car.position.z < ROAD_Z - 1.4
          ? [{ x: car.position.x, z: Math.min(car.position.z, APRON_Z) }, { x, z: APRON_Z }, { x, z: BAY_Z }]
          : [{ x: car.position.x, z: IN_LANE_Z }, { x, z: IN_LANE_Z }, { x, z: APRON_Z }, { x, z: BAY_Z }];
      setPath(car, path, 0);
      setJobOnBay(state, job.id, carSettled(car));
      const pct = job.need ? job.progress / job.need : 0;
      const arrived = !car.userData.path?.length;
      const needsLift = job.jobId === "suspension" || job.jobId === "brakes";
      car.userData.lift = needsLift && arrived ? 1.18 : 0;
      car.userData.jobId = job.jobId;
      car.userData.workKind = job.jobId;
      car.userData.tierId = job.tierId || "common";
      car.userData.bay = bay;
      car.userData.bayX = x;
      car.userData.role = "bay";
      car.userData.block = null;
      car.userData.jobName = JOBS[job.jobId]?.name || "Ремонт";
      car.userData.progress = job.progress || 0;
      car.userData.need = job.need || 1;
    });
    for (const [id, car] of cars) {
      if (!keepCars.has(id)) {
        if (car.userData.role === "bay") doneFx.push({ x: car.position.x, z: car.position.z, life: 2.2 });
        car.userData.leaving = true;
        car.userData.leaveAt = car.userData.leaveAt || performance.now();
        car.userData.lift = 0;
        car.userData.role = "leave";
        car.userData.block = null;
        car.userData.jobName = "";
        car.userData.workKind = "";
        car.userData.hit = null;
        car.traverse((child) => {
          child.userData.hit = null;
        });
        const x = car.position.x;
        setPath(car, [{ x, z: APRON_Z }, { x: EXIT_X, z: APRON_Z }, { x: EXIT_X, z: OUT_LANE_Z }, { x: 26, z: OUT_LANE_Z }], Math.PI / 2);
      }
    }

    refreshNav();
    const keepPeople = new Set();
    shop.staff.forEach((person, index) => {
      keepPeople.add(person.id);
      let node = people.get(person.id);
      const skin = activeSkin(person);
      const skinKey = `${skin.id}:${person.skinUntil || 0}:${holidayActive() ? 1 : 0}`;
      if (node && node.userData.skinKey !== skinKey) {
        world.remove(node);
        people.delete(person.id);
        node = null;
      }
      if (!node) {
        node = new THREE.Group();
        const body = makeRat({
          owner: person.role === "owner",
          fur: skin.fur,
          belly: skin.belly,
          suit: skin.suit,
          hat: skin.hat,
          band: skin.band,
          scale: person.role === "owner" ? 1.22 : 1.12,
        });
        node.add(body);
        node.userData.rig = body;
        node.userData.height = 2.35;
        node.userData.skinKey = skinKey;
        mark(node, "worker", person.id);
        node.userData.fresh = true;
        world.add(node);
        people.set(person.id, node);
      }
      const job = shop.jobs.find((j) => j.status === "working" && j.mechanicId === person.id);
      node.userData.busy = Boolean(job);
      node.userData.mood = staffMood(person, state.day);
      if (job) {
        const car = cars.get(job.id);
        const parked = carSettled(car);
        const spot = parked ? workStation(car, job.jobId) : null;
        if (spot) {
          const free = nav.nearestFree(spot.x, spot.z, PERSON_RADIUS);
          node.userData.tx = free.x;
          node.userData.tz = free.z;
          node.userData.face = spot.face;
          node.userData.pose = spot.kind;
          node.userData.ready = true;
          node.userData.goalX = spot.tx;
          node.userData.goalZ = spot.tz;
        } else {
          const bay = Math.min(job.bayIndex || 0, Math.max(0, xs.length - 1));
          const free = nav.nearestFree((xs[bay] ?? 0) + 1.7, 5.05, PERSON_RADIUS);
          node.userData.tx = free.x;
          node.userData.tz = free.z;
          node.userData.face = Math.PI;
          node.userData.pose = repairKind(job.jobId);
          node.userData.ready = false;
        }
        node.userData.jobId = job.jobId;
      } else if (person.role === "manager") {
        node.userData.pose = null;
        node.userData.jobId = null;
        node.userData.ready = false;
        const free = nav.nearestFree(leftish(shop) + 3.4, 4.85, PERSON_RADIUS);
        node.userData.tx = free.x;
        node.userData.tz = free.z;
      } else if (person.resting) {
        node.userData.pose = null;
        node.userData.jobId = null;
        node.userData.ready = false;
        const rest = building.userData.rest;
        const free = rest
          ? nav.nearestFree(rest.x + ((index % 3) - 1) * 0.7, rest.z + 0.2, PERSON_RADIUS)
          : nav.nearestFree((walls.right || 6) - 2.2, 2.15, PERSON_RADIUS);
        node.userData.tx = free.x;
        node.userData.tz = free.z;
        node.userData.restY = rest ? rest.y : 0.12;
      } else {
        node.userData.pose = null;
        node.userData.jobId = null;
        node.userData.ready = false;
        node.userData.restY = 0.12;
        const bay = index % Math.max(1, xs.length);
        const side = index % 2 === 0 ? -1.85 : 1.85;
        const free = nav.nearestFree((xs[bay] ?? 0) + side, 2.45, PERSON_RADIUS);
        node.userData.tx = free.x;
        node.userData.tz = free.z;
      }
      if (node.userData.fresh) {
        const free = nav.nearestFree(node.userData.tx, node.userData.tz, PERSON_RADIUS);
        node.position.set(free.x, 0.12, free.z);
        node.rotation.y = job ? -0.7 : 0.4;
        node.userData.fresh = false;
        node.userData.path = null;
      }
      if (person.lastLine) node.userData.line = person.lastLine;
    });
    for (const [id, node] of people) {
      if (!keepPeople.has(id)) {
        world.remove(node);
        people.delete(id);
      }
    }
    booted = true;

    lifts.forEach((lift, i) => {
      if (!lift) return;
      const job = working.find((j) => (j.bayIndex || 0) === i);
      const car = job && cars.get(job.id);
      const readyLift = car && carSettled(car);
      lift.userData.want = job && readyLift ? 1 : 0;
    });

    if (state.stats.jobsDone > lastJobs) {
      lastJobs = state.stats.jobsDone;
      for (let i = 0; i < 7; i++) {
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12), mat(0xf0c14a, { metalness: 0.45, roughness: 0.35 }));
        coin.rotation.x = Math.PI / 2;
        coin.position.set(0.4, 1.4, 2.2);
        coin.castShadow = true;
        world.add(coin);
        moneyBits.push({ mesh: coin, life: 0.9, vy: 1.8 + i * 0.12, vx: (i - 3) * 0.35 });
      }
    }
    root.dataset.fill = String(Math.round((inventorySlots(shop.inventory, shop.fine) / storageOf(shop.storageLevel).cap) * 100));
  }

  function leftish(shop) {
    return -(12.2 + shop.bays * 3.2) / 2;
  }

  function gearAnchor(shop, look, id) {
    const xs = bayLayout(shop.bays);
    if (id === "tire") return { x: look.layout === "road" ? walls.left + 2.4 : walls.right - 3.55, z: look.layout === "road" ? 2.9 : 2.7 };
    if (id === "diag") return { x: look.layout === "plaza" ? walls.left + 2.6 : walls.right - 3.55, z: 0.55 };
    return { x: xs[0] || 0, z: -1.7 };
  }

  function buildPadSpot(shop, look) {
    if (!buildKind) return null;
    const track = buildKind === "store" ? "storage" : buildKind;
    if (upgradeLevel(shop, track) >= 100) return null;
    if (buildKind === "bay") {
      const x = shop.bays < 9 ? bayLayout(shop.bays + 1)[shop.bays] : (bayLayout(shop.bays).at(-1) || 0);
      return { id: "bay", x, z: BAY_Z, w: 3.1, d: 3.6 };
    }
    if (buildKind === "store") return { id: "store", x: walls.left + 1.8, z: -0.6, w: 2.6, d: 2.1 };
    if (buildKind === "tire" || buildKind === "diag" || buildKind === "lift") {
      const spot = gearAnchor(shop, look, buildKind);
      return { id: buildKind, x: spot.x, z: spot.z, w: 2.5, d: 2.2 };
    }
    if (buildKind === "rest") {
      const built = upgradeLevel(shop, "rest") >= 1;
      return { id: "rest", x: built ? 1.4 : 0, z: walls.back + (built ? 3.15 : 1.85), w: 2.8, d: 2.3 };
    }
    if (buildKind === "speed") return { id: "speed", x: 1.6, z: 1.8, w: 2.4, d: 2.05 };
    if (buildKind === "income") return { id: "income", x: -1.5, z: 2.15, w: 2.4, d: 2.05 };
    return null;
  }

  function dressBuildPad(shop, look) {
    const spot = buildPadSpot(shop, look);
    hint.hidden = !buildKind;
    if (!buildKind) {
      hint.textContent = "";
      return;
    }
    if (!spot) {
      hint.textContent = t("Это улучшение уже на максимуме");
      return;
    }
    const jobs = UPGRADE_TRACKS[buildKind]?.hint || "";
    hint.textContent = ["lift", "tire", "diag"].includes(buildKind)
      ? `${t(jobs)}. ${t("Зелёное место — нажмите, чтобы построить")}`
      : t("Зелёное место — нажмите, чтобы построить");
    const group = new THREE.Group();
    group.name = "build-pad";
    group.position.set(spot.x, 0.16, spot.z);
    const rim = box(spot.w + 0.34, 0.05, spot.d + 0.34, 0xf4ff7a, 0, 0.04, 0);
    rim.material = mat(0xf4ff7a, { emissive: 0xd6ff4a, emissiveIntensity: 0.85, roughness: 0.35 });
    rim.castShadow = false;
    const pad = box(spot.w, 0.12, spot.d, 0x3dff6a, 0, 0.12, 0);
    pad.material = mat(0x3dff6a, { emissive: 0x1dff62, emissiveIntensity: 0.95, roughness: 0.32, transparent: true, opacity: 0.94 });
    pad.castShadow = false;
    const pole = box(0.18, 1.85, 0.18, 0x3dff6a, 0, 1.05, 0);
    pole.material = mat(0x3dff6a, { emissive: 0x39ff78, emissiveIntensity: 1.15, roughness: 0.28 });
    pole.castShadow = false;
    const cap = box(0.62, 0.2, 0.62, 0xf4ff7a, 0, 2.05, 0);
    cap.material = mat(0xf4ff7a, { emissive: 0xfff36a, emissiveIntensity: 1, roughness: 0.28 });
    cap.castShadow = false;
    group.add(rim, pad, pole, cap);
    mark(group, "build-spot", spot.id);
    building.add(group);
    if (focusBuild) {
      target.set(spot.x, 0.2, spot.z);
      clampTarget();
      placeCamera();
      focusBuild = false;
    }
  }

  function setBuild(kind) {
    buildKind = kind;
    shopKey = "";
    focusBuild = Boolean(kind);
    hint.hidden = !kind;
    hint.textContent = kind ? t("Зелёное место — нажмите, чтобы построить") : "";
    if (pending) sync(pending);
  }

  function playTruck() {
    if (!ready) return;
    if (!truck) {
      truck = carModel("delivery");
      tintCar(truck, 3);
      world.add(truck);
    }
    truck.visible = true;
    truck.position.set(-22, 0.06, OUT_LANE_Z);
    truck.userData.path = [
      { x: EXIT_X, z: OUT_LANE_Z },
      { x: EXIT_X, z: 5.1 },
    ];
    truckRun = { t: 0, dropped: false, wait: 0 };
  }

  function say(staffId, line) {
    const node = people.get(staffId);
    if (!node) return;
    node.userData.line = line;
    node.userData.lineUntil = performance.now() + 3200;
  }

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointers = new Map();
  let drag = null;
  let pinch = null;

  function clampTarget() {
    target.x = THREE.MathUtils.clamp(target.x, -12, 16);
    target.z = THREE.MathUtils.clamp(target.z, -4, 26);
  }

  function groundAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(pointer, camera);
    const hit = new THREE.Vector3();
    ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit);
    return hit;
  }

  function panBy(dx, dy) {
    target.x += dx;
    target.z += dy;
    clampTarget();
    placeCamera();
  }

  function dragScene(clientX, clientY) {
    if (!drag?.grab) return;
    const now = groundAt(clientX, clientY);
    const dx = drag.grab.x - now.x;
    const dz = drag.grab.z - now.z;
    target.x += dx;
    target.z += dz;
    clampTarget();
    placeCamera();
    drag.grab = groundAt(clientX, clientY);
    const dt = Math.max(0.016, (performance.now() - drag.t) / 1000);
    inertia.x = dx / dt;
    inertia.z = dz / dt;
    drag.t = performance.now();
  }

  function zoomAt(clientX, clientY, nextZoom) {
    const before = groundAt(clientX, clientY);
    zoom = THREE.MathUtils.clamp(nextZoom, 0.7, 2.15);
    resize();
    const after = groundAt(clientX, clientY);
    target.x += before.x - after.x;
    target.z += before.z - after.z;
    clampTarget();
    placeCamera();
  }

  function hitAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(pointer, camera);
    const found = ray.intersectObjects(world.children, true);
    for (const item of found) {
      let obj = item.object;
      while (obj && !obj.userData.hit) obj = obj.parent;
      if (obj?.userData.hit) return obj.userData;
    }
    return null;
  }

  function carNear(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const rootBox = root.getBoundingClientRect();
    const px = clientX - rootBox.left;
    const py = clientY - rootBox.top;
    let best = null;
    let bestD = 46;
    for (const car of cars.values()) {
      if (!car.userData.hit || car.userData.leaving) continue;
      const p = project(car.position.clone().add(new THREE.Vector3(0, 0.7, 0)));
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < bestD) {
        bestD = d;
        best = { hit: car.userData.hit, id: car.userData.id };
      }
    }
    void rect;
    return best;
  }

  canvas.addEventListener("pointerdown", (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    inertia.x = 0;
    inertia.z = 0;
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false, t: performance.now(), grab: groundAt(e.clientX, e.clientY) };
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinch = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom };
      drag = null;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      if (pinch.dist > 0) zoomAt(midX, midY, pinch.zoom * (dist / pinch.dist));
      return;
    }
    if (!drag || pointers.size !== 1) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 16) drag.moved = true;
    if (!drag.moved) return;
    dragScene(e.clientX, e.clientY);
  });
  function endPointer(e) {
    const wasDrag = drag;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      if (wasDrag && !wasDrag.moved) {
        const hit = hitAt(e.clientX, e.clientY) || carNear(e.clientX, e.clientY);
        if (hit) onTap(hit.hit, hit.id);
      }
      drag = null;
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, zoom * (e.deltaY > 0 ? 0.92 : 1.08));
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("gesturestart", (e) => e.preventDefault());

  root.querySelector("#cam-reset").addEventListener("click", () => {
    target.set(home.x, 0.2, home.z);
    zoom = home.zoom;
    inertia.x = 0;
    inertia.z = 0;
    resize();
  });

  function project(pos) {
    const v = pos.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * root.clientWidth,
      y: (-v.y * 0.5 + 0.5) * root.clientHeight,
    };
  }

  function extents(car, yaw) {
    const len = (car.userData.length || 2.7) * 0.5;
    const wid = (car.userData.width || 1.5) * 0.5;
    const alongX = Math.abs(Math.sin(yaw)) > 0.65;
    return alongX ? { hx: len + 0.28, hz: wid + 0.16 } : { hx: wid + 0.16, hz: len + 0.28 };
  }

  function hitsWall(nx, nz, ext) {
    if (nz < 4.15 && nx > walls.left - 0.4 && nx < walls.right + 0.4 && nz - ext.hz < walls.back + 0.55) return true;
    if (nz < 4.15 && (nx < walls.left + 0.85 || nx > walls.right - 0.85)) return true;
    return false;
  }

  function overlaps(ax, az, ae, bx, bz, be) {
    return Math.abs(ax - bx) < ae.hx + be.hx && Math.abs(az - bz) < ae.hz + be.hz;
  }

  function blocked(car, nx, nz, yaw) {
    const ext = extents(car, yaw);
    if (hitsWall(nx, nz, ext)) return true;
    for (const other of cars.values()) {
      if (other === car) continue;
      const otherExt = extents(other, other.rotation.y);
      const before = Math.hypot(car.position.x - other.position.x, car.position.z - other.position.z);
      const after = Math.hypot(nx - other.position.x, nz - other.position.z);
      const splitLane = car.position.z > 17.4 && other.position.z > 17.4 && Math.abs(car.position.z - other.position.z) > 1.5;
      if (!splitLane && after < 1.35 && after < before - 0.001) return true;
      if (!overlaps(nx, nz, ext, other.position.x, other.position.z, otherExt)) continue;
      if (after > before + 0.001) continue;
      const now = overlaps(car.position.x, car.position.z, extents(car, car.rotation.y), other.position.x, other.position.z, otherExt);
      if (!now || after < before - 0.001) return true;
    }
    if (truck?.visible) {
      const truckExt = extents(truck, truck.rotation.y);
      if (overlaps(nx, nz, ext, truck.position.x, truck.position.z, truckExt)) return true;
    }
    if (car.userData.role === "bay") {
      for (const other of cars.values()) {
        if (other.userData.role === "leave" && Math.abs(other.position.x - (car.userData.bayX ?? nx)) < 1.6 && other.position.z < APRON_Z + 0.8) return true;
      }
    }
    return false;
  }

  function drive(car, dt, liftDt = dt) {
    const path = car.userData.path;
    const lift = car.userData.lift || 0;
    if (!path || !path.length) {
      car.position.y += (0.06 + lift - car.position.y) * Math.min(1, liftDt * 5);
      return;
    }
    let left = dt;
    while (left > 0 && car.userData.path.length) {
      const stepDt = Math.min(0.025, left);
      left -= stepDt;
      const next = car.userData.path[0];
      const dx = next.x - car.position.x;
      const dz = next.z - car.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) {
        car.userData.path.shift();
        if (!car.userData.path.length && car.userData.face != null) car.rotation.y = car.userData.face;
        continue;
      }
      const step = Math.min(dist, 7.4 * stepDt);
      const nx = car.position.x + (dx / dist) * step;
      const nz = car.position.z + (dz / dist) * step;
      const yaw = Math.atan2(dx, dz);
      if (blocked(car, nx, nz, yaw)) {
        car.userData.jam = (car.userData.jam || 0) + stepDt;
        if (car.userData.role === "park" && car.userData.jam > 1.6 && car.position.z > 12) {
          const south = car.position.z - 0.45;
          if (!blocked(car, car.position.x, south, yaw)) {
            car.position.z = south;
            car.userData.jam = 0;
            continue;
          }
        }
        if (car.userData.jam > 4.5) {
          const clear = ![...cars.values()].some((other) => other !== car && Math.hypot(other.position.x - next.x, other.position.z - next.z) < 1.1);
          if (clear) {
            car.position.x = next.x;
            car.position.z = next.z;
            car.userData.path.shift();
            car.userData.jam = 0;
            continue;
          }
        }
        break;
      }
      car.userData.jam = 0;
      car.position.x = nx;
      car.position.z = nz;
      car.rotation.y = yaw;
      (car.userData.wheels || []).forEach((wheel) => { wheel.rotation.x += step * 2.4; });
    }
    const wantY = car.userData.path.length ? 0.06 : 0.06 + lift;
    car.position.y += (wantY - car.position.y) * Math.min(1, liftDt * 5);
  }

  function frame(now, speed, paused) {
    const raw = clock.getDelta();
    const dt = Math.min(0.12, raw);
    if (!drag && (Math.abs(inertia.x) > 0.12 || Math.abs(inertia.z) > 0.12)) {
      panBy(inertia.x * dt, inertia.z * dt);
      inertia.x *= 0.86;
      inertia.z *= 0.86;
    }
    if (building.userData.grow < 1) {
      building.userData.grow = Math.min(1, (building.userData.grow || 0) + dt * 1.8);
      const k = building.userData.grow;
      building.scale.y = 0.05 + 0.95 * (1 - (1 - k) * (1 - k));
    }
    const moveDt = dt * (paused ? 0.15 : Math.max(1, speed || 1));
    for (const [id, car] of cars) {
      drive(car, moveDt, dt);
      if (car.userData.leaving && (car.position.x > 22 || performance.now() - (car.userData.leaveAt || 0) > 8000 || (car.userData.jam || 0) > 3)) {
        world.remove(car);
        cars.delete(id);
      }
    }
    lifts.forEach((lift) => {
      if (!lift) return;
      const deck = lift.userData.deck;
      const want = (lift.userData.want || 0) * 1.18;
      deck.position.y += (0.08 + want - deck.position.y) * Math.min(1, dt * 4);
    });
    if (!sparks.length) {
      for (let i = 0; i < 16; i++) {
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0xffe08a, { emissive: 0xffc14a, emissiveIntensity: 1.1 }));
        spark.visible = false;
        world.add(spark);
        sparks.push({ mesh: spark, life: 0 });
      }
    }
    if (pending) {
      for (const shop of pending.shops || []) {
        for (const job of shop.jobs || []) {
          if (job.status !== "working") continue;
          const car = cars.get(job.id);
          setJobOnBay(pending, job.id, carSettled(car));
        }
      }
    }
    for (const car of cars.values()) {
      const working = car.userData.role === "bay" && carSettled(car);
      const pct = car.userData.need ? (car.userData.progress || 0) / car.userData.need : 0;
      const hood = car.userData.hood;
      if (hood) {
        const open = working && repairKind(car.userData.jobId) === "hood";
        hood.visible = open || hood.rotation.x < -0.05;
        const want = open ? -1.18 : 0;
        hood.rotation.x += (want - hood.rotation.x) * Math.min(1, dt * 5);
        if (!open && hood.rotation.x > -0.04) hood.visible = false;
        if (car.userData.engine) car.userData.engine.visible = hood.visible;
      }
      const wheel = car.userData.workWheel;
      const home = car.userData.wheelHome;
      if (wheel && home) {
        const off = working && car.userData.jobId === "tires" && pct > 0.16 && pct < 0.86;
        const side = home.x >= 0 ? 1 : -1;
        const wantX = off ? home.x + side * 0.58 : home.x;
        const wantY = off ? 0.18 : home.y;
        wheel.position.x += (wantX - wheel.position.x) * Math.min(1, dt * 6);
        wheel.position.y += (wantY - wheel.position.y) * Math.min(1, dt * 6);
        if (off) wheel.rotation.z += dt * 2.4;
        else wheel.rotation.z += (0 - wheel.rotation.z) * Math.min(1, dt * 6);
      }
      if (!working) car.userData.jobId = car.userData.role === "bay" ? car.userData.jobId : null;
    }
    const busyCars = [...cars.values()].filter((car) => car.userData.role === "bay" && carSettled(car) && sparksFit(car.userData.jobId));
    for (const spark of sparks) {
      if (spark.life <= 0 && busyCars.length && Math.random() < 0.32) {
        const car = busyCars[Math.floor(Math.random() * busyCars.length)];
        const wheel = car.userData.workWheel;
        const point = new THREE.Vector3();
        if (wheel) wheel.getWorldPosition(point);
        else point.set(car.position.x, 0.4 + car.position.y, car.position.z);
        spark.mesh.position.set(point.x, point.y + 0.08, point.z);
        spark.life = 0.38;
        spark.vx = (Math.random() - 0.5) * 1.8;
        spark.vy = 1.1 + Math.random() * 1.2;
        spark.vz = (Math.random() - 0.5) * 1.4;
      }
      if (spark.life > 0) {
        spark.life -= dt;
        spark.mesh.visible = true;
        spark.mesh.position.x += spark.vx * dt;
        spark.mesh.position.y += spark.vy * dt;
        spark.mesh.position.z += spark.vz * dt;
        spark.vy -= 2.4 * dt;
      } else spark.mesh.visible = false;
    }

    const placed = [];
    let bubbleHtml = "";
    settleWorkers();
    refreshNav();
    const crowd = [...people.values()];
    for (const node of crowd) {
      node.userData.mixer?.update(dt);
      const tx = node.userData.tx ?? node.position.x;
      const tz = node.userData.tz ?? node.position.z;
      const goalKey = `${tx.toFixed(2)}:${tz.toFixed(2)}`;
      if (node.userData.goalKey !== goalKey || !node.userData.path) {
        node.userData.path = nav.findPath(node.position.x, node.position.z, tx, tz, PERSON_RADIUS);
        node.userData.goalKey = goalKey;
        node.userData.pathAge = 0;
      }
      node.userData.pathAge = (node.userData.pathAge || 0) + dt;
      if (node.userData.pathAge > 0.7) {
        node.userData.path = nav.findPath(node.position.x, node.position.z, tx, tz, PERSON_RADIUS);
        node.userData.pathAge = 0;
      }
      let gx = tx;
      let gz = tz;
      const path = node.userData.path || [];
      while (path.length && Math.hypot(path[0].x - node.position.x, path[0].z - node.position.z) < 0.12) path.shift();
      if (path.length) {
        gx = path[0].x;
        gz = path[0].z;
      }
      const dx = gx - node.position.x;
      const dz = gz - node.position.z;
      const dist = Math.hypot(dx, dz);
      const moving = dist > 0.08;
      const beforeX = node.position.x;
      const beforeZ = node.position.z;
      if (moving) {
        const step = Math.min(dist, 2.3 * dt);
        let nx = node.position.x + (dx / dist) * step;
        let nz = node.position.z + (dz / dist) * step;
        if (nav.hits(nx, nz, PERSON_RADIUS)) {
          const sideX = node.position.x + (-dz / dist) * step;
          const sideZ = node.position.z + (dx / dist) * step;
          if (!nav.hits(sideX, sideZ, PERSON_RADIUS)) {
            nx = sideX;
            nz = sideZ;
          } else {
            nx = node.position.x;
            nz = node.position.z;
          }
        }
        for (const other of crowd) {
          if (other === node) continue;
          if (Math.hypot(nx - other.position.x, nz - other.position.z) < 0.72) {
            nx = node.position.x;
            nz = node.position.z;
            break;
          }
        }
        node.position.x = nx;
        node.position.z = nz;
        if (Math.hypot(nx - beforeX, nz - beforeZ) > 0.001) node.rotation.y = Math.atan2(nx - beforeX, nz - beforeZ);
      } else if (node.userData.busy && node.userData.face != null) {
        node.rotation.y = node.userData.face;
      }
      const moved = Math.hypot(node.position.x - beforeX, node.position.z - beforeZ);
      const far = Math.hypot(tx - node.position.x, tz - node.position.z) > 0.34;
      if (nav.hits(node.position.x, node.position.z, PERSON_RADIUS * 0.72) || (far && moving && moved < 0.012)) {
        node.userData.stuck = (node.userData.stuck || 0) + dt;
      } else node.userData.stuck = 0;
      if ((node.userData.stuck || 0) > 1.15) {
        const free = nav.nearestFree(far ? tx : node.position.x, far ? tz : node.position.z, PERSON_RADIUS);
        node.position.x = free.x;
        node.position.z = free.z;
        node.userData.path = null;
        node.userData.stuck = 0;
      }
      const pose = node.userData.pose || "hood";
      const arrived = Math.hypot(tx - node.position.x, tz - node.position.z) < 0.3;
      const atCar = arrived && !moving && node.userData.busy && node.userData.ready;
      const crouched = atCar && (pose === "tires" || pose === "under");
      const restY = node.userData.restY || 0.12;
      const wantY = crouched ? 0.02 : restY > 1 && arrived ? restY : 0.12;
      node.position.y += (wantY - node.position.y) * Math.min(1, dt * 4);
      const rig = node.userData.rig;
      animateRat(rig, moving ? "walk" : atCar ? "repair" : "idle", now, pose);

      const showLine = node.userData.line && (!node.userData.lineUntil || now < node.userData.lineUntil);
      const mood = node.userData.mood;
      if (node.userData.moodSeen !== mood) {
        node.userData.moodSeen = mood;
        node.userData.moodUntil = now + 2200;
      }
      const label = showLine ? node.userData.line : (now < (node.userData.moodUntil || 0) ? (MOOD[mood] || "") : "");
      if (label) {
        const p = project(node.position.clone().add(new THREE.Vector3(0, (node.userData.height || 1.6) + 0.2, 0)));
        if (p.y > 156 && p.x > 12 && p.x < root.clientWidth - 12) {
          let y = p.y;
          let x = p.x;
          for (const prev of placed) {
            if (Math.hypot(prev.x - x, prev.y - y) < 36) {
              y = prev.y - 34;
              x = prev.x + 22;
            }
          }
          placed.push({ x, y });
          bubbleHtml += `<div class="bubble3d ${showLine ? "talk" : ""}" style="left:${x}px;top:${y}px">${label}</div>`;
        }
      }
    }
    const repairTags = [];
    for (const car of cars.values()) {
      if (car.userData.role === "bay" && car.userData.jobName && carSettled(car)) {
        const pct = Math.max(0, Math.min(1, (car.userData.progress || 0) / (car.userData.need || 1)));
        const left = (car.userData.need || 0) - (car.userData.progress || 0);
        const p = project(car.position.clone().add(new THREE.Vector3(0, 2.15 + (car.position.y || 0), 0)));
        const bay = car.userData.bay || 0;
        const shiftX = bay === 0 ? -26 : bay === 2 ? 22 : 0;
        const shiftY = bay === 1 ? 42 : 0;
        const toolbar = document.querySelector(".toolbar");
        const rootBox = root.getBoundingClientRect();
        const floor = toolbar ? toolbar.getBoundingClientRect().bottom - rootBox.top + 8 : 156;
        const tagH = 64;
        let tagX = p.x + shiftX;
        let tagTop = p.y - shiftY;
        if (tagTop < floor + tagH) tagTop = floor + tagH;
        tagX = Math.max(62, Math.min(root.clientWidth - 62, tagX));
        repairTags.push({ x: tagX, top: tagTop, w: 128, h: tagH });
        bubbleHtml += `<div class="jobtag" style="left:${tagX}px;top:${tagTop}px"><b>${car.userData.jobName}</b><span>осталось ${leftText(left)}</span><i><em style="width:${Math.round(pct * 100)}%"></em></i></div>`;
      } else if (car.userData.role === "park" && car.userData.block) {
        const stall = STALL[car.userData.block] || STALL.hands;
        const p = project(car.position.clone().add(new THREE.Vector3(0, 1.85, 0)));
        bubbleHtml += `<div class="stalltag" style="left:${p.x}px;top:${p.y}px" title="${stall.text}"><b>${stall.icon}</b><span>${stall.text}</span></div>`;
      }
    }
    const shopNow = pending ? currentShop(pending) : null;
    const icons = [];
    for (const car of cars.values()) {
      if (car.userData.leaving || !car.userData.hit || !car.userData.workKind) continue;
      const need = partsNeed(car.userData.workKind, car.userData.tierId || "common");
      const lack = Object.entries(need).some(([partId, qty]) => freeStock(shopNow, partId) < qty && car.userData.role !== "bay");
      const p = project(car.position.clone().add(new THREE.Vector3(0, 2.35 + (car.position.y || 0), 0)));
      icons.push({ x: p.x, y: p.y - 28, hit: car.userData.hit, id: car.userData.id, kind: car.userData.workKind, lack });
    }
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < icons.length; i++) {
        for (let j = i + 1; j < icons.length; j++) {
          const dx = icons[j].x - icons[i].x;
          const dy = icons[j].y - icons[i].y;
          const dist = Math.hypot(dx, dy) || 0.01;
          if (dist >= 54) continue;
          const push = (54 - dist) / 2;
          icons[i].x -= (dx / dist) * push;
          icons[j].x += (dx / dist) * push;
          icons[i].y -= 10;
          icons[j].y -= 18;
        }
      }
    }
    const toolbarNow = document.querySelector(".toolbar");
    const rootBoxNow = root.getBoundingClientRect();
    const iconFloor = toolbarNow ? toolbarNow.getBoundingClientRect().bottom - rootBoxNow.top + 36 : 170;
    for (const icon of icons) {
      let x = Math.max(28, Math.min(root.clientWidth - 28, icon.x));
      let y = Math.max(iconFloor, icon.y);
      for (const tag of repairTags) {
        const tagLeft = tag.x - tag.w / 2;
        const tagRight = tag.x + tag.w / 2;
        const tagTop = tag.top - tag.h;
        const overlaps = x + 23 > tagLeft && x - 23 < tagRight && y > tagTop && y - 46 < tag.top;
        if (!overlaps) continue;
        const above = tagTop - 8;
        if (above >= iconFloor) y = above;
        else x = Math.max(28, Math.min(root.clientWidth - 28, tagRight + 30));
      }
      bubbleHtml += `<button type="button" class="jobico${icon.lack ? " lack" : ""}" data-hit="${icon.hit}" data-id="${icon.id}" style="left:${x}px;top:${y}px" aria-label="Карточка заказа">${jobIcon(icon.kind)}</button>`;
    }
    const tNow = performance.now() / 1000;
    const buildPad = building.getObjectByName("build-pad");
    if (buildPad) {
      const wave = 1 + Math.sin(tNow * 5) * 0.05;
      buildPad.scale.set(wave, 1, wave);
    }
    for (const node of works.children) {
      const hammer = node.getObjectByName("hammer");
      if (hammer) hammer.rotation.z = Math.sin(tNow * 8) * 0.7;
      const rise = node.getObjectByName("rise");
      if (rise && node.userData.finishing) rise.scale.y = 1.15;
    }
    buildFx = buildFx.filter((fx) => {
      fx.life -= dt;
      const p = project(new THREE.Vector3(fx.x, 1.6, fx.z));
      bubbleHtml += `<div class="donetag" style="left:${p.x}px;top:${p.y}px">Готово</div>`;
      return fx.life > 0;
    });
    for (const node of works.children) {
      if (node.userData.left == null) continue;
      const p = project(new THREE.Vector3(node.position.x, 2.1, node.position.z));
      const left = node.userData.finishing ? 0 : node.userData.left;
      bubbleHtml += `<div class="jobtag" style="left:${p.x}px;top:${p.y}px"><b>Стройка</b><span>осталось ${leftText(Math.ceil(left / 1000))}</span></div>`;
    }
    doneFx = doneFx.filter((fx) => {
      fx.life -= dt;
      const p = project(new THREE.Vector3(fx.x, 2.2, fx.z));
      bubbleHtml += `<div class="donetag" style="left:${p.x}px;top:${p.y}px">Готово</div>`;
      return fx.life > 0;
    });
    bubbles.innerHTML = bubbleHtml;
    root.dataset.cars = [...cars.values()].map((car) => `${car.userData.role}:${car.position.x.toFixed(2)},${car.position.z.toFixed(2)}`).join("|");
    root.dataset.people = [...people.values()].map((node) => `${node.position.x.toFixed(2)},${node.position.z.toFixed(2)}`).join("|");
    root.dataset.work = [...people.values()].map((node) => {
      const arrived = Math.hypot((node.userData.tx ?? node.position.x) - node.position.x, (node.userData.tz ?? node.position.z) - node.position.z) < 0.3;
      return `${node.userData.busy ? 1 : 0}:${arrived ? 1 : 0}:${node.userData.ready ? 1 : 0}`;
    }).join("|");
    root.dataset.cam = `${target.x.toFixed(2)},${target.z.toFixed(2)},${zoom.toFixed(2)}`;
    const offerCar = [...cars.values()].find((car) => car.userData.hit === "offer");
    if (offerCar) {
      const spot = project(offerCar.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
      root.dataset.offer = `${Math.round(spot.x)},${Math.round(spot.y)}`;
    } else root.dataset.offer = "";
    let spotPoint = "";
    building.traverse((node) => {
      if (!spotPoint && node.userData?.hit === "build-spot") {
        const worldPos = new THREE.Vector3();
        node.getWorldPosition(worldPos);
        const spot = project(worldPos.add(new THREE.Vector3(0, 0.4, 0)));
        spotPoint = `${Math.round(spot.x)},${Math.round(spot.y)}`;
      }
    });
    root.dataset.spot = spotPoint;
    const markPoint = (hit) => {
      let found = null;
      building.traverse((node) => {
        if (!found && node.userData?.hit === hit) found = node;
      });
      if (!found) return "";
      const worldPos = new THREE.Vector3();
      found.getWorldPosition(worldPos);
      const spot = project(worldPos.add(new THREE.Vector3(0, 1.1, 0)));
      return `${Math.round(spot.x)},${Math.round(spot.y)}`;
    };
    root.dataset.store = markPoint("shelves");
    root.dataset.counter = markPoint("counter");
    root.dataset.cash = markPoint("cash");

    if (truckRun && truck) {
      truckRun.t += dt;
      const path = truck.userData.path || [];
      if (path.length) {
        const next = path[0];
        const dx = next.x - truck.position.x;
        const dz = next.z - truck.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.1) path.shift();
        else {
          const step = Math.min(dist, 5 * dt);
          const nx = truck.position.x + (dx / dist) * step;
          const nz = truck.position.z + (dz / dist) * step;
          const yaw = Math.atan2(dx, dz);
          let blockedTruck = false;
          const truckExt = extents(truck, yaw);
          for (const car of cars.values()) {
            if (overlaps(nx, nz, truckExt, car.position.x, car.position.z, extents(car, car.rotation.y))) blockedTruck = true;
          }
          if (!blockedTruck) {
            truck.position.x = nx;
            truck.position.z = nz;
            truck.rotation.y = yaw;
          }
        }
      } else if (!truckRun.dropped) {
        truckRun.dropped = true;
        truckRun.wait = 1.4;
        for (let i = 0; i < 3; i++) {
          const crate = prop(i === 2 ? "crateBig" : "box", i === 2 ? 1.4 : FURN);
          crate.position.set(EXIT_X - 0.6 + i * 0.4, 1.2, 4.6);
          world.add(crate);
          moneyBits.push({ mesh: crate, life: 1.5, vy: -0.65, vx: -0.3, crate: true });
        }
      } else if (truckRun.wait > 0) {
        truckRun.wait -= dt;
        if (truckRun.wait <= 0) truck.userData.path = [{ x: EXIT_X, z: OUT_LANE_Z }, { x: 24, z: OUT_LANE_Z }];
      } else if (truck.position.x > 22) {
        truck.visible = false;
        truckRun = null;
      }
      (truck.userData.wheels || []).forEach((wheel) => { wheel.rotation.x += dt * 8; });
    }

    stepSnow(dt);
    moneyBits = moneyBits.filter((bit) => {
      bit.life -= dt;
      bit.mesh.position.y += bit.vy * dt;
      bit.mesh.position.x += (bit.vx || 0) * dt;
      if (bit.crate && bit.mesh.position.y < 0.2) bit.mesh.position.y = 0.2;
      if (bit.life <= 0) world.remove(bit.mesh);
      return bit.life > 0;
    });
    renderer.render(scene, camera);
  }

  loadModels((p) => {
    loadEl.textContent = `${t("Собираем сервис…")} ${Math.round(p * 100)}%`;
  }).then(() => {
    ready = true;
    loadEl.hidden = true;
    dressWorld();
    if (pending) sync(pending);
  }).catch((err) => {
    loadEl.textContent = t("Не удалось загрузить модели");
    loadEl.hidden = true;
    console.error(err);
  });

  function marker(kind) {
    const canvasBox = canvas.getBoundingClientRect();
    const host = root.getBoundingClientRect();
    let point = null;
    if (kind === "spot") {
      const raw = root.dataset.spot || "";
      const [x, y] = raw.split(",").map(Number);
      if (Number.isFinite(x) && Number.isFinite(y)) point = { x, y };
    } else if (kind === "offer" || kind === "bay") {
      const car = [...cars.values()].find((item) => kind === "offer" ? item.userData.hit === "offer" : item.userData.role === "bay");
      if (car) point = project(car.position.clone().add(new THREE.Vector3(0, 1.5, 0)));
    } else {
      const hit = kind === "counter" ? "counter" : kind === "rest" ? "rest" : kind === "store" ? "shelves" : kind === "cash" ? "cash" : "";
      if (hit) {
        let found = null;
        building.traverse((node) => {
          if (!found && node.userData?.hit === hit) found = node;
        });
        if (found) {
          const worldPos = new THREE.Vector3();
          found.getWorldPosition(worldPos);
          point = project(worldPos.add(new THREE.Vector3(0, 1.2, 0)));
        }
      }
    }
    if (!point) return null;
    return { left: canvasBox.left + point.x, top: canvasBox.top + point.y, hostTop: host.top };
  }

  return { sync, frame, say, playTruck, setBuild, resize, modelsReady, marker };
}
