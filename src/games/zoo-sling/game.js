/* ------------------------------------------------------------------ *
 * Zoo Sling
 * A cheerful zoo game: explore the map, slingshot snacks into hungry
 * mouths, chase surprise ice-cream bonuses and spend coins on upgrades.
 * ------------------------------------------------------------------ */

import { getBest, submitScore } from '../../utils/scores.js';
import { readMuted, writeMuted } from '../../utils/audio-prefs.js';
import { createZooAudio } from './audio.js';
import * as C from './content.js';
import {
  INK,
  drawHabitatBackdrop,
  drawPerch,
  drawAnimal,
  drawCustomer,
  drawSlingshot,
  drawFood,
  drawScoop,
  drawSpeechBubble,
  drawBonusBackdrop,
  ZONE_ART,
  ICE_CREAM_ART,
} from './art.js';

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const formatCoins = (value) => Math.floor(value).toLocaleString('en-US');
const esc = (text) =>
  String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

/* ------------------------------------------------------------- storage */

const storage = (() => {
  try {
    return window.localStorage;
  } catch (error) {
    return null;
  }
})();

const save = C.loadSave(storage);
let bestScore = getBest(C.GAME_ID);
const audio = createZooAudio(readMuted('zooSlingMuted'));

const persist = () => C.storeSave(storage, save);
const tuning = () => C.getTuning(save);

/* ----------------------------------------------------------------- DOM */

const app = document.querySelector('#game-container');
const viewport = document.querySelector('#zs-viewport');
const canvas = document.querySelector('#zs-canvas');
const ctx = canvas.getContext('2d');
const mapEl = document.querySelector('#zs-map');
const zoneGrid = document.querySelector('#zs-zone-grid');
const offerSlot = document.querySelector('#zs-offer-slot');
const plazaEl = document.querySelector('#zs-plaza');
const plazaStars = document.querySelector('#zs-plaza-stars');
const brandEl = document.querySelector('#zs-brand');
const backBtn = document.querySelector('#zs-back');
const zoneTitle = document.querySelector('#zs-zone-title');
const bonusTitle = document.querySelector('#zs-bonus-title');
const coinsEl = document.querySelector('#zs-coins');
const upgradesBtn = document.querySelector('#zs-upgrades-top');
const muteBtn = document.querySelector('#zs-mute');
const fullscreenBtn = document.querySelector('#zs-fullscreen');
const coinChip = document.querySelector('#zs-coin-chip');
const playHud = document.querySelector('#zs-play-hud');
const hudCount = document.querySelector('#zs-hud-count');
const timerEl = document.querySelector('#zs-timer');
const toastEl = document.querySelector('#zs-toast');
const flashEl = document.querySelector('#zs-flash');
const controls = document.querySelector('#zs-controls');
const controlsTitle = document.querySelector('#zs-controls-title');
const ammoLabel = document.querySelector('#zs-ammo-label');
const pipsEl = document.querySelector('#zs-pips');
const choiceRow = document.querySelector('#zs-choice-row');
const overlay = document.querySelector('#zs-overlay');
const modal = document.querySelector('#zs-modal');

/* --------------------------------------------------------------- state */

const state = {
  screen: 'map',
  habitat: null,
  bonus: null,
  offer: null,
  overlay: null,
  overlayClosable: false,
  drag: null,
  projectiles: [],
  particles: [],
  floaters: [],
  world: { w: 1000, h: C.WORLD_HEIGHT, scale: 1, cssW: 1000, cssH: 600, dpr: 1 },
  toastUntil: 0,
  lastTimerText: '',
  lastHudText: '',
};

let lastFrame = performance.now();

/* ------------------------------------------------------------- helpers */

function getSling(bonus = false) {
  const { w, h } = state.world;
  if (bonus) {
    const floorY = h * 0.9;
    const baseY = floorY + 18;
    const anchorX = clamp(w * 0.125, 56, 140);
    return {
      anchorX,
      baseY,
      restX: anchorX,
      restY: baseY - 92,
      groundY: floorY,
      floorY,
      rightEdge: w - (w < 620 ? 44 : 58),
    };
  }
  const groundY = h * 0.88;
  const baseY = groundY + 16;
  const anchorX = clamp(w * 0.125, 56, 140);
  return {
    anchorX,
    baseY,
    restX: anchorX,
    restY: baseY - 92,
    groundY,
    floorY: groundY + 38,
    rightEdge: w - (w < 620 ? 42 : 58),
  };
}

/* Narrow portrait screens need smaller, more spread-out animals. */
function narrowFactor() {
  return clamp((760 - state.world.w) / 400, 0, 1);
}

function layoutHabitat(clearShot = false) {
  const hab = state.habitat;
  if (!hab) return;
  const { w, h } = state.world;
  const sling = getSling(false);
  hab.sling = sling;
  const narrow = narrowFactor();
  const fit = 1 - 0.38 * narrow;
  const fracs = [0.4 - 0.06 * narrow, 0.64 - 0.04 * narrow, 0.85 + 0.05 * narrow];
  const avail = Math.max(120, sling.rightEdge - sling.anchorX);
  /* Wide, short worlds leave more space between the sling and the far
     animals, so pull them in a little to keep every mouth in full-pull range. */
  const span = Math.min(avail, Math.max(620, 880 - Math.max(0, w - 1269) * 0.5));
  const startX = sling.anchorX + Math.max(0, avail - span) * 0.16;
  hab.animals.forEach((animal, index) => {
    animal.pos.x = startX + span * fracs[index];
    animal.pos.y = sling.groundY + animal.data.yShift;
    animal.scale = animal.data.scale * fit;
  });
  if (clearShot) {
    hab.trail = null;
    if (hab.throws >= tuning().snacks && !hab.animals.every((a) => a.fed) && !hab.pending) {
      hab.pending = true;
      hab.completed = false;
      hab.endTimer = 0.8;
    }
  }
  canvas.__worldW = w;
}

function bonusSlotTarget(slotIndex) {
  const bonus = state.bonus;
  const sling = bonus.sling;
  const avail = Math.max(120, sling.rightEdge - sling.anchorX);
  const span = Math.min(avail, 860);
  const startX = sling.anchorX + Math.max(0, avail - span) * 0.12;
  const fracs = [0.5, 0.69, 0.83, 0.94];
  const scales = [1, 0.86, 0.75, 0.65];
  const shrink = state.world.w < 520 ? 0.94 : 1;
  if (slotIndex < 0 || slotIndex > 3) {
    return { x: sling.rightEdge + 110 + Math.max(0, slotIndex) * 12, y: bonus.floorY, scale: scales[3] * shrink };
  }
  return {
    x: startX + span * fracs[slotIndex],
    y: bonus.floorY + (slotIndex === 0 ? 0 : -4 * slotIndex),
    scale: scales[slotIndex] * shrink,
  };
}

function layoutBonus() {
  const bonus = state.bonus;
  if (!bonus) return;
  const { w } = state.world;
  bonus.sling = getSling(true);
  bonus.floorY = state.world.h * 0.9;
  bonus.customers.forEach((customer) => {
    if (customer.leaving) return;
    const target = bonusSlotTarget(customer.orderIndex - bonus.activeIndex);
    customer.pos.x = target.x;
    customer.pos.y = target.y;
    customer.scale = target.scale;
  });
  canvas.__worldW = w;
}

