/* Foos — screen flow, world, battles, menus, saves and input. */

import {
  GAME_ID,
  SAVE_KEY,
  SPECIES,
  SPECIES_ORDER,
  MOVES,
  ITEMS,
  SHOP_STOCK,
  TYPE_INFO,
  PARTY_MAX,
  STARTERS,
  ZONES,
  WARDENS,
  HEARTHMERE,
} from './content.js';
import {
  createFoos,
  speciesOf,
  statsOf,
  xpToNext,
  movesFor,
  createBattle,
  catchChance,
  effectivenessLabel,
  newGameState,
  normaliseState,
  chooseStarter,
  registerSeen,
  caughtCount,
  addCaughtFoo,
  recordBattleWin,
  restParty,
  blackout,
  buyItem,
  partyToRoost,
  roostToParty,
  wardenPosition,
  isWalkableTile,
  playerUseMove,
  playerSwap,
  playerUseItem,
  playerThrowJar,
  playerRun,
  clamp,
} from './logic.js';
import { spriteSVG, personSprite, creatureSprite } from './sprites.js';
import {
  VIEW_W,
  VIEW_H,
  TILE,
  drawWorldScene,
  drawBattleScene,
  drawTitleScene,
  tileChar,
} from './art.js';
import { createAudio } from './audio.js';
import { readMuted, writeMuted } from '../../utils/audio-prefs.js';
import { submitScore } from '../../utils/scores.js';
import { prefersReducedMotion } from '../../utils/motion.js';

const esc = (text) =>
  String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const audio = createAudio(readMuted('foosMuted'));
const DIR_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};
const FACING_DELTA = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

let state = null;
let mode = 'title';
let modal = null;
let battle = null;
let battleMeta = null;
let battleFx = {};
let command = { screen: 'root' };
let titleSave = null;
let lastRecorded = -1;

let heldDirs = [];
let heldKeys = new Set();
let touchDir = null;
let battleInputLockUntil = 0;
let moveCooldown = 0;
let stepTimer = 0;
let grassSteps = 0;
let lastNearbyKey = '';
let toastTimer = 0;
let lastFrame = 0;

let canvas;
let ctx;
let viewEl;
let buffer;
let bctx;

const refs = {};

function $(id) {
  return document.getElementById(id);
}

/* ------------------------------------------------------------- storage */

function readSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.starterChosen !== true) return null;
    const clean = normaliseState(parsed);
    return clean.starterChosen ? clean : null;
  } catch (error) {
    return null;
  }
}

function saveGame() {
  if (!state) return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (error) {
    /* Storage can be blocked; the game still plays. */
  }
}

function recordProgress(force = false) {
  if (!state) return;
  const count = caughtCount(state);
  if (count > 0 && (force || count !== lastRecorded)) {
    lastRecorded = count;
    submitScore(GAME_ID, count);
  }
}

function mapFor(id) {
  if (id === 'hearthmere') return HEARTHMERE;
  return ZONES[id];
}

function mapName(id) {
  return mapFor(id)?.name || id;
}

/* --------------------------------------------------------------- modes */

function setMode(next) {
  mode = next;
  refs.app.dataset.mode = next;
  refs.title.hidden = next !== 'title';
  refs.worldHud.hidden = next !== 'world';
  refs.battleHud.hidden = next !== 'battle';
  refs.battlePanel.hidden = next !== 'battle';
  refs.touch.hidden = next !== 'world';
  if (next !== 'world') lastNearbyKey = '';
}

function focusApp() {
  try {
    refs.app.focus({ preventScroll: true });
  } catch (error) {
    /* ignore */
  }
}

/* --------------------------------------------------------------- modal */

function openModal(options) {
  modal = {
    dismissible: true,
    actions: [],
    className: '',
    kicker: '',
    title: '',
    html: '',
    ...options,
  };
  renderModal();
  refs.overlay.hidden = false;
  refs.app.classList.add('fo-modal-open');
  try {
    const rect = refs.app.getBoundingClientRect();
    const topMargin = rect.height + 72 <= window.innerHeight ? 72 : 0;
    if (rect.top < topMargin || rect.bottom > window.innerHeight - 6) {
      window.scrollTo(0, Math.max(0, window.scrollY + rect.top - topMargin));
    }
  } catch (error) {
    /* Scrolling is a nicety. */
  }
}

function closeModal() {
  if (!modal) return;
  const closing = modal;
  modal = null;
  refs.overlay.hidden = true;
  refs.app.classList.remove('fo-modal-open');
  refs.modal.innerHTML = '';
  refs.modal.className = 'fo-modal';
  closing.onClose?.();
  if (mode === 'world' && state) {
    updateWorldHud();
    updateNearby(true);
    saveGame();
  }
  if (!modal && mode !== 'title') focusApp();
}

function renderModal() {
  if (!modal) return;
  const m = modal;
  refs.modal.className = `fo-modal ${m.className || ''}`.trim();
  refs.modal.innerHTML = `
    <div class="fo-modal-head">
      <div>
        ${m.kicker ? `<p class="fo-modal-kicker">${m.kicker}</p>` : ''}
        <h2 id="fo-modal-title">${m.title}</h2>
      </div>
      ${m.dismissible ? '<button type="button" class="fo-modal-x" data-modal-x aria-label="Close">×</button>' : ''}
    </div>
    <div class="fo-modal-body">${m.html || ''}</div>
    ${m.actions?.length ? '<div class="fo-modal-actions"></div>' : ''}
  `;
  m.onMount?.(refs.modal);

  const xBtn = refs.modal.querySelector('[data-modal-x]');
  if (xBtn) xBtn.addEventListener('click', () => { audio.sfx('cancel'); closeModal(); });

  const actionWrap = refs.modal.querySelector('.fo-modal-actions');
  if (actionWrap) {
    m.actions.forEach((action) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `fo-btn ${action.kind === 'primary' ? 'fo-btn-primary' : action.kind === 'danger' ? 'fo-btn-danger' : action.kind === 'ghost' ? 'fo-btn-ghost' : ''}`.trim();
      btn.textContent = action.label;
      const disabled = typeof action.disabled === 'function' ? action.disabled() : action.disabled;
      btn.disabled = Boolean(disabled);
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        audio.sfx(action.kind === 'danger' ? 'cancel' : 'confirm');
        const before = modal;
        const result = action.onClick?.();
        if (result === false) return;
        if (action.close !== false && modal === before && modal) closeModal();
      });
      actionWrap.append(btn);
    });
  }

  const focusTarget = refs.modal.querySelector('.fo-modal-body button:not(:disabled), .fo-modal-actions button:not(:disabled), .fo-modal-x');
  if (focusTarget) {
    try { focusTarget.focus({ preventScroll: true }); } catch (error) { /* ignore */ }
  }
}

function dialog({ title, kicker = '', html, actions = [{ label: 'Close' }], dismissible = true, className = '', onClose }) {
  openModal({ title, kicker, html: `<div class="fo-prose">${html}</div>`, actions, dismissible, className, onClose });
}

/* ------------------------------------------------------------- helpers */

function typeBadge(type) {
  return `<span class="fo-type fo-type-${type}">${esc(TYPE_INFO[type]?.name || type)}</span>`;
}

function currentMap() {
  return mapFor(state.map);
}

function mapEntities(mapId) {
  const map = mapFor(mapId);
  const list = [];
  for (const obj of map.objects || []) list.push({ ...obj, map: mapId });
  for (const npc of map.npcs || []) list.push({ ...npc, map: mapId });
  for (const warden of Object.values(WARDENS)) {
    if (warden.map !== mapId) continue;
    const pos = wardenPosition(warden, state);
    list.push({
      id: warden.id,
      kind: 'warden',
      wardenId: warden.id,
      name: warden.name,
      palette: warden.palette,
      facing: 'down',
      x: pos.x,
      y: pos.y,
      map: mapId,
    });
  }
  return list;
}

function entityAt(x, y, ignoreWardens = false) {
  return mapEntities(state.map).find((ent) => {
    if (ignoreWardens && ent.kind === 'warden') return false;
    return ent.x === x && ent.y === y;
  });
}

