/* ------------------------------------------------------------------ *
 * Drone Drop — game flow, input, scoring and UI
 * ------------------------------------------------------------------ */

import { getBest, submitScore } from '../../utils/scores.js';
import { createAutoPause } from '../../utils/auto-pause.js';
import { prefersReducedMotion } from '../../utils/motion.js';
import * as audio from './audio.js';
import { computeLayout, createBackdrop, renderScene, CRADLE_Y } from './scene.js';
import * as R from './rules.js';
import { clamp } from './rules.js';

const TAU = Math.PI * 2;
const POP_SCALE = (layout) => clamp(layout.dotScale, 0.82, 1.06);

/* ------------------------------------------------------------------ DOM */

const app = document.querySelector('#game-container');
const stage = document.querySelector('#dd-stage');
const canvas = document.querySelector('#dd-canvas');
const ctx = canvas.getContext('2d');

const els = {
  townChip: document.querySelector('#dd-town-chip'),
  town: document.querySelector('#dd-town'),
  scoreChip: document.querySelector('#dd-score-chip'),
  score: document.querySelector('#dd-score'),
  timeChip: document.querySelector('#dd-time-chip'),
  time: document.querySelector('#dd-time'),
  mute: document.querySelector('#dd-mute'),
  pause: document.querySelector('#dd-pause'),
  fullscreen: document.querySelector('#dd-fullscreen'),
  step: document.querySelector('#dd-step'),
  task: document.querySelector('#dd-task'),
  pips: document.querySelector('#dd-pips'),
  action: document.querySelector('#dd-action'),
  actionIcon: document.querySelector('#dd-action-icon'),
  actionLabel: document.querySelector('#dd-action-label'),
  actionSub: document.querySelector('#dd-action-sub'),
  toast: document.querySelector('#dd-toast'),
  overlay: document.querySelector('#dd-overlay'),
  overlayEyebrow: document.querySelector('#dd-overlay-eyebrow'),
  overlayTitle: document.querySelector('#dd-overlay-title'),
  overlayBody: document.querySelector('#dd-overlay-body'),
  overlayBtn: document.querySelector('#dd-overlay-btn'),
  overlayTip: document.querySelector('#dd-overlay-tip'),
};

for (let i = 0; i < R.TAPS_TO_LOAD; i += 1) {
  const pip = document.createElement('span');
  pip.className = 'dd-pip';
  els.pips.append(pip);
}
const pipEls = [...els.pips.children];

/* ------------------------------------------------------------------ State */

let view = { w: 1, h: 1, dpr: 1 };
let layout = computeLayout(1, 1);
let backdrop = createBackdrop(layout);
let autoPause = null;
let last = performance.now();
let overlayAction = null;
let toastTimer = 0;

const state = {
  mode: 'title',
  phase: 'demo',
  phaseT: 0,
  animTime: 0,
  score: 0,
  timeLeft: R.RUN_SECONDS,
  load: 0,
  level: 1,
  mainHits: 0,
  sideHits: 0,
  misses: 0,
  bestStreak: 0,
  streak: 0,
  drops: 0,
  houses: [],
  aim: { x: 0, y: 0 },
  droneX: 0,
  droneY: 0,
  droneTilt: 0,
  hasEgg: false,
  eggSway: 0,
  hover: { kind: 'none', houseId: null },
  shot: null,
  lastResult: null,
  loaderBounce: 0,
  helperBounce: [0, 0],
  cheer: 0,
  sad: 0,
  reticleBounce: 0,
  shake: 0,
  dotFlash: null,
  particles: [],
  popups: [],
  tossEggs: [],
  ripples: [],
  burstTimer: 0,
  tapCount: 0,
  keys: new Set(),
  touch: null,
  mouse: null,
  mouseOver: false,
  best: 0,
  submitted: null,
  isNewBest: false,
};

const uiCache = {
  score: '',
  time: '',
  town: '',
  low: null,
  phaseKey: '',
  loadStr: '',
  pips: -1,
  muted: null,
  fullscreen: null,
};

/* ------------------------------------------------------------------ Helpers */

const isLive = () => state.mode === 'playing' && !(autoPause && autoPause.paused);
const centerAim = () => {
  const b = layout.aimBounds;
  return {
    x: (Math.min(b.x0, b.x1) + Math.max(b.x0, b.x1)) / 2,
    y: (Math.min(b.y0, b.y1) + Math.max(b.y0, b.y1)) / 2,
  };
};

function clampAim(x, y) {
  const b = layout.aimBounds;
  const x0 = Math.min(b.x0, b.x1);
  const x1 = Math.max(b.x0, b.x1);
  const y0 = Math.min(b.y0, b.y1);
  const y1 = Math.max(b.y0, b.y1);
  return { x: clamp(x, x0, x1), y: clamp(y, y0, y1) };
}

function setAim(x, y) {
  state.aim = clampAim(x, y);
}

/**
 * Mouse aim locks onto a house dot as soon as the cursor enters its ring and
 * stays on the last dot when the cursor leaves the sky. That keeps the reticle
 * on the dot while the player moves the mouse down to the DROP EGG button.
 */
function mouseAimAt(point) {
  const live = liveHouses();
  const pad = 20;
  let best = null;
  for (const house of live) {
    const slack = house.type === 'main' ? layout.mainSlack : layout.smallSlack;
    const ring = house.radius + slack + pad;
    const distance = Math.hypot(point.x - house.x, point.y - house.y);
    if (distance <= ring && (!best || distance < best.distance)) best = { house, distance };
  }
  if (best) setAim(best.house.x, best.house.y);
}

function makeHouses(level) {
  return R.buildRound({ level, field: layout.field, scale: layout.dotScale, rng: Math.random });
}

function liveHouses(time = state.animTime) {
  return state.houses.map((house) => {
    const p = R.dotPosition(house, time);
    return { ...house, x: p.x, y: p.y };
  });
}