function resizeCanvas() {
  const rect = viewport.getBoundingClientRect();
  const cssW = Math.max(200, Math.round(rect.width));
  const cssH = Math.max(160, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  /* Keep the 600-unit height on normal screens. On short, wide screens
     (phones held sideways) zoom in instead and shorten the world. */
  const scale = Math.max(cssH / C.WORLD_HEIGHT, cssW / 1600);
  const worldW = cssW / scale;
  const worldH = cssH / scale;
  state.world = { w: worldW, h: worldH, scale, cssW, cssH, dpr };
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.__worldW = worldW;
  if (state.screen === 'habitat') {
    if (state.drag || state.projectiles.length) {
      state.drag = null;
      state.projectiles = [];
    }
    layoutHabitat(true);
    updateControls();
  } else if (state.screen === 'bonus') {
    if (state.drag || state.projectiles.length) {
      state.drag = null;
      state.projectiles = [];
    }
    if (state.bonus) state.bonus.trail = null;
    layoutBonus();
    updateControls();
  }
}

function getAnimalMouth(animal) {
  return {
    x: animal.pos.x - animal.data.mouth[0] * animal.scale,
    y: animal.pos.y + animal.data.mouth[1] * animal.scale,
  };
}

function getAnimalBody(animal) {
  const body = animal.data.body;
  return {
    x: animal.pos.x - body.x * animal.scale,
    y: animal.pos.y + body.y * animal.scale,
    rx: body.rx * animal.scale,
    ry: body.ry * animal.scale,
  };
}

function getBubblePos(animal) {
  const { w } = state.world;
  return {
    x: clamp(animal.pos.x - animal.data.bubble[0] * animal.scale, 52, Math.max(52, w - 52)),
    y: animal.pos.y + animal.data.bubble[1] * animal.scale,
  };
}

function getCustomerMouth(customer) {
  return {
    x: customer.pos.x - C.CUSTOMER_MOUTH.x * customer.scale,
    y: customer.pos.y + C.CUSTOMER_MOUTH.y * customer.scale,
  };
}

function getCustomerBody(customer) {
  return {
    x: customer.pos.x,
    y: customer.pos.y - 82 * customer.scale,
    rx: 27 * customer.scale,
    ry: 64 * customer.scale,
  };
}

const inEllipse = (point, ellipse) => {
  const dx = (point.x - ellipse.x) / ellipse.rx;
  const dy = (point.y - ellipse.y) / ellipse.ry;
  return dx * dx + dy * dy <= 1;
};

function getSelected() {
  if (state.screen === 'habitat') return state.habitat?.selectedFood ?? null;
  if (state.screen === 'bonus') return state.bonus?.selectedFlavor ?? null;
  return null;
}

function canSelect() {
  if (state.overlay) return false;
  if (state.screen === 'habitat') {
    const hab = state.habitat;
    return Boolean(hab && !hab.pending && hab.throws < tuning().snacks && !hab.animals.every((a) => a.fed));
  }
  if (state.screen === 'bonus') {
    return Boolean(state.bonus && state.bonus.phase === 'running');
  }
  return false;
}

function snacksLeft() {
  const hab = state.habitat;
  return hab ? Math.max(0, tuning().snacks - hab.throws) : 0;
}

function canShoot() {
  if (state.overlay || state.drag || state.projectiles.length) return false;
  if (state.screen === 'habitat') {
    const hab = state.habitat;
    return Boolean(
      hab &&
        !hab.pending &&
        !hab.animals.every((a) => a.fed) &&
        hab.throws < tuning().snacks
    );
  }
  if (state.screen === 'bonus') {
    const bonus = state.bonus;
    return Boolean(bonus && bonus.phase === 'running' && bonus.activeIndex < bonus.total);
  }
  return false;
}

/* ------------------------------------------------------------- top bar */

function syncTopbar() {
  const mode = state.screen;
  brandEl.hidden = mode !== 'map';
  backBtn.hidden = mode !== 'habitat';
  zoneTitle.hidden = mode !== 'habitat';
  bonusTitle.hidden = mode !== 'bonus';
  upgradesBtn.hidden = mode !== 'map';
  if (mode === 'habitat' && state.habitat) {
    zoneTitle.textContent = `${state.habitat.zone.icon} ${state.habitat.zone.name}`;
  }
  if (mode === 'bonus') bonusTitle.textContent = '🍦 Bonus Round';
  coinsEl.textContent = formatCoins(save.coins);
  upgradesBtn.classList.toggle('has-affordable', C.hasAffordableUpgrade(save));
  const muted = audio.isMuted();
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-pressed', String(muted));
  muteBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  muteBtn.title = muted ? 'Sound is off' : 'Sound is on';
}

function pulseCoins() {
  if (!coinChip) return;
  coinChip.classList.remove('is-pulsing');
  void coinChip.offsetWidth;
  coinChip.classList.add('is-pulsing');
}

function addCoins(amount, owner = null) {
  const value = Math.round(Number(amount) || 0);
  if (value <= 0) return 0;
  save.coins += value;
  save.totalEarned += value;
  if (owner) owner.coins = (owner.coins || 0) + value;
  persist();
  syncTopbar();
  pulseCoins();
  return value;
}

function commitScore() {
  if (save.totalEarned > bestScore) {
    try {
      const result = submitScore(C.GAME_ID, save.totalEarned);
      bestScore = result.best;
    } catch (error) {
      /* A blocked score store never stops the game. */
    }
  }
}

/* --------------------------------------------------------------- toast */

function showToast(text, tone = 'info', duration = 1.6) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.dataset.tone = tone;
  toastEl.classList.add('is-visible');
  state.toastUntil = performance.now() + duration * 1000;
}

function updateToast() {
  if (state.toastUntil && performance.now() > state.toastUntil) {
    toastEl.classList.remove('is-visible');
    state.toastUntil = 0;
  }
}

function flashScreen() {
  if (!flashEl) return;
  flashEl.classList.remove('is-on');
  void flashEl.offsetWidth;
  flashEl.classList.add('is-on');
  setTimeout(() => flashEl.classList.remove('is-on'), 620);
}

/* ----------------------------------------------------------------- map */

function buildMap() {
  zoneGrid.replaceChildren(
    ...C.ZONES.map((zone) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `zs-zone zs-zone--${zone.id}`;
      button.dataset.zone = zone.id;
      button.innerHTML = `
        <span class="zs-zone-art" aria-hidden="true">${ZONE_ART[zone.id]}</span>
        <span class="zs-zone-info">
          <span class="zs-zone-head">
            <span class="zs-zone-name">${esc(zone.name)}</span>
            <span class="zs-zone-icon" aria-hidden="true">${zone.icon}</span>
          </span>
          <span class="zs-zone-sub">${zone.animals.map((a) => esc(a.species)).join(' · ')}</span>
          <span class="zs-zone-foot">
            <span class="zs-zone-stars" aria-hidden="true"></span>
            <span class="zs-zone-go">Visit <span aria-hidden="true">→</span></span>
          </span>
        </span>`;
      return button;
    })
  );
}

function updateMapCards() {
  let totalStars = 0;
  zoneGrid.querySelectorAll('.zs-zone').forEach((button) => {
    const zone = C.ZONE_BY_ID[button.dataset.zone];
    if (!zone) return;
    const stars = save.bestStars[zone.id] || 0;
    totalStars += stars;
    const starsEl = button.querySelector('.zs-zone-stars');
    starsEl.textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
    button.classList.toggle('is-done', stars > 0);
    const species = zone.animals.map((a) => a.species).join(', ');
    const rating = stars > 0 ? `Best rating: ${stars} of 3 stars.` : 'Not fed yet.';
    button.setAttribute('aria-label', `Visit the ${zone.name} zone. ${species}. ${rating}`);
  });
  plazaStars.textContent = `${totalStars} / ${C.ZONES.length * 3}`;
}

function renderOffer() {
  const offer = state.offer;
  if (!offer) {
    offerSlot.replaceChildren();
    offerSlot.hidden = true;
    plazaEl.hidden = false;
    return;
  }
  const kindName = offer.kind === 'truck' ? 'Ice Cream Truck' : 'Ice Cream Parlor';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `zs-offer zs-offer--${offer.kind}${offer.leaving ? ' is-leaving' : ''}`;
  button.disabled = Boolean(offer.leaving);
  button.setAttribute('aria-label', `Visit the little ${kindName.toLowerCase()} that appeared on the map`);
  button.innerHTML = `
    <span class="zs-offer-art" aria-hidden="true">${ICE_CREAM_ART[offer.kind]}</span>
    <span class="zs-offer-label">${kindName}<small>Bonus round?</small></span>`;
  button.addEventListener('click', handleOfferClick);
  offerSlot.replaceChildren(button);
  offerSlot.hidden = false;
  plazaEl.hidden = true;
}

function renderMap() {
  updateMapCards();
  renderOffer();
}

function maybeSpawnOffer() {
  const meta = save.meta;
  const firstEver = meta.bonusAppearances === 0;
  if (!firstEver && Math.random() >= 0.68) {
    state.offer = null;
    return null;
  }
  const open = firstEver || Math.random() < 0.72;
  const kind = Math.random() < 0.5 ? 'truck' : 'parlor';
  state.offer = { kind, open, leaving: false };
  meta.bonusAppearances += 1;
  persist();
  return state.offer;
}

function handleOfferClick() {
  const offer = state.offer;
  if (!offer || offer.leaving) return;
  audio.unlock();
  if (offer.open) {
    const kind = offer.kind;
    state.offer = null;
    renderOffer();
    flashScreen();
    startBonus(kind);
  } else {
    offer.leaving = true;
    renderOffer();
    audio.play('yuck');
    showToast('Closed for a scoop run! Maybe next time.', 'warn', 2.3);
    setTimeout(() => {
      if (state.offer === offer) {
        state.offer = null;
        if (state.screen === 'map') renderOffer();
      }
    }, 1800);
  }
}

/* -------------------------------------------------------------- screens */

function closeOverlay(silent = false) {
  overlay.hidden = true;
  overlay.classList.remove('is-wide', 'is-result');
  modal.innerHTML = '';
  state.overlay = null;
  state.overlayClosable = false;
  if (!silent) audio.play('click');
}

function syncScreens() {
  const mapMode = state.screen === 'map';
  mapEl.hidden = !mapMode;
  controls.hidden = mapMode;
  playHud.hidden = mapMode;
  app.dataset.mode = state.screen;
  timerEl.hidden = state.screen !== 'bonus';
  syncTopbar();
}