function findNearby() {
  if (!state) return null;
  const list = mapEntities(state.map).filter(
    (ent) => Math.abs(ent.x - state.x) + Math.abs(ent.y - state.y) === 1
  );
  if (!list.length) return null;
  const [dx, dy] = FACING_DELTA[state.facing] || [0, 1];
  return list.find((ent) => ent.x === state.x + dx && ent.y === state.y + dy) || list[0];
}

function interactLabel(ent) {
  if (!ent) return '';
  if (ent.kind === 'warden') {
    const warden = WARDENS[ent.wardenId];
    return state.flags[warden.flag] ? `Talk to ${warden.name}` : `Challenge ${warden.name}`;
  }
  if (ent.kind === 'elder') return 'Talk to Elder Wren';
  if (ent.kind === 'merchant') return 'Shop with Merchant Pim';
  if (ent.kind === 'shrine' || ent.kind === 'waystone') return `Rest at ${ent.name}`;
  if (ent.kind === 'sign') return `Read the ${ent.name}`;
  if (ent.kind === 'beacon') return 'Touch the Beacon';
  return 'Look closer';
}

function updateNearby(force = false) {
  if (mode !== 'world' || !state) {
    refs.nearby.hidden = true;
    return;
  }
  const ent = modal ? null : findNearby();
  const label = ent ? interactLabel(ent) : '';
  if (!force && label === lastNearbyKey) return;
  lastNearbyKey = label;
  if (!label) {
    refs.nearby.hidden = true;
    refs.nearby.innerHTML = '';
    return;
  }
  refs.nearby.hidden = false;
  refs.nearby.innerHTML = `<kbd class="fo-key-desktop">Enter</kbd><span class="fo-key-touch">A</span><span>${esc(label)}</span>`;
}

function objectiveText() {
  if (!state.starterChosen) return 'Talk to Elder Wren at the Hearthmere shrine.';
  if (!state.flags.rowan) return "Cross Mosswild Path and earn Warden Rowan's stamp.";
  if (!state.flags.luma) return 'Find Warden Luma at the far side of Mistmere Marsh.';
  if (!state.flags.errol) return 'Climb Cinder Peak and face Warden Errol.';
  if (!state.flags.gloamDefeated) return 'Enter the beacon on Cinder Peak and face the Gloam.';
  if (caughtCount(state) < SPECIES_ORDER.length) {
    return `The valley is safe. Fill your Journal (${caughtCount(state)}/${SPECIES_ORDER.length}).`;
  }
  return 'Journal complete! The valley is safe and bright.';
}

function updateWorldHud() {
  if (!state) return;
  const map = currentMap();
  refs.loc.textContent = map.name;
  refs.loc.title = map.name;
  const lead = state.party[0];
  const leadLine = lead
    ? `${speciesOf(lead).name} Lv ${lead.level} · ${lead.hp}/${statsOf(lead).maxHp} HP`
    : 'No Foo yet';
  refs.objective.innerHTML = `
    <span class="fo-objective-label">Quest</span>
    <span class="fo-objective-text">${esc(objectiveText())}</span>
    <span class="fo-objective-sub">${esc(leadLine)} · ${state.coins} coins · ${caughtCount(state)}/${SPECIES_ORDER.length} caught</span>
  `;
  updateNearby(true);
}

function showToast(text, ms = 2200) {
  refs.toast.textContent = text;
  refs.toast.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    refs.toast.classList.remove('is-visible');
  }, ms);
}

function syncMuteButton() {
  const muted = audio.isMuted();
  refs.mute.textContent = muted ? '🔇' : '🔊';
  refs.mute.setAttribute('aria-pressed', String(muted));
  refs.mute.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
}

/* --------------------------------------------------------------- title */

function refreshTitle() {
  titleSave = readSave();
  refs.continueBtn.hidden = !titleSave;
  if (titleSave) {
    refs.continueBtn.textContent = 'Continue';
    refs.titleSave.textContent = `${mapName(titleSave.map)} · ${caughtCount(titleSave)} of ${SPECIES_ORDER.length} Foos caught · ${titleSave.coins} coins`;
  } else {
    refs.titleSave.textContent = 'A short monster-catching saga. Your journey saves in this browser.';
  }
}

function goTitle() {
  audio.setScene('title');
  setMode('title');
  refreshTitle();
  refs.title.hidden = false;
  updateTitleSong();
}

function updateTitleSong() {
  /* The synth starts after the first tap or key press. */
  if (mode === 'title') audio.setScene('title');
}

function startNewGame() {
  closeModal();
  state = newGameState();
  lastRecorded = -1;
  saveGame();
  audio.sfx('confirm');
  enterWorld();
  openModal({
    title: 'Hearthmere',
    kicker: 'Chapter One · The Dimming',
    className: 'fo-modal-intro',
    html: `<div class="fo-prose">
      <p>The beacon above the valley has gone dark. A cold shadow called <b>the Gloam</b> sits on Cinder Peak and drinks the light.</p>
      <p>You came to Hearthmere to help. Find <b>Elder Wren</b> by the shrine in the middle of the village. The Elder keeps three young Foos who are ready to travel with a kind trainer.</p>
      <p class="fo-prose-tip">Walk with the arrow keys or WASD. Press <b>Enter</b> or <b>A</b> near someone to talk.</p>
    </div>`,
    actions: [{ label: 'Look around', kind: 'primary' }],
  });
}

function continueGame() {
  const saved = readSave();
  if (!saved) {
    refreshTitle();
    return;
  }
  closeModal();
  state = saved;
  lastRecorded = -1;
  audio.sfx('confirm');
  enterWorld();
  recordProgress(true);
  showToast(`Welcome back to ${mapName(state.map)}.`, 2400);
}

function enterWorld() {
  if (!state) return;
  battle = null;
  battleMeta = null;
  modal = null;
  refs.overlay.hidden = true;
  refs.modal.innerHTML = '';
  heldDirs = [];
  heldKeys.clear();
  touchDir = null;
  moveCooldown = 0;
  stepTimer = 0;
  grassSteps = 0;
  setMode('world');
  audio.setScene('world');
  updateWorldHud();
  saveGame();
  if (!modal) focusApp();
}

/* --------------------------------------------------------------- input */

function isControlTarget(target) {
  return Boolean(target && target.closest && target.closest('button, a, input, select, textarea'));
}

function heldDirection() {
  if (touchDir) return touchDir;
  for (let i = heldDirs.length - 1; i >= 0; i -= 1) {
    if (heldKeys.has(heldDirs[i])) return heldDirs[i];
  }
  return null;
}

function attemptMove(dir) {
  if (!state || mode !== 'world' || modal) return;
  state.facing = dir;
  const [dx, dy] = FACING_DELTA[dir];
  const nx = state.x + dx;
  const ny = state.y + dy;
  const map = currentMap();
  const tile = map.rows[ny]?.[nx];
  if (tile == null || !isWalkableTile(tile) || entityAt(nx, ny)) {
    state.bob = 0;
    moveCooldown = 150;
    audio.sfx('bump');
    updateNearby(true);
    return;
  }
  const warp = map.warps?.[`${nx},${ny}`];
  if (warp && !state.starterChosen) {
    moveCooldown = 180;
    audio.sfx('bump');
    showToast('Elder Wren asked to see you first.', 2200);
    updateNearby(true);
    return;
  }

  state.x = nx;
  state.y = ny;
  state.steps = (state.steps || 0) + 1;
  stepTimer = 120;
  state.bob = 1;
  moveCooldown = 122;
  audio.sfx('move');

  if (warp) {
    changeMap(warp);
    return;
  }

  updateNearby();

  if (tile === ',') {
    grassSteps += 1;
    if (grassSteps >= 2 && Math.random() < 0.14) {
      grassSteps = 0;
      startWildEncounter(map);
      return;
    }
  } else {
    grassSteps = 0;
  }
}

function changeMap(warp) {
  state.map = warp.to;
  state.x = warp.x;
  state.y = warp.y;
  state.facing = warp.facing || 'down';
  state.bob = 0;
  grassSteps = 0;
  stepTimer = 0;
  updateWorldHud();
  saveGame();
  showToast(mapName(state.map), 1600);
  updateNearby(true);
}