function cradlePoint() {
  return {
    x: state.droneX,
    y: state.droneY + CRADLE_Y * layout.squadScale,
  };
}

function shouldHum() {
  return (
    state.mode === 'playing' &&
    ['climb', 'aim', 'drop', 'result', 'return'].includes(state.phase)
  );
}

function clearToast() {
  window.clearTimeout(toastTimer);
  if (els.toast) {
    els.toast.classList.remove('is-visible');
    els.toast.textContent = '';
  }
}

function showToast(message) {
  if (!els.toast) return;
  window.clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => els.toast.classList.remove('is-visible'), 1750);
}

function pulse(node, className = 'is-bump') {
  if (!node) return;
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}

/* ------------------------------------------------------------------ DOM sync */

function syncHud(force = false) {
  const scoreText = state.score.toLocaleString('en-US');
  if (force || scoreText !== uiCache.score) {
    uiCache.score = scoreText;
    els.score.textContent = scoreText;
  }
  const timeText = R.formatTime(state.timeLeft);
  if (force || timeText !== uiCache.time) {
    uiCache.time = timeText;
    els.time.textContent = timeText;
  }
  const townText = String(state.level);
  if (force || townText !== uiCache.town) {
    uiCache.town = townText;
    els.town.textContent = townText;
  }
  const low = state.mode === 'playing' && state.timeLeft <= 10.5 && state.timeLeft > 0;
  if (force || low !== uiCache.low) {
    uiCache.low = low;
    els.timeChip.classList.toggle('is-low', low);
  }
}

function syncLoadUi(force = false) {
  const value = clamp(state.load, 0, 1);
  const loadStr = value.toFixed(3);
  if (force || loadStr !== uiCache.loadStr) {
    uiCache.loadStr = loadStr;
    els.action.style.setProperty('--load', loadStr);
  }
  const on = clamp(Math.floor(value * R.TAPS_TO_LOAD + 0.02), 0, R.TAPS_TO_LOAD);
  if (force || on !== uiCache.pips) {
    uiCache.pips = on;
    pipEls.forEach((pip, index) => pip.classList.toggle('is-on', index < on));
  }
}

function phaseCopy() {
  const { mode, phase, lastResult } = state;
  if (mode === 'title' || phase === 'demo') {
    return {
      step: 'READY TO FLY',
      task: 'Load eggs. Fly up. Drop on the golden house.',
      icon: '🥚',
      label: 'READY TO FLY',
      sub: 'Press start to play',
      tone: 'busy',
      disabled: true,
    };
  }
  if (phase === 'reload') {
    return {
      step: 'STEP 1 OF 3 · LOAD',
      task: 'Tap fast to load the egg!',
      icon: '🥚',
      label: 'TAP TO LOAD',
      sub: 'Tap fast · Space works too',
      tone: 'reload',
      disabled: false,
    };
  }
  if (phase === 'climb') {
    return {
      step: 'STEP 2 OF 3 · FLY UP',
      task: 'Drone squad, fly up!',
      icon: '🚁',
      label: 'FLYING UP…',
      sub: 'Next stop: the sky town',
      tone: 'busy',
      disabled: true,
    };
  }
  if (phase === 'aim') {
    return {
      step: 'STEP 3 OF 3 · AIM & DROP',
      task: 'Aim at the golden main house',
      icon: '🎯',
      label: 'DROP EGG!',
      sub: 'Move or drag to aim · Space or click drops',
      tone: 'aim',
      disabled: false,
    };
  }
  if (phase === 'drop') {
    return {
      step: 'EGG AWAY!',
      task: 'Egg away!',
      icon: '💨',
      label: 'EGG AWAY!',
      sub: 'Hold on to your rotors…',
      tone: 'busy',
      disabled: true,
    };
  }
  if (phase === 'result' && lastResult) {
    if (lastResult.kind === 'main') {
      return {
        step: 'DIRECT HIT!',
        task: `Main house! +${lastResult.points}`,
        icon: '🎉',
        label: `+${lastResult.points} POINTS`,
        sub: state.streak > 1 ? `Main-house streak ×${state.streak}` : 'Right on the main house!',
        tone: 'win',
        disabled: true,
      };
    }
    if (lastResult.kind === 'house') {
      return {
        step: 'BONUS DROP!',
        task: `Neighbor house! +${lastResult.points}`,
        icon: '✨',
        label: `+${lastResult.points} POINTS`,
        sub: 'The golden main house is worth more!',
        tone: 'ok',
        disabled: true,
      };
    }
    return {
      step: 'SPLAT!',
      task: 'Missed! Aim for the golden house',
      icon: '💧',
      label: 'MISSED',
      sub: 'Line up the circle for the next egg',
      tone: 'miss',
      disabled: true,
    };
  }
  if (phase === 'return') {
    return {
      step: 'BACK TO BASE',
      task: 'Back down to base camp',
      icon: '⬇️',
      label: 'COMING DOWN…',
      sub: 'Get ready to reload',
      tone: 'busy',
      disabled: true,
    };
  }
  return {
    step: 'SHIFT OVER',
    task: 'Great flying!',
    icon: '🥚',
    label: 'SHIFT OVER',
    sub: 'Play again to beat your best',
    tone: 'busy',
    disabled: true,
  };
}

function syncPhaseUi(force = false) {
  const copy = phaseCopy();
  const key = [state.mode, state.phase, copy.label, copy.task, copy.sub, copy.tone].join('|');
  if (!force && key === uiCache.phaseKey) return;
  uiCache.phaseKey = key;

  els.step.textContent = copy.step;
  els.task.textContent = copy.task;
  els.actionIcon.textContent = copy.icon;
  els.actionLabel.textContent = copy.label;
  els.actionSub.textContent = copy.sub;
  els.action.dataset.phase = copy.tone;
  els.action.disabled = copy.disabled;
}

