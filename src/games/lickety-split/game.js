/* ------------------------------------------------------------------ *
 * Lickety Split
 * A tiny chameleon swings through the jungle on its own tongue.
 * Plain canvas 2D + WebAudio, no dependencies and no build step.
 * ------------------------------------------------------------------ */

import { getBest, submitScore } from '../../utils/scores.js';
import { readMuted, writeMuted } from '../../utils/audio-prefs.js';
import { createAutoPause } from '../../utils/auto-pause.js';
import { prefersReducedMotion } from '../../utils/motion.js';

const GAME_ID = 'lickety-split';
const TAU = Math.PI * 2;
const GRAVITY = 1900;
const MAX_SPEED = 1650;
const METRE_PIXELS = 45;

/* Single source of truth for every distance event. The banner label is built
 * from the same value that triggers the event, so the two cannot drift apart. */
const distanceMark = (at, fade, text) =>
  Object.freeze({ at, fade, text, label: `${at} m — ${text}` });
const DISTANCE_MARKS = Object.freeze({
  wind: distanceMark(250, 0, 'a warm wind picks up'),
  dusk: distanceMark(260, 520, 'the jungle turns to dusk'),
  night: distanceMark(780, 600, 'moonrise over the canopy'),
});
const MILESTONE_STEP = 100;
const milestoneLabel = (at) => `${at} m!`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (min, max) => min + Math.random() * (max - min);
const mod = (value, size) => ((value % size) + size) % size;

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = (value) => {
  const clean = value.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((char) => char + char)
          .join('')
      : clean;
  const number = Number.parseInt(full, 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
};

const rgba = (color, alpha) => {
  const [r, g, b] = hex(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const mixHex = (from, to, t) => {
  const a = hex(from);
  const b = hex(to);
  const channel = (index) => Math.round(lerp(a[index], b[index], t));
  return `#${[channel(0), channel(1), channel(2)]
    .map((part) => part.toString(16).padStart(2, '0'))
    .join('')}`;
};

/* ------------------------------------------------------------------ *
 * Palettes: golden afternoon -> dusk -> moonlit canopy
 * ------------------------------------------------------------------ */

const PALETTES = [
  {
    skyTop: '#0c3a50',
    skyMid: '#3c7c72',
    skyLow: '#ffc37c',
    sun: '#ffebac',
    far: '#2f6c5b',
    mid: '#1c5144',
    near: '#0d3a2f',
    dark: '#06251e',
    leaf: '#80bf68',
    leafLight: '#c6ea8d',
    bloom: '#ff9db4',
    ink: '#041e17',
    mist: '#dcebc5',
    gold: '#ffd166',
  },
  {
    skyTop: '#191a43',
    skyMid: '#60406f',
    skyLow: '#f79a76',
    sun: '#ffd6a2',
    far: '#2c4d5f',
    mid: '#183b4a',
    near: '#0a2b33',
    dark: '#041b22',
    leaf: '#5b8d6d',
    leafLight: '#a1cf87',
    bloom: '#ff91b2',
    ink: '#03151a',
    mist: '#c3d6dd',
    gold: '#ffcf6e',
  },
  {
    skyTop: '#040e21',
    skyMid: '#0a2336',
    skyLow: '#295865',
    sun: '#eafbf3',
    far: '#173747',
    mid: '#0d2a35',
    near: '#061d25',
    dark: '#031116',
    leaf: '#457a6d',
    leafLight: '#8bc3a1',
    bloom: '#ff92b5',
    ink: '#020d12',
    mist: '#aac9d1',
    gold: '#ffd97f',
  },
];

function mixPalette(a, b, t) {
  const out = {};
  for (const key of Object.keys(a)) out[key] = mixHex(a[key], b[key], t);
  return out;
}

/* ------------------------------------------------------------------ *
 * DOM
 * ------------------------------------------------------------------ */

const container = document.querySelector('#game-container');
const canvas = document.querySelector('#game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });

const ui = {
  distance: document.querySelector('#distance-value'),
  flies: document.querySelector('#flies-value'),
  combo: document.querySelector('#combo-badge'),
  comboValue: document.querySelector('#combo-value'),
  comboFill: document.querySelector('#combo-fill'),
  hint: document.querySelector('#hint'),
  banner: document.querySelector('#banner'),
  status: document.querySelector('#status'),
  startOverlay: document.querySelector('#start-overlay'),
  endOverlay: document.querySelector('#end-overlay'),
  startButton: document.querySelector('#start-button'),
  againButton: document.querySelector('#again-button'),
  startBest: document.querySelector('#start-best'),
  endDistance: document.querySelector('#end-distance'),
  endFlies: document.querySelector('#end-flies'),
  endScore: document.querySelector('#end-score'),
  endBest: document.querySelector('#end-best'),
  endRank: document.querySelector('#end-rank'),
  endNote: document.querySelector('#end-note'),
  pauseButton: document.querySelector('#pause-button'),
  muteButton: document.querySelector('#mute-button'),
  fullscreenButton: document.querySelector('#fullscreen-button'),
};

const fallback = document.querySelector('#fallback');
if (!ctx) {
  fallback?.removeAttribute('hidden');
  throw new Error('Lickety Split needs a 2D canvas.');
}

/* ------------------------------------------------------------------ *
 * Sound: small procedural kit, no audio files
 * ------------------------------------------------------------------ */

function makeGlow(stops) {
  const sprite = document.createElement('canvas');
  sprite.width = 128;
  sprite.height = 128;
  const paint = sprite.getContext('2d');
  const gradient = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, 128, 128);
  return sprite;
}

const GLOW_WARM = makeGlow([
  [0, 'rgba(255, 244, 198, 0.95)'],
  [0.32, 'rgba(255, 205, 96, 0.42)'],
  [1, 'rgba(255, 190, 70, 0)'],
]);
const GLOW_PINK = makeGlow([
  [0, 'rgba(255, 238, 245, 0.95)'],
  [0.34, 'rgba(255, 146, 181, 0.4)'],
  [1, 'rgba(255, 120, 160, 0)'],
]);
const GLOW_MINT = makeGlow([
  [0, 'rgba(236, 255, 233, 0.9)'],
  [0.35, 'rgba(160, 240, 190, 0.35)'],
  [1, 'rgba(120, 220, 170, 0)'],
]);

function createSound() {
  let audio = null;
  let master = null;
  let ambient = null;
  let noiseBuffer = null;
  let muted = readMuted('licketySplitMuted');
  let chirpIn = 2.5;

  const ensure = () => {
    if (!audio) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        audio = new AudioCtor();
        master = audio.createGain();
        master.gain.value = muted ? 0 : 0.6;
        master.connect(audio.destination);
      } catch (error) {
        return null;
      }
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
  };

  const getNoise = () => {
    if (noiseBuffer || !audio) return noiseBuffer;
    const length = Math.floor(audio.sampleRate * 1.2);
    noiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return noiseBuffer;
  };

  const tone = ({
    from,
    to = from,
    duration = 0.16,
    type = 'sine',
    volume = 0.1,
    delay = 0,
    attack = 0.008,
  }) => {
    if (!ensure() || muted) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, from), start);
    if (to !== from) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  };

  const noise = ({
    duration = 0.24,
    volume = 0.08,
    from = 900,
    to = 260,
    q = 1.1,
    delay = 0,
  }) => {
    if (!ensure() || muted) return;
    const start = audio.currentTime + delay;
    const source = audio.createBufferSource();
    source.buffer = getNoise();
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, to), start + duration);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
    source.stop(start + duration + 0.05);
  };

  const startAmbient = () => {
    if (!ensure() || ambient) return;
    ambient = audio.createGain();
    ambient.gain.value = 0;
    ambient.connect(master);

    const wind = audio.createBufferSource();
    wind.buffer = getNoise();
    wind.loop = true;
    const windFilter = audio.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 440;
    windFilter.Q.value = 0.4;
    const windGain = audio.createGain();
    windGain.gain.value = 0.05;
    wind.connect(windFilter).connect(windGain).connect(ambient);
    wind.start();

    [110, 164.81, 220, 329.63].forEach((frequency, index) => {
      const osc = audio.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const gain = audio.createGain();
      gain.gain.value = 0.018 / (index * 0.6 + 1);
      osc.connect(gain).connect(ambient);
      osc.start();
    });

    const lfo = audio.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoDepth = audio.createGain();
    lfoDepth.gain.value = 120;
    lfo.connect(lfoDepth).connect(windFilter.frequency);
    lfo.start();

    ambient.gain.setTargetAtTime(0.9, audio.currentTime, 2.2);
  };

  return {
    ensure,
    isMuted: () => muted,
    setMuted(next) {
      muted = Boolean(next);
      if (audio && master) {
        master.gain.setTargetAtTime(muted ? 0 : 0.6, audio.currentTime, 0.03);
      }
    },
    startAmbient,
    latch() {
      tone({ from: 820, to: 240, duration: 0.14, type: 'triangle', volume: 0.13 });
      noise({ duration: 0.09, volume: 0.05, from: 1900, to: 700, q: 1.4 });
    },
    fumble() {
      tone({ from: 460, to: 280, duration: 0.12, type: 'sine', volume: 0.05 });
    },
    release(bloom) {
      noise({
        duration: bloom ? 0.46 : 0.3,
        volume: bloom ? 0.12 : 0.07,
        from: bloom ? 1300 : 850,
        to: 220,
        q: 0.8,
      });
      if (bloom) {
        tone({ from: 330, to: 990, duration: 0.34, type: 'triangle', volume: 0.09 });
        tone({ from: 660, to: 1320, duration: 0.3, type: 'sine', volume: 0.05, delay: 0.04 });
      }
    },
    fly(combo) {
      const ladder = [0, 2, 4, 7, 9, 12];
      const base = 640 * 2 ** (ladder[clamp(combo - 1, 0, 5)] / 12);
      tone({ from: base, to: base * 1.5, duration: 0.15, type: 'sine', volume: 0.11 });
      tone({ from: base * 2, to: base * 2, duration: 0.1, type: 'triangle', volume: 0.035, delay: 0.03 });
    },
    gold() {
      [880, 1174.66, 1567.98].forEach((frequency, index) => {
        tone({
          from: frequency,
          to: frequency * 1.01,
          duration: 0.24,
          type: 'triangle',
          volume: 0.085,
          delay: index * 0.075,
        });
      });
    },
    milestone() {
      tone({ from: 523.25, to: 523.25, duration: 0.18, type: 'triangle', volume: 0.08 });
      tone({ from: 783.99, to: 783.99, duration: 0.28, type: 'triangle', volume: 0.075, delay: 0.11 });
    },
    fall() {
      tone({ from: 520, to: 70, duration: 0.95, type: 'sawtooth', volume: 0.09 });
      noise({ duration: 0.7, volume: 0.045, from: 500, to: 120, q: 0.6 });
    },
    sting() {
      tone({ from: 190, to: 90, duration: 0.2, type: 'sawtooth', volume: 0.08 });
      noise({ duration: 0.18, volume: 0.06, from: 620, to: 180, q: 1.5 });
    },
    click() {
      tone({ from: 430, to: 500, duration: 0.06, type: 'square', volume: 0.035 });
    },
    chirp(dt) {
      chirpIn -= dt;
      if (chirpIn > 0) return;
      chirpIn = rand(3.4, 8.5);
      if (!audio || muted) return;
      const high = rand(1900, 2700);
      tone({ from: high, to: high * 1.18, duration: 0.07, type: 'sine', volume: 0.022 });
      tone({
        from: high * 1.06,
        to: high * 0.9,
        duration: 0.09,
        type: 'sine',
        volume: 0.016,
        delay: 0.09,
      });
    },
  };
}