function interact() {
  if (!state || mode !== 'world' || modal) return;
  const ent = findNearby();
  if (!ent) return;
  if (ent.kind === 'elder') {
    audio.sfx('select');
    if (!state.starterChosen) {
      openModal({
        title: 'Elder Wren',
        kicker: 'Hearthmere',
        html: `<div class="fo-prose">
          <p>“You came! Good. The beacon is dark, and the Gloam grows bolder every night.”</p>
          <p>“Three young Foos have been waiting for a trainer with a warm heart. Cindkit, Dewfin and Mossprig. Pick the one who calls to you.”</p>
          <p class="fo-prose-tip">Foos grow with every battle. Wild Foos can join you too, if you weaken them and throw a Lumen Jar.</p>
        </div>`,
        actions: [
          { label: 'Meet the Foos', kind: 'primary', onClick: () => { openStarterPicker(); return false; } },
          { label: 'Not yet' },
        ],
      });
    } else {
      dialog({
        title: 'Elder Wren',
        kicker: 'Hearthmere',
        html: `<p>“${esc(objectiveText())}”</p><p>“Rest at the shrine whenever your Foos are tired. The waystones in the wild do the same.”</p>`,
      });
    }
    return;
  }
  if (ent.kind === 'merchant') {
    audio.sfx('select');
    openShop();
    return;
  }
  if (ent.kind === 'shrine' || ent.kind === 'waystone') {
    restAt(ent);
    return;
  }
  if (ent.kind === 'sign') {
    audio.sfx('select');
    dialog({ title: ent.name, kicker: 'A weathered signpost', html: `<p>${esc(ent.text)}</p>` });
    return;
  }
  if (ent.kind === 'beacon') {
    audio.sfx('select');
    touchBeacon();
    return;
  }
  if (ent.kind === 'warden') {
    audio.sfx('select');
    const warden = WARDENS[ent.wardenId];
    if (state.flags[warden.flag]) {
      dialog({
        title: warden.name,
        kicker: warden.title,
        html: `<p>“${esc(warden.win)}”</p>`,
      });
    } else {
      openWardenIntro(warden);
    }
  }
}

function restAt(ent) {
  audio.sfx('heal');
  restParty(state, ent.name, { x: state.x, y: state.y, facing: state.facing });
  saveGame();
  updateWorldHud();
  dialog({
    title: ent.name,
    kicker: 'A warm place to rest',
    html: `<p>Your Foos bathe in the glow and come back full of light. HP and moves are restored.</p>
      <div class="fo-party-pills">${state.party
        .map((foo) => `<span class="fo-party-pill">${esc(speciesOf(foo).name)} <b>${foo.hp}/${statsOf(foo).maxHp}</b></span>`)
        .join('')}</div>
      <p class="fo-prose-tip">You will wake here if your whole party ever faints.</p>`,
    actions: [{ label: 'Onward', kind: 'primary' }],
  });
}

function touchBeacon() {
  if (!state.flags.errol) {
    dialog({
      title: 'Cinder Beacon',
      kicker: 'The stair is barred',
      html: '<p>The stair to the beacon is shut. Warden Errol stands guard below it. Beat him first.</p>',
    });
    return;
  }
  if (state.flags.gloamDefeated) {
    dialog({
      title: 'Cinder Beacon',
      kicker: 'A new dawn',
      html: '<p>The beacon burns gold and blue again. Warm light rolls down the mountain and into every valley.</p>',
    });
    return;
  }
  openModal({
    title: 'The Cinder Beacon',
    kicker: 'The Gloam waits inside',
    className: 'fo-modal-gloam',
    html: `<div class="fo-prose">
      <p>A tall shape unfolds from the dark of the beacon. Cold antlers. Two red eyes. The last warm light in the tower goes out.</p>
      <p><b>Gloamhart</b> turns its crown toward you.</p>
      <p class="fo-prose-tip">This is the final battle. Rest at the waystone first if your team is tired. Healing items still work in the fight.</p>
    </div>`,
    actions: [
      { label: 'Face the Gloam', kind: 'primary', onClick: () => { closeModal(); startBossBattle(); return false; } },
      { label: 'Not yet' },
    ],
  });
}

/* ------------------------------------------------------- starter picker */

function openStarterPicker() {
  const cards = STARTERS.map((id) => {
    const sp = SPECIES[id];
    const stats = statsOf(createFoos(id, 5));
    return `<button type="button" class="fo-starter-card" data-starter="${id}">
      <span class="fo-starter-art">${spriteSVG(id)}</span>
      <span class="fo-starter-name">${esc(sp.name)}</span>
      ${typeBadge(sp.type)}
      <span class="fo-starter-desc">${esc(sp.desc)}</span>
      <span class="fo-starter-stats">HP ${stats.maxHp} · ATK ${stats.atk} · DEF ${stats.def} · SPD ${stats.spd}</span>
      <span class="fo-starter-cta">Choose ${esc(sp.name)}</span>
    </button>`;
  }).join('');

  openModal({
    title: 'Choose your first Foo',
    kicker: 'Three friends are waiting',
    className: 'fo-modal-starters',
    html: `<div class="fo-starters">${cards}</div>
      <p class="fo-prose-tip">Ember beats Moss, Moss beats Tide, and Tide beats Ember. Your starter evolves at level 9.</p>`,
    actions: [{ label: 'Decide later', kind: 'ghost' }],
    onMount: (modalEl) => {
      modalEl.querySelectorAll('[data-starter]').forEach((btn) => {
        btn.addEventListener('click', () => chooseStarterFromPicker(btn.dataset.starter));
      });
    },
  });
}

function chooseStarterFromPicker(id) {
  if (!state || state.starterChosen) return;
  const foo = chooseStarter(state, id);
  if (!foo) return;
  audio.sfx('catch');
  saveGame();
  recordProgress(true);
  updateWorldHud();
  closeModal();
  refs.overlay.hidden = true;
  const sp = speciesOf(foo);
  openModal({
    title: `${sp.name} joined you!`,
    kicker: 'A new bond',
    html: `<div class="fo-join-card">
      <span class="fo-join-art">${spriteSVG(id)}</span>
      <div class="fo-prose">
        <p>${esc(sp.name)} hops into your pack with a happy cry. You make a fine team.</p>
        <p>Elder Wren smiles. “The trail east leaves from the edge of the village. Cross Mosswild Path and find Warden Rowan. He keeps the bridge to Mistmere Marsh.”</p>
        <p class="fo-prose-tip">You can carry four Foos at once. Extra friends rest in the Roost — open <b>Pack</b> to swap them.</p>
      </div>
    </div>`,
    actions: [{ label: 'Set off', kind: 'primary' }],
  });
}

/* --------------------------------------------------------------- journal */

function openJournal() {
  if (!state) return;
  const caught = new Set(state.journal.caught);
  const seen = new Set(state.journal.seen);
  const total = SPECIES_ORDER.length;
  const cards = SPECIES_ORDER.map((id) => {
    const sp = SPECIES[id];
    const isCaught = caught.has(id);
    const isSeen = seen.has(id);
    const num = String(sp.no).padStart(2, '0');
    const stateClass = isCaught ? 'is-caught' : isSeen ? 'is-seen' : 'is-unseen';
    const art = isCaught || isSeen ? spriteSVG(id) : '<span class="fo-unknown-mark">?</span>';
    const movesLine = isCaught ? sp.moves.filter(([, moveId], i, arr) => i === arr.length - 1 || sp.evolvesTo).length : 0;
    const evo = sp.evolvesTo && SPECIES[sp.evolvesTo]
      ? `<span class="fo-journal-evo">Evolves into ${esc(SPECIES[sp.evolvesTo].name)} at Lv ${sp.evolveLevel}</span>`
      : '';
    return `<article class="fo-journal-card ${stateClass}">
      <span class="fo-journal-no">No. ${num}</span>
      <span class="fo-journal-art">${art}</span>
      <span class="fo-journal-name">${isSeen || isCaught ? esc(sp.name) : '???'}</span>
      ${isSeen || isCaught ? typeBadge(sp.type) : '<span class="fo-type fo-type-unknown">Unknown</span>'}
      <span class="fo-journal-desc">${
        isCaught
          ? esc(sp.desc)
          : isSeen
            ? 'Seen in the wild. Catch one to fill in this entry.'
            : 'Not seen yet. Look in tall grass around the valley.'
      }</span>
      <span class="fo-journal-status">${isCaught ? '★ Caught' : isSeen ? 'Seen' : 'Unseen'}</span>
      ${isCaught ? evo : ''}
    </article>`;
  }).join('');

  openModal({
    title: 'Foos Journal',
    kicker: `${caughtCount(state)} of ${total} caught`,
    className: 'fo-modal-journal',
    html: `<div class="fo-journal-progress">
        <div class="fo-journal-track"><i style="width:${Math.round((caughtCount(state) / total) * 100)}%"></i></div>
        <p>Ember beats Moss · Moss beats Tide · Tide beats Ember.</p>
      </div>
      <div class="fo-journal-grid">${cards}</div>`,
    actions: [{ label: 'Close' }],
  });
}

