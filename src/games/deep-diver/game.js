/* ------------------------------------------------------------------ *
 * Deep Diver Aquarium
 * A cosy ocean game: dive a very big reef for treasure and sea friends,
 * then run the little aquarium shop that grew out of your collection.
 * ------------------------------------------------------------------ */

import {
  GAME_ID,
  STARTING_COINS,
  STARTER_TANK,
  FINDS,
  CREATURES,
  itemById,
  TOTAL_DISCOVERIES,
  UPGRADES,
  UPGRADE_BY_ID,
  upgradeCost,
  bagSize,
  airSeconds,
  swimSpeed,
  catchRadius,
  tankSlots,
  tankCount,
  displaySlots,
  rollFind,
  rollCreature,
} from './content.js';
import { submitScore } from '../../utils/scores.js';
import { readMuted, writeMuted } from '../../utils/audio-prefs.js';
import { prefersReducedMotion } from '../../utils/motion.js';

// ------------------------------------------------------------- helpers
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const rand = (min, max) => min + Math.random() * (max - min);
const TAU = Math.PI * 2;
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

const formatCoins = (value) => Math.max(0, Math.floor(value)).toLocaleString('en-US');

const setText = (element, text) => {
  if (element && element.textContent !== text) element.textContent = text;
};

const rgb = ([r, g, b]) => `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

const mix = (from, to, t) => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
  from[2] + (to[2] - from[2]) * t,
];

// ------------------------------------------------------------------ DOM
const container = document.querySelector('#game-container');
const canvas = document.querySelector('#ocean');
const ctx = canvas.getContext('2d');
const tankCanvas = document.querySelector('#tanks-canvas');
const tankCtx = tankCanvas ? tankCanvas.getContext('2d') : null;

const coinCount = document.querySelector('#coin-count');
const visitorCount = document.querySelector('#visitor-count');
const incomeRate = document.querySelector('#income-rate');
const bagCount = document.querySelector('#bag-count');
const messageEl = document.querySelector('#message');
const surfaceButton = document.querySelector('#surface-button');
const shopButton = document.querySelector('#shop-button');
const fullscreenButton = document.querySelector('#fullscreen-button');
const muteButton = document.querySelector('#mute-button');
const airWrap = document.querySelector('#air-wrap');
const airFill = document.querySelector('#air-fill');
const depthLabel = document.querySelector('#depth-label');
const banner = document.querySelector('#banner');
const bannerTitle = document.querySelector('#banner-title');
const bannerMeta = document.querySelector('#banner-meta');
const overlay = document.querySelector('#overlay');
const startButton = document.querySelector('#start-button');
const overlayStats = document.querySelector('#overlay-stats');
const gameShell = document.querySelector('.dd-game');

const shopView = document.querySelector('#shop-view');
const shopCoins = document.querySelector('#shop-coins');
const shopIncome = document.querySelector('#shop-income');
const shopSub = document.querySelector('#shop-sub');
const diveButton = document.querySelector('#dive-button');
const shopClose = document.querySelector('#shop-close');
const shopTabs = [...document.querySelectorAll('[data-tab]')];
const shopPanes = [...document.querySelectorAll('.shop-pane')];

const haulList = document.querySelector('#haul-list');
const haulEmpty = document.querySelector('#haul-empty');
const sellAllButton = document.querySelector('#sell-all-button');
const sellExtrasButton = document.querySelector('#sell-extras-button');
const tankGrid = document.querySelector('#tank-grid');
const addBar = document.querySelector('#add-bar');
const addTitle = document.querySelector('#add-title');
const addList = document.querySelector('#add-list');
const caseSlots = document.querySelector('#case-slots');
const casePicker = document.querySelector('#case-picker');
const caseEmpty = document.querySelector('#case-empty');
const upgradeList = document.querySelector('#upgrade-list');
const dexCount = document.querySelector('#dex-count');
const dexGrid = document.querySelector('#dex-grid');

// ------------------------------------------------------------ constants
const SAVE_KEY = 'deepDiverAquarium.v1';
const BANNER_MS = 2000;
const GRAB_COOLDOWN = 0.7;

const WORLD = { w: 2200, h: 1420 };
const BOUNDS = { minX: 48, maxX: WORLD.w - 48, minY: 78, maxY: WORLD.h - 58 };
const FLOOR_Y = WORLD.h - 330;
const FIND_TARGET = 84;
const CREATURE_TARGET = 24;

// ------------------------------------------------------------------ sound
const sound = (() => {
  let audio = null;
  let muted = false;

  const ensure = () => {
    if (muted) return null;
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audio = new Ctx();
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  };

  const tone = (freq, duration, options = {}) => {
    const ac = ensure();
    if (!ac) return;
    const { type = 'sine', gain = 0.04, delay = 0, slide = null } = options;
    const start = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  };

  return {
    unlock: () => ensure(),
    isMuted: () => muted,
    setMuted: (value) => {
      muted = value;
    },
    pickup: (worth) => {
      tone(660, 0.07, { type: 'triangle', gain: 0.035 });
      tone(990, 0.1, { type: 'triangle', gain: 0.03, delay: 0.05 });
      if (worth > 100) tone(1320, 0.16, { type: 'triangle', gain: 0.03, delay: 0.12 });
    },
    friend: () => {
      tone(520, 0.08, { type: 'sine', gain: 0.045 });
      tone(700, 0.1, { type: 'sine', gain: 0.04, delay: 0.06 });
      tone(950, 0.14, { type: 'sine', gain: 0.035, delay: 0.13 });
    },
    net: () => {
      tone(300, 0.1, { type: 'square', gain: 0.02, slide: 620 });
    },
    sell: (worth) => {
      tone(880, 0.06, { type: 'square', gain: 0.025 });
      tone(1180, 0.1, { type: 'square', gain: 0.025, delay: 0.05 });
      if (worth > 150) tone(1560, 0.15, { type: 'square', gain: 0.02, delay: 0.1 });
    },
    buy: () => {
      [523, 659, 784, 1046].forEach((freq, index) => {
        tone(freq, 0.16, { type: 'triangle', gain: 0.035, delay: index * 0.07 });
      });
    },
    deny: () => {
      tone(180, 0.16, { type: 'square', gain: 0.03 });
      tone(140, 0.2, { type: 'square', gain: 0.02, delay: 0.1 });
    },
    surface: () => {
      tone(420, 0.16, { type: 'sine', gain: 0.035, slide: 900 });
    },
    ui: () => {
      tone(360, 0.05, { type: 'square', gain: 0.02 });
    },
  };
})();

// --------------------------------------------------------------- mute/full
const refreshMute = () => {
  const muted = sound.isMuted();
  muteButton.textContent = muted ? '🔇' : '🔊';
  muteButton.setAttribute('aria-pressed', String(muted));
  muteButton.setAttribute('aria-label', muted ? 'Unmute sounds' : 'Mute sounds');
};

if (readMuted('deepDiverMuted')) sound.setMuted(true);
refreshMute();

muteButton.addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.isMuted());
  writeMuted(sound.isMuted());
  refreshMute();
  if (!sound.isMuted()) sound.ui();
});

const canFullscreen = Boolean(
  fullscreenButton && gameShell && document.fullscreenEnabled && gameShell.requestFullscreen
);

const refreshFullscreen = () => {
  if (!fullscreenButton) return;
  const active = Boolean(document.fullscreenElement);
  fullscreenButton.textContent = active ? '⤡' : '⛶';
  fullscreenButton.setAttribute('aria-pressed', String(active));
  fullscreenButton.setAttribute('aria-label', active ? 'Leave full screen' : 'Play in full screen');
};

if (fullscreenButton) {
  if (!canFullscreen) {
    fullscreenButton.hidden = true;
  } else {
    refreshFullscreen();

    fullscreenButton.addEventListener('click', async () => {
      sound.unlock();
      sound.ui();
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else {
          await gameShell.requestFullscreen({ navigationUI: 'hide' });
        }
      } catch (error) {
        /* Full screen can be refused, for example inside an embedded frame. */
      }
      refreshFullscreen();
    });

    document.addEventListener('fullscreenchange', () => {
      refreshFullscreen();
      resizeOcean();
    });
  }
}

// ------------------------------------------------------------------ state
const maxLevels = Object.fromEntries(UPGRADES.map((upgrade) => [upgrade.id, upgrade.max]));

const blankLevels = () => Object.fromEntries(UPGRADES.map((upgrade) => [upgrade.id, 0]));

const state = {
  started: false,
  coins: STARTING_COINS,
  coinsFraction: 0,
  levels: blankLevels(),
  tanks: [STARTER_TANK.slice()],
  collection: [],
  haul: [],
  display: [],
  discovered: new Set(STARTER_TANK),
  selectedTank: null,
  stats: { dives: 0, finds: 0, bestFind: 0, earned: 0, caught: 0 },
  perSecond: 0,
  storageAvailable: true,
};

const levelOf = (id) => state.levels[id] || 0;

const dive = {
  active: false,
  bag: 0,
  items: [],
  friends: [],
  bubbles: [],
  pops: [],
  diver: { x: WORLD.w / 2, y: 200, vx: 0, vy: 0, angle: Math.PI / 2, facing: 1 },
  cam: { x: WORLD.w / 2, y: 200 },
  view: { w: 0, h: 0 },
  keys: new Set(),
  target: null,
  oxy: 1,
  maxOxy: 1,
  lastGrab: 0,
  bubbleClock: 0,
  warnedAt: 0,
};

const aquariumPops = [];

// ------------------------------------------------------------ save / load
let saveTimer = 0;

function saveNow() {
  saveTimer = 0;
  if (!state.storageAvailable) return;
  try {
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        coins: Math.floor(state.coins),
        levels: state.levels,
        tanks: state.tanks,
        collection: state.collection,
        haul: state.haul,
        display: state.display,
        discovered: [...state.discovered],
        stats: {
          dives: Math.round(state.stats.dives),
          finds: Math.round(state.stats.finds),
          bestFind: Math.round(state.stats.bestFind),
          earned: Math.round(state.stats.earned),
          caught: Math.round(state.stats.caught),
        },
      })
    );
  } catch (error) {
    state.storageAvailable = false;
  }
}

function saveSoon() {
  if (saveTimer) return;
  saveTimer = window.setTimeout(saveNow, 450);
}

const placeable = (id) => {
  const item = itemById(id);
  return item && item.placeable ? item : null;
};

const finding = (id) => {
  const item = itemById(id);
  return item && !item.placeable ? item : null;
};

function loadGame() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(SAVE_KEY);
  } catch (error) {
    state.storageAvailable = false;
    return;
  }
  if (!raw) return;

  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return;

    if (Number.isFinite(data.coins)) {
      state.coins = clamp(Math.floor(data.coins), 0, 9_999_999);
    }

    if (data.levels && typeof data.levels === 'object') {
      UPGRADES.forEach((upgrade) => {
        const level = Number(data.levels[upgrade.id]);
        if (Number.isFinite(level)) state.levels[upgrade.id] = clamp(Math.floor(level), 0, upgrade.max);
      });
    }

    const capacity = tankSlots(state.levels.tankSize);
    if (Array.isArray(data.tanks)) {
      state.tanks = data.tanks.slice(0, tankCount(state.levels.tanks)).map((tank) => {
        if (!Array.isArray(tank)) return [];
        return tank
          .map((id) => placeable(id))
          .filter(Boolean)
          .slice(0, capacity)
          .map((item) => item.id);
      });
    }
    ensureTanks();

    if (Array.isArray(data.collection)) {
      state.collection = data.collection
        .map((id) => placeable(id))
        .filter(Boolean)
        .slice(0, 300)
        .map((item) => item.id);
    }

    if (Array.isArray(data.haul)) {
      state.haul = data.haul
        .slice(0, 160)
        .map((entry) => {
          const item = entry ? finding(entry.id) : null;
          if (!item) return null;
          const value = Math.round(Number(entry.value));
          return {
            id: item.id,
            value: Number.isFinite(value) ? clamp(value, item.min, item.max) : item.min,
          };
        })
        .filter(Boolean);
    }

    if (Array.isArray(data.display)) {
      state.display = data.display
        .slice(0, displaySlots(state.levels.display))
        .map((entry) => {
          const item = entry ? itemById(entry.id) : null;
          if (!item || !item.displayable) return null;
          const value = Math.round(Number(entry.value));
          return {
            id: item.id,
            value: Number.isFinite(value) ? clamp(value, item.min, item.max) : item.min,
          };
        })
        .filter(Boolean);
    }

    if (Array.isArray(data.discovered)) {
      data.discovered.forEach((id) => {
        if (itemById(id)) state.discovered.add(id);
      });
    }

    if (data.stats && typeof data.stats === 'object') {
      const clean = (value, max) =>
        Number.isFinite(Number(value)) ? clamp(Math.round(Number(value)), 0, max) : 0;
      state.stats.dives = clean(data.stats.dives, 999_999);
      state.stats.finds = clean(data.stats.finds, 9_999_999);
      state.stats.bestFind = clean(data.stats.bestFind, 9_999_999);
      state.stats.earned = clean(data.stats.earned, 99_999_999);
      state.stats.caught = clean(data.stats.caught, 999_999);
    }
  } catch (error) {
    /* A broken save should never stop the aquarium from opening. */
  }
}

window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveNow();
});
window.addEventListener('beforeunload', saveNow);

// ------------------------------------------------------------- derived
function ensureTanks() {
  const count = tankCount(levelOf('tanks'));
  while (state.tanks.length < count) state.tanks.push([]);
  if (state.tanks.length > count) state.tanks.length = count;

  const capacity = tankSlots(levelOf('tankSize'));
  state.tanks.forEach((tank) => {
    const kept = tank
      .map((id) => placeable(id))
      .filter(Boolean)
      .slice(0, capacity)
      .map((item) => item.id);
    tank.length = 0;
    tank.push(...kept);
  });

  if (state.selectedTank != null && state.selectedTank >= count) state.selectedTank = null;
}

function aquariumStats() {
  const placed = [];
  state.tanks.forEach((tank) => {
    tank.forEach((id) => {
      const item = itemById(id);
      if (item) placed.push(item);
    });
  });

  const appeal = placed.reduce((sum, item) => sum + (item.appeal || 0), 0);
  const displayAppeal = state.display.reduce((sum, entry) => {
    const item = itemById(entry.id);
    return sum + (item ? item.appeal || 0 : 0);
  }, 0);

  /* A little aquarium only holds so many people; sixty a day is a very good day. */
  const visitors = Math.min(
    60,
    Math.floor(
      (2 + appeal * 0.25 + displayAppeal * 0.2) *
        (1 + levelOf('lights') * 0.05) *
        (1 + levelOf('sign') * 0.12)
    )
  );
  const ticket = 1 + levelOf('ticket') * 0.6;

  return {
    visitors,
    appeal,
    displayAppeal,
    ticket,
    perSecond: visitors * ticket * 0.06 + levelOf('snacks') * 0.3,
  };
}

const displayFree = () => displaySlots(levelOf('display')) - state.display.length;

const saleValue = (item) => {
  if (!item) return 0;
  return item.min + Math.floor(Math.random() * (item.max - item.min + 1));
};

// -------------------------------------------------------------- messages
function setMessage(text) {
  setText(messageEl, text);
}

function warnOnce(text, now) {
  if (now - dive.warnedAt < 1600) return;
  dive.warnedAt = now;
  setMessage(text);
}

let bannerUntil = 0;

function showBanner(title, meta, tone = '') {
  bannerTitle.textContent = title;
  bannerMeta.textContent = meta;
  banner.className = `dd-banner show${tone ? ` ${tone}` : ''}`;
  bannerUntil = performance.now() + BANNER_MS;
}

function popText(x, y, text, color) {
  dive.pops.push({ x, y, text, color: color || '#fff8e7', life: 1.1 });
  if (dive.pops.length > 14) dive.pops.shift();
}

// ---------------------------------------------------------------- income
function accrueIncome(dt) {
  const stats = aquariumStats();
  state.perSecond = stats.perSecond;
  if (!stats.perSecond) return;

  state.coinsFraction += stats.perSecond * dt;
  state.stats.earned += stats.perSecond * dt;

  if (state.coinsFraction >= 1) {
    const whole = Math.floor(state.coinsFraction);
    state.coinsFraction -= whole;
    state.coins += whole;
    if (!shopView.hidden) {
      aquariumPops.push({
        x: rand(60, 840),
        y: rand(180, 212),
        text: `+${whole}`,
        life: 1.4,
      });
      if (aquariumPops.length > 10) aquariumPops.shift();
    }
    saveSoon();
  }
}

// ------------------------------------------------------------ the ocean
function depthBonus(y) {
  return clamp((y - 220) / (WORLD.h - 430), 0, 1);
}

function spawnFind() {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const y = 210 + Math.pow(Math.random(), 0.72) * (WORLD.h - 420);
    const luckBonus = levelOf('luck') * 0.28 + depthBonus(y) * 1.1;
    const roll = rollFind(luckBonus);
    if (!roll) continue;
    dive.items.push({
      item: roll.item,
      value: roll.value,
      x: rand(BOUNDS.minX + 20, BOUNDS.maxX - 20),
      y,
      phase: rand(0, TAU),
    });
    return;
  }
}

function spawnFriend() {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const y = rand(240, WORLD.h - 300);
    const luckBonus = levelOf('luck') * 0.2 + depthBonus(y) * 0.8;
    const item = rollCreature(luckBonus);
    if (!item) continue;
    const speed = { common: 62, uncommon: 70, rare: 78, legendary: 86 }[item.rarity] || 62;
    dive.friends.push({
      item,
      x: rand(BOUNDS.minX + 30, BOUNDS.maxX - 30),
      y,
      vx: rand(-1, 1),
      vy: rand(-1, 1),
      phase: rand(0, TAU),
      speed,
      fleeSpeed: speed * 2.1,
    });
    return;
  }
}

function fillOcean() {
  while (dive.items.length < FIND_TARGET) spawnFind();
  while (dive.friends.length < CREATURE_TARGET) spawnFriend();
}

function resetDiveScene() {
  dive.diver.x = WORLD.w / 2;
  dive.diver.y = 210;
  dive.diver.vx = 0;
  dive.diver.vy = 0;
  dive.diver.angle = Math.PI / 2;
  dive.diver.facing = 1;
  dive.cam.x = dive.diver.x;
  dive.cam.y = dive.diver.y;
  dive.items = [];
  dive.friends = [];
  dive.bubbles = [];
  dive.pops = [];
  dive.target = null;
  dive.bag = 0;
  fillOcean();
}

function resizeOcean() {
  if (!container) return;
  dive.view.w = Math.max(240, Math.round(container.clientWidth || 0));
  dive.view.h = Math.max(240, Math.round(container.clientHeight || 0));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(dive.view.w * dpr);
  const height = Math.round(dive.view.h * dpr);
  /* Resizing a canvas wipes it, and phones fire resize a lot: only resize when it moved. */
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  clampCamera();
}

function clampCamera() {
  const halfW = dive.view.w / 2;
  const halfH = dive.view.h / 2;
  dive.cam.x =
    dive.view.w >= WORLD.w ? WORLD.w / 2 : clamp(dive.cam.x, halfW, WORLD.w - halfW);
  dive.cam.y =
    dive.view.h >= WORLD.h ? WORLD.h / 2 : clamp(dive.cam.y, halfH, WORLD.h - halfH);
}

function collect(entry) {
  const item = entry.item;
  if (!item) return;

  const isNew = !state.discovered.has(item.id);
  const worth = entry.value || saleValue(item);

  dive.bag += 1;
  if (item.placeable) {
    state.collection.push(item.id);
  } else {
    state.haul.push({ id: item.id, value: worth });
  }

  state.stats.finds += 1;
  if (!item.placeable && worth > state.stats.bestFind) state.stats.bestFind = worth;

  if (isNew) {
    state.discovered.add(item.id);
    submitScore(GAME_ID, state.discovered.size);
  }

  saveSoon();

  const tone =
    item.rarity === 'legendary' ? 'legendary' : item.rarity === 'rare' ? 'rare' : item.kind === 'creature' ? 'friend' : '';

  if (item.placeable) {
    if (item.kind === 'creature') {
      state.stats.caught += 1;
      sound.friend();
    } else {
      sound.pickup(1);
    }
    if (isNew || item.rarity === 'rare' || item.rarity === 'legendary') {
      showBanner(
        `${isNew ? 'NEW: ' : ''}${item.name}`,
        item.kind === 'creature' ? 'caught! Off to a tank' : 'coral for the tanks',
        tone
      );
    } else {
      popText(dive.diver.x, dive.diver.y - 22, `+${item.name}`, '#8ef0ff');
    }
    return;
  }

  sound.pickup(worth);

  if (item.displayable) {
    showBanner(
      `${isNew ? 'NEW: ' : ''}${item.name}`,
      `${item.rarityLabel} · worth ${worth} coins`,
      tone
    );
  } else if (isNew || item.rarity === 'uncommon') {
    showBanner(`${isNew ? 'NEW: ' : ''}${item.name}`, `worth ${worth} coins`, tone);
  } else {
    popText(dive.diver.x, dive.diver.y - 22, `+${worth}`, item.kind === 'trash' ? '#dfeaf5' : '#ffe08a');
  }
}

function takeFriend(index) {
  const friend = dive.friends[index];
  if (!friend) return;
  const cap = bagSize(levelOf('bag'));
  if (dive.bag >= cap) {
    warnOnce('Haul full — surface to unload it!', performance.now());
    sound.deny();
    return;
  }
  dive.friends.splice(index, 1);
  collect({ item: friend.item, value: saleValue(friend.item) });
  spawnFriend();
}

function updateDive(dt, now) {
  const diver = dive.diver;
  const speed = swimSpeed(levelOf('fins'));
  const bagCap = bagSize(levelOf('bag'));

  let dx = 0;
  let dy = 0;
  if (dive.keys.has('left')) dx -= 1;
  if (dive.keys.has('right')) dx += 1;
  if (dive.keys.has('up')) dy -= 1;
  if (dive.keys.has('down')) dy += 1;

  if (dx !== 0 || dy !== 0) {
    // Keys win over a pointer target that is still on its way.
    dive.target = null;
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
  } else if (dive.target) {
    const tx = dive.target.x - diver.x;
    const ty = dive.target.y - diver.y;
    const dist = Math.hypot(tx, ty);
    if (dist < 10) {
      dive.target = null;
    } else {
      dx = tx / dist;
      dy = ty / dist;
    }
  }

  const smoothing = Math.min(1, dt * 8);
  diver.vx += (dx * speed - diver.vx) * smoothing;
  diver.vy += (dy * speed - diver.vy) * smoothing;
  diver.x = clamp(diver.x + diver.vx * dt, BOUNDS.minX, BOUNDS.maxX);
  diver.y = clamp(diver.y + diver.vy * dt, BOUNDS.minY, BOUNDS.maxY);

  const moving = Math.hypot(diver.vx, diver.vy);
  if (moving > 12) {
    diver.angle = Math.atan2(diver.vy, diver.vx);
    diver.facing = diver.vx < -8 ? -1 : 1;
  }

  // Bubbles trail the mask.
  dive.bubbleClock -= dt;
  if (dive.bubbleClock <= 0 && moving > 25) {
    dive.bubbleClock = prefersReducedMotion() ? 0.3 : 0.12;
    dive.bubbles.push({
      x: diver.x - 12 * diver.facing + rand(-4, 4),
      y: diver.y - 8 + rand(-3, 3),
      r: rand(1.4, 3.4),
      vy: rand(28, 58),
      life: 1,
    });
  }
  for (let i = dive.bubbles.length - 1; i >= 0; i -= 1) {
    const bubble = dive.bubbles[i];
    bubble.y -= bubble.vy * dt;
    bubble.life -= dt * 0.7;
    if (bubble.life <= 0) dive.bubbles.splice(i, 1);
  }

  // Air runs out: back up we go, with everything we found.
  dive.oxy -= dt;
  if (dive.oxy <= 0) {
    dive.oxy = 0;
    surfaceDive('air');
    return;
  }

  // Finds rest in the water and bob gently until somebody picks them up.
  for (let i = dive.items.length - 1; i >= 0; i -= 1) {
    const entry = dive.items[i];
    if (Math.hypot(entry.x - diver.x, entry.y - diver.y) < 28) {
      if (dive.bag >= bagCap) {
        warnOnce('Haul full — surface to unload it!', now);
      } else {
        dive.items.splice(i, 1);
        collect(entry);
        spawnFind();
      }
    }
  }

  // Sea friends wander, and politely swim away from a diver.
  const net = catchRadius(levelOf('net'));
  for (let i = dive.friends.length - 1; i >= 0; i -= 1) {
    const friend = dive.friends[i];
    const awayX = friend.x - diver.x;
    const awayY = friend.y - diver.y;
    const dist = Math.hypot(awayX, awayY) || 1;

    let vx = friend.vx;
    let vy = friend.vy;
    if (dist < 190) {
      vx = (awayX / dist) * friend.fleeSpeed;
      vy = (awayY / dist) * friend.fleeSpeed;
    } else {
      friend.phase += dt * 0.6;
      vx += Math.cos(friend.phase * 1.4) * 12 * dt;
      vy += Math.sin(friend.phase) * 12 * dt;
      const drift = Math.hypot(vx, vy) || 1;
      vx = (vx / drift) * friend.speed;
      vy = (vy / drift) * friend.speed;
    }

    friend.x += vx * dt;
    friend.y += vy * dt;

    if (friend.x < BOUNDS.minX) {
      friend.x = BOUNDS.minX;
      friend.vx = Math.abs(vx);
    } else if (friend.x > BOUNDS.maxX) {
      friend.x = BOUNDS.maxX;
      friend.vx = -Math.abs(vx);
    }
    if (friend.y < BOUNDS.minY) {
      friend.y = BOUNDS.minY;
      friend.vy = Math.abs(vy);
    } else if (friend.y > BOUNDS.maxY) {
      friend.y = BOUNDS.maxY;
      friend.vy = -Math.abs(vy);
    }
    friend.vx = vx;
    friend.vy = vy;

    if (dist < net && dive.bag < bagCap) {
      dive.friends.splice(i, 1);
      collect({ item: friend.item, value: saleValue(friend.item) });
      spawnFriend();
    }
  }

  for (let i = dive.pops.length - 1; i >= 0; i -= 1) {
    const pop = dive.pops[i];
    pop.y -= 26 * dt;
    pop.life -= dt;
    if (pop.life <= 0) dive.pops.splice(i, 1);
  }

  // Follow the diver, lazily.
  const follow = 1 - Math.pow(0.0015, dt);
  dive.cam.x += (diver.x - dive.cam.x) * follow;
  dive.cam.y += (diver.y - dive.cam.y) * follow;
  clampCamera();

  const airRatio = dive.maxOxy > 0 ? dive.oxy / dive.maxOxy : 0;
  airFill.style.width = `${Math.max(0, airRatio * 100).toFixed(1)}%`;
  airWrap.classList.toggle('low', airRatio <= 0.3 && airRatio > 0.08);
  airWrap.classList.toggle('empty', airRatio <= 0.08);
  setText(depthLabel, `${Math.round(diver.y / 16)} m deep`);
}

function grabNearby() {
  if (!dive.active) return;
  const now = performance.now();
  if (now - dive.lastGrab < GRAB_COOLDOWN * 1000) return;
  dive.lastGrab = now;

  const radius = catchRadius(levelOf('net')) * 1.7;
  let bestIndex = -1;
  let bestDist = Infinity;
  dive.friends.forEach((friend, index) => {
    const dist = Math.hypot(friend.x - dive.diver.x, friend.y - dive.diver.y);
    if (dist < radius && dist < bestDist) {
      bestIndex = index;
      bestDist = dist;
    }
  });

  if (bestIndex >= 0) {
    sound.net();
    takeFriend(bestIndex);
    return;
  }

  let foundIndex = -1;
  let foundDist = Infinity;
  dive.items.forEach((entry, index) => {
    const dist = Math.hypot(entry.x - dive.diver.x, entry.y - dive.diver.y);
    if (dist < 64 && dist < foundDist) {
      foundIndex = index;
      foundDist = dist;
    }
  });

  if (foundIndex >= 0) {
    if (dive.bag >= bagSize(levelOf('bag'))) {
      warnOnce('Haul full — surface to unload it!', now);
      return;
    }
    const entry = dive.items[foundIndex];
    dive.items.splice(foundIndex, 1);
    collect(entry);
    spawnFind();
  }
}

function updateButtons() {
  const overlayOpen = !overlay.hidden;
  shopButton.disabled = overlayOpen || dive.active || !shopView.hidden;
  surfaceButton.disabled = !dive.active;
}

function startDive() {
  if (!state.started) state.started = true;
  overlay.hidden = true;
  shopView.hidden = true;
  dive.active = true;
  dive.bag = 0;
  dive.oxy = airSeconds(levelOf('air'));
  dive.maxOxy = dive.oxy;
  dive.lastGrab = 0;
  dive.warnedAt = 0;
  dive.diver.x = WORLD.w / 2;
  dive.diver.y = 210;
  dive.diver.vx = 0;
  dive.diver.vy = 0;
  dive.diver.angle = Math.PI / 2;
  dive.diver.facing = 1;
  dive.cam.x = dive.diver.x;
  dive.cam.y = dive.diver.y + 60;
  dive.items = [];
  dive.friends = [];
  dive.bubbles = [];
  dive.pops = [];
  dive.target = null;
  fillOcean();
  resizeOcean();
  container.classList.add('playing');
  updateButtons();
  setMessage(
    window.matchMedia('(max-width: 760px)').matches
      ? 'Swim into anything shiny. Swim close to catch a friend.'
      : 'Swim into anything shiny. Space nets a friend nearby.',
  );
  sound.unlock();
  sound.surface();
  saveSoon();
}

function surfaceDive(reason) {
  if (!dive.active) return;
  dive.active = false;
  state.stats.dives += 1;

  const count = dive.bag;
  dive.bag = 0;
  dive.target = null;
  dive.pops = [];
  dive.bubbles = [];

  surfaceButton.disabled = true;
  shopButton.disabled = false;
  container.classList.remove('playing');

  sound.surface();
  saveNow();
  openShop('counter');
  if (reason === 'air') {
    setMessage('Out of air! Back on the boat — look what came up with you.');
    showBanner('Out of air!', 'Everything you found came back up', 'surface');
  } else if (count === 0) {
    setMessage('Back on the boat with empty pockets. The tanks still look good.');
  } else {
    setMessage(`Back on the boat with ${count} ${count === 1 ? 'find' : 'finds'}.`);
    showBanner(`Back up with ${count}`, count === 1 ? 'find in the basket' : 'finds in the basket', 'surface');
  }
}

// --------------------------------------------------------- ocean drawing
const decor = [];
const plankton = [];

function buildDecor() {
  for (let i = 0; i < 110; i += 1) {
    const weed = Math.random() < 0.55;
    decor.push({
      kind: weed ? 'weed' : 'rock',
      x: rand(20, WORLD.w - 20),
      y: weed ? rand(FLOOR_Y - 20, WORLD.h - 16) : rand(FLOOR_Y + 10, WORLD.h - 10),
      size: rand(0.6, 1.7),
      phase: rand(0, TAU),
      tone: Math.random(),
    });
  }

  for (let i = 0; i < 130; i += 1) {
    plankton.push({
      x: rand(0, WORLD.w),
      y: rand(60, WORLD.h),
      size: rand(0.7, 2.1),
      phase: rand(0, TAU),
    });
  }
}

function drawOcean(now) {
  const w = dive.view.w || 1;
  const h = dive.view.h || 1;
  const left = dive.cam.x - w / 2;
  const top = dive.cam.y - h / 2;
  const depthT = clamp(dive.cam.y / WORLD.h, 0, 1);

  ctx.clearRect(0, 0, w, h);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, rgb(mix([60, 186, 234], [5, 44, 68], depthT)));
  sky.addColorStop(1, rgb(mix([22, 122, 182], [2, 16, 32], depthT)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Light falling from the surface, only near the top.
  const shore = clamp(1 - top / 520, 0, 1);
  if (shore > 0) {
    ctx.save();
    ctx.globalAlpha = shore * 0.16;
    ctx.fillStyle = '#d6f6ff';
    for (let i = 0; i < 8; i += 1) {
      const base = ((i * 271 + 90 - left * 0.35) % (w + 300) + w + 300) % (w + 300) - 150;
      const sway = Math.sin(now * 0.0004 + i * 1.7) * 36;
      ctx.beginPath();
      ctx.moveTo(base + sway, -30);
      ctx.lineTo(base + sway + 70, -30);
      ctx.lineTo(base + sway + 240, h * 0.98);
      ctx.lineTo(base + sway + 30, h * 0.98);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // The sunlit surface and the little boat, with the dive line.
  const surfaceY = -top;
  if (surfaceY > -90) {
    const glow = ctx.createLinearGradient(0, surfaceY - 90, 0, surfaceY + 70);
    glow.addColorStop(0, 'rgba(220, 250, 255, 0.85)');
    glow.addColorStop(0.55, 'rgba(150, 230, 255, 0.35)');
    glow.addColorStop(1, 'rgba(150, 230, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, surfaceY - 90, w, 160);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      const waveY = surfaceY - 12 + i * 9;
      for (let x = 0; x <= w; x += 26) {
        const y = waveY + Math.sin(x * 0.02 + now * 0.002 + i) * 4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Dinghy and rope.
    const boatX = WORLD.w / 2 - left;
    if (boatX > -80 && boatX < w + 80) {
      const boatY = surfaceY - 16;
      ctx.fillStyle = '#8c5a34';
      ctx.beginPath();
      ctx.ellipse(boatX, boatY, 34, 12, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#c98a52';
      ctx.beginPath();
      ctx.ellipse(boatX, boatY - 3, 29, 8, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(boatX + 22, boatY - 6);
      ctx.lineTo(boatX + 53, boatY - 30);
      ctx.stroke();
      ctx.fillStyle = '#e8f6ff';
      ctx.beginPath();
      ctx.moveTo(boatX + 30, boatY - 8);
      ctx.lineTo(boatX + 55, boatY - 32);
      ctx.lineTo(boatX + 58, boatY - 12);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 248, 231, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(boatX, boatY + 8);
      ctx.lineTo(dive.diver.x - left, dive.diver.y - top);
      ctx.stroke();
    }
  }

  // The sea floor.
  const floorScreen = FLOOR_Y - top;
  if (floorScreen < h) {
    const sand = ctx.createLinearGradient(0, floorScreen, 0, h);
    sand.addColorStop(0, 'rgba(226, 198, 145, 0.92)');
    sand.addColorStop(1, 'rgba(178, 143, 96, 0.98)');
    ctx.fillStyle = sand;
    ctx.fillRect(0, floorScreen, w, h - floorScreen);

    ctx.strokeStyle = 'rgba(255, 244, 214, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i += 1) {
      const wx = ((i * 173) % WORLD.w) - left;
      const wy = floorScreen + 14 + (i % 5) * 16;
      if (wx < -40 || wx > w + 40) continue;
      ctx.beginPath();
      ctx.ellipse(wx, wy, 34, 7, 0, Math.PI, TAU);
      ctx.stroke();
    }
  }

  // Seaweed and rocks.
  decor.forEach((piece) => {
    const sx = piece.x - left;
    const sy = piece.y - top;
    if (sx < -80 || sx > w + 80 || sy < -80 || sy > h + 80) return;

    if (piece.kind === 'weed') {
      const height = 46 * piece.size;
      ctx.strokeStyle = piece.tone > 0.5 ? '#1f6b5a' : '#2c7a63';
      ctx.lineWidth = 3 * piece.size;
      ctx.lineCap = 'round';
      for (let strand = -1; strand <= 1; strand += 1) {
        const sway = Math.sin(now * 0.0012 + piece.phase + strand) * 9;
        ctx.beginPath();
        ctx.moveTo(sx + strand * 5, sy);
        ctx.quadraticCurveTo(
          sx + strand * 9 + sway,
          sy - height * 0.55,
          sx + strand * 4 + sway * 1.7,
          sy - height
        );
        ctx.stroke();
      }
    } else {
      const radius = 13 * piece.size;
      ctx.fillStyle = piece.tone > 0.5 ? '#3c4a52' : '#31434f';
      ctx.beginPath();
      ctx.ellipse(sx, sy, radius, radius * 0.7, piece.phase, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(190, 220, 230, 0.18)';
      ctx.beginPath();
      ctx.ellipse(sx - radius * 0.2, sy - radius * 0.25, radius * 0.55, radius * 0.34, 0, 0, TAU);
      ctx.fill();
    }
  });

  // Plankton drifting in the water.
  ctx.fillStyle = 'rgba(220, 248, 255, 0.4)';
  plankton.forEach((speck) => {
    const sx = speck.x - left + Math.sin(now * 0.0004 + speck.phase) * 14;
    const sy = speck.y - top + Math.cos(now * 0.0003 + speck.phase) * 10;
    if (sx < 0 || sx > w || sy < 0 || sy > h) return;
    ctx.globalAlpha = 0.25 + (speck.size - 0.7) * 0.3;
    ctx.fillRect(sx, sy, speck.size, speck.size);
  });
  ctx.globalAlpha = 1;

  // Finds, glowing a little so they are easy to spot.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  dive.items.forEach((entry) => {
    const sx = entry.x - left;
    const sy = entry.y - top;
    if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) return;

    const pulse = 0.75 + Math.sin(now * 0.003 + entry.phase) * 0.25;
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 30);
    glow.addColorStop(0, `${entry.item.color || '#8ee6ff'}`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.32 * pulse;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 30, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.font = `24px ${EMOJI}`;
    ctx.fillText(entry.item.emoji, sx, sy + Math.sin(now * 0.002 + entry.phase) * 3);
  });

  // Sea friends, with a soft ring on the good ones.
  dive.friends.forEach((friend) => {
    const sx = friend.x - left;
    const sy = friend.y - top;
    if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) return;

    if (friend.item.rarity === 'rare' || friend.item.rarity === 'legendary') {
      ctx.strokeStyle = friend.item.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 19 + Math.sin(now * 0.004 + friend.phase) * 2, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(sx, sy);
    if (friend.vx < 0) ctx.scale(-1, 1);
    ctx.font = `26px ${EMOJI}`;
    ctx.fillText(friend.item.emoji, 0, Math.sin(now * 0.004 + friend.phase) * 2);
    ctx.restore();
  });

  drawBubbles(left, top);
  drawDiver(now, left, top);
  drawPops(left, top);

  // Deep water gets darker at the edges.
  if (depthT > 0.45) {
    const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    vignette.addColorStop(0, 'rgba(0, 6, 14, 0)');
    vignette.addColorStop(1, `rgba(0, 6, 14, ${(depthT - 0.45) * 1.2})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

}

