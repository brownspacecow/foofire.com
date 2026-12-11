import * as THREE from 'three';
import { getBest, submitScore } from '../../utils/scores.js';
import { readMuted, writeMuted } from '../../utils/audio-prefs.js';
import { createAutoPause } from '../../utils/auto-pause.js';
import { prefersReducedMotion } from '../../utils/motion.js';
import { createRoom } from './room.js';

/* ------------------------------------------------------------------ *
 * Tiny Trigger — a tiny first-person free-for-all in a giant bedroom.
 *
 * You are a thumb-sized soldier with a bolt-action rifle. Five bots
 * patrol the furniture, take cover behind it and shoot back (their red
 * laser is the warning). Two minutes, endless respawns, score by elims.
 * ------------------------------------------------------------------ */

const GAME_ID = 'tiny-trigger';
const MATCH_TIME = 120;
const MAX_HP = 100;
const BOT_HP = 110;
const MAG_SIZE = 4;
const BOLT_TIME = 0.82;
const RELOAD_TIME = 1.8;
const EYE_HEIGHT = 1.5;
const PLAYER_HEIGHT = 1.7;
const RADIUS = 0.42;
const BOT_RADIUS = 0.5;
const STEP_UP = 0.62;
const GRAVITY = 30;
const JUMP_SPEED = 11;
const WALK_SPEED = 8;
const SPRINT_SPEED = 12;
const SCOPED_SPEED = 4.6;
const MAX_SHOT = 120;
const HIP_FOV = 74;
const SCOPE_FOV = 23;
const START = { x: 8, z: 19, yaw: 0 };

const BOT_NAMES = ['Pip', 'Dot', 'Nub', 'Tock', 'Pebble'];
const BOT_COLORS = [0xff6b6b, 0x4ecdc4, 0xffc93c, 0xa78bfa, 0x65d98a];

const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('has-touch');

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const formatTime = (seconds) => {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
const setText = (element, value) => {
  if (element && element.textContent !== value) element.textContent = value;
};

/* ------------------------------------------------------------------ DOM */

const container = document.querySelector('#game-container');
const $ = (id) => document.getElementById(id);

const els = {
  hud: $('hud'),
  healthPanel: $('health-panel'),
  healthFill: $('health-fill'),
  healthValue: $('health-value'),
  timerPanel: $('timer-panel'),
  timerValue: $('timer-value'),
  scoreValue: $('score-value'),
  scoreBest: $('score-best'),
  ammoPips: $('ammo-pips'),
  weaponState: $('weapon-state'),
  killFeed: $('kill-feed'),
  banner: $('banner'),
  crosshair: $('crosshair'),
  damageVignette: $('damage-vignette'),
  deathCard: $('death-card'),
  deathSeconds: $('death-seconds'),
  lookHint: $('look-hint'),
  joystick: $('joystick'),
  joystickKnob: $('joystick-knob'),
  fireButton: $('fire-button'),
  jumpButton: $('jump-button'),
  reloadButton: $('reload-button'),
  scopeButton: $('scope-button'),
  startOverlay: $('start-overlay'),
  startButton: $('start-button'),
  startBest: $('start-best'),
  endOverlay: $('end-overlay'),
  endKicker: $('end-kicker'),
  endTitle: $('end-title'),
  endLead: $('end-lead'),
  endRank: $('end-rank'),
  endKills: $('end-kills'),
  endDeaths: $('end-deaths'),
  endHeadshots: $('end-headshots'),
  endAccuracy: $('end-accuracy'),
  endStreak: $('end-streak'),
  endBest: $('end-best'),
  againButton: $('again-button'),
  pauseButton: $('pause-button'),
  muteButton: $('mute-button'),
  fullscreenButton: $('fullscreen-button'),
  fallback: $('fallback'),
  status: $('status'),
};

for (let i = 0; i < MAG_SIZE; i += 1) {
  const pip = document.createElement('span');
  pip.className = 'pip';
  els.ammoPips.append(pip);
}

let bestScore = getBest(GAME_ID);
els.startBest.textContent = bestScore.toLocaleString('en-US');
els.scoreBest.textContent = `BEST ${bestScore.toLocaleString('en-US')}`;

/* ---------------------------------------------------------------- sound */

const audio = (() => {
  let context = null;
  let noiseBuffer = null;
  let muted = readMuted('tinyTriggerMuted');

  const ensure = () => {
    if (muted) return null;
    if (!context) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      context = new Ctx();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  };

  const getNoise = (ac) => {
    if (noiseBuffer) return noiseBuffer;
    noiseBuffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 1.2), ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return noiseBuffer;
  };

  const noise = ({ duration = 0.15, gain = 0.08, freq = 1400, q = 0.8, delay = 0 } = {}) => {
    const ac = ensure();
    if (!ac) return;
    const start = ac.currentTime + delay;
    const source = ac.createBufferSource();
    source.buffer = getNoise(ac);
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(140, freq * 0.18), start + duration);
    filter.Q.value = q;
    const amp = ac.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);
    source.start(start);
    source.stop(start + duration + 0.03);
  };

  const tone = ({ freq = 440, to = null, duration = 0.12, gain = 0.05, type = 'sine', delay = 0 } = {}) => {
    const ac = ensure();
    if (!ac) return;
    const start = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(38, to), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  };

  return {
    unlock: () => ensure(),
    isMuted: () => muted,
    setMuted: (value) => {
      muted = value;
    },
    shot: () => {
      noise({ duration: 0.24, gain: 0.13, freq: 2600, q: 0.7 });
      tone({ freq: 110, to: 40, duration: 0.2, gain: 0.12, type: 'triangle' });
    },
    empty: () => tone({ freq: 260, to: 180, duration: 0.06, gain: 0.04, type: 'square' }),
    bolt: () => {
      tone({ freq: 540, to: 380, duration: 0.05, gain: 0.03, type: 'square' });
      tone({ freq: 340, to: 240, duration: 0.06, gain: 0.03, type: 'square', delay: 0.16 });
    },
    reloadStart: () => {
      tone({ freq: 300, to: 200, duration: 0.08, gain: 0.04, type: 'square' });
      tone({ freq: 420, to: 260, duration: 0.1, gain: 0.035, type: 'square', delay: 0.5 });
    },
    reloadEnd: () => {
      tone({ freq: 500, duration: 0.05, gain: 0.04, type: 'square' });
      tone({ freq: 720, duration: 0.07, gain: 0.035, type: 'square', delay: 0.09 });
    },
    hit: (head) => {
      if (head) {
        tone({ freq: 1500, duration: 0.07, gain: 0.05, type: 'triangle' });
        tone({ freq: 2200, duration: 0.1, gain: 0.04, type: 'triangle', delay: 0.05 });
        tone({ freq: 2800, duration: 0.08, gain: 0.03, type: 'sine', delay: 0.1 });
      } else {
        tone({ freq: 1000, duration: 0.05, gain: 0.04, type: 'triangle' });
        tone({ freq: 1400, duration: 0.06, gain: 0.03, type: 'triangle', delay: 0.045 });
      }
    },
    kill: () => {
      tone({ freq: 520, to: 300, duration: 0.16, gain: 0.06, type: 'triangle' });
      tone({ freq: 990, duration: 0.12, gain: 0.04, type: 'triangle', delay: 0.08 });
    },
    hurt: () => {
      noise({ duration: 0.14, gain: 0.07, freq: 700 });
      tone({ freq: 150, to: 70, duration: 0.18, gain: 0.07, type: 'triangle' });
    },
    botShot: (distance) => {
      const gain = clamp(0.1 - distance * 0.002, 0.022, 0.09);
      noise({ duration: 0.16, gain, freq: 1900 });
      tone({ freq: 180, to: 70, duration: 0.13, gain: gain * 0.7, type: 'triangle' });
    },
    jump: () => tone({ freq: 300, to: 520, duration: 0.1, gain: 0.03, type: 'sine' }),
    land: () => tone({ freq: 150, to: 90, duration: 0.08, gain: 0.035, type: 'triangle' }),
    spawn: () => {
      tone({ freq: 420, duration: 0.08, gain: 0.04 });
      tone({ freq: 620, duration: 0.1, gain: 0.04, delay: 0.08 });
      tone({ freq: 880, duration: 0.14, gain: 0.035, delay: 0.16 });
    },
    win: () => {
      [523, 659, 784, 1046].forEach((freq, index) =>
        tone({ freq, duration: 0.22, gain: 0.045, delay: index * 0.1 }),
      );
    },
    lose: () => {
      [392, 330, 262].forEach((freq, index) =>
        tone({ freq, duration: 0.2, gain: 0.04, delay: index * 0.11 }),
      );
    },
  };
})();