function ensureTopbarVisible() {
  if (document.body.classList.contains('mobile-play-fit')) return;
  if (window.matchMedia('(max-height: 500px) and (max-width: 1000px) and (orientation: landscape)').matches) return;
  const header = document.querySelector('.site-header');
  const safeTop = (header ? header.getBoundingClientRect().height : 0) + 8;
  if (app.getBoundingClientRect().top < safeTop) {
    app.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
}

function goMap({ spawn = false } = {}) {
  closeOverlay(true);
  state.screen = 'map';
  state.habitat = null;
  state.bonus = null;
  state.drag = null;
  state.projectiles = [];
  state.particles = [];
  state.floaters = [];
  state.toastUntil = 0;
  toastEl.classList.remove('is-visible');
  const offer = spawn ? maybeSpawnOffer() : null;
  syncScreens();
  renderMap();
  if (spawn && offer) {
    showToast('Something sweet just appeared on the map!', 'good', 2.4);
  } else if (offer) {
    showToast('Something sweet is on the map!', 'good', 2.2);
  }
  commitScore();
  audio.play('click');
}

function enterZone(zoneId) {
  const zone = C.ZONE_BY_ID[zoneId];
  if (!zone) return;
  closeOverlay(true);
  audio.unlock();
  audio.play('click');
  state.screen = 'habitat';
  state.offer = null;
  state.drag = null;
  state.projectiles = [];
  state.particles = [];
  state.floaters = [];
  state.bonus = null;
  state.habitat = {
    zone,
    animals: zone.animals.map((data, index) => ({
      data,
      type: data.type,
      seed: index * 1.73 + Math.random() * 2,
      pos: { x: 0, y: 0 },
      scale: data.scale,
      fed: false,
      happy: 0,
      yuck: 0,
    })),
    selectedFood: null,
    throws: 0,
    hits: 0,
    coins: 0,
    trail: null,
    endTimer: 0,
    pending: false,
    completed: false,
    finished: false,
  };
  toastEl.classList.remove('is-visible');
  state.toastUntil = 0;
  syncScreens();
  resizeCanvas();
  renderChoices();
  updatePlayHud();
  updateControls();
  ensureTopbarVisible();
  if (!save.meta.tutorialSeen) {
    openTutorialOverlay();
  }
}

function openTutorialOverlay() {
  modal.innerHTML = `
    <p class="zs-kicker">Zoo keeper training</p>
    <h2 id="zs-modal-title">How to feed</h2>
    <p class="zs-modal-lead">The animals are hungry! Each bubble shows the snack that animal wants.</p>
    <div class="zs-how-grid">
      <div class="zs-how"><span class="zs-how-num">1</span><strong>Pick a snack</strong><p>Tap the food button that matches an animal's bubble.</p></div>
      <div class="zs-how"><span class="zs-how-num">2</span><strong>Pull back</strong><p>Drag left and down on the picture. A dotted line shows where it will go.</p></div>
      <div class="zs-how"><span class="zs-how-num">3</span><strong>Let go!</strong><p>Release to launch. Land the snack inside an open mouth.</p></div>
    </div>
    <p class="zs-short-hint">Pick a snack, drag left and down on the picture, then let go!</p>
    <button class="zs-primary" id="zs-modal-primary" type="button">Let's feed!</button>`;
  overlay.hidden = false;
  overlay.classList.remove('is-wide', 'is-result');
  state.overlay = 'tutorial';
  state.overlayClosable = false;
  updateControls();
  modal.scrollTop = 0;
  modal.querySelector('#zs-modal-primary').addEventListener('click', () => {
    save.meta.tutorialSeen = true;
    persist();
    audio.unlock();
    audio.play('pick');
    closeOverlay(true);
    updateControls();
  });
  requestAnimationFrame(() => modal.querySelector('#zs-modal-primary')?.focus({ preventScroll: true }));
}

/* ----------------------------------------------------------- controls UI */

function makeChoiceButton({ id, label, icon, selected, flavor = null, title }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'zs-choice';
  button.dataset.choice = id;
  button.setAttribute('aria-pressed', String(Boolean(selected)));
  if (flavor) {
    const f = C.FLAVORS[flavor];
    button.classList.add(`zs-choice--${flavor}`);
    button.style.setProperty('--choice-bg', f.light);
    button.style.setProperty('--choice-ink', f.dark);
    button.style.setProperty('--choice-ring', f.color);
  }
  button.innerHTML = `<span class="zs-choice-icon" aria-hidden="true">${icon}</span><span class="zs-choice-label">${esc(label)}</span>`;
  if (title) button.title = title;
  return button;
}

function renderChoices() {
  choiceRow.replaceChildren();
  if (state.screen === 'habitat' && state.habitat) {
    const hab = state.habitat;
    hab.zone.foods.forEach((foodId) => {
      const food = C.FOODS[foodId];
      choiceRow.append(
        makeChoiceButton({
          id: foodId,
          label: food.name,
          icon: food.emoji,
          selected: hab.selectedFood === foodId,
          title: `Load ${food.name}`,
        })
      );
    });
  } else if (state.screen === 'bonus' && state.bonus) {
    C.FLAVOR_IDS.forEach((flavorId) => {
      const flavor = C.FLAVORS[flavorId];
      choiceRow.append(
        makeChoiceButton({
          id: flavorId,
          label: flavor.name,
          icon: flavor.emoji,
          selected: state.bonus.selectedFlavor === flavorId,
          flavor: flavorId,
          title: `Load ${flavor.name} ice cream`,
        })
      );
    });
  }
}

function updatePips(max, used) {
  if (pipsEl.children.length !== max) {
    pipsEl.replaceChildren(
      ...Array.from({ length: max }, () => {
        const pip = document.createElement('span');
        pip.className = 'zs-pip';
        return pip;
      })
    );
  }
  [...pipsEl.children].forEach((pip, index) => {
    pip.classList.toggle('is-used', index < used);
  });
}

function updateControls() {
  if (state.screen === 'map') return;
  const selectable = canSelect();
  const selected = getSelected();
  choiceRow.querySelectorAll('.zs-choice').forEach((button) => {
    const on = button.dataset.choice === selected;
    button.classList.toggle('is-selected', on);
    button.setAttribute('aria-pressed', String(on));
    button.disabled = !selectable;
  });

  if (state.screen === 'habitat' && state.habitat) {
    const hab = state.habitat;
    const left = snacksLeft();
    pipsEl.hidden = false;
    ammoLabel.textContent = `Snacks ${left}`;
    updatePips(tuning().snacks, hab.throws);
    if (hab.pending) {
      controlsTitle.textContent = hab.completed ? 'Dinner is served!' : 'Out of snacks!';
    } else if (!hab.selectedFood) {
      controlsTitle.textContent = 'Pick a snack';
    } else if (state.drag) {
      controlsTitle.textContent = 'Let go to launch!';
    } else if (state.projectiles.length) {
      controlsTitle.textContent = 'Nice shot!';
    } else {
      controlsTitle.textContent = 'Drag back & let go!';
    }
  } else if (state.screen === 'bonus' && state.bonus) {
    const bonus = state.bonus;
    pipsEl.hidden = true;
    ammoLabel.textContent = `Line: ${Math.max(0, bonus.total - bonus.served)} left`;
    if (bonus.phase === 'intro') controlsTitle.textContent = 'Bonus round!';
    else if (bonus.phase === 'running') {
      if (!bonus.selectedFlavor) controlsTitle.textContent = 'Pick a flavor';
      else if (state.drag) controlsTitle.textContent = 'Let go to scoop!';
      else if (state.projectiles.length) controlsTitle.textContent = 'Scoop away!';
      else controlsTitle.textContent = 'Drag back & let go!';
    } else if (bonus.phase === 'clearing') controlsTitle.textContent = 'Line cleared!';
    else controlsTitle.textContent = 'Sweet!';
  }
}

function updatePlayHud() {
  if (state.screen === 'habitat' && state.habitat) {
    const text = `Fed ${state.habitat.hits} / ${state.habitat.animals.length}`;
    if (text !== state.lastHudText) {
      hudCount.textContent = text;
      state.lastHudText = text;
    }
    timerEl.hidden = true;
  } else if (state.screen === 'bonus' && state.bonus) {
    const bonus = state.bonus;
    const text = `Served ${bonus.served} / ${bonus.total}`;
    if (text !== state.lastHudText) {
      hudCount.textContent = text;
      state.lastHudText = text;
    }
    timerEl.hidden = false;
    const seconds = Math.max(0, Math.ceil(bonus.timeLeft));
    const timerText = `⏱ ${seconds}s`;
    if (timerText !== state.lastTimerText) {
      timerEl.textContent = timerText;
      state.lastTimerText = timerText;
    }
    timerEl.classList.toggle('is-low', bonus.phase === 'running' && bonus.timeLeft <= 8);
  }
}

function chooseOption(id) {
  if (!canSelect()) return;
  if (state.screen === 'habitat' && state.habitat) {
    if (!C.FOODS[id]) return;
    state.habitat.selectedFood = id;
  } else if (state.screen === 'bonus' && state.bonus) {
    if (!C.FLAVORS[id]) return;
    state.bonus.selectedFlavor = id;
  }
  audio.unlock();
  audio.play('pick');
  updateControls();
}

function promptPick() {
  const text = state.screen === 'habitat' ? 'Pick a snack first!' : 'Pick a flavor first!';
  showToast(text, 'warn', 1.3);
  audio.play('buzz');
  controls.classList.remove('needs-pick');
  void controls.offsetWidth;
  controls.classList.add('needs-pick');
  setTimeout(() => controls.classList.remove('needs-pick'), 500);
}

/* ------------------------------------------------------------- shooting */

function computePull(drag) {
  const hab = state.habitat;
  const bonus = state.bonus;
  const sling = hab ? hab.sling : bonus?.sling;
  if (!sling) return { valid: false, dist: 0 };
  let dx = drag.start.x - drag.cur.x;
  let dy = drag.start.y - drag.cur.y;
  let dist = Math.hypot(dx, dy);
  if (dist > C.MAX_PULL) {
    const ratio = C.MAX_PULL / dist;
    dx *= ratio;
    dy *= ratio;
    dist = C.MAX_PULL;
  }
  const power = tuning().power;
  return {
    dx,
    dy,
    dist,
    valid: dist >= C.MIN_PULL,
    vx: dx * C.LAUNCH_K * power,
    vy: dy * C.LAUNCH_K * power,
    pouch: { x: sling.restX - dx, y: sling.restY - dy },
  };
}

function launchProjectile(pull, choice) {
  if (!choice || !pull.valid || !canShoot()) return;
  if (state.screen === 'habitat' && state.habitat) state.habitat.throws += 1;
  state.projectiles = [
    {
      x: pull.pouch.x,
      y: pull.pouch.y,
      vx: pull.vx,
      vy: pull.vy,
      food: choice,
      path: [{ x: pull.pouch.x, y: pull.pouch.y }],
      sampleAt: 0.025,
      age: 0,
      dead: false,
    },
  ];
  burstDust(pull.pouch.x, pull.pouch.y, 6);
  audio.play('launch');
  updateControls();
}

function eventWorld(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * state.world.w,
    y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * state.world.h,
  };
}