function refreshMuteUi(force = false) {
  const muted = audio.isMuted();
  if (!force && muted === uiCache.muted) return;
  uiCache.muted = muted;
  els.mute.textContent = muted ? '🔇' : '🔊';
  els.mute.setAttribute('aria-pressed', String(muted));
  els.mute.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  els.mute.title = muted ? 'Sound is off' : 'Sound is on';
}

function refreshFullscreenUi(force = false) {
  const active = Boolean(document.fullscreenElement);
  if (!force && active === uiCache.fullscreen) return;
  uiCache.fullscreen = active;
  els.fullscreen.textContent = active ? '⤡' : '⛶';
  els.fullscreen.setAttribute('aria-pressed', String(active));
  els.fullscreen.setAttribute('aria-label', active ? 'Leave full screen' : 'Play in full screen');
  els.fullscreen.title = active ? 'Leave full screen' : 'Play in full screen';
}

function syncAllUi(force = false) {
  syncHud(force);
  syncPhaseUi(force);
  syncLoadUi(force);
  refreshMuteUi(force);
}

/* ------------------------------------------------------------------ Overlays */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function buildTitleBody() {
  const frag = document.createDocumentFragment();
  frag.append(
    el(
      'p',
      'dd-lead',
      'Three drones, a basket of eggs and a sky full of houses. The big golden dot is the main house — hit it for the most points before the clock runs out!'
    )
  );
  const steps = el('div', 'dd-steps');
  const rows = [
    ['👆', 'Tap fast to load', 'Tap the button or the picture again and again. Slow down and the load drains away.'],
    ['🎯', 'Fly up and aim', 'Fly up to the sky town. Put the plus-sign circle on the golden main house.'],
    ['🥚', 'Drop the egg', 'Press DROP EGG. Main house = 100+ points. Neighbor dots are worth 30.'],
  ];
  for (const [icon, title, text] of rows) {
    const row = el('div', 'dd-step');
    row.append(el('span', 'dd-step-icon', icon));
    const copy = el('div', 'dd-step-copy');
    copy.append(el('strong', '', title), el('span', '', text));
    row.append(copy);
    steps.append(row);
  }
  frag.append(steps);
  return frag;
}

function buildResultsBody() {
  const frag = document.createDocumentFragment();
  const hero = el('div', 'dd-result-hero');
  if (state.isNewBest) hero.append(el('span', 'dd-best-badge', '★ New best!'));
  hero.append(el('strong', 'dd-result-score', state.score.toLocaleString('en-US')));
  hero.append(el('span', 'dd-result-unit', 'points'));
  frag.append(hero);

  const res = R.resultTitle({ mainHits: state.mainHits });
  frag.append(el('p', 'dd-lead dd-result-note', res.note));

  const stats = el('dl', 'dd-stats');
  const rows = [
    ['Main house', state.mainHits],
    ['Neighbor houses', state.sideHits],
    ['Best main streak', state.bestStreak],
    ['Misses', state.misses],
  ];
  for (const [label, value] of rows) {
    const cell = el('div', 'dd-stat');
    cell.append(el('dt', '', label), el('dd', '', String(value)));
    stats.append(cell);
  }
  frag.append(stats);
  frag.append(
    el(
      'p',
      'dd-result-extra',
      `Town reached: ${R.townFor(state.level).name} · Eggs dropped: ${state.drops}`
    )
  );
  return frag;
}

function showOverlay(kind) {
  if (!els.overlay) return;
  els.overlay.hidden = false;
  els.overlay.dataset.kind = kind;

  if (kind === 'title') {
    els.overlayEyebrow.textContent = 'A Foofire sky delivery game';
    els.overlayTitle.textContent = 'Drone Drop';
    els.overlayBody.replaceChildren(buildTitleBody());
    els.overlayBtn.textContent = 'Start the squad';
    els.overlayTip.textContent =
      state.best > 0
        ? `Your best: ${state.best.toLocaleString('en-US')} points · 75 seconds · Touch, mouse or keyboard`
        : '75 seconds · Touch, mouse or keyboard · Free play, no downloads';
    overlayAction = startRun;
  } else {
    const res = R.resultTitle({ mainHits: state.mainHits });
    els.overlayEyebrow.textContent = "Time's up!";
    els.overlayTitle.textContent = res.title;
    els.overlayBody.replaceChildren(buildResultsBody());
    els.overlayBtn.textContent = 'Play again';
    els.overlayTip.textContent =
      state.best > 0
        ? `Best score: ${state.best.toLocaleString('en-US')} points`
        : 'Aim for the golden main house!';
    overlayAction = startRun;
  }

  requestAnimationFrame(() => {
    if (!els.overlay.hidden) els.overlayBtn.focus({ preventScroll: true });
  });
}

function hideOverlay() {
  if (!els.overlay) return;
  els.overlay.hidden = true;
  overlayAction = null;
}

/* ------------------------------------------------------------------ Run flow */

function resetTransient() {
  state.particles = [];
  state.popups = [];
  state.tossEggs = [];
  state.ripples = [];
  state.shot = null;
  state.lastResult = null;
  state.dotFlash = null;
  state.hover = { kind: 'none', houseId: null };
  state.loaderBounce = 0;
  state.helperBounce = [0, 0];
  state.cheer = 0;
  state.sad = 0;
  state.reticleBounce = 0;
  state.shake = 0;
  state.tapCount = 0;
  state.burstTimer = 0;
  state.keys.clear();
  state.touch = null;
}