function drawBubbles(left, top) {
  dive.bubbles.forEach((bubble) => {
    const sx = bubble.x - left;
    const sy = bubble.y - top;
    ctx.strokeStyle = `rgba(220, 248, 255, ${bubble.life * 0.7})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, bubble.r, 0, TAU);
    ctx.stroke();
  });
}

function drawDiver(now, left, top) {
  const diver = dive.diver;
  const sx = diver.x - left;
  const sy = diver.y - top;
  if (sx < -60 || sx > dive.view.w + 60 || sy < -60 || sy > dive.view.h + 60) return;

  const bob = prefersReducedMotion() ? 0 : Math.sin(now * 0.006) * 1.4;

  ctx.save();
  ctx.translate(sx, sy + bob);
  if (diver.facing < 0) ctx.scale(-1, 1);

  const tilt = prefersReducedMotion() ? 0 : clamp(diver.vy / 900, -0.18, 0.18);
  ctx.rotate(tilt);

  // Flippers.
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath();
  ctx.moveTo(-8, -2);
  ctx.lineTo(-30, -12);
  ctx.lineTo(-27, 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.lineTo(-30, 15);
  ctx.lineTo(-26, 2);
  ctx.closePath();
  ctx.fill();

  // Air tank.
  ctx.fillStyle = '#b9c6d4';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-14, -14, 14, 15, 5) : ctx.rect(-14, -14, 14, 15);
  ctx.fill();
  ctx.fillStyle = '#ffd93d';
  ctx.fillRect(-13, -16, 11, 3);

  // Wetsuit.
  ctx.fillStyle = '#ff8a00';
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2ec4ff';
  ctx.beginPath();
  ctx.ellipse(-6, 0, 3.4, 8, 0, 0, TAU);
  ctx.fill();

  // Head and mask.
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath();
  ctx.arc(12, -1, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 235, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(14, -2, 4.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#fff8e7';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(14, -2, 4.6, 0, TAU);
  ctx.stroke();

  // Snorkel.
  ctx.strokeStyle = '#ffd93d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(13, -8);
  ctx.quadraticCurveTo(19, -13, 18, -18);
  ctx.stroke();

  ctx.restore();
}

function drawPops(left, top) {
  dive.pops.forEach((pop) => {
    ctx.save();
    ctx.globalAlpha = clamp(pop.life, 0, 1);
    ctx.fillStyle = pop.color;
    ctx.font = `700 14px ${EMOJI}`;
    ctx.textAlign = 'center';
    ctx.fillText(pop.text, pop.x - left, pop.y - top);
    ctx.restore();
  });
}

// ------------------------------------------------------- aquarium drawing
function drawAquariums(now) {
  if (!tankCtx) return;

  const W = 900;
  const H = 250;
  tankCtx.clearRect(0, 0, W, H);

  const wall = tankCtx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#12234a');
  wall.addColorStop(1, '#081027');
  tankCtx.fillStyle = wall;
  tankCtx.fillRect(0, 0, W, H);

  tankCtx.fillStyle = '#1b2b4c';
  tankCtx.fillRect(0, H - 42, W, 42);
  tankCtx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let x = 0; x < W; x += 60) tankCtx.fillRect(x, H - 42, 34, 42);

  tankCtx.fillStyle = '#8ee6ff';
  tankCtx.font = '700 12px "Courier New", monospace';
  tankCtx.textAlign = 'left';
  tankCtx.textBaseline = 'alphabetic';
  tankCtx.fillText('REEFSIDE AQUARIUM', 20, 24);

  const stats = aquariumStats();
  tankCtx.textAlign = 'right';
  tankCtx.fillStyle = '#bfe6ff';
  tankCtx.fillText(`${stats.visitors} visitors today`, W - 20, 24);

  const tanks = state.tanks;
  const count = Math.max(1, tanks.length);
  const gap = 16;
  const margin = 22;
  const tankW = (W - margin * 2 - gap * (count - 1)) / count;
  const tankY = 36;
  const tankH = 150;

  tanks.forEach((tank, index) => {
    const x = margin + index * (tankW + gap);

    const glass = tankCtx.createLinearGradient(0, tankY, 0, tankY + tankH);
    glass.addColorStop(0, '#2f93c6');
    glass.addColorStop(1, '#0b3352');
    tankCtx.fillStyle = glass;
    tankCtx.beginPath();
    if (tankCtx.roundRect) tankCtx.roundRect(x, tankY, tankW, tankH, 6);
    else tankCtx.rect(x, tankY, tankW, tankH);
    tankCtx.fill();

    // Sand.
    tankCtx.fillStyle = '#d9c08a';
    tankCtx.beginPath();
    tankCtx.ellipse(x + tankW / 2, tankY + tankH, tankW * 0.56, 16, 0, Math.PI, TAU);
    tankCtx.fill();

    // Waterline shimmer.
    tankCtx.strokeStyle = 'rgba(220, 248, 255, 0.35)';
    tankCtx.lineWidth = 2;
    tankCtx.beginPath();
    for (let px = 0; px <= tankW; px += 10) {
      const y = tankY + 10 + Math.sin(px * 0.09 + now * 0.002 + index) * 3;
      if (px === 0) tankCtx.moveTo(x + px, y);
      else tankCtx.lineTo(x + px, y);
    }
    tankCtx.stroke();

    tank.slice(0, tankSlots(levelOf('tankSize'))).forEach((id, slot) => {
      const item = itemById(id);
      if (!item) return;

      const phase = now * 0.0007 + slot * 1.9 + index * 0.8;
      const swimX = x + 26 + (tankW - 52) * (0.5 + 0.4 * Math.sin(phase));
      const swimY =
        item.kind === 'coral'
          ? tankY + tankH - 20
          : tankY + 48 + Math.max(0, tankH - 100) * (0.5 + 0.36 * Math.cos(phase * 1.3));

      if (item.kind === 'creature') {
        tankCtx.save();
        tankCtx.translate(swimX, swimY);
        if (Math.sin(phase) < 0) tankCtx.scale(-1, 1);
        tankCtx.font = `22px ${EMOJI}`;
        tankCtx.textAlign = 'center';
        tankCtx.textBaseline = 'middle';
        tankCtx.fillText(item.emoji, 0, 0);
        tankCtx.restore();
      } else {
        tankCtx.font = `20px ${EMOJI}`;
        tankCtx.textAlign = 'center';
        tankCtx.textBaseline = 'middle';
        tankCtx.fillText(item.emoji, swimX, swimY);
      }
    });

    tankCtx.strokeStyle = 'rgba(190, 235, 255, 0.5)';
    tankCtx.lineWidth = 3;
    tankCtx.beginPath();
    if (tankCtx.roundRect) tankCtx.roundRect(x, tankY, tankW, tankH, 6);
    else tankCtx.rect(x, tankY, tankW, tankH);
    tankCtx.stroke();

    tankCtx.fillStyle = '#bfe6ff';
    tankCtx.font = '700 10px "Courier New", monospace';
    tankCtx.textAlign = 'center';
    tankCtx.textBaseline = 'alphabetic';
    tankCtx.fillText(`TANK ${index + 1}`, x + tankW / 2, tankY + tankH + 15);
  });

  // Visitors walking along the gallery floor, paying as they go.
  const people = Math.min(9, stats.visitors);
  const palette = ['#ff8a00', '#3ddc84', '#ff2e63', '#a855f7', '#ffd93d', '#2ec4ff'];
  for (let i = 0; i < people; i += 1) {
    const goingRight = Math.floor(now / 9000 + i) % 2 === 0;
    const phase = ((now * 0.00006 * (0.7 + (i % 3) * 0.2) + i * 0.29) % 1 + 1) % 1;
    const px = goingRight ? 44 + phase * (W - 88) : W - 44 - phase * (W - 88);
    const py = H - 30 - (i % 3) * 4;

    tankCtx.fillStyle = '#ffd9b0';
    tankCtx.beginPath();
    tankCtx.arc(px, py - 14, 4.5, 0, TAU);
    tankCtx.fill();

    tankCtx.fillStyle = palette[i % palette.length];
    tankCtx.fillRect(px - 4, py - 9, 8, 13);

    tankCtx.strokeStyle = '#ffd9b0';
    tankCtx.lineWidth = 2;
    tankCtx.beginPath();
    tankCtx.moveTo(px - 2, py + 4);
    tankCtx.lineTo(px - 2 + (goingRight ? 3 : -3), py + 10);
    tankCtx.moveTo(px + 2, py + 4);
    tankCtx.lineTo(px + 2 - (goingRight ? 3 : -3), py + 10);
    tankCtx.stroke();
  }

  for (let i = aquariumPops.length - 1; i >= 0; i -= 1) {
    const pop = aquariumPops[i];
    pop.y -= 18 * 0.016;
    pop.life -= 0.016;
    if (pop.life <= 0) {
      aquariumPops.splice(i, 1);
      continue;
    }
    tankCtx.globalAlpha = clamp(pop.life, 0, 1);
    tankCtx.fillStyle = '#ffd93d';
    tankCtx.font = '700 13px "Courier New", monospace';
    tankCtx.textAlign = 'center';
    tankCtx.fillText(pop.text, pop.x, pop.y);
    tankCtx.globalAlpha = 1;
  }
}

// ------------------------------------------------------------- shop views
function setMessageAndRender(text) {
  setMessage(text);
  renderAll();
}

function openShop(tab) {
  if (dive.active) return;
  shopView.hidden = false;
  container.classList.remove('playing');
  updateButtons();
  selectTab(tab || 'counter');
  renderAll();
}

function closeShop() {
  shopView.hidden = true;
  startDive();
}

function selectTab(tab) {
  shopTabs.forEach((button) => {
    button.setAttribute('aria-selected', String(button.dataset.tab === tab));
  });
  shopPanes.forEach((pane) => {
    pane.hidden = pane.dataset.pane !== tab;
  });
  if (tab === 'tanks') {
    state.selectedTank = state.selectedTank != null ? state.selectedTank : 0;
    renderTanks();
  }
  if (tab === 'display') renderDisplay();
  if (tab === 'dex') renderDex();
}

function renderHud() {
  const stats = aquariumStats();
  setText(coinCount, formatCoins(state.coins));
  setText(visitorCount, String(stats.visitors));
  setText(incomeRate, `${stats.perSecond.toFixed(1)}/s`);
  setText(
    bagCount,
    `${dive.active ? dive.bag : state.haul.length} / ${bagSize(levelOf('bag'))}`
  );
  setText(shopCoins, formatCoins(state.coins));
  setText(shopIncome, `+${stats.perSecond.toFixed(1)} a second`);
  setText(
    shopSub,
    `${stats.visitors} ${stats.visitors === 1 ? 'visitor' : 'visitors'} a day · ${
      stats.appeal + stats.displayAppeal
    } appeal`
  );
}

function renderAll() {
  renderHud();
  renderCounter();
  renderTanks();
  renderDisplay();
  renderUpgrades();
  renderDex();
  renderOverlayStats();
}

function renderCounter() {
  if (!haulList) return;
  haulList.replaceChildren();

  const free = displayFree();

  state.haul.forEach((entry, index) => {
    const item = itemById(entry.id);
    if (!item) return;

    const row = document.createElement('article');
    row.className = 'haul-row';
    if (item.rarity === 'rare') row.classList.add('rare');
    if (item.rarity === 'legendary') row.classList.add('legendary');
    row.setAttribute('role', 'listitem');

    const emoji = document.createElement('span');
    emoji.className = 'haul-emoji';
    emoji.textContent = item.emoji;

    const info = document.createElement('div');
    info.className = 'haul-info';

    const name = document.createElement('p');
    name.className = 'haul-name';
    name.textContent = item.name;

    const meta = document.createElement('p');
    meta.className = 'haul-meta';
    const tag = document.createElement('span');
    tag.className = 'rarity-tag';
    tag.textContent = item.rarityLabel;
    meta.append(tag, document.createTextNode(` · ${item.blurb}`));

    info.append(name, meta);

    const value = document.createElement('span');
    value.className = 'haul-value';
    value.textContent = `🪙 ${entry.value}`;

    const actions = document.createElement('div');
    actions.className = 'row-actions';

    const sell = document.createElement('button');
    sell.type = 'button';
    sell.className = 'row-button';
    sell.textContent = `Sell ${entry.value}`;
    sell.addEventListener('click', () => sellHaulEntry(index));
    actions.append(sell);

    if (item.displayable) {
      const show = document.createElement('button');
      show.type = 'button';
      show.className = 'row-button ghost';
      show.textContent = free > 0 ? 'Show off' : 'Case full';
      show.disabled = free <= 0;
      show.addEventListener('click', () => showOff(index));
      actions.append(show);
    }

    row.append(emoji, info, value, actions);
    haulList.append(row);
  });

  haulEmpty.hidden = state.haul.length > 0;
  sellAllButton.disabled = state.haul.length === 0;
}

function renderTanks() {
  if (!tankGrid) return;
  const capacity = tankSlots(levelOf('tankSize'));

  tankGrid.replaceChildren();

  state.tanks.forEach((tank, index) => {
    const card = document.createElement('article');
    card.className = 'tank-card';
    if (state.selectedTank === index) card.classList.add('selected');

    const head = document.createElement('div');
    head.className = 'tank-head';

    const title = document.createElement('h3');
    title.className = 'tank-title';
    title.textContent = `Tank ${index + 1}`;

    const count = document.createElement('span');
    count.className = 'tank-count';
    count.textContent = `${tank.length} / ${capacity}`;

    head.append(title, count);

    const slots = document.createElement('div');
    slots.className = 'tank-slots';

    for (let slot = 0; slot < capacity; slot += 1) {
      const item = itemById(tank[slot]);
      const button = document.createElement('button');
      button.type = 'button';

      if (item) {
        button.className = 'tank-slot';
        button.title = `${item.name} (+${item.appeal} appeal) — tap to take out`;
        button.setAttribute('aria-label', `${item.name}, tap to take out of tank ${index + 1}`);

        const emoji = document.createElement('span');
        emoji.className = 'slot-emoji';
        emoji.textContent = item.emoji;

        const name = document.createElement('span');
        name.className = 'slot-name';
        name.textContent = item.name;

        button.append(emoji, name);
        button.addEventListener('click', () => removeFromTank(index, slot));
      } else {
        button.className = 'tank-slot empty';
        button.textContent = '+';
        button.setAttribute('aria-label', `Add something to tank ${index + 1}`);
        button.addEventListener('click', () => {
          state.selectedTank = index;
          sound.ui();
          renderTanks();
        });
      }

      slots.append(button);
    }

    card.append(head, slots);
    tankGrid.append(card);
  });

  renderAddBar();
  if (sellExtrasButton) sellExtrasButton.disabled = state.collection.length === 0;
}

function renderAddBar() {
  if (!addBar) return;
  const index = state.selectedTank;
  const tank = index == null ? null : state.tanks[index];

  if (!tank) {
    addBar.hidden = true;
    return;
  }

  addBar.hidden = false;
  addTitle.textContent = `Add to Tank ${index + 1} · ${tank.length} / ${tankSlots(
    levelOf('tankSize')
  )}`;

  addList.replaceChildren();

  if (!state.collection.length) {
    const empty = document.createElement('p');
    empty.className = 'add-empty';
    empty.textContent = 'Nothing waiting — catch a friend or pick up some coral first.';
    addList.append(empty);
    return;
  }

  state.collection.slice(0, 40).forEach((id) => {
    const item = itemById(id);
    if (!item) return;

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'add-chip';
    chip.title = item.blurb;

    const emoji = document.createElement('span');
    emoji.className = 'chip-emoji';
    emoji.textContent = item.emoji;

    const name = document.createElement('span');
    name.textContent = item.name;

    const appeal = document.createElement('span');
    appeal.className = 'chip-appeal';
    appeal.textContent = `+${item.appeal}`;

    chip.append(emoji, name, appeal);
    chip.addEventListener('click', () => addToTank(index, id));
    addList.append(chip);
  });

  /* A full basket can hide friends past the first forty: say how many. */
  if (state.collection.length > 40) {
    const note = document.createElement('p');
    note.className = 'add-empty';
    note.textContent = `and ${state.collection.length - 40} more waiting — sell some, or make room.`;
    addList.append(note);
  }
}

function renderDisplay() {
  if (!caseSlots) return;
  const capacity = displaySlots(levelOf('display'));
  caseSlots.replaceChildren();

  for (let slot = 0; slot < capacity; slot += 1) {
    const entry = state.display[slot];
    const item = entry ? itemById(entry.id) : null;
    const card = document.createElement('div');

    if (item) {
      card.className = 'case-slot';

      const emoji = document.createElement('span');
      emoji.className = 'case-emoji';
      emoji.textContent = item.emoji;

      const name = document.createElement('p');
      name.className = 'case-name';
      name.textContent = item.name;

      const rarity = document.createElement('p');
      rarity.className = 'case-rarity';
      rarity.textContent = `${item.rarityLabel} · +${item.appeal} appeal`;

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'case-remove';
      remove.textContent = `Remove & sell ${entry.value}`;
      remove.addEventListener('click', () => removeFromDisplay(slot));

      card.append(emoji, name, rarity, remove);
    } else {
      card.className = 'case-slot empty';
      card.textContent = 'Empty shelf';
    }

    caseSlots.append(card);
  }

  const free = displayFree();
  const options = state.haul
    .map((entry, index) => ({ entry, index, item: itemById(entry.id) }))
    .filter((option) => option.item && option.item.displayable);

  casePicker.replaceChildren();

  options.forEach(({ entry, index, item }) => {
    const row = document.createElement('div');
    row.className = 'case-pick';

    const emoji = document.createElement('span');
    emoji.className = 'haul-emoji';
    emoji.textContent = item.emoji;

    const info = document.createElement('div');
    info.className = 'case-pick-info';

    const name = document.createElement('p');
    name.className = 'case-pick-name';
    name.textContent = item.name;

    const meta = document.createElement('p');
    meta.className = 'case-pick-meta';
    meta.textContent = `${item.rarityLabel} · worth ${entry.value} coins`;

    info.append(name, meta);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'case-toggle';
    toggle.textContent = free > 0 ? 'Show off' : 'Case full';
    toggle.disabled = free <= 0;
    toggle.addEventListener('click', () => showOff(index));

    row.append(emoji, info, toggle);
    casePicker.append(row);
  });

  caseEmpty.hidden = options.length > 0;
}

function renderUpgrades() {
  if (!upgradeList) return;
  upgradeList.replaceChildren();

  UPGRADES.forEach((upgrade) => {
    const level = levelOf(upgrade.id);
    const cost = upgradeCost(upgrade, level);

    const card = document.createElement('article');
    card.className = 'upgrade-card';
    if (cost == null) card.classList.add('maxed');

    const head = document.createElement('div');
    head.className = 'upgrade-head';

    const emoji = document.createElement('span');
    emoji.className = 'upgrade-emoji';
    emoji.textContent = upgrade.emoji;

    const name = document.createElement('h3');
    name.className = 'upgrade-name';
    name.textContent = upgrade.name;

    const pips = document.createElement('div');
    pips.className = 'upgrade-pips';
    pips.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < upgrade.max; i += 1) {
      const pip = document.createElement('span');
      pip.className = 'pip';
      if (i < level) pip.classList.add('on');
      pips.append(pip);
    }

    head.append(emoji, name, pips);

    const blurb = document.createElement('p');
    blurb.className = 'upgrade-blurb';
    blurb.textContent = upgrade.blurb;

    const effect = document.createElement('p');
    effect.className = 'upgrade-effect';
    effect.textContent = upgrade.effect(level);

    const buy = document.createElement('button');
    buy.type = 'button';
    buy.className = 'upgrade-buy';
    if (cost == null) {
      buy.classList.add('maxed');
      buy.textContent = 'Maxed out';
      buy.disabled = true;
    } else {
      buy.textContent = `Buy · ${cost} 🪙`;
      buy.disabled = state.coins < cost;
      buy.addEventListener('click', () => buyUpgrade(upgrade.id));
    }

    card.append(head, blurb, effect, buy);
    upgradeList.append(card);
  });
}

function renderDex() {
  if (!dexGrid) return;
  dexGrid.replaceChildren();

  [...FINDS, ...CREATURES].forEach((item) => {
    const known = state.discovered.has(item.id);

    const card = document.createElement('article');
    card.className = 'dex-card';
    if (!known) card.classList.add('locked');

    const emoji = document.createElement('span');
    emoji.className = 'dex-emoji';
    emoji.textContent = known ? item.emoji : '❔';

    const name = document.createElement('p');
    name.className = 'dex-name';
    name.textContent = known ? item.name : 'Not found yet';

    const rarity = document.createElement('p');
    rarity.className = 'dex-rarity';
    rarity.textContent = item.rarityLabel;

    const blurb = document.createElement('p');
    blurb.className = 'dex-blurb';
    blurb.textContent = known ? item.blurb : 'Somewhere out in the ocean.';

    card.append(emoji, name, rarity, blurb);
    dexGrid.append(card);
  });

  setText(dexCount, `${state.discovered.size} of ${TOTAL_DISCOVERIES} discoveries`);
}

function renderOverlayStats() {
  if (!overlayStats) return;
  overlayStats.replaceChildren();

  const cells = [
    ['Dives', String(state.stats.dives)],
    ['Discoveries', `${state.discovered.size} / ${TOTAL_DISCOVERIES}`],
    ['Best find', `${state.stats.bestFind} 🪙`],
    ['Coins', formatCoins(state.coins)],
  ];

  cells.forEach(([label, value]) => {
    const cell = document.createElement('div');
    cell.className = 'stat-cell';

    const span = document.createElement('span');
    span.textContent = label;

    const strong = document.createElement('strong');
    strong.textContent = value;

    cell.append(span, strong);
    overlayStats.append(cell);
  });
}

// ---------------------------------------------------------------- actions
function sellHaulEntry(index) {
  const entry = state.haul[index];
  if (!entry) return;
  const item = itemById(entry.id);
  state.haul.splice(index, 1);
  state.coins += entry.value;
  state.stats.earned += entry.value;
  sound.sell(entry.value);
  setMessageAndRender(
    `Sold the ${item ? item.name : 'find'} for ${entry.value} coins.`
  );
  saveSoon();
}

function sellAllHaul() {
  if (!state.haul.length) return;
  const total = state.haul.reduce((sum, entry) => sum + entry.value, 0);
  const count = state.haul.length;
  state.haul = [];
  state.coins += total;
  state.stats.earned += total;
  sound.sell(total);
  setMessageAndRender(
    `Sold ${count} ${count === 1 ? 'find' : 'finds'} for ${formatCoins(total)} coins.`
  );
  saveSoon();
}

function showOff(index) {
  const entry = state.haul[index];
  const item = entry ? itemById(entry.id) : null;
  if (!entry || !item || !item.displayable) return;

  if (displayFree() <= 0) {
    setMessage('The display case is full — buy another shelf, or sell something.');
    sound.deny();
    return;
  }

  state.haul.splice(index, 1);
  state.display.push({ id: entry.id, value: entry.value });
  sound.buy();
  setMessageAndRender(`${item.name} is now in the display case by the door.`);
  saveSoon();
}

function removeFromDisplay(slot) {
  const entry = state.display[slot];
  if (!entry) return;
  const item = itemById(entry.id);
  state.display.splice(slot, 1);
  state.coins += entry.value;
  state.stats.earned += entry.value;
  sound.sell(entry.value);
  setMessageAndRender(
    `Took the ${item ? item.name : 'find'} off the shelf and sold it for ${entry.value} coins.`
  );
  saveSoon();
}

function addToTank(index, id) {
  const tank = state.tanks[index];
  const item = itemById(id);
  if (!tank || !item) return;

  if (tank.length >= tankSlots(levelOf('tankSize'))) {
    setMessage('That tank is full — buy Bigger Tanks, or sell the extras.');
    sound.deny();
    return;
  }

  const at = state.collection.indexOf(id);
  if (at === -1) return;

  state.collection.splice(at, 1);
  tank.push(item.id);
  sound.friend();
  setMessageAndRender(`${item.name} is in Tank ${index + 1}.`);
  saveSoon();
}

function removeFromTank(index, slot) {
  const tank = state.tanks[index];
  if (!tank) return;
  const id = tank[slot];
  if (!id) return;

  tank.splice(slot, 1);
  state.collection.push(id);
  state.selectedTank = index;
  sound.ui();
  renderAll();
  saveSoon();
}

function sellExtras() {
  if (!state.collection.length) return;
  const total = state.collection.reduce((sum, id) => sum + saleValue(itemById(id)), 0);
  const count = state.collection.length;
  state.collection = [];
  state.coins += total;
  state.stats.earned += total;
  sound.sell(total);
  setMessageAndRender(
    `Sold ${count} unplaced ${count === 1 ? 'find' : 'finds'} for ${formatCoins(total)} coins.`
  );
  saveSoon();
}

function buyUpgrade(id) {
  const upgrade = UPGRADE_BY_ID.get(id);
  if (!upgrade) return;

  const level = levelOf(id);
  const cost = upgradeCost(upgrade, level);

  if (cost == null) {
    setMessage(`${upgrade.name} is already maxed out.`);
    return;
  }

  if (state.coins < cost) {
    sound.deny();
    setMessage(`Not enough coins for ${upgrade.name} yet — sell a few more finds.`);
    return;
  }

  state.coins -= cost;
  state.levels[id] = level + 1;
  ensureTanks();
  sound.buy();
  setMessage(`${upgrade.name} is now level ${level + 1}.`);
  renderAll();
  saveSoon();
}

// ------------------------------------------------------------------ input
const KEY_MAP = {
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
  arrowup: 'up',
  w: 'up',
  arrowdown: 'down',
  s: 'down',
};

window.addEventListener('keydown', (event) => {
  if (!dive.active) return;
  const key = event.key.toLowerCase();

  if (KEY_MAP[key]) {
    dive.keys.add(KEY_MAP[key]);
    event.preventDefault();
    return;
  }

  if (key === ' ' || key === 'spacebar') {
    event.preventDefault();
    grabNearby();
    return;
  }

  if (key === 'e') {
    event.preventDefault();
    surfaceDive('manual');
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (KEY_MAP[key]) dive.keys.delete(KEY_MAP[key]);
});

window.addEventListener('blur', () => {
  dive.keys.clear();
  dive.target = null;
});

const pointerWorld = (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left + (dive.cam.x - dive.view.w / 2);
  const y = event.clientY - rect.top + (dive.cam.y - dive.view.h / 2);
  return { x, y };
};

let dragging = false;

canvas.addEventListener('pointerdown', (event) => {
  if (!dive.active) return;
  sound.unlock();
  dragging = true;
  canvas.setPointerCapture?.(event.pointerId);
  dive.target = pointerWorld(event);
});

canvas.addEventListener('pointermove', (event) => {
  if (!dive.active || !dragging) return;
  dive.target = pointerWorld(event);
});

const endDrag = () => {
  dragging = false;
};

canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', endDrag);

// ------------------------------------------------------------- wiring
startButton.addEventListener('click', () => {
  sound.unlock();
  state.started = true;
  startDive();
  renderAll();
});

surfaceButton.addEventListener('click', () => {
  surfaceDive('manual');
});

shopButton.addEventListener('click', () => {
  if (dive.active) return;
  openShop('counter');
});

diveButton.addEventListener('click', () => {
  startDive();
});

shopClose.addEventListener('click', () => {
  closeShop();
});

shopTabs.forEach((button) => {
  button.addEventListener('click', () => {
    sound.ui();
    selectTab(button.dataset.tab);
  });
});

sellAllButton.addEventListener('click', sellAllHaul);
if (sellExtrasButton) sellExtrasButton.addEventListener('click', sellExtras);

window.addEventListener('resize', () => {
  resizeOcean();
});

// ------------------------------------------------------------------- loop
let lastFrame = performance.now();
let hudClock = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  if (state.started) accrueIncome(dt);

  if (dive.active) {
    updateDive(dt, now);
    drawOcean(now);
  } else if (shopView.hidden) {
    // The ocean sits behind the start card, still gently moving.
    driftScene(dt, now);
    drawOcean(now);
  }

  if (!shopView.hidden) {
    drawAquariums(now);
  }

  hudClock += dt;
  if (hudClock >= 0.12) {
    hudClock = 0;
    renderHud();
  }

  if (bannerUntil && now > bannerUntil) {
    banner.classList.remove('show');
    bannerUntil = 0;
  }

  window.requestAnimationFrame(frame);
}

/** Slow wandering for the ocean behind the start card, so it feels alive. */
function driftScene(dt, now) {
  dive.friends.forEach((friend) => {
    friend.phase += dt * 0.5;
    friend.x += Math.cos(friend.phase) * 8 * dt;
    friend.y += Math.sin(friend.phase * 1.3) * 6 * dt;
    friend.x = clamp(friend.x, BOUNDS.minX, BOUNDS.maxX);
    friend.y = clamp(friend.y, BOUNDS.minY, BOUNDS.maxY);
  });

  dive.bubbleClock -= dt;
  if (dive.bubbleClock <= 0) {
    dive.bubbleClock = 0.4;
    dive.bubbles.push({
      x: rand(0, WORLD.w),
      y: rand(120, WORLD.h - 120),
      r: rand(1.4, 3),
      vy: rand(20, 40),
      life: 1,
    });
  }
  for (let i = dive.bubbles.length - 1; i >= 0; i -= 1) {
    const bubble = dive.bubbles[i];
    bubble.y -= bubble.vy * dt;
    bubble.life -= dt * 0.25;
    if (bubble.life <= 0) dive.bubbles.splice(i, 1);
  }
  void now;
}

// ------------------------------------------------------------------- boot
function boot() {
  loadGame();
  ensureTanks();
  submitScore(GAME_ID, state.discovered.size);

  buildDecor();
  resetDiveScene();
  resizeOcean();
  renderAll();
  updateButtons();

  setMessage('Dive in and see what the ocean hid.');
}

boot();
window.requestAnimationFrame(frame);
