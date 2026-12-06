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
  SEA_FRIENDS,
  KRAKEN,
  KRAKEN_ID,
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
  visitorCap,
  rollFind,
  rollCreature,
  LUCK_PER_LEVEL_FIND,
  LUCK_PER_LEVEL_FRIEND,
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
const visitorCapCount = document.querySelector('#visitor-cap');
const incomeRate = document.querySelector('#income-rate');
const bagCount = document.querySelector('#bag-count');
const messageEl = document.querySelector('#message');
const surfaceButton = document.querySelector('#surface-button');
const shopButton = document.querySelector('#shop-button');
const fullscreenButton = document.querySelector('#fullscreen-button');
const muteButton = document.querySelector('#mute-button');
const hintEl = document.querySelector('#hint');
const airWrap = document.querySelector('#air-wrap');
const airFill = document.querySelector('#air-fill');
const depthLabel = document.querySelector('#depth-label');
const banner = document.querySelector('#banner');
const bannerTitle = document.querySelector('#banner-title');
const bannerMeta = document.querySelector('#banner-meta');
const overlay = document.querySelector('#overlay');

const startButton = document.querySelector('#start-button');
const overlayStats = document.querySelector('#overlay-stats');
const goalLine = document.querySelector('#goal-line');
const coarsePointerQuery = window.matchMedia('(hover: none) and (pointer: coarse)');
const hudEl = document.querySelector('.dd-hud');

const goalList = document.querySelector('#goal-list');
const gameShell = document.querySelector('.dd-game');

const shopView = document.querySelector('#shop-view');
const shopClose = document.querySelector('#shop-close');
const cutscene = document.querySelector('#cutscene');
const cutsceneCanvas = document.querySelector('#cutscene-canvas');
const cutsceneCtx = cutsceneCanvas ? cutsceneCanvas.getContext('2d') : null;
const cutsceneCaption = document.querySelector('#cutscene-caption');
const cutsceneSkip = document.querySelector('#cutscene-skip');
const finale = document.querySelector('#finale');
const finaleWins = document.querySelector('#finale-wins');
const finaleText = document.querySelector('#finale-text');
const finaleReset = document.querySelector('#finale-reset');
const finaleKeep = document.querySelector('#finale-keep');

function dockMessage() {
  const shopOpen = Boolean(shopView && !shopView.hidden);
  const startOpen = Boolean(overlay && !overlay.hidden) && !shopOpen;
  if (!messageEl) return;
  /* The shop is its own screen: the status line belongs at the top of that
     panel, inside it. Docking it into the HUD instead made the HUD taller
     than the layout budget and pushed the whole page past the viewport. */
  const target = shopOpen ? shopView : container;
  if (messageEl.parentElement !== target) {
    /* The pane bar owns the top of the shop, so the status line docks
       under it rather than above it. */
    if (shopOpen) {
      const tabs = shopView.querySelector('.shop-tabs');
      shopView.insertBefore(messageEl, tabs ? tabs.nextSibling : shopView.firstChild);
    } else {
      container.insertBefore(messageEl, banner);
    }
  }
  messageEl.classList.toggle('is-docked', shopOpen);
  /* The start card carries its own intro, and on small phones the room it
     frees goes to the card that needs to fit. */
  messageEl.hidden = startOpen;
  /* While the shop covers the game, the page underneath must not scroll. */
  if (typeof document !== 'undefined' && document.documentElement) {
    /* Both elements: on desktop the viewport scrolls through the root, so a
       lock on body alone leaves the page movable. */
    document.documentElement.classList.toggle('dd-shop-open', shopOpen);
    if (document.body) document.body.classList.toggle('dd-shop-open', shopOpen);
  }
}

if (typeof MutationObserver === 'function') {
  const watch = new MutationObserver(dockMessage);
  if (overlay) watch.observe(overlay, { attributes: true, attributeFilter: ['hidden'] });
  if (shopView) watch.observe(shopView, { attributes: true, attributeFilter: ['hidden'] });
  dockMessage();
}
const shopCoins = document.querySelector('#shop-coins');
const shopIncome = document.querySelector('#shop-income');
const shopSub = document.querySelector('#shop-sub');
const diveButton = document.querySelector('#dive-button');
const shopTabs = [...document.querySelectorAll('[data-tab]')];
const shopPanes = [...document.querySelectorAll('.shop-pane')];

const haulList = document.querySelector('#haul-list');
const haulEmpty = document.querySelector('#haul-empty');
const sellAllButton = document.querySelector('#sell-all-button');
const counterFooter = document.querySelector('.shop-pane[data-pane="counter"] .pane-footer');
const addClose = document.querySelector('#add-close');
const sellExtrasButton = document.querySelector('#sell-extras-button');
const tankGrid = document.querySelector('#tank-grid');
const addBar = document.querySelector('#add-bar');
const addTitle = document.querySelector('#add-title');
const addList = document.querySelector('#add-list');
const caseSlots = document.querySelector('#case-slots');
const casePicker = document.querySelector('#case-picker');
const caseEmpty = document.querySelector('#case-empty');
const caseConfirm = document.querySelector('#case-confirm');
const caseConfirmText = document.querySelector('#case-confirm-text');
const caseConfirmKeep = document.querySelector('#case-confirm-keep');
const caseConfirmSell = document.querySelector('#case-confirm-sell');
/* The shelf waiting on a yes; null when no question is open. */
let pendingShelf = null;
const caseHeading = document.querySelector('.shop-pane[data-pane="display"] .pane-heading');
const upgradeList = document.querySelector('#upgrade-list');
const dexCount = document.querySelector('#dex-count');
const dexGrid = document.querySelector('#dex-grid');

// ------------------------------------------------------------ constants
const SAVE_KEY = 'deepDiverAquarium.v1';
const BANNER_MS = 2000;
const GRAB_COOLDOWN = 0.7;

/* The Kraken is the one creature in the ocean that is not rolled for: it is
   placed deep, once in a while, and it will not be held by anything less
   than the last Flippers and a full Air Tank. */
/* It has a lair, not the whole water column: its ceiling is the deep
   twilight and its floor is above the trench, so a chase can corner it
   instead of being dragged into the pressure that drinks a tank. */
const KRAKEN_TOP = 1400;
const KRAKEN_FLOOR = 2780;
const KRAKEN_SPAWN_TOP = 1900;
const KRAKEN_SPAWN_BOTTOM = 2700;
const KRAKEN_CHANCE = 0.34;
const KRAKEN_CRUISE = 300;
const KRAKEN_DASH = 356;
const KRAKEN_NET = 46;
const KRAKEN_CUTSCENE_SECONDS = 6.4;

/* The reef drops away for a very long way: the first light only reaches the top. */
const WORLD = { w: 2200, h: 4200 };
const BOUNDS = { minX: 48, maxX: WORLD.w - 48, minY: 78, maxY: WORLD.h - 58 };
const FLOOR_Y = WORLD.h - 330;
/* The seabed is drawn as a flat fill at FLOOR_Y, so the diver, the friends and
   the finds all have to stop above it: without this they swim and spawn in the
   sand below the visible sea floor. */
const FLOOR_LIMIT = FLOOR_Y - 26;
/* One depth scale for the whole HUD. The zone names, the surfacing gate and
   the refused-surface message all read from these numbers, so the label can
   never offer a surface the gate refuses, and a refusal can name the band the
   player is being asked to swim up into. */
const PX_PER_METRE = 16;
/* Surfacing is only offered in the light: you have to swim back up for it. */
const ZONE_NAMES = ['sunlit', 'twilight', 'midnight', 'abyss'];
const ZONE_EDGES = [20, 85, 150];
const SURFACE_ZONE = ZONE_NAMES[0];
const metresDeep = (y) => y / PX_PER_METRE;
/* The number the HUD shows is the depth already reached, rounded down, so it
   can never land on the far side of a band edge the diver has not passed: the
   shown metres always belong to the same band as the shown zone. */
const shownMetres = (y) => Math.floor(metresDeep(y));
/* A deeper reef needs more of everything down it to still feel alive. */
const FIND_TARGET = 220;
const CREATURE_TARGET = 90;