/* --------------------------------------------------------------- scene */

const canvas = document.createElement('canvas');
canvas.className = 'game-canvas';

let renderer = null;
let scene = null;
let camera = null;
let room = null;
let pause = null;
let weapon = null;
let muzzleSprite = null;
let muzzleLight = null;
let glowTexture = null;
let clock = 0;
let lastFrame = 0;
let lookIgnoreUntil = 0;
let lockFailed = false;
let hadLock = false;
let lockTimer = 0;
let bannerTimer = 0;
let hitTimer = 0;

const keys = new Set();
const touchMove = { x: 0, y: 0 };
const joystick = { pointerId: null, active: false };
const player = {
  x: START.x,
  y: 0,
  z: START.z,
  vx: 0,
  vz: 0,
  vy: 0,
  yaw: START.yaw,
  pitch: -0.04,
  grounded: true,
  walkPhase: 0,
  speed: 0,
};
const bots = [];
const tracers = [];
const puffs = [];
const confetti = [];
const rings = [];

const state = {
  phase: 'menu',
  paused: false,
  elapsed: 0,
  hp: MAX_HP,
  ammo: MAG_SIZE,
  shots: 0,
  hits: 0,
  kills: 0,
  headshots: 0,
  deaths: 0,
  streak: 0,
  bestStreak: 0,
  quickKills: 0,
  lastKillAt: -99,
  lastHurtAt: -99,
  scoped: false,
  reloading: false,
  reloadEnd: 0,
  nextShotAt: 0,
  autoReloadAt: 0,
  muzzleUntil: 0,
  firing: false,
  recoil: 0,
  shake: 0,
  deathLean: 0,
  respawnAt: 0,
  spawnProtectUntil: 0,
};

const lastHud = { hp: -1, time: -1, kills: -1, ammo: -1, reloading: null };

/* --------------------------------------------------------------- helpers */

function requestLookLock() {
  if (isTouch) return;
  if (typeof canvas.requestPointerLock !== 'function') {
    lockFailed = true;
    updateLookHint();
    return;
  }
  try {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        lockFailed = true;
        updateLookHint();
      });
    }
  } catch (error) {
    lockFailed = true;
    updateLookHint();
  }
  /* Some embedded browsers neither lock nor fire pointerlockerror. If the
     lock has not arrived shortly after asking, fall back to drag-look and
     click-to-shoot instead of leaving the player unarmed. */
  window.clearTimeout(lockTimer);
  lockTimer = window.setTimeout(() => {
    if (document.pointerLockElement !== canvas && state.phase === 'playing') {
      lockFailed = true;
      updateLookHint();
    }
  }, 500);
}

function updateLookHint() {
  if (!els.lookHint) return;
  const locked = document.pointerLockElement === canvas;
  const show = state.phase === 'playing' && !state.paused && !isTouch && !locked;
  els.lookHint.classList.toggle('is-visible', show);
  els.lookHint.textContent =
    canvas.requestPointerLock && !lockFailed ? 'Click to look around' : 'Drag to look around';
}

function showBanner(text, kind = '') {
  els.banner.textContent = text;
  els.banner.className = `banner is-visible${kind ? ` ${kind}` : ''}`;
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => els.banner.classList.remove('is-visible'), 1200);
}

function pushFeed(text) {
  const line = document.createElement('div');
  line.className = 'feed-line';
  line.textContent = text;
  els.killFeed.append(line);
  while (els.killFeed.children.length > 4) els.killFeed.firstElementChild.remove();
  window.setTimeout(() => line.remove(), 4200);
}

function flashCrosshair(head) {
  els.crosshair.classList.add('is-hit');
  if (head) els.crosshair.classList.add('is-head');
  window.clearTimeout(hitTimer);
  hitTimer = window.setTimeout(() => {
    els.crosshair.classList.remove('is-hit', 'is-head');
  }, 150);
}

function clearScope() {
  state.scoped = false;
  els.hud.classList.remove('is-scoped');
  els.scopeButton?.classList.remove('is-on');
}

function setScoped(value) {
  if (value && (state.phase !== 'playing' || state.paused || state.hp <= 0 || state.reloading)) return;
  if (!value) {
    clearScope();
    return;
  }
  state.scoped = true;
  els.hud.classList.add('is-scoped');
  els.scopeButton?.classList.add('is-on');
}

function updateAmmo(force = false) {
  if (!force && lastHud.ammo === state.ammo && lastHud.reloading === state.reloading) return;
  lastHud.ammo = state.ammo;
  lastHud.reloading = state.reloading;
  [...els.ammoPips.children].forEach((pip, index) => {
    pip.classList.toggle('is-spent', index >= state.ammo);
  });
  setText(
    els.weaponState,
    state.reloading ? 'RELOADING…' : state.ammo === 0 ? 'EMPTY' : 'BOLT READY',
  );
  els.weaponState.classList.toggle('is-reloading', state.reloading);
}

function updateHud() {
  const hp = Math.max(0, Math.round(state.hp));
  if (hp !== lastHud.hp) {
    lastHud.hp = hp;
    setText(els.healthValue, String(hp));
    els.healthFill.style.width = `${hp}%`;
    els.healthPanel.classList.toggle('is-low', hp < 35);
  }

  const timeLeft = Math.max(0, Math.ceil(MATCH_TIME - state.elapsed));
  if (timeLeft !== lastHud.time) {
    lastHud.time = timeLeft;
    setText(els.timerValue, formatTime(timeLeft));
    els.timerPanel.classList.toggle('is-urgent', timeLeft <= 20);
  }

  if (state.kills !== lastHud.kills) {
    lastHud.kills = state.kills;
    setText(els.scoreValue, String(state.kills));
  }

  updateAmmo();
}

/* ------------------------------------------------------------------ util */

const tmpVec = new THREE.Vector3();

function angleDelta(target, current) {
  let delta = (target - current) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

function rayBox(ox, oy, oz, dx, dy, dz, box) {
  const minX = box.x - box.hw;
  const maxX = box.x + box.hw;
  const minY = box.y0;
  const maxY = box.y1;
  const minZ = box.z - box.hd;
  const maxZ = box.z + box.hd;

  let tmin = 0;
  let tmax = Infinity;

  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return null;
  } else {
    let t1 = (minX - ox) / dx;
    let t2 = (maxX - ox) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-6) {
    if (oy < minY || oy > maxY) return null;
  } else {
    let t1 = (minY - oy) / dy;
    let t2 = (maxY - oy) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    let t1 = (minZ - oz) / dz;
    let t2 = (maxZ - oz) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin > 0.02 ? tmin : null;
}

function raySphere(origin, dir, cx, cy, cz, radius) {
  /* Project the sphere centre (not the ray origin) onto the ray. Using the
     origin gives a negative projection for anything in front of the camera,
     which rejects every bot the player is looking at. */
  const ox = cx - origin.x;
  const oy = cy - origin.y;
  const oz = cz - origin.z;
  const tca = ox * dir.x + oy * dir.y + oz * dir.z;
  if (tca < 0) return null;
  const d2 = ox * ox + oy * oy + oz * oz - tca * tca;
  const r2 = radius * radius;
  if (d2 > r2) return null;
  const thc = Math.sqrt(r2 - d2);
  const t0 = tca - thc;
  return t0 > 0.02 ? t0 : null;
}

function hasLineOfSight(ax, ay, az, bx, by, bz) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 0.3) return true;
  const nx = dx / distance;
  const ny = dy / distance;
  const nz = dz / distance;
  for (const blocker of room.blockers) {
    const hit = rayBox(ax, ay, az, nx, ny, nz, blocker);
    if (hit !== null && hit < distance - 0.2) return false;
  }
  return true;
}

function castWorld(origin, dir, maxDistance) {
  let nearest = maxDistance;
  for (const blocker of room.blockers) {
    const hit = rayBox(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, blocker);
    if (hit !== null && hit < nearest) nearest = hit;
  }
  return nearest;
}

function castBots(origin, dir, maxDistance) {
  let best = maxDistance;
  let result = null;
  for (const bot of bots) {
    if (!bot.alive) continue;
    const body = raySphere(origin, dir, bot.x, bot.y + 0.94, bot.z, 0.46);
    const head = raySphere(origin, dir, bot.x, bot.y + 1.38, bot.z, 0.28);
    if (head !== null && head < best) {
      best = head;
      result = { bot, head: true, distance: head };
    }
    if (body !== null && body < best) {
      best = body;
      result = { bot, head: false, distance: body };
    }
  }
  return result;
}