function finishDrag(event, cancelled) {
  const drag = state.drag;
  if (!drag) return;
  if (event && event.pointerId !== undefined && event.pointerId !== drag.pointerId) return;
  if (event) drag.cur = eventWorld(event);
  const choice = getSelected();
  const pull = computePull(drag);
  state.drag = null;
  try {
    if (event && canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  } catch (error) {
    /* pointer capture is a nice-to-have */
  }
  if (!cancelled && pull.valid && choice && canShoot()) {
    launchProjectile(pull, choice);
  } else {
    updateControls();
  }
}

/* ------------------------------------------------------------ particles */

function pushParticle(particle) {
  if (state.particles.length > 200) state.particles.shift();
  state.particles.push(particle);
}

function burstDust(x, y, count = 6) {
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI * (0.15 + Math.random() * 0.7);
    const speed = 40 + Math.random() * 90;
    pushParticle({
      type: 'dot',
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 260,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      size: 3 + Math.random() * 4,
      color: '#fff3d6',
      rot: 0,
      vr: 0,
    });
  }
}

function burstCrumbs(x, y, count = 8) {
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI * (0.1 + Math.random() * 0.8);
    const speed = 90 + Math.random() * 170;
    pushParticle({
      type: i % 3 === 0 ? 'star' : 'dot',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 520,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
      size: 4 + Math.random() * 4,
      color: ['#ffd93d', '#ffb38a', '#fff3d6', '#ff8f6b'][i % 4],
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 10,
    });
  }
}

function burstHearts(x, y, count = 10) {
  const colors = ['#ff6b8b', '#ffd93d', '#ff9dbb', '#8fe3ff'];
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI * (0.08 + Math.random() * 0.84);
    const speed = 80 + Math.random() * 190;
    pushParticle({
      type: i % 3 === 0 ? 'star' : 'heart',
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 8,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      gravity: 230,
      life: 0.7 + Math.random() * 0.5,
      maxLife: 1.2,
      size: 6 + Math.random() * 5,
      color: colors[i % colors.length],
      rot: (Math.random() - 0.5) * 0.8,
      vr: (Math.random() - 0.5) * 2,
    });
  }
}

function burstConfetti(x, y, count = 22) {
  const colors = ['#ff7fa3', '#ffd93d', '#7bd06b', '#6ec8f5', '#b992ff', '#ff9a5a'];
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI * Math.random();
    const speed = 100 + Math.random() * 270;
    pushParticle({
      type: i % 4 === 0 ? 'star' : 'confetti',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      gravity: 420,
      life: 0.8 + Math.random() * 0.6,
      maxLife: 1.4,
      size: 5 + Math.random() * 5,
      color: colors[i % colors.length],
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 14,
    });
  }
}

function burstCoins(x, y, count = 8) {
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI * (0.1 + Math.random() * 0.8);
    const speed = 90 + Math.random() * 160;
    pushParticle({
      type: 'star',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 360,
      life: 0.6 + Math.random() * 0.5,
      maxLife: 1.1,
      size: 6 + Math.random() * 5,
      color: i % 2 === 0 ? '#ffe066' : '#ffffff',
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 8,
    });
  }
}

function addFloater(x, y, text, color = '#ffffff', size = 18) {
  if (state.floaters.length > 16) state.floaters.shift();
  state.floaters.push({ x, y, text, color, size, life: 1.1, maxLife: 1.1 });
}

function updateEffects(dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 38 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
}

/* --------------------------------------------------------- habitat play */

function resolveHabitatHit(proj, animal) {
  const hab = state.habitat;
  animal.fed = true;
  animal.happy = 1.4;
  animal.yuck = 0;
  hab.hits += 1;
  updatePlayHud();
  const reward = addCoins(C.feedCoins(save), hab);
  const mouth = getAnimalMouth(animal);
  burstHearts(mouth.x, mouth.y, 11);
  burstCoins(mouth.x, mouth.y - 6, 5);
  addFloater(mouth.x, mouth.y - 26, `+${reward}`, '#ffe066', 21);
  addFloater(mouth.x - 8, mouth.y - 54, 'Yum!', '#ffffff', 18);
  audio.play('chomp');
  audio.play('coin');
  proj.dead = true;
  finishProjectile(proj);
  showToast(`${animal.data.name} loved the ${C.FOODS[animal.data.food].name.toLowerCase()}! +${reward} coins`, 'good', 1.6);
  if (hab.animals.every((a) => a.fed)) {
    hab.pending = true;
    hab.completed = true;
    hab.endTimer = 1.15;
  }
  updateControls();
}

function resolveHabitatWrongMouth(proj, animal) {
  animal.yuck = 1.1;
  const mouth = getAnimalMouth(animal);
  const wanted = C.FOODS[animal.data.food].name;
  burstCrumbs(mouth.x, mouth.y, 8);
  addFloater(mouth.x, mouth.y - 30, `Wants ${wanted}!`, '#fff1d6', 17);
  audio.play('yuck');
  proj.dead = true;
  finishProjectile(proj);
  showToast(`Yum? No — ${animal.data.species} wants ${wanted.toLowerCase()}!`, 'warn', 1.9);
  updateControls();
}

function resolveBodyMiss(proj, label = 'So close! Aim for the open mouth.') {
  const floorY = state.screen === 'habitat' ? state.habitat?.sling.groundY + 20 : state.world.h;
  const fy = Math.min(Math.max(proj.y, 40), floorY);
  burstCrumbs(proj.x, fy, 8);
  addFloater(proj.x, fy - 24, 'Aim for the mouth!', '#fff1d6', 16);
  audio.play('yuck');
  proj.dead = true;
  const bonus = state.bonus;
  if (bonus && state.screen === 'bonus') bonus.misses += 1;
  finishProjectile(proj);
  showToast(label, 'warn', 1.4);
  updateControls();
}

function resolveOut(proj) {
  const hab = state.habitat;
  const bonus = state.bonus;
  const floorY = state.screen === 'habitat' ? hab.sling.floorY : bonus.sling.floorY + 20;
  burstDust(proj.x, Math.min(proj.y, floorY), 6);
  proj.dead = true;
  if (bonus && state.screen === 'bonus') bonus.misses += 1;
  finishProjectile(proj);
  updateControls();
}

function checkProjectile(proj) {
  const { w } = state.world;
  const hab = state.habitat;
  const bonus = state.bonus;
  const catchScale = tuning().catchScale;

  if (state.screen === 'habitat' && hab) {
    for (const animal of hab.animals) {
      if (animal.fed) continue;
      const mouth = getAnimalMouth(animal);
      const radius = 28 * animal.scale * catchScale;
      if (Math.hypot(proj.x - mouth.x, proj.y - mouth.y) <= radius) {
        if (proj.food === animal.data.food) resolveHabitatHit(proj, animal);
        else resolveHabitatWrongMouth(proj, animal);
        return;
      }
    }
    for (const animal of hab.animals) {
      if (animal.fed) continue;
      if (inEllipse(proj, getAnimalBody(animal))) {
        resolveBodyMiss(proj);
        return;
      }
    }
    if (proj.y >= hab.sling.floorY || proj.x > w + 70 || proj.x < -70) {
      resolveOut(proj);
    }
    return;
  }

  if (state.screen === 'bonus' && bonus) {
    const active = bonus.customers.find((c) => c.orderIndex === bonus.activeIndex && !c.leaving);
    if (active) {
      const mouth = getCustomerMouth(active);
      const radius = 28 * active.scale * catchScale;
      if (Math.hypot(proj.x - mouth.x, proj.y - mouth.y) <= radius) {
        if (proj.food === active.flavor) resolveServe(active, proj);
        else resolveWrongFlavor(active, proj);
        return;
      }
      if (inEllipse(proj, getCustomerBody(active))) {
        resolveBodyMiss(proj, 'So close! Land the scoop in the open mouth.');
        return;
      }
    }
    for (const customer of bonus.customers) {
      if (customer === active || customer.leaving) continue;
      if (inEllipse(proj, getCustomerBody(customer))) {
        resolveBodyMiss(proj, 'Oops! Serve the customer at the front first.');
        return;
      }
    }
    if (proj.y >= bonus.sling.floorY + 18 || proj.x > w + 70 || proj.x < -70) {
      resolveOut(proj);
    }
  }
}