function setupDemo() {
  resetTransient();
  state.mode = 'title';
  state.phase = 'demo';
  state.phaseT = 0;
  state.score = 0;
  state.timeLeft = R.RUN_SECONDS;
  state.load = 1;
  state.level = 1;
  state.mainHits = 0;
  state.sideHits = 0;
  state.misses = 0;
  state.bestStreak = 0;
  state.streak = 0;
  state.drops = 0;
  state.hasEgg = true;
  state.eggSway = 0;
  state.best = getBest(R.GAME_ID);
  state.isNewBest = false;
  state.houses = makeHouses(1);
  const main = state.houses.find((house) => house.type === 'main');
  if (main) {
    const p = R.dotPosition(main, state.animTime);
    state.aim = clampAim(p.x, p.y);
  } else {
    state.aim = centerAim();
  }
  state.hover = { kind: 'main', houseId: 'main' };
  state.droneX = clamp(state.aim.x, 72 * layout.squadScale, layout.W - 72 * layout.squadScale);
  state.droneY = layout.hoverY;
  state.droneTilt = 0;
  app.classList.remove('is-playing');
  clearToast();
  showOverlay('title');
  syncAllUi(true);
  autoPause?.sync();
}

function startRun() {
  audio.initAudio();
  audio.setFlight(false);
  hideOverlay();
  clearToast();
  resetTransient();
  window.clearTimeout(toastTimer);

  state.mode = 'playing';
  state.phase = 'reload';
  state.phaseT = 0;
  state.score = 0;
  state.timeLeft = R.RUN_SECONDS;
  state.level = 1;
  state.mainHits = 0;
  state.sideHits = 0;
  state.misses = 0;
  state.bestStreak = 0;
  state.streak = 0;
  state.drops = 0;
  state.load = 0;
  state.hasEgg = false;
  state.eggSway = 0;
  state.isNewBest = false;
  state.submitted = null;
  state.houses = makeHouses(1);
  state.aim = centerAim();
  state.droneX = layout.centerX;
  state.droneY = layout.baseDroneY;
  state.droneTilt = 0;

  app.classList.add('is-playing');
  syncAllUi(true);
  autoPause?.sync();
  last = performance.now();
  canvas.focus({ preventScroll: true });
}

function finishRun() {
  if (state.mode !== 'playing') return;
  state.mode = 'over';
  state.phase = 'over';
  state.phaseT = 0;
  state.hasEgg = false;
  state.hover = { kind: 'none', houseId: null };
  state.shot = null;
  state.keys.clear();
  state.touch = null;
  app.classList.remove('is-playing');
  audio.setFlight(false);
  audio.playTimeUp();

  const submission = submitScore(R.GAME_ID, state.score);
  state.submitted = submission;
  state.best = Math.max(submission.best, getBest(R.GAME_ID));
  state.isNewBest = Boolean(submission.isBest && state.score > 0);

  clearToast();
  showOverlay('results');
  autoPause?.sync();
  syncAllUi(true);
}

/* ------------------------------------------------------------------ Actions */

function doTap(point) {
  if (!isLive() || state.phase !== 'reload') return;
  state.load = Math.min(1, state.load + 1 / R.TAPS_TO_LOAD);
  state.loaderBounce = 1;
  state.helperBounce[state.tapCount % 2] = 0.85;
  state.tapCount += 1;

  const from = {
    x: layout.humans.loaderX + (Math.random() - 0.5) * 10 * layout.humanScale,
    y: layout.humans.footY - 46 * layout.humanScale,
  };
  const to = cradlePoint();
  state.tossEggs.push({
    x0: from.x,
    y0: from.y,
    x1: to.x + (Math.random() - 0.5) * 14,
    y1: to.y,
    cx: (from.x + to.x) / 2 + (Math.random() - 0.5) * 26,
    cy: Math.min(from.y, to.y) - 20 - Math.random() * 14,
    t: 0,
    dur: 0.24 + Math.random() * 0.06,
    spin: (Math.random() - 0.5) * 9,
  });
  if (state.tossEggs.length > 12) state.tossEggs.shift();

  if (point) {
    state.ripples.push({ x: point.x, y: point.y, t: 0, dur: 0.32 });
    if (state.ripples.length > 10) state.ripples.shift();
  }

  audio.playTap(state.load);

  if (state.load >= 1 - 1e-6) launchDrone();
  else syncLoadUi();
}

function launchDrone() {
  state.load = 1;
  state.hasEgg = true;
  state.phase = 'climb';
  state.phaseT = 0;
  state.hover = { kind: 'none', houseId: null };

  const x = layout.centerX;
  const y = layout.baseDroneY + CRADLE_Y * layout.squadScale;
  for (let i = 0; i < 9; i += 1) {
    const a = Math.random() * TAU;
    const speed = 30 + Math.random() * 90;
    pushParticle({
      shape: 'puff',
      x: x + (Math.random() - 0.5) * 44 * layout.squadScale,
      y: y + 8 * layout.squadScale,
      vx: Math.cos(a) * speed,
      vy: 24 + Math.abs(Math.sin(a)) * 48,
      life: 0.42 + Math.random() * 0.3,
      maxLife: 0.7,
      size: 7 + Math.random() * 8,
      color: '#b8f5d9',
      gravity: 20,
      drag: 2,
    });
  }
  for (let i = 0; i < 5; i += 1) {
    pushParticle({
      shape: 'star',
      x: x + (Math.random() - 0.5) * 36 * layout.squadScale,
      y: y - 6 * layout.squadScale,
      vx: (Math.random() - 0.5) * 120,
      vy: -40 - Math.random() * 90,
      life: 0.55 + Math.random() * 0.25,
      maxLife: 0.8,
      size: 5 + Math.random() * 4,
      color: '#ffe27a',
      gravity: 30,
      drag: 1.5,
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 8,
    });
  }

  audio.playLaunch();
  audio.setFlight(true, 1.15);
  syncPhaseUi();
  syncLoadUi(true);
}

function enterAim() {
  state.phase = 'aim';
  state.phaseT = 0;
  if (state.mouseOver && state.mouse) mouseAimAt(state.mouse);
  state.aim = clampAim(state.aim.x, state.aim.y);
  state.hover = { kind: 'none', houseId: null };
  syncPhaseUi();
}