function groundAt(x, z, referenceY) {
  let ground = 0;
  for (const collider of room.colliders) {
    if (
      x >= collider.x - collider.hw &&
      x <= collider.x + collider.hw &&
      z >= collider.z - collider.hd &&
      z <= collider.z + collider.hd &&
      collider.y1 <= referenceY + STEP_UP &&
      collider.y1 > ground
    ) {
      ground = collider.y1;
    }
  }
  return ground;
}

function resolvePlayerCollisions() {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const collider of room.colliders) {
      if (collider.y1 <= player.y + STEP_UP) continue;
      if (collider.y0 >= player.y + PLAYER_HEIGHT) continue;
      const minX = collider.x - collider.hw - RADIUS;
      const maxX = collider.x + collider.hw + RADIUS;
      const minZ = collider.z - collider.hd - RADIUS;
      const maxZ = collider.z + collider.hd + RADIUS;
      if (player.x <= minX || player.x >= maxX || player.z <= minZ || player.z >= maxZ) continue;
      const left = player.x - minX;
      const right = maxX - player.x;
      const back = player.z - minZ;
      const front = maxZ - player.z;
      const smallest = Math.min(left, right, back, front);
      if (smallest === left) player.x = minX;
      else if (smallest === right) player.x = maxX;
      else if (smallest === back) player.z = minZ;
      else player.z = maxZ;
    }
  }
}

function resolveBotCollisions(bot) {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const collider of room.colliders) {
      if (collider.y1 <= 0.9) continue;
      if (collider.y0 >= 1.6) continue;
      const minX = collider.x - collider.hw - BOT_RADIUS;
      const maxX = collider.x + collider.hw + BOT_RADIUS;
      const minZ = collider.z - collider.hd - BOT_RADIUS;
      const maxZ = collider.z + collider.hd + BOT_RADIUS;
      if (bot.x <= minX || bot.x >= maxX || bot.z <= minZ || bot.z >= maxZ) continue;
      const left = bot.x - minX;
      const right = maxX - bot.x;
      const back = bot.z - minZ;
      const front = maxZ - bot.z;
      const smallest = Math.min(left, right, back, front);
      if (smallest === left) bot.x = minX;
      else if (smallest === right) bot.x = maxX;
      else if (smallest === back) bot.z = minZ;
      else bot.z = maxZ;
    }
  }
}

/* --------------------------------------------------------------- weapon */

function buildWeapon() {
  weapon = new THREE.Group();
  const metal = new THREE.MeshLambertMaterial({ color: 0x30374b });
  const dark = new THREE.MeshLambertMaterial({ color: 0x191f2c });
  const olive = new THREE.MeshLambertMaterial({ color: 0x59633d });
  const glass = new THREE.MeshLambertMaterial({ color: 0x8fe3ff, emissive: 0x1e5a77 });

  const part = (material, x, y, z, w, h, d) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    weapon.add(mesh);
    return mesh;
  };

  part(olive, 0, -0.01, -0.42, 0.17, 0.2, 0.86);
  part(dark, 0, 0.08, -0.55, 0.1, 0.08, 0.7);
  part(dark, 0, -0.1, -0.62, 0.1, 0.1, 0.28);
  part(dark, 0, -0.12, -0.2, 0.11, 0.24, 0.13);
  part(olive, 0, 0.0, 0.04, 0.15, 0.2, 0.44);
  part(dark, 0, 0.04, 0.25, 0.09, 0.14, 0.28);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.95, 10), metal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.11, -1.24);
  weapon.add(barrel);

  const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10), dark);
  brake.rotation.x = Math.PI / 2;
  brake.position.set(0, 0.11, -1.77);
  weapon.add(brake);

  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.34, 12), dark);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.29, -0.44);
  weapon.add(scope);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), glass);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 0.29, -0.28);
  weapon.add(lens);

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.5), metal);
  legs.position.set(0, -0.08, -1.42);
  weapon.add(legs);

  weapon.userData.muzzle = new THREE.Object3D();
  weapon.userData.muzzle.position.set(0, 0.11, -1.88);
  weapon.add(weapon.userData.muzzle);

  weapon.userData.basePos = new THREE.Vector3(0.31, -0.29, -0.52);
  weapon.position.copy(weapon.userData.basePos);
  weapon.rotation.y = -0.03;
  camera.add(weapon);

  muzzleSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffe8a0,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  muzzleSprite.scale.setScalar(0.5);
  muzzleSprite.position.set(0, 0.11, -1.92);
  muzzleSprite.visible = false;
  weapon.add(muzzleSprite);

  muzzleLight = new THREE.PointLight(0xffe0a0, 0, 6, 2);
  muzzleLight.position.set(0.2, -0.1, -1.2);
  camera.add(muzzleLight);
}

/* ----------------------------------------------------------------- bots */

function makeBarTexture() {
  const canvas2 = document.createElement('canvas');
  canvas2.width = 128;
  canvas2.height = 24;
  const texture = new THREE.CanvasTexture(canvas2);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas: canvas2, ctx: canvas2.getContext('2d'), texture };
}

function createBot(index) {
  const name = BOT_NAMES[index % BOT_NAMES.length];
  const color = BOT_COLORS[index % BOT_COLORS.length];
  const group = new THREE.Group();
  const materials = [];
  const material = (hex, emissive = 0x000000) => {
    const mat = new THREE.MeshLambertMaterial({ color: hex, emissive });
    materials.push(mat);
    return mat;
  };

  const suit = material(color);
  const dark = material(new THREE.Color(color).multiplyScalar(0.55).getHex());
  const vest = material(0x2b2f3c);
  const skin = material(0xf2c49a);
  const metal = material(0x4a5568);
  const visorMaterial = material(0x101a26, 0x113355);

  const part = (mat, x, y, z, w, h, d, parent = group) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const legL = new THREE.Group();
  legL.position.set(-0.16, 0.64, 0);
  group.add(legL);
  part(dark, 0, -0.32, 0, 0.2, 0.58, 0.24, legL);
  part(vest, 0, -0.63, -0.04, 0.24, 0.12, 0.32, legL);

  const legR = new THREE.Group();
  legR.position.set(0.16, 0.64, 0);
  group.add(legR);
  part(dark, 0, -0.32, 0, 0.2, 0.58, 0.24, legR);
  part(vest, 0, -0.63, -0.04, 0.24, 0.12, 0.32, legR);

  part(suit, 0, 0.94, 0, 0.58, 0.54, 0.34);
  part(vest, 0, 0.96, -0.03, 0.62, 0.36, 0.38);
  part(vest, 0, 0.76, 0, 0.58, 0.12, 0.36);
  part(vest, 0, 0.94, 0.22, 0.4, 0.42, 0.2);

  const armL = part(suit, -0.35, 0.94, -0.13, 0.14, 0.44, 0.14);
  armL.rotation.x = -0.9;
  const armR = part(suit, 0.35, 0.92, -0.16, 0.14, 0.42, 0.14);
  armR.rotation.x = -1.0;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10), skin);
  head.position.set(0, 1.36, 0);
  head.castShadow = true;
  group.add(head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), dark);
  helmet.scale.set(1.06, 0.72, 1.06);
  helmet.position.set(0, 1.45, 0);
  helmet.castShadow = true;
  group.add(helmet);

  part(visorMaterial, 0, 1.35, -0.19, 0.34, 0.13, 0.08);
  part(metal, 0, 1.51, 0.02, 0.06, 0.16, 0.06);

  const rifle = new THREE.Group();
  rifle.position.set(0.2, 0.93, -0.12);
  group.add(rifle);
  part(vest, 0, 0, -0.2, 0.09, 0.11, 0.46, rifle);
  part(metal, 0, 0.01, -0.52, 0.05, 0.05, 0.4, rifle);
  part(vest, 0, 0.01, -0.06, 0.08, 0.14, 0.18, rifle);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.01, -0.76);
  rifle.add(muzzle);

  /* marker so bots read at a distance */
  const marker = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  marker.scale.set(0.28, 0.28, 1);
  marker.position.set(0, 2.03, 0);
  group.add(marker);

  const barData = makeBarTexture();
  const bar = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: barData.texture,
      transparent: true,
      depthWrite: false,
    }),
  );
  bar.scale.set(1.25, 0.23, 1);
  bar.position.set(0, 1.92, 0);
  bar.visible = false;
  group.add(bar);

  const laserGeometry = new THREE.BufferGeometry();
  laserGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(6), 3),
  );
  const laser = new THREE.Line(
    laserGeometry,
    new THREE.LineBasicMaterial({
      color: 0xff3b3b,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  laser.frustumCulled = false;
  laser.visible = false;
  scene.add(laser);

  const bot = {
    name,
    color,
    group,
    materials,
    legL,
    legR,
    muzzle,
    laser,
    bar,
    barCtx: barData.ctx,
    barTexture: barData.texture,
    x: 0,
    z: 0,
    y: 0,
    yaw: 0,
    hp: BOT_HP,
    alive: false,
    respawnIn: 0,
    spawnGrace: 0,
    cooldown: 0,
    aiming: 0,
    aimOffset: 0,
    aimPoint: new THREE.Vector3(),
    alert: 0,
    lastSeen: new THREE.Vector3(),
    targetPoint: { x: 0, z: 0 },
    strafeDir: 1,
    strafeTimer: 2,
    walkPhase: 0,
    moving: false,
    stuckTime: 0,
    detour: 0,
    detourDir: { x: 1, z: 0 },
    hurtT: 0,
  };
  group.visible = false;
  scene.add(group);
  bots.push(bot);
}

function drawBotBar(bot) {
  const ctx = bot.barCtx;
  ctx.clearRect(0, 0, 128, 24);
  ctx.fillStyle = 'rgba(8, 4, 18, 0.82)';
  ctx.fillRect(0, 0, 128, 24);
  const ratio = clamp(bot.hp / BOT_HP, 0, 1);
  ctx.fillStyle = ratio > 0.5 ? '#3ddc84' : ratio > 0.25 ? '#ffd93d' : '#ff2e63';
  ctx.fillRect(4, 4, Math.round(120 * ratio), 16);
  bot.barTexture.needsUpdate = true;
}

function chooseSpawn() {
  let chosen = room.spawns[0];
  let best = -Infinity;
  for (const spawn of room.spawns) {
    let nearest = Math.hypot(spawn.x - player.x, spawn.z - player.z);
    for (const bot of bots) {
      if (!bot.alive) continue;
      nearest = Math.min(nearest, Math.hypot(spawn.x - bot.x, spawn.z - bot.z));
    }
    const score = nearest + Math.random() * 3;
    if (score > best) {
      best = score;
      chosen = spawn;
    }
  }
  return chosen;
}

function spawnRing(x, z, color) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.55, 26),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.06, z);
  scene.add(ring);
  rings.push({ ring, t: 0 });
}