function finishProjectile(proj) {
  state.projectiles = [];
  const points = proj.path.map((p) => ({ x: p.x, y: p.y }));
  if (state.screen === 'habitat' && state.habitat) {
    const hab = state.habitat;
    hab.trail = { points, life: 3.2, maxLife: 3.2 };
    if (
      !hab.pending &&
      !hab.animals.every((a) => a.fed) &&
      hab.throws >= tuning().snacks
    ) {
      hab.pending = true;
      hab.completed = false;
      hab.endTimer = 0.85;
    }
  } else if (state.screen === 'bonus' && state.bonus) {
    const bonus = state.bonus;
    bonus.trail = { points, life: 3.2, maxLife: 3.2 };
  }
}

function updateProjectile(dt) {
  const proj = state.projectiles[0];
  if (!proj || proj.dead) return;
  const steps = Math.max(1, Math.ceil(dt / 0.008));
  const step = dt / steps;
  for (let i = 0; i < steps && !proj.dead; i += 1) {
    proj.x += proj.vx * step;
    proj.y += proj.vy * step;
    proj.vy += C.GRAVITY * step;
    proj.age += step;
    if (proj.age >= proj.sampleAt) {
      proj.sampleAt += 0.03;
      proj.path.push({ x: proj.x, y: proj.y });
      if (proj.path.length > 220) proj.path.shift();
    }
    checkProjectile(proj);
  }
}

function finishHabitat(completed) {
  const hab = state.habitat;
  if (!hab || hab.finished || state.overlay) return;
  hab.finished = true;
  hab.endTimer = 0;
  hab.pending = true;
  const stars = C.ratingStars(hab.hits, hab.throws, completed);
  let completion = 0;
  if (completed) {
    completion = addCoins(C.completionCoins(stars, save), hab);
    if (stars > (save.bestStars[hab.zone.id] || 0)) save.bestStars[hab.zone.id] = stars;
  }
  persist();
  commitScore();
  const info = C.ratingTitle(stars, completed);
  const accuracy = hab.throws > 0 ? Math.round((hab.hits / hab.throws) * 100) : 0;
  updateControls();
  openResultOverlay({
    kind: 'habitat',
    kicker: `${hab.zone.name} habitat`,
    title: info.title,
    note: info.note,
    stars,
    stats: [
      ['Animals fed', `${hab.hits} / ${hab.animals.length}`],
      ['Accuracy', `${accuracy}%`],
      ['Coins earned', `+${formatCoins(hab.coins)}`],
    ],
    extraNote: completion > 0 ? `Includes +${completion} coins for finishing the habitat!` : 'Every snack counts — try again for a higher rating.',
    completed,
    zoneId: hab.zone.id,
  });
}

function openResultOverlay(result) {
  overlay.classList.remove('is-wide');
  overlay.classList.add('is-result');
  const starHtml = [0, 1, 2]
    .map(
      (index) =>
        `<span class="zs-star ${index < result.stars ? 'is-on' : 'is-off'}" style="animation-delay:${0.12 + index * 0.16}s" aria-hidden="true">★</span>`
    )
    .join('');
  const statsHtml = result.stats
    .map(
      ([label, value]) =>
        `<div class="zs-stat"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`
    )
    .join('');

  let buttons = '';
  if (result.kind === 'habitat') {
    if (result.completed) {
      buttons = `<button class="zs-primary" id="zs-modal-primary" type="button">Back to zoo map</button>
        <button class="zs-secondary" id="zs-result-secondary" type="button">Feed again</button>`;
    } else {
      buttons = `<button class="zs-primary" id="zs-modal-primary" type="button">Try again</button>
        <button class="zs-secondary" id="zs-result-secondary" type="button">Back to zoo map</button>`;
    }
  } else {
    buttons = `<button class="zs-primary" id="zs-modal-primary" type="button">Back to zoo map</button>`;
  }

  modal.innerHTML = `
    <p class="zs-kicker">${esc(result.kicker)}</p>
    <h2 id="zs-modal-title">${esc(result.title)}</h2>
    <div class="zs-star-row" role="img" aria-label="${result.stars} out of 3 stars">${starHtml}</div>
    <p class="zs-result-note">${esc(result.note)}</p>
    <div class="zs-result-grid">${statsHtml}</div>
    ${result.extraNote ? `<p class="zs-result-extra">${esc(result.extraNote)}</p>` : ''}
    <div class="zs-modal-actions">${buttons}</div>`;
  overlay.hidden = false;
  state.overlay = 'result';
  state.overlayClosable = false;
  modal.scrollTop = 0;

  const primary = modal.querySelector('#zs-modal-primary');
  const secondary = modal.querySelector('#zs-result-secondary');
  primary?.addEventListener('click', () => {
    if (result.kind === 'habitat' && !result.completed) {
      enterZone(result.zoneId);
    } else {
      goMap({ spawn: result.kind === 'habitat' && result.completed });
    }
  });
  secondary?.addEventListener('click', () => {
    if (result.kind === 'habitat' && result.completed) {
      enterZone(result.zoneId);
    } else {
      goMap({ spawn: false });
    }
  });

  if (result.stars > 0) {
    for (let i = 0; i < result.stars; i += 1) {
      setTimeout(() => {
        if (state.overlay === 'result') audio.play('star');
      }, 260 + i * 190);
    }
  }
  requestAnimationFrame(() => primary?.focus({ preventScroll: true }));
}

/* -------------------------------------------------------- bonus round */

function startBonus(kind = 'truck') {
  closeOverlay(true);
  audio.unlock();
  audio.play('bonus');
  state.screen = 'bonus';
  state.habitat = null;
  state.drag = null;
  state.projectiles = [];
  state.particles = [];
  state.floaters = [];
  state.toastUntil = 0;
  toastEl.classList.remove('is-visible');
  state.lastHudText = '';
  state.lastTimerText = '';

  const order = C.buildBonusOrder();
  const totalTime = tuning().bonusSeconds;
  const lookOffset = Math.floor(Math.random() * C.CUSTOMER_LOOKS.length);
  const customers = order.map((flavor, index) => ({
    orderIndex: index,
    flavor,
    look: C.CUSTOMER_LOOKS[(index + lookOffset) % C.CUSTOMER_LOOKS.length],
    pos: { x: 0, y: 0 },
    scale: 1,
    alpha: 1,
    active: index === 0,
    servedPose: false,
    leaving: false,
    seed: Math.random() * 6,
    flavorColor: C.FLAVORS[flavor].scoop,
  }));

  state.bonus = {
    kind,
    customers,
    total: order.length,
    activeIndex: 0,
    served: 0,
    misses: 0,
    coins: 0,
    timeLeft: totalTime,
    totalTime,
    phase: 'intro',
    selectedFlavor: null,
    trail: null,
    endTimer: 0,
    finished: false,
  };
  syncScreens();
  resizeCanvas();
  renderChoices();
  updatePlayHud();
  updateControls();
  ensureTopbarVisible();
  openBonusIntro();
}

function openBonusIntro() {
  const bonus = state.bonus;
  const kindName = bonus.kind === 'truck' ? 'ice cream truck' : 'ice cream parlor';
  modal.innerHTML = `
    <p class="zs-kicker">Bonus round · Ice cream ${bonus.kind}</p>
    <h2 id="zs-modal-title">Ice Cream Rush!</h2>
    <p class="zs-modal-lead">You found the little ${kindName}! Serve the line from front to back before the clock runs out and earn extra coins.</p>
    <div class="zs-how-grid">
      <div class="zs-how"><span class="zs-how-num">1</span><strong>Read the line</strong><p>The customer at the front opens their mouth and asks for a flavor.</p></div>
      <div class="zs-how"><span class="zs-how-num">2</span><strong>Pick their flavor</strong><p>Choose strawberry, chocolate or vanilla to match their bubble.</p></div>
      <div class="zs-how"><span class="zs-how-num">3</span><strong>Scoop it in!</strong><p>Drag back and let go. Land the scoop in the open mouth, then serve the next customer.</p></div>
    </div>
    <p class="zs-short-hint">Pick each customer's flavor, drag back and let go to scoop it in!</p>
    <p class="zs-bonus-time">⏱ You have <strong>${bonus.totalTime} seconds</strong>. Clearing the whole line early earns a big time bonus!</p>
    <button class="zs-primary" id="zs-modal-primary" type="button">Start scooping!</button>`;
  overlay.hidden = false;
  overlay.classList.remove('is-wide', 'is-result');
  state.overlay = 'bonusIntro';
  state.overlayClosable = false;
  modal.scrollTop = 0;
  modal.querySelector('#zs-modal-primary').addEventListener('click', () => {
    bonus.phase = 'running';
    bonus.timeLeft = bonus.totalTime;
    audio.play('pick');
    closeOverlay(true);
    updateControls();
    updatePlayHud();
    showToast('Pick a flavor, then serve the front customer!', 'info', 2.2);
  });
  requestAnimationFrame(() => modal.querySelector('#zs-modal-primary')?.focus({ preventScroll: true }));
}