const sound = createSound();

/* ------------------------------------------------------------------ *
 * Background scenery (deterministic, tiled)
 * ------------------------------------------------------------------ */

const TILE = 2400;
const sceneRandom = mulberry32(0x51c7e);
const FAR_HILLS = Array.from({ length: 18 }, () => ({
  x: sceneRandom() * TILE,
  w: 220 + sceneRandom() * 320,
  h: 90 + sceneRandom() * 150,
}));
const MID_TREES = Array.from({ length: 24 }, () => ({
  x: sceneRandom() * TILE,
  w: 140 + sceneRandom() * 190,
  h: 130 + sceneRandom() * 190,
  trunk: 26 + sceneRandom() * 30,
}));
const NEAR_TREES = Array.from({ length: 18 }, () => ({
  x: sceneRandom() * TILE,
  w: 200 + sceneRandom() * 260,
  h: 190 + sceneRandom() * 220,
  trunk: 36 + sceneRandom() * 44,
}));
const VINES = Array.from({ length: 13 }, () => ({
  x: sceneRandom() * TILE,
  length: 120 + sceneRandom() * 240,
  bend: -50 + sceneRandom() * 100,
  leaves: 2 + Math.floor(sceneRandom() * 3),
  seed: sceneRandom() * TAU,
}));
const STARS = Array.from({ length: 54 }, () => ({
  x: sceneRandom(),
  y: 0.04 + sceneRandom() * 0.5,
  r: 0.5 + sceneRandom() * 1.5,
  phase: sceneRandom() * TAU,
  speed: 0.4 + sceneRandom() * 1.2,
}));
const AMBIENT_MOTES = Array.from({ length: 26 }, () => ({
  x: sceneRandom(),
  y: 0.25 + sceneRandom() * 0.55,
  size: 0.5 + sceneRandom() * 1.1,
  phase: sceneRandom() * TAU,
  speed: 0.1 + sceneRandom() * 0.2,
}));
const PETALS = Array.from({ length: 12 }, () => ({
  x: sceneRandom(),
  y: 0.12 + sceneRandom() * 0.62,
  size: 3 + sceneRandom() * 3.6,
  phase: sceneRandom() * TAU,
  speed: 0.3 + sceneRandom() * 0.5,
  swaySpeed: 0.4 + sceneRandom() * 0.5,
  alpha: sceneRandom(),
  warm: sceneRandom() > 0.45,
}));

/* ------------------------------------------------------------------ *
 * Game state
 * ------------------------------------------------------------------ */

let state = 'ready';
let viewW = 1000;
let viewH = 720;
let cssW = 1000;
let cssH = 720;
let dpr = 1;
let scale = 1;
let cameraX = 0;
let lastFrame = 0;
let raf = 0;
let best = getBest(GAME_ID);
let run = null;
let player = null;
let pause = null;
let bannerTimer = 0;

const input = { hold: false, left: false, right: false };

const reducedMotion = () => prefersReducedMotion();

function tongueReach() {
  return clamp(viewW * 0.62, 285, 620);
}

function totalScore() {
  if (!run) return 0;
  return Math.max(0, run.metres + run.flyPoints);
}

function rankFor(score) {
  if (score < 150) return 'Puddle peeper';
  if (score < 350) return 'Vine tourist';
  if (score < 700) return 'Branch hopper';
  if (score < 1200) return 'Canopy courier';
  if (score < 2000) return 'Sky sipper';
  return 'Legend of the canopy';
}

function announce(text) {
  if (ui.status) ui.status.textContent = text;
}

function showBanner(text, tone = 'good') {
  if (!ui.banner) return;
  ui.banner.textContent = text;
  ui.banner.classList.toggle('is-soft', tone === 'soft');
  ui.banner.classList.add('is-visible');
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    ui.banner.classList.remove('is-visible');
  }, 1500);
}

function setHint(text, holdFor = 0) {
  if (!ui.hint) return;
  ui.hint.textContent = text;
  ui.hint.classList.toggle('is-visible', Boolean(text));
  if (holdFor > 0) {
    if (run) run.hintTimer = holdFor;
  }
}

function updateComboBadge() {
  if (!ui.combo) return;
  const active = run && run.combo > 1;
  ui.combo.hidden = !active;
  if (!active) {
    ui.combo.classList.remove('is-expiring');
    return;
  }
  if (ui.comboValue) ui.comboValue.textContent = `×${run.combo}`;
  ui.combo.classList.remove('is-pop');
  void ui.combo.offsetWidth;
  ui.combo.classList.add('is-pop');
  if (ui.comboFill) {
    ui.comboFill.style.width = `${clamp(run.comboTimer / run.comboWindow, 0, 1) * 100}%`;
  }
}

/* ------------------------------------------------------------------ *
 * Level model
 * ------------------------------------------------------------------ */

function makeRun() {
  return {
    anchors: [],
    bugs: [],
    particles: [],
    trail: [],
    clock: 0,
    maxX: 0,
    startX: 0,
    metres: 0,
    flies: 0,
    gold: 0,
    flyPoints: 0,
    combo: 1,
    comboWindow: 2.8,
    comboTimer: 0,
    latches: 0,
    nextMilestone: MILESTONE_STEP,
    wind: 0,
    windShown: false,
    duskShown: false,
    nightShown: false,
    thornHintShown: false,
    stingCooldown: 0,
    stingFlash: 0,
    hintTimer: 0,
    shake: 0,
    lastAnchorX: 0,
    lastAnchorY: 0,
    lastKind: 'vine',
    fallTimer: 0,
    final: null,
    tongue: null,
    tongueLife: 0,
    tonguePoint: null,
    missCooldown: 0,
    perch: null,
  };
}

function makeBug(x, y, kind = 'fly') {
  return {
    x,
    y,
    baseY: y,
    kind,
    phase: rand(0, TAU),
    taken: false,
    spin: rand(0, TAU),
  };
}

function pushAnchor({ x, y, kind = 'vine', chain = true }) {
  const anchor = {
    x,
    y,
    kind,
    sway: rand(0, TAU),
    seed: rand(0, 10),
    used: false,
    stung: false,
  };
  const previous = run.anchors[run.anchors.length - 1];
  run.anchors.push(anchor);

  const previousX = previous ? previous.x : x - clamp(viewW * 0.3, 220, 380);
  const previousY = previous ? previous.y : y + 60;
  const midX = (previousX + x) / 2 + rand(-35, 35);
  const midY = clamp(Math.max(previousY, y) + rand(70, 135), viewH * 0.32, viewH * 0.66);

  run.bugs.push(makeBug(midX, midY));
  if (Math.random() < 0.62) {
    run.bugs.push(makeBug(midX + rand(45, 105), midY - rand(0, 55)));
  }
  if (Math.random() < 0.07) {
    run.bugs.push(makeBug(midX + rand(-35, 35), clamp(midY + rand(70, 115), viewH * 0.4, viewH * 0.72), 'gold'));
  }

  if (chain) {
    run.lastAnchorX = x;
    run.lastAnchorY = y;
    run.lastKind = kind;
  }
  return anchor;
}

function generateAhead() {
  if (!run) return;
  const goal = cameraX + viewW + 760;
  const reach = tongueReach();
  let guard = 0;

  while (run.lastAnchorX < goal && guard < 40) {
    guard += 1;
    const growth = 1 + Math.min(0.24, run.metres / 3600);
    const base = clamp(viewW * 0.3, 230, 380) * growth;
    const spacing = Math.min(reach * 0.78, base * rand(0.9, 1.12));

    let y = rand(viewH * 0.18, viewH * 0.42);
    if (run.lastAnchorY) y = clamp(y, run.lastAnchorY - 125, run.lastAnchorY + 125);
    y = clamp(y, viewH * 0.16, viewH * 0.45);

    let kind = 'vine';
    if (run.anchors.length > 0 && run.anchors.length % 7 === 3) kind = 'bloom';

    /* Thorns are extra hazards between two safe vines. They never replace a
     * link in the reachable chain, so a thorn can never strand the run. */
    if (run.anchors.length > 5 && run.metres > 90 && Math.random() < 0.14) {
      const thornX = run.lastAnchorX + spacing * rand(0.34, 0.58);
      const thornY = clamp(y + rand(25, 95), viewH * 0.22, viewH * 0.58);
      pushAnchor({ x: thornX, y: thornY, kind: 'thorn', chain: false });
    }

    pushAnchor({ x: run.lastAnchorX + spacing, y, kind });
  }
}