function respawnBot(bot) {
  const spawn = chooseSpawn();
  bot.x = spawn.x;
  bot.z = spawn.z;
  bot.y = 0;
  bot.yaw = spawn.yaw;
  bot.hp = BOT_HP;
  bot.alive = true;
  bot.spawnGrace = 1.2;
  bot.cooldown = 1.4 + Math.random() * 1.8;
  bot.aiming = 0;
  bot.alert = 0;
  bot.hurtT = 0;
  bot.moving = false;
  bot.stuckTime = 0;
  bot.detour = 0;
  bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
  bot.strafeTimer = 1.5 + Math.random() * 1.5;
  bot.targetPoint = { x: spawn.x, z: spawn.z };
  bot.group.position.set(bot.x, 0, bot.z);
  bot.group.rotation.y = bot.yaw;
  bot.group.visible = true;
  bot.bar.visible = false;
  bot.laser.visible = false;
  bot.materials.forEach((material) => material.emissive.setHex(0x000000));
  spawnRing(bot.x, bot.z, bot.color);
}

function updateLaser(bot) {
  const from = bot.muzzle.getWorldPosition(tmpVec);
  const position = bot.laser.geometry.getAttribute('position');
  position.setXYZ(0, from.x, from.y, from.z);
  position.setXYZ(1, bot.aimPoint.x, bot.aimPoint.y, bot.aimPoint.z);
  position.needsUpdate = true;
  bot.laser.material.opacity = 0.35 + Math.sin(clock * 24) * 0.18;
}

function beginAim(bot, distance) {
  const targetX = player.x;
  const targetY = player.y + 1.05;
  const targetZ = player.z;
  const dx = targetX - bot.x;
  const dz = targetZ - bot.z;
  const length = Math.hypot(dx, dz) || 1;
  const sideX = -dz / length;
  const sideZ = dx / length;
  const spread = 0.35 + distance * 0.05;
  const angle = Math.random() * Math.PI * 2;
  const magnitude = 0.08 + Math.random() * spread;
  const offsetX = Math.cos(angle) * magnitude;
  const offsetY = Math.sin(angle) * magnitude * 0.55;
  bot.aimPoint.set(targetX + sideX * offsetX, targetY + offsetY, targetZ + sideZ * offsetX);
  bot.aimOffset = Math.hypot(offsetX, offsetY);
  bot.aiming = 0.55;
  bot.laser.visible = true;
  updateLaser(bot);
}

function botFire(bot) {
  bot.laser.visible = false;
  bot.aiming = 0;
  bot.cooldown = 2.1 + Math.random() * 1.9;

  const from = bot.muzzle.getWorldPosition(new THREE.Vector3());
  const direction = bot.aimPoint.clone().sub(from);
  const distance = direction.length();
  if (distance < 0.1) return;
  direction.normalize();
  const wallDistance = castWorld(from, direction, distance);
  const end = from.clone().addScaledVector(direction, Math.min(distance, wallDistance));

  spawnTracer(from, end, 0xff6b6b, 0.14);
  spawnPuff(end, 0xff7b7b, 0.32);
  spawnPuff(from, 0xffd0a0, 0.2);
  audio.botShot(distance);

  if (bot.aimOffset < 0.55 && state.hp > 0 && state.phase === 'playing') {
    hurtPlayer(7 + Math.random() * 6);
  }
}

/* ------------------------------------------------------------ bot update */

function updateBots(dt) {
  const playerAlive = state.phase === 'playing' && state.hp > 0;

  for (const bot of bots) {
    if (!bot.alive) {
      if (state.phase === 'playing') {
        bot.respawnIn -= dt;
        if (bot.respawnIn <= 0) respawnBot(bot);
      }
      continue;
    }

    bot.hurtT = Math.max(0, bot.hurtT - dt);
    bot.materials.forEach((material) =>
      material.emissive.setHex(bot.hurtT > 0 ? 0x552222 : 0x000000),
    );
    bot.spawnGrace = Math.max(0, bot.spawnGrace - dt);
    bot.cooldown -= dt;
    bot.strafeTimer -= dt;
    if (bot.strafeTimer <= 0) {
      bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
      bot.strafeTimer = 1.5 + Math.random() * 1.8;
    }

    const dx = player.x - bot.x;
    const dz = player.z - bot.z;
    const distance = Math.hypot(dx, dz) || 0.001;
    const los =
      playerAlive &&
      distance < 46 &&
      hasLineOfSight(bot.x, 1.2, bot.z, player.x, player.y + 1.2, player.z);

    let moveX = 0;
    let moveZ = 0;
    let speed = 0;

    if (los) {
      bot.alert = 4;
      bot.lastSeen.set(player.x, 0, player.z);
      const aimYaw = Math.atan2(-dx, -dz);
      bot.yaw += clamp(angleDelta(aimYaw, bot.yaw), -6 * dt, 6 * dt);

      const sideX = -dz / distance;
      const sideZ = dx / distance;
      const radial = distance > 15 ? 0.9 : distance < 8 ? -0.9 : 0;
      moveX = sideX * bot.strafeDir + (dx / distance) * radial;
      moveZ = sideZ * bot.strafeDir + (dz / distance) * radial;
      speed = 3.1;

      if (
        bot.aiming === 0 &&
        bot.cooldown <= 0 &&
        bot.spawnGrace <= 0 &&
        distance < 38 &&
        Math.abs(angleDelta(aimYaw, bot.yaw)) < 0.32
      ) {
        beginAim(bot, distance);
      }
    } else {
      bot.alert = Math.max(0, bot.alert - dt);
      if (bot.alert > 0 && playerAlive) {
        const target = bot.lastSeen;
        const tdx = target.x - bot.x;
        const tdz = target.z - bot.z;
        const tdist = Math.hypot(tdx, tdz);
        if (tdist > 0.5) {
          moveX = tdx;
          moveZ = tdz;
          speed = 2.8;
          const desired = Math.atan2(-tdx, -tdz);
          bot.yaw += clamp(angleDelta(desired, bot.yaw), -5 * dt, 5 * dt);
        }
      } else {
        if (
          Math.hypot(bot.targetPoint.x - bot.x, bot.targetPoint.z - bot.z) < 1.6 ||
          Math.random() < 0.2 * dt
        ) {
          let candidate = room.patrols[Math.floor(Math.random() * room.patrols.length)];
          for (let attempt = 0; attempt < 3; attempt += 1) {
            const next = room.patrols[Math.floor(Math.random() * room.patrols.length)];
            if (Math.hypot(next.x - player.x, next.z - player.z) > 6) {
              candidate = next;
              break;
            }
          }
          bot.targetPoint = candidate;
        }
        const tdx = bot.targetPoint.x - bot.x;
        const tdz = bot.targetPoint.z - bot.z;
        const tdist = Math.hypot(tdx, tdz);
        if (tdist > 0.6) {
          moveX = tdx;
          moveZ = tdz;
          speed = 2.7;
          const desired = Math.atan2(-tdx, -tdz);
          bot.yaw += clamp(angleDelta(desired, bot.yaw), -5 * dt, 5 * dt);
        }
      }
    }

    if (bot.aiming > 0) {
      if (!los) {
        bot.aiming = 0;
        bot.laser.visible = false;
      } else {
        bot.aiming -= dt;
        updateLaser(bot);
        if (bot.aiming <= 0) botFire(bot);
        moveX *= 0.35;
        moveZ *= 0.35;
      }
    }

    if (bot.detour > 0) {
      bot.detour -= dt;
      moveX += bot.detourDir.x * 1.6;
      moveZ += bot.detourDir.z * 1.6;
      speed = Math.max(speed, 2.8);
    }

    moveBot(bot, moveX, moveZ, speed, dt);

    bot.group.position.set(bot.x, bot.moving ? Math.abs(Math.sin(bot.walkPhase)) * 0.03 : 0, bot.z);
    bot.group.rotation.y = bot.yaw;
    const swing = bot.moving ? Math.sin(bot.walkPhase) * 0.55 : 0;
    bot.legL.rotation.x = swing;
    bot.legR.rotation.x = -swing;
  }
}