function resolveServe(customer, proj) {
  const bonus = state.bonus;
  if (!bonus) return;
  const reward = addCoins(C.serveCoins(save), bonus);
  const mouth = getCustomerMouth(customer);
  burstConfetti(mouth.x, mouth.y, 24);
  burstCoins(mouth.x, mouth.y - 8, 7);
  addFloater(mouth.x, mouth.y - 28, `+${reward}`, '#ffe066', 21);
  addFloater(mouth.x - 6, mouth.y - 56, 'Yum!', '#ffffff', 18);
  audio.play('serve');
  audio.play('coin');
  customer.servedPose = true;
  customer.active = false;
  customer.leaving = true;
  bonus.served += 1;
  bonus.activeIndex += 1;
  proj.dead = true;
  finishProjectile(proj);

  const next = bonus.customers.find((c) => c.orderIndex === bonus.activeIndex && !c.leaving);
  if (bonus.served >= bonus.total) {
    bonus.phase = 'clearing';
    bonus.endTimer = 1.0;
    showToast('Line cleared! Sweet!', 'good', 1.5);
  } else if (next) {
    next.active = true;
    showToast(`${C.FLAVORS[customer.flavor].name} served! Next up: ${C.FLAVORS[next.flavor].name}.`, 'good', 1.7);
  }
  updatePlayHud();
  updateControls();
}

function resolveWrongFlavor(customer, proj) {
  const bonus = state.bonus;
  if (!bonus) return;
  bonus.misses += 1;
  const mouth = getCustomerMouth(customer);
  const wanted = C.FLAVORS[customer.flavor].name;
  burstCrumbs(mouth.x, mouth.y, 8);
  addFloater(mouth.x, mouth.y - 30, `Wants ${wanted}!`, '#fff1d6', 17);
  audio.play('yuck');
  proj.dead = true;
  finishProjectile(proj);
  showToast(`Oops! That customer wants ${wanted.toLowerCase()}.`, 'warn', 1.6);
  updateControls();
}

function updateBonusCustomers(dt) {
  const bonus = state.bonus;
  if (!bonus) return;
  const k = 1 - Math.exp(-9 * dt);
  for (const customer of bonus.customers) {
    if (customer.leaving) {
      customer.pos.x += 190 * dt;
      customer.pos.y -= 70 * dt;
      customer.alpha -= 1.45 * dt;
      continue;
    }
    const target = bonusSlotTarget(customer.orderIndex - bonus.activeIndex);
    customer.pos.x += (target.x - customer.pos.x) * k;
    customer.pos.y += (target.y - customer.pos.y) * k;
    customer.scale += (target.scale - customer.scale) * k;
  }
  bonus.customers = bonus.customers.filter((c) => !(c.leaving && c.alpha <= 0.02));
}

function finishBonus(cleared) {
  const bonus = state.bonus;
  if (!bonus || bonus.finished) return;
  bonus.finished = true;
  bonus.phase = 'done';
  bonus.endTimer = 0;
  state.projectiles = [];
  state.drag = null;
  let timeBonus = 0;
  if (cleared && bonus.served >= bonus.total) {
    timeBonus = addCoins(C.bonusTimeBonus(bonus.timeLeft, save), bonus);
  }
  commitScore();
  updatePlayHud();
  updateControls();
  if (cleared) audio.play('bonus');
  else audio.play('timeUp');

  const stars = C.bonusStars(bonus.served, bonus.total);
  const info = C.bonusRating(bonus.served, bonus.total, cleared);
  const kicker = cleared ? 'Bonus round cleared' : "Time's up";
  const kindName = bonus.kind === 'truck' ? 'ice cream truck' : 'ice cream parlor';
  let extraNote;
  if (cleared) {
    extraNote = `Time bonus: +${timeBonus} coins · ${bonus.coins - timeBonus} coins from ${bonus.served} served customers.`;
  } else if (bonus.served > 0) {
    extraNote = `You keep every coin you earned at the ${kindName}. Clear the whole line next time for a time bonus!`;
  } else {
    extraNote = 'Pick a flavor, drag back and let go. The dotted line shows your arc!';
  }
  openResultOverlay({
    kind: 'bonus',
    kicker,
    title: info.title,
    note: info.note,
    stars,
    stats: [
      ['Customers served', `${bonus.served} / ${bonus.total}`],
      ['Misses', String(bonus.misses)],
      ['Extra coins', `+${formatCoins(bonus.coins)}`],
    ],
    extraNote,
  });
}

/* ------------------------------------------------------------ upgrades */

function upgradeCardsHtml() {
  return C.UPGRADES.map((upgrade) => {
    const level = save.upgrades[upgrade.id] || 0;
    const cost = C.upgradeCost(save, upgrade.id);
    const maxed = cost === null;
    const canBuy = !maxed && save.coins >= cost;
    const pips = Array.from(
      { length: upgrade.max },
      (_, i) => `<span class="zs-up-pip${i < level ? ' is-on' : ''}"></span>`
    ).join('');
    const now = level > 0 ? upgrade.effect(level) : 'Not upgraded yet';
    const next = maxed ? 'Fully upgraded!' : `Next: ${upgrade.effect(level + 1)}`;
    const label = maxed ? 'MAXED' : `Upgrade · ${cost} 🪙`;
    const aria = maxed
      ? `${upgrade.name} is fully upgraded`
      : `Upgrade ${upgrade.name} to level ${level + 1} for ${cost} coins${canBuy ? '' : ' (not enough coins)'}`;
    return `<article class="zs-upgrade-card${maxed ? ' is-maxed' : ''}">
      <div class="zs-up-icon" aria-hidden="true">${upgrade.icon}</div>
      <div class="zs-up-main">
        <div class="zs-up-head"><h3>${esc(upgrade.name)}</h3><span class="zs-up-level">Lv ${level}/${upgrade.max}</span></div>
        <p class="zs-up-blurb">${esc(upgrade.blurb)}</p>
        <div class="zs-up-pips" aria-hidden="true">${pips}</div>
        <p class="zs-up-effect"><span>${esc(now)}</span><span>${esc(next)}</span></p>
      </div>
      <button type="button" class="zs-buy${maxed ? ' is-maxed' : ''}" data-buy="${upgrade.id}" aria-label="${esc(aria)}" ${canBuy ? '' : 'disabled'}>${label}</button>
    </article>`;
  }).join('');
}

function renderUpgradesModal(message = '', focusId = null) {
  const keepScroll = overlay.hidden ? 0 : modal.scrollTop;
  overlay.classList.add('is-wide');
  overlay.classList.remove('is-result');
  modal.innerHTML = `
    <button class="zs-modal-close" id="zs-modal-close" type="button" aria-label="Close upgrades">✕</button>
    <p class="zs-kicker">Zoo shop</p>
    <h2 id="zs-modal-title">Upgrades</h2>
    <p class="zs-modal-lead">Spend your coins on stronger launches, bigger snacks, easier aim and sweeter bonus rounds.</p>
    <div class="zs-shop-balance">
      <span class="zs-shop-coin" aria-hidden="true">🪙</span>
      <strong>${formatCoins(save.coins)}</strong><span>coins</span>
      <span class="zs-shop-msg" id="zs-shop-msg" role="status">${esc(message)}</span>
    </div>
    <div class="zs-upgrade-list" id="zs-upgrade-list">${upgradeCardsHtml()}</div>
    <div class="zs-modal-actions">
      <button class="zs-primary" id="zs-modal-primary" type="button">Back to the zoo</button>
    </div>`;
  overlay.hidden = false;
  state.overlay = 'upgrades';
  state.overlayClosable = true;
  modal.scrollTop = keepScroll;

  modal.querySelector('#zs-modal-close').addEventListener('click', () => closeOverlay());
  modal.querySelector('#zs-modal-primary').addEventListener('click', () => closeOverlay());
  modal.querySelector('#zs-upgrade-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-buy]');
    if (button && !button.disabled) buyUpgrade(button.dataset.buy);
  });

  requestAnimationFrame(() => {
    const target = focusId ? modal.querySelector(`[data-buy="${focusId}"]`) : modal.querySelector('.zs-buy:not(:disabled)');
    (target && !target.disabled ? target : modal.querySelector('#zs-modal-primary'))?.focus({ preventScroll: true });
  });
}

function openUpgrades() {
  if (state.overlay) return;
  audio.unlock();
  audio.play('click');
  renderUpgradesModal('');
}

function buyUpgrade(id) {
  if (state.overlay !== 'upgrades') return;
  const upgrade = C.UPGRADE_BY_ID[id];
  const cost = C.upgradeCost(save, id);
  if (!upgrade || cost === null || save.coins < cost) return;
  save.coins -= cost;
  save.upgrades[id] = (save.upgrades[id] || 0) + 1;
  persist();
  syncTopbar();
  pulseCoins();
  audio.play('upgrade');
  renderUpgradesModal(`${upgrade.icon} ${upgrade.name} is now level ${save.upgrades[id]}!`, id);
}

/* ------------------------------------------------------------- rendering */

function buildGuideDots(pouch, vx, vy, fraction, floorY) {
  let x = pouch.x;
  let y = pouch.y;
  let ux = vx;
  let uy = vy;
  const dt = 1 / 60;
  const pts = [{ x, y, t: 0 }];
  for (let i = 0; i < 230; i += 1) {
    x += ux * dt;
    y += uy * dt;
    uy += C.GRAVITY * dt;
    const t = (i + 1) * dt;
    pts.push({ x, y, t });
    if (y >= floorY || x > state.world.w + 60 || x < -60) break;
  }
  const fullTime = pts[pts.length - 1].t;
  const endTime = fullTime * fraction;
  const dots = [];
  let next = 0.025;
  let last = pts[0];
  for (const point of pts) {
    if (point.t > endTime) break;
    last = point;
    if (point.t >= next) {
      dots.push({ x: point.x, y: point.y });
      next = point.t + 0.058;
    }
  }
  dots.push({ x: last.x, y: last.y, end: true });
  return dots;
}