function doDrop() {
  if (!isLive() || state.phase !== 'aim') return;
  const live = liveHouses();
  const verdict = R.judgeDrop(state.aim, live, {
    mainSlack: layout.mainSlack,
    smallSlack: layout.smallSlack,
  });
  const scored = R.scoreDrop(verdict.kind, state.streak);
  const start = cradlePoint();
  state.shot = {
    kind: verdict.kind,
    houseId: verdict.houseId,
    points: scored.points,
    streakAfter: scored.streak,
    startX: start.x,
    startY: start.y,
    missX: state.aim.x,
    missY: state.aim.y,
  };
  state.phase = 'drop';
  state.phaseT = 0;
  state.hasEgg = false;
  state.load = 0;
  state.eggSway = 0;
  state.hover = { kind: 'none', houseId: null };
  state.reticleBounce = 1;
  audio.playDrop();
  syncPhaseUi();
  syncLoadUi(true);
}

function enterReturn() {
  state.phase = 'return';
  state.phaseT = 0;
  state.hover = { kind: 'none', houseId: null };
  syncPhaseUi();
}

function startReload() {
  state.phase = 'reload';
  state.phaseT = 0;
  state.load = 0;
  state.hasEgg = false;
  state.shot = null;
  state.dotFlash = null;
  state.lastResult = null;
  state.hover = { kind: 'none', houseId: null };
  state.houses = makeHouses(state.level);
  state.droneX = layout.centerX;
  state.droneY = layout.baseDroneY;
  state.droneTilt = 0;
  state.eggSway = 0;
  syncPhaseUi();
  syncLoadUi(true);
}

function resolveShot() {
  const shot = state.shot;
  if (!shot) return;
  const live = liveHouses();
  let kind = shot.kind;
  let target = null;
  let pos = null;

  if (kind !== 'miss' && shot.houseId) {
    target = live.find((house) => house.id === shot.houseId) || null;
    if (target) pos = { x: target.x, y: target.y };
    else kind = 'miss';
  }
  if (!pos) pos = { x: shot.missX, y: shot.missY };

  const points = kind === 'miss' ? 0 : shot.points;
  const popScale = POP_SCALE(layout);
  state.drops += 1;

  if (kind === 'main') {
    state.streak = shot.streakAfter;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.mainHits += 1;
    state.score += points;
    state.cheer = 1;
    state.sad = 0;
    state.shake = prefersReducedMotion() ? 0 : 0.78;
    addPopup(pos.x, pos.y - (target.radius + 12), `+${points}!`, '#ffe06a', 30 * popScale);
    burstImpact('main', pos.x, pos.y, null);
    pulse(els.scoreChip);
    audio.playImpact('main', state.streak);
  } else if (kind === 'house') {
    state.streak = 0;
    state.sideHits += 1;
    state.score += points;
    state.cheer = Math.max(state.cheer, 0.5);
    state.shake = prefersReducedMotion() ? 0 : 0.26;
    addPopup(pos.x, pos.y - (target.radius + 15), `+${points}`, '#9bf7df', 24 * popScale);
    burstImpact('house', pos.x, pos.y, target.color);
    pulse(els.scoreChip);
    audio.playImpact('house');
  } else {
    state.streak = 0;
    state.misses += 1;
    state.sad = 1;
    state.cheer = 0;
    addPopup(pos.x, pos.y - 14, 'MISS', '#ff9bb0', 22 * popScale);
    burstImpact('miss', pos.x, pos.y, null);
    audio.playImpact('miss');
  }

  state.dotFlash = shot.houseId ? { houseId: shot.houseId, remaining: 0.65, total: 0.65 } : null;
  state.lastResult = { kind, points };

  const newLevel = R.levelFor(state.mainHits);
  if (newLevel > state.level) {
    state.level = newLevel;
    showToast(`Town ${newLevel} · ${R.townFor(newLevel).name}!`);
    pulse(els.townChip);
  }

  state.phase = 'result';
  state.phaseT = 0;
  state.hover = { kind: 'none', houseId: null };
  syncPhaseUi();
  syncHud();
  syncLoadUi(true);
}

/* ------------------------------------------------------------------ Effects */

function pushParticle(particle) {
  if (state.particles.length > 280) state.particles.shift();
  state.particles.push(particle);
}

function addPopup(x, y, text, color, size) {
  state.popups.push({
    x: clamp(x, 76, Math.max(76, layout.W - 76)),
    y: clamp(y, 30, layout.H - 30),
    text,
    color,
    size,
    life: 1.08,
    maxLife: 1.08,
  });
  if (state.popups.length > 4) state.popups.shift();
}