/* ------------------------------------------------------------------ pack */

function openPack() {
  if (!state) return;
  const partyCards = state.party.map((foo, index) => packCard(foo, index, 'party')).join('');
  const roostCards = state.roost.length
    ? state.roost.map((foo, index) => packCard(foo, index, 'roost')).join('')
    : '<p class="fo-empty-note">No Foos are resting here yet. A fifth catch will stay in the Roost.</p>';
  const itemsLine = Object.entries(ITEMS)
    .map(([id, item]) => `<span class="fo-pack-item">${item.glyph} ${esc(item.name)} <b>×${state.items[id] || 0}</b></span>`)
    .join('');

  openModal({
    title: 'Pack',
    kicker: `Party ${state.party.length}/${PARTY_MAX} · ${state.coins} coins`,
    className: 'fo-modal-pack',
    html: `<div class="fo-pack-section">
        <h3>Party <small>up to ${PARTY_MAX}</small></h3>
        <div class="fo-pack-grid">${partyCards}</div>
      </div>
      <div class="fo-pack-section">
        <h3>Roost <small>${state.roost.length} resting</small></h3>
        <div class="fo-pack-grid">${roostCards}</div>
      </div>
      <div class="fo-pack-section">
        <h3>Items</h3>
        <div class="fo-pack-items">${itemsLine}</div>
      </div>`,
    actions: [{ label: 'Close' }],
    onMount: (modalEl) => {
      modalEl.querySelectorAll('[data-pack-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const index = Number(btn.dataset.index);
          if (btn.dataset.packAction === 'rest') partyToRoost(state, index);
          else if (btn.dataset.packAction === 'join') roostToParty(state, index);
          audio.sfx('confirm');
          saveGame();
          updateWorldHud();
          openPack();
        });
      });
    },
  });
}

function packCard(foo, index, where) {
  const sp = speciesOf(foo);
  const stats = statsOf(foo);
  const hpPct = Math.round((foo.hp / stats.maxHp) * 100);
  const moves = foo.moves.map((id) => MOVES[id]?.name).filter(Boolean).join(' · ');
  let btn;
  if (where === 'party') {
    btn = `<button type="button" class="fo-mini-btn" data-pack-action="rest" data-index="${index}" ${state.party.length <= 1 ? 'disabled' : ''}>Rest</button>`;
  } else {
    btn = `<button type="button" class="fo-mini-btn" data-pack-action="join" data-index="${index}" ${state.party.length >= PARTY_MAX ? 'disabled' : ''}>Join party</button>`;
  }
  return `<article class="fo-pack-card">
    <span class="fo-pack-art">${spriteSVG(foo.speciesId)}</span>
    <div class="fo-pack-info">
      <div class="fo-pack-name"><b>${esc(sp.name)}</b> <span>Lv ${foo.level}</span> ${typeBadge(sp.type)}</div>
      <div class="fo-bar fo-bar-hp"><i style="width:${Math.max(0, hpPct)}%"></i></div>
      <small>${foo.hp}/${stats.maxHp} HP · ${foo.xp}/${xpToNext(foo.level)} XP</small>
      <small class="fo-pack-moves">${esc(moves)}</small>
    </div>
    ${btn}
  </article>`;
}

/* ------------------------------------------------------------------ shop */

function openShop() {
  if (!state) return;
  const rows = SHOP_STOCK.map((id) => {
    const item = ITEMS[id];
    const owned = state.items[id] || 0;
    return `<div class="fo-shop-row">
      <span class="fo-shop-glyph" style="color:${item.color}">${item.glyph}</span>
      <div class="fo-shop-text">
        <b>${esc(item.name)} <span class="fo-owned">×${owned}</span></b>
        <small>${esc(item.desc)}</small>
      </div>
      <button type="button" class="fo-buy-btn" data-shop-buy="${id}" ${state.coins < item.price ? 'disabled' : ''}>${item.price} coins</button>
    </div>`;
  }).join('');

  openModal({
    title: 'Merchant Pim',
    kicker: 'Hearthmere Market',
    className: 'fo-modal-shop',
    html: `<p class="fo-prose">“Jars for wild friends, salves for tired fighters. What will it be?”</p>
      <p class="fo-shop-purse">Your coins: <b>${state.coins}</b></p>
      <div class="fo-shop-list">${rows}</div>`,
    actions: [{ label: 'Leave' }],
    onMount: (modalEl) => {
      modalEl.querySelectorAll('[data-shop-buy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (buyItem(state, btn.dataset.shopBuy)) {
            audio.sfx('coin');
            saveGame();
            openShop();
          }
        });
      });
    },
  });
}

/* ------------------------------------------------------------------ menu */

function openMenu() {
  if (!state || mode !== 'world') return;
  openModal({
    title: 'Menu',
    kicker: mapName(state.map),
    html: `<div class="fo-menu-stats">
        <span><small>Foos caught</small><b>${caughtCount(state)} / ${SPECIES_ORDER.length}</b></span>
        <span><small>Coins</small><b>${state.coins}</b></span>
        <span><small>Party</small><b>${state.party.length} / ${PARTY_MAX}</b></span>
      </div>
      <p class="fo-prose">Your journey saves by itself after every step, catch and battle.</p>
      <p class="fo-prose-tip">${esc(objectiveText())}</p>`,
    actions: [
      { label: 'How to play', onClick: () => { openHelp(); return false; } },
      { label: 'New game', kind: 'danger', onClick: () => { confirmNewGame(); return false; } },
      { label: 'Close', kind: 'primary' },
    ],
  });
}

function confirmNewGame() {
  openModal({
    title: 'Start a new journey?',
    kicker: 'This cannot be undone',
    className: 'fo-modal-small',
    html: '<div class="fo-prose"><p>Your saved party, Journal, coins and badges will be replaced. A fresh journey starts in Hearthmere.</p></div>',
    actions: [
      { label: 'Keep my journey', kind: 'primary' },
      { label: 'Start over', kind: 'danger', onClick: () => { startFreshFromMenu(); return false; } },
    ],
  });
}

function startFreshFromMenu() {
  try { window.localStorage.removeItem(SAVE_KEY); } catch (error) { /* ignore */ }
  state = null;
  titleSave = null;
  lastRecorded = -1;
  closeModal();
  closeModal();
  goTitle();
}