function moveBot(bot, dx, dz, speed, dt) {
  const length = Math.hypot(dx, dz);
  if (length < 0.0001 || speed <= 0) {
    bot.moving = false;
    return;
  }
  const beforeX = bot.x;
  const beforeZ = bot.z;
  bot.x += (dx / length) * speed * dt;
  bot.z += (dz / length) * speed * dt;
  resolveBotCollisions(bot);
  bot.x = clamp(bot.x, room.bounds.minX + 0.6, room.bounds.maxX - 0.6);
  bot.z = clamp(bot.z, room.bounds.minZ + 0.6, room.bounds.maxZ - 0.6);

  const moved = Math.hypot(bot.x - beforeX, bot.z - beforeZ);
  bot.moving = moved > speed * dt * 0.3;
  bot.walkPhase += dt * speed * 1.7;
  if (bot.moving) {
    bot.stuckTime = 0;
  } else {
    bot.stuckTime += dt;
    if (bot.stuckTime > 0.35) {
      bot.stuckTime = 0;
      bot.detour = 0.9;
      const angle = Math.random() * Math.PI * 2;
      bot.detourDir = { x: Math.cos(angle), z: Math.sin(angle) };
    }
  }
}

/* ------------------------------------------------------------ FX helpers */

function spawnTracer(from, to, color, life = 0.1) {
  const geometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(from.x, from.y, from.z),
    new THREE.Vector3(to.x, to.y, to.z),
  ]);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  scene.add(line);
  tracers.push({ line, t: 0, life });
}

function spawnPuff(position, color, size = 0.55) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sprite.position.set(position.x, position.y, position.z);
  sprite.scale.setScalar(size);
  scene.add(sprite);
  puffs.push({ sprite, t: 0, life: 0.32, size });
}

function spawnConfetti(x, y, z, color) {
  for (let i = 0; i < 12; i += 1) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.1),
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffd93d : color }),
    );
    mesh.position.set(x, y + 0.4, z);
    scene.add(mesh);
    confetti.push({
      mesh,
      vx: (Math.random() - 0.5) * 5,
      vy: 3 + Math.random() * 4,
      vz: (Math.random() - 0.5) * 5,
      spin: (Math.random() - 0.5) * 12,
      t: 0,
    });
  }
}

function updateEffects(dt) {
  for (let i = tracers.length - 1; i >= 0; i -= 1) {
    const tracer = tracers[i];
    tracer.t += dt;
    const left = 1 - tracer.t / tracer.life;
    tracer.line.material.opacity = Math.max(0, left) * 0.95;
    if (tracer.t >= tracer.life) {
      scene.remove(tracer.line);
      tracer.line.geometry.dispose();
      tracer.line.material.dispose();
      tracers.splice(i, 1);
    }
  }

  for (let i = puffs.length - 1; i >= 0; i -= 1) {
    const puff = puffs[i];
    puff.t += dt;
    const progress = puff.t / puff.life;
    puff.sprite.scale.setScalar(puff.size * (1 + progress * 2.4));
    puff.sprite.material.opacity = Math.max(0, 0.9 * (1 - progress));
    if (puff.t >= puff.life) {
      scene.remove(puff.sprite);
      puff.sprite.material.dispose();
      puffs.splice(i, 1);
    }
  }

  for (let i = confetti.length - 1; i >= 0; i -= 1) {
    const piece = confetti[i];
    piece.t += dt;
    piece.vy -= 16 * dt;
    piece.mesh.position.x += piece.vx * dt;
    piece.mesh.position.y += piece.vy * dt;
    piece.mesh.position.z += piece.vz * dt;
    piece.mesh.rotation.x += piece.spin * dt;
    piece.mesh.rotation.z += piece.spin * dt;
    const fade = clamp(1 - (piece.t - 0.45) / 0.7, 0, 1);
    piece.mesh.scale.setScalar(fade);
    if (piece.t > 1.2) {
      scene.remove(piece.mesh);
      piece.mesh.geometry.dispose();
      piece.mesh.material.dispose();
      confetti.splice(i, 1);
    }
  }

  for (let i = rings.length - 1; i >= 0; i -= 1) {
    const ring = rings[i];
    ring.t += dt;
    const progress = ring.t / 0.65;
    ring.ring.scale.setScalar(1 + progress * 4);
    ring.ring.material.opacity = Math.max(0, 0.85 * (1 - progress));
    if (ring.t >= 0.65) {
      scene.remove(ring.ring);
      ring.ring.geometry.dispose();
      ring.ring.material.dispose();
      rings.splice(i, 1);
    }
  }
}

/* ---------------------------------------------------------- match flow */

function resetRound() {
  state.elapsed = 0;
  state.hp = MAX_HP;
  state.ammo = MAG_SIZE;
  state.shots = 0;
  state.hits = 0;
  state.kills = 0;
  state.headshots = 0;
  state.deaths = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.quickKills = 0;
  state.lastKillAt = -99;
  state.lastHurtAt = -99;
  state.reloading = false;
  state.reloadEnd = 0;
  state.nextShotAt = 0;
  state.autoReloadAt = 0;
  state.muzzleUntil = 0;
  state.firing = false;
  state.recoil = 0;
  state.shake = 0;
  state.deathLean = 0;
  state.respawnAt = 0;
  state.spawnProtectUntil = 1.5;
  state.lastKillAt = -99;
  clearScope();

  player.x = START.x;
  player.y = 0;
  player.z = START.z;
  player.vx = 0;
  player.vz = 0;
  player.vy = 0;
  player.yaw = START.yaw;
  player.pitch = -0.04;
  player.grounded = true;
  player.walkPhase = 0;

  keys.clear();
  touchMove.x = 0;
  touchMove.y = 0;
  els.joystickKnob.style.transform = 'translate(0, 0)';

  els.deathCard.hidden = true;
  els.killFeed.replaceChildren();
  window.clearTimeout(bannerTimer);
  els.banner.classList.remove('is-visible');

  bots.forEach((bot) => {
    bot.alive = false;
    bot.respawnIn = 0;
    bot.group.visible = false;
    bot.laser.visible = false;
    bot.bar.visible = false;
    bot.aiming = 0;
  });

  tracers.splice(0).forEach((tracer) => {
    scene.remove(tracer.line);
    tracer.line.geometry.dispose();
    tracer.line.material.dispose();
  });
  puffs.splice(0).forEach((puff) => {
    scene.remove(puff.sprite);
    puff.sprite.material.dispose();
  });
  confetti.splice(0).forEach((piece) => {
    scene.remove(piece.mesh);
    piece.mesh.geometry.dispose();
    piece.mesh.material.dispose();
  });
  rings.splice(0).forEach((ring) => {
    scene.remove(ring.ring);
    ring.ring.geometry.dispose();
    ring.ring.material.dispose();
  });

  bots.forEach((bot, index) => {
    respawnBot(bot);
    bot.spawnGrace = 1.2 + index * 0.25;
  });

  lastHud.hp = -1;
  lastHud.time = -1;
  lastHud.kills = -1;
  lastHud.ammo = -1;
  lastHud.reloading = null;
  updateHud();
  updateAmmo(true);
}