function burstImpact(kind, x, y, colorKey) {
  const reduced = prefersReducedMotion();
  if (kind === 'main') {
    pushParticle({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.55, maxLife: 0.55, size: 10, color: '#ffe27a', gravity: 0, drag: 0 });
    pushParticle({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.78, maxLife: 0.78, size: 6, color: '#ffd93d', gravity: 0, drag: 0 });
    const colors = ['#ffd93d', '#fff3b0', '#ffb347', '#fff8e7', '#ff9bb0'];
    const count = reduced ? 13 : 34;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * TAU;
      const speed = 80 + Math.random() * 235;
      const pick = Math.random();
      const shape = pick < 0.32 ? 'star' : pick < 0.56 ? 'plus' : pick < 0.82 ? 'confetti' : 'dot';
      pushParticle({
        shape,
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 45,
        life: 0.62 + Math.random() * 0.55,
        maxLife: 1.17,
        size: (shape === 'plus' ? 7.5 : 5.5) + Math.random() * 4.5,
        color: colors[i % colors.length],
        gravity: 300,
        drag: 1.55,
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 10,
      });
    }
    return;
  }

  if (kind === 'house') {
    const style = colorKey && ['sky', 'pink', 'mint', 'lilac', 'peach'].includes(colorKey)
      ? colorKey
      : 'sky';
    const palette = {
      sky: ['#d4f6ff', '#6cd8ff', '#fff8e7'],
      pink: ['#ffe2f0', '#ff9bcf', '#fff8e7'],
      mint: ['#dcfff5', '#7ef0c8', '#fff8e7'],
      lilac: ['#efe6ff', '#c2a8ff', '#fff8e7'],
      peach: ['#ffecd8', '#ffb77f', '#fff8e7'],
    }[style];
    pushParticle({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.5, maxLife: 0.5, size: 8, color: palette[1], gravity: 0, drag: 0 });
    const count = reduced ? 8 : 17;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * TAU;
      const speed = 55 + Math.random() * 140;
      const pick = Math.random();
      const shape = pick < 0.4 ? 'dot' : pick < 0.7 ? 'star' : 'confetti';
      pushParticle({
        shape,
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 30,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        size: 4.5 + Math.random() * 4,
        color: palette[i % palette.length],
        gravity: 220,
        drag: 1.7,
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 9,
      });
    }
    return;
  }

  pushParticle({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.42, maxLife: 0.42, size: 7, color: '#ffd0da', gravity: 0, drag: 0 });
  const count = reduced ? 5 : 10;
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * TAU;
    const speed = 22 + Math.random() * 55;
    pushParticle({
      shape: 'puff',
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed + 12,
      life: 0.42 + Math.random() * 0.28,
      maxLife: 0.7,
      size: 7 + Math.random() * 7,
      color: i % 2 ? '#d9cffc' : '#ffd0da',
      gravity: 26,
      drag: 2.1,
    });
  }
  for (let i = 0; i < 4; i += 1) {
    pushParticle({
      shape: 'confetti',
      x,
      y,
      vx: (Math.random() - 0.5) * 90,
      vy: -30 - Math.random() * 50,
      life: 0.55 + Math.random() * 0.25,
      maxLife: 0.8,
      size: 4 + Math.random() * 3,
      color: '#ff9bb0',
      gravity: 260,
      drag: 1.4,
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 9,
    });
  }
}

function updateParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    const drag = Math.exp(-(p.drag || 0) * dt);
    p.vx *= drag;
    p.vy = p.vy * drag + (p.gravity || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot = (p.rot || 0) + (p.vr || 0) * dt;
  }
}

function updatePopups(dt) {
  for (let i = state.popups.length - 1; i >= 0; i -= 1) {
    state.popups[i].life -= dt;
    if (state.popups[i].life <= 0) state.popups.splice(i, 1);
  }
}

function updateTossEggs(dt) {
  for (let i = state.tossEggs.length - 1; i >= 0; i -= 1) {
    state.tossEggs[i].t += dt;
    if (state.tossEggs[i].t >= state.tossEggs[i].dur) state.tossEggs.splice(i, 1);
  }
}

function updateRipples(dt) {
  for (let i = state.ripples.length - 1; i >= 0; i -= 1) {
    state.ripples[i].t += dt;
    if (state.ripples[i].t >= state.ripples[i].dur) state.ripples.splice(i, 1);
  }
}

/* ------------------------------------------------------------------ Update */

function updateDemo(dt) {
  state.phaseT += dt;
  const main = state.houses.find((house) => house.type === 'main');
  if (main) {
    const p = R.dotPosition(main, state.animTime);
    state.aim = clampAim(p.x, p.y);
    state.hover = { kind: 'main', houseId: 'main' };
    state.burstTimer -= dt;
    if (state.burstTimer <= 0 && !prefersReducedMotion()) {
      state.burstTimer = 0.34;
      const a = Math.random() * TAU;
      const radius = main.radius + 14 + Math.random() * 16;
      pushParticle({
        shape: Math.random() < 0.5 ? 'star' : 'plus',
        x: p.x + Math.cos(a) * radius,
        y: p.y + Math.sin(a) * radius,
        vx: (Math.random() - 0.5) * 14,
        vy: -18 - Math.random() * 14,
        life: 0.8 + Math.random() * 0.3,
        maxLife: 1.1,
        size: 4 + Math.random() * 3,
        color: Math.random() < 0.6 ? '#ffe27a' : '#fff8e7',
        gravity: -6,
        drag: 0.5,
        rot: a,
        vr: 0.8,
      });
    }
  }
  const targetX = clamp(state.aim.x, 72 * layout.squadScale, Math.max(72 * layout.squadScale, layout.W - 72 * layout.squadScale));
  state.droneX = R.damp(state.droneX, targetX, 2.6, dt);
  state.droneY = layout.hoverY + Math.sin(state.animTime * 2.1) * 4;
  state.droneTilt = Math.sin(state.animTime * 1.4) * 0.025;
  state.eggSway = Math.sin(state.animTime * 2.3) * 0.08;
  state.hasEgg = true;
  state.load = 1;
}

function aimWithKeys(dt) {
  const k = state.keys;
  if (!k.size) return;
  let dx = 0;
  let dy = 0;
  if (k.has('ArrowRight') || k.has('KeyD')) dx += 1;
  if (k.has('ArrowLeft') || k.has('KeyA')) dx -= 1;
  if (k.has('ArrowDown') || k.has('KeyS')) dy += 1;
  if (k.has('ArrowUp') || k.has('KeyW')) dy -= 1;
  if (!dx && !dy) return;
  const len = Math.hypot(dx, dy);
  const speed = 300;
  setAim(state.aim.x + (dx / len) * speed * dt, state.aim.y + (dy / len) * speed * dt);
}

