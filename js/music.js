/** Своя фоновая петля: лёгкий синтвейв и фанк. Без чужих записей. */

const KEY = "rat-garage-music";
const BPM = 96;
const STEP = 60 / BPM / 2;
const BARS = 8;
const STEPS = BARS * 8;

const BASS = [45, 45, 52, 45, 41, 41, 48, 41, 43, 43, 50, 43, 40, 40, 47, 43];
const LEAD = [69, 0, 72, 76, 0, 74, 72, 0, 67, 0, 71, 74, 0, 72, 71, 69];

let ctx = null;
let master = null;
let timer = 0;
let nextTime = 0;
let step = 0;
let wanted = readWanted();
let started = false;
let held = false;

function readWanted() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "0") return false;
    if (saved === "1") return true;
  } catch {
    /* private mode */
  }
  return true;
}

function storeWanted() {
  try { localStorage.setItem(KEY, wanted ? "1" : "0"); } catch { /* private mode */ }
}

function midi(note) {
  return 440 * 2 ** ((note - 69) / 12);
}

function envGain(time, peak, attack, release) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + release);
  gain.connect(master);
  return gain;
}

function tone(time, note, dur, type, peak) {
  if (!note) return;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(midi(note), time);
  osc.connect(envGain(time, peak, 0.02, dur));
  osc.start(time);
  osc.stop(time + dur + 0.05);
}

function hat(time) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 6000;
  src.connect(filter);
  filter.connect(envGain(time, 0.035, 0.001, 0.035));
  src.start(time);
  src.stop(time + 0.05);
}

function kick(time) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(140, time);
  osc.frequency.exponentialRampToValueAtTime(48, time + 0.12);
  osc.connect(envGain(time, 0.16, 0.005, 0.14));
  osc.start(time);
  osc.stop(time + 0.18);
}

function schedule() {
  if (!ctx || !wanted || held) return;
  while (nextTime < ctx.currentTime + 0.18) {
    const i = step % STEPS;
    const beat = i % 8;
    if (beat === 0 || beat === 4) kick(nextTime);
    if (beat % 2 === 1) hat(nextTime);
    if (beat % 2 === 0) tone(nextTime, BASS[i % BASS.length], 0.22, "sawtooth", 0.045);
    if (i % 2 === 0) tone(nextTime, LEAD[(i / 2) % LEAD.length], 0.28, "triangle", 0.03);
    if (beat === 0) {
      tone(nextTime, BASS[i % BASS.length] + 12, 0.7, "sine", 0.025);
      tone(nextTime, BASS[i % BASS.length] + 16, 0.7, "sine", 0.018);
    }
    nextTime += STEP;
    step += 1;
  }
}

function ensure() {
  if (ctx) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  ctx = new Audio();
  master = ctx.createGain();
  master.gain.value = 0.0001;
  master.connect(ctx.destination);
}

export function musicEnabled() {
  return wanted;
}

export function setMusicEnabled(on) {
  wanted = Boolean(on);
  storeWanted();
  if (!wanted) stopMusic();
  else if (started && !held) startMusic();
  return wanted;
}

export function startMusic() {
  started = true;
  if (!wanted || held || document.hidden) return;
  ensure();
  if (!ctx) return;
  ctx.resume?.();
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0.7, ctx.currentTime, 0.08);
  if (!timer) {
    nextTime = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 40);
    schedule();
  }
}

export function stopMusic() {
  if (timer) {
    clearInterval(timer);
    timer = 0;
  }
  if (ctx && master) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
  }
}

export function holdMusic(pause) {
  held = Boolean(pause);
  if (held) stopMusic();
  else if (started && wanted) startMusic();
}

export function armMusic() {
  const unlock = () => {
    startMusic();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  document.addEventListener("visibilitychange", () => {
    holdMusic(document.hidden);
  });
}