function openHelp() {
  openModal({
    title: 'How to play Foos',
    kicker: 'A tiny field guide',
    className: 'fo-modal-help',
    html: `<div class="fo-help-grid">
      <section><h3>Travel</h3><p>Use the arrow keys or WASD. On a phone, use the on-screen pad. Press Enter, Space or the Talk button to speak, rest, read signs and use the beacon.</p></section>
      <section><h3>Catch Foos</h3><p>Walk in tall grass to meet wild Foos. Weaken one in battle, then choose Catch and throw a Lumen Jar or Moon Jar. A weaker foe is easier to catch.</p></section>
      <section><h3>Battle</h3><p>Fight is turn-based. Pick a move, swap your active Foo, or use a salve. Ember beats Moss, Moss beats Tide, and Tide beats Ember. Warden fights cannot be fled.</p></section>
      <section><h3>Grow your team</h3><p>Your party holds four Foos. Extra catches rest in the Roost, and you can swap them from Pack. Shrines and waystones heal your whole party for free.</p></section>
      <section><h3>Your quest</h3><p>Beat Wardens Rowan, Luma and Errol. Then climb to the Cinder Beacon and face the Gloam. Catching all 12 Foos fills your Journal.</p></section>
      <section><h3>Good to know</h3><p>Your adventure saves in this browser. If every Foo faints, you wake at your last resting place and lose a few coins.</p></section>
    </div>`,
    actions: [{ label: 'Got it', kind: 'primary' }],
  });
}

/* --------------------------------------------------------------- battles */

function syncBattleDom() {
  if (!battle) return;
  const foe = battle.enemies[battle.enemyIndex];
  const ally = battle.party[battle.activeIndex];
  if (!foe || !ally) return;

  const foeSp = speciesOf(foe);
  const foeStats = statsOf(foe);
  const allySp = speciesOf(ally);
  const allyStats = statsOf(ally);

  refs.foeName.textContent = battle.kind === 'wild' ? `Wild ${foeSp.name}` : foeSp.name;
  refs.foeLevel.textContent = `Lv ${foe.level}`;
  refs.foeType.innerHTML = typeBadge(foeSp.type);
  refs.foeHpBar.style.width = `${Math.max(0, Math.round((foe.hp / foeStats.maxHp) * 100))}%`;
  refs.foeHpBar.parentElement.classList.toggle('is-low', foe.hp / foeStats.maxHp <= 0.3);
  refs.foeHpText.textContent = `${Math.max(0, foe.hp)} / ${foeStats.maxHp} HP`;
  const remaining = battle.enemies.filter((enemy) => enemy.hp > 0).length;
  refs.foePips.hidden = battle.kind === 'wild';
  if (battle.kind !== 'wild') {
    refs.foePips.innerHTML =
      `<span>Team</span>` +
      battle.enemies.map((enemy) => `<i class="${enemy.hp > 0 ? 'is-alive' : ''}"></i>`).join('') +
      `<small>${remaining} left</small>`;
  }

  refs.allyName.textContent = allySp.name;
  refs.allyLevel.textContent = `Lv ${ally.level}`;
  refs.allyType.innerHTML = typeBadge(allySp.type);
  refs.allyHpBar.style.width = `${Math.max(0, Math.round((ally.hp / allyStats.maxHp) * 100))}%`;
  refs.allyHpBar.parentElement.classList.toggle('is-low', ally.hp / allyStats.maxHp <= 0.3);
  refs.allyHpText.textContent = `${Math.max(0, ally.hp)} / ${allyStats.maxHp} HP`;
  const xpNeed = xpToNext(ally.level);
  refs.allyXpBar.style.width = `${ally.level >= 15 ? 100 : Math.min(100, Math.round((ally.xp / xpNeed) * 100))}%`;
  refs.allyXpText.textContent = ally.level >= 15 ? 'Max Lv' : `${ally.xp} / ${xpNeed} XP`;
  refs.allyCard.classList.toggle('is-low', ally.hp / allyStats.maxHp <= 0.3);
}

function renderBattleLog() {
  if (!battle) return;
  const recent = battle.log.slice(-4);
  refs.log.innerHTML = recent.map((entry, i) => `<p class="${i === recent.length - 1 ? 'is-new' : ''}">${esc(entry.text)}</p>`).join('');
  refs.log.scrollTop = refs.log.scrollHeight;
}

function cmdButton(act, title, sub = '', { arg = '', disabled = false, wide = false } = {}) {
  return `<button type="button" class="fo-cmd ${wide ? 'is-wide' : ''}" data-battle-action="${act}"${arg !== '' ? ` data-arg="${arg}"` : ''} ${disabled ? 'disabled' : ''}>
    <strong>${title}</strong>${sub ? `<small>${sub}</small>` : ''}
  </button>`;
}

function renderBattleCommands() {
  if (!battle) return;
  const foe = battle.enemies[battle.enemyIndex];
  const ally = battle.party[battle.activeIndex];
  let html = '';

  if (battle.over) {
    html = '<p class="fo-battle-wait">...</p>';
  } else if (command.screen === 'moves') {
    const foeType = speciesOf(foe).type;
    html = ally.moves.map((moveId, index) => {
      const move = MOVES[moveId];
      if (!move) return '';
      const sub = move.kind === 'heal'
        ? `${TYPE_INFO[move.type].name} · Heals ${Math.round(move.heal * 100)}% HP`
        : `${TYPE_INFO[move.type].name} · ${effectivenessLabel(move.type, foeType)} · ${move.power} pow`;
      return cmdButton('move', esc(move.name), esc(sub), { arg: index });
    }).join('') + cmdButton('back', 'Back', 'Choose another action', { wide: true });
  } else if (command.screen === 'swap') {
    html = battle.party.map((foo, index) => {
      const sp = speciesOf(foo);
      const max = statsOf(foo).maxHp;
      const sub = index === battle.activeIndex ? 'In battle now' : foo.hp <= 0 ? 'Fainted' : `Lv ${foo.level} · ${foo.hp}/${max} HP`;
      return cmdButton('swap', esc(sp.name), esc(sub), {
        arg: index,
        disabled: index === battle.activeIndex || foo.hp <= 0,
      });
    }).join('') + cmdButton('back', 'Back', 'Return', { wide: true });
  } else if (command.screen === 'pack') {
    const ids = Object.entries(ITEMS).filter(([, item]) => item.kind === 'heal').map(([id]) => id);
    const rows = ids.map((id) => {
      const item = ITEMS[id];
      const count = battle.items[id] || 0;
      return cmdButton('pack-item', `${item.glyph} ${esc(item.name)}`, `×${count} · Restores ${item.amount} HP`, {
        arg: id,
        disabled: count <= 0,
      });
    }).join('');
    html = rows + cmdButton('back', 'Back', 'Return', { wide: true });
  } else if (command.screen === 'healTarget') {
    const item = ITEMS[command.itemId];
    html = battle.party.map((foo, index) => {
      const max = statsOf(foo).maxHp;
      const disabled = foo.hp <= 0 || foo.hp >= max;
      return cmdButton('heal', esc(speciesOf(foo).name), `${foo.hp}/${max} HP${disabled ? (foo.hp <= 0 ? ' · fainted' : ' · full') : ''}`, {
        arg: index,
        disabled,
      });
    }).join('') + cmdButton('back', 'Back', 'Choose another item', { wide: true });
    if (item) html = `<p class="fo-cmd-note">Use ${esc(item.name)} on who?</p>` + html;
  } else if (command.screen === 'jars') {
    html = ['lumenjar', 'moonjar'].map((id) => {
      const item = ITEMS[id];
      const count = battle.items[id] || 0;
      const pct = foe && foe.hp > 0 ? Math.round(catchChance(foe, id) * 100) : 0;
      return cmdButton('jar', `${item.glyph} ${esc(item.name)}`, `×${count} · ${pct}% catch chance`, { arg: id, disabled: count <= 0 });
    }).join('') + cmdButton('back', 'Back', 'Return', { wide: true });
  } else {
    const otherAlive = battle.party.some((foo, index) => index !== battle.activeIndex && foo.hp > 0);
    const jarCount = (battle.items.lumenjar || 0) + (battle.items.moonjar || 0);
    html = [
      cmdButton('menu-moves', '⚔ Fight', 'Choose a move'),
      battle.canCatch ? cmdButton('menu-jars', '◉ Catch', jarCount > 0 ? `${jarCount} jar${jarCount === 1 ? '' : 's'}` : 'No jars left', { disabled: jarCount <= 0 }) : '',
      cmdButton('menu-swap', '⇄ Swap', otherAlive ? 'Change your Foo' : 'No one to swap in', { disabled: !otherAlive }),
      cmdButton('menu-pack', '✚ Pack', 'Use a salve'),
    ].join('');
  }
  refs.commands.dataset.screen = command.screen;
  refs.commands.innerHTML = html;

  const hideRun = !battle.canRun || battle.over;
  refs.runBtn.hidden = hideRun;
  refs.runBtn.disabled = hideRun;
}

