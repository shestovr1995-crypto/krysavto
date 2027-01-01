/** Загрузка локальных CC0-моделей Kenney и сборка копий для сцены. */

import * as THREE from "three";
import { GLTFLoader } from "../vendor/addons/loaders/GLTFLoader.js?v=20270101h";
import { clone as cloneSkinned } from "../vendor/addons/utils/SkeletonUtils.js?v=20270101h";

const BASE = new URL("../assets/models/", import.meta.url);

const FILES = {
  hatch: "cars/hatchback-sports.glb",
  sedan: "cars/sedan.glb",
  suv: "cars/suv.glb",
  van: "cars/van.glb",
  truck: "cars/truck.glb",
  sport: "cars/sedan-sports.glb",
  luxury: "cars/suv-luxury.glb",
  taxi: "cars/taxi.glb",
  delivery: "cars/delivery.glb",
  tire: "cars/debris-tire.glb",
  cone: "cars/cone.glb",
  desk: "furn/desk.glb",
  chair: "furn/chairdesk.glb",
  shelf: "furn/bookcaseopen.glb",
  shelfWide: "furn/bookcaseclosedwide.glb",
  box: "furn/cardboardboxclosed.glb",
  boxOpen: "furn/cardboardboxopen.glb",
  plant: "furn/pottedplant.glb",
  laptop: "furn/laptop.glb",
  screen: "furn/computerscreen.glb",
  sofa: "furn/loungechair.glb",
  bin: "furn/trashcan.glb",
  wall: "furn/wall.glb",
  wallWindow: "furn/wallwindow.glb",
  wallDoor: "furn/walldoorway.glb",
  floor: "furn/floorfull.glb",
  counter: "furn/kitchenbar.glb",
  stool: "furn/stoolbar.glb",
  bench: "furn/bench.glb",
  lamp: "furn/lamproundfloor.glb",
  doorway: "furn/doorwayopen.glb",
  scanner: "factory/scanner-low.glb",
  machine: "factory/machine.glb",
  crate: "factory/box-small.glb",
  crateBig: "factory/box-large.glb",
  cash: "shop/cash-register.glb",
  shelfBoxes: "shop/shelf-boxes.glb",
  handTruck: "shop/hand-truck.glb",
  tree: "nature/tree-default.glb",
  oak: "nature/tree-oak.glb",
  pine: "nature/tree-pinedefaulta.glb",
  bush: "nature/plant-bush.glb",
  bushBig: "nature/plant-bushlarge.glb",
  streetLamp: "road/light-square.glb",
  roadCone: "road/construction-cone.glb",
  dumpster: "road/dumpster.glb",
  houseA: "town/building-type-a.glb",
  houseB: "town/building-type-e.glb",
  houseC: "town/building-type-k.glb",
  houseD: "town/building-type-m.glb",
  fence: "town/fence-low.glb",
  planter: "town/planter.glb",
};

const cache = new Map();
let loading = null;

function prep(root) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of mats) {
      if (!material) continue;
      if (material.map) material.map.colorSpace = THREE.SRGBColorSpace;
      if ("roughness" in material) material.roughness = Math.min(material.roughness ?? 0.7, 0.82);
      if ("metalness" in material) material.metalness = Math.min(material.metalness ?? 0.05, 0.18);
    }
  });
}

export function loadModels(onProgress) {
  if (loading) return loading;
  const loader = new GLTFLoader();
  const entries = Object.entries(FILES);
  let done = 0;
  loading = Promise.all(entries.map(([key, file]) => new Promise((resolve, reject) => {
    loader.load(new URL(file, BASE).href, (gltf) => {
      prep(gltf.scene);
      cache.set(key, gltf);
      done += 1;
      onProgress?.(done / entries.length);
      resolve();
    }, undefined, reject);
  }))).then(() => true);
  return loading;
}

export function modelsReady() {
  return cache.size === Object.keys(FILES).length;
}

function wrapFitted(inner, scale, center) {
  const wrap = new THREE.Group();
  wrap.add(inner);
  wrap.scale.setScalar(scale);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap);
  const middle = box.getCenter(new THREE.Vector3());
  if (center) {
    inner.position.x -= middle.x / scale;
    inner.position.z -= middle.z / scale;
  }
  inner.position.y -= box.min.y / scale;
  return wrap;
}

export function prop(key, scale = 1, center = true) {
  const src = cache.get(key);
  if (!src) return new THREE.Group();
  const inner = src.scene.clone(true);
  prep(inner);
  return wrapFitted(inner, scale, center);
}

const RETRO_PAINT = [0x2ec4b6, 0xff6b5a, 0xf0b429, 0xfff1d6, 0xff4fd8, 0x4db7ff, 0xff8a4a, 0x1f8f86];

export function tintCar(root, seed = 0) {
  const paint = RETRO_PAINT[Math.abs(seed) % RETRO_PAINT.length];
  root.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    const next = mats.map((material) => {
      const copy = material.clone();
      if (!copy.color) return copy;
      const lum = copy.color.r * 0.3 + copy.color.g * 0.59 + copy.color.b * 0.11;
      if (lum < 0.28) return copy;
      copy.color.setHex(paint);
      return copy;
    });
    node.material = Array.isArray(node.material) ? next : next[0];
  });
}

export function carModel(key) {
  const src = cache.get(key);
  const wrap = new THREE.Group();
  if (!src) return wrap;
  const inner = src.scene.clone(true);
  prep(inner);
  wrap.add(inner);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap);
  const middle = box.getCenter(new THREE.Vector3());
  inner.position.x -= middle.x;
  inner.position.z -= middle.z;
  inner.position.y -= box.min.y;
  const wheels = [];
  inner.traverse((node) => {
    if (node.name && node.name.startsWith("wheel")) wheels.push(node);
  });
  wrap.userData.wheels = wheels;
  wrap.userData.length = box.max.z - box.min.z;
  wrap.userData.width = box.max.x - box.min.x;
  return wrap;
}

const CHAR_KEYS = ["maleA", "maleB", "maleC", "maleD", "femaleA", "femaleB", "femaleC"];

export function characterModel(seed, scale = 2.35) {
  const key = CHAR_KEYS[Math.abs(seed) % CHAR_KEYS.length];
  const src = cache.get(key);
  const wrap = new THREE.Group();
  if (!src) return { wrap, mixer: null, actions: {} };
  const inner = cloneSkinned(src.scene);
  prep(inner);
  wrap.add(inner);
  wrap.scale.setScalar(scale);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap);
  inner.position.y -= box.min.y / scale;
  const mixer = new THREE.AnimationMixer(inner);
  const actions = {};
  for (const clip of src.animations) actions[clip.name] = mixer.clipAction(clip);
  wrap.userData.height = (box.max.y - box.min.y);
  return { wrap, mixer, actions, key };
}

export function hashSeed(text) {
  let n = 0;
  for (const ch of String(text)) n = (n * 33 + ch.charCodeAt(0)) | 0;
  return n;
}

export function carKeyFor(offer) {
  const kind = offer.kind || "";
  const tier = offer.tierId || "common";
  const name = offer.car || "";
  if (kind === "грузовик" || tier === "epic") {
    if (name.includes("Фургон")) return "van";
    if (name.includes("Тягач")) return "truck";
    return "suv";
  }
  if (tier === "legendary" || kind === "эксклюзив") return name.includes("Гран") ? "luxury" : "sport";
  if (tier === "experienced") return name.includes("Минивэн") ? "van" : name.includes("Универсал") ? "suv" : "sedan";
  if (name.includes("Хэтч") || name.includes("Компакт")) return "hatch";
  return "taxi";
}