function seedRun() {
  player = {
    x: clamp(viewW * 0.16, 90, 220),
    y: viewH * 0.55,
    vx: 380,
    vy: -230,
    facing: 1,
    anchor: null,
    ropeLen: 0,
    cooldown: 0,
    blink: 0,
    blinkIn: rand(2, 5),
    attachedAt: 0,
    dead: false,
  };
  run = makeRun();
  run.startX = player.x;
  run.maxX = player.x;
  run.hintTimer = 0;
  run.waitingForLick = true;
  run.lastAnchorX = player.x;
  run.lastAnchorY = player.y;
  run.perch = { x: player.x + 8, y: player.y + 42 };
  cameraX = player.x - viewW * 0.36;

  const firstX = player.x + clamp(viewW * 0.2, 150, 260);
  const firstY = viewH * 0.3;
  pushAnchor({ x: firstX, y: firstY, kind: 'vine' });
  generateAhead();

  if (ui.distance) ui.distance.textContent = '0';
  if (ui.flies) ui.flies.textContent = '0';
  if (ui.combo) ui.combo.hidden = true;
  setHint('Hold to lick the vine', 0);
}

function buildReadyScene() {
  player = {
    x: clamp(viewW * 0.42, 180, 460),
    y: viewH * 0.57,
    vx: 0,
    vy: 0,
    facing: 1,
    anchor: null,
    ropeLen: 0,
    cooldown: 0,
    blink: 0,
    blinkIn: 3,
    attachedAt: 0,
    dead: false,
  };
  run = makeRun();
  run.startX = player.x;
  run.maxX = player.x;
  cameraX = clamp(player.x - viewW * 0.36, 0, 120);
  run.lastAnchorX = player.x - 200;
  run.lastAnchorY = viewH * 0.3;
  generateAhead();
  run.perch = { x: player.x + 8, y: player.y + 42 };
  state = 'ready';
}

/* ------------------------------------------------------------------ *
 * Input & swing physics
 * ------------------------------------------------------------------ */

function findTarget() {
  if (!player) return null;
  const reach = tongueReach();
  const idealX = player.x + reach * 0.44;
  const idealY = player.y - reach * 0.34;
  let forwardBest = null;
  let forwardScore = Infinity;

  for (const anchor of run.anchors) {
    if (anchor.kind === 'thorn') continue;
    const dx = anchor.x - player.x;
    const dy = anchor.y - player.y;
    if (dx < 15 || dy > 110) continue;
    const distance = Math.hypot(dx, dy);
    if (distance > reach) continue;

    let score = distance + Math.abs(anchor.x - idealX) * 0.45 + Math.abs(anchor.y - idealY) * 0.3;
    if (anchor.kind === 'bloom') score -= reach * 0.22;
    if (dx < 70) score += 260;
    if (score < forwardScore) {
      forwardScore = score;
      forwardBest = anchor;
    }
  }

  if (forwardBest) return forwardBest;

  /* Recovery: if a swing overshoots, allow a vine above and slightly behind. */
  let rescue = null;
  let rescueDistance = Infinity;
  for (const anchor of run.anchors) {
    if (anchor.kind === 'thorn') continue;
    const dx = anchor.x - player.x;
    const dy = anchor.y - player.y;
    if (dy > -30) continue;
    const distance = Math.hypot(dx, dy);
    if (distance > reach * 0.9 || distance >= rescueDistance) continue;
    rescue = anchor;
    rescueDistance = distance;
  }
  return rescue;
}

function attach(anchor) {
  player.anchor = anchor;
  /* The tongue never pays out farther than the room above the mist. A late
   * rescue on a high vine pulls Pip up instead of dropping him out of frame. */
  const distance = Math.hypot(anchor.x - player.x, anchor.y - player.y);
  const maxSafeRope = Math.max(120, viewH - anchor.y - 36);
  player.ropeLen = Math.max(80, Math.min(distance, maxSafeRope));
  if (distance > player.ropeLen) {
    const nx = (player.x - anchor.x) / distance;
    const ny = (player.y - anchor.y) / distance;
    player.x = anchor.x + nx * player.ropeLen;
    player.y = anchor.y + ny * player.ropeLen;
  }
  player.attachedAt = run.clock;
  player.cooldown = 0;
  anchor.used = true;
  run.latches += 1;
  run.waitingForLick = false;
  run.tongue = { x: anchor.x, y: anchor.y };
  run.tongueLife = 1;
  run.tonguePoint = { x: anchor.x, y: anchor.y };
  run.shake = Math.max(run.shake, reducedMotion() ? 0 : 3.2);
  burst(player.x + player.facing * 26, player.y, '#ffb3c6', 8, 170, 0.5);
  sound.latch();

  if (run.latches === 1) setHint('Release to fly!', 2.4);
  else if (run.latches === 3) setHint('', 0);
}

function tryLatch(automatic = false) {
  if (state !== 'playing' || !player || player.anchor || player.cooldown > 0) return false;
  const anchor = findTarget();
  if (!anchor) {
    if (!automatic && run.missCooldown <= 0) {
      run.missCooldown = 0.5;
      const reach = tongueReach();
      run.tonguePoint = {
        x: player.x + player.facing * reach * 0.35,
        y: player.y - reach * 0.22,
      };
      run.tongueLife = 0.16;
      sound.fumble();
      burst(
        player.x + player.facing * (reach * 0.2),
        player.y - reach * 0.12,
        '#ffe3a1',
        4,
        80,
        0.35,
      );
    }
    return false;
  }
  attach(anchor);
  return true;
}

function release() {
  if (state !== 'playing' || !player || !player.anchor) return;
  const anchor = player.anchor;
  const bloom = anchor.kind === 'bloom';
  player.anchor = null;
  player.cooldown = 0.14;

  const boost = bloom ? 1.23 : 1.09;
  player.vx *= boost;
  player.vy *= boost;
  if (bloom) {
    player.vy -= 130;
    anchor.kind = 'used-bloom';
    run.shake = Math.max(run.shake, reducedMotion() ? 0 : 5);
    burst(anchor.x, anchor.y, '#ffb0c5', 18, 260, 1);
    burst(anchor.x, anchor.y, '#ffe7a6', 12, 180, 0.8);
    showBanner('Bloom boost!', 'good');
    announce('Bloom boost!');
  }
  run.tonguePoint = { x: anchor.x, y: anchor.y };
  run.tongueLife = 0.14;
  run.tongue = null;
  burst(player.x, player.y + 12, '#b9dc86', 9, 190, 0.7);
  sound.release(bloom);
  player.blink = 0;
}

function beginHold() {
  if (state !== 'playing') return;
  sound.ensure();
  input.hold = true;
  tryLatch(false);
}

function endHold() {
  if (!input.hold) return;
  input.hold = false;
  release();
}

function updatePlayer(dt) {
  const p = player;
  p.cooldown = Math.max(0, p.cooldown - dt);
  run.missCooldown = Math.max(0, run.missCooldown - dt);
  p.blinkIn -= dt;
  if (p.blinkIn <= 0) {
    p.blink = 0.14;
    p.blinkIn = rand(2.4, 6.2);
  }
  p.blink = Math.max(0, p.blink - dt);

  /* Pip perches until the first lick, so nobody falls before they begin. */
  if (run.waitingForLick) {
    p.vx = 0;
    p.vy = 0;
    if (input.hold) tryLatch(true);
    if (!p.anchor) {
      run.maxX = Math.max(run.maxX, p.x);
      return;
    }
  }

  if (input.hold && !p.anchor) tryLatch(true);

  if (input.left) p.vx -= 340 * dt;
  if (input.right) p.vx += 340 * dt;

  /* Gentle pumping keeps a held swing alive, while release timing does the rest. */
  if (p.anchor) {
    const dx = p.x - p.anchor.x;
    const dy = p.y - p.anchor.y;
    const distance = Math.hypot(dx, dy) || 1;
    const nx = dx / distance;
    const ny = dy / distance;
    const tx = -ny;
    const ty = nx;
    const tangential = p.vx * tx + p.vy * ty;
    const direction = tangential >= 0 ? 1 : -1;
    if (tx * direction > -0.15) {
      const pump = 520;
      p.vx += tx * direction * pump * dt;
      p.vy += ty * direction * pump * dt;
    }
    p.vx += 40 * dt;
  }

  if (run.metres >= DISTANCE_MARKS.wind.at) {
    run.wind = clamp((run.metres - DISTANCE_MARKS.wind.at) / 9, 0, 170);
    p.vx += Math.sin(run.clock * 0.75 + 1.3) * run.wind * dt;
  }

  p.vy += GRAVITY * dt;
  p.vx *= 1 - 0.11 * dt;
  p.vy *= 1 - 0.02 * dt;

  const speed = Math.hypot(p.vx, p.vy);
  if (speed > MAX_SPEED) {
    p.vx = (p.vx / speed) * MAX_SPEED;
    p.vy = (p.vy / speed) * MAX_SPEED;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (p.anchor) {
    const dx = p.x - p.anchor.x;
    const dy = p.y - p.anchor.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > p.ropeLen) {
      const nx = dx / distance;
      const ny = dy / distance;
      p.x = p.anchor.x + nx * p.ropeLen;
      p.y = p.anchor.y + ny * p.ropeLen;
      const radial = p.vx * nx + p.vy * ny;
      if (radial > 0) {
        p.vx -= nx * radial;
        p.vy -= ny * radial;
      }
    }
  }

  if (p.y < 54) {
    p.y = 54;
    p.vy = Math.max(20, p.vy);
  }

  if (p.vx > 40) p.facing = 1;
  else if (p.vx < -40) p.facing = -1;

  run.maxX = Math.max(run.maxX, p.x);
  const metres = Math.max(0, Math.floor((run.maxX - run.startX) / METRE_PIXELS));
  if (metres !== run.metres) {
    run.metres = metres;
    if (ui.distance) ui.distance.textContent = metres.toLocaleString('en-US');
  }
}