function renderBattle() {
  if (!battle) return;
  syncBattleDom();
  renderBattleLog();
  renderBattleCommands();
}

function resetBattleFx() {
  battleFx = {
    enemyHitUntil: 0,
    playerHitUntil: 0,
    enemyFaintUntil: 0,
    playerFaintUntil: 0,
    pop: null,
    jarUntil: 0,
  };
}

function startWildEncounter(map) {
  const table = map.encounters;
  if (!table?.length) return;
  const total = table.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = Math.random() * total;
  let picked = table[table.length - 1];
  for (const entry of table) {
    roll -= entry.weight;
    if (roll < 0) {
      picked = entry;
      break;
    }
  }
  const level = picked.min + Math.floor(Math.random() * (picked.max - picked.min + 1));
  const enemy = createFoos(picked.species, level);
  registerSeen(state, picked.species);
  battle = createBattle({
    party: state.party,
    enemies: [enemy],
    items: state.items,
    kind: 'wild',
    rng: Math.random,
  });
  battleMeta = { kind: 'wild', theme: map.theme, mapId: state.map, wardenId: null };
  enterBattle();
}

function startWardenBattle(wardenId) {
  const warden = WARDENS[wardenId];
  if (!warden) return;
  const enemies = warden.team.map((entry) => {
    registerSeen(state, entry.species);
    return createFoos(entry.species, entry.level);
  });
  battle = createBattle({
    party: state.party,
    enemies,
    items: state.items,
    kind: 'warden',
    trainer: { name: warden.name },
    bonusCoins: warden.rewardCoins,
    rng: Math.random,
  });
  battleMeta = { kind: 'warden', theme: mapFor(warden.map).theme, mapId: warden.map, wardenId: warden.id };
  enterBattle();
}

function startBossBattle() {
  const enemy = createFoos('gloamhart', 11);
  battle = createBattle({
    party: state.party,
    enemies: [enemy],
    items: state.items,
    kind: 'boss',
    trainer: { name: 'The Gloam' },
    bonusCoins: 300,
    rng: Math.random,
  });
  battleMeta = { kind: 'boss', theme: 'peak', mapId: 'peak', wardenId: null };
  enterBattle();
}