function update(dt) {
  state.animTime += dt;

  state.loaderBounce *= Math.exp(-8 * dt);
  state.helperBounce[0] *= Math.exp(-8 * dt);
  state.helperBounce[1] *= Math.exp(-8 * dt);
  if (state.loaderBounce < 0.002) state.loaderBounce = 0;
  if (state.helperBounce[0] < 0.002) state.helperBounce[0] = 0;
  if (state.helperBounce[1] < 0.002) state.helperBounce[1] = 0;
  state.cheer = Math.max(0, state.cheer - dt * 1.5);
  state.sad = Math.max(0, state.sad - dt * 1.4);
  state.reticleBounce *= Math.exp(-12 * dt);
  state.shake = Math.max(0, state.shake - dt * 4.2);
  if (state.dotFlash) {
    state.dotFlash.remaining -= dt;
    if (state.dotFlash.remaining <= 0) state.dotFlash = null;
  }
  updateParticles(dt);
  updatePopups(dt);
  updateTossEggs(dt);
  updateRipples(dt);

  if (state.mode === 'title' || state.phase === 'demo') {
    updateDemo(dt);
    return;
  }
  if (state.mode !== 'playing') return;

  /* Countdown clock. */
  const prevSec = Math.ceil(state.timeLeft);
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  const sec = Math.ceil(state.timeLeft);
  if (sec !== prevSec && sec > 0 && sec <= 10) audio.playTick();

  state.phaseT += dt;

  switch (state.phase) {
    case 'reload': {
      state.load = Math.max(0, state.load - R.LOAD_DECAY * dt);
      state.droneX = R.damp(state.droneX, layout.centerX, 7, dt);
      state.droneY = layout.baseDroneY + Math.sin(state.animTime * 2.2) * 2.2;
      state.droneTilt = R.damp(state.droneTilt, 0, 8, dt);
      state.eggSway = 0;
      state.cheer = Math.max(0, state.cheer - dt * 0.4);
      break;
    }
    case 'climb': {
      const t = clamp(state.phaseT / R.CLIMB_TIME, 0, 1);
      const e = R.easeInOutCubic(t);
      state.droneX = layout.centerX;
      state.droneY = R.lerp(layout.baseDroneY, layout.hoverY, e) + Math.sin(state.animTime * 5) * 1.6 * (1 - e);
      state.droneTilt = Math.sin(t * Math.PI) * 0.05 * Math.sin(state.animTime * 3);
      state.eggSway = Math.sin(state.animTime * 6) * 0.1 * (1 - e);
      if (t >= 1) enterAim();
      break;
    }
    case 'aim': {
      aimWithKeys(dt);
      const prevX = state.droneX;
      const margin = 66 * layout.squadScale;
      const targetX = clamp(state.aim.x, margin, Math.max(margin, layout.W - margin));
      state.droneX = R.damp(state.droneX, targetX, 6, dt);
      state.droneY = layout.hoverY + Math.sin(state.animTime * 2.4) * 3.5;
      const vx = (state.droneX - prevX) / Math.max(dt, 1 / 120);
      state.droneTilt = R.damp(
        state.droneTilt,
        clamp(vx * 0.0007 + Math.sin(state.animTime * 1.7) * 0.018, -0.14, 0.14),
        8,
        dt
      );
      state.eggSway = Math.sin(state.animTime * 2.7) * 0.07 + state.droneTilt * 0.8;

      const live = liveHouses();
      const verdict = R.judgeDrop(state.aim, live, {
        mainSlack: layout.mainSlack,
        smallSlack: layout.smallSlack,
      });
      state.hover =
        verdict.kind === 'miss'
          ? { kind: 'none', houseId: null }
          : { kind: verdict.kind, houseId: verdict.houseId };
      break;
    }
    case 'drop': {
      const t = clamp(state.phaseT / R.DROP_TIME, 0, 1);
      state.droneY = layout.hoverY + Math.sin(state.animTime * 2.4) * 3.5;
      const margin = 66 * layout.squadScale;
      state.droneX = R.damp(state.droneX, clamp(state.aim.x, margin, Math.max(margin, layout.W - margin)), 6, dt);
      state.droneTilt = R.damp(state.droneTilt, 0, 8, dt);
      state.eggSway = 0;
      if (t >= 1) resolveShot();
      break;
    }
    case 'result': {
      state.droneY = layout.hoverY + Math.sin(state.animTime * 2.4) * 3.5;
      state.droneTilt = R.damp(state.droneTilt, 0, 8, dt);
      if (state.phaseT >= R.RESULT_TIME) {
        if (state.timeLeft <= 0) {
          finishRun();
          return;
        }
        enterReturn();
      }
      break;
    }
    case 'return': {
      const t = clamp(state.phaseT / R.RETURN_TIME, 0, 1);
      const e = R.easeInOutCubic(t);
      state.droneX = R.damp(state.droneX, layout.centerX, 6, dt);
      state.droneY = R.lerp(layout.hoverY, layout.baseDroneY, e);
      state.droneTilt = R.damp(state.droneTilt, 0, 8, dt);
      state.eggSway = 0;
      if (t >= 1) startReload();
      break;
    }
    default:
      break;
  }

  if (state.mode !== 'playing') return;
  if (state.timeLeft <= 0 && state.phase !== 'drop' && state.phase !== 'result') {
    finishRun();
    return;
  }

  syncHud();
  syncLoadUi();
}

/* ------------------------------------------------------------------ Resize */

function reflow() {
  const b = layout.aimBounds;
  state.aim = clampAim(state.aim.x, state.aim.y);
  void b;

  if (state.mode === 'title') {
    state.houses = makeHouses(1);
    const main = state.houses.find((house) => house.type === 'main');
    if (main) {
      const p = R.dotPosition(main, state.animTime);
      state.aim = clampAim(p.x, p.y);
      state.hover = { kind: 'main', houseId: 'main' };
    }
    state.droneX = clamp(state.aim.x, 72 * layout.squadScale, Math.max(72 * layout.squadScale, layout.W - 72 * layout.squadScale));
    state.droneY = layout.hoverY;
    return;
  }

  if (state.mode === 'playing' && ['reload', 'climb', 'aim'].includes(state.phase)) {
    state.houses = makeHouses(state.level);
    if (state.phase === 'aim') state.aim = clampAim(state.aim.x, state.aim.y);
    if (state.phase === 'reload') {
      state.droneX = layout.centerX;
      state.droneY = layout.baseDroneY;
    }
  } else if (state.mode === 'playing') {
    state.aim = clampAim(state.aim.x, state.aim.y);
  } else if (state.mode === 'over') {
    state.droneX = clamp(state.droneX, 72 * layout.squadScale, Math.max(72 * layout.squadScale, layout.W - 72 * layout.squadScale));
  }
}