function startMatch() {
  audio.unlock();
  state.phase = 'playing';
  els.startOverlay.classList.remove('is-open');
  els.endOverlay.classList.remove('is-open');
  resetRound();
  pause?.sync();
  updateLookHint();
  container.focus({ preventScroll: true });
  if (!isTouch) requestLookLock();
  showBanner('ROUND START', 'is-good');
  els.status.textContent =
    'Round started. Five bots in the bedroom. Two minutes on the clock.';
}

function endMatch() {
  if (state.phase !== 'playing') return;
  state.phase = 'over';
  state.firing = false;
  els.deathCard.hidden = true;
  clearScope();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  updateLookHint();

  const accuracy = state.shots ? Math.round((state.hits / state.shots) * 100) : 0;
  const score = state.kills * 100 + state.headshots * 50;
  const result = submitScore(GAME_ID, score);
  bestScore = result.best;
  els.scoreBest.textContent = `BEST ${bestScore.toLocaleString('en-US')}`;
  els.startBest.textContent = bestScore.toLocaleString('en-US');

  els.endKicker.textContent = result.isBest ? 'New personal best!' : 'Round over';
  els.endTitle.textContent = result.isBest ? 'NEW BEST!' : 'THAT WAS CHAOS';
  els.endLead.textContent = result.isBest
    ? 'You just ran the bedroom. The bots will be talking about that one.'
    : state.kills >= 8
      ? 'The bots are going to need bigger helmets.'
      : state.kills >= 3
        ? 'Not bad for someone the size of a crumb.'
        : 'The furniture won this one. Try the book steps and the soda can for cover.';

  let rank = 'Fresh recruit';
  if (state.kills >= 18) rank = 'Room legend';
  else if (state.kills >= 12) rank = 'Sharpshooter';
  else if (state.kills >= 7) rank = 'Steady hand';
  else if (state.kills >= 3) rank = 'Getting warm';
  els.endRank.textContent = rank;

  els.endKills.textContent = String(state.kills);
  els.endDeaths.textContent = String(state.deaths);
  els.endHeadshots.textContent = String(state.headshots);
  els.endAccuracy.textContent = `${accuracy}%`;
  els.endStreak.textContent = String(state.bestStreak);
  els.endBest.textContent = bestScore.toLocaleString('en-US');

  els.endOverlay.classList.add('is-open');
  els.status.textContent = `Round over. ${state.kills} eliminations, ${state.deaths} deaths, ${accuracy} percent accuracy. Score ${score}.`;
  pause?.sync();
  if (state.kills > 0) audio.win();
  else audio.lose();
}

function die() {
  state.deaths += 1;
  state.streak = 0;
  state.respawnAt = state.elapsed + 3;
  state.firing = false;
  state.reloading = false;
  clearScope();
  els.deathCard.hidden = false;
  setText(els.deathSeconds, '3');
  showBanner('POPPED', 'is-danger');
  audio.lose();
  els.status.textContent = 'You were eliminated. Respawning in three seconds.';
}

function respawnPlayer() {
  const spawn = chooseSpawn();
  player.x = spawn.x;
  player.z = spawn.z;
  player.y = 0;
  player.vx = 0;
  player.vz = 0;
  player.vy = 0;
  player.yaw = spawn.yaw;
  player.pitch = -0.04;
  player.grounded = true;
  state.hp = MAX_HP;
  state.ammo = MAG_SIZE;
  state.reloading = false;
  state.scoped = false;
  state.deathLean = 0;
  state.respawnAt = 0;
  state.spawnProtectUntil = state.elapsed + 1.5;
  state.lastHurtAt = state.elapsed - 10;
  els.deathCard.hidden = true;
  clearScope();
  showBanner('BACK IN THE FIGHT', 'is-good');
  audio.spawn();
  updateHud();
}

function hurtPlayer(amount) {
  if (state.phase !== 'playing' || state.hp <= 0) return;
  if (state.elapsed < state.spawnProtectUntil) return;
  state.hp = Math.max(0, state.hp - amount);
  state.lastHurtAt = state.elapsed;
  state.shake = Math.min(1, state.shake + 0.5);
  els.damageVignette.classList.add('is-hurt');
  window.setTimeout(() => els.damageVignette.classList.remove('is-hurt'), 120);
  audio.hurt();
  if (state.hp <= 0) die();
}

function startReload() {
  if (state.phase !== 'playing' || state.paused || state.hp <= 0) return;
  if (state.reloading || state.ammo === MAG_SIZE) return;
  state.reloading = true;
  state.reloadEnd = state.elapsed + RELOAD_TIME;
  clearScope();
  audio.reloadStart();
}

function requestJump() {
  if (state.phase !== 'playing' || state.paused || state.hp <= 0) return;
  if (!player.grounded) return;
  player.vy = JUMP_SPEED;
  player.grounded = false;
  audio.jump();
}

/* ------------------------------------------------------------- shooting */

function shotSpread() {
  let spread = state.scoped ? 0.0022 : 0.021;
  const speed = Math.hypot(player.vx, player.vz);
  if (speed > 1.5) spread += 0.012;
  if (!player.grounded) spread += 0.022;
  return spread;
}

function aimDirection(spread) {
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);
  if (spread <= 0) return direction;
  const right = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, direction).normalize();
  const angle = Math.random() * Math.PI * 2;
  const radius = Math.sqrt(Math.random()) * spread;
  direction
    .addScaledVector(right, Math.cos(angle) * radius)
    .addScaledVector(up, Math.sin(angle) * radius)
    .normalize();
  return direction;
}

function shoot() {
  if (state.phase !== 'playing' || state.paused || state.hp <= 0) return;
  if (state.reloading) {
    audio.empty();
    return;
  }
  if (state.elapsed < state.nextShotAt) return;
  if (state.ammo <= 0) {
    audio.empty();
    startReload();
    return;
  }

  state.ammo -= 1;
  state.shots += 1;
  state.nextShotAt = state.elapsed + BOLT_TIME;
  state.recoil = Math.min(1, state.recoil + 0.9);
  state.shake = Math.min(0.6, state.shake + 0.12);
  state.muzzleUntil = state.elapsed + 0.06;
  player.pitch = clamp(player.pitch + 0.011, -1.3, 1.3);
  audio.shot();
  window.setTimeout(() => audio.bolt(), 220);

  const origin = camera.position.clone();
  const direction = aimDirection(shotSpread());
  const worldDistance = castWorld(origin, direction, MAX_SHOT);
  const botHit = castBots(origin, direction, worldDistance);
  const end = origin.clone().addScaledVector(direction, botHit ? botHit.distance : worldDistance);

  weapon.updateWorldMatrix(true, false);
  const muzzlePosition = weapon.userData.muzzle.getWorldPosition(new THREE.Vector3());
  spawnTracer(muzzlePosition, end, 0xfff0b0, 0.09);

  const impact = end;
  if (botHit) {
    hitBot(botHit.bot, botHit.head, impact);
  } else {
    spawnPuff(impact, 0xffe1a6, 0.42);
  }

  if (state.ammo === 0) state.autoReloadAt = state.elapsed + 0.5;
  updateAmmo(true);
}

function hitBot(bot, head, point) {
  state.hits += 1;
  flashCrosshair(head);
  audio.hit(head);
  spawnPuff(point, head ? 0xffd93d : 0xff8f8f, head ? 0.6 : 0.42);
  bot.hp -= head ? 140 : 58;
  bot.hurtT = 0.13;
  drawBotBar(bot);
  bot.bar.visible = bot.hp > 0;
  if (bot.hp <= 0) eliminateBot(bot, head);
}