function updateCombo(dt) {
  if (!run) return;
  if (run.combo <= 1) {
    if (ui.combo) ui.combo.classList.remove('is-expiring');
    return;
  }
  run.comboTimer -= dt;
  if (ui.comboFill) {
    ui.comboFill.style.width = `${clamp(run.comboTimer / run.comboWindow, 0, 1) * 100}%`;
  }
  if (ui.combo) ui.combo.classList.toggle('is-expiring', run.comboTimer < 0.7);
  if (run.comboTimer <= 0) {
    run.combo = 1;
    updateComboBadge();
  }
}

function collectBug(bug) {
  bug.taken = true;
  run.combo = Math.min(5, run.combo + 1);
  run.comboTimer = run.comboWindow;
  const value = (bug.kind === 'gold' ? 75 : 10) * run.combo;
  run.flyPoints += value;
  if (bug.kind === 'gold') {
    run.gold += 1;
    burst(bug.x, bug.y, '#ffd66b', 20, 260, 1);
    burst(bug.x, bug.y, '#fff5d2', 10, 150, 0.7);
    showBanner('Golden beetle!', 'good');
    announce(`Golden beetle! ${value} points.`);
    sound.gold();
  } else {
    run.flies += 1;
    burst(bug.x, bug.y, '#ffe39a', 10, 170, 0.7);
    burst(bug.x, bug.y, '#fff8de', 5, 90, 0.45);
    sound.fly(run.combo);
  }
  if (ui.flies) ui.flies.textContent = String(run.flies);
  addFloatingText(bug.x, bug.y - 22, `+${value}`, bug.kind === 'gold' ? '#ffe08a' : '#fff1bf');
  updateComboBadge();
}

function updateBugs(dt) {
  for (const bug of run.bugs) {
    if (bug.taken) continue;
    bug.phase += dt * (bug.kind === 'gold' ? 1.7 : 2.4);
    bug.spin += dt * 1.8;
    bug.y = bug.baseY + Math.sin(bug.phase) * 4.5;
    if (bug.x < cameraX - 260) continue;
    const distance = Math.hypot(bug.x - player.x, bug.y - player.y);
    if (distance < 42) collectBug(bug);
  }
}

function updateThorns(dt) {
  if (!run || !player) return;
  run.stingCooldown = Math.max(0, run.stingCooldown - dt);
  run.stingFlash = Math.max(0, run.stingFlash - dt);
  if (run.stingCooldown > 0) return;

  for (const anchor of run.anchors) {
    if (anchor.kind !== 'thorn' || anchor.stung) continue;
    if (Math.abs(anchor.x - player.x) > 70) continue;
    if (Math.hypot(anchor.x - player.x, anchor.y - player.y) > 34) continue;

    anchor.stung = true;
    run.stingCooldown = 0.9;
    run.stingFlash = 0.28;
    const lostCombo = run.combo > 1;
    if (lostCombo) {
      run.combo = 1;
      run.comboTimer = 0;
      updateComboBadge();
    }
    player.vx *= 0.55;
    player.vy = Math.min(player.vy - 220, -150);
    run.shake = Math.max(run.shake, reducedMotion() ? 0 : 7);
    burst(anchor.x, anchor.y, '#ffb0a8', 14, 220, 0.8);
    burst(anchor.x, anchor.y, '#8f2c3f', 8, 150, 0.6);
    showBanner(lostCombo ? 'Thorn sting! Combo lost' : 'Thorn sting!', 'soft');
    announce(lostCombo ? 'Thorn sting. Combo lost.' : 'Thorn sting.');
    sound.sting();
    return;
  }
}

function updateMilestones() {
  if (run.metres >= run.nextMilestone) {
    showBanner(milestoneLabel(run.nextMilestone), 'soft');
    announce(`${run.nextMilestone} metres.`);
    sound.milestone();
    run.nextMilestone += MILESTONE_STEP;
  }
  if (!run.windShown && run.metres >= DISTANCE_MARKS.wind.at) {
    run.windShown = true;
    showBanner(DISTANCE_MARKS.wind.label, 'soft');
  }
  if (!run.duskShown && run.metres >= DISTANCE_MARKS.dusk.at) {
    run.duskShown = true;
    showBanner(DISTANCE_MARKS.dusk.label, 'soft');
  }
  if (!run.nightShown && run.metres >= DISTANCE_MARKS.night.at) {
    run.nightShown = true;
    showBanner(DISTANCE_MARKS.night.label, 'soft');
  }
  if (!run.thornHintShown && run.metres > 80) {
    const reach = tongueReach();
    const thorn = run.anchors.find(
      (anchor) => anchor.kind === 'thorn' && anchor.x > player.x - 120 && anchor.x < player.x + reach * 1.15,
    );
    if (thorn) {
      run.thornHintShown = true;
      setHint('Spiky vines sting — swing wide', 2.4);
    }
  }
}

/* ------------------------------------------------------------------ *
 * Particles & helpers
 * ------------------------------------------------------------------ */

function burst(x, y, color, count, speed, life = 0.8) {
  if (!run) return;
  const amount = reducedMotion() ? Math.ceil(count * 0.4) : count;
  for (let i = 0; i < amount; i += 1) {
    const angle = rand(0, TAU);
    const velocity = rand(speed * 0.25, speed);
    run.particles.push({
      type: Math.random() < 0.45 ? 'leaf' : 'spark',
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 40,
      life: rand(life * 0.6, life * 1.2),
      maxLife: life,
      size: rand(2, 5.5),
      angle: rand(0, TAU),
      spin: rand(-5, 5),
      color,
    });
  }
}

function addFloatingText(x, y, text, color) {
  run.particles.push({
    type: 'text',
    x,
    y,
    vx: rand(-8, 8),
    vy: -55,
    life: 1.1,
    maxLife: 1.1,
    size: 16,
    text,
    color,
  });
}

function updateParticles(dt) {
  for (let i = run.particles.length - 1; i >= 0; i -= 1) {
    const particle = run.particles[i];
    particle.life -= dt;
    if (particle.life <= 0) {
      run.particles.splice(i, 1);
      continue;
    }
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.type === 'text') {
      particle.vy *= 1 - 1.6 * dt;
      continue;
    }
    particle.vy += 260 * dt;
    particle.vx *= 1 - 0.9 * dt;
    particle.vy *= 1 - 0.4 * dt;
    particle.angle += particle.spin * dt;
  }
}

function updateTrail(dt) {
  if (!player || state === 'over') return;
  run.trail.unshift({ x: player.x, y: player.y, life: 0.32, facing: player.facing });
  if (run.trail.length > 14) run.trail.pop();
  for (const ghost of run.trail) ghost.life -= dt;
  while (run.trail.length && run.trail[run.trail.length - 1].life <= 0) run.trail.pop();
}

/* ------------------------------------------------------------------ *
 * Run flow
 * ------------------------------------------------------------------ */

function startRun() {
  sound.ensure();
  sound.startAmbient();
  sound.click();
  state = 'playing';
  seedRun();
  cameraX = player.x - viewW * 0.36;
  ui.startOverlay?.classList.remove('is-open');
  ui.endOverlay?.classList.remove('is-open');
  ui.startOverlay?.setAttribute('aria-hidden', 'true');
  ui.endOverlay?.setAttribute('aria-hidden', 'true');
  if (ui.banner) ui.banner.classList.remove('is-visible');
  if (ui.combo) ui.combo.hidden = true;
  announce('Swing! Hold to lick a vine, release to fly.');
  pause?.refresh();
  pause?.sync();
  if (ui.startBest) ui.startBest.textContent = best.toLocaleString('en-US');
  container.focus({ preventScroll: true });
}

function finishFall() {
  state = 'over';
  run.bugs = [];
  if (!run.final) run.final = { distance: run.metres, score: totalScore(), flies: run.flies, gold: run.gold };
  const { distance, score, flies, gold } = run.final;
  const result = submitScore(GAME_ID, score);
  best = result.best;

  if (ui.endDistance) ui.endDistance.textContent = distance.toLocaleString('en-US');
  if (ui.endFlies) ui.endFlies.textContent = flies.toLocaleString('en-US');
  if (ui.endScore) ui.endScore.textContent = score.toLocaleString('en-US');
  if (ui.endBest) ui.endBest.textContent = best.toLocaleString('en-US');
  if (ui.endRank) ui.endRank.textContent = rankFor(score);
  if (ui.endNote) {
    ui.endNote.textContent = result.isBest
      ? 'New personal best! The canopy remembers.'
      : `Best ${best.toLocaleString('en-US')} · ${gold > 0 ? `${gold} golden beetle${gold === 1 ? '' : 's'} pocketed` : 'Keep an eye out for golden beetles'}`;
  }
  if (ui.startBest) ui.startBest.textContent = best.toLocaleString('en-US');
  ui.endOverlay?.classList.add('is-open');
  ui.endOverlay?.setAttribute('aria-hidden', 'false');
  ui.againButton?.focus({ preventScroll: true });
  announce(`Run over. ${distance} metres, ${flies} fireflies, ${score} points.`);
  pause?.sync();
}

function beginFall() {
  if (state !== 'playing') return;
  state = 'falling';
  run.final = { distance: run.metres, score: totalScore(), flies: run.flies, gold: run.gold };
  run.fallTimer = 1.15;
  run.shake = reducedMotion() ? 0 : 6;
  input.hold = false;
  if (player) {
    player.anchor = null;
    player.cooldown = 999;
  }
  setHint('', 0);
  if (ui.combo) ui.combo.hidden = true;
  sound.fall();
  announce('Into the mist. What a swing.');
  pause?.sync();
}

function updateFalling(dt) {
  run.clock += dt;
  run.fallTimer -= dt;
  if (player) {
    player.vy += GRAVITY * 0.25 * dt;
    player.x += player.vx * 0.2 * dt;
    player.y += player.vy * dt;
  }
  updateParticles(dt);
  updateTrail(dt);
  run.shake *= Math.exp(-4 * dt);
  if (run.fallTimer <= 0) finishFall();
}

function nextRun() {
  sound.click();
  ui.endOverlay?.classList.remove('is-open');
  ui.endOverlay?.setAttribute('aria-hidden', 'true');
  startRun();
}

/* ------------------------------------------------------------------ *
 * Update & camera
 * ------------------------------------------------------------------ */