function enterBattle() {
  command = { screen: 'root' };
  resetBattleFx();
  heldDirs = [];
  heldKeys.clear();
  touchDir = null;
  battleInputLockUntil = performance.now() + 280;
  moveCooldown = 0;
  refs.toast.classList.remove('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  setMode('battle');
  audio.setScene(battleMeta?.kind === 'boss' ? 'gloam' : 'battle');
  audio.sfx('encounter');
  refs.log.innerHTML = '';
  renderBattle();
  focusApp();
}

function endBattleToWorld() {
  battle = null;
  battleMeta = null;
  resetBattleFx();
  command = { screen: 'root' };
  setMode('world');
  audio.setScene('world');
  updateWorldHud();
  updateNearby(true);
  saveGame();
  focusApp();
}

function openWardenIntro(warden) {
  const team = warden.team
    .map((entry) => {
      const sp = SPECIES[entry.species];
      return `<span class="fo-team-chip">${spriteSVG(entry.species)}<b>${esc(sp.name)}</b><small>Lv ${entry.level}</small></span>`;
    })
    .join('');
  openModal({
    title: warden.name,
    kicker: warden.title,
    className: 'fo-modal-warden',
    html: `<p class="fo-prose">“${esc(warden.intro)}”</p>
      <div class="fo-warden-team">${team}</div>
      <p class="fo-prose-tip">Warden battles use a team of Foos. You cannot catch or run from this fight.</p>`,
    actions: [
      { label: 'Challenge', kind: 'primary', onClick: () => { closeModal(); startWardenBattle(warden.id); return false; } },
      { label: 'Not yet' },
    ],
  });
}

function handleBattleFx(events) {
  if (!events?.length) return;
  const now = performance.now();
  for (const ev of events) {
    if (ev.type === 'hit') {
      if (ev.side === 'enemy') battleFx.enemyHitUntil = now + 320;
      else battleFx.playerHitUntil = now + 320;
      battleFx.pop = { side: ev.side, amount: ev.amount, mult: ev.mult, until: now + 700 };
      audio.sfx(ev.mult > 1 ? 'strong' : 'hit');
    } else if (ev.type === 'heal') {
      audio.sfx('heal');
      if (ev.side === 'player' || ev.side === 'party') showToast('Healed up!', 1100);
    } else if (ev.type === 'miss') {
      audio.sfx('miss');
    } else if (ev.type === 'faint') {
      audio.sfx('faint');
      if (ev.side === 'enemy') battleFx.enemyFaintUntil = now + 500;
      else battleFx.playerFaintUntil = now + 500;
    } else if (ev.type === 'throw') {
      audio.sfx('throw');
      battleFx.jarUntil = now + 430;
      battleFx.jarDuration = 430;
      battleFx.jarId = ev.jar;
      battleFx.jarFrom = { x: 168, y: 238 };
      battleFx.jarTo = { x: 445, y: 178 };
    } else if (ev.type === 'catch') {
      audio.sfx('catch');
      battleFx.enemyFaintUntil = now + 450;
    } else if (ev.type === 'breakfree') {
      audio.sfx('breakfree');
    }
  }
}

function doAction(fn) {
  if (!battle || battle.over) return;
  const before = battle.fx.length;
  command = { screen: 'root' };
  fn();
  const events = battle.fx.slice(before);
  battle.fx.length = 0;
  handleBattleFx(events);
  renderBattle();
  if (battle.over) handleBattleEnd();
}

function handleCommand(act, arg) {
  if (!battle || battle.over) return;
  if (act === 'menu-moves') { command = { screen: 'moves' }; audio.sfx('select'); renderBattleCommands(); return; }
  if (act === 'menu-jars') { command = { screen: 'jars' }; audio.sfx('select'); renderBattleCommands(); return; }
  if (act === 'menu-swap') { command = { screen: 'swap' }; audio.sfx('select'); renderBattleCommands(); return; }
  if (act === 'menu-pack') { command = { screen: 'pack' }; audio.sfx('select'); renderBattleCommands(); return; }
  if (act === 'back') { command = { screen: 'root' }; audio.sfx('cancel'); renderBattleCommands(); return; }
  if (act === 'move') { doAction(() => playerUseMove(battle, Number(arg))); return; }
  if (act === 'swap') { doAction(() => playerSwap(battle, Number(arg))); return; }
  if (act === 'pack-item') { command = { screen: 'healTarget', itemId: arg }; audio.sfx('select'); renderBattleCommands(); return; }
  if (act === 'heal') { const itemId = command.itemId; doAction(() => playerUseItem(battle, itemId, Number(arg))); return; }
  if (act === 'jar') { doAction(() => playerThrowJar(battle, arg)); }
}

function backCommand() {
  if (!battle || battle.over) return;
  if (command.screen === 'healTarget') {
    command = { screen: 'pack' };
  } else if (command.screen !== 'root') {
    command = { screen: 'root' };
  } else {
    return;
  }
  audio.sfx('cancel');
  renderBattleCommands();
}

function doRun() {
  if (!battle || battle.over || !battle.canRun) return;
  battle.fx.length = 0;
  playerRun(battle);
  battle.fx.length = 0;
  renderBattle();
  handleBattleEnd();
}

function rewardSummaryHtml(rewards) {
  const rows = [];
  for (const lv of rewards.levelUps || []) {
    if (lv.learned) rows.push(`${esc(lv.name)} learned ${esc(lv.learned)}!`);
    else rows.push(`${esc(lv.name)} reached Lv ${lv.level}!`);
  }
  for (const evo of rewards.evolved || []) {
    rows.push(`✨ ${esc(evo.from)} evolved into ${esc(evo.to)}!`);
  }
  return rows.length
    ? `<ul class="fo-reward-list">${[...new Set(rows)].map((row) => `<li>${row}</li>`).join('')}</ul>`
    : '';
}

function handleBattleEnd() {
  if (!battle) return;
  const result = battle.result;
  const meta = battleMeta || { kind: 'wild' };

  if (result === 'fled') {
    showToast('You got away safely.', 1800);
    endBattleToWorld();
    return;
  }

  if (result === 'caught') {
    const caught = battle.caught;
    const sp = speciesOf(caught);
    const hadEntry = state.journal.caught.includes(caught.speciesId);
    const placement = addCaughtFoo(state, caught);
    const isNew = !hadEntry && state.journal.caught.includes(caught.speciesId);
    recordProgress();
    saveGame();
    updateWorldHud();
    audio.sfx('catch');
    const count = caughtCount(state);
    openModal({
      title: 'Gotcha!',
      kicker: `${sp.name} was caught`,
      className: 'fo-modal-caught',
      dismissible: false,
      html: `<div class="fo-join-card">
          <span class="fo-join-art">${spriteSVG(caught.speciesId)}</span>
          <div class="fo-prose">
            <p><b>${esc(sp.name)}</b> joined ${placement.where === 'party' ? 'your party' : 'the Roost'}!</p>
            <p>${esc(sp.desc)}</p>
            <p class="fo-prose-tip">Journal: ${count} of ${SPECIES_ORDER.length} caught${isNew ? ' · New entry!' : ''}.${placement.where === 'roost' ? ' Your party is full, so swap Foos in from Pack.' : ''}</p>
          </div>
        </div>`,
      actions: [{ label: 'Continue', kind: 'primary', onClick: () => { endBattleToWorld(); } }],
    });
    return;
  }

  if (result === 'win') {
    const rewards = recordBattleWin(state, battle);
    let body = '';
    let title = 'Victory!';
    let kicker = 'The dust settles';
    let warden = null;

    if (meta.kind === 'warden' && meta.wardenId) {
      warden = WARDENS[meta.wardenId];
      state.flags[warden.flag] = true;
      for (const [id, qty] of Object.entries(warden.rewardItems || {})) {
        state.items[id] = (state.items[id] || 0) + qty;
      }
      title = `${warden.name} defeated!`;
      kicker = warden.title;
      const gifts = Object.entries(warden.rewardItems || {})
        .map(([id, qty]) => `${qty} ${ITEMS[id].name}${qty === 1 ? '' : 's'}`)
        .join(' and ');
      body = `<div class="fo-prose"><p>“${esc(warden.win)}”</p></div>
        <div class="fo-reward-grid">
          <span><small>Experience</small><b>+${rewards.xp} XP</b></span>
          <span><small>Coins</small><b>+${rewards.coins}</b></span>
          ${gifts ? `<span><small>Gift</small><b>${esc(gifts)}</b></span>` : ''}
        </div>`;
    } else if (meta.kind === 'boss') {
      state.flags.gloamDefeated = true;
      title = 'The beacon burns again!';
      kicker = 'The Gloam is gone';
      const total = SPECIES_ORDER.length;
      const count = caughtCount(state);
      body = `<div class="fo-prose">
          <p>Gloamhart folds into a thousand quiet stars. Warm light races up the beacon and spills across the valley like sunrise.</p>
          <p>In Hearthmere, windows glow gold. In Mistmere, the water sings. On Cinder Peak, Warden Errol laughs so hard his hat falls off.</p>
          <p class="fo-prose-tip">${
            count >= total
              ? 'Your Journal is complete. Every Foo in the valley knows your name.'
              : `The valley is safe. You have caught ${count} of ${total} Foos — keep exploring to fill your Journal.`
          }</p>
        </div>
        <div class="fo-reward-grid">
          <span><small>Experience</small><b>+${rewards.xp} XP</b></span>
          <span><small>Coins</small><b>+${rewards.coins}</b></span>
          <span><small>Journal</small><b>${count} / ${total}</b></span>
        </div>`;
    } else {
      body = `<div class="fo-reward-grid">
          <span><small>Experience</small><b>+${rewards.xp} XP</b></span>
          <span><small>Coins</small><b>+${rewards.coins}</b></span>
        </div>`;
    }

    recordProgress();
    saveGame();
    updateWorldHud();
    audio.sfx(meta.kind === 'wild' ? 'win' : 'levelup');
    openModal({
      title,
      kicker,
      className: 'fo-modal-victory',
      dismissible: false,
      html: `${body}${rewardSummaryHtml(rewards)}`,
      actions: [{ label: meta.kind === 'boss' ? 'Keep exploring' : 'Continue', kind: 'primary', onClick: () => { endBattleToWorld(); } }],
    });
    return;
  }

  if (result === 'lose') {
    const lost = blackout(state);
    const checkpoint = state.checkpoint || { map: 'hearthmere', x: 9, y: 10, facing: 'up', name: 'Hearth Shrine' };
    state.map = checkpoint.map || 'hearthmere';
    state.x = Number.isFinite(checkpoint.x) ? checkpoint.x : 9;
    state.y = Number.isFinite(checkpoint.y) ? checkpoint.y : 10;
    state.facing = checkpoint.facing || 'up';
    state.bob = 0;
    saveGame();
    audio.sfx('lose');
    openModal({
      title: 'Your light dims...',
      kicker: 'But it does not go out',
      className: 'fo-modal-lose',
      dismissible: false,
      html: `<div class="fo-prose">
          <p>Your whole party is worn out. Kind hands carry you back to <b>${esc(checkpoint.name || 'the last waystone')}</b>.</p>
          <p>Your Foos wake up full of energy. You lost <b>${lost.coinsLost} coins</b> along the road.</p>
          <p class="fo-prose-tip">Try catching a new teammate, resting at a waystone, or training a little before the next big fight.</p>
        </div>`,
      actions: [{ label: 'Wake up', kind: 'primary', onClick: () => { endBattleToWorld(); } }],
    });
  }
}

/* -------------------------------------------------------------- render */

function resizeCanvas() {
  if (!viewEl || !canvas) return;
  const rect = viewEl.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function blitBuffer() {
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#04050c';
  ctx.fillRect(0, 0, cw, ch);
  const scale = Math.min(cw / VIEW_W, ch / VIEW_H);
  const dw = Math.max(1, Math.round(VIEW_W * scale));
  const dh = Math.max(1, Math.round(VIEW_H * scale));
  const dx = Math.floor((cw - dw) / 2);
  const dy = Math.floor((ch - dh) / 2);
  ctx.drawImage(buffer, 0, 0, VIEW_W, VIEW_H, dx, dy, dw, dh);
}

function render(now) {
  if (!bctx) return;
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.imageSmoothingEnabled = false;
  const reduced = prefersReducedMotion();

  if (mode === 'title') {
    drawTitleScene(bctx, now, reduced);
  } else if (mode === 'world' && state) {
    const map = currentMap();
    const entities = mapEntities(state.map);
    drawWorldScene(bctx, { map, state, entities, time: now, reducedMotion: reduced });
  } else if (mode === 'battle' && battle) {
    const foe = battle.enemies[battle.enemyIndex];
    const ally = battle.party[battle.activeIndex];
    drawBattleScene(bctx, {
      enemy: foe,
      player: ally,
      themeName: battleMeta?.theme || 'meadow',
      time: now,
      fx: battleFx,
      kind: battleMeta?.kind || 'wild',
      reducedMotion: reduced,
    });
  } else {
    bctx.fillStyle = '#060818';
    bctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  blitBuffer();
}

function frame(now) {
  const dt = Math.min(64, now - (lastFrame || now));
  lastFrame = now;

  if (mode === 'world' && state && !modal) {
    moveCooldown -= dt;
    if (stepTimer > 0) {
      stepTimer -= dt;
      if (stepTimer <= 0) state.bob = 0;
    }
    const dir = heldDirection();
    if (dir && moveCooldown <= 0) {
      attemptMove(dir);
    }
    updateNearby();
  }

  render(now);
  window.requestAnimationFrame(frame);
}

/* --------------------------------------------------------------- events */

function bindEvents() {
  refs.newBtn.addEventListener('click', () => {
    audio.unlock();
    if (readSave()) {
      openModal({
        title: 'Start a new journey?',
        kicker: 'A saved journey already exists',
        className: 'fo-modal-small',
        html: '<div class="fo-prose"><p>Starting fresh will replace your saved party, Journal, coins and badges.</p></div>',
        actions: [
          { label: 'Keep my journey', kind: 'primary' },
          { label: 'Start fresh', kind: 'danger', onClick: () => { try { window.localStorage.removeItem(SAVE_KEY); } catch (error) { /* ignore */ } startNewGame(); return false; } },
        ],
      });
    } else {
      startNewGame();
    }
  });
  refs.continueBtn.addEventListener('click', () => { audio.unlock(); continueGame(); });
  refs.howBtn.addEventListener('click', () => { audio.unlock(); audio.sfx('select'); openHelp(); });

  refs.journalBtn.addEventListener('click', () => {
    if (mode !== 'world' || modal) return;
    audio.sfx('select');
    openJournal();
  });
  refs.packBtn.addEventListener('click', () => {
    if (mode !== 'world' || modal) return;
    audio.sfx('select');
    openPack();
  });
  refs.menuBtn.addEventListener('click', () => {
    if (mode !== 'world' || modal) return;
    audio.sfx('select');
    openMenu();
  });

  refs.mute.addEventListener('click', () => {
    audio.unlock();
    const muted = audio.toggleMuted();
    writeMuted(muted);
    syncMuteButton();
    audio.sfx('select');
  });

  refs.fullscreen.addEventListener('click', () => {
    audio.sfx('select');
    try {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else refs.app.requestFullscreen?.().catch(() => {});
    } catch (error) {
      /* fullscreen is optional */
    }
  });

  refs.overlay.addEventListener('pointerdown', (event) => {
    if (event.target === refs.overlay && modal?.dismissible) {
      audio.sfx('cancel');
      closeModal();
    }
  });

  refs.commands.addEventListener('click', (event) => {
    // Ignore a stray tap click from the step that opened the battle.
    if (performance.now() < battleInputLockUntil) return;
    const btn = event.target.closest('[data-battle-action]');
    if (!btn || btn.disabled) return;
    handleCommand(btn.dataset.battleAction, btn.dataset.arg || '');
  });
  refs.runBtn.addEventListener('click', () => {
    if (performance.now() < battleInputLockUntil) return;
    audio.sfx('select');
    doRun();
  });

  // Touch controls
  refs.touch.querySelectorAll('[data-dir]').forEach((btn) => {
    const dir = btn.dataset.dir;
    const start = (event) => {
      event.preventDefault();
      touchDir = dir;
      moveCooldown = 0;
      attemptMove(dir);
    };
    const stop = (event) => {
      event.preventDefault();
      if (touchDir === dir) touchDir = null;
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('pointerleave', (event) => {
      if (event.buttons === 0) return;
      if (touchDir === dir) touchDir = null;
    });
    // A tap that starts a battle must not let its click land on the new battle panel.
    btn.addEventListener('click', (event) => event.preventDefault());
  });
  window.addEventListener('pointerup', () => { touchDir = null; });
  window.addEventListener('pointercancel', () => { touchDir = null; });
  refs.touchA.addEventListener('click', () => { audio.unlock(); interact(); });
  refs.touchB.addEventListener('click', () => {
    audio.unlock();
    if (mode === 'world' && !modal && state) {
      audio.sfx('select');
      openPack();
    }
  });

  window.addEventListener('keydown', (event) => {
    audio.unlock();
    if (modal) {
      if (event.code === 'Escape' && modal.dismissible) {
        event.preventDefault();
        audio.sfx('cancel');
        closeModal();
      }
      return;
    }
    const onControl = isControlTarget(event.target);
    if (mode === 'world') {
      const dir = DIR_KEYS[event.code];
      if (dir && !onControl) {
        event.preventDefault();
        if (!event.repeat) {
          // Move at once so a quick tap is never lost between frames.
          moveCooldown = 0;
          attemptMove(dir);
        }
        if (!heldDirs.includes(dir)) heldDirs.push(dir);
        heldKeys.add(dir);
        return;
      }
      if ((event.code === 'Enter' || event.code === 'Space' || event.code === 'KeyE') && !onControl) {
        event.preventDefault();
        interact();
        return;
      }
      if ((event.code === 'Escape' || event.code === 'KeyX') && !onControl) {
        event.preventDefault();
        openMenu();
      }
    } else if (mode === 'battle') {
      if (event.code === 'Escape' || event.code === 'KeyX' || event.code === 'Backspace') {
        event.preventDefault();
        backCommand();
      }
    }
  });

  window.addEventListener('keyup', (event) => {
    const dir = DIR_KEYS[event.code];
    if (dir) {
      heldKeys.delete(dir);
      heldDirs = heldDirs.filter((entry) => entry !== dir);
    }
  });

  window.addEventListener('blur', () => {
    heldKeys.clear();
    heldDirs = [];
    touchDir = null;
  });

  document.addEventListener('fullscreenchange', () => {
    refs.fullscreen.textContent = document.fullscreenElement ? '🗗' : '⛶';
    refs.fullscreen.setAttribute('aria-label', document.fullscreenElement ? 'Leave full screen' : 'Play in full screen');
    resizeCanvas();
  });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(viewEl);
  }
  window.addEventListener('resize', resizeCanvas);
}

function init() {
  refs.app = $('game-container');
  refs.view = $('fo-view');
  refs.canvas = $('fo-canvas');
  refs.loc = $('fo-loc');
  refs.journalBtn = $('fo-journal-btn');
  refs.packBtn = $('fo-pack-btn');
  refs.menuBtn = $('fo-menu-btn');
  refs.mute = $('fo-mute');
  refs.fullscreen = $('fo-fullscreen');
  refs.worldHud = $('fo-world-hud');
  refs.objective = $('fo-objective');
  refs.nearby = $('fo-nearby');
  refs.touch = $('fo-touch');
  refs.touchA = $('fo-touch-a');
  refs.touchB = $('fo-touch-b');
  refs.battleHud = $('fo-battle-hud');
  refs.foeName = $('fo-foe-name');
  refs.foeLevel = $('fo-foe-level');
  refs.foeType = $('fo-foe-type');
  refs.foeHpBar = $('fo-foe-hp-bar');
  refs.foeHpText = $('fo-foe-hp-text');
  refs.foePips = $('fo-foe-pips');
  refs.allyCard = $('fo-ally-card');
  refs.allyName = $('fo-ally-name');
  refs.allyLevel = $('fo-ally-level');
  refs.allyType = $('fo-ally-type');
  refs.allyHpBar = $('fo-ally-hp-bar');
  refs.allyHpText = $('fo-ally-hp-text');
  refs.allyXpBar = $('fo-ally-xp-bar');
  refs.allyXpText = $('fo-ally-xp-text');
  refs.battlePanel = $('fo-battle-panel');
  refs.log = $('fo-battle-log');
  refs.runBtn = $('fo-run-btn');
  refs.commands = $('fo-battle-commands');
  refs.overlay = $('fo-overlay');
  refs.modal = $('fo-modal');
  refs.toast = $('fo-toast');
  refs.title = $('fo-title');
  refs.titleFoos = $('fo-title-foos');
  refs.newBtn = $('fo-new-game');
  refs.continueBtn = $('fo-continue');
  refs.howBtn = $('fo-how-btn');
  refs.titleSave = $('fo-title-save');

  if (!refs.app || !refs.canvas) return;
  viewEl = refs.view;
  canvas = refs.canvas;
  ctx = canvas.getContext('2d');
  buffer = document.createElement('canvas');
  buffer.width = VIEW_W;
  buffer.height = VIEW_H;
  bctx = buffer.getContext('2d');

  refs.titleFoos.innerHTML = STARTERS.map(
    (id) => `<span class="fo-title-foo">${spriteSVG(id)}<small>${esc(SPECIES[id].name)}</small></span>`
  ).join('');

  syncMuteButton();
  bindEvents();
  resizeCanvas();
  setMode('title');
  refreshTitle();
  audio.setScene('title');
  window.requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