function eliminateBot(bot, head) {
  bot.alive = false;
  bot.hp = 0;
  bot.group.visible = false;
  bot.laser.visible = false;
  bot.bar.visible = false;
  bot.aiming = 0;
  bot.respawnIn = 3.2 + Math.random() * 0.8;

  const now = state.elapsed;
  state.quickKills = now - state.lastKillAt < 3 ? state.quickKills + 1 : 1;
  state.lastKillAt = now;
  state.kills += 1;
  if (head) state.headshots += 1;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);

  spawnConfetti(bot.x, 0.6, bot.z, bot.color);
  spawnPuff(new THREE.Vector3(bot.x, 1, bot.z), 0xfff0c0, 0.9);
  pushFeed(`${bot.name} ${head ? '— headshot!' : 'was popped'}`);
  showBanner(
    head ? 'HEADSHOT' : state.quickKills >= 2 ? `${state.quickKills}× MULTI` : 'ELIMINATED',
    'is-good',
  );
  audio.kill();

  audio.spawn();
  els.status.textContent = `${bot.name} eliminated. ${state.kills} eliminations.`;
  updateHud();
}

/* ---------------------------------------------------------- player update */

function updatePlayer(dt) {
  if (state.hp <= 0) {
    player.vx = 0;
    player.vz = 0;
    return;
  }

  let forward = 0;
  let strafe = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) forward += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) forward -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;
  forward += -touchMove.y;
  strafe += touchMove.x;

  const inputLength = Math.hypot(forward, strafe);
  let wishX = 0;
  let wishZ = 0;
  if (inputLength > 0.08) {
    const normForward = forward / inputLength;
    const normStrafe = strafe / inputLength;
    const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = state.scoped ? SCOPED_SPEED : sprinting ? SPRINT_SPEED : WALK_SPEED;
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    wishX = (-sin * normForward + cos * normStrafe) * speed;
    wishZ = (-cos * normForward - sin * normStrafe) * speed;
    player.walkPhase += dt * speed * 1.6;
  }

  const blend = Math.min(1, dt * 13);
  player.vx += (wishX - player.vx) * blend;
  player.vz += (wishZ - player.vz) * blend;

  player.x += player.vx * dt;
  player.z += player.vz * dt;
  resolvePlayerCollisions();

  for (const bot of bots) {
    if (!bot.alive) continue;
    const dx = player.x - bot.x;
    const dz = player.z - bot.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 0.001 && distance < 0.95) {
      player.x += (dx / distance) * (0.95 - distance);
      player.z += (dz / distance) * (0.95 - distance);
    }
  }

  player.x = clamp(player.x, room.bounds.minX, room.bounds.maxX);
  player.z = clamp(player.z, room.bounds.minZ, room.bounds.maxZ);

  player.vy -= GRAVITY * dt;
  const referenceY = player.y;
  const ground = groundAt(player.x, player.z, referenceY);
  const nextY = player.y + player.vy * dt;
  if (nextY <= ground) {
    if (player.vy < -6) audio.land();
    player.y = ground;
    player.vy = 0;
    player.grounded = true;
  } else {
    player.y = nextY;
    player.grounded = false;
  }

  player.speed = Math.hypot(player.vx, player.vz);
}

function updateMatch(dt) {
  if (state.ammo === 0 && !state.reloading && state.elapsed >= state.autoReloadAt) {
    startReload();
  }

  if (state.reloading && state.elapsed >= state.reloadEnd) {
    state.reloading = false;
    state.ammo = MAG_SIZE;
    state.autoReloadAt = 0;
    audio.reloadEnd();
    updateAmmo(true);
  }

  if (state.hp > 0 && state.elapsed - state.lastHurtAt > 4.5 && state.hp < MAX_HP) {
    state.hp = Math.min(MAX_HP, state.hp + 16 * dt);
  }

  if (state.hp <= 0) {
    setText(els.deathSeconds, String(Math.max(0, Math.ceil(state.respawnAt - state.elapsed))));
    if (state.elapsed >= state.respawnAt) respawnPlayer();
  }

  if (state.firing && state.phase === 'playing' && state.hp > 0) {
    shoot();
  }

  if (state.elapsed >= MATCH_TIME) endMatch();
}

/* ------------------------------------------------------------- weapon fx */

function updateWeapon(dt) {
  if (!weapon || !muzzleSprite) return;

  const walking = player.speed > 0.6 && player.grounded && !state.paused;
  const bobX = walking ? Math.sin(player.walkPhase) * 0.011 : 0;
  const bobY = walking ? Math.abs(Math.cos(player.walkPhase)) * 0.009 : 0;
  const targetX = weapon.userData.basePos.x + bobX;
  const targetY = weapon.userData.basePos.y + bobY - state.recoil * 0.02;
  const targetZ = weapon.userData.basePos.z + state.recoil * 0.13;
  const lerp = 1 - Math.exp(-16 * dt);
  weapon.position.x += (targetX - weapon.position.x) * lerp;
  weapon.position.y += (targetY - weapon.position.y) * lerp;
  weapon.position.z += (targetZ - weapon.position.z) * lerp;
  weapon.rotation.x = -state.recoil * 0.14;

  weapon.visible = !state.scoped && state.phase !== 'menu';

  state.recoil = Math.max(0, state.recoil - dt * 6.2);
  state.shake = Math.max(0, state.shake - dt * 2.4);

  const flash = state.elapsed < state.muzzleUntil && state.phase === 'playing';
  muzzleSprite.visible = flash;
  muzzleSprite.material.rotation = Math.random() * Math.PI;
  muzzleSprite.scale.setScalar(0.42 + Math.random() * 0.25);
  if (muzzleLight) muzzleLight.intensity = flash ? 7 : 0;
}

/* --------------------------------------------------------------- camera */

function updatePlayerCamera(dt) {
  if (!camera) return;

  const targetFov = state.scoped ? SCOPE_FOV : HIP_FOV;
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 13);
    camera.updateProjectionMatrix();
  } else if (camera.fov !== targetFov) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }

  const targetLean = state.hp <= 0 && state.phase === 'playing' ? 1 : 0;
  state.deathLean += (targetLean - state.deathLean) * Math.min(1, dt * 5);

  const reduced = prefersReducedMotion();
  const bob =
    !reduced && player.grounded && player.speed > 0.6
      ? Math.sin(player.walkPhase * 2) * 0.024 * Math.min(1, player.speed / WALK_SPEED)
      : 0;

  camera.position.set(
    player.x,
    player.y + EYE_HEIGHT + bob - state.deathLean * 1.05,
    player.z,
  );
  camera.rotation.order = 'YXZ';
  camera.rotation.set(
    player.pitch + (state.deathLean ? -0.18 * state.deathLean : 0),
    player.yaw,
    state.deathLean * 0.42,
  );

  if (!reduced && state.shake > 0.001) {
    camera.rotation.x += (Math.random() - 0.5) * state.shake * 0.016;
    camera.rotation.y += (Math.random() - 0.5) * state.shake * 0.016;
    camera.rotation.z += (Math.random() - 0.5) * state.shake * 0.02;
  }

  weapon.rotation.y = -0.03 + Math.sin(player.walkPhase) * 0.002;
  weapon.rotation.z = Math.sin(player.walkPhase * 0.5) * 0.002;
}

function updateIdleCamera() {
  if (!camera) return;
  const t = clock * 0.09;
  camera.position.set(Math.sin(t) * 15, 7 + Math.sin(t * 0.8) * 1.4, 15 + Math.cos(t * 0.7) * 3.5);
  camera.lookAt(0, 3.4, 1);
  if (camera.fov !== HIP_FOV) {
    camera.fov = HIP_FOV;
    camera.updateProjectionMatrix();
  }
  if (weapon) weapon.visible = false;
}

/* ----------------------------------------------------------------- loop */

function update(dt) {
  if (state.phase === 'playing' && !state.paused) {
    state.elapsed += dt;
    updatePlayer(dt);
    updateBots(dt);
    updateMatch(dt);
    updateWeapon(dt);
  } else if (state.phase === 'over') {
    updateWeapon(dt);
  }

  room.update(dt, clock);
  updateEffects(dt);
  if (state.phase === 'menu') updateIdleCamera();
  else updatePlayerCamera(dt);
  updateHud();
}