function updatePlaying(dt) {
  run.clock += dt;
  run.hintTimer = Math.max(0, run.hintTimer - dt);
  if (run.hintTimer <= 0 && !run.waitingForLick && ui.hint?.classList.contains('is-visible')) {
    setHint('', 0);
  }

  updatePlayer(dt);
  updateThorns(dt);
  updateBugs(dt);
  updateParticles(dt);
  updateTrail(dt);
  updateCombo(dt);
  updateMilestones();

  const targetCamera =
    player.x - viewW * 0.38 + clamp(player.vx * 0.09, -90, 150);
  cameraX += (targetCamera - cameraX) * (1 - Math.exp(-5 * dt));
  cameraX = clamp(cameraX, player.x - viewW * 0.82, player.x - viewW * 0.14);
  run.shake *= Math.exp(-7 * dt);

  run.anchors = run.anchors.filter((anchor) => anchor.x > cameraX - 520);
  run.bugs = run.bugs.filter(
    (bug) => !bug.taken && bug.x > cameraX - 320 && bug.x < cameraX + viewW + 1200,
  );
  generateAhead();

  if (player.y > viewH + 10) beginFall();
}

function updateIdle(dt) {
  if (!run) return;
  run.clock += dt;
  run.shake *= Math.exp(-6 * dt);
  updateParticles(dt);
  for (const bug of run.bugs) {
    bug.phase += dt * 1.7;
    bug.spin += dt * 1.3;
    bug.y = bug.baseY + Math.sin(bug.phase) * 4;
  }
  if (player && state === 'ready') {
    player.blinkIn -= dt;
    if (player.blinkIn <= 0) {
      player.blink = 0.16;
      player.blinkIn = rand(2.8, 6);
    }
    player.blink = Math.max(0, player.blink - dt);
  }
}

/* ------------------------------------------------------------------ *
 * Drawing helpers
 * ------------------------------------------------------------------ */

function leafPath(x, y, length, angle, width) {
  const tipX = x + Math.cos(angle) * length;
  const tipY = y + Math.sin(angle) * length;
  const sideX = Math.cos(angle + Math.PI / 2) * width;
  const sideY = Math.sin(angle + Math.PI / 2) * width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(
    x + Math.cos(angle - 0.5) * length * 0.55 + sideX * 0.55,
    y + Math.sin(angle - 0.5) * length * 0.55 + sideY * 0.55,
    tipX,
    tipY,
  );
  ctx.quadraticCurveTo(
    x + Math.cos(angle + 0.5) * length * 0.55 - sideX * 0.55,
    y + Math.sin(angle + 0.5) * length * 0.55 - sideY * 0.55,
    x,
    y,
  );
  ctx.fill();
}