function resize() {
  if (!stage) return;
  const rect = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (w === view.w && h === view.h && dpr === view.dpr) return;

  view = { w, h, dpr };
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  layout = computeLayout(w, h);
  backdrop = createBackdrop(layout);
  reflow();
}

/* ------------------------------------------------------------------ Input */

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * view.w,
    y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * view.h,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  audio.initAudio();
  canvas.focus({ preventScroll: true });
  if (!isLive()) return;
  const point = canvasPoint(event);

  if (state.phase === 'reload') {
    if (event.pointerType !== 'mouse' || event.button === 0) doTap(point);
    return;
  }

  if (state.phase === 'aim') {
    if (event.pointerType === 'touch') {
      state.touch = {
        id: event.pointerId,
        startX: point.x,
        startY: point.y,
      };
      setAim(point.x, point.y);
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (error) {
        /* Pointer capture is optional. */
      }
    } else if (event.button === 0) {
      mouseAimAt(point);
      doDrop();
    }
  }
});

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);

  if (event.pointerType !== 'touch') {
    state.mouse = point;
    state.mouseOver = true;
  }

  if (!isLive() || state.phase !== 'aim') return;

  if (event.pointerType === 'touch') {
    if (!state.touch || state.touch.id !== event.pointerId) return;
    const dx = point.x - state.touch.startX;
    const dy = point.y - state.touch.startY;
    const drag = Math.hypot(dx, dy);
    const lift = layout.touchLift * clamp(drag / 46, 0, 1);
    setAim(point.x, point.y - lift);
    return;
  }
  mouseAimAt(point);
});

canvas.addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'touch') state.mouseOver = false;
});

function endTouch(event) {
  if (!state.touch) return;
  if (event.pointerId !== undefined && event.pointerId !== state.touch.id) return;
  state.touch = null;
}
canvas.addEventListener('pointerup', endTouch);
canvas.addEventListener('pointercancel', endTouch);
canvas.addEventListener('lostpointercapture', () => {
  state.touch = null;
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

const GAME_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
]);

window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target;
  const tag = target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;

  const interactive = Boolean(target?.closest?.('button, a, input, select, textarea'));
  const actionKey = event.code === 'Space' || event.code === 'Enter';

  if (state.mode !== 'playing') return;
  if (autoPause?.paused) return;

  if (actionKey) {
    if (interactive) return;
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    audio.initAudio();
    if (state.phase === 'reload') doTap(null);
    else if (state.phase === 'aim') doDrop();
    return;
  }

  if (GAME_KEYS.has(event.code)) {
    event.preventDefault();
    audio.initAudio();
    state.keys.add(event.code);
  }
});

window.addEventListener('keyup', (event) => {
  state.keys.delete(event.code);
});

window.addEventListener('blur', () => {
  state.keys.clear();
  state.touch = null;
});

els.action.addEventListener('click', () => {
  audio.initAudio();
  if (!isLive()) return;
  if (state.phase === 'reload') doTap(null);
  else if (state.phase === 'aim') doDrop();
});

els.overlayBtn.addEventListener('click', () => {
  audio.initAudio();
  audio.playUi();
  const action = overlayAction;
  if (typeof action === 'function') action();
});

els.mute.addEventListener('click', () => {
  audio.initAudio();
  audio.toggleMuted();
  refreshMuteUi();
  if (state.mode === 'playing' && !autoPause?.paused) canvas.focus({ preventScroll: true });
});

const canFullscreen = Boolean(document.fullscreenEnabled && app?.requestFullscreen);

els.fullscreen.addEventListener('click', async () => {
  audio.initAudio();
  if (!canFullscreen) return;
  try {
    if (!document.fullscreenElement) await app.requestFullscreen();
    else await document.exitFullscreen();
  } catch (error) {
    /* Some browsers block full screen; the game plays the same either way. */
  }
  if (state.mode === 'playing' && !autoPause?.paused) canvas.focus({ preventScroll: true });
});

document.addEventListener('fullscreenchange', () => {
  refreshFullscreenUi();
  requestAnimationFrame(resize);
});

/* ------------------------------------------------------------------ Frame */

function draw() {
  if (!ctx) return;
  renderScene(ctx, view, layout, backdrop, state);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  autoPause?.sync();
  if (autoPause?.paused) return;

  update(dt);
  draw();
  audio.setFlight(shouldHum(), state.phase === 'climb' ? 1.15 : 1);
}

/* ------------------------------------------------------------------ Boot */

function boot() {
  if (!app || !canvas || !ctx) return;

  if (!canFullscreen) els.fullscreen.hidden = true;

  autoPause = createAutoPause({
    container: app,
    audio,
    muteButton: els.mute,
    button: els.pause,
    shouldPause: () => state.mode === 'playing',
    message: 'Delivery paused',
    onPause: () => {
      state.keys.clear();
      state.touch = null;
      audio.setFlight(false);
    },
    onResume: () => {
      state.keys.clear();
      last = performance.now();
      canvas.focus({ preventScroll: true });
    },
  });

  refreshMuteUi(true);
  refreshFullscreenUi(true);
  resize();

  window.addEventListener('resize', resize);
  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(stage);
  }

  setupDemo();
  requestAnimationFrame(frame);

  if (new URLSearchParams(window.location.search).has('debug')) {
    window.__dd = {
      state,
      get layout() {
        return layout;
      },
      liveHouses,
      startRun,
      doTap,
      doDrop,
      finishRun,
      setAim,
      startReload,
    };
  }
}

boot();