function drawDottedPath(ctx2, points, options = {}) {
  const { alpha = 1, color = '#fff7d6', width = 3.8, showEnd = false, pulse = 0 } = options;
  if (!points || points.length < 2) return;
  ctx2.save();
  ctx2.globalAlpha = alpha;
  ctx2.lineCap = 'round';
  const stride = Math.max(1, Math.floor(points.length / 34));
  for (let i = 0; i < points.length; i += stride) {
    const point = points[i];
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    ctx2.beginPath();
    ctx2.arc(point.x, point.y, width * 0.82, 0, TAU);
    ctx2.fillStyle = color;
    ctx2.fill();
    ctx2.strokeStyle = 'rgba(32, 49, 43, 0.78)';
    ctx2.lineWidth = 1.8;
    ctx2.stroke();
  }
  if (showEnd) {
    const last = points[points.length - 1];
    ctx2.beginPath();
    ctx2.arc(last.x, last.y, 5.6 + pulse, 0, TAU);
    ctx2.fillStyle = '#ffe066';
    ctx2.fill();
    ctx2.strokeStyle = INK;
    ctx2.lineWidth = 2.4;
    ctx2.stroke();
    ctx2.beginPath();
    ctx2.arc(last.x, last.y, 10 + pulse * 1.8, 0, TAU);
    ctx2.strokeStyle = 'rgba(255, 224, 102, 0.9)';
    ctx2.lineWidth = 2.2;
    ctx2.stroke();
  }
  ctx2.restore();
}

function drawTrail(ctx2, trail) {
  if (!trail || !trail.points || trail.life <= 0) return;
  const alpha = Math.min(1, trail.life / 0.95);
  drawDottedPath(ctx2, trail.points, { alpha, color: '#fff3b0', width: 3.4, showEnd: true, pulse: 0 });
}

function drawMouthRing(ctx2, x, y, radius, color, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  ctx2.save();
  ctx2.beginPath();
  ctx2.arc(x, y, radius * (0.86 + pulse * 0.06), 0, TAU);
  ctx2.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx2.lineWidth = 6;
  ctx2.stroke();
  ctx2.strokeStyle = color;
  ctx2.lineWidth = 3.2;
  ctx2.setLineDash([7, 5]);
  ctx2.lineDashOffset = -t * 18;
  ctx2.stroke();
  ctx2.restore();
}

function drawPullHint(ctx2, sling, t) {
  const pulse = 0.65 + 0.35 * Math.sin(t * 5);
  ctx2.save();
  ctx2.globalAlpha = pulse;
  ctx2.strokeStyle = INK;
  ctx2.lineWidth = 6;
  ctx2.lineCap = 'round';
  const from = { x: sling.restX + 44, y: sling.baseY - 108 };
  const to = { x: sling.restX - 58, y: sling.baseY - 6 };
  ctx2.beginPath();
  ctx2.moveTo(from.x, from.y);
  ctx2.quadraticCurveTo(from.x + 4, from.y + 48, to.x, to.y);
  ctx2.stroke();
  ctx2.strokeStyle = '#ffe066';
  ctx2.lineWidth = 3.4;
  ctx2.setLineDash([7, 6]);
  ctx2.stroke();
  ctx2.setLineDash([]);
  /* Arrowhead pointing down-left, the way to pull back. */
  ctx2.beginPath();
  ctx2.moveTo(to.x - 16, to.y - 2);
  ctx2.lineTo(to.x + 4, to.y - 12);
  ctx2.lineTo(to.x + 2, to.y + 10);
  ctx2.closePath();
  ctx2.fillStyle = '#ffe066';
  ctx2.fill();
  ctx2.strokeStyle = INK;
  ctx2.lineWidth = 2.6;
  ctx2.stroke();
  ctx2.restore();
}