// ------------------------------------------------------------------ sound
const sound = (() => {
  let audio = null;
  let muted = false;
  let ambience = null;
  let musicTimer = null;
  /* Which tune is playing: the reef loop under water, the boat carol above. */
  let musicMode = 'boat';

  const ensure = () => {
    if (muted) return null;
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try {
        audio = new Ctx();
      } catch (error) {
        /* Some browsers refuse audio outright; the game stays playable. */
        return null;
      }
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  };

  /* Brown-ish noise for water and sudden sounds. */
  const noiseBuffer = (ac, seconds) => {
    const buffer = ac.createBuffer(1, Math.max(1, Math.ceil(ac.sampleRate * seconds)), ac.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = 0.985 * last + 0.015 * white;
      data[i] = last * 4.2;
    }
    return buffer;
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
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(24, slide), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  };

  const noise = (duration, options = {}) => {
    const ac = ensure();
    if (!ac) return;
    const { gain = 0.03, type = 'bandpass', freq = 700, q = 1.1, delay = 0, sweep = null } = options;
    const start = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, duration + 0.15);
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, start);
    filter.Q.value = q;
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, sweep), start + duration);
    const amp = ac.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.03);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);
    src.start(start);
    src.stop(start + duration + 0.1);
  };

  /* Ambience lives on its own bus so the whole soundscape can fade at once. */
  const ambTone = (freq, duration, options = {}) => {
    const ac = ensure();
    if (!ac || !ambience) return;
    const { type = 'sine', gain = 0.02, slide = null, delay = 0 } = options;
    const start = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.05);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ambience.bus);
    osc.start(start);
    osc.stop(start + duration + 0.1);
  };

  const ambNoise = (duration, options = {}) => {
    const ac = ensure();
    if (!ac || !ambience) return;
    const { gain = 0.02, type = 'lowpass', freq = 500, q = 0.7, delay = 0, sweep = null } = options;
    const start = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, duration + 0.2);
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, start);
    filter.Q.value = q;
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, sweep), start + duration);
    const amp = ac.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + duration * 0.4);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ambience.bus);
    src.start(start);
    src.stop(start + duration + 0.15);
  };

  /* ------------------------------------------------------------- lo-fi
     The reef at night is a slow tape loop: soft ninth chords, a lazy
     kick and a music-box lead. Everything is synthesised, so the page
     still ships no audio files. */
  const NOTE_OFFSET = {
    C: 0,
    'C#': 1,
    D: 2,
    'D#': 3,
    E: 4,
    F: 5,
    'F#': 6,
    G: 7,
    'G#': 8,
    A: 9,
    'A#': 10,
    B: 11,
  };

  const hz = (name) => {
    const match = /^([A-G]#?)(-?\d)$/.exec(name);
    if (!match) return 440;
    const note = NOTE_OFFSET[match[1]] + (Number(match[2]) + 1) * 12;
    return 440 * Math.pow(2, (note - 69) / 12);
  };

  /* i - VI - iv - V in D minor, two bars each: warm, a little melancholy,
     and it resolves back home every loop. */
  const LO_FI = {
    bpm: 68,
    bars: 8,
    chords: [
      { bass: 'D2', pad: ['D3', 'F3', 'A3', 'C4', 'E4'], lead: ['D4', 'F4', 'G4', 'A4', 'C5', 'D5'] },
      { bass: 'A#2', pad: ['D3', 'F3', 'A3', 'C4'], lead: ['D4', 'F4', 'G4', 'A4', 'C5'] },
      { bass: 'G2', pad: ['F3', 'A3', 'A#3', 'D4'], lead: ['G4', 'A4', 'A#4', 'C5', 'D5'] },
      { bass: 'A2', pad: ['E3', 'G3', 'A3', 'C#4'], lead: ['E4', 'G4', 'A4', 'C#5', 'D5'] },
    ],
  };

  /* ------------------------------------------------------- the boat carol
     The pier's own tune: the same 92 BPM creepy 8-bit carol the zombie deer
     game plays, note for note, rebuilt on this synth. It plays whenever the
     diver is out of the water, so the reef loop belongs to the dive. */
  const CAROL_BPM = 92;
  const CAROL_STEP = 60 / CAROL_BPM / 4;
  const CAROL_LOOP = 64;
  const midiHz = (note) => 440 * Math.pow(2, (note - 69) / 12);

  /* [step, midi note] */
  const CAROL_BASS = [
    [0, 38], [3, 38], [6, 41], [10, 45],
    [16, 46], [19, 46], [22, 43], [26, 45],
    [32, 41], [35, 41], [38, 40], [42, 45],
    [48, 46], [51, 46], [54, 48], [58, 45],
  ];
  /* [step, midi note, length in 16ths] */
  const CAROL_MELODY = [
    [0, 74, 2], [2, 77, 1], [4, 76, 2], [7, 74, 1], [10, 69, 2], [13, 70, 1], [14, 69, 2],
    [16, 67, 2], [19, 65, 1], [21, 64, 2], [24, 62, 2], [28, 61, 2],
    [32, 65, 2], [34, 67, 1], [36, 69, 2], [39, 70, 1], [40, 69, 2], [43, 67, 1], [45, 65, 2], [47, 64, 1],
    [48, 75, 2], [50, 74, 1], [52, 72, 2], [55, 70, 1], [56, 69, 2], [60, 74, 3],
  ];
  const CAROL_BELLS = [[0, 86], [16, 82], [32, 84], [48, 81]];
  const CAROL_HARMONY = [[8, 62], [24, 58], [40, 60], [56, 57]];

  /* A short noise tail stands in for a plate reverb, so the pads bloom. */
  const reverbBuffer = (ac, seconds = 1.7) => {
    const length = Math.ceil(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(2, length, ac.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.8);
      }
    }
    return buffer;
  };

      /* Catch sounds are short and sit right where the music lives, so the
     bed steps back for a beat instead of fighting them. */
    const duckMusic = (amount = 0.5, hold = 0.22) => {
      if (!audio || !ambience) return;
      const now = audio.currentTime;
      const duck = ambience.duckGain.gain;
      duck.cancelScheduledValues(now);
      duck.setTargetAtTime(amount, now, 0.02);
      duck.setTargetAtTime(1, now + hold, 0.3);
    };

    const startAmbience = () => {
    const ac = ensure();
    if (!ac) return;
    if (ambience) {
      ambience.bus.gain.cancelScheduledValues(ac.currentTime);
      ambience.bus.gain.setTargetAtTime(0.9, ac.currentTime, 1.2);
      ambience.musicBus.gain.setTargetAtTime(0.95, ac.currentTime, 1.2);
      startMusicClock();
      return;
    }

    const bus = ac.createGain();
    bus.gain.value = 0.0001;
    bus.connect(ac.destination);

    /* The room: a low hush of water under the music. */
    const droneFilter = ac.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 240;
    droneFilter.Q.value = 1.8;
    const droneGain = ac.createGain();
    droneGain.gain.value = 0.012;
    droneFilter.connect(droneGain);
    droneGain.connect(bus);

    /* The drone sits an octave above where it used to (F2/A2 instead of
       F1/A1): same notes, same hush, but a phone speaker can reproduce it
       instead of wasting its whole excursion on a 43 Hz tone it cannot. */
    const oscA = ac.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 87.31;
    const oscB = ac.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 110;
    oscB.detune.value = -11;
    oscA.connect(droneFilter);
    oscB.connect(droneFilter);
    oscA.start();
    oscB.start();

    const wobble = ac.createOscillator();
    wobble.frequency.value = 0.06;
    const wobbleGain = ac.createGain();
    wobbleGain.gain.value = 0.008;
    wobble.connect(wobbleGain);
    wobbleGain.connect(droneGain.gain);
    wobble.start();

    const water = ac.createBufferSource();
    water.buffer = noiseBuffer(ac, 3);
    water.loop = true;
    const waterFilter = ac.createBiquadFilter();
    waterFilter.type = 'lowpass';
    waterFilter.frequency.value = 380;
    const waterGain = ac.createGain();
    waterGain.gain.value = 0.026;
    water.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(bus);
    water.start();

    const swell = ac.createOscillator();
    swell.frequency.value = 0.045;
    const swellGain = ac.createGain();
    swellGain.gain.value = 0.012;
    swell.connect(swellGain);
    swellGain.connect(waterGain.gain);
    swell.start();

    /* ---------------------------------------------------- the tape bed */
    const musicBus = ac.createGain();
    musicBus.gain.value = 0.0001;

    /* Everything musical passes a gentle 58 Hz high-pass: the kick's tail
       and the lowest bass note keep their punch, but nothing below that
       pushes a handset driver into its limit. */
    const musicHp = ac.createBiquadFilter();
    musicHp.type = 'highpass';
    musicHp.frequency.value = 58;
    musicHp.Q.value = 0.707;
    musicBus.connect(musicHp);

    const duckGain = ac.createGain();
    duckGain.gain.value = 1;
    musicHp.connect(duckGain);
    duckGain.connect(bus);

    const warm = ac.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = 3000;
    warm.Q.value = 0.3;
    warm.connect(musicBus);

    const padBus = ac.createGain();
    padBus.gain.value = 0.95;
    padBus.connect(warm);

    const reverb = ac.createConvolver();
    reverb.buffer = reverbBuffer(ac);
    const reverbGain = ac.createGain();
    reverbGain.gain.value = 0.32;
    padBus.connect(reverb);
    reverb.connect(reverbGain);
    reverbGain.connect(musicBus);

    const delay = ac.createDelay(1.5);
    delay.delayTime.value = 0.46;
    const delayDamp = ac.createBiquadFilter();
    delayDamp.type = 'lowpass';
    delayDamp.frequency.value = 1900;
    const delayLoop = ac.createGain();
    delayLoop.gain.value = 0.24;
    delay.connect(delayDamp);
    delayDamp.connect(delayLoop);
    delayLoop.connect(delay);
    const delayGain = ac.createGain();
    delayGain.gain.value = 0.22;
    delay.connect(delayGain);
    delayGain.connect(musicBus);

    const leadBus = ac.createGain();
    leadBus.gain.value = 1;
    leadBus.connect(warm);
    leadBus.connect(delay);

    const drumBus = ac.createGain();
    drumBus.gain.value = 0.75;
    drumBus.connect(warm);

    const hitBuffer = noiseBuffer(ac, 0.3);

    const playPad = (notes, at, length) => {
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.5;
      filter.frequency.setValueAtTime(520, at);
      filter.frequency.linearRampToValueAtTime(1500, at + length * 0.45);
      filter.frequency.linearRampToValueAtTime(680, at + length);
      const amp = ac.createGain();
      const peak = 0.075 / Math.max(1, notes.length / 3);
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.linearRampToValueAtTime(peak, at + 1.4);
      amp.gain.setValueAtTime(peak, at + length - 2.2);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
      filter.connect(amp);
      amp.connect(padBus);
      notes.forEach((name, index) => {
        const osc = ac.createOscillator();
        /* Triangles on the outside voices put a little upper harmonic into
           the chord, which is what actually survives a phone speaker. */
        osc.type = index === 0 || index === notes.length - 1 ? 'triangle' : 'sine';
        osc.frequency.value = hz(name);
        osc.detune.value = (index % 2 === 0 ? -4 : 5) + rand(-2, 2);
        osc.connect(filter);
        osc.start(at);
        osc.stop(at + length + 0.1);
      });

      /* An octave above the top note: the part a phone speaker can actually
         reproduce, so the chord still reads without its low end. */
      const shimmerNote = notes[notes.length - 1];
      const shimmer = ac.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.value = hz(shimmerNote) * 2;
      shimmer.detune.value = 3;
      const shimmerAmp = ac.createGain();
      shimmerAmp.gain.setValueAtTime(0.0001, at);
      shimmerAmp.gain.linearRampToValueAtTime(0.032, at + 1.6);
      shimmerAmp.gain.setValueAtTime(0.032, at + length - 2.2);
      shimmerAmp.gain.exponentialRampToValueAtTime(0.0001, at + length);
      shimmer.connect(shimmerAmp);
      shimmerAmp.connect(padBus);
      shimmer.start(at);
      shimmer.stop(at + length + 0.1);
    };

    const playBass = (freq, at, length, gain = 0.06) => {
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(gain, at + 0.05);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
      osc.connect(amp);
      amp.connect(padBus);
      osc.start(at);
      osc.stop(at + length + 0.1);
    };

    const playLead = (freq, at, length, gain) => {
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(gain, at + 0.03);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
      lp.connect(amp);
      amp.connect(leadBus);
      /* The octave above rides along quietly: it is the part a phone
         speaker gets, and it keeps the note from sounding muffled. */
      [[freq, 1], [freq * 2, 0.32]].forEach(([f, level]) => {
        const osc = ac.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = f;
        const voice = ac.createGain();
        voice.gain.value = level;
        osc.connect(voice);
        voice.connect(lp);
        osc.start(at);
        osc.stop(at + length + 0.1);
      });
    };

    /* One square/triangle voice for the carol, through the same music bus so
       a catch still ducks it and the mute switch still silences it. */
    const carolTone = (type, freq, at, length, gain, cutoff) => {
      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = cutoff;
      lp.Q.value = 0.7;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(gain, at + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.07, length));
      osc.connect(lp);
      lp.connect(amp);
      amp.connect(leadBus);
      osc.start(at);
      osc.stop(at + length + 0.08);
    };

    /* The carol at Zombie Deer's tempo and arrangement: marching square bass,
       a music-box melody, triangle harmony and sleigh-bell ticks. */
    const scheduleCarol = (index, at) => {
      const step = index % CAROL_LOOP;

      CAROL_BASS.forEach(([s, note]) => {
        if (s !== step) return;
        const freq = midiHz(note);
        carolTone('square', freq, at, CAROL_STEP * 2.6, 0.04, 820);
        carolTone('triangle', freq * 2, at, CAROL_STEP * 1.1, 0.014, 3200);
      });

      CAROL_MELODY.forEach(([s, note, steps = 1]) => {
        if (s !== step) return;
        const freq = midiHz(note);
        const length = CAROL_STEP * steps * 0.94;
        carolTone('square', freq, at, length, 0.045, 2400);
        carolTone('triangle', freq * 0.5, at, length * 0.8, 0.016, 1600);
      });

      CAROL_HARMONY.forEach(([s, note]) => {
        if (s !== step) return;
        carolTone('triangle', midiHz(note), at, CAROL_STEP * 3.2, 0.018, 1200);
      });

      CAROL_BELLS.forEach(([s, note]) => {
        if (s !== step) return;
        carolTone('sine', midiHz(note), at, 0.6, 0.028, 6000);
        playHat(at, 0.008);
      });

      /* Sleigh-bell shuffle: an eighth-note tick with a softer ghost note. */
      if (step % 4 === 0) playHat(at, 0.009);
      if (step % 8 === 6) playHat(at + 0.02, 0.005);
    };

    const playKick = (at, gain) => {
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(76, at);
      osc.frequency.exponentialRampToValueAtTime(50, at + 0.18);
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(gain, at + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
      osc.connect(amp);
      amp.connect(drumBus);
      osc.start(at);
      osc.stop(at + 0.3);
    };

    const playRim = (at, gain) => {
      const src = ac.createBufferSource();
      src.buffer = hitBuffer;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1750;
      bp.Q.value = 2.6;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(gain, at + 0.006);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
      src.connect(bp);
      bp.connect(amp);
      amp.connect(drumBus);
      src.start(at, Math.random() * 0.12);
      src.stop(at + 0.12);
    };

    const playHat = (at, gain) => {
      const src = ac.createBufferSource();
      src.buffer = hitBuffer;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5400;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(gain, at + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
      src.connect(hp);
      hp.connect(amp);
      amp.connect(drumBus);
      src.start(at, Math.random() * 0.1);
      src.stop(at + 0.07);
    };

    const beatSeconds = 60 / LO_FI.bpm;
    let lastLead = 2;

    /* A stepwise melody reads as a tune; pure random notes read as an
       accident. Mostly move one scale step from the last note. */
    const pickLead = (scale) => {
      const step = Math.random() < 0.6 ? lastLead + (Math.random() < 0.5 ? -1 : 1) : Math.floor(Math.random() * scale.length);
      lastLead = Math.max(0, Math.min(scale.length - 1, step));
      return scale[lastLead];
    };

    const scheduleBeat = (index, at) => {
      const chord = LO_FI.chords[Math.floor(index / 8)];
      const inBar = index % 4;

      if (index % 8 === 0) {
        playPad(chord.pad, at, beatSeconds * 8 + 1.3);
        playBass(hz(chord.bass), at, beatSeconds * 3.2);
      }
      if (index % 8 === 5 && Math.random() < 0.6) {
        playBass(hz(chord.bass), at, beatSeconds * 1.6, 0.035);
      }

      if (inBar === 0 && Math.random() < 0.55) {
        const note = pickLead(chord.lead);
        const octave = Math.random() < 0.25 ? 12 : 0;
        const freq = hz(note) * (octave ? 2 : 1);
        playLead(freq, at + (Math.random() < 0.3 ? beatSeconds * 0.5 : 0), rand(0.9, 1.6), rand(0.045, 0.065));
      } else if (inBar === 2 && Math.random() < 0.32) {
        playLead(hz(pickLead(chord.lead)), at + beatSeconds * 0.5, rand(0.5, 1.1), rand(0.034, 0.046));
      }

      if (inBar === 0) playKick(at, 0.045);
      if (inBar === 2 && Math.random() < 0.6) playKick(at + beatSeconds * 0.5, 0.034);
      if (inBar === 1 || inBar === 3) playRim(at + 0.02, rand(0.012, 0.02));
      if (Math.random() < 0.72) playHat(at + beatSeconds * 0.5 + 0.05, rand(0.008, 0.015));
      if (inBar === 0 && Math.random() < 0.3) playHat(at + 0.02, 0.007);
    };

    ambience = {
      bus,
      droneFilter,
      droneGain,
      waterGain,
      musicBus,
      duckGain,
      nextDrip: 2.4,
      nextMoan: 24,
      beat: 0.4,
      warned: false,
      nextBeat: ac.currentTime + 0.3,
      beatIndex: 0,
      schedule: scheduleBeat,
      mode: musicMode,
      carolIndex: 0,
      carolNext: ac.currentTime + 0.2,
      scheduleCarol,
    };

    bus.gain.setTargetAtTime(0.9, ac.currentTime, 1.8);
    musicBus.gain.setTargetAtTime(0.95, ac.currentTime, 2.4);
    startMusicClock();
  };

  /* Lookahead clock: schedule the next fraction of a second of the loop,
     never everything at once. If the tab was asleep, skip the gap. */
  const startMusicClock = () => {
    if (musicTimer || !ambience) return;
    musicTimer = window.setInterval(() => {
      if (!audio || !ambience || muted) return;
      const now = audio.currentTime;
      const horizon = now + 0.45;
      let guard = 0;
      /* Above water the carol runs; under water the lo-fi reef loop does. */
      if (ambience.mode === 'boat') {
        if (ambience.carolNext < now - 0.6) ambience.carolNext = now + 0.08;
        while (ambience.carolNext < horizon && guard < 24) {
          ambience.scheduleCarol(ambience.carolIndex, ambience.carolNext);
          ambience.carolNext += CAROL_STEP;
          ambience.carolIndex = (ambience.carolIndex + 1) % CAROL_LOOP;
          guard += 1;
        }
        return;
      }
      if (ambience.nextBeat < now - 0.6) ambience.nextBeat = now + 0.08;
      while (ambience.nextBeat < horizon && guard < 24) {
        ambience.schedule(ambience.beatIndex, ambience.nextBeat);
        ambience.nextBeat += 60 / LO_FI.bpm;
        ambience.beatIndex = (ambience.beatIndex + 1) % (LO_FI.bars * 4);
        guard += 1;
      }
    }, 160);
  };

  const stopAmbience = () => {
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
    if (!audio || !ambience) return;
    ambience.bus.gain.cancelScheduledValues(audio.currentTime);
    ambience.bus.gain.setTargetAtTime(0.0001, audio.currentTime, 0.25);
    if (audio.state === 'running') {
      window.setTimeout(() => {
        if (audio && muted && audio.state === 'running') audio.suspend();
      }, 450);
    }
  };

  return {
    unlock: () => {
      const ac = ensure();
      if (ac) startAmbience();
      return ac;
    },
    isMuted: () => muted,
    /* Swap the tune: 'dive' for the reef loop, 'boat' for the carol. */
    setMode: (mode) => {
      musicMode = mode;
      if (!ambience || ambience.mode === mode) return;
      ambience.mode = mode;
      const now = audio ? audio.currentTime : 0;
      if (mode === 'boat') {
        ambience.carolIndex = 0;
        ambience.carolNext = now + 0.12;
      } else {
        ambience.beatIndex = 0;
        ambience.nextBeat = now + 0.12;
      }
    },
    setMuted: (value) => {
      muted = value;
      if (muted) {
        stopAmbience();
      } else {
        ensure();
        startAmbience();
      }
    },
    /* Called every frame: keeps the water breathing and the heart beating. */
    tick: (dt, airRatio = 1, depthRatio = 0) => {
      if (!ambience || muted || !audio) return;
      const now = audio.currentTime;

      ambience.droneFilter.frequency.setTargetAtTime(280 - depthRatio * 150, now, 1.4);
      ambience.droneGain.gain.setTargetAtTime(0.03 + depthRatio * 0.018, now, 2);
      ambience.waterGain.gain.setTargetAtTime(0.035 - depthRatio * 0.015, now, 2);
      /* Running out of air pulls the music back, so the heartbeat and the
         tank warning are what the player hears. */
      ambience.musicBus.gain.setTargetAtTime(airRatio < 0.3 ? 0.5 : 0.95, now, 1.2);

      ambience.nextDrip -= dt;
      if (ambience.nextDrip <= 0) {
        ambience.nextDrip = rand(4.5, 9);
        ambTone(rand(520, 880), 0.1, { gain: rand(0.01, 0.022), slide: rand(150, 240) });
        if (Math.random() < 0.4) {
          ambNoise(0.16, { gain: 0.01, freq: rand(900, 1600), type: 'bandpass', q: 2 });
        }
      }

      ambience.nextMoan -= dt;
      if (ambience.nextMoan <= 0) {
        ambience.nextMoan = rand(42, 90);
        if (!prefersReducedMotion()) {
          const base = rand(56, 72);
          ambTone(base, rand(2.6, 4.4), { gain: 0.02, slide: base * 0.62 });
          ambTone(base * 1.48, 3.6, { gain: 0.009, slide: base * 0.9 });
        }
      }

      if (airRatio < 0.3) {
        if (!ambience.warned) {
          ambience.warned = true;
          ambTone(78, 1.8, { gain: 0.055, slide: 56 });
          ambNoise(1.4, { gain: 0.02, freq: 220, sweep: 90 });
        }
        ambience.beat -= dt;
        if (ambience.beat <= 0) {
          const tension = (0.3 - airRatio) / 0.3;
          ambience.beat = Math.max(0.4, 0.5 + airRatio * 2.6);
          const gain = 0.045 + tension * 0.06;
          /* The heartbeat sits where a handset can actually knock it out:
             a low thump instead of a 58 Hz tone the driver cannot follow. */
          ambTone(78, 0.17, { gain, slide: 52 });
          ambTone(68, 0.2, { gain: gain * 0.75, delay: 0.21, slide: 46 });
        }
      } else {
        ambience.warned = false;
        ambience.beat = 0.4;
      }
    },
    pickup: (worth) => {
      /* Bright and brief. The old 150 Hz thud sat under the water drone and
         was all but inaudible on a phone speaker; these two rising notes
         cut through it. The low body is still there for headphones. */
      duckMusic(0.35, 0.26);
      tone(760, 0.09, { type: 'triangle', gain: 0.07, slide: 1180 });
      tone(1180, 0.16, { type: 'sine', gain: 0.05, delay: 0.055, slide: 1560 });
      tone(150, 0.07, { type: 'sine', gain: 0.03, slide: 95 });
      noise(0.05, { gain: 0.02, freq: 3200, type: 'highpass', q: 0.7 });
      if (worth > 100) tone(560, 0.32, { type: 'triangle', gain: 0.03, delay: 0.1, slide: 880 });
    },
    friend: () => {
      duckMusic();
      tone(620, 0.12, { type: 'triangle', gain: 0.048, slide: 930 });
      tone(1240, 0.2, { type: 'sine', gain: 0.032, delay: 0.06, slide: 1560 });
      noise(0.14, { gain: 0.014, freq: 900, sweep: 2600 });
    },
    net: () => {
      duckMusic(0.55, 0.18);
      noise(0.12, { gain: 0.02, freq: 500, sweep: 1800 });
      tone(260, 0.1, { type: 'square', gain: 0.015, slide: 130 });
    },
    sell: (worth) => {
      duckMusic();
      tone(560, 0.05, { type: 'square', gain: 0.02, slide: 420 });
      tone(430, 0.08, { type: 'square', gain: 0.017, delay: 0.07, slide: 300 });
      if (worth > 150) tone(180, 0.3, { type: 'sine', gain: 0.03, delay: 0.12, slide: 120 });
    },
    buy: () => {
      duckMusic();
      tone(72, 0.7, { type: 'sine', gain: 0.045, slide: 110 });
      tone(38, 0.9, { type: 'sine', gain: 0.04, delay: 0.05 });
      noise(0.4, { gain: 0.014, freq: 300, sweep: 900 });
    },
    deny: () => {
      tone(105, 0.24, { type: 'square', gain: 0.025, slide: 62 });
      tone(84, 0.3, { type: 'square', gain: 0.018, delay: 0.14, slide: 48 });
    },
    surface: () => {
      noise(0.5, { gain: 0.035, freq: 260, sweep: 2400 });
      noise(0.35, { gain: 0.03, freq: 700, type: 'bandpass', q: 0.7, delay: 0.4, sweep: 180 });
      tone(220, 0.3, { type: 'sine', gain: 0.02, slide: 90 });
    },
    /* The little outboard waking up behind the splash, so the ride home has
       an engine under it and not just the boat's own ambience. */
    ride: () => {
      duckMusic(0.45, 0.3);
      noise(0.95, { gain: 0.016, freq: 90, sweep: 150 });
      tone(58, 0.9, { type: 'square', gain: 0.012, slide: 44 });
      tone(96, 0.45, { type: 'triangle', gain: 0.01, delay: 0.3, slide: 72 });
    },
    sting: () => {
      tone(46, 2.2, { type: 'sine', gain: 0.05, slide: 30 });
      noise(1.6, { gain: 0.02, freq: 180, sweep: 70 });
    },
    shadow: () => {
      tone(34, 2.6, { type: 'sine', gain: 0.035, slide: 26 });
      noise(1.8, { gain: 0.012, freq: 240, sweep: 120 });
    },
    /* The end of the game: a deep, slow thing under the boat, then two clear
       notes on top of it so a phone speaker carries the moment. */
    kraken: () => {
      duckMusic(0.6, 0.5);
      tone(38, 2.6, { type: 'sine', gain: 0.075, slide: 26 });
      tone(57, 1.9, { type: 'triangle', gain: 0.03, delay: 0.1, slide: 38 });
      noise(2.2, { gain: 0.02, freq: 120, sweep: 60 });
      tone(760, 0.5, { type: 'triangle', gain: 0.045, delay: 0.5, slide: 1180 });
      tone(1140, 0.8, { type: 'sine', gain: 0.03, delay: 0.9, slide: 1520 });
    },
    ui: () => {
      tone(240, 0.045, { type: 'square', gain: 0.016, slide: 200 });
    },
  };
})();

// --------------------------------------------------------------- mute/full
const refreshMute = () => {
  if (!muteButton) return;
  const muted = sound.isMuted();
  muteButton.textContent = muted ? '🔇' : '🔊';
  muteButton.setAttribute('aria-pressed', String(muted));
  muteButton.setAttribute('aria-label', muted ? 'Unmute sounds' : 'Mute sounds');
};

if (readMuted('deepDiverMuted')) sound.setMuted(true);
refreshMute();

muteButton?.addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.isMuted());
  writeMuted(sound.isMuted());
  refreshMute();
  if (!sound.isMuted()) sound.ui();
});

/* One gesture anywhere opens the audio, so a catch cannot land silent because
   the player reached the water some other way than the Dive in button. */
document.addEventListener('pointerdown', () => sound.unlock(), { once: true, passive: true });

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
  stats: { dives: 0, finds: 0, bestFind: 0, earned: 0, caught: 0, trash: 0 },
  goals: [],
  goalsDone: 0,
  /* Games finished, and whether the ending has already been watched: the
     counter is the one thing a reset keeps. */
  wins: 0,
  finished: false,
  celebrated: false,
  perSecond: 0,
  storageAvailable: true,
};

const levelOf = (id) => state.levels[id] || 0;