function drawSky(p) {
  const gradient = ctx.createLinearGradient(0, 0, 0, viewH);
  gradient.addColorStop(0, p.skyTop);
  gradient.addColorStop(0.5, p.skyMid);
  gradient.addColorStop(0.88, p.skyLow);
  gradient.addColorStop(1, mixHex(p.skyLow, p.mist, 0.35));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, viewW, viewH);

  const sunX = viewW * 0.76;
  const sunY = viewH * (0.2 + run.dusk * 0.56) + run.clock * 0.4;
  const sunVisibility = clamp(1 - run.night * 1.15, 0, 1);
  ctx.save();
  ctx.globalAlpha = sunVisibility;

  const horizonGlow = ctx.createLinearGradient(0, viewH * 0.34, 0, viewH * 0.88);
  horizonGlow.addColorStop(0, rgba(p.sun, 0));
  horizonGlow.addColorStop(0.7, rgba(p.sun, 0.13));
  horizonGlow.addColorStop(1, rgba(p.sun, 0.02));
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, viewH * 0.3, viewW, viewH * 0.6);

  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, viewH * 0.55);
  sunGlow.addColorStop(0, rgba(p.sun, 0.78));
  sunGlow.addColorStop(0.3, rgba(p.sun, 0.24));
  sunGlow.addColorStop(1, rgba(p.sun, 0));
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, viewW, viewH);

  const sunSize = clamp(viewH * 0.075, 38, 68);
  const sunCore = ctx.createRadialGradient(
    sunX - sunSize * 0.2,
    sunY - sunSize * 0.25,
    2,
    sunX,
    sunY,
    sunSize,
  );
  sunCore.addColorStop(0, '#fffbe9');
  sunCore.addColorStop(0.55, p.sun);
  sunCore.addColorStop(1, mixHex(p.sun, '#ff9f58', 0.55));
  ctx.fillStyle = sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunSize, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(mixHex(p.sun, '#ff9f58', 0.4), 0.3);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunSize + 5, 0, TAU);
  ctx.stroke();
  ctx.restore();

  if (run.metres >= DISTANCE_MARKS.night.at) {
    const moonX = viewW * 0.73;
    const moonY = viewH * 0.16;
    const moonR = clamp(viewH * 0.06, 28, 48);
    const moonAlpha = clamp(0.35 + run.night * 0.9, 0, 1);
    ctx.globalAlpha = moonAlpha;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 2, moonX, moonY, moonR * 3.4);
    moonGlow.addColorStop(0, 'rgba(235, 252, 243, 0.4)');
    moonGlow.addColorStop(1, 'rgba(235, 252, 243, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 3.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f4fff7';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(177, 208, 196, 0.32)';
    ctx.beginPath();
    ctx.arc(moonX - moonR * 0.28, moonY - moonR * 0.18, moonR * 0.19, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonX + moonR * 0.3, moonY + moonR * 0.22, moonR * 0.13, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonX + moonR * 0.06, moonY - moonR * 0.46, moonR * 0.09, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#fffdf0';
    for (const star of STARS) {
      const alpha = (0.35 + 0.65 * Math.abs(Math.sin(run.clock * star.speed + star.phase))) * run.night;
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(star.x * viewW, star.y * viewH, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* Slow clouds, lit from the sun side. */
  ctx.fillStyle = mixHex(p.skyMid, p.mist, 0.46);
  for (let i = 0; i < 5; i += 1) {
    const x = mod(viewW * (0.12 + i * 0.21) + Math.sin(run.clock * 0.02 + i * 1.7) * 34, viewW + 300) - 150;
    const y = viewH * (0.1 + (i % 3) * 0.085);
    ctx.globalAlpha = 0.1 + (i % 2) * 0.035;
    ctx.beginPath();
    ctx.ellipse(x, y, viewW * 0.14, viewH * 0.021, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + viewW * 0.08, y + 4, viewW * 0.07, viewH * 0.012, 0, 0, TAU);
    ctx.fill();
  }

  /* Soft haze bands over the horizon. */
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = p.mist;
  for (let i = 0; i < 3; i += 1) {
    const y = viewH * (0.58 + i * 0.07) + Math.sin(run.clock * 0.08 + i) * 8;
    ctx.beginPath();
    ctx.ellipse(viewW * (0.2 + i * 0.33), y, viewW * 0.32, viewH * 0.035, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHills(p) {
  const offset = mod(cameraX * 0.05, TILE);
  ctx.fillStyle = p.far;
  ctx.globalAlpha = 0.82;
  for (let tile = -offset - TILE; tile < viewW + TILE; tile += TILE) {
    for (const hill of FAR_HILLS) {
      const x = tile + hill.x;
      if (x < -hill.w || x > viewW + hill.w) continue;
      ctx.beginPath();
      ctx.ellipse(x, viewH * 0.76, hill.w, hill.h, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.strokeStyle = rgba(p.gold, 0.14);
  ctx.lineWidth = 2;
  for (let tile = -offset - TILE; tile < viewW + TILE; tile += TILE) {
    for (const hill of FAR_HILLS) {
      const x = tile + hill.x;
      if (x < -hill.w || x > viewW + hill.w) continue;
      ctx.beginPath();
      ctx.ellipse(x, viewH * 0.76, hill.w, hill.h, 0, Math.PI, TAU);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawTreeLayer(trees, p, factor, baseY, color, alpha, scaleFactor) {
  const offset = mod(cameraX * factor, TILE);
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (let tile = -offset - TILE; tile < viewW + TILE; tile += TILE) {
    for (const tree of trees) {
      const x = tile + tree.x;
      if (x < -tree.w || x > viewW + tree.w) continue;
      const width = tree.w * scaleFactor;
      const height = tree.h * scaleFactor;
      ctx.beginPath();
      ctx.ellipse(x, baseY - height * 0.46, width * 0.54, height * 0.34, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - width * 0.36, baseY - height * 0.34, width * 0.3, height * 0.23, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + width * 0.38, baseY - height * 0.36, width * 0.28, height * 0.21, 0, 0, TAU);
      ctx.fill();

      /* Palm fronds break up the round canopy shapes. */
      const fronds = scaleFactor > 1.04 ? 7 : 4;
      for (let i = 0; i < fronds; i += 1) {
        const spread = (i / (fronds - 1) - 0.5) * 2.6;
        ctx.save();
        ctx.translate(x + width * 0.04, baseY - height * 0.55);
        ctx.rotate(-Math.PI / 2 + spread + Math.sin(run.clock * 0.12 + i + tree.x) * 0.02);
        leafPath(0, 0, width * (0.32 + (i % 3) * 0.05), 0, width * 0.05);
        ctx.restore();
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawHangingVines(p) {
  const offset = mod(cameraX * 0.32, TILE);
  ctx.strokeStyle = p.dark;
  ctx.fillStyle = p.dark;
  ctx.globalAlpha = 0.72;
  for (let tile = -offset - TILE; tile < viewW + TILE; tile += TILE) {
    for (const vine of VINES) {
      const x = tile + vine.x;
      if (x < -80 || x > viewW + 80) continue;
      const sway = Math.sin(run.clock * 0.3 + vine.seed) * 12;
      const length = viewH * 0.18 + vine.length;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, -40);
      ctx.bezierCurveTo(x + vine.bend, length * 0.3, x + vine.bend * 0.4 + sway, length * 0.7, x + sway, length);
      ctx.stroke();
      for (let i = 0; i < vine.leaves; i += 1) {
        const at = 0.25 + i * 0.18;
        const lx = x + vine.bend * Math.sin(at * Math.PI) * 0.6;
        const ly = length * at;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(0.8 + i * 0.4 + Math.sin(run.clock * 0.4 + vine.seed) * 0.06);
        leafPath(0, 0, 18 + (vine.leaves - i) * 5, 0, 6);
        ctx.restore();
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawLightShafts(p) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const alpha = (0.05 + run.dusk * 0.01) * (1 - run.night);
  for (let i = 0; i < 3; i += 1) {
    const x = viewW * (0.55 + i * 0.13);
    const gradient = ctx.createLinearGradient(x, 0, x - viewH * 0.4, viewH);
    gradient.addColorStop(0, rgba(p.sun, alpha));
    gradient.addColorStop(1, rgba(p.sun, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x - 40, 0);
    ctx.lineTo(x + 55, 0);
    ctx.lineTo(x - viewH * 0.22, viewH);
    ctx.lineTo(x - viewH * 0.42, viewH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPetals(p) {
  ctx.save();
  for (const petal of PETALS) {
    const x = mod(
      petal.x * viewW + run.clock * petal.speed * 18 - cameraX * 0.22,
      viewW + 100,
    ) - 50;
    const y =
      petal.y * viewH +
      Math.sin(run.clock * petal.swaySpeed + petal.phase) * 14 +
      run.clock * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(petal.phase + Math.sin(run.clock * petal.swaySpeed + petal.phase) * 0.5);
    ctx.globalAlpha = 0.3 + petal.alpha * 0.25;
    ctx.fillStyle = petal.warm ? p.bloom : mixHex(p.bloom, p.gold, 0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0, petal.size, petal.size * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawAmbientMotes(p) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const mote of AMBIENT_MOTES) {
    const drift = run.clock * mote.speed * 26;
    const x = mod(mote.x * viewW + drift - cameraX * 0.18, viewW + 120) - 60;
    const y = mote.y * viewH + Math.sin(run.clock * 0.5 + mote.phase) * 18;
    const size = 13 + mote.size * 13;
    ctx.globalAlpha = 0.07 + 0.1 * Math.abs(Math.sin(run.clock * 0.7 + mote.phase));
    ctx.drawImage(GLOW_WARM, x - size / 2, y - size / 2, size, size);
  }
  ctx.restore();
}

function drawMistBack(p) {
  const gradient = ctx.createLinearGradient(0, viewH * 0.62, 0, viewH);
  gradient.addColorStop(0, rgba(p.mist, 0));
  gradient.addColorStop(0.55, rgba(p.mist, 0.1));
  gradient.addColorStop(1, rgba(p.mist, 0.32));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, viewH * 0.6, viewW, viewH * 0.4);
}

function drawAnchor(anchor, p, time) {
  const sway = Math.sin(time * 0.7 + anchor.sway) * 4 + Math.sin(time * 0.27 + anchor.seed) * 2;
  const x = anchor.x + sway;
  const y = anchor.y;
  const top = -240;

  ctx.strokeStyle = mixHex(p.dark, p.leaf, 0.18);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(anchor.x - sway * 0.4, top);
  ctx.bezierCurveTo(anchor.x + 10, (top + y) * 0.38, anchor.x - 12 + sway, (top + y) * 0.7, x, y);
  ctx.stroke();
  ctx.strokeStyle = rgba(p.leafLight, 0.16);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(anchor.x - sway * 0.4 - 1.2, top);
  ctx.bezierCurveTo(anchor.x + 8.8, (top + y) * 0.38, anchor.x - 13.2 + sway, (top + y) * 0.7, x - 1.2, y);
  ctx.stroke();

  for (let i = 0; i < 5; i += 1) {
    const at = 0.22 + i * 0.15;
    const lx = lerp(anchor.x, x, at) + (i % 2 === 0 ? 13 : -14);
    const ly = lerp(top, y, at);
    ctx.fillStyle = mixHex(p.leaf, p.dark, 0.18 + i * 0.13);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(i % 2 === 0 ? 0.75 : 2.45);
    leafPath(0, 0, 19 + i * 3, 0, 6.5);
    ctx.restore();
  }

  if (anchor.kind === 'thorn') {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#8f2c3f';
    for (let i = 0; i < 9; i += 1) {
      const angle = (i / 9) * TAU + time * 0.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle - 0.16) * 9, Math.sin(angle - 0.16) * 9);
      ctx.lineTo(Math.cos(angle) * 23, Math.sin(angle) * 23);
      ctx.lineTo(Math.cos(angle + 0.16) * 9, Math.sin(angle + 0.16) * 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#5d1c2a';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c34c5f';
    ctx.beginPath();
    ctx.arc(-3, -3, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (anchor.kind === 'bloom' || anchor.kind === 'used-bloom') {
    const spent = anchor.kind === 'used-bloom';
    const glowSize = spent ? 40 : 70;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = spent ? 0.18 : 0.5 + Math.sin(time * 2 + anchor.seed) * 0.1;
    ctx.drawImage(GLOW_PINK, x - glowSize / 2, y - glowSize / 2, glowSize, glowSize);
    ctx.restore();
    const petals = spent ? 3 : 6;
    for (let i = 0; i < petals; i += 1) {
      const angle = (i / petals) * TAU + time * 0.25;
      ctx.fillStyle = spent ? mixHex(p.bloom, p.dark, 0.5) : p.bloom;
      ctx.save();
      ctx.translate(x + Math.cos(angle) * 8, y + Math.sin(angle) * 8);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(6, 0, 7.5, 4.4, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = spent ? mixHex(p.gold, p.dark, 0.5) : p.gold;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, TAU);
    ctx.fill();
    return;
  }

  /* Ordinary vine tip: a drooping leaf pod with a warm berry. */
  ctx.save();
  ctx.translate(x, y);
  const podGradient = ctx.createLinearGradient(0, 2, 0, 48);
  podGradient.addColorStop(0, mixHex(p.leaf, p.leafLight, 0.55));
  podGradient.addColorStop(0.55, mixHex(p.leaf, p.leafLight, 0.16));
  podGradient.addColorStop(1, mixHex(p.leaf, p.dark, 0.42));

  ctx.fillStyle = mixHex(p.leaf, p.dark, 0.2);
  ctx.beginPath();
  ctx.moveTo(-1, 6);
  ctx.bezierCurveTo(-24, 12, -28, 30, -17, 38);
  ctx.bezierCurveTo(-12, 26, -8, 15, -1, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1, 6);
  ctx.bezierCurveTo(24, 12, 28, 30, 17, 38);
  ctx.bezierCurveTo(12, 26, 8, 15, 1, 6);
  ctx.fill();

  ctx.fillStyle = podGradient;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.bezierCurveTo(17, 12, 14, 35, 0, 49);
  ctx.bezierCurveTo(-14, 35, -17, 12, 0, 2);
  ctx.fill();
  ctx.strokeStyle = rgba(mixHex(p.leafLight, p.gold, 0.2), 0.45);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.quadraticCurveTo(3, 28, 0, 42);
  ctx.stroke();

  ctx.fillStyle = p.gold;
  ctx.beginPath();
  ctx.arc(0, 0, 6.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 249, 222, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 9.8, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.arc(-2, -2, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  const glowAlpha = 0.28 + 0.12 * Math.sin(time * 1.7 + anchor.seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = glowAlpha;
  ctx.drawImage(GLOW_WARM, x - 40, y - 40, 80, 80);
  ctx.restore();
}

function drawTarget(anchor, p, time) {
  if (!anchor) return;
  const sway = Math.sin(time * 0.7 + anchor.sway) * 4 + Math.sin(time * 0.27 + anchor.seed) * 2;
  const x = anchor.x + sway;
  const y = anchor.y;
  const pulse = 1 + Math.sin(time * 5) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = rgba(p.gold, 0.07 + Math.sin(time * 5) * 0.02);
  ctx.beginPath();
  ctx.arc(0, 0, 30 * pulse, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(p.gold, 0.95);
  ctx.lineWidth = 2.4;
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = -time * 14;
  ctx.beginPath();
  ctx.arc(0, 0, 27 * pulse, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 250, 231, 0.85)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * TAU + time * 0.9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 32, Math.sin(angle) * 32);
    ctx.lineTo(Math.cos(angle) * 39, Math.sin(angle) * 39);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBug(bug, time) {
  const bob = 0;
  const x = bug.x;
  const y = bug.y + bob;
  const gold = bug.kind === 'gold';
  const glow = gold ? GLOW_WARM : GLOW_WARM;
  const size = gold ? 104 : 84;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.68 + Math.sin(time * 4 + bug.phase) * 0.12;
  ctx.drawImage(glow, x - size / 2, y - size / 2, size, size);
  ctx.restore();

  /* A soft four-point glint marks every collectible. */
  const glint = gold ? 13 : 9;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 249, 218, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - glint, y);
  ctx.lineTo(x + glint, y);
  ctx.moveTo(x, y - glint);
  ctx.lineTo(x, y + glint);
  ctx.stroke();
  ctx.restore();

  const wing = Math.sin(time * 22 + bug.phase) * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = '#fff6d6';
  ctx.beginPath();
  ctx.ellipse(-4, -6, 7.5, 3, -0.5 + wing * 0.4, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(4, -6, 7.5, 3, 0.5 - wing * 0.4, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (gold) {
    ctx.fillStyle = '#9a5a19';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5, 10, bug.spin * 0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath();
    ctx.ellipse(-1.5, -1.5, 6.5, 8, bug.spin * 0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 218, 0.8)';
    ctx.beginPath();
    ctx.ellipse(-3.5, -4.5, 2.3, 3.4, -0.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#6c3c0e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-5, 12);
    ctx.moveTo(0, 8);
    ctx.lineTo(5, 12);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#6b4a22';
    ctx.beginPath();
    ctx.ellipse(0, 1, 5, 6.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe6a0';
    ctx.beginPath();
    ctx.ellipse(-1, -2, 3, 4.3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(0, -6.5, 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function playerMouth() {
  const p = player;
  const speed = Math.hypot(p.vx, p.vy);
  const tilt = clamp(Math.atan2(p.vy, Math.abs(p.vx) + 240) * 0.35, -0.48, 0.48);
  const stretch = 1 + clamp(speed / 5200, 0, 0.16);
  const localX = 37 * 1.35 * stretch * p.facing;
  const localY = -4 * 1.35;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  return {
    x: p.x + localX * cos - localY * sin,
    y: p.y + localX * sin + localY * cos,
  };
}

function drawTongue(p, time) {
  if (!run.tongue && run.tongueLife <= 0) return;
  if (!run.tonguePoint) return;

  let endX = run.tonguePoint.x;
  let endY = run.tonguePoint.y;
  let taut = false;
  const mouth = playerMouth();
  if (p.anchor) {
    endX = p.anchor.x;
    endY = p.anchor.y;
    taut = true;
  } else if (run.tongueLife > 0) {
    const t = clamp(run.tongueLife / 0.16, 0, 1);
    endX = lerp(mouth.x, endX, t);
    endY = lerp(mouth.y, endY, t);
  } else {
    return;
  }

  const mouthX = mouth.x;
  const mouthY = mouth.y;
  const distance = Math.hypot(endX - mouthX, endY - mouthY);
  const sag = taut ? 0 : Math.min(32, distance * 0.12);
  /* The drawn end must not pass the safe rope even when the mouth is on
   * the far side of the body. Pull the stroke's player end back to the cap. */
  let startX = mouthX;
  let startY = mouthY;
  if (taut) {
    const maxSafeRope = Math.max(120, viewH - endY - 36);
    if (distance > maxSafeRope) {
      const t = maxSafeRope / distance;
      startX = endX + (mouthX - endX) * t;
      startY = endY + (mouthY - endY) * t;
    }
  }
  const ctrlX = (startX + endX) / 2 + (taut ? 0 : p.facing * 6);
  const ctrlY = (startY + endY) / 2 + sag;
  const alpha = p.anchor ? 1 : clamp(run.tongueLife / 0.16, 0, 1);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d94f75';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
  ctx.stroke();
  ctx.strokeStyle = '#ff9db8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
  ctx.stroke();
  ctx.fillStyle = '#ffb3c9';
  ctx.beginPath();
  ctx.arc(endX, endY, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 250, 240, 0.55)';
  ctx.beginPath();
  ctx.arc(endX - 2, endY - 2, 2.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawChameleon(p, time) {
  if (!p || p.dead) return;
  const speed = Math.hypot(p.vx, p.vy);
  const tilt = clamp(Math.atan2(p.vy, Math.abs(p.vx) + 240) * 0.35, -0.48, 0.48);
  const stretch = 1 + clamp(speed / 5200, 0, 0.16);
  const squash = 1 - clamp(speed / 9000, 0, 0.1);
  const breathing = state === 'ready' ? Math.sin(time * 2) * 0.02 : 0;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(tilt);
  ctx.scale(p.facing * 1.35, 1.35);
  ctx.scale(stretch + breathing, squash - breathing);

  /* A dark silhouette under the body keeps Pip readable against the leaves. */
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#041d17';
  ctx.beginPath();
  ctx.ellipse(1, 2, 25.5, 17.5, -0.08, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(21, -4, 15, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  /* Curled tail. */
  ctx.strokeStyle = '#2f6b52';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 6);
  ctx.bezierCurveTo(-30, 17, -45, 5, -38, -9);
  ctx.bezierCurveTo(-33, -20, -19, -19, -20, -8);
  ctx.bezierCurveTo(-21, -2, -27, 0, -30, -4);
  ctx.stroke();

  /* Back legs. */
  ctx.strokeStyle = '#3c7c5c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-8, 8);
  ctx.quadraticCurveTo(-12, 15, -18, 16);
  ctx.moveTo(4, 9);
  ctx.quadraticCurveTo(3, 16, -3, 18);
  ctx.stroke();

  /* Body. */
  const bodyGradient = ctx.createLinearGradient(0, -16, 0, 18);
  bodyGradient.addColorStop(0, '#9ed47f');
  bodyGradient.addColorStop(0.55, '#5fa866');
  bodyGradient.addColorStop(1, '#397a58');
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 15, -0.08, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(4, 32, 23, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 246, 205, 0.4)';
  ctx.beginPath();
  ctx.ellipse(1, 7, 15, 6, -0.1, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 247, 208, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-2, -2, 19, -2.6, -1.1);
  ctx.stroke();

  ctx.fillStyle = 'rgba(46, 106, 78, 0.5)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(-11 + i * 9, 2, 2.1, 0, TAU);
    ctx.fill();
  }

  /* Back ridge. */
  ctx.fillStyle = '#2f6b52';
  for (let i = 0; i < 4; i += 1) {
    const bx = -14 + i * 8;
    ctx.beginPath();
    ctx.moveTo(bx - 3, -13);
    ctx.lineTo(bx, -20 - (i === 1 ? 3 : 0));
    ctx.lineTo(bx + 4, -13);
    ctx.closePath();
    ctx.fill();
  }

  /* Head. */
  ctx.fillStyle = '#7ac474';
  ctx.beginPath();
  ctx.ellipse(20, -4, 13, 11.5, -0.12, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(4, 32, 23, 0.5)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#8bcb78';
  ctx.beginPath();
  ctx.moveTo(17, -14);
  ctx.quadraticCurveTo(24, -26, 29, -12);
  ctx.quadraticCurveTo(25, -9, 20, -8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(30, 0, 9, 6.4, 0.08, 0, TAU);
  ctx.fill();

  /* Mouth. */
  ctx.strokeStyle = '#28593f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(26, 4);
  ctx.quadraticCurveTo(31, 5.5, 36, 2);
  ctx.stroke();

  /* Eye turret. */
  const target = p.anchor
    ? p.anchor
    : state === 'ready'
      ? { x: p.x + 120, y: p.y - 80 }
      : { x: p.x + p.vx * 0.3, y: p.y + p.vy * 0.3 };
  const lookAngle = Math.atan2(target.y - (p.y - 10), target.x - p.x);
  const lookX = clamp(Math.cos(lookAngle) * 2.6, -2.8, 2.8);
  const lookY = clamp(Math.sin(lookAngle) * 2.2, -2.4, 2.4);
  const blink = clamp(p.blink / 0.14, 0, 1);

  ctx.fillStyle = '#c9e8a0';
  ctx.beginPath();
  ctx.arc(22, -10, 7.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2f6b52';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(22, -10, 7.4, 0, TAU);
  ctx.stroke();

  ctx.fillStyle = '#173d2c';
  ctx.beginPath();
  ctx.ellipse(22 + lookX, -10 + lookY, 3.1, 3.1 * (1 - blink * 0.85), 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.beginPath();
  ctx.arc(20.8 + lookX, -11.4 + lookY, 1, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#e9f7cf';
  ctx.beginPath();
  ctx.arc(18.5, -14.5, 2.2, 0, TAU);
  ctx.fill();

  /* Front foot and happy cheek. */
  ctx.strokeStyle = '#3c7c5c';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(12, 10);
  ctx.quadraticCurveTo(17, 16, 22, 14);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 141, 164, 0.5)';
  ctx.beginPath();
  ctx.arc(25, 1, 3.2, 0, TAU);
  ctx.fill();

  ctx.restore();
}

function drawPerch(p) {
  if (!run.perch) return;
  ctx.save();
  ctx.translate(run.perch.x, run.perch.y);
  ctx.fillStyle = mixHex(p.dark, p.leaf, 0.26);
  leafPath(0, 0, 88, 0.15, 28);
  leafPath(8, 2, 72, 2.8, 21);
  ctx.fillStyle = mixHex(p.leaf, p.dark, 0.22);
  leafPath(-10, 0, 58, 2.2, 16);
  ctx.strokeStyle = rgba(p.leafLight, 0.2);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6, 4);
  ctx.quadraticCurveTo(49, 4, 86, 14);
  ctx.stroke();
  ctx.restore();
  /* A little dewdrop on the leaf. */
  ctx.fillStyle = rgba(p.mist, 0.6);
  ctx.beginPath();
  ctx.arc(run.perch.x + 44, run.perch.y + 12, 3, 0, TAU);
  ctx.fill();
}

function drawParticles(p) {
  for (const particle of run.particles) {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    if (particle.type === 'text') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.font = '800 17px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(4, 18, 14, 0.9)';
      ctx.shadowBlur = 4;
      ctx.fillText(particle.text, particle.x, particle.y);
      ctx.restore();
      continue;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(particle.x, particle.y);
    if (particle.type === 'leaf') {
      ctx.rotate(particle.angle);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, particle.size * 1.5, particle.size * 0.7, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(0, 0, particle.size * 0.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawTrail(p) {
  if (!run.trail.length || reducedMotion()) return;
  for (let i = run.trail.length - 1; i >= 0; i -= 1) {
    const ghost = run.trail[i];
    const alpha = (ghost.life / 0.32) * 0.1;
    if (alpha <= 0) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.leafLight;
    ctx.beginPath();
    ctx.ellipse(ghost.x - 10, ghost.y, 18, 11, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawForeground(p) {
  const time = run.clock;
  ctx.save();
  ctx.fillStyle = p.dark;
  ctx.globalAlpha = 0.94;

  /* Leafy corners that frame the playfield. Phones keep only the top pair so
   * Pip is never hidden behind a foreground leaf. */
  const narrow = viewW < 680;
  const corners = narrow
    ? [
        [-30, -24, 0.5, 150, 54],
        [viewW + 24, -36, 2.5, 165, 58],
      ]
    : [
        [-40, -30, 0.5, 220, 80],
        [viewW + 30, -60, 2.5, 250, 92],
        [-30, viewH + 20, -1.1, 190, 70],
        [viewW + 30, viewH + 10, 3.7, 210, 76],
      ];
  for (const [x, y, angle, length, width] of corners) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.sin(time * 0.4 + x) * 0.015);
    leafPath(0, 0, length, 0, width);
    leafPath(10, 4, length * 0.7, 0.4, width * 0.6);
    ctx.restore();
  }

  /* Hanging foreground fronds. */
  for (let i = 0; i < 3; i += 1) {
    const x = viewW * (0.1 + i * 0.4) + Math.sin(time * 0.2 + i) * 8;
    ctx.save();
    ctx.translate(x, -20);
    ctx.rotate(0.2 + Math.sin(time * 0.18 + i * 2) * 0.03);
    leafPath(0, 0, (narrow ? 70 : 110) + i * 24, 1.2, narrow ? 16 : 24);
    leafPath(-4, 0, (narrow ? 58 : 90) + i * 16, 1.8, narrow ? 12 : 18);
    ctx.restore();
  }
  ctx.restore();

  const mistColor = mixHex(p.mist, p.gold, 0.1);
  const deepMist = mixHex(p.mist, p.dark, 0.55);
  const mist = ctx.createLinearGradient(0, viewH * 0.68, 0, viewH + 40);
  mist.addColorStop(0, rgba(mistColor, 0));
  mist.addColorStop(0.38, rgba(mistColor, 0.1));
  mist.addColorStop(0.68, rgba(deepMist, 0.38));
  mist.addColorStop(0.88, rgba(deepMist, 0.68));
  mist.addColorStop(1, rgba(p.dark, 0.92));
  ctx.fillStyle = mist;
  ctx.fillRect(0, viewH * 0.68, viewW, viewH * 0.32 + 40);

  ctx.globalAlpha = 0.13;
  ctx.fillStyle = mixHex(p.mist, p.gold, 0.3);
  for (let i = 0; i < 4; i += 1) {
    const x = mod(viewW * (0.15 + i * 0.27) - cameraX * 0.08 - time * 10, viewW + 260) - 130;
    ctx.beginPath();
    ctx.ellipse(x, viewH * (0.82 + i * 0.035), viewW * 0.22, 18, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  /* The floor of the world really is a drop into nothing. */
  const abyss = ctx.createLinearGradient(0, viewH * 0.86, 0, viewH);
  abyss.addColorStop(0, 'rgba(2, 13, 11, 0)');
  abyss.addColorStop(0.5, 'rgba(2, 13, 11, 0.46)');
  abyss.addColorStop(0.82, 'rgba(2, 12, 10, 0.9)');
  abyss.addColorStop(1, 'rgba(2, 10, 8, 1)');
  ctx.fillStyle = abyss;
  ctx.fillRect(0, viewH * 0.86, viewW, viewH * 0.14);
}

function drawVignette(p) {
  const gradient = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.45,
    viewH * 0.25,
    viewW * 0.5,
    viewH * 0.45,
    viewH * 0.9,
  );
  gradient.addColorStop(0, 'rgba(3, 14, 12, 0)');
  gradient.addColorStop(1, 'rgba(3, 14, 12, 0.45)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, viewW, viewH);
}

function drawSpeedLines(p) {
  if (state !== 'playing' || !player || reducedMotion()) return;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed < 760) return;
  const strength = clamp((speed - 760) / 700, 0, 0.35);
  const screenX = player.x - cameraX;
  const screenY = player.y;
  ctx.save();
  ctx.strokeStyle = rgba(p.mist, strength);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i += 1) {
    const y = screenY - 70 + i * 22 + Math.sin(run.clock * 12 + i) * 4;
    const length = 30 + ((i * 37 + run.clock * 90) % 60);
    ctx.beginPath();
    ctx.moveTo(screenX - 45 - length, y);
    ctx.lineTo(screenX - 45, y);
    ctx.stroke();
  }
  ctx.restore();
}

function render() {
  const p = paletteAt();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.save();
  ctx.scale(scale, scale);

  drawSky(p);
  drawHills(p);
  drawTreeLayer(MID_TREES, p, 0.14, viewH * 0.82, p.mid, 0.9, 1);
  drawLightShafts(p);
  drawTreeLayer(NEAR_TREES, p, 0.27, viewH * 0.96, p.near, 0.92, 1.12);
  drawHangingVines(p);
  drawPetals(p);
  drawAmbientMotes(p);
  drawMistBack(p);

  const shakeAmount = reducedMotion() ? 0 : run ? run.shake : 0;
  const shakeX = shakeAmount ? Math.sin(run.clock * 90) * shakeAmount : 0;
  const shakeY = shakeAmount ? Math.cos(run.clock * 77) * shakeAmount : 0;

  ctx.save();
  ctx.translate(-cameraX + shakeX, shakeY);

  const target = state === 'playing' && !player.anchor ? findTarget() : null;

  for (const anchor of run.anchors) {
    if (anchor.x < cameraX - 260 || anchor.x > cameraX + viewW + 260) continue;
    drawAnchor(anchor, p, run.clock);
  }
  if (target) drawTarget(target, p, run.clock);

  for (const bug of run.bugs) {
    if (bug.taken) continue;
    if (bug.x < cameraX - 120 || bug.x > cameraX + viewW + 120) continue;
    drawBug(bug, run.clock);
  }

  drawTrail(p);
  if (state === 'ready' || run.waitingForLick) drawPerch(p);
  if (state !== 'over' && !player.dead) {
    drawTongue(player, run.clock);
    drawChameleon(player, run.clock);
  }
  drawParticles(p);
  ctx.restore();

  drawSpeedLines(p);
  drawForeground(p);
  drawVignette(p);

  if (run && run.stingFlash > 0) {
    ctx.fillStyle = rgba('#c34c5f', Math.min(0.26, run.stingFlash * 0.9));
    ctx.fillRect(0, 0, viewW, viewH);
  }

  if (state === 'falling') {
    ctx.fillStyle = 'rgba(3, 16, 13, 0.22)';
    ctx.fillRect(0, 0, viewW, viewH);
  }

  ctx.restore();
}

/* ------------------------------------------------------------------ *
 * Resize & loop
 * ------------------------------------------------------------------ */

function resizeCanvas() {
  const rect = container.getBoundingClientRect();
  cssW = Math.max(240, rect.width);
  cssH = Math.max(240, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  scale = Math.max(0.5, cssH / 720);
  viewH = cssH / scale;
  viewW = cssW / scale;
  ctx.imageSmoothingEnabled = true;

  if (state === 'ready' && player && run) {
    player.x = clamp(viewW * 0.42, 180, 460);
    player.y = viewH * 0.57;
    run.perch = { x: player.x + 8, y: player.y + 42 };
    cameraX = clamp(player.x - viewW * 0.36, 0, 120);
  }
}

function loop(now) {
  const raw = (now - lastFrame) / 1000;
  lastFrame = now;
  const dt = clamp(raw || 0.016, 0, 0.05);

  if (!pause?.paused) {
    if (state === 'playing') updatePlaying(dt);
    else if (state === 'falling') updateFalling(dt);
    else updateIdle(dt);
    sound.chirp(dt);
  }

  render();
  raf = requestAnimationFrame(loop);
}

/* ------------------------------------------------------------------ *
 * UI wiring
 * ------------------------------------------------------------------ */

function paletteAt() {
  if (!run) return PALETTES[0];
  const dusk = clamp(
    (run.metres - DISTANCE_MARKS.dusk.at) / DISTANCE_MARKS.dusk.fade,
    0,
    1,
  );
  const night = clamp(
    (run.metres - DISTANCE_MARKS.night.at) / DISTANCE_MARKS.night.fade,
    0,
    1,
  );
  run.dusk = dusk;
  run.night = night;
  return mixPalette(mixPalette(PALETTES[0], PALETTES[1], dusk), PALETTES[2], night);
}

function syncMuteButton() {
  if (!ui.muteButton) return;
  const muted = sound.isMuted();
  ui.muteButton.textContent = muted ? '🔇' : '🔊';
  ui.muteButton.setAttribute('aria-label', muted ? 'Unmute sounds' : 'Mute sounds');
  ui.muteButton.setAttribute('aria-pressed', String(muted));
}

function bindUi() {
  ui.startButton?.addEventListener('click', startRun);
  ui.againButton?.addEventListener('click', nextRun);

  ui.muteButton?.addEventListener('click', () => {
    const next = !sound.isMuted();
    sound.setMuted(next);
    writeMuted(next);
    syncMuteButton();
    sound.ensure();
    if (!next) sound.click();
  });

  ui.fullscreenButton?.addEventListener('click', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      container.requestFullscreen?.().catch(() => {});
    }
  });

  document.addEventListener('fullscreenchange', () => {
    ui.fullscreenButton?.setAttribute(
      'aria-pressed',
      String(Boolean(document.fullscreenElement)),
    );
    resizeCanvas();
  });

  window.addEventListener('resize', resizeCanvas);
  if ('ResizeObserver' in window) {
    new ResizeObserver(resizeCanvas).observe(container);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    container.focus({ preventScroll: true });
    beginHold();
  });
  window.addEventListener('pointerup', () => endHold());
  window.addEventListener('pointercancel', () => endHold());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener(
    'keydown',
    (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) {
        return;
      }
      if (event.code === 'Space') {
        if (state !== 'playing' || pause?.paused) return;
        event.preventDefault();
        if (event.repeat) return;
        beginHold();
        return;
      }
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        input.left = true;
      } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        input.right = true;
      } else if (event.code === 'KeyM') {
        ui.muteButton?.click();
      }
    },
    { passive: false },
  );

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      endHold();
    } else if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      input.left = false;
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      input.right = false;
    }
  });

  /* One listener to make sure the audio graph exists after any gesture. */
  window.addEventListener('pointerdown', () => sound.ensure(), { once: true });
  window.addEventListener('keydown', () => sound.ensure(), { once: true });

  pause = createAutoPause({
    container,
    shouldPause: () => state === 'playing' || state === 'falling',
    audio: sound,
    muteButton: ui.muteButton,
    button: ui.pauseButton,
    onPause: () => {
      input.hold = false;
      if (player?.anchor) release();
    },
    onResume: () => sound.ensure(),
    message: 'Taking a breath',
  });
}

function init() {
  syncMuteButton();
  if (ui.startBest) ui.startBest.textContent = best.toLocaleString('en-US');
  bindUi();
  resizeCanvas();
  buildReadyScene();
  state = 'ready';
  lastFrame = performance.now();
  requestAnimationFrame(loop);
}

init();