function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  clock += dt;
  update(dt);
  if (renderer) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resize() {
  if (!renderer || !camera) return;
  const width = container.clientWidth;
  const height = container.clientHeight;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

/* ------------------------------------------------------------------ init */

function bindEvents() {
  window.addEventListener('keydown', (event) => {
    if (state.phase === 'playing') {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    }
    keys.add(event.code);
    if (event.repeat) return;
    if (state.phase !== 'playing' || state.paused) return;
    if (event.code === 'Space') requestJump();
    if (event.code === 'KeyR') startReload();
    if (event.code === 'KeyQ') setScoped(!state.scoped);
  });

  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  document.addEventListener('mousemove', (event) => {
    if (state.phase !== 'playing' || state.paused) return;
    if (document.pointerLockElement !== canvas) return;
    if (performance.now() < lookIgnoreUntil) return;
    if (Math.abs(event.movementX) > 150 || Math.abs(event.movementY) > 150) return;
    const sensitivity = state.scoped ? 0.0011 : 0.0022;
    player.yaw -= event.movementX * sensitivity;
    player.pitch = clamp(player.pitch - event.movementY * sensitivity, -1.3, 1.3);
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    updateLookHint();
    if (locked) {
      hadLock = true;
      lockFailed = false;
      window.clearTimeout(lockTimer);
      lookIgnoreUntil = performance.now() + 260;
      updateLookHint();
      return;
    }
    if (hadLock && state.phase === 'playing' && !state.paused) {
      hadLock = false;
      pause?.toggle();
      return;
    }
    hadLock = false;
  });

  document.addEventListener('pointerlockerror', () => {
    lockFailed = true;
    updateLookHint();
  });

  canvas.addEventListener('mousedown', (event) => {
    if (state.phase !== 'playing' || state.paused) return;
    if (event.button === 0) {
      if (isTouch) return;
      /* Pointer-locked play fires on mousedown. When the lock is unavailable
         or blocked, a click fires on pointerup instead so drag-look does not
         fire a shot every time the mouse is pressed. */
      if (document.pointerLockElement === canvas) shoot();
    } else if (event.button === 2) {
      setScoped(!state.scoped);
    }
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /* Drag-look works for touch, and anywhere pointer lock is blocked. */
  let lookPointer = null;
  let lookX = 0;
  let lookY = 0;
  let pressX = 0;
  let pressY = 0;
  let pressMoved = 0;

  canvas.addEventListener('pointerdown', (event) => {
    if (state.phase !== 'playing' || state.paused) return;
    if (event.pointerType === 'mouse' && document.pointerLockElement === canvas) return;
    lookPointer = event.pointerId;
    lookX = event.clientX;
    lookY = event.clientY;
    pressX = event.clientX;
    pressY = event.clientY;
    pressMoved = 0;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      /* pointer capture can be blocked in embedded previews */
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== lookPointer) return;
    const dx = event.clientX - lookX;
    const dy = event.clientY - lookY;
    lookX = event.clientX;
    lookY = event.clientY;
    pressMoved = Math.max(pressMoved, Math.hypot(event.clientX - pressX, event.clientY - pressY));
    const sensitivity = event.pointerType === 'touch' ? 0.0042 : 0.0034;
    player.yaw -= dx * sensitivity;
    player.pitch = clamp(player.pitch - dy * sensitivity, -1.3, 1.3);
  });

  const stopLook = (event) => {
    if (event.pointerId !== lookPointer) return;
    lookPointer = null;
    if (
      event.type === 'pointerup' &&
      event.pointerType === 'mouse' &&
      document.pointerLockElement !== canvas &&
      lockFailed &&
      pressMoved < 7 &&
      state.phase === 'playing' &&
      !state.paused
    ) {
      shoot();
    }
  };
  canvas.addEventListener('pointerup', stopLook);
  canvas.addEventListener('pointercancel', stopLook);

  canvas.addEventListener('click', () => {
    if (state.phase === 'playing' && !state.paused && !isTouch && !lockFailed) requestLookLock();
  });

  /* Virtual joystick */
  const knobRadius = 40;
  const setJoystick = (event) => {
    const rect = els.joystick.getBoundingClientRect();
    let dx = event.clientX - (rect.left + rect.width / 2);
    let dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    if (distance > knobRadius) {
      dx = (dx / distance) * knobRadius;
      dy = (dy / distance) * knobRadius;
    }
    touchMove.x = dx / knobRadius;
    touchMove.y = dy / knobRadius;
    els.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  els.joystick.addEventListener('pointerdown', (event) => {
    joystick.pointerId = event.pointerId;
    joystick.active = true;
    try {
      els.joystick.setPointerCapture(event.pointerId);
    } catch (error) {
      /* ignore */
    }
    setJoystick(event);
    event.preventDefault();
  });

  els.joystick.addEventListener('pointermove', (event) => {
    if (!joystick.active || event.pointerId !== joystick.pointerId) return;
    setJoystick(event);
  });

  const releaseJoystick = (event) => {
    if (event.pointerId !== joystick.pointerId) return;
    joystick.active = false;
    joystick.pointerId = null;
    touchMove.x = 0;
    touchMove.y = 0;
    els.joystickKnob.style.transform = 'translate(0, 0)';
  };
  els.joystick.addEventListener('pointerup', releaseJoystick);
  els.joystick.addEventListener('pointercancel', releaseJoystick);

  const holdFire = (value) => {
    state.firing = value;
    if (value) shoot();
  };
  els.fireButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    try {
      els.fireButton.setPointerCapture(event.pointerId);
    } catch (error) {
      /* ignore */
    }
    holdFire(true);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => {
    els.fireButton.addEventListener(type, () => holdFire(false));
  });

  els.jumpButton.addEventListener('click', requestJump);
  els.reloadButton.addEventListener('click', startReload);
  els.scopeButton.addEventListener('click', () => setScoped(!state.scoped));

  els.startButton.addEventListener('click', startMatch);
  els.againButton.addEventListener('click', startMatch);

  const refreshMute = () => {
    const muted = audio.isMuted();
    els.muteButton.textContent = muted ? '🔇' : '🔊';
    els.muteButton.setAttribute('aria-pressed', String(muted));
    els.muteButton.setAttribute('aria-label', muted ? 'Unmute sounds' : 'Mute sounds');
  };
  els.muteButton.addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    writeMuted(audio.isMuted());
    refreshMute();
  });
  refreshMute();

  if (!document.fullscreenEnabled || !container.requestFullscreen) {
    els.fullscreenButton.hidden = true;
  } else {
    els.fullscreenButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await container.requestFullscreen();
      } catch (error) {
        els.fullscreenButton.hidden = true;
      }
    });
  }

  document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    els.fullscreenButton.textContent = active ? '⤡' : '⛶';
    els.fullscreenButton.setAttribute('aria-pressed', String(active));
    els.fullscreenButton.setAttribute(
      'aria-label',
      active ? 'Leave full screen' : 'Play in full screen',
    );
    window.setTimeout(resize, 60);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      keys.clear();
      state.firing = false;
    }
  });

  els.scopeButton.classList.remove('is-on');
  updateLookHint();
}

function init() {
  container.prepend(canvas);

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (error) {
    renderer = null;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1230);
  scene.fog = new THREE.Fog(0x1a1230, 52, 108);

  camera = new THREE.PerspectiveCamera(HIP_FOV, 1, 0.05, 150);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  glowTexture = (() => {
    const tex = document.createElement('canvas');
    tex.width = 64;
    tex.height = 64;
    const ctx = tex.getContext('2d');
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.35, 'rgba(255, 244, 200, 0.8)');
    gradient.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(tex);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();

  room = createRoom(scene);
  buildWeapon();
  for (let i = 0; i < BOT_NAMES.length; i += 1) createBot(i);

  bindEvents();

  pause = createAutoPause({
    container,
    shouldPause: () => state.phase === 'playing',
    audio,
    muteButton: els.muteButton,
    button: els.pauseButton,
    keys: ['KeyP'],
    message: 'Paused',
    onPause: () => {
      state.paused = true;
      state.firing = false;
      keys.clear();
      touchMove.x = 0;
      touchMove.y = 0;
      clearScope();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      updateLookHint();
    },
    onResume: () => {
      state.paused = false;
      keys.clear();
      lastFrame = performance.now();
      updateLookHint();
      if (!isTouch && state.phase === 'playing') requestLookLock();
    },
  });

  resize();
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resize).observe(container);
  }
  window.addEventListener('resize', resize);

  lastFrame = performance.now();
  requestAnimationFrame(frame);
  updateHud();
  updateAmmo(true);
}

if (typeof window !== 'undefined') {
  if (!document.querySelector('#game-container')) {
    /* Nothing to boot: this module only runs on the game page. */
  } else if (!window.WebGLRenderingContext) {
    els.fallback.hidden = false;
    els.startOverlay.classList.remove('is-open');
    els.status.textContent = 'This game needs WebGL.';
  } else {
    init();
    if (!renderer) {
      els.fallback.hidden = false;
      els.startOverlay.classList.remove('is-open');
      els.status.textContent = 'This game needs WebGL.';
    }
  }
}