const dive = {
  active: false,
  bag: 0,
  items: [],
  friends: [],
  kraken: null,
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

// ------------------------------------------------------------- the dive log
const GOAL_TRACKS = [
  { id: 'finds', label: 'things found', base: 16, reward: 100, value: () => state.stats.finds },
  { id: 'trash', label: 'rubbish hauled up', base: 10, reward: 95, value: () => state.stats.trash },
  { id: 'caught', label: 'sea friends caught', base: 5, reward: 110, value: () => state.stats.caught },
  { id: 'best', label: 'coins from one find', base: 150, reward: 120, value: () => state.stats.bestFind },
  { id: 'visitors', label: 'visitors in a day', base: 8, reward: 130, value: () => aquariumStats().visitors },
  { id: 'discoveries', label: 'different discoveries', base: 14, reward: 140, value: () => state.discovered.size },
];

const trackById = (id) => GOAL_TRACKS.find((track) => track.id === id) || GOAL_TRACKS[0];

const goalProgress = (goal) => {
  const track = trackById(goal.track);
  return { track, value: Math.max(0, track.value()), done: track.value() >= goal.n };
};

function seedGoals() {
  if (state.goals.length) return;
  /* The first rung of the dive log has to be reachable on the first dive:
     a full basket pays out and the first upgrade stops feeling far away. */
  state.goals = [
    { track: 'finds', n: 6, reward: 100 },
    { track: 'trash', n: 10, reward: 95 },
    { track: 'visitors', n: 10, reward: 140 },
  ];
}

function checkGoals() {
  if (!state.goals.length) seedGoals();
  let changed = false;
  /* The biggest gallery the crowd upgrades could ever build. An older save
     can carry a visitors rung from before the room grew, and one asking for
     more people than that could never be finished, so it comes down to the
     room the aquarium can actually hold. */
  const crowdRoof = visitorCap(
    UPGRADE_BY_ID.get('lights').max,
    UPGRADE_BY_ID.get('sign').max,
  );
  state.goals.forEach((goal) => {
    if (goal.track === 'visitors' && goal.n > crowdRoof) goal.n = crowdRoof;
    /* Same for the collection: a rung past the whole catalogue could never
       be finished, so it comes down to the last discovery. */
    if (goal.track === 'discoveries' && goal.n > TOTAL_DISCOVERIES) goal.n = TOTAL_DISCOVERIES;
  });
  state.goals.forEach((goal, index) => {
    if (goalProgress(goal).value < goal.n) return;
    const track = trackById(goal.track);
    state.coins += goal.reward;
    state.goalsDone += 1;
    /* Rotate onto a track the dive log is not already showing. */
    const active = new Set(state.goals.filter((_, i) => i !== index).map((entry) => entry.track));
    const start = (GOAL_TRACKS.indexOf(track) + state.goalsDone + 1) % GOAL_TRACKS.length;
    const nextN = Math.round(goal.n * 1.5) + 2;
    /* A visitors rung asking for more people than the room can ever hold
       would sit in the log for good, so that track steps aside until the
       gallery can grow into it. */
    let next = GOAL_TRACKS.find((candidate) => !active.has(candidate.id)) || GOAL_TRACKS[start];
    for (let step = 0; step < GOAL_TRACKS.length; step += 1) {
      const candidate = GOAL_TRACKS[(start + step) % GOAL_TRACKS.length];
      if (active.has(candidate.id)) continue;
      if (candidate.id === 'visitors' && nextN > crowdRoof) continue;
      next = candidate;
      break;
    }
    state.goals[index] = {
      track: next.id,
      n: nextN,
      reward: Math.round(goal.reward * 1.25),
    };
    if (performance.now() >= messageHoldUntil) {
      setMessage(`Dive log: ${track.label} done. +${goal.reward} coins.`);
    }
    sound.buy();
    changed = true;
  });
  if (changed) {
    saveSoon();
    renderAll();
  }
}

let goalSignature = '';

function renderGoals() {
  if (!state.goals.length) seedGoals();
  let currentGoal = null;
  for (let i = 0; i < state.goals.length; i += 1) {
    if (!goalProgress(state.goals[i]).done) {
      currentGoal = state.goals[i];
      break;
    }
  }
  if (!currentGoal) currentGoal = state.goals[0];
  const current = goalProgress(currentGoal);

  if (goalLine) {
    goalLine.hidden = false;
    setText(
      goalLine,
      `Next: ${current.track.label} ${Math.min(current.value, currentGoal.n)} / ${currentGoal.n} · +${currentGoal.reward} coins`,
    );
  }

  const signature = state.goals.map((goal) => `${goal.track}:${goal.n}:${goalProgress(goal).value}`).join('|');
  if (!goalList || signature === goalSignature) return;
  goalSignature = signature;
  goalList.replaceChildren(
    ...state.goals.map((goal) => {
      const { track, value, done } = goalProgress(goal);
      const row = document.createElement('div');
      row.className = `goal-row${done ? ' done' : ''}`;
      const label = document.createElement('span');
      label.className = 'goal-label';
      label.textContent = `${track.label} ${Math.min(value, goal.n)} / ${goal.n}`;
      const bar = document.createElement('span');
      bar.className = 'goal-track';
      const fill = document.createElement('span');
      fill.style.width = `${Math.min(100, (value / goal.n) * 100)}%`;
      bar.append(fill);
      const reward = document.createElement('span');
      reward.className = 'goal-reward';
      reward.textContent = done ? 'done' : `+${goal.reward}`;
      row.append(label, bar, reward);
      return row;
    })
  );
}

// ------------------------------------------------------------ save / load
let saveTimer = 0;
/* Set when the save says a dive was running, so the boat can say what happened
   to it instead of pretending nothing was lost. */
let interruptedDive = false;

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
        goals: state.goals,
        goalsDone: state.goalsDone,
        wins: state.wins,
        finished: state.finished,
        celebrated: state.celebrated,
        started: state.started,
        diving: dive.active,
        stats: {
          dives: Math.round(state.stats.dives),
          finds: Math.round(state.stats.finds),
          bestFind: Math.round(state.stats.bestFind),
          earned: Math.round(state.stats.earned),
          caught: Math.round(state.stats.caught),
          trash: Math.round(state.stats.trash || 0),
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

    if (data.started === true) state.started = true;
    if (data.diving === true) interruptedDive = true;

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

    if (Array.isArray(data.goals)) {
      const loaded = data.goals
        .slice(0, 4)
        .map((goal) => {
          if (!goal || typeof goal !== 'object') return null;
          const track = GOAL_TRACKS.find((entry) => entry.id === goal.track);
          const n = Math.round(Number(goal.n));
          const reward = Math.round(Number(goal.reward));
          if (!track || !Number.isFinite(n) || n <= 0) return null;
          return { track: track.id, n: clamp(n, 1, 99_999), reward: Number.isFinite(reward) ? clamp(reward, 1, 99_999) : track.reward };
        })
        .filter(Boolean);
      if (loaded.length) {
        /* Older saves could log the same track twice; give the spare row a
           track the log is not already showing. */
        const present = new Set(loaded.map((goal) => goal.track));
        const used = new Set();
        state.goals = loaded
          .map((goal) => {
            if (!used.has(goal.track)) {
              used.add(goal.track);
              return goal;
            }
            const spare = GOAL_TRACKS.find((track) => !present.has(track.id));
            if (!spare) return null;
            present.add(spare.id);
            used.add(spare.id);
            return { track: spare.id, n: goal.n, reward: goal.reward };
          })
          .filter(Boolean);
      }
    }
    if (Number.isFinite(Number(data.goalsDone))) state.goalsDone = clamp(Math.round(Number(data.goalsDone)), 0, 99_999);

    if (Number.isFinite(Number(data.wins))) state.wins = clamp(Math.round(Number(data.wins)), 0, 99_999);
    if (data.finished === true) state.finished = true;
    if (data.celebrated === true) state.celebrated = true;

    if (data.stats && typeof data.stats === 'object') {
      const clean = (value, max) =>
        Number.isFinite(Number(value)) ? clamp(Math.round(Number(value)), 0, max) : 0;
      state.stats.dives = clean(data.stats.dives, 999_999);
      state.stats.trash = clean(data.stats.trash, 999_999);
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

  /* The gallery only holds so many people at once, but that roof moves: the
     two crowd upgrades buy room for more people on top of the crowd they
     pull in, so a tier bought on a full house still brings a bigger crowd. */
  const lights = levelOf('lights');
  const sign = levelOf('sign');
  const cap = visitorCap(lights, sign);
  const pull = 2 + appeal * 0.25 + displayAppeal * 0.2;
  /* Round the pull down, but let every crowd tier carry its own headcount:
     a few percent of a little aquarium rounded away to nobody, which made
     the first Lights look like it had done nothing at all. */
  const demand = Math.floor(pull * (1 + lights * 0.05) * (1 + sign * 0.12)) + lights + sign * 2;
  const visitors = Math.min(cap, demand);
  const ticket = 1 + levelOf('ticket') * 0.6;
  const snacks = levelOf('snacks');

  return {
    visitors,
    cap,
    full: demand >= cap,
    appeal,
    displayAppeal,
    ticket,
    /* The snack bar takes a little more the busier the gallery gets. */
    perSecond: visitors * ticket * 0.2 + snacks * (1 + visitors * 0.02),
  };
}

/** Write an item's glyph, tinted when the emoji needs recolouring (axolotl). */
function paintEmoji(el, item) {
  el.textContent = item.emoji;
  el.style.filter = item.tint || '';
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

/* The line a player must read — the Kraken is in the case, the ledger is
   still short, surface now — can land in the same breath as a rung of the
   dive log, whose reward message took the line and left the count unsaid.
   A held message keeps the rail for a moment; the rungs step around it. */
let messageHoldUntil = 0;

function holdMessage(text, seconds = 3.5) {
  messageHoldUntil = performance.now() + seconds * 1000;
  setMessage(text);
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

function popText(x, y, text, color, centring) {
  dive.pops.push({ x, y, text, color: color || '#fff8e7', life: 1.1, centre: Boolean(centring) });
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
      /* Keep the takings down in the gallery floor: spawned higher they
         drifted up over the "TANK N" labels and covered their names. */
      aquariumPops.push({
        x: rand(60, 840),
        y: rand(236, 246),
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

/* The water tells you how far down you are without a gauge. The first edge is
   the surfacing gate, so "sunlit" always means "you can surface from here". */
function depthZone(y) {
  const metres = metresDeep(y);
  const index = ZONE_EDGES.findIndex((edge) => metres < edge);
  return ZONE_NAMES[index === -1 ? ZONE_NAMES.length - 1 : index];
}

/* Air does not last as long down in the dark: the pressure drinks it. */
function pressureDrain(y) {
  return 1 + depthBonus(y);
}

/* The deeper the water, the more it keeps the good stuff for itself. */
function depthLuck(depth) {
  /* Even the sunlit reef is worth diving, and the dark still pays much better. */
  return 0.55 + Math.pow(depth, 1.2) * 2.4;
}

function spawnFind() {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    /* Spread finds evenly down the whole water column. This used to lean
       hard into the deep end, which left the reachable half of a 24s dive
       with 0.7 finds on screen and the nearest 460 world px away, while the
       dark below (past the air budget) held most of the 220. Rarity is still
       gated by depth below, so the good stuff still waits in the dark. */
    const y = 260 + Math.random() * (FLOOR_LIMIT - 70 - 260);
    const luckBonus = levelOf('luck') * LUCK_PER_LEVEL_FIND + depthLuck(depthBonus(y));
    let roll = rollFind(luckBonus);
    /* The really big finds only wait down in the dark, not in the shallows. */
    for (let reroll = 0; reroll < 3 && roll && roll.item.rarity === 'legendary' && y < 2400; reroll += 1) {
      roll = rollFind(luckBonus * 0.4);
    }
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
    const y = rand(240, FLOOR_LIMIT - 70);
    const luckBonus = levelOf('luck') * LUCK_PER_LEVEL_FRIEND + Math.pow(depthBonus(y), 1.3) * 2.6;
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
      fleeSpeed: speed * 1.7,
    });
    return;
  }
}

function fillOcean() {
  while (dive.items.length < FIND_TARGET) spawnFind();
  while (dive.friends.length < CREATURE_TARGET) spawnFriend();
}

/* The reef gets picked over near the surface, which left the first screen
   of every dive as empty water: a new player swam down into nothing while
   the air ran out. Seed a handful of shallow finds and a friend or two
   inside the first frame — short landscape screens cut off anything much
   below the boat, so the seed distances stay close enough for every view. */
function seedShallows() {
  for (let i = 0; i < 3; i += 1) {
    const roll = rollFind(0.4);
    if (!roll) continue;
    dive.items.push({
      item: roll.item,
      value: roll.value,
      x: WORLD.w / 2 + (i === 1 ? 130 : -130) + rand(-30, 30),
      y: dive.diver.y + 40 + i * 45 + rand(-8, 8),
      phase: rand(0, TAU),
    });
  }
  for (let i = 0; i < 2; i += 1) {
    const item = rollCreature(0.5);
    if (!item) continue;
    const speed = { common: 62, uncommon: 70, rare: 78, legendary: 86 }[item.rarity] || 62;
    dive.friends.push({
      item,
      x: WORLD.w / 2 + (i === 0 ? -110 : 110),
      y: dive.diver.y + 55 + i * 50,
      vx: rand(-1, 1),
      vy: rand(-1, 1),
      phase: rand(0, TAU),
      speed,
      fleeSpeed: speed * 1.7,
    });
  }
}

function resetDiveScene() {
  dive.kraken = null;
  dive.rings = [];
  dive.chain = 0;
  dive.chainUntil = 0;
  dive.shake = 0;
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
  dive.rings = [];
  dive.chain = 0;
  dive.chainUntil = 0;
  dive.shake = 0;
  dive.target = null;
  dive.bag = 0;
  fillOcean();
}

/* Dense phone panels hand us a big backing store. If the compositor cannot
   fill it, the render scale steps down; once frames show headroom it steps
   back up one notch at a time, and a notch that turns out to be too much
   becomes the ceiling, so a device that was only briefly busy climbs back
   while a device that is genuinely slow settles instead of hunting. */
let renderDpr = 0;
let renderTop = 2;
let perfClock = 0;
let perfFrames = 0;
let perfLong = 0;
let slowWindows = 0;
let fastWindows = 0;
let adaptCooldown = 0;
let perfPauseLeft = 0;
let topFailUntil = 0;
const RENDER_STEP = 0.35;
const RENDER_FLOOR = 1.3;
const nativeRenderDpr = () => Math.min(window.devicePixelRatio || 1, 2);

/* Start-ups, surfacings and shop openings all cost a few frames that have
   nothing to do with how fast the device is; keep them out of the numbers. */
function holdPerf(seconds) {
  perfPauseLeft = seconds;
  perfClock = 0;
  perfFrames = 0;
  perfLong = 0;
  slowWindows = 0;
  fastWindows = 0;
}

function resizeOcean() {
  if (!container) return;
  const cssW = Math.max(240, Math.round(container.clientWidth || 0));
  /* The canvas can be shorter than its container: on a landscape phone a
     message rail sits under the water. Measure the canvas we actually draw
     into, so the reef never runs on behind the text. */
  const cssH = Math.max(240, Math.round(canvas.clientHeight || container.clientHeight || 0));
  /* Phones get a wider window on the reef, so more of it fits. */
  const zoom = cssW < 560 ? 0.86 : 1;
  dive.zoom = zoom;
  dive.view.w = Math.round(cssW / zoom);
  dive.view.h = Math.round(cssH / zoom);
  if (!renderDpr) {
    renderDpr = nativeRenderDpr();
    renderTop = renderDpr;
  }
  const dpr = renderDpr;
  const width = Math.round(cssW * dpr);
  const height = Math.round(cssH * dpr);
  /* Resizing a canvas wipes it, and phones fire resize a lot: only resize when it moved. */
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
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
  const clock = performance.now();
  dive.chain = clock < (dive.chainUntil || 0) ? (dive.chain || 0) + 1 : 1;
  dive.chainUntil = clock + 6000;
  const chainBoost = item.placeable ? 1 : 1 + Math.min(4, dive.chain - 1) * 0.05;
  const worth = Math.round((entry.value || saleValue(item)) * chainBoost);

  dive.bag += 1;
  if (item.placeable) {
    state.collection.push(item.id);
    dive.tanked = (dive.tanked || 0) + 1;
  } else {
    state.haul.push({ id: item.id, value: worth });
  }

  state.stats.finds += 1;
  if (item.kind === 'trash') state.stats.trash += 1;
  if (!item.placeable && worth > state.stats.bestFind) state.stats.bestFind = worth;
  if (item.rarity === 'legendary' || item.rarity === 'rare') {
    dive.shake = item.rarity === 'legendary' ? 10 : 5;
  }

  if (isNew) {
    state.discovered.add(item.id);
    submitScore(GAME_ID, state.discovered.size);
  }

  /* The Kraken can be netted before the rest of the ledger fills up, so the
     last friend it was waiting for has to check the ending too. */
  if (state.discovered.has(KRAKEN_ID) && endingReady()) checkEnding();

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
  if (dive.chain >= 3) popText(dive.diver.x, dive.diver.y - 38, `chain x${dive.chain}`, '#ffd93d');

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
    warnOnce('Haul full — swim up into the light to unload it!', performance.now());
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

  /* Get moving on the first frame after a tap: at the old easing the diver
     sat still for about a tenth of a second and needed a quarter second to
     reach its swim speed, which read as a late answer to the thumb. The top
     speed is untouched, so the dive's pace and air cost stay the same. */
  const smoothing = Math.min(1, dt * 20);
  diver.vx += (dx * speed - diver.vx) * smoothing;
  diver.vy += (dy * speed - diver.vy) * smoothing;
  diver.x = clamp(diver.x + diver.vx * dt, BOUNDS.minX, BOUNDS.maxX);
  diver.y = clamp(diver.y + diver.vy * dt, BOUNDS.minY, FLOOR_LIMIT);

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

  dive.shake = Math.max(0, dive.shake - dt * 26);
  dive.rings.forEach((ring) => {
    ring.life -= dt * 1.8;
  });
  for (let i = dive.rings.length - 1; i >= 0; i -= 1) {
    if (dive.rings[i].life <= 0) dive.rings.splice(i, 1);
  }

  // Air runs out: back up we go, with everything we found.
  dive.oxy -= dt * pressureDrain(diver.y);
  if (dive.oxy <= 0) {
    dive.oxy = 0;
    surfaceDive('air');
    return;
  }

  // Finds rest in the water and bob gently until somebody picks them up.
  for (let i = dive.items.length - 1; i >= 0; i -= 1) {
    const entry = dive.items[i];
    if (Math.hypot(entry.x - diver.x, entry.y - diver.y) < 30) {
      if (dive.bag >= bagCap) {
        warnOnce('Haul full — swim up into the light to unload it!', now);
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
    } else if (friend.y > FLOOR_LIMIT - 30) {
      friend.y = FLOOR_LIMIT - 30;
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

  updateKraken(dt, now);
  /* The last catch can end the dive, so nothing below reads the old one. */
  if (!dive.active) return;

  for (let i = dive.pops.length - 1; i >= 0; i -= 1) {
    const pop = dive.pops[i];
    pop.y -= 26 * dt;
    pop.life -= dt;
    if (pop.life <= 0) dive.pops.splice(i, 1);
  }

  // Follow the diver, lazily.
  /* The hunt is framed: while the animal is close, the water leans toward
     it so its whole body stays in the frame, and lets go once it is far. */
  const kraken = dive.kraken;
  let frameX = diver.x;
  let frameY = diver.y;
  if (kraken) {
    const apart = Math.hypot(kraken.x - diver.x, kraken.y - diver.y);
    const near = clamp((900 - apart) / 400, 0, 1);
    frameX += (kraken.x - diver.x) * 0.85 * near;
    frameY += (kraken.y - diver.y) * 0.85 * near;
  }
  const follow = 1 - Math.pow(0.0015, dt);
  dive.cam.x += (frameX - dive.cam.x) * follow;
  dive.cam.y += (frameY - dive.cam.y) * follow;
  clampCamera();

  const airRatio = dive.maxOxy > 0 ? dive.oxy / dive.maxOxy : 0;
  airFill.style.width = `${Math.max(0, airRatio * 100).toFixed(1)}%`;
  airWrap.classList.toggle('low', airRatio <= 0.3 && airRatio > 0.08);
  if (airRatio <= 0.25 && !dive.airWarned) {
    dive.airWarned = true;
    sound.sting();
    setMessage('The air is going. Something down here noticed.');
  }
  airWrap.classList.toggle('empty', airRatio <= 0.08);
  setText(depthLabel, `${shownMetres(diver.y)} m · ${depthZone(diver.y)}`);

  /* Warn while there is still time to swim home, not after the tank is dry. */
  const ascentSeconds = Math.max(1.5, (diver.y - 300) / swimSpeed(levelOf('fins')));
  const airHome = ascentSeconds * pressureDrain(diver.y) * 1.15 + 2;
  airWrap.classList.toggle('home', dive.oxy <= airHome && dive.oxy > 0);
  if (!dive.turnWarned && diver.y > 480 && dive.oxy <= airHome) {
    dive.turnWarned = true;
    sound.sting();
    setMessage('That is the air you need to get home — swim for the light.');
  }

  /* Say it once: down here the pressure is what empties the tank. */
  if (diver.y > 960 && !dive.pressureWarned) {
    dive.pressureWarned = true;
    setMessage('The pressure is drinking your air — deeper water empties the tank faster.');
  }

  /* The way up only lights up near the surface, so the button follows the diver. */
  const near = nearTheLight();
  if (near !== dive.nearSurface) {
    dive.nearSurface = near;
    updateButtons();
  }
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
    if (dist < 58 && dist < foundDist) {
      foundIndex = index;
      foundDist = dist;
    }
  });

  if (foundIndex >= 0) {
    if (dive.bag >= bagSize(levelOf('bag'))) {
      warnOnce('Haul full — swim up into the light to unload it!', now);
      return;
    }
    const entry = dive.items[foundIndex];
    dive.items.splice(foundIndex, 1);
    collect(entry);
    spawnFind();
  }
}

function nearTheLight() {
  /* The gate is the sunlit band itself, not a second number that can drift
     away from what the depth label is showing. */
  return dive.active && depthZone(dive.diver.y) === SURFACE_ZONE;
}

function updateButtons() {
  const overlayOpen = !overlay.hidden || Boolean(finale && !finale.hidden);
  const shopOpen = !shopView.hidden;
  /* The aquarium is a boat-side screen and its button is the door: it opens
     the panel and closes it again. Leaving it disabled while the panel was
     open made it a dead control, because surfacing opens the panel. */
  shopButton.disabled = overlayOpen || cutscenePlaying;
  shopButton.innerHTML = shopOpen
    ? '<span class="hud-emoji" aria-hidden="true">✕</span> Close'
    : '<span class="hud-emoji" aria-hidden="true">🐠</span> Aquarium';
  shopButton.setAttribute('aria-expanded', String(shopOpen));
  shopButton.title = overlayOpen
    ? 'Dive in first'
    : shopOpen
      ? 'Back to the water'
      : 'Sell the haul and spend coins';
  /* Diving belongs on the boat itself, not only inside the panel: with the
     panel closed the player still needs a way back into the water. */
  diveButton.hidden = dive.active;
  diveButton.disabled = dive.active || cutscenePlaying;
  /* Surfacing is the only way out of a dive, so the button stays live even
     when the diver is out of range: a tap then says why instead of being
     swallowed by a disabled control. */
  const canSurface = nearTheLight();
  surfaceButton.disabled = !dive.active || cutscenePlaying;
  surfaceButton.classList.toggle('is-locked', dive.active && !canSurface);
  surfaceButton.title =
    dive.active && !canSurface
      ? `Surface — swim up into the ${SURFACE_ZONE} water first`
      : 'Surface and see what came with you';
}

function startDive() {
  if (!state.started) state.started = true;
  overlay.hidden = true;
  shopView.hidden = true;
  holdPerf(0.5);
  dive.active = true;
  dive.bag = 0;
  dive.kraken = null;
  dive.tanked = 0;
  dive.haulStart = state.haul.length;
  dive.pressureWarned = false;
  dive.oxy = airSeconds(levelOf('air'));
  dive.maxOxy = dive.oxy;
  dive.lastGrab = 0;
  dive.warnedAt = 0;
  dive.airWarned = false;
  dive.turnWarned = false;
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
  seedShallows();
  resizeOcean();
  container.classList.add('playing');
  updateButtons();
  bringGameIntoView();
  /* In the water the message floats in the hint's corner, so the two overprint
     each other; the hint is back on the boat, where it is read. */
  if (hintEl) hintEl.hidden = true;
  setMessage(
    coarsePointerQuery.matches || window.matchMedia('(max-width: 760px)').matches
      ? 'Take what the reef gives you. Tap a friend nearby to net it. Surface in the light.'
      : 'Take what the reef gives you. Space nets a friend nearby. Surface in the light.',
  );
  sound.unlock();
  sound.setMode('dive');
  sound.surface();
  /* Placed after the dive's own line, so the boat's message does not
     swallow the news that something enormous is down there. */
  maybeSpawnKraken();
  saveSoon();
}

function surfaceDive(reason) {
  if (!dive.active) return;
  if (reason === 'manual' && !nearTheLight()) {
    sound.deny();
    setMessage(`Too deep to surface — swim up into the ${SURFACE_ZONE} water.`);
    return;
  }
  dive.active = false;
  if (hintEl) hintEl.hidden = false;
  holdPerf(0.6);
  /* Back on the boat: the depth readout should not keep the last dive's
     number while the shop is open. */
  setText(depthLabel, '0 m deep');
  state.stats.dives += 1;

  /* Running out of air costs you: the dark takes back about half the haul. */
  let lost = 0;
  if (reason === 'air') {
    const start = Math.min(dive.haulStart || 0, state.haul.length);
    const fresh = state.haul.splice(start);
    if (fresh.length > 1) {
      const keep = Math.max(1, Math.ceil(fresh.length / 2));
      const offset = Math.random() < 0.5 ? 0 : 1;
      const kept = fresh.filter((entry, index) => index % 2 === offset).slice(0, keep);
      lost = fresh.length - kept.length;
      state.haul.push(...kept);
    } else {
      state.haul.push(...fresh);
    }
  }

  const count = dive.bag;
  /* Corals and sea friends ride home in the bag but land in the tanks, not
     the basket, so say where each share went instead of quoting one number
     the counter cannot match. */
  const tanked = dive.tanked || 0;
  const basketCaught = Math.max(0, count - tanked);
  dive.bag = 0;
  dive.tanked = 0;
  dive.target = null;
  dive.pops = [];
  dive.bubbles = [];

  surfaceButton.disabled = true;
  shopButton.disabled = false;
  container.classList.remove('playing');

  sound.setMode('boat');
  sound.surface();
  saveNow();
  /* Surfacing by hand is a boat ride home rather than a jump cut into the
     panel; the ride lands on the island where the shop and the tanks sit.
     Running out of air still returns at once, so the banner saying what the
     dark took lands while the dive is still the last thing that happened. */
  const arrive = () => {
    /* The ending is not a shop trip: on a phone the shop is a full screen
       above the water, and a scene played underneath it is a scene nobody
       sees. The last scene plays over the water and the card follows it. */
    if (reason === 'finale') {
      setMessage('Every sea friend in the reef is in the tanks. There is something in the glass case.');
      if (prefersReducedMotion()) showFinale();
      else playKrakenCutscene(showFinale);
      return;
    }
    openShop('counter');
    if (reason === 'air') {
      setMessage(
        lost > 0
          ? tanked > 0
            ? `Out of air! The dark took ${lost} ${lost === 1 ? 'find' : 'finds'} back. ${Math.max(0, basketCaught - lost)} kept in the basket, ${tanked} for the tanks.`
            : `Out of air! The dark took ${lost} ${lost === 1 ? 'find' : 'finds'} back. You kept the rest.`
          : count === 0
            ? 'Out of air! Something brought you back up. The reef keeps its secrets.'
            : 'Out of air! Something brought you back up. Look what came with you.',
      );
      showBanner(
        'Out of air!',
        lost > 0
          ? `The dark took ${lost} back`
          : count === 0
            ? 'You came up empty-handed'
            : 'Everything you found came back up',
        'surface',
      );
    } else if (count === 0) {
      setMessage('Back on the boat with empty hands. The tanks are still watching.');
    } else {
      setMessage(
        tanked > 0
          ? `Back on the boat with ${count} ${count === 1 ? 'find' : 'finds'} — ${basketCaught} in the basket, ${tanked} for the tanks.`
          : `Back on the boat with ${count} ${count === 1 ? 'find' : 'finds'}. Nothing followed you.`,
      );
      showBanner(
        `Back up with ${count}`,
        count === 1 ? 'find in the basket' : 'finds in the basket',
        'surface',
      );
    }
  };
  /* The ending is one scene, not two: the ride home is already familiar and
     the last scene is the one the player has been playing for. */
  if (reason === 'manual' && cutsceneCanvas && !prefersReducedMotion()) {
    playBoatCutscene(arrive);
  } else {
    arrive();
  }
}

// ------------------------------------------------------------- the Kraken
/* The Kraken is not rolled for like the other friends: it is placed in the
   dark part of the reef, it cruises until a lamp gets close and then it
   leaves at a speed no Flippers but the last pair can follow, and it will
   not be held without a full Air Tank carrying the chase. Netting it is the
   end of the game, so every part of the hunt has to be earned. */
const canHoldKraken = () =>
  levelOf('fins') >= UPGRADE_BY_ID.get('fins').max &&
  levelOf('air') >= UPGRADE_BY_ID.get('air').max;

const seaFriendsCaught = () =>
  SEA_FRIENDS.reduce((sum, item) => sum + (state.discovered.has(item.id) ? 1 : 0), 0);

const seaFriendsLeft = () => SEA_FRIENDS.length - seaFriendsCaught();

const endingReady = () => SEA_FRIENDS.every((item) => state.discovered.has(item.id));

function maybeSpawnKraken() {
  if (state.finished) return;
  if (Math.random() > KRAKEN_CHANCE) return;
  dive.kraken = {
    item: KRAKEN,
    x: rand(BOUNDS.minX + 140, BOUNDS.maxX - 140),
    y: rand(KRAKEN_SPAWN_TOP, KRAKEN_SPAWN_BOTTOM),
    vx: rand(-30, 30),
    vy: rand(-20, 20),
    phase: rand(0, TAU),
    stirred: false,
    slippedAt: 0,
  };
  sound.shadow();
  showBanner('Something enormous', 'far below, and moving', 'legendary');
  setMessage(
    canHoldKraken()
      ? 'The water went cold. The Kraken is down there — net it to finish the aquarium.'
      : 'The water went cold. Something enormous is below, and it is faster than you. Max Flippers and Air Tank.'
  );
}

function krakenSlip(kraken, now) {
  kraken.slippedAt = now;
  const awayX = kraken.x - dive.diver.x;
  const awayY = kraken.y - dive.diver.y;
  const dist = Math.hypot(awayX, awayY) || 1;
  kraken.x = clamp(kraken.x + (awayX / dist) * 320, BOUNDS.minX + 60, BOUNDS.maxX - 60);
  kraken.y = clamp(kraken.y + Math.max(80, (awayY / dist) * 320), KRAKEN_TOP, KRAKEN_FLOOR);
  kraken.vx = (awayX / dist) * KRAKEN_DASH;
  kraken.vy = Math.abs(awayY / dist) * KRAKEN_DASH;
  dive.shake = 12;
  sound.deny();
  popText(dive.diver.x, dive.diver.y - 30, 'It slips the net!', '#ff9ee4', true);
  setMessage('It tore free. The Kraken needs the last Flippers and a full Air Tank to hold.');
}

function catchKraken() {
  if (!dive.kraken) return;
  dive.kraken = null;
  const worth = saleValue(KRAKEN);
  state.haul.push({ id: KRAKEN.id, value: worth });
  state.discovered.add(KRAKEN.id);
  state.stats.caught += 1;
  state.stats.finds += 1;
  if (worth > state.stats.bestFind) state.stats.bestFind = worth;
  submitScore(GAME_ID, state.discovered.size);
  dive.shake = 16;
  showBanner('THE KRAKEN', `${worth} coins, and a very quiet reef`, 'legendary');
  holdMessage(
    endingReady()
      ? 'The Kraken is in the case, and the ledger is full. Surface — the aquarium has something to show you.'
      : `The Kraken is in the case. The ledger still wants ${seaFriendsLeft()} more ${seaFriendsLeft() === 1 ? 'friend' : 'friends'}.`
  );
  sound.kraken();
  saveSoon();
  checkEnding();
}

function updateKraken(dt, now) {
  const kraken = dive.kraken;
  if (!kraken) return;
  const diver = dive.diver;
  const awayX = kraken.x - diver.x;
  const awayY = kraken.y - diver.y;
  const dist = Math.hypot(awayX, awayY) || 1;

  /* It holds the deep water until a lamp gets close, and then it is the
     fastest thing on the reef. */
  const stirred = dist < 200;
  if (stirred && !kraken.stirred) {
    kraken.stirred = true;
    sound.sting();
    popText(kraken.x, kraken.y - 70, 'The Kraken wakes', '#ff9ee4', true);
  }

  let vx;
  let vy;
  if (stirred) {
    kraken.phase += dt * 2.4;
    const weave = Math.sin(kraken.phase) * 14;
    vx = (awayX / dist) * KRAKEN_DASH - (awayY / dist) * weave;
    vy = (awayY / dist) * KRAKEN_DASH + (awayX / dist) * weave;
  } else {
    kraken.phase += dt * 0.7;
    vx = Math.cos(kraken.phase) * KRAKEN_CRUISE * 0.75;
    vy = Math.sin(kraken.phase * 0.8) * KRAKEN_CRUISE * 0.35;
    if (kraken.y < KRAKEN_TOP + 300) vy += KRAKEN_CRUISE * 0.3;

  }

  const turn = Math.min(1, dt * 2.2);
  kraken.vx += (vx - kraken.vx) * turn;
  kraken.vy += (vy - kraken.vy) * turn;
  kraken.x = clamp(kraken.x + kraken.vx * dt, BOUNDS.minX + 60, BOUNDS.maxX - 60);
  kraken.y = clamp(kraken.y + kraken.vy * dt, KRAKEN_TOP, KRAKEN_FLOOR);

  if (dist < 460 && !canHoldKraken()) {
    warnOnce('The Kraken is faster than this — max Flippers and Air Tank to hold it.', now);
  }

  const net = catchRadius(levelOf('net')) + KRAKEN_NET;
  if (dist >= net) return;
  if (canHoldKraken()) catchKraken();
  else if (now - (kraken.slippedAt || 0) > 3200) krakenSlip(kraken, now);
}

/* Off the screen it is not invisible: a cold pink light sits on the edge
   of the water and points the way. It is drawn over the dark, after the
   lamp's own shadow, because under that shadow a marker at the far edge
   was almost black. Without it the hunt was a guess in the dark, which is
   a lovely idea and a terrible way to spend a tank. */
/* The whole animal at once, or the beacon: its drawn rectangle, in water
   coordinates, is what "in the frame" is measured against, so a phone with
   a narrow screen never cuts the body in half. */
const KRAKEN_BOX_HALF_W = 96;
const KRAKEN_BOX_TOP = 154;
const KRAKEN_BOX_BOTTOM = 211;

/* The biggest animal whose whole body still fits the chase: 62% of the
   water's height is the cap that keeps a short phone's dome off the rim,
   and 1.02 is the size won back from the old fit. */
function krakenFit() {
  const w = (dive.view.w || 390) - 26;
  const h = ((dive.view.h || 600) - 40) * 0.62;
  return clamp(Math.min(w, h) / 410, 0.45, 1.05) * 1.02;
}

function krakenBodyBox() {
  const kraken = dive.kraken;
  if (!kraken) return null;
  const w = dive.view.w || 1;
  const h = dive.view.h || 1;
  const fit = krakenFit();
  const sx = kraken.x - (dive.cam.x - w / 2);
  const sy = kraken.y - (dive.cam.y - h / 2);
  return {
    sx,
    sy,
    fit,
    x: sx - KRAKEN_BOX_HALF_W * fit,
    y: sy - KRAKEN_BOX_TOP * fit,
    w: KRAKEN_BOX_HALF_W * 2 * fit,
    h: (KRAKEN_BOX_TOP + KRAKEN_BOX_BOTTOM) * fit,
  };
}

function krakenFramed() {
  const box = krakenBodyBox();
  if (!box) return false;
  const w = dive.view.w || 1;
  const h = dive.view.h || 1;
  return box.x >= 8 && box.y >= 8 && box.x + box.w <= w - 8 && box.y + box.h <= h - 8;
}

/* The phone harness plays the chase with real input and reads the frame
   back to check the animal's edges; nothing else calls this. */
if (typeof window !== 'undefined') {
  window.deepDiverFrame = () => {
    const box = krakenBodyBox();
    return {
      w: dive.view.w,
      h: dive.view.h,
      boss: box ? { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) } : null,
      framed: krakenFramed(),
      /* The gap between lamp and animal, so the sampler can hold the hunt
         inside the net's ring instead of ending it with a catch. */
      gap: dive.kraken && dive.diver
        ? Math.round(Math.hypot(dive.kraken.x - dive.diver.x, dive.kraken.y - dive.diver.y))
        : null,
      /* World-space bearing to the animal. The camera keeps it centred once
         the chase settles, so the box alone cannot say which way is in. */
      bearing: dive.kraken && dive.diver
        ? { x: Math.round(dive.kraken.x - dive.diver.x), y: Math.round(dive.kraken.y - dive.diver.y) }
        : null,
      pops: dive.pops.map((pop) => {
        const rect = popScreenRect(pop, dive.cam.x - (dive.view.w || 1) / 2, dive.cam.y - (dive.view.h || 1) / 2);
        return {
          text: pop.text,
          life: Math.round(pop.life * 100) / 100,
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          w: Math.round(rect.w),
          h: Math.round(rect.h),
        };
      }),
    };
  };
}

function drawKrakenBeacon(now) {
  const kraken = dive.kraken;
  if (!kraken) return;
  if (krakenFramed()) return;
  const w = dive.view.w || 1;
  const h = dive.view.h || 1;
  const sx = kraken.x - (dive.cam.x - w / 2);
  const sy = kraken.y - (dive.cam.y - h / 2);

  const edgeX = clamp(sx, 74, w - 74);
  const edgeY = clamp(sy, 104, h - 88);
  const pulse = 0.55 + Math.sin(now * 0.0045) * 0.45;
  const way = ctx.createRadialGradient(edgeX, edgeY, 2, edgeX, edgeY, 64);
  way.addColorStop(0, `rgba(255, 74, 190, ${(0.58 + pulse * 0.34).toFixed(3)})`);
  way.addColorStop(0.5, `rgba(255, 74, 190, ${(0.22 + pulse * 0.14).toFixed(3)})`);
  way.addColorStop(1, 'rgba(255, 74, 190, 0)');
  ctx.fillStyle = way;
  ctx.beginPath();
  ctx.arc(edgeX, edgeY, 64, 0, TAU);
  ctx.fill();
  /* A chevron on the rim of the glow points the way it went: a dot on the
     edge alone reads as decoration, not as a direction. */
  const angle = Math.atan2(sy - edgeY, sx - edgeX);
  ctx.save();
  ctx.translate(edgeX + Math.cos(angle) * 40, edgeY + Math.sin(angle) * 40);
  ctx.rotate(angle);
  ctx.fillStyle = `rgba(255, 158, 232, ${(0.8 + pulse * 0.2).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-9, -11);
  ctx.lineTo(-9, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = `rgba(255, 74, 190, ${(0.78 + pulse * 0.22).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(edgeX, edgeY, 11, 0, TAU);
  ctx.fill();
}

function drawKraken(now) {
  const kraken = dive.kraken;
  const box = krakenBodyBox();
  if (!box) return;
  const w = dive.view.w || 1;
  const h = dive.view.h || 1;

  /* A body half out of the water is a sliver, so the whole animal is drawn
     or the beacon stands in for it. */
  if (box.x < 8 || box.y < 8 || box.x + box.w > w - 8 || box.y + box.h > h - 8) return;

  const sx = box.sx;
  const sy = box.sy;
  const fit = box.fit;

  const t = now * 0.001;
  const awake = kraken.stirred ? 1 : 0.55;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(fit, fit);
  ctx.translate(-sx, -sy);

  /* Its own cold light in the dark, so it can be seen from further away
     than anything else on the reef. */
  const halo = ctx.createRadialGradient(sx, sy, 12, sx, sy, 330);
  halo.addColorStop(0, `rgba(255, 122, 217, ${(0.32 + 0.12 * awake).toFixed(3)})`);
  halo.addColorStop(0.45, 'rgba(178, 46, 150, 0.18)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sx, sy, 330, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const step = Math.floor(i / 2);
    const sway = Math.sin(t * 2.2 + i * 1.3) * 0.18 * awake;
    const reach = 104 + step * 30;
    const rootX = sx + side * (38 - step * 5);
    const rootY = sy + 18;
    const tipX = rootX + side * reach * (0.3 + sway);
    const tipY = rootY + reach * (0.9 - step * 0.05) + Math.sin(t * 2 + i) * 9;
    ctx.strokeStyle = 'rgba(74, 20, 74, 0.94)';
    ctx.lineWidth = (18 - step * 1.6) / fit;
    ctx.beginPath();
    ctx.moveTo(rootX, rootY);
    ctx.quadraticCurveTo(rootX + side * reach * 0.42, rootY + reach * 0.5, tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = `rgba(232, 116, 208, ${0.26 * awake + 0.1})`;
    ctx.lineWidth = 3.2 / fit;
    ctx.beginPath();
    ctx.moveTo(rootX, rootY);
    ctx.quadraticCurveTo(rootX + side * reach * 0.42, rootY + reach * 0.5, tipX, tipY);
    ctx.stroke();
  }

  ctx.fillStyle = '#3d0f38';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 100, 124, 0, 0, TAU);
  ctx.fill();
  /* Its edge catches the cold light, so the whole body reads in the dark
     and not only the eyes. */
  ctx.strokeStyle = `rgba(255, 122, 217, ${(0.2 + 0.16 * awake).toFixed(3)})`;
  ctx.lineWidth = 3 / fit;
  ctx.stroke();
  ctx.fillStyle = 'rgba(160, 52, 146, 0.46)';
  ctx.beginPath();
  ctx.ellipse(sx - 26, sy - 24, 40, 54, -0.24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(118, 38, 114, 0.85)';
  ctx.beginPath();
  ctx.moveTo(sx - 32, sy - 100);
  ctx.quadraticCurveTo(sx, sy - 154, sx + 32, sy - 100);
  ctx.closePath();
  ctx.fill();

  const eye = 26;
  [-1, 1].forEach((side) => {
    const ex = sx + side * 34;
    const ey = sy + 12;
    const slit = 1 + Math.sin(now * 0.0022 + side) * 0.08;
    ctx.fillStyle = '#ffd93d';
    ctx.beginPath();
    ctx.ellipse(ex, ey, eye, eye * 0.88, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a0714';
    ctx.beginPath();
    ctx.ellipse(ex, ey, eye * 0.26, eye * 0.78 * slit, 0, 0, TAU);
    ctx.fill();
  });
  ctx.restore();
  ctx.restore();
}

function checkEnding() {
  if (state.finished) return;
  if (!state.discovered.has(KRAKEN_ID)) return;
  if (!endingReady()) {
    const left = seaFriendsLeft();
    holdMessage(
      `The Kraken is in the case. The ledger still wants ${left} more ${left === 1 ? 'friend' : 'friends'}.`
    );
    return;
  }
  /* One ending per aquarium: the counter moves here, so a reload in the
     middle of the last scene cannot count the same game twice. */
  state.finished = true;
  state.celebrated = false;
  state.wins += 1;
  submitScore(GAME_ID, state.discovered.size);
  saveNow();
  if (dive.active) {
    setMessage('Every sea friend in the reef is in the tanks. Surface — the aquarium has something to show you.');
    surfaceDive('finale');
    return;
  }
  if (prefersReducedMotion()) showFinale();
  else playKrakenCutscene(showFinale);
}

function renderFinale() {
  if (!finale) return;
  setText(finaleWins, String(state.wins));
  if (finaleText) {
    setText(
      finaleText,
      `All ${SEA_FRIENDS.length} sea friends in the reef are in the tanks, the Kraken is in the glass case by the door, and the pier is still closed. The aquarium is not.`
    );
  }
}

function showFinale() {
  if (!finale) return;
  shopView.hidden = true;
  overlay.hidden = true;
  /* The water keeps moving behind the card: the ending sits over the reef
     it was played for, not over a flat empty panel. */
  container.classList.add('playing');
  if (hintEl) hintEl.hidden = false;
  finale.hidden = false;
  finale.setAttribute('aria-hidden', 'false');
  renderFinale();
  updateButtons();
  bringGameIntoView();
  setMessage(
    `The aquarium is finished — ${state.wins === 1 ? 'once' : `${state.wins} times`} now.`
  );
  saveNow();
}

/* The ending offers a fresh aquarium. Everything spent and collected goes
   back to the first day; the brass plate by the door keeps the count. */
function resetAquarium() {
  const wins = state.wins;
  state.coins = STARTING_COINS;
  state.coinsFraction = 0;
  state.levels = blankLevels();
  state.tanks = [STARTER_TANK.slice()];
  state.collection = [];
  state.haul = [];
  state.display = [];
  state.discovered = new Set(STARTER_TANK);
  state.selectedTank = null;
  state.stats = { dives: 0, finds: 0, bestFind: 0, earned: 0, caught: 0, trash: 0 };
  state.goals = [];
  state.goalsDone = 0;
  state.perSecond = 0;
  state.wins = wins;
  state.finished = false;
  state.celebrated = false;
  state.started = true;
  goalSignature = '';
  clearShelfConfirm();
  if (finale) {
    finale.hidden = true;
    finale.setAttribute('aria-hidden', 'true');
  }
  ensureTanks();
  saveNow();
  openShop('counter');
  renderAll();
  sound.buy();
  setMessage(
    `A new aquarium, and the old one gets a brass plate by the door: finished ${wins} ${wins === 1 ? 'time' : 'times'}.`
  );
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
  /* Down here the light gives up quickly: the first few metres are all there is. */
  const depthT = Math.pow(clamp(dive.cam.y / WORLD.h, 0, 1), 1.18);

  ctx.clearRect(0, 0, w, h);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, rgb(mix([33, 61, 61], [1, 4, 6], depthT)));
  sky.addColorStop(1, rgb(mix([8, 32, 38], [0, 1, 2], depthT)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Light falling from the surface, only near the top.
  const shore = clamp(1 - top / 520, 0, 1);
  if (shore > 0) {
    ctx.save();
    ctx.globalAlpha = shore * 0.07;
    ctx.fillStyle = '#bfe6cf';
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
    glow.addColorStop(0, 'rgba(198, 226, 198, 0.45)');
    glow.addColorStop(0.55, 'rgba(120, 170, 150, 0.16)');
    glow.addColorStop(1, 'rgba(150, 230, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, surfaceY - 90, w, 160);

    ctx.strokeStyle = 'rgba(186, 214, 202, 0.24)';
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

  const shake = prefersReducedMotion() || !dive.active ? 0 : dive.shake || 0;
  ctx.save();
  if (shake > 0.2) ctx.translate(rand(-shake, shake), rand(-shake, shake));

  // The sea floor.
  const floorScreen = FLOOR_Y - top;
  if (floorScreen < h) {
    const sand = ctx.createLinearGradient(0, floorScreen, 0, h);
    sand.addColorStop(0, 'rgba(34, 40, 34, 0.95)');
    sand.addColorStop(1, 'rgba(15, 19, 17, 0.98)');
    ctx.fillStyle = sand;
    ctx.fillRect(0, floorScreen, w, h - floorScreen);

    ctx.strokeStyle = 'rgba(120, 152, 132, 0.13)';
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
      ctx.strokeStyle = piece.tone > 0.5 ? '#163a31' : '#1d473b';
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
      ctx.fillStyle = piece.tone > 0.5 ? '#1a2529' : '#151e22';
      ctx.beginPath();
      ctx.ellipse(sx, sy, radius, radius * 0.7, piece.phase, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(150, 182, 178, 0.07)';
      ctx.beginPath();
      ctx.ellipse(sx - radius * 0.2, sy - radius * 0.25, radius * 0.55, radius * 0.34, 0, 0, TAU);
      ctx.fill();
    }
  });

  // Plankton drifting in the water.
  ctx.fillStyle = 'rgba(168, 200, 186, 0.3)';
  plankton.forEach((speck) => {
    const sx = speck.x - left + Math.sin(now * 0.0004 + speck.phase) * 14;
    const sy = speck.y - top + Math.cos(now * 0.0003 + speck.phase) * 10;
    if (sx < 0 || sx > w || sy < 0 || sy > h) return;
    ctx.globalAlpha = 0.1 + (speck.size - 0.7) * 0.22;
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
    /* Deep finds glow harder so they can still be seen down in the dark, and
       the rare ones burn through the haze that much more. */
    const glowT = clamp(dive.cam.y / WORLD.h, 0, 1);
    const rare = entry.item.rarity === 'rare' || entry.item.rarity === 'legendary';
    const legendary = entry.item.rarity === 'legendary';
    const radius = (rare ? 44 : 30) + glowT * (rare ? 30 : 16);
    const strength = (rare ? 0.4 : 0.2) + glowT * (rare ? 0.46 : 0.32);
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, radius);
    glow.addColorStop(0, `${entry.item.color || '#8ee6ff'}`);
    glow.addColorStop(0.45, `${entry.item.color || '#8ee6ff'}55`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = strength * pulse;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (rare) {
      ctx.save();
      ctx.strokeStyle = entry.item.color || '#8ee6ff';
      ctx.globalAlpha = (0.42 + glowT * 0.3) * pulse;
      ctx.lineWidth = legendary ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, radius * 0.5, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.font = `24px ${EMOJI}`;
    if (rare) {
      ctx.shadowColor = entry.item.color || '#8ee6ff';
      ctx.shadowBlur = legendary ? 26 : 16;
    }
          if (entry.item.tint) ctx.filter = entry.item.tint;
      ctx.fillText(entry.item.emoji, sx, sy + Math.sin(now * 0.002 + entry.phase) * 3);
    ctx.restore();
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
    if (friend.item.tint) ctx.filter = friend.item.tint;
    ctx.fillText(friend.item.emoji, 0, Math.sin(now * 0.004 + friend.phase) * 2);
    ctx.restore();
  });

  drawKraken(now);

  // Silt hanging in the water in long, slow bands.
  for (let i = 0; i < 3; i += 1) {
    const bandY = ((i * 0.34 + 0.16) * h + Math.sin(now * 0.00013 + i * 2.1) * 46) % h;
    const band = ctx.createLinearGradient(0, bandY - 80, 0, bandY + 80);
    band.addColorStop(0, 'rgba(0, 0, 0, 0)');
    band.addColorStop(0.5, `rgba(10, 24, 26, ${0.1 + depthT * 0.1})`);
    band.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, bandY - 80, w, 160);
  }

  drawShadows(left, top);
  drawRings(left, top);
  drawBubbles(left, top);

  // The lamp, and how little of the reef it actually reaches.
  const lightX = dive.diver.x - left;
  const lightY = dive.diver.y - top;
  const flicker = prefersReducedMotion()
    ? 1
    : 0.9 + Math.sin(now * 0.009) * 0.035 + (Math.random() < 0.006 ? -0.2 : 0);
  const lamp = ctx.createRadialGradient(
    lightX,
    lightY,
    30,
    lightX,
    lightY,
    Math.max(w, h) * (0.68 - depthT * 0.2)
  );
  lamp.addColorStop(0, 'rgba(0, 0, 0, 0)');
  lamp.addColorStop(0.3, `rgba(1, 5, 7, ${0.2 + depthT * 0.36})`);
  lamp.addColorStop(0.68, `rgba(0, 3, 5, ${0.6 + depthT * 0.32})`);
  lamp.addColorStop(1, `rgba(0, 1, 3, ${Math.min(1, 0.9 + depthT * 0.1)})`);
  ctx.save();
  ctx.globalAlpha = flicker;
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const halo = ctx.createRadialGradient(lightX, lightY, 8, lightX, lightY, 130);
  halo.addColorStop(0, 'rgba(255, 214, 150, 0.12)');
  halo.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  drawDiver(now, left, top);
  drawPops(left, top);
  ctx.restore();

  /* The abyss swallows whatever the lamp does not keep hold of. */
  if (depthT > 0.4) {
    ctx.fillStyle = `rgba(0, 2, 4, ${((depthT - 0.4) * 0.42).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Thin air stains the edges of the water red.
  const airRatio = dive.maxOxy > 0 ? clamp(dive.oxy / dive.maxOxy, 0, 1) : 1;
  if (dive.active && airRatio < 0.3) {
    const pulse = 0.55 + Math.sin(now * 0.008) * 0.45;
    const fear = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.22, w / 2, h / 2, Math.max(w, h) * 0.7);
    fear.addColorStop(0, 'rgba(80, 0, 10, 0)');
    fear.addColorStop(1, `rgba(${120 + pulse * 40}, 4, 12, ${(0.3 - airRatio) * 2.2})`);
    ctx.fillStyle = fear;
    ctx.fillRect(0, 0, w, h);
  }

  /* The way to the Kraken is over all of that: the dark and the air's own
     red edges must not dim the only light that points at it. */
  drawKrakenBeacon(now);
}

const shadows = [];

function buildShadows() {
  for (let i = 0; i < 3; i += 1) {
    shadows.push({
      x: rand(0, WORLD.w),
      y: rand(320, WORLD.h - 320),
      size: rand(0.7, 1.5),
      speed: rand(16, 40) * (Math.random() < 0.5 ? -1 : 1),
      phase: rand(0, TAU),
      cooldown: rand(6, 20),
    });
  }
}

function updateShadows(dt, now) {
  shadows.forEach((shade) => {
    shade.x += shade.speed * dt;
    shade.y += Math.sin(now * 0.0002 + shade.phase) * 7 * dt;
    if (shade.x < -300) shade.x = WORLD.w + 240;
    if (shade.x > WORLD.w + 300) shade.x = -240;

    shade.cooldown -= dt;
    if (shade.cooldown <= 0) {
      const near = Math.hypot(shade.x - dive.diver.x, shade.y - dive.diver.y);
      if (dive.active && near < 420) {
        shade.cooldown = rand(18, 40);
        sound.shadow();
      }
    }
  });
}

function drawShadows(left, top) {
  shadows.forEach((shade) => {
    const sx = shade.x - left;
    const sy = shade.y - top;
    if (sx < -340 || sx > dive.view.w + 340 || sy < -180 || sy > dive.view.h + 180) return;

    ctx.save();
    ctx.translate(sx, sy);
    if (shade.speed < 0) ctx.scale(-1, 1);
    ctx.fillStyle = '#01050a';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(0, 0, 150 * shade.size, 24 * shade.size, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-108 * shade.size, 0);
    ctx.quadraticCurveTo(-190 * shade.size, -46 * shade.size, -260 * shade.size, -8 * shade.size);
    ctx.quadraticCurveTo(-186 * shade.size, 40 * shade.size, -108 * shade.size, 12 * shade.size);
    ctx.fill();
    ctx.restore();
  });
}

function drawRings(left, top) {
  dive.rings.forEach((ring) => {
    const t = 1 - ring.life;
    ctx.strokeStyle = `rgba(160, 235, 220, ${Math.max(0, ring.life) * 0.65})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ring.x - left, ring.y - top, 8 + t * 40, 0, TAU);
    ctx.stroke();
  });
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
  ctx.fillStyle = '#7c8f74';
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
  ctx.fillStyle = '#6d7b78';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-14, -14, 14, 15, 5) : ctx.rect(-14, -14, 14, 15);
  ctx.fill();
  ctx.fillStyle = '#8e2a30';
  ctx.fillRect(-13, -16, 11, 3);

  // Wetsuit.
  ctx.fillStyle = '#8f3a2c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#39555a';
  ctx.beginPath();
  ctx.ellipse(-6, 0, 3.4, 8, 0, 0, TAU);
  ctx.fill();

  // Head and mask.
  ctx.fillStyle = '#c2a88f';
  ctx.beginPath();
  ctx.arc(12, -1, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 210, 0.8)';
  ctx.beginPath();
  ctx.arc(14, -2, 4.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d6d2c0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(14, -2, 4.6, 0, TAU);
  ctx.stroke();

  // Snorkel.
  ctx.strokeStyle = '#7c8f74';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(13, -8);
  ctx.quadraticCurveTo(19, -13, 18, -18);
  ctx.stroke();

  ctx.restore();
}

/* A line sits centred on the animal, so at the rim of the water half of it
   ran off the screen ("The Kraken wakes" started left of x=0 at 320px).
   Its rect, in water coordinates, is clamped inside with a margin; the line
   is never shrunk, only moved, so it stays whole and legible. */
function popScreenRect(pop, left, top) {
  const w = dive.view.w || 1;
  const h = dive.view.h || 1;
  ctx.font = `700 14px ${EMOJI}`;
  const half = Math.min(w / 2, ctx.measureText(pop.text).width / 2 + 8);
  /* A beat in the boss's story is a title, so it is centred on the water
     first and only clamped second, for a water narrower than the line.
     A label stays over the thing it names: finds, chains and coin pops. */
  const x = pop.centre ? clamp(w / 2, half, w - half) : clamp(pop.x - left, half, w - half);
  const y = clamp(pop.y - top, 22, h - 12);
  return { x: x - half, y: y - 13, w: half * 2, h: 18 };
}

function drawPops(left, top) {
  dive.pops.forEach((pop) => {
    const rect = popScreenRect(pop, left, top);
    ctx.save();
    ctx.globalAlpha = clamp(pop.life, 0, 1);
    ctx.fillStyle = pop.color;
    ctx.font = `700 14px ${EMOJI}`;
    ctx.textAlign = 'center';
    ctx.fillText(pop.text, rect.x + rect.w / 2, rect.y + 13);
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
  wall.addColorStop(0, '#0a1114');
  wall.addColorStop(1, '#030506');
  tankCtx.fillStyle = wall;
  tankCtx.fillRect(0, 0, W, H);

  tankCtx.fillStyle = '#0b1214';
  tankCtx.fillRect(0, H - 42, W, 42);
  tankCtx.fillStyle = 'rgba(160, 200, 190, 0.04)';
  for (let x = 0; x < W; x += 60) tankCtx.fillRect(x, H - 42, 34, 42);

  tankCtx.fillStyle = '#8fb8ad';
  tankCtx.font = '700 12px "Courier New", monospace';
  tankCtx.textAlign = 'left';
  tankCtx.textBaseline = 'alphabetic';
  tankCtx.fillText('REEFSIDE AQUARIUM', 20, 24);

  const stats = aquariumStats();
  tankCtx.textAlign = 'right';
  tankCtx.fillStyle = '#7d938c';
  tankCtx.fillText(`${stats.visitors}/${stats.cap} visitors today`, W - 20, 24);

  // One bad red light over the gallery.
  const lamp = tankCtx.createRadialGradient(W / 2, 0, 20, W / 2, 0, 470);
  lamp.addColorStop(0, 'rgba(170, 34, 48, 0.22)');
  lamp.addColorStop(1, 'rgba(170, 34, 48, 0)');
  tankCtx.fillStyle = lamp;
  tankCtx.fillRect(0, 0, W, H);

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
    glass.addColorStop(0, '#123a37');
    glass.addColorStop(1, '#030d11');
    tankCtx.fillStyle = glass;
    tankCtx.beginPath();
    if (tankCtx.roundRect) tankCtx.roundRect(x, tankY, tankW, tankH, 6);
    else tankCtx.rect(x, tankY, tankW, tankH);
    tankCtx.fill();

    // Sand.
    tankCtx.fillStyle = '#2a3129';
    tankCtx.beginPath();
    tankCtx.ellipse(x + tankW / 2, tankY + tankH, tankW * 0.56, 16, 0, Math.PI, TAU);
    tankCtx.fill();

    // Waterline shimmer.
    tankCtx.strokeStyle = 'rgba(150, 190, 175, 0.18)';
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
        if (item.tint) tankCtx.filter = item.tint;
        tankCtx.fillText(item.emoji, 0, 0);
        tankCtx.restore();
      } else {
        tankCtx.font = `20px ${EMOJI}`;
        tankCtx.textAlign = 'center';
        tankCtx.textBaseline = 'middle';
        tankCtx.fillText(item.emoji, swimX, swimY);
      }
    });

    tankCtx.strokeStyle = 'rgba(120, 160, 150, 0.4)';
    tankCtx.lineWidth = 3;
    tankCtx.beginPath();
    if (tankCtx.roundRect) tankCtx.roundRect(x, tankY, tankW, tankH, 6);
    else tankCtx.rect(x, tankY, tankW, tankH);
    tankCtx.stroke();

    tankCtx.fillStyle = '#7d938c';
    tankCtx.font = '700 10px "Courier New", monospace';
    tankCtx.textAlign = 'center';
    tankCtx.textBaseline = 'alphabetic';
    tankCtx.fillText(`TANK ${index + 1}`, x + tankW / 2, tankY + tankH + 15);
  });

  // Visitors walking along the gallery floor, paying as they go. A busier
  // gallery keeps filling the floor instead of stopping at nine people.
  const people = Math.min(30, stats.visitors);
  const palette = ['#2c3a38', '#3a2f33', '#29343f', '#3b3a2d', '#2f2a38', '#233b3a'];
  for (let i = 0; i < people; i += 1) {
    const goingRight = Math.floor(now / 9000 + i) % 2 === 0;
    const phase = ((now * 0.00006 * (0.7 + (i % 3) * 0.2) + i * 0.29) % 1 + 1) % 1;
    const px = goingRight ? 44 + phase * (W - 88) : W - 44 - phase * (W - 88);
    /* Low in the gallery: any higher and the heads brushed the TANK labels. */
    const py = H - 22 - (i % 3) * 3;

    tankCtx.fillStyle = palette[i % palette.length];
    tankCtx.fillRect(px - 4, py - 9, 8, 14);

    tankCtx.fillStyle = '#b6ad9c';
    tankCtx.beginPath();
    tankCtx.arc(px, py - 13, 4.2, 0, TAU);
    tankCtx.fill();

    // A glint where the eyes should be.
    tankCtx.fillStyle = 'rgba(190, 40, 55, 0.8)';
    tankCtx.fillRect(px + (goingRight ? 0 : -2), py - 14, 2, 1.4);

    tankCtx.strokeStyle = '#a8a294';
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
    tankCtx.fillStyle = '#9fe8c8';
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

/* On a desk the game starts below the page copy, so the deep half of the water
   lands under the window edge and a click meant for the water hits the page
   instead. Bring the game up whenever the player enters it; the phone layouts
   already fill the screen, so this is a no-op there. */
function bringGameIntoView() {
  if (!hudEl || !window.matchMedia('(min-width: 761px)').matches) return;
  hudEl.scrollIntoView({ block: 'start' });
  /* The site header stays stuck to the top of the page, so a plain jump
     tucks the game's own top row underneath it on a wide window. Step
     back by its height so the top bar is still the first thing you read. */
  const header = document.querySelector('.site-header');
  const sticky = header ? Math.round(header.getBoundingClientRect().height) : 0;
  if (sticky > 0 && window.scrollY > 0) window.scrollBy(0, -sticky);
}

/* scrollIntoView walks every scrollable ancestor, the page included. On a
   desk that yanked the whole shop off-screen (tabs and all) when the add bar
   or a shelf question opened; scroll the pane, then put the page back. */
function scrollShopPaneTo(el, block = 'start') {
  if (!el) return;
  const pageX = window.scrollX;
  const pageY = window.scrollY;
  el.scrollIntoView({ block, inline: 'nearest' });
  if (window.scrollX !== pageX || window.scrollY !== pageY) {
    window.scrollTo(pageX, pageY);
  }
}

/* Back out of the aquarium without diving, so its button is a real door and
   not a one-way trip into a screen with no way out. */
function closeShop() {
  if (dive.active) return;
  shopView.hidden = true;
  container.classList.add('playing');
  updateButtons();
  renderAll();
  dockMessage();
  setMessage('The water is waiting. Dive when you are ready.');
  saveSoon();
}

function openShop(tab) {
  if (dive.active) return;
  shopView.hidden = false;
  container.classList.remove('playing');
  updateButtons();
  selectTab(tab || 'counter');
  renderAll();
  /* The counter's sell bar is pinned to the bottom of the pane, so it is
     already in reach. Scrolling to it pushed the pane's own hint under that
     bar, leaving a half-sentence showing at rest; open at the top instead. */
}

function selectTab(tab) {
  shopTabs.forEach((button) => {
    const open = button.dataset.tab === tab;
    button.setAttribute('aria-selected', String(open));
    /* One stop in the bar is tabbable at a time; the arrows walk the rest. */
    button.setAttribute('tabindex', open ? '0' : '-1');
  });
  shopPanes.forEach((pane) => {
    pane.hidden = pane.dataset.pane !== tab;
  });
  /* Every tab opens at its top: the scroller is shared, so the old tab's
     position used to leave the next one scrolled into the middle. */
  const shopScroller = shopView && shopView.querySelector('.shop-body');
  if (shopScroller) shopScroller.scrollTop = 0;
  if (tab === 'tanks') {
    state.selectedTank = state.selectedTank != null ? state.selectedTank : 0;
    renderTanks();
  }
  /* Leaving the case drops any half-asked question about a shelf. */
  if (tab !== 'display') clearShelfConfirm();
  if (tab === 'display') renderDisplay();
  if (tab === 'dex') renderDex();
}

/* A tab bar is one tab stop: arrows and Home/End move the selection. */
const shopTabBar = document.querySelector('.shop-tabs');
if (shopTabBar) {
  shopTabBar.addEventListener('keydown', (event) => {
    const index = shopTabs.indexOf(document.activeElement);
    if (index < 0) return;
    let next = null;
    if (event.key === 'ArrowRight') next = (index + 1) % shopTabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + shopTabs.length) % shopTabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = shopTabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    selectTab(shopTabs[next].dataset.tab);
    shopTabs[next].focus();
  });
}

function renderHud() {
  const stats = aquariumStats();
  setText(coinCount, formatCoins(state.coins));
  setText(visitorCount, String(stats.visitors));
  setText(visitorCapCount, `/${stats.cap}`);
  const visitorStat = visitorCount ? visitorCount.closest('.hud-stat') : null;
  if (visitorStat) visitorStat.classList.toggle('is-full', stats.full);
  setText(incomeRate, `${stats.perSecond.toFixed(1)}/s`);
  /* In the shop the basket is the haul waiting to be sold, which can be
     larger than one dive's bag; the capacity only belongs on a dive. */
  setText(
    bagCount,
    dive.active
      ? `${dive.bag} / ${bagSize(levelOf('bag'))}`
      : String(state.haul.length)
  );
  renderGoals();
  setText(shopCoins, formatCoins(state.coins));
  setText(shopIncome, `+${stats.perSecond.toFixed(1)}/s`);
  /* Say where the crowd sits against the room, and say so when the room is
     full: "Visitors +12%" has to keep being a promise the gallery can hold. */
  setText(
    shopSub,
    `${stats.visitors} of ${stats.cap} visitors a day${
      stats.full ? ' · full house' : ''
    } · ${stats.appeal + stats.displayAppeal} appeal`
  );
}

function renderAll() {
  renderGoals();
  renderHud();
  renderCounter();
  renderTanks();
  renderDisplay();
  renderUpgrades();
  renderDex();
  renderOverlayStats();
  renderFinale();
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
    paintEmoji(emoji, item);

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
  /* The sell bar stays docked even with an empty basket: it carries the
     saving note, and on the full-screen phone shop it anchors the bottom
     instead of leaving the pane to end in a void. Its button is disabled. */
  if (counterFooter) counterFooter.hidden = false;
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
        paintEmoji(emoji, item);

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

let addBarVisible = false;

function renderAddBar() {
  if (!addBar) return;
  const index = state.selectedTank;
  const tank = index == null ? null : state.tanks[index];

  if (!tank) {
    addBar.hidden = true;
    addBarVisible = false;
    return;
  }

  /* Opening the list from a slot deep in the pane used to leave the chips
     below the fold, so the pane jumps to the list instead. */
  const justOpened = !addBarVisible;
  addBar.hidden = false;
  addBarVisible = true;
  if (justOpened) {
    /* Nearest, not start: an add bar that is already on screen must not drag
       the tank card above it half out of view. When the list is long the
       title still lands at the top of the pane. */
    requestAnimationFrame(() => scrollShopPaneTo(addBar, 'nearest'));
  }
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
    paintEmoji(emoji, item);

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
  /* The shelf list is rebuilt here, so a question about an old slot would
     point at the wrong piece: drop it instead. */
  clearShelfConfirm();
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
      paintEmoji(emoji, item);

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
      remove.setAttribute('aria-label', `Sell the ${item.name} off the shelf for ${entry.value} coins`);
      remove.addEventListener('click', () => askRemoveFromDisplay(slot));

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
    paintEmoji(emoji, item);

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

  /* Every shelf taken: the heading must not promise a tap the rows below
     have disabled. Same branch, same strings as the picker's empty state. */
  if (caseHeading) caseHeading.textContent = free > 0 ? 'Ready to show off' : 'The glass case is full';
  caseEmpty.hidden = options.length > 0;
  caseEmpty.textContent =
    free > 0
      ? 'Find something rare and it can go in the case.'
      : 'Take something out and sell it to make room.';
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
    /* Show what the next purchase buys: reading the current level made every
       unbought tier advertise "+0%" or "+0.0 coins a second". */
    effect.textContent = upgrade.effect(cost == null ? level : level + 1);

    const buy = document.createElement('button');
    buy.type = 'button';
    buy.className = 'upgrade-buy';
    if (cost == null) {
      buy.classList.add('maxed');
      buy.textContent = 'Maxed out';
      buy.disabled = true;
    } else {
      buy.textContent = `Buy · ${formatCoins(cost)} 🪙`;
      buy.disabled = state.coins < cost;
      buy.addEventListener('click', () => buyUpgrade(upgrade.id));
    }

    card.append(head, blurb, effect, buy);
    upgradeList.append(card);
  });
}

/* The collection is a catalogue now, so the shelf reads by section
   instead of one long wall of “Not found yet”. */
const DEX_SECTIONS = [
  { label: 'Litter', test: (item) => item.kind === 'trash' },
  { label: 'Common treasure', test: (item) => item.kind === 'treasure' && item.rarity === 'common' },
  { label: 'Uncommon treasure', test: (item) => item.kind === 'treasure' && item.rarity === 'uncommon' },
  { label: 'Rare treasure', test: (item) => item.kind === 'treasure' && item.rarity === 'rare' },
  { label: 'Legendary treasure', test: (item) => item.kind === 'treasure' && item.rarity === 'legendary' },
  { label: 'Coral', test: (item) => item.kind === 'coral' },
  { label: 'Common sea friends', test: (item) => item.kind === 'creature' && !item.boss && item.rarity === 'common' },
  { label: 'Uncommon sea friends', test: (item) => item.kind === 'creature' && !item.boss && item.rarity === 'uncommon' },
  { label: 'Rare sea friends', test: (item) => item.kind === 'creature' && !item.boss && item.rarity === 'rare' },
  { label: 'Legendary sea friends', test: (item) => item.kind === 'creature' && !item.boss && item.rarity === 'legendary' },
  { label: 'The Deep', test: (item) => item.boss === true },
];

function renderDex() {
  if (!dexGrid) return;
  dexGrid.replaceChildren();

  const all = [...FINDS, ...CREATURES, KRAKEN];

  DEX_SECTIONS.forEach((section) => {
    const items = all.filter(section.test);
    if (!items.length) return;
    const found = items.filter((item) => state.discovered.has(item.id)).length;

    const heading = document.createElement('h3');
    heading.className = 'dex-heading';
    const title = document.createElement('span');
    title.textContent = section.label;
    const tally = document.createElement('span');
    tally.className = 'dex-heading-tally';
    tally.textContent = `${found} / ${items.length}`;
    heading.append(title, tally);
    dexGrid.append(heading);

    items.forEach((item) => renderDexCard(item));
  });

  /* The ledger is the way to the end of the game, so the catalogue says how
     many of the sea friends it is still waiting for, and how many aquariums
     have been finished already. */
  const ledger = state.discovered.has(KRAKEN_ID)
    ? ` · the Kraken is caught · ${seaFriendsCaught()} / ${SEA_FRIENDS.length} sea friends`
    : '';
  const wins = state.wins > 0 ? ` · aquarium finished ${state.wins}×` : '';
  setText(dexCount, `${state.discovered.size} of ${TOTAL_DISCOVERIES} discoveries${ledger}${wins}`);
}

function renderDexCard(item) {
  const known = state.discovered.has(item.id);

    const card = document.createElement('article');
    card.className = 'dex-card';
    if (!known) card.classList.add('locked');

    const emoji = document.createElement('span');
    emoji.className = 'dex-emoji';
    if (known) paintEmoji(emoji, item);
    else emoji.textContent = '❔';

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
  /* The count of finished aquariums survives a reset, so the start card
     keeps it too instead of greeting a veteran as a first-timer. */
  if (state.wins > 0) cells.push(['Games finished', String(state.wins), true]);

  cells.forEach(([label, value, wide]) => {
    const cell = document.createElement('div');
    cell.className = `stat-cell${wide ? ' wide' : ''}`;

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
    setMessage('The glass case is full. Buy another shelf, or let something go.');
    sound.deny();
    return;
  }

  state.haul.splice(index, 1);
  state.display.push({ id: entry.id, value: entry.value });
  sound.buy();
  setMessageAndRender(`${item.name} is now in the display case by the door.`);
  saveSoon();
}

/* Selling off the shelf is permanent: the case by the door loses the piece,
   so ask before it happens instead of undoing a mis-tap. */
function askRemoveFromDisplay(slot) {
  const entry = state.display[slot];
  if (!entry || !caseConfirm) return;
  const item = itemById(entry.id);
  pendingShelf = slot;
  setText(
    caseConfirmText,
    `Sell the ${item ? item.name : 'piece'} off the shelf for ${formatCoins(entry.value)} coins? The case by the door loses it.`
  );
  caseConfirm.hidden = false;
  sound.ui();
  /* A full case can push the question below the panel's fold, so bring it
     into view before handing it the focus. */
  scrollShopPaneTo(caseConfirm, 'nearest');
  caseConfirmKeep.focus({ preventScroll: true });
}

function clearShelfConfirm() {
  pendingShelf = null;
  if (caseConfirm) caseConfirm.hidden = true;
}

function removeFromDisplay(slot) {
  const entry = state.display[slot];
  if (!entry) return;
  clearShelfConfirm();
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
    setMessage('That tank is full. Buy Bigger Tanks, or sell the extras.');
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
  const item = itemById(id);

  tank.splice(slot, 1);
  state.collection.push(id);
  state.selectedTank = index;
  sound.ui();
  /* Otherwise "That tank is full" would still be on screen after the player
     just made room, which reads as a stale refusal. */
  setMessageAndRender(`Took the ${item ? item.name : 'friend'} out of Tank ${index + 1}.`);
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
    setMessage(`Not enough coins for ${upgrade.name}. The reef owes you more.`);
    return;
  }

  state.coins -= cost;
  state.levels[id] = level + 1;
  ensureTanks();
  sound.buy();
  setMessage(`${upgrade.name} is now level ${level + 1}. It helps. Probably.`);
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
  const zoom = dive.zoom || 1;
  const x = (event.clientX - rect.left) / zoom + (dive.cam.x - dive.view.w / 2);
  const y = (event.clientY - rect.top) / zoom + (dive.cam.y - dive.view.h / 2);
  return { x, y };
};

let dragging = false;

/** The farthest point of the visible water from the diver. A fish the player
    can see is a fish the net can reach, on a phone and on a wide desktop
    window alike; the Butterfly Net adds to that on top. */
function netReach() {
  const halfW = dive.view.w / 2;
  const halfH = dive.view.h / 2;
  const dx = Math.max(dive.diver.x - (dive.cam.x - halfW), dive.cam.x + halfW - dive.diver.x);
  const dy = Math.max(dive.diver.y - (dive.cam.y - halfH), dive.cam.y + halfH - dive.diver.y);
  return Math.hypot(Math.max(0, dx), Math.max(0, dy)) + levelOf('net') * 45;
}

/** A tap near a sea friend scoops it up, so phones never need a net key. */
function tapNet(point) {
  if (!dive.active || dive.bag >= bagSize(levelOf('bag'))) return false;
  const reachLimit = netReach();
  let bestIndex = -1;
  let bestDist = 96;
  dive.friends.forEach((friend, index) => {
    const distance = Math.hypot(friend.x - point.x, friend.y - point.y);
    if (distance >= bestDist) return;
    const reach = Math.hypot(friend.x - dive.diver.x, friend.y - dive.diver.y);
    if (reach < reachLimit) {
      bestDist = distance;
      bestIndex = index;
    }
  });
  if (bestIndex < 0) return false;
  const friend = dive.friends[bestIndex];
  dive.friends.splice(bestIndex, 1);
  dive.rings.push({ x: friend.x, y: friend.y, life: 1 });
  collect({ item: friend.item, value: saleValue(friend.item) });
  spawnFriend();
  sound.net();
  return true;
}

canvas.addEventListener('pointerdown', (event) => {
  if (!dive.active) return;
  sound.unlock();
  dragging = true;
  canvas.setPointerCapture?.(event.pointerId);
  const point = pointerWorld(event);
  dive.target = point;
  dive.rings.push({ x: point.x, y: point.y, life: 1 });
  tapNet(point);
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

// ---------------------------------------------------------- the boat ride
/* Surfacing used to cut from the water straight into the shop panel. A short
   ride home does the explaining instead: the diver climbs the ladder, the boat
   crosses the bay, and the island with the shop and the tanks comes up out of
   the dark. It is a cutscene, so it is short, it can be skipped, and it never
   costs air, coins or a dive. */
const cutsceneView = { w: 0, h: 0 };
const CUTSCENE_SECONDS = 3.4;
let cutscenePlaying = false;
let cutsceneAfter = null;

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function cutsceneCaptionFor(t) {
  if (t < 0.34) return 'Up the ladder, and back on the boat.';
  if (t < 0.78) return 'Across the bay, out to the reef where the tanks are.';
  return 'Reefside Aquarium — still open at this hour.';
}

function resizeCutscene() {
  if (!cutsceneCanvas || !cutsceneCtx) return;
  const cssW = Math.max(240, Math.round(cutsceneCanvas.clientWidth || 0));
  const cssH = Math.max(240, Math.round(cutsceneCanvas.clientHeight || 0));
  cutsceneView.w = cssW;
  cutsceneView.h = cssH;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(cssW * dpr);
  const height = Math.round(cssH * dpr);
  /* Phones fire resize while rotating; only resize when it moved. */
  if (cutsceneCanvas.width !== width || cutsceneCanvas.height !== height) {
    cutsceneCanvas.width = width;
    cutsceneCanvas.height = height;
  }
  cutsceneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawCutscene(now, t) {
  const paint = cutsceneCtx;
  const w = cutsceneView.w;
  const h = cutsceneView.h;
  if (!paint || !w || !h) return;

  const horizon = Math.round(h * 0.6);
  /* Arrive before the last caption, so the final beat shows the boat at the
     dock instead of still crossing the bay under "still open". */
  const ride = easeInOut(clamp((t - 0.2) / 0.6, 0, 1));
  const climb = easeInOut(clamp(t / 0.28, 0, 1));
  const lit = clamp(0.25 + ride * 0.9, 0, 1);

  paint.clearRect(0, 0, w, h);

  // A night sky that only warms up near the island.
  const sky = paint.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#060d16');
  sky.addColorStop(0.55, '#102233');
  sky.addColorStop(1, '#2a414d');
  paint.fillStyle = sky;
  paint.fillRect(0, 0, w, horizon);

  for (let i = 0; i < 48; i += 1) {
    const x = (((i * 197.3) % w) + w) % w;
    const y = ((i * 71.7) % (horizon * 0.74)) + 6;
    const twinkle = 0.25 + 0.4 * Math.abs(Math.sin(now * 0.0009 + i * 1.7));
    paint.fillStyle = `rgba(214, 236, 228, ${twinkle.toFixed(3)})`;
    paint.fillRect(x, y, 1.7, 1.7);
  }

  // The moon, and the path it leaves on the water.
  const moonX = w * 0.16;
  const moonY = horizon * 0.26;
  const moonR = clamp(Math.min(w, h) * 0.045, 9, 22);
  const halo = paint.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 6);
  halo.addColorStop(0, 'rgba(226, 244, 222, 0.32)');
  halo.addColorStop(1, 'rgba(226, 244, 222, 0)');
  paint.fillStyle = halo;
  paint.fillRect(moonX - moonR * 6, moonY - moonR * 6, moonR * 12, moonR * 12);
  paint.fillStyle = '#e6f2d9';
  paint.beginPath();
  paint.arc(moonX, moonY, moonR, 0, TAU);
  paint.fill();
  paint.fillStyle = 'rgba(178, 198, 176, 0.4)';
  paint.beginPath();
  paint.arc(moonX - moonR * 0.3, moonY - moonR * 0.22, moonR * 0.26, 0, TAU);
  paint.arc(moonX + moonR * 0.34, moonY + moonR * 0.3, moonR * 0.17, 0, TAU);
  paint.fill();

  const sea = paint.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, '#193b45');
  sea.addColorStop(0.4, '#0c232e');
  sea.addColorStop(1, '#040f15');
  paint.fillStyle = sea;
  paint.fillRect(0, horizon, w, h - horizon);

  for (let i = 0; i < 7; i += 1) {
    const pathW = moonR * (1.6 + i * 0.6);
    const pathY = horizon + 5 + i * (h - horizon) * 0.052;
    paint.fillStyle = `rgba(198, 226, 208, ${(0.11 - i * 0.012).toFixed(3)})`;
    paint.fillRect(moonX - pathW / 2 + Math.sin(now * 0.001 + i) * 5, pathY, pathW, 1.6);
  }

  paint.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    paint.strokeStyle = 'rgba(170, 214, 206, 0.14)';
    const waveY = horizon + (i + 1) * ((h - horizon) / 6);
    paint.beginPath();
    for (let x = 0; x <= w; x += 26) {
      const y = waveY + Math.sin(x * 0.018 + now * 0.0016 + i) * 2.2;
      if (x === 0) paint.moveTo(x, y);
      else paint.lineTo(x, y);
    }
    paint.stroke();
  }

  // The island, sliding up out of the dark as the boat comes in. It is a low
  // reef mound, not a cliff: at phone width a tall one ate the whole right
  // of the frame and cut the aquarium in half.
  const islandW = Math.min(w * 0.62, 460) * (0.85 + 0.15 * ride);
  const islandH = islandW * 0.2;
  const islandX = w * (1.18 - 0.46 * ride);
  const baseY = horizon + 2;
  const left = islandX - islandW / 2;

  paint.fillStyle = '#071216';
  paint.beginPath();
  paint.moveTo(left, baseY + 10);
  paint.bezierCurveTo(
    left + islandW * 0.1,
    baseY - islandH * 0.2,
    islandX - islandW * 0.26,
    baseY - islandH,
    islandX - islandW * 0.04,
    baseY - islandH,
  );
  paint.bezierCurveTo(
    islandX + islandW * 0.16,
    baseY - islandH,
    islandX + islandW * 0.3,
    baseY - islandH * 0.45,
    islandX + islandW * 0.44,
    baseY - islandH * 0.12,
  );
  paint.quadraticCurveTo(islandX + islandW * 0.48, baseY - islandH * 0.02, islandX + islandW / 2, baseY + 10);
  paint.closePath();
  paint.fill();
  /* A thin edge of light along the shore, so the mound separates from the
     water instead of being one more black shape on it. */
  paint.strokeStyle = `rgba(120, 160, 148, ${(0.16 + 0.1 * lit).toFixed(3)})`;
  paint.lineWidth = 1.6;
  paint.stroke();

  const u = islandW / 300;
  const plateauY = baseY - islandH + 2;
  const shopX = islandX - islandW * 0.12;
  const tankX = islandX + islandW * 0.11;

  const warm = paint.createRadialGradient(
    islandX,
    baseY - islandH * 0.7,
    2,
    islandX,
    baseY - islandH * 0.7,
    islandW * 0.32,
  );
  warm.addColorStop(0, `rgba(255, 208, 128, ${(0.16 * lit).toFixed(3)})`);
  warm.addColorStop(1, 'rgba(255, 208, 128, 0)');
  paint.fillStyle = warm;
  paint.fillRect(islandX - islandW * 0.5, baseY - islandH * 2, islandW, islandH * 2.2);

  // Palms behind the buildings, dark against the lit windows.
  const palm = (px, scale) => {
    paint.strokeStyle = '#04100f';
    paint.lineWidth = 2.2 * scale;
    paint.beginPath();
    paint.moveTo(px, plateauY);
    paint.quadraticCurveTo(px - 3 * scale, plateauY - 16 * scale, px + 1 * scale, plateauY - 30 * scale);
    paint.stroke();
    paint.fillStyle = '#06181a';
    for (let a = 0; a < 4; a += 1) {
      const angle = -Math.PI * 0.7 + a * 0.42;
      paint.beginPath();
      paint.moveTo(px + 1 * scale, plateauY - 30 * scale);
      paint.quadraticCurveTo(
        px + 1 * scale + Math.cos(angle) * 22 * scale,
        plateauY - 30 * scale + Math.sin(angle) * 12 * scale - 5 * scale,
        px + 1 * scale + Math.cos(angle) * 32 * scale,
        plateauY - 30 * scale + Math.sin(angle) * 16 * scale + 5 * scale,
      );
      paint.closePath();
      paint.fill();
    }
  };
  palm(islandX - islandW * 0.31, u * 0.9);
  palm(islandX + islandW * 0.29, u * 0.8);

  // The shop, warm behind its windows.
  paint.fillStyle = '#132a2b';
  paint.fillRect(shopX - 19 * u, plateauY - 30 * u, 44 * u, 30 * u);
  paint.beginPath();
  paint.moveTo(shopX - 25 * u, plateauY - 30 * u);
  paint.lineTo(shopX + 3 * u, plateauY - 44 * u);
  paint.lineTo(shopX + 31 * u, plateauY - 30 * u);
  paint.closePath();
  paint.fillStyle = '#1d3a3a';
  paint.fill();
  paint.fillStyle = `rgba(255, 204, 118, ${(0.35 + 0.55 * lit).toFixed(3)})`;
  paint.fillRect(shopX - 13 * u, plateauY - 23 * u, 11 * u, 9 * u);
  paint.fillRect(shopX + 4 * u, plateauY - 23 * u, 11 * u, 9 * u);
  paint.fillRect(shopX - 4 * u, plateauY - 12 * u, 8 * u, 12 * u);

  // The tanks: a glass hall with the lights on inside.
  paint.fillStyle = '#10242a';
  paint.fillRect(tankX - 30 * u, plateauY - 27 * u, 66 * u, 27 * u);
  paint.beginPath();
  paint.moveTo(tankX - 32 * u, plateauY - 27 * u);
  paint.lineTo(tankX + 3 * u, plateauY - 33 * u);
  paint.lineTo(tankX + 38 * u, plateauY - 27 * u);
  paint.closePath();
  paint.fillStyle = '#163036';
  paint.fill();
  paint.strokeStyle = `rgba(166, 232, 220, ${(0.3 + 0.45 * lit).toFixed(3)})`;
  paint.lineWidth = 1.6;
  paint.strokeRect(tankX - 30 * u, plateauY - 27 * u, 66 * u, 27 * u);
  for (let i = 0; i < 3; i += 1) {
    paint.fillStyle = `rgba(140, 226, 212, ${(0.22 + 0.4 * lit).toFixed(3)})`;
    paint.fillRect(tankX - 25 * u + i * 18 * u, plateauY - 22 * u, 14 * u, 17 * u);
  }

  // The lit windows carried down the water, so the island sits in it.
  [
    { x: shopX, tone: 'rgba(255, 202, 120, 0.1)' },
    { x: tankX + 3 * u, tone: 'rgba(140, 226, 212, 0.09)' },
  ].forEach((reflection) => {
    paint.fillStyle = reflection.tone;
    for (let i = 0; i < 6; i += 1) {
      const width = (10 - i) * u * 2.2;
      paint.fillRect(
        reflection.x - width / 2 + Math.sin(now * 0.002 + i) * 2,
        baseY + 12 + i * 9 * u,
        width,
        2,
      );
    }
  });

  const boatScale = clamp(Math.min(w, h) / 460, 0.7, 1.35);
  const boatStartX = w * 0.16;
  const boatEndX = islandX - islandW * 0.4 - 34 * boatScale;
  const boatX = boatStartX + (boatEndX - boatStartX) * ride;
  const boatY = horizon + (h - horizon) * (0.4 - 0.14 * ride) + Math.sin(now * 0.0022) * 2.4;

  // A short dock off the island's own shore. A jetty reaching out across the
  // bay drew a rail straight over the boat, so it stays by the island.
  if (ride > 0.3) {
    const jetty = clamp((ride - 0.3) / 0.5, 0, 1);
    const dockX = left + islandW * 0.16;
    const dockY = baseY + 8;
    paint.strokeStyle = `rgba(198, 218, 204, ${(0.32 * jetty).toFixed(3)})`;
    paint.lineWidth = 4;
    paint.beginPath();
    paint.moveTo(dockX, dockY);
    paint.lineTo(dockX - 46 * u, dockY);
    paint.stroke();
    paint.fillStyle = `rgba(198, 218, 204, ${(0.36 * jetty).toFixed(3)})`;
    paint.fillRect(dockX - 48 * u, dockY, 3, 12 * u);
    paint.fillRect(dockX - 2, dockY, 3, 12 * u);
  }

  if (ride > 0.04 && ride < 0.98) {
    const push = Math.sin(ride * Math.PI);
    for (let i = 1; i <= 7; i += 1) {
      paint.strokeStyle = `rgba(206, 236, 226, ${(0.22 * push * (1 - i / 8)).toFixed(3)})`;
      paint.lineWidth = 2;
      paint.beginPath();
      paint.ellipse(
        boatX - 44 * boatScale - i * 17 * boatScale,
        boatY + 9 * boatScale + i * 1.6,
        (8 + i * 4) * boatScale,
        (2.4 + i * 0.7) * boatScale,
        0,
        0,
        TAU,
      );
      paint.stroke();
    }
  }

  // The boat itself, bow to the right, lamp on a short mast.
  paint.save();
  paint.translate(boatX, boatY);
  paint.scale(boatScale, boatScale);
  paint.rotate(Math.sin(now * 0.0017) * 0.025);

  paint.fillStyle = '#5d3a22';
  paint.beginPath();
  paint.moveTo(48, -2);
  paint.quadraticCurveTo(24, -14, -14, -13);
  paint.quadraticCurveTo(-44, -12, -48, 0);
  paint.quadraticCurveTo(-42, 12, -12, 13);
  paint.quadraticCurveTo(20, 14, 48, -2);
  paint.fill();

  paint.fillStyle = '#c08049';
  paint.beginPath();
  paint.moveTo(38, -3);
  paint.quadraticCurveTo(18, -10, -12, -9);
  paint.quadraticCurveTo(-36, -8, -40, 0);
  paint.quadraticCurveTo(-34, 8, -10, 9);
  paint.quadraticCurveTo(16, 10, 38, -3);
  paint.fill();

  paint.strokeStyle = 'rgba(72, 42, 20, 0.5)';
  paint.lineWidth = 2.4;
  [-24, -2, 20].forEach((x) => {
    paint.beginPath();
    paint.moveTo(x, -8);
    paint.lineTo(x, 7);
    paint.stroke();
  });

  paint.fillStyle = '#22343a';
  paint.fillRect(-58, -8, 11, 12);
  paint.fillStyle = '#3a5158';
  paint.fillRect(-60, -11, 15, 4);

  paint.strokeStyle = '#c9b48c';
  paint.lineWidth = 2.4;
  paint.beginPath();
  paint.moveTo(6, -9);
  paint.lineTo(6, -46);
  paint.stroke();
  const lamp = paint.createRadialGradient(6, -48, 1, 6, -48, 46);
  lamp.addColorStop(0, 'rgba(255, 222, 150, 0.55)');
  lamp.addColorStop(1, 'rgba(255, 222, 150, 0)');
  paint.fillStyle = lamp;
  paint.fillRect(-40, -94, 92, 92);
  paint.fillStyle = '#ffe0a2';
  paint.beginPath();
  paint.arc(6, -48, 3.4, 0, TAU);
  paint.fill();
  paint.restore();

  // The ladder at the stern, so the climb reads as a climb.
  const ladderX = boatX - 30 * boatScale;
  const deckY = boatY - 6 * boatScale;
  paint.strokeStyle = 'rgba(214, 226, 214, 0.45)';
  paint.lineWidth = 2;
  paint.beginPath();
  paint.moveTo(ladderX - 5 * boatScale, deckY);
  paint.lineTo(ladderX - 5 * boatScale, boatY + 24 * boatScale);
  paint.moveTo(ladderX + 4 * boatScale, deckY);
  paint.lineTo(ladderX + 4 * boatScale, boatY + 24 * boatScale);
  paint.stroke();
  paint.lineWidth = 1.4;
  for (let i = 0; i < 4; i += 1) {
    paint.beginPath();
    paint.moveTo(ladderX - 5 * boatScale, boatY + (i * 7 + 2) * boatScale);
    paint.lineTo(ladderX + 4 * boatScale, boatY + (i * 7 + 2) * boatScale);
    paint.stroke();
  }

  // The diver, coming up that ladder and back onto the boat.
  const diverX = ladderX - 5 * boatScale;
  const diverY = boatY + 34 * boatScale - climb * 46 * boatScale;
  if (climb < 0.98) {
    paint.strokeStyle = `rgba(214, 240, 232, ${(0.55 * (1 - climb)).toFixed(3)})`;
    paint.lineWidth = 1.8;
    paint.beginPath();
    paint.ellipse(diverX, boatY + 22 * boatScale, (12 + climb * 16) * boatScale, 4.4 * boatScale, 0, 0, TAU);
    paint.stroke();
  }
  paint.save();
  paint.translate(diverX, diverY);
  paint.scale(boatScale * 1.3, boatScale * 1.3);
  paint.fillStyle = '#7c8f74';
  paint.beginPath();
  paint.moveTo(-12, 2);
  paint.lineTo(-30, 12);
  paint.lineTo(-28, -2);
  paint.closePath();
  paint.fill();
  paint.fillStyle = '#6d7b78';
  paint.beginPath();
  paint.ellipse(-8, -6, 6.4, 10, 0.25, 0, TAU);
  paint.fill();
  paint.fillStyle = '#8e2a30';
  paint.fillRect(-14, -16, 11, 3.4);
  paint.fillStyle = '#8f3a2c';
  paint.beginPath();
  paint.ellipse(0, 0, 12, 8.4, 0, 0, TAU);
  paint.fill();
  paint.fillStyle = '#39555a';
  paint.beginPath();
  paint.ellipse(-5, 0, 3.4, 7.6, 0, 0, TAU);
  paint.fill();
  paint.fillStyle = '#c2a88f';
  paint.beginPath();
  paint.arc(10, -2, 6.4, 0, TAU);
  paint.fill();
  paint.fillStyle = 'rgba(180, 220, 210, 0.9)';
  paint.beginPath();
  paint.arc(12, -3, 4.4, 0, TAU);
  paint.fill();
  paint.strokeStyle = '#d6d2c0';
  paint.lineWidth = 1.4;
  paint.beginPath();
  paint.arc(12, -3, 4.4, 0, TAU);
  paint.stroke();
  paint.strokeStyle = '#7c8f74';
  paint.lineWidth = 2.2;
  paint.beginPath();
  paint.moveTo(11, -8);
  paint.quadraticCurveTo(17, -13, 16, -18);
  paint.stroke();
  paint.restore();

  // Fade in from the water, and out into the panel's own blue.
  if (t < 0.1) {
    paint.fillStyle = `rgba(4, 10, 16, ${(1 - t / 0.1).toFixed(3)})`;
    paint.fillRect(0, 0, w, h);
  } else if (t > 0.9) {
    paint.fillStyle = `rgba(10, 19, 48, ${((t - 0.9) / 0.1).toFixed(3)})`;
    paint.fillRect(0, 0, w, h);
  }
}

/* The boat ride home and the end of the game are the same little screen:
   a canvas, a caption, and a skip that never costs anything. */
function playCutscene({ seconds, captionFor, draw, start, skipLabel }, done) {
  if (!cutscene || !cutsceneCanvas || !cutsceneCtx) {
    done();
    return;
  }
  cutscenePlaying = true;
  cutsceneAfter = done;
  cutscene.hidden = false;
  cutscene.setAttribute('aria-hidden', 'false');
  setText(cutsceneCaption, captionFor(0));
  setText(cutsceneSkip, skipLabel);
  updateButtons();
  if (start) start();
  resizeCutscene();
  window.addEventListener('resize', resizeCutscene);

  const startedAt = performance.now();
  let raf = 0;

  const finish = () => {
    if (!cutscenePlaying) return;
    cutscenePlaying = false;
    window.cancelAnimationFrame(raf);
    window.removeEventListener('resize', resizeCutscene);
    cutscene.removeEventListener('pointerdown', skip);
    if (cutsceneSkip) cutsceneSkip.removeEventListener('click', skip);
    window.removeEventListener('keydown', skip);
    cutscene.hidden = true;
    cutscene.setAttribute('aria-hidden', 'true');
    setText(cutsceneCaption, '');
    setText(cutsceneSkip, 'Skip ride');
    const after = cutsceneAfter;
    cutsceneAfter = null;
    updateButtons();
    if (after) after();
  };

  const skip = (event) => {
    /* The tap that pressed Surface must not also skip the ride it started. */
    if (performance.now() - startedAt < 260) return;
    if (event && event.type === 'keydown') {
      const key = event.key.toLowerCase();
      if (key !== 'escape' && key !== 'enter' && key !== ' ' && key !== 'spacebar') return;
    }
    if (event && event.cancelable) event.preventDefault();
    finish();
  };

  cutscene.addEventListener('pointerdown', skip);
  if (cutsceneSkip) cutsceneSkip.addEventListener('click', skip);
  window.addEventListener('keydown', skip);

  const step = (now) => {
    if (!cutscenePlaying) return;
    const t = clamp((now - startedAt) / (seconds * 1000), 0, 1);
    draw(now, t);
    setText(cutsceneCaption, captionFor(t));
    if (t >= 1) {
      finish();
      return;
    }
    raf = window.requestAnimationFrame(step);
  };
  raf = window.requestAnimationFrame(step);
}

function playBoatCutscene(done) {
  playCutscene(
    {
      seconds: CUTSCENE_SECONDS,
      captionFor: cutsceneCaptionFor,
      draw: drawCutscene,
      start: sound.ride,
      skipLabel: 'Skip ride',
    },
    done
  );
}

function playKrakenCutscene(done) {
  playCutscene(
    {
      seconds: KRAKEN_CUTSCENE_SECONDS,
      captionFor: krakenCaptionFor,
      draw: drawKrakenCutscene,
      start: sound.kraken,
      skipLabel: 'Skip scene',
    },
    done
  );
}

function krakenCaptionFor(t) {
  if (t < 0.22) return 'The net holds. The whole reef goes quiet.';
  if (t < 0.48) return 'It comes up with you, arm over arm over arm.';
  if (t < 0.74) return 'It fills the glass case, and every tank beside it.';
  return 'The aquarium is finished. It was never only yours.';
}

function drawKrakenCutscene(now, t) {
  const paint = cutsceneCtx;
  const w = cutsceneView.w;
  const h = cutsceneView.h;
  if (!paint || !w || !h) return;

  const rise = easeInOut(clamp(t / 0.62, 0, 1));
  const light = clamp(t / 0.8, 0, 1);
  const scale = Math.min(w / 380, h / 280);

  paint.clearRect(0, 0, w, h);

  // Black water, warming as the aquarium lights come up.
  const sea = paint.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, rgb(mix([4, 12, 20], [42, 78, 106], light)));
  sea.addColorStop(0.6, rgb(mix([3, 8, 14], [16, 42, 62], light)));
  sea.addColorStop(1, rgb(mix([1, 3, 6], [8, 22, 34], light)));
  paint.fillStyle = sea;
  paint.fillRect(0, 0, w, h);

  // Shafts of tank light from above once they are on.
  if (light > 0.02) {
    paint.save();
    paint.globalAlpha = light * 0.1;
    paint.fillStyle = '#9fe8ff';
    for (let i = 0; i < 5; i += 1) {
      const base = ((i * 0.24 + 0.1) * w + Math.sin(now * 0.0007 + i) * 16) % (w + 120) - 60;
      paint.beginPath();
      paint.moveTo(base, -10);
      paint.lineTo(base + 44, -10);
      paint.lineTo(base + 120, h * 0.9);
      paint.lineTo(base + 24, h * 0.9);
      paint.closePath();
      paint.fill();
    }
    paint.restore();
  }

  const cx = w * 0.5;
  const bodyY = h * 0.92 - rise * h * 0.34;
  const mantleW = 86 * scale;
  const mantleH = 104 * scale;

  // Its own cold light in the dark, before the body.
  const halo = paint.createRadialGradient(cx, bodyY, 6, cx, bodyY, 170 + rise * 100);
  halo.addColorStop(0, `rgba(255, 122, 217, ${0.24 + rise * 0.3})`);
  halo.addColorStop(0.5, 'rgba(178, 46, 150, 0.16)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  paint.fillStyle = halo;
  paint.fillRect(0, 0, w, h);

  // Eight arms, drawn under the mantle so they grow out of it.
  paint.lineCap = 'round';
  for (let i = 0; i < 8; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const step = Math.floor(i / 2);
    const sway = Math.sin(now * 0.0016 + i * 1.4) * 0.16;
    const reach = (74 + step * 26 + rise * 26) * scale;
    const rootX = cx + side * (mantleW * 0.4 - step * 8 * scale);
    const rootY = bodyY + mantleH * 0.35;
    const tipX = rootX + side * reach * (0.8 + sway);
    const tipY = rootY + reach * (1.05 - step * 0.08);
    paint.strokeStyle = 'rgba(74, 20, 72, 0.95)';
    paint.lineWidth = (16 - step * 1.6) * scale;
    paint.beginPath();
    paint.moveTo(rootX, rootY);
    paint.quadraticCurveTo(rootX + side * reach * 0.45, rootY + reach * 0.55, tipX, tipY);
    paint.stroke();
    paint.strokeStyle = 'rgba(226, 108, 202, 0.34)';
    paint.lineWidth = 4 * scale;
    paint.beginPath();
    paint.moveTo(rootX, rootY);
    paint.quadraticCurveTo(rootX + side * reach * 0.45, rootY + reach * 0.55, tipX, tipY);
    paint.stroke();
    // A pale sucker or two down each arm.
    paint.fillStyle = 'rgba(255, 190, 236, 0.4)';
    for (let suck = 1; suck <= 3; suck += 1) {
      const at = suck / 4;
      const sx2 = rootX + (tipX - rootX) * at + side * 2;
      const sy2 = rootY + (tipY - rootY) * at;
      paint.beginPath();
      paint.arc(sx2, sy2, 2.4 * scale, 0, TAU);
      paint.fill();
    }
  }

  // The mantle, with its fin and two eyes lit from inside.
  paint.fillStyle = '#3d0f38';
  paint.beginPath();
  paint.ellipse(cx, bodyY, mantleW, mantleH, 0, 0, TAU);
  paint.fill();
  paint.fillStyle = 'rgba(160, 52, 146, 0.5)';
  paint.beginPath();
  paint.ellipse(
    cx - mantleW * 0.26,
    bodyY - mantleH * 0.2,
    mantleW * 0.4,
    mantleH * 0.44,
    -0.24,
    0,
    TAU
  );
  paint.fill();
  paint.fillStyle = 'rgba(120, 40, 116, 0.82)';
  paint.beginPath();
  paint.moveTo(cx - mantleW * 0.3, bodyY - mantleH * 0.82);
  paint.quadraticCurveTo(cx, bodyY - mantleH * 1.3, cx + mantleW * 0.3, bodyY - mantleH * 0.82);
  paint.closePath();
  paint.fill();

  const eye = 22 * scale;
  [-1, 1].forEach((side) => {
    const ex = cx + side * mantleW * 0.34;
    const ey = bodyY + mantleH * 0.1;
    const slit = 1 + Math.sin(now * 0.0022 + side) * 0.1;
    paint.fillStyle = '#ffd93d';
    paint.beginPath();
    paint.ellipse(ex, ey, eye, eye * 0.9, 0, 0, TAU);
    paint.fill();
    paint.fillStyle = '#1a0714';
    paint.beginPath();
    paint.ellipse(ex, ey, eye * 0.28, eye * 0.82 * slit, 0, 0, TAU);
    paint.fill();
  });

  // The diver on one arm, still holding on.
  paint.save();
  paint.translate(cx + mantleW * 0.75, bodyY + mantleH * 0.2);
  paint.fillStyle = '#ffd9a8';
  paint.beginPath();
  paint.arc(0, -8 * scale, 4.6 * scale, 0, TAU);
  paint.fill();
  paint.fillStyle = '#2e6f8f';
  paint.beginPath();
  paint.ellipse(0, 4 * scale, 5.4 * scale, 8.4 * scale, 0, 0, TAU);
  paint.fill();
  paint.restore();

  // Bubbles all the way up.
  paint.fillStyle = 'rgba(206, 244, 255, 0.4)';
  for (let i = 0; i < 26; i += 1) {
    const bx = cx + Math.sin(i * 2.7 + now * 0.001) * mantleW * 1.8;
    const by = h - ((i * 71 + now * 0.05) % (h * 1.2));
    paint.beginPath();
    paint.arc(bx, by, 1.4 + (i % 3), 0, TAU);
    paint.fill();
  }

  // Fade in from the water, and out into the card's own blue.
  if (t < 0.1) {
    paint.fillStyle = `rgba(4, 10, 16, ${(1 - t / 0.1).toFixed(3)})`;
    paint.fillRect(0, 0, w, h);
  } else if (t > 0.9) {
    paint.fillStyle = `rgba(10, 19, 48, ${((t - 0.9) / 0.1).toFixed(3)})`;
    paint.fillRect(0, 0, w, h);
  }
}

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
  if (dive.active) {
    sound.deny();
    setMessage('Surface first — the aquarium opens back on the boat.');
    return;
  }
  if (!shopView.hidden) {
    sound.ui();
    closeShop();
    return;
  }
  openShop('counter');
  bringGameIntoView();
});

shopClose.addEventListener('click', () => {
  sound.ui();
  closeShop();
});

diveButton.addEventListener('click', () => {
  startDive();
});

shopTabs.forEach((button) => {
  button.addEventListener('click', () => {
    sound.ui();
    selectTab(button.dataset.tab);
  });
});

sellAllButton.addEventListener('click', sellAllHaul);

caseConfirmKeep.addEventListener('click', () => {
  sound.ui();
  clearShelfConfirm();
});
caseConfirmSell.addEventListener('click', () => {
  if (pendingShelf === null) return;
  removeFromDisplay(pendingShelf);
});
caseConfirm.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  event.stopPropagation();
  sound.ui();
  clearShelfConfirm();
});
if (addClose) {
  addClose.addEventListener('click', () => {
    state.selectedTank = null;
    sound.ui();
    renderTanks();
    saveSoon();
  });
}
if (sellExtrasButton) sellExtrasButton.addEventListener('click', sellExtras);

if (finaleReset) {
  finaleReset.addEventListener('click', () => {
    sound.unlock();
    resetAquarium();
  });
}
if (finaleKeep) {
  finaleKeep.addEventListener('click', () => {
    sound.ui();
    state.celebrated = true;
    finale.hidden = true;
    finale.setAttribute('aria-hidden', 'true');
    openShop('counter');
    saveSoon();
    setMessage('The aquarium stays as it is. The Kraken is still by the door.');
  });
}

window.addEventListener('resize', () => {
  resizeOcean();
});

// ------------------------------------------------------------------- loop
let lastFrame = performance.now();
let hudClock = 0;
let goalClock = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  /* Judge ~1.5 seconds of frames at a time. A device under ~51 fps, or
     dropping one frame in ten, steps the scale down; one holding ~57 fps
     with at most one drop in fifty steps it back up, three windows running.
     The gap between those two is the margin that keeps a settling device
     put, and each step starts a cooldown so one level cannot be re-entered
     straight away. */
  adaptCooldown = Math.max(0, adaptCooldown - dt);
  if (perfPauseLeft > 0) {
    perfPauseLeft = Math.max(0, perfPauseLeft - dt);
    perfClock = 0;
    perfFrames = 0;
    perfLong = 0;
  } else {
    perfClock += dt;
    perfFrames += 1;
    if (dt > 0.021) perfLong += 1;
    if (perfClock >= 1.5 && perfFrames >= 20) {
      const average = perfClock / perfFrames;
      const longRatio = perfLong / perfFrames;
      perfClock = 0;
      perfFrames = 0;
      perfLong = 0;

      if (longRatio > 0.1 || average > 0.0195) {
        fastWindows = 0;
        slowWindows += 1;
      } else if (longRatio <= 0.02 && average < 0.0176) {
        slowWindows = 0;
        fastWindows += 1;
      } else {
        slowWindows = 0;
        fastWindows = 0;
      }

      if (adaptCooldown <= 0 && slowWindows >= 2 && renderDpr > RENDER_FLOOR + 0.01) {
        /* Native is the expensive level: once it has proven too much, leave
           it alone for a while instead of probing it every few seconds. */
        if (renderDpr >= renderTop - 0.01) topFailUntil = now + 45000;
        renderDpr = Math.max(RENDER_FLOOR, renderDpr - RENDER_STEP);
        slowWindows = 0;
        adaptCooldown = 3;
        resizeOcean();
      } else if (adaptCooldown <= 0 && fastWindows >= 3 && renderDpr < renderTop - 0.01) {
        const intoTop = renderDpr + RENDER_STEP >= renderTop - 0.01;
        if (!intoTop || now > topFailUntil) {
          renderDpr = Math.min(renderTop, renderDpr + RENDER_STEP);
          fastWindows = 0;
          adaptCooldown = 4;
          resizeOcean();
        }
      }
    }
  }

  if (state.started) accrueIncome(dt);

  sound.tick(
    dt,
    dive.active ? clamp(dive.oxy / (dive.maxOxy || 1), 0, 1) : 1,
    dive.active ? clamp(dive.cam.y / WORLD.h, 0, 1) : 0,
  );
  updateShadows(dt, now);

  if (dive.active) {
    updateDive(dt, now);
    drawOcean(now);
  } else if (shopView.hidden && !cutscenePlaying) {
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

  goalClock += dt;
  if (goalClock >= 0.5) {
    goalClock = 0;
    checkGoals();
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
    friend.y = clamp(friend.y, BOUNDS.minY, FLOOR_LIMIT - 30);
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
  buildShadows();
  resetDiveScene();
  resizeOcean();
  renderAll();
  updateButtons();

  /* A returning player is already past the start card; a quiet reload should
     not replay the intro, and a reload mid-dive should not drop the run
     without a word. Opening the counter puts "Dive in" where a boat that has
     just surfaced keeps it, instead of leaving the water with no way down. */
  if (state.started) {
    overlay.hidden = true;
    openShop('counter');
  }
  /* A finished aquarium opens on its own ending again, unless the player
     already said they want to keep the one they built. */
  if (state.finished && !state.celebrated) showFinale();
  setMessage(
    interruptedDive
      ? 'Back on the boat — that dive ended when the page reloaded.'
      : 'The water is waiting. Dive when you are ready.',
  );
}

boot();
window.requestAnimationFrame(frame);