function drawEffects(ctx2) {
  for (const p of state.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    ctx2.save();
    ctx2.globalAlpha = Math.min(1, alpha * 1.8);
    ctx2.translate(p.x, p.y);
    ctx2.rotate(p.rot);
    if (p.type === 'heart') {
      heart(ctx2, 0, 0, p.size);
      ctx2.fillStyle = p.color;
      ctx2.fill();
      ctx2.strokeStyle = INK;
      ctx2.lineWidth = 2.2;
      ctx2.stroke();
    } else if (p.type === 'star') {
      star(ctx2, 0, 0, p.size, p.size * 0.46, 5);
      ctx2.fillStyle = p.color;
      ctx2.fill();
      ctx2.strokeStyle = INK;
      ctx2.lineWidth = 2;
      ctx2.stroke();
    } else if (p.type === 'confetti') {
      ctx2.fillStyle = p.color;
      ctx2.strokeStyle = INK;
      ctx2.lineWidth = 1.8;
      ctx2.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
      ctx2.strokeRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
    } else {
      ctx2.beginPath();
      ctx2.arc(0, 0, p.size, 0, TAU);
      ctx2.fillStyle = p.color;
      ctx2.fill();
      ctx2.strokeStyle = 'rgba(32,49,43,0.55)';
      ctx2.lineWidth = 1.6;
      ctx2.stroke();
    }
    ctx2.restore();
  }
  for (const f of state.floaters) {
    const alpha = clamp(f.life / 0.35, 0, 1);
    ctx2.save();
    ctx2.globalAlpha = alpha;
    ctx2.font = `900 ${f.size}px Inter, system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    ctx2.lineJoin = 'round';
    ctx2.strokeStyle = INK;
    ctx2.lineWidth = 5.5;
    ctx2.strokeText(f.text, f.x, f.y);
    ctx2.fillStyle = f.color;
    ctx2.fillText(f.text, f.x, f.y);
    ctx2.restore();
  }
}

function heart(ctx2, x, y, size) {
  ctx2.beginPath();
  ctx2.moveTo(x, y + size * 0.85);
  ctx2.bezierCurveTo(x - size * 1.35, y + size * 0.05, x - size * 0.85, y - size * 0.95, x, y - size * 0.25);
  ctx2.bezierCurveTo(x + size * 0.85, y - size * 0.95, x + size * 1.35, y + size * 0.05, x, y + size * 0.85);
  ctx2.closePath();
}

function star(ctx2, cx, cy, outer, inner, points) {
  ctx2.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx2.moveTo(x, y);
    else ctx2.lineTo(x, y);
  }
  ctx2.closePath();
}

function renderHabitat(t) {
  const hab = state.habitat;
  const { w, h } = state.world;
  const sling = hab.sling;
  const catchScale = tuning().catchScale;
  drawHabitatBackdrop(ctx, hab.zone.id, w, h, t);

  for (let i = hab.animals.length - 1; i >= 0; i -= 1) {
    const animal = hab.animals[i];
    drawPerch(ctx, hab.zone.id, animal.pos, i, animal.scale);
  }
  for (let i = hab.animals.length - 1; i >= 0; i -= 1) {
    drawAnimal(ctx, hab.animals[i], t);
  }

  const selected = hab.selectedFood;
  if (selected && canShoot()) {
    for (const animal of hab.animals) {
      if (animal.fed || animal.data.food !== selected) continue;
      const mouth = getAnimalMouth(animal);
      drawMouthRing(ctx, mouth.x, mouth.y, 28 * animal.scale * catchScale, C.FOODS[animal.data.food].color, t);
    }
  }

  let pouch = { x: sling.restX, y: sling.restY };
  let pull = null;
  const dragging = Boolean(state.drag) && canShootForDrag();
  if (dragging) {
    pull = computePull(state.drag);
    pouch = pull.pouch;
  }
  const loaded = selected && !hab.pending && (!state.projectiles.length || dragging) ? selected : null;
  drawSlingshot(ctx, sling.restX, sling.baseY, pouch.x, pouch.y, {
    loaded: dragging ? null : loaded,
    pulled: dragging,
    t,
    band: '#c8455f',
  });
  if (dragging && loaded) drawFood(ctx, loaded, pouch.x, pouch.y, 26, 0);

  drawTrail(ctx, hab.trail);
  for (const proj of state.projectiles) {
    drawDottedPath(ctx, proj.path, { alpha: 1, color: '#fff3b0', width: 3.2 });
    drawFood(ctx, proj.food, proj.x, proj.y, 27, proj.age * 7);
  }

  if (dragging && pull && pull.valid) {
    const dots = buildGuideDots(pouch, pull.vx, pull.vy, tuning().guide, sling.floorY);
    drawDottedPath(ctx, dots, { alpha: 0.96, color: '#ffffff', width: 4, showEnd: true, pulse: Math.sin(t * 6) * 1.4 });
  }

  if (!dragging && !hab.trail && selected && canShoot()) drawPullHint(ctx, sling, t);

  const narrow = narrowFactor();
  const bubbleLift = [0, 64, 18];
  const bubbleFit = 1 - 0.2 * narrow;
  /* Small world scales (short landscape screens) need larger bubbles so the
     snack names stay easy to read on a phone. */
  const bubbleBoost = clamp(0.8 / state.world.scale, 1, 1.6);
  hab.animals.forEach((animal, index) => {
    const bubble = getBubblePos(animal);
    bubble.y -= narrow * bubbleLift[index];
    if (animal.fed) {
      drawSpeechBubble(ctx, bubble.x, bubble.y, 'Yum!', animal.data.food, {
        fed: true,
        scale: 1.05 * bubbleFit * bubbleBoost,
      });
    } else {
      const food = C.FOODS[animal.data.food];
      const matches = selected === animal.data.food;
      drawSpeechBubble(ctx, bubble.x, bubble.y, food.name, animal.data.food, {
        tone: '#ffffff',
        color: matches ? '#2f9e44' : food.color,
        scale: (matches ? 1.1 : 1.04) * bubbleFit * bubbleBoost,
      });
    }
  });
  drawEffects(ctx);
}

function canShootForDrag() {
  /* canShoot() returns false while dragging, so check the round directly. */
  if (state.overlay) return false;
  if (state.screen === 'habitat' && state.habitat) {
    const hab = state.habitat;
    return Boolean(!hab.pending && hab.throws < tuning().snacks && !hab.animals.every((a) => a.fed));
  }
  if (state.screen === 'bonus' && state.bonus) {
    return state.bonus.phase === 'running';
  }
  return false;
}

function renderBonus(t) {
  const bonus = state.bonus;
  const { w, h } = state.world;
  const sling = bonus.sling;
  drawBonusBackdrop(ctx, bonus.kind, w, h, t);

  const sorted = [...bonus.customers].sort((a, b) => a.scale - b.scale);
  for (const customer of sorted) drawCustomer(ctx, customer, t);

  const active = bonus.customers.find((c) => c.orderIndex === bonus.activeIndex && !c.leaving);
  const selected = bonus.selectedFlavor;
  const catchScale = tuning().catchScale;
  if (active && selected && canShootForDrag()) {
    const mouth = getCustomerMouth(active);
    drawMouthRing(ctx, mouth.x, mouth.y, 28 * active.scale * catchScale, C.FLAVORS[active.flavor].color, t);
  }

  let pouch = { x: sling.restX, y: sling.restY };
  let pull = null;
  const dragging = Boolean(state.drag) && canShootForDrag();
  if (dragging) {
    pull = computePull(state.drag);
    pouch = pull.pouch;
  }
  const loaded = selected && bonus.phase === 'running' && (!state.projectiles.length || dragging) ? selected : null;
  drawSlingshot(ctx, sling.restX, sling.baseY, pouch.x, pouch.y, {
    loaded: null,
    pulled: dragging,
    t,
    band: '#ff7fa3',
    cart: true,
  });
  if (loaded) drawScoop(ctx, loaded, pouch.x, pouch.y, 29, 0);

  drawTrail(ctx, bonus.trail);
  for (const proj of state.projectiles) {
    drawDottedPath(ctx, proj.path, { alpha: 1, color: '#fff3b0', width: 3.2 });
    drawScoop(ctx, proj.food, proj.x, proj.y, 28, proj.age * 7);
  }

  if (dragging && pull && pull.valid) {
    const dots = buildGuideDots(pouch, pull.vx, pull.vy, tuning().guide, sling.floorY + 20);
    drawDottedPath(ctx, dots, { alpha: 0.96, color: '#ffffff', width: 4, showEnd: true, pulse: Math.sin(t * 6) * 1.4 });
  }

  if (!dragging && !bonus.trail && selected && bonus.phase === 'running') drawPullHint(ctx, sling, t);

  /* Speech bubbles: the front customer asks aloud, the rest wait with icons. */
  const bubbleBoost = clamp(0.8 / state.world.scale, 1, 1.6);
  for (const customer of bonus.customers) {
    if (customer.leaving) continue;
    const flavor = C.FLAVORS[customer.flavor];
    const isActive = customer.orderIndex === bonus.activeIndex;
    const bx = clamp(customer.pos.x - 2 * customer.scale, 58, Math.max(58, w - 58));
    const by = customer.pos.y - 160 * customer.scale;
    if (isActive) {
      drawSpeechBubble(ctx, bx, by, `${flavor.name}!`, null, {
        tone: '#ffffff',
        color: flavor.color,
        scale: 1.08 * bubbleBoost,
        scoopFlavor: customer.flavor,
      });
    } else {
      drawSpeechBubble(ctx, bx, by - 4, flavor.name, null, {
        tone: flavor.light,
        color: flavor.color,
        scale: 0.9 * bubbleBoost,
        iconOnly: true,
        dim: true,
        scoopFlavor: customer.flavor,
      });
    }
  }
  drawEffects(ctx);
}

function draw(t) {
  const { scale, dpr, w, h } = state.world;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (state.screen === 'habitat' && state.habitat) renderHabitat(t);
  else if (state.screen === 'bonus' && state.bonus) renderBonus(t);
}

/* ----------------------------------------------------------- main update */

function update(dt) {
  updateToast();
  if (state.screen === 'map') return;
  updateEffects(dt);

  if (state.screen === 'habitat' && state.habitat) {
    const hab = state.habitat;
    for (const animal of hab.animals) {
      if (animal.happy > 0) animal.happy = Math.max(0, animal.happy - dt);
      if (animal.yuck > 0) animal.yuck = Math.max(0, animal.yuck - dt);
    }
    if (hab.trail) {
      hab.trail.life -= dt;
      if (hab.trail.life <= 0) hab.trail = null;
    }
    updateProjectile(dt);
    if (hab.endTimer > 0 && !state.overlay) {
      hab.endTimer -= dt;
      if (hab.endTimer <= 0 && !hab.finished) {
        hab.endTimer = 0;
        finishHabitat(hab.completed);
      }
    }
  } else if (state.screen === 'bonus' && state.bonus) {
    const bonus = state.bonus;
    if (bonus.trail) {
      bonus.trail.life -= dt;
      if (bonus.trail.life <= 0) bonus.trail = null;
    }
    updateBonusCustomers(dt);
    updateProjectile(dt);
    if (bonus.phase === 'running') {
      bonus.timeLeft = Math.max(0, bonus.timeLeft - dt);
      updatePlayHud();
      if (bonus.timeLeft <= 0) {
        finishBonus(false);
      }
    } else if (bonus.phase === 'clearing') {
      if (bonus.endTimer > 0) {
        bonus.endTimer -= dt;
        if (bonus.endTimer <= 0 && !state.overlay && !bonus.finished) {
          bonus.endTimer = 0;
          finishBonus(true);
        }
      }
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (state.screen === 'map') {
    updateToast();
    return;
  }
  update(dt);
  draw(now / 1000);
}

/* --------------------------------------------------------------- events */

function handleLeaveHabitat() {
  const hab = state.habitat;
  if (hab && hab.pending && !hab.finished && !state.overlay) {
    finishHabitat(hab.completed);
    return;
  }
  goMap({ spawn: Boolean(hab && hab.finished && hab.completed) });
}

function bindEvents() {
  zoneGrid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-zone]');
    if (button) enterZone(button.dataset.zone);
  });

  backBtn.addEventListener('click', handleLeaveHabitat);
  upgradesBtn.addEventListener('click', openUpgrades);
  muteBtn.addEventListener('click', () => {
    const next = !audio.isMuted();
    audio.setMuted(next);
    writeMuted(next);
    syncTopbar();
    if (!next) audio.play('pick');
  });
  if (typeof document.documentElement.requestFullscreen === 'function') {
    fullscreenBtn.hidden = false;
    fullscreenBtn.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await app.requestFullscreen();
      } catch (error) {
        /* Fullscreen was refused or is unavailable; the game keeps playing. */
      }
      resizeCanvas();
    });
    document.addEventListener('fullscreenchange', () => {
      const on = Boolean(document.fullscreenElement);
      fullscreenBtn.textContent = on ? '🗗' : '⛶';
      fullscreenBtn.setAttribute('aria-label', on ? 'Exit full screen' : 'Play in full screen');
      fullscreenBtn.title = on ? 'Exit full screen' : 'Play in full screen';
      requestAnimationFrame(resizeCanvas);
    });
  } else {
    fullscreenBtn.hidden = true;
  }

  choiceRow.addEventListener('click', (event) => {
    const button = event.target.closest('[data-choice]');
    if (!button || button.disabled) return;
    chooseOption(button.dataset.choice);
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (state.screen === 'map' || state.overlay) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const choice = getSelected();
    if (!choice) {
      promptPick();
      return;
    }
    if (!canShoot()) return;
    event.preventDefault();
    audio.unlock();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      /* fine without pointer capture */
    }
    const point = eventWorld(event);
    state.drag = { pointerId: event.pointerId, start: point, cur: point };
    audio.play('stretch');
    updateControls();
  });

  canvas.addEventListener('pointermove', (event) => {
    const drag = state.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    drag.cur = eventWorld(event);
  });

  canvas.addEventListener('pointerup', (event) => finishDrag(event, false));
  canvas.addEventListener('pointercancel', (event) => finishDrag(event, true));
  canvas.addEventListener('lostpointercapture', () => {
    if (state.drag) {
      state.drag = null;
      updateControls();
    }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('blur', () => {
    if (state.drag) {
      state.drag = null;
      updateControls();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.drag) {
      state.drag = null;
      updateControls();
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && state.overlay && state.overlayClosable) {
      event.preventDefault();
      closeOverlay();
    }
  });

  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => resizeCanvas());
    observer.observe(viewport);
  }
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));
}

/* ----------------------------------------------------------------- boot */

buildMap();
bindEvents();
syncScreens();
renderMap();
updatePlayHud();
updateControls();
lastFrame = performance.now();
resizeCanvas();
requestAnimationFrame(frame);

/* Small read-only peek for debugging in the console. */
window.zooSling = {
  get state() {
    return state;
  },
  get save() {
    return save;
  },
};
