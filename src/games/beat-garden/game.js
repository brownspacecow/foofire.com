import {
  BARS_CHOICES,
  MAX_CHAIN,
  MAX_TEMPO,
  MELODY_OCTAVES,
  MIN_TEMPO,
  SCALES,
  SECTION_IDS,
  STEPS_PER_BAR,
  TRACKS,
  addChainSection,
  chainForPlayback,
  chordLabel,
  chordMidis,
  chordPalette,
  cleanName,
  clearPattern,
  countSteps,
  isPatternEmpty,
  isTrackMuted,
  keyName,
  libraryHasRoom,
  makeId,
  normalizeSong,
  noteNameFor,
  noteToMidi,
  placeChord,
  removeChainSection,
  rootName,
  scaleDegreeCount,
  scaleName,
  setSongBars,
  setSongMelody,
  setSongScale,
  setStepLength,
  setStepNote,
  songBars,
  songMelody,
  stepChord,
  stepHold,
  stepLength,
  stepNote,
  toggleStep,
  toggleTrackMute,
} from './song.js';
import {
  askBefore,
  deletePrompt,
  discardPrompt,
  freshSong,
  isUnsaved,
  libraryPage,
  readLibrary,
  readWorking,
  removeSong,
  saveBadge,
  upsertSong,
  writeLibrary as persistLibrary,
  writeWorking as persistWorking,
} from './library.js';
import { randomSong } from './random.js';
import { GardenAudio } from './audio.js';
import { LOOKAHEAD_SECONDS, RESYNC_LAG_SECONDS, planSteps } from './schedule.js';
import { stepVoices } from './voices.js';
import { readMuted, writeMuted } from '../../utils/audio-prefs.js';

/* ---------------------------------------------------------------- storage */

const VOLUME_KEY = 'beatGarden.volume.v1';
const MUTE_KEY = 'beatGardenMuted';
const FOLLOW_KEY = 'beatGarden.follow.v1';

function readText(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeText(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch (error) {
    /* Storage can be blocked; the song still works for this visit. */
    return false;
  }
}

function readVolume() {
  const stored = readText(VOLUME_KEY);
  if (stored === null || stored === '') return 0.8;
  const raw = Number(stored);
  if (Number.isFinite(raw) && raw >= 0 && raw <= 100) return raw / 100;
  return 0.8;
}

/* The view follows the playhead until a kid says otherwise. */
function readFollow() {
  const stored = readText(FOLLOW_KEY);
  if (stored === null || stored === '') return true;
  return stored === '1';
}

let library = readLibrary(window.localStorage);
const workingSong = readWorking(window.localStorage);
const initialSong = workingSong || freshSong(library);

/* ---------------------------------------------------------------- elements */

const el = {
  studio: document.querySelector('.bg-studio'),
  songName: document.querySelector('#song-name'),
  saveState: document.querySelector('#save-state'),
  save: document.querySelector('#save-button'),
  newSong: document.querySelector('#new-button'),
  playSong: document.querySelector('#play-song'),
  playPart: document.querySelector('#play-part'),
  stop: document.querySelector('#stop-button'),
  transportStatus: document.querySelector('#transport-status'),
  tempo: document.querySelector('#tempo-range'),
  tempoValue: document.querySelector('#tempo-value'),
  key: document.querySelector('#key-select'),
  scale: document.querySelector('#scale-select'),
  bars: document.querySelector('#bars-select'),
  volume: document.querySelector('#volume-range'),
  volumeValue: document.querySelector('#volume-value'),
  mute: document.querySelector('#mute-button'),
  fullscreen: document.querySelector('#fullscreen-button'),
  message: document.querySelector('#studio-message'),
  mobileMessage: document.querySelector('#mobile-message'),
  mobileSongName: document.querySelector('#mobile-song-name'),
  mobileSongState: document.querySelector('#mobile-song-state'),
  mobileSongShort: document.querySelector('#mobile-song-short'),
  mobileModes: document.querySelectorAll('.bg-mobile-mode'),
  mobilePart: document.querySelector('#mobile-part'),
  mobileMelody: document.querySelector('#mobile-melody'),
  mobilePlayPart: document.querySelector('#mobile-play-part'),
  mobilePlaySong: document.querySelector('#mobile-play-song'),
  mobileStop: document.querySelector('#mobile-stop'),
  mobileSave: document.querySelector('#mobile-save'),
  mobilePagePrev: document.querySelector('#mobile-page-prev'),
  mobilePageNext: document.querySelector('#mobile-page-next'),
  mobilePageLabel: document.querySelector('#mobile-page-label'),
  mobilePageCount: document.querySelector('#mobile-page-count'),
  follow: document.querySelector('#follow-toggle'),
  mobilePageCountText: document.querySelector('#mobile-page-count-text'),
  mobileStateDot: document.querySelector('#mobile-state-dot'),
  mobileStateBadge: document.querySelector('#mobile-state-badge'),
  mobileBar: document.querySelector('.bg-mobile-bar'),
  mobileNewSong: document.querySelector('#mobile-new-song'),
  randomSong: document.querySelector('#random-song'),
  mobileClearPart: document.querySelector('#mobile-clear-part'),
  partTabs: document.querySelector('#part-tabs'),
  clearPart: document.querySelector('#clear-part'),
  grid: document.querySelector('#step-grid'),
  gridScroll: document.querySelector('#grid-scroll'),
  melodyScroll: document.querySelector('.bg-melody-scroll'),
  chordShelf: document.querySelector('#chord-shelf'),
  chordReadout: document.querySelector('#chord-readout'),
  melodyPanel: document.querySelector('#melody-panel'),
  melodyTabs: document.querySelector('#melody-tabs'),
  melodyReadout: document.querySelector('#melody-readout'),
  melodyGrid: document.querySelector('#melody-grid'),
  chainList: document.querySelector('#chain-list'),
  chainCount: document.querySelector('#chain-count'),
  addButtons: document.querySelector('#add-buttons'),
  libraryCount: document.querySelector('#library-count'),
  libraryPagePrev: document.querySelector('#library-page-prev'),
  libraryPageNext: document.querySelector('#library-page-next'),
  libraryPageLabel: document.querySelector('#library-page-label'),
  songList: document.querySelector('#song-list'),
  saveDialog: document.querySelector('#save-dialog'),
  saveCancel: document.querySelector('#save-cancel'),
  nameInput: document.querySelector('#song-name-input'),
  confirmDialog: document.querySelector('#confirm-dialog'),
  confirmTitle: document.querySelector('#confirm-title'),
  confirmBody: document.querySelector('#confirm-body'),
  confirmYes: document.querySelector('#confirm-yes'),
  confirmCancel: document.querySelector('#confirm-cancel'),
  draftNotice: document.querySelector('#draft-notice'),
  draftKeep: document.querySelector('#draft-keep'),
  draftSave: document.querySelector('#draft-save'),
  draftDiscard: document.querySelector('#draft-discard'),
};

const audio = new GardenAudio();

const restoredDraft = Boolean(workingSong && !workingSong.id && isUnsaved(workingSong, library));
const initialDirty = Boolean(workingSong && isUnsaved(workingSong, library));

const state = {
  song: initialSong,
  section: 'A',
  melodyTrack: 'keys',
  chordChoice: 0,
  dirty: initialDirty,
  volume: readVolume(),
  muted: readMuted(MUTE_KEY),
  follow: readFollow(),
  playKey: null,
  playStep: null,
  playCells: [],
};

const transport = {
  playing: null,
  sequence: [],
  stepIndex: 0,
  nextStepTime: 0,
  scheduled: [],
  timer: 0,
};

const cellEls = new Map();
const noteOpenButtons = new Map();
const muteButtons = new Map();
const pianoCellEls = new Map();
const MELODY_TRACKS = TRACKS.filter((track) => track.kind === 'melodic');
let pianoSignature = '';

/* The piano opens on the instrument the song was written on. */
state.melodyTrack = songMelody(state.song);

/* Every part is the same length; the Length picker in Setup sets it. */
const partSteps = () => songBars(state.song) * STEPS_PER_BAR;

const cellKey = (trackId, step) => `${trackId}:${step}`;
const pianoKey = (trackId, degree, step) => `${trackId}:${degree}:${step}`;

/* --------------------------------------------------------------- messages */

let messageTimer = 0;

function setMessage(text) {
  el.message.textContent = text;
  el.mobileMessage.textContent = text;
  window.clearTimeout(messageTimer);
  messageTimer = window.setTimeout(() => {
    el.message.textContent = '';
    el.mobileMessage.textContent = '';
  }, 5200);
}

/* ------------------------------------------------------------ studio views */

/*
 * The phone studio shell is the only layout now, so every screen pages its
 * steps and fills one viewport instead of scrolling a long page.
 */

/*
 * How many steps sit on screen at once. A wide screen has room for a whole
 * four-bar part — sixteen steps — while narrower screens keep fewer, bigger
 * pads so every tap still lands. Each pad keeps at least 40px of width.
 */
const STEP_PAGE_SIZES = [16, 8, 4];
const STEP_LABEL_WIDTH = 104;
const MIN_PAD_WIDTH = 40;

const stepPageSize = () => {
  const room = window.innerWidth - 8 - STEP_LABEL_WIDTH;
  for (const size of STEP_PAGE_SIZES) {
    if ((room - (size - 1)) / size >= MIN_PAD_WIDTH) return size;
  }
  return 4;
};

let mobileStepPage = 0;
let mobileStepPageSize = stepPageSize();
let mobileLibraryPage = 0;
const MOBILE_LIBRARY_PAGE_SIZE = 2;
const DESKTOP_LIBRARY_PAGE_SIZE = 6;
const libraryPageSize = () =>
  window.matchMedia('(min-width: 760px)').matches
    ? DESKTOP_LIBRARY_PAGE_SIZE
    : MOBILE_LIBRARY_PAGE_SIZE;

function setMobileView(view) {
  if (!['beat', 'piano', 'songs', 'setup'].includes(view)) return;
  el.studio.dataset.mobileView = view;
  for (const button of el.mobileModes) {
    button.setAttribute('aria-pressed', String(button.dataset.mobileView === view));
  }
  if (view === 'piano') {
    renderMelody();
    scrollPianoToRoot();
  }
  if (view === 'beat') renderGrid();
  if (view === 'songs') renderLibrary();
  applyMobileStepPage();
}

/* ------------------------------------------------------------------ audio */

let audioStarting = null;

async function ensureAudio() {
  if (audio.ready) {
    if (audio.ctx && audio.ctx.state === 'suspended') {
      try {
        await audio.ctx.resume();
      } catch (error) {
        /* the next tap will try again */
      }
    }
    return true;
  }
  if (audioStarting) return audioStarting;

  audioStarting = (async () => {
    try {
      await audio.start();
      audio.setTempo(state.song.tempo);
      audio.setVolume(state.volume);
      audio.setMuted(state.muted);
      return true;
    } catch (error) {
      console.error(error);
      setMessage('Sound could not start in this browser. Try a different browser or device.');
      return false;
    } finally {
      audioStarting = null;
    }
  })();

  return audioStarting;
}

async function previewTrack(track, degree = null) {
  if (isTrackMuted(state.song, track.id)) return;

  const ok = await ensureAudio();
  if (!ok) return;

  if (track.kind === 'drum') {
    audio.playDrum(track.sound);
    return;
  }

  if (track.kind === 'chord') {
    for (const midi of chordMidis(currentChord(), state.song.keyIndex)) {
      audio.playNote(track.sound, midi, undefined, 0.55, 0.5);
    }
    return;
  }

  const note = degree ?? stepNote(state.song, state.section, track.id, 0);
  const midi = noteToMidi(track.id, note, state.song.keyIndex, state.song.scale);
  audio.playNote(track.sound, midi, undefined, 0.32);
}

function currentChord() {
  const palette = chordPalette(state.song.scale);
  return palette[state.chordChoice] || palette[0];
}

async function previewChord(chord) {
  if (isTrackMuted(state.song, 'chords')) return;
  const ok = await ensureAudio();
  if (!ok) return;
  for (const midi of chordMidis(chord, state.song.keyIndex)) {
    audio.playNote('keys', midi, undefined, 0.55, 0.5);
  }
}

/* ------------------------------------------------------------- song model */

function markChanged() {
  state.dirty = true;
  renderSaveState();
  renderPartTabs();
  scheduleAutosave();
}

let autosaveTimer = 0;

function scheduleAutosave() {
  window.clearTimeout(autosaveTimer);
  autosaveTimer = window.setTimeout(writeWorking, 320);
}

function writeWorking() {
  return persistWorking(window.localStorage, state.song);
}

/* ------------------------------------------------------------------ grid */

function buildGrid() {
  el.grid.replaceChildren();
  cellEls.clear();
  noteOpenButtons.clear();
  muteButtons.clear();
  const length = partSteps();

  const head = document.createElement('div');
  head.className = 'bg-grid-head';
  head.setAttribute('aria-hidden', 'true');

  const headLabel = document.createElement('div');
  headLabel.className = 'bg-head-label';
  headLabel.textContent = 'Instrument';
  head.append(headLabel);

  for (let step = 0; step < length; step += 1) {
    const marker = document.createElement('div');
    marker.className = step % 4 === 0 ? 'bg-step-number is-beat' : 'bg-step-number';
    marker.dataset.step = String(step);
    marker.textContent = String(step + 1);
    head.append(marker);
  }

  el.grid.append(head);

  for (const track of TRACKS) {
    const row = document.createElement('div');
    row.className = 'bg-track';
    row.dataset.track = track.id;
    row.style.setProperty('--track-color', track.color);

    const label = document.createElement('div');
    label.className = 'bg-track-label';

    const copy = document.createElement('span');
    copy.className = 'bg-track-copy';

    const name = document.createElement('span');
    name.className = 'bg-track-name';
    name.textContent = track.name;
    copy.append(name);

    if (track.kind === 'melodic') {
      const noteButton = document.createElement('button');
      noteButton.type = 'button';
      noteButton.className = 'bg-note-open';
      noteButton.addEventListener('click', () => selectMelodyTrack(track, { scroll: true }));
      noteOpenButtons.set(track.id, noteButton);
      copy.append(noteButton);
    } else {
      const noteReadout = document.createElement('span');
      noteReadout.className = 'bg-track-note';
      noteReadout.textContent = track.kind === 'chord' ? '3 notes together' : 'drum hit';
      copy.append(noteReadout);
    }

    const muteButton = document.createElement('button');
    muteButton.type = 'button';
    muteButton.className = 'bg-mute';
    muteButton.dataset.emoji = track.emoji;
    muteButton.addEventListener('click', () => handleTrackMute(track));
    muteButtons.set(track.id, muteButton);

    label.append(copy, muteButton);
    row.append(label);

    for (let step = 0; step < length; step += 1) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'bg-cell';
      if (step % 4 === 0) cell.classList.add('is-beat');
      cell.dataset.track = track.id;
      cell.dataset.step = String(step);
      cell.setAttribute('aria-pressed', 'false');
      cell.setAttribute('aria-label', `${track.name}, step ${step + 1}`);
      if (track.kind === 'melodic' || track.kind === 'chord') {
        const note = document.createElement('span');
        note.className = 'bg-cell-note';
        note.setAttribute('aria-hidden', 'true');
        cell.append(note);
      }
      if (track.kind !== 'drum') {
        // Drum hits have nothing to hold, so only notes get the drag edge.
        const grip = document.createElement('span');
        grip.className = 'bg-cell-grip';
        grip.setAttribute('aria-hidden', 'true');
        const hold = document.createElement('span');
        hold.className = 'bg-cell-hold';
        hold.setAttribute('aria-hidden', 'true');
        cell.append(grip, hold);
      }
      cell.addEventListener('click', () => handleStepClick(track, step));
      row.append(cell);
      cellEls.set(cellKey(track.id, step), cell);
    }

    el.grid.append(row);
  }

  renderGrid();
}

function renderGrid() {
  const pattern = state.song.patterns[state.section];
  const length = partSteps();

  /*
   * The pads are built once per part length. Opening a song with another
   * length has to build its own pads: repainting alone would leave the old
   * song's cells past the new end, or miss the pads past the old one.
   */
  if (cellEls.size !== TRACKS.length * length) {
    buildGrid();
    return;
  }
  for (const track of TRACKS) {
    const steps = pattern.steps[track.id] || [];
    for (let step = 0; step < length; step += 1) {
      const cell = cellEls.get(cellKey(track.id, step));
      if (!cell) continue;
      const on = steps[step] === true;
      const hold =
        track.kind === 'drum'
          ? { onset: -1, length: 0, held: false }
          : stepHold(state.song, state.section, track.id, step);
      const held = !on && hold.held;
      const beats = on
        ? stepLength(state.song, state.section, track.id, step)
        : held
          ? hold.length
          : 0;
      const heldText = beats > 1 ? `, holds ${beats} beats` : '';
      cell.classList.toggle('is-on', on);
      cell.classList.toggle('is-held', held);
      cell.setAttribute('aria-pressed', String(on));

      if (track.kind !== 'drum') {
        const badge = cell.querySelector('.bg-cell-hold');
        if (badge) badge.textContent = beats > 1 && (on || held) ? `×${beats}` : '';
        cell.title =
          on || held
            ? `${beats > 1 ? `Holds ${beats} beats. ` : ''}Drag the right edge, or press ← →, to change the hold.`
            : '';
      }

      if (track.kind === 'melodic') {
        const label = cell.querySelector('.bg-cell-note');
        // A held cell belongs to the note that started it, so it names that
        // note, not whatever was last planted on this step.
        const noteStep = held ? hold.onset : step;
        // The octave stays on the pad: with three octaves, "C" is not enough.
        const note = noteNameFor(
          track.id,
          stepNote(state.song, state.section, track.id, noteStep),
          state.song.keyIndex,
          state.song.scale
        );
        if (label) label.textContent = on ? note : '';
        cell.setAttribute(
          'aria-label',
          held
            ? `${track.name}, step ${step + 1}, ${note} held from step ${hold.onset + 1}`
            : `${track.name}, step ${step + 1}, ${note}${heldText}`
        );
      }

      if (track.kind === 'chord') {
        const label = cell.querySelector('.bg-cell-note');
        const chord = stepChord(state.song, state.section, held ? hold.onset : step);
        const name = chord ? chordLabel(chord, state.song.keyIndex) : '';
        if (label) label.textContent = on && name ? name : '';
        cell.setAttribute(
          'aria-label',
          held
            ? `${track.name}, step ${step + 1}${name ? `, ${name} chord` : ''} held from step ${hold.onset + 1}`
            : `${track.name}, step ${step + 1}${on && name ? `, ${name} chord` : ''}${heldText}`
        );
      }
    }

    if (track.kind === 'melodic') renderNoteSummary(track);
    renderTrackMute(track);
  }

  el.grid.setAttribute('aria-label', `Step grid for part ${state.section}`);
  applyMobileStepPage();
}

function renderTrackMute(track) {
  const button = muteButtons.get(track.id);
  if (!button) return;

  const muted = isTrackMuted(state.song, track.id);
  button.closest('.bg-track')?.classList.toggle('is-muted', muted);
  button.setAttribute('aria-pressed', String(muted));
  button.setAttribute('aria-label', `${muted ? 'Unmute' : 'Mute'} ${track.name}`);
  button.title = `${muted ? 'Unmute' : 'Mute'} ${track.name}`;
}

function renderNoteSummary(track) {
  const button = noteOpenButtons.get(track.id);
  if (!button) return;

  const pattern = state.song.patterns[state.section];
  const notes = new Set();
  const length = partSteps();
  for (let step = 0; step < length; step += 1) {
    if (pattern.steps[track.id]?.[step] === true) {
      notes.add(stepNote(state.song, state.section, track.id, step));
    }
  }

  const count = notes.size;
  button.textContent = count ? `🎹 ${count} note${count === 1 ? '' : 's'}` : '🎹 Piano';
  button.title = `Edit ${track.name} in the melody piano`;
  button.setAttribute('aria-label', `Edit ${track.name} melody in the piano`);
}

function selectMelodyTrack(track, { scroll = false } = {}) {
  state.melodyTrack = track.id;
  renderMelody();
  if (scroll) setMobileView('piano');
  setMessage(`Melody piano: ${track.name}. Tap a note row and a step.`);
}

function handleStepClick(track, step) {
  if (performance.now() < suppressClickUntil) return;

  // Tapping the held part of a note takes the whole note away, so a long note
  // never hides a step the kid cannot get at.
  const hold = stepHold(state.song, state.section, track.id, step);
  if (hold.held) {
    toggleStep(state.song, state.section, track.id, hold.onset);
    markChanged();
    renderGrid();
    renderChords();
    renderMelody();
    setMessage(`${track.name}: note removed.`);
    return;
  }

  if (track.kind === 'chord') {
    const result = placeChord(state.song, state.section, step, currentChord());
    if (!result) return;
    if (result.on) {
      previewChord(result.chord);
      setMessage('Chord planted. Drag its right edge to hold it longer.');
    }
    markChanged();
    renderGrid();
    renderChords();
    return;
  }

  const on = toggleStep(state.song, state.section, track.id, step);
  if (on === null) return;

  if (on) {
    previewTrack(
      track,
      track.kind === 'melodic'
        ? stepNote(state.song, state.section, track.id, step)
        : null
    );
    setMessage(`${track.name}: note planted. Drag its right edge to hold it longer.`);
  }

  if (track.kind === 'melodic') {
    state.melodyTrack = track.id;
    setSongMelody(state.song, track.id);
  }
  markChanged();
  renderGrid();
  renderMelody();
}

function handleTrackMute(track) {
  const muted = toggleTrackMute(state.song, track.id);
  if (muted === null) return;
  renderTrackMute(track);
  if (!muted) previewTrack(track);
  markChanged();
}

/* ------------------------------------------------------------ chord shelf */

function renderChords() {
  if (!el.chordShelf) return;

  const palette = chordPalette(state.song.scale);
  state.chordChoice = Math.min(palette.length - 1, Math.max(0, state.chordChoice));

  el.chordShelf.replaceChildren(
    ...palette.map((chord, index) => {
      const name = chordLabel(chord, state.song.keyIndex);

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bg-chord-choice';
      button.dataset.chord = String(index);
      button.setAttribute('aria-pressed', String(index === state.chordChoice));
      button.setAttribute('aria-label', `${name} chord`);
      button.title = `${name} chord — then tap a step in the Chords row`;

      const label = document.createElement('span');
      label.className = 'bg-chord-choice-name';
      label.textContent = name;

      const kind = document.createElement('small');
      kind.textContent = chord.quality;

      button.append(label, kind);
      button.addEventListener('click', () => chooseChord(index));
      return button;
    })
  );

  if (el.chordReadout) {
    const active = palette[state.chordChoice];
    el.chordReadout.textContent = `${chordLabel(active, state.song.keyIndex)} — tap a step in the Chords row to plant it.`;
  }
}

function chooseChord(index) {
  const palette = chordPalette(state.song.scale);
  if (!palette[index]) return;
  state.chordChoice = index;
  renderChords();
  previewChord(palette[index]);
}

/* ---------------------------------------------------------- melody piano */

/*
 * Three octaves do not always fit on a phone, so the piano opens at its lowest
 * note with the higher ones a swipe away, the way a real keyboard starts low.
 */
function scrollPianoToRoot() {
  const scroller = el.melodyScroll;
  if (!scroller) return;
  scroller.scrollTop = scroller.scrollHeight;
}

function buildMelodyTabs() {
  el.melodyTabs.replaceChildren(
    ...MELODY_TRACKS.map((track) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bg-melody-tab';
      button.dataset.track = track.id;
      button.style.setProperty('--track-color', track.color);
      button.textContent = `${track.emoji} ${track.name}`;
      button.addEventListener('click', () => selectMelodyTrack(track));
      return button;
    })
  );
}

function renderMelody() {
  const track = MELODY_TRACKS.find((entry) => entry.id === state.melodyTrack) || MELODY_TRACKS[0];
  state.melodyTrack = track.id;
  const scale = SCALES.find((entry) => entry.id === state.song.scale) || SCALES[0];
  const signature = `${state.section}|${track.id}|${scale.id}|${state.song.keyIndex}|${partSteps()}`;

  if (signature !== pianoSignature) {
    buildMelodyGrid(track, scale);
    pianoSignature = signature;
  }

  for (const tab of el.melodyTabs.querySelectorAll('.bg-melody-tab')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.track === track.id));
  }

  const label = keyName(state.song.keyIndex, scale.id);
  el.melodyReadout.textContent = `${track.name} · ${label}`;
  el.mobileMelody.value = track.id;
  el.melodyGrid.setAttribute('aria-label', `Melody piano for ${track.name}, part ${state.section}, ${label}`);
  paintMelody(track, scale);
  applyMobileStepPage();
}

function buildMelodyGrid(track, scale) {
  el.melodyGrid.replaceChildren();
  pianoCellEls.clear();

  const head = document.createElement('div');
  head.className = 'bg-melody-columns';
  const corner = document.createElement('div');
  corner.className = 'bg-melody-corner';
  corner.textContent = 'Note';
  head.append(corner);
  const length = partSteps();
  for (let step = 0; step < length; step += 1) {
    const marker = document.createElement('div');
    marker.className = step % 4 === 0 ? 'bg-step-number is-beat' : 'bg-step-number';
    marker.dataset.step = String(step);
    marker.textContent = String(step + 1);
    head.append(marker);
  }
  head.setAttribute('aria-hidden', 'true');
  el.melodyGrid.append(head);

  for (let degree = scaleDegreeCount(scale.id) - 1; degree >= 0; degree -= 1) {
    const row = document.createElement('div');
    row.className = 'bg-melody-row';
    row.style.setProperty('--track-color', track.color);

    const key = document.createElement('div');
    key.className = 'bg-melody-key';
    const name = noteNameFor(track.id, degree, state.song.keyIndex, scale.id);
    const nameEl = document.createElement('span');
    nameEl.className = 'bg-melody-key-name';
    nameEl.textContent = name;
    key.append(nameEl);
    if (degree === 0) {
      const root = document.createElement('span');
      root.className = 'bg-melody-key-tag';
      root.textContent = 'root';
      key.append(root);
    }
    key.setAttribute('aria-hidden', 'true');
    row.append(key);

    for (let step = 0; step < length; step += 1) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'bg-melody-cell';
      if (step % 4 === 0) cell.classList.add('is-beat');
      if (degree === 0) cell.classList.add('is-root');
      cell.dataset.track = track.id;
      cell.dataset.degree = String(degree);
      cell.dataset.step = String(step);
      cell.setAttribute('aria-pressed', 'false');
      const grip = document.createElement('span');
      grip.className = 'bg-cell-grip';
      grip.setAttribute('aria-hidden', 'true');
      const badge = document.createElement('span');
      badge.className = 'bg-cell-hold';
      badge.setAttribute('aria-hidden', 'true');
      cell.append(grip, badge);
      cell.addEventListener('click', () => handleMelodyClick(track, degree, step));
      row.append(cell);
      pianoCellEls.set(pianoKey(track.id, degree, step), cell);
    }

    el.melodyGrid.append(row);
  }
}

function paintMelody(track, scale) {
  const pattern = state.song.patterns[state.section];
  const length = partSteps();
  for (let degree = 0; degree < scaleDegreeCount(scale.id); degree += 1) {
    for (let step = 0; step < length; step += 1) {
      const cell = pianoCellEls.get(pianoKey(track.id, degree, step));
      if (!cell) continue;
      const on =
        pattern.steps[track.id]?.[step] === true &&
        stepNote(state.song, state.section, track.id, step) === degree;
      cell.classList.toggle('is-on', on);
      cell.setAttribute('aria-pressed', String(on));
      const hold = stepHold(state.song, state.section, track.id, step);
      const held =
        !on &&
        hold.held &&
        stepNote(state.song, state.section, track.id, hold.onset) === degree;
      cell.classList.toggle('is-held', held);
      const name = noteNameFor(track.id, degree, state.song.keyIndex, scale.id);
      const beats = on
        ? stepLength(state.song, state.section, track.id, step)
        : held
          ? hold.length
          : 0;
      const badge = cell.querySelector('.bg-cell-hold');
      if (badge) badge.textContent = beats > 1 && (on || held) ? `×${beats}` : '';
      cell.title =
        on || held
          ? `${beats > 1 ? `Holds ${beats} beats. ` : ''}Drag the right edge, or press ← →, to change the hold.`
          : '';
      cell.setAttribute(
        'aria-label',
        held
          ? `${track.name}, step ${step + 1}, ${name} held from step ${hold.onset + 1}. Tap to remove.`
          : `${track.name}, step ${step + 1}, ${name}. ${
              on
                ? beats > 1
                  ? `Holds ${beats} beats. Tap to remove.`
                  : 'Tap to remove.'
                : 'Tap to plant.'
            }`
      );
    }
  }
}

function handleMelodyClick(track, degree, step) {
  if (performance.now() < suppressClickUntil) return;
  const pattern = state.song.patterns[state.section];
  if (!pattern) return;

  const hold = stepHold(state.song, state.section, track.id, step);
  if (hold.held && stepNote(state.song, state.section, track.id, hold.onset) === degree) {
    toggleStep(state.song, state.section, track.id, hold.onset);
    markChanged();
    renderGrid();
    renderMelody();
    setMessage(`${track.name}: note removed.`);
    return;
  }

  const on = pattern.steps[track.id]?.[step] === true;
  const current = stepNote(state.song, state.section, track.id, step);

  if (on && current === degree) {
    toggleStep(state.song, state.section, track.id, step);
  } else {
    if (!on) toggleStep(state.song, state.section, track.id, step);
    setStepNote(state.song, state.section, track.id, step, degree);
    previewTrack(track, degree);
  }

  // A note makes this instrument the one the song was written on.
  setSongMelody(state.song, track.id);
  markChanged();
  renderGrid();
  renderMelody();
}

/* ------------------------------------------------------------ note lengths */

const resize = {
  pointerId: null,
  trackId: null,
  onset: -1,
  startX: 0,
  stepWidth: 44,
  startLength: 1,
  lastLength: 1,
  moved: false,
  cell: null,
};

let suppressClickUntil = 0;

/* Which note a pointer landed on, if it can be stretched. */
function resizeTarget(event) {
  const cell = event.target.closest?.('.bg-cell, .bg-melody-cell');
  if (!cell) return null;
  const track = TRACKS.find((entry) => entry.id === cell.dataset.track);
  // A drum hit is a single hit; only notes and chords can hold.
  if (!track || track.kind === 'drum') return null;

  const hold = stepHold(state.song, state.section, track.id, Number(cell.dataset.step));
  if (hold.onset < 0) return null;

  if (track.kind === 'melodic') {
    const degree = Number(cell.dataset.degree);
    if (
      Number.isFinite(degree) &&
      stepNote(state.song, state.section, track.id, hold.onset) !== degree
    ) {
      return null;
    }
  }

  return { cell, track, hold };
}

function startResize(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const target = resizeTarget(event);
  if (!target) return;

  resize.pointerId = event.pointerId;
  resize.trackId = target.track.id;
  resize.onset = target.hold.onset;
  resize.startX = event.clientX;
  resize.stepWidth = Math.max(8, target.cell.getBoundingClientRect().width);
  resize.startLength = target.hold.length;
  resize.lastLength = target.hold.length;
  resize.moved = false;
  resize.cell = target.cell;
  target.cell.classList.add('is-resizing');

  window.addEventListener('pointermove', moveResize);
  window.addEventListener('pointerup', endResize);
  window.addEventListener('pointercancel', endResize);
}

function moveResize(event) {
  if (resize.onset < 0) return;
  const steps = Math.round((event.clientX - resize.startX) / resize.stepWidth);
  const next = setStepLength(
    state.song,
    state.section,
    resize.trackId,
    resize.onset,
    resize.startLength + steps
  );
  if (next === null) return;
  if (Math.abs(event.clientX - resize.startX) > 4) resize.moved = true;

  if (next !== resize.lastLength) {
    resize.lastLength = next;
    markChanged();
    renderGrid();
    renderMelody();
  }
  if (event.cancelable) event.preventDefault();
}

function endResize(event) {
  window.removeEventListener('pointermove', moveResize);
  window.removeEventListener('pointerup', endResize);
  window.removeEventListener('pointercancel', endResize);

  if (resize.onset >= 0 && resize.moved) {
    // The pointerup that ends a drag still fires a click on the pad; skip it so
    // stretching a note never deletes it.
    suppressClickUntil = performance.now() + 400;
    const beats = stepLength(state.song, state.section, resize.trackId, resize.onset);
    setMessage(beats === 1 ? 'Note holds 1 beat.' : `Note holds ${beats} beats.`);
  }

  resize.cell?.classList.remove('is-resizing');
  resize.pointerId = null;
  resize.onset = -1;
  resize.moved = false;
  resize.cell = null;
  if (event?.cancelable) event.preventDefault();
}

el.grid.addEventListener('pointerdown', startResize);
if (el.melodyGrid) el.melodyGrid.addEventListener('pointerdown', startResize);

/* Lengthen and shorten a focused note with the arrow keys. */
function resizeWithKey(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;

  const cell = event.target.closest?.('.bg-cell, .bg-melody-cell');
  if (!cell) return;
  const track = TRACKS.find((entry) => entry.id === cell.dataset.track);
  if (!track || track.kind === 'drum') return;

  const hold = stepHold(state.song, state.section, track.id, Number(cell.dataset.step));
  if (hold.onset < 0) return;

  if (track.kind === 'melodic') {
    const degree = Number(cell.dataset.degree);
    if (
      Number.isFinite(degree) &&
      stepNote(state.song, state.section, track.id, hold.onset) !== degree
    ) {
      return;
    }
  }

  // The arrows belong to the note while it has focus, not to the page.
  event.preventDefault();
  const direction = event.key === 'ArrowRight' ? 1 : -1;
  const next = setStepLength(
    state.song,
    state.section,
    track.id,
    hold.onset,
    hold.length + direction
  );

  if (next === null) {
    setMessage('Tap a pad first, then use the arrows to hold its note longer.');
    return;
  }
  if (next === hold.length) {
    setMessage(
      direction < 0
        ? 'A note always holds at least 1 beat.'
        : 'A note cannot hold past the end of the part.'
    );
    return;
  }

  markChanged();
  renderGrid();
  renderMelody();
  setMessage(next === 1 ? 'Note holds 1 beat.' : `Note holds ${next} beats.`);
}

el.grid.addEventListener('keydown', resizeWithKey);
if (el.melodyGrid) el.melodyGrid.addEventListener('keydown', resizeWithKey);

/* ------------------------------------------------------------- part tabs */

function renderPartTabs() {
  el.partTabs.replaceChildren(
    ...SECTION_IDS.map((section) => {
      const pattern = state.song.patterns[section];
      const sounds = countSteps(pattern);

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bg-part-tab';
      button.dataset.part = section;
      button.setAttribute('aria-pressed', String(section === state.section));

      const letter = document.createElement('span');
      letter.className = 'bg-part-letter';
      letter.textContent = section;

      const meta = document.createElement('span');
      meta.className = 'bg-part-meta';
      meta.textContent = sounds === 0 ? 'empty' : `${sounds} sound${sounds === 1 ? '' : 's'}`;

      button.append(letter, meta);
      button.addEventListener('click', () => selectSection(section));
      return button;
    })
  );

  el.clearPart.disabled = isPatternEmpty(state.song.patterns[state.section]);
  el.mobileClearPart.disabled = el.clearPart.disabled;
  el.mobilePart.value = state.section;
}

function applyMobileStepPage() {
  const nextSize = stepPageSize();
  if (nextSize !== mobileStepPageSize) {
    const firstVisibleStep = mobileStepPage * mobileStepPageSize;
    mobileStepPageSize = nextSize;
    mobileStepPage = Math.floor(firstVisibleStep / nextSize);
  }

  const steps = partSteps();
  const pageCount = Math.ceil(steps / mobileStepPageSize);
  mobileStepPage = Math.min(pageCount - 1, Math.max(0, mobileStepPage));
  const start = mobileStepPage * mobileStepPageSize;
  const end = Math.min(start + mobileStepPageSize, steps);

  // Pads only spread over the steps this part really has: a one-bar part must
  // not leave empty columns trailing after its four pads.
  el.studio.dataset.stepCols = String(Math.min(mobileStepPageSize, steps));
  for (const root of [el.grid, el.melodyGrid]) {
    for (const cell of root.querySelectorAll('[data-step]')) {
      const step = Number(cell.dataset.step);
      cell.classList.toggle('is-page-hidden', step < start || step >= end);
    }
  }

  renderPageReadout();
  if (el.mobilePageCountText) {
    el.mobilePageCountText.textContent = `${mobileStepPage + 1}/${pageCount}`;
  }
  if (el.mobilePageCount) {
    el.mobilePageCount.title = `Page ${mobileStepPage + 1} of ${pageCount} · steps ${
      start + 1
    }–${end}`;
  }
  syncToastTop();
  el.mobilePagePrev.disabled = mobileStepPage === 0;
  el.mobilePageNext.disabled = mobileStepPage >= pageCount - 1;

  const first = start + 1;
  const last = end;
  const scale = SCALES.find((entry) => entry.id === state.song.scale) || SCALES[0];
  const track = MELODY_TRACKS.find((entry) => entry.id === state.melodyTrack) || MELODY_TRACKS[0];
  const scaleLabel = keyName(state.song.keyIndex, scale.id);
  el.grid.setAttribute('aria-label', `Step grid for part ${state.section}, steps ${first} to ${last}`);
  el.melodyGrid.setAttribute(
    'aria-label',
    `Melody piano for ${track.name}, part ${state.section}, ${scaleLabel}, ${MELODY_OCTAVES} octaves, steps ${first} to ${last}`
  );
}

/*
 * The step readout names the visible steps. When Follow is off the music can
 * move to another page by itself, so the readout also names the steps that are
 * really sounding — nothing plays off-screen without saying so.
 */
function renderPageReadout() {
  if (!el.mobilePageLabel) return;

  const steps = partSteps();
  const start = mobileStepPage * mobileStepPageSize;
  const end = Math.min(start + mobileStepPageSize, steps);
  const scale = SCALES.find((entry) => entry.id === state.song.scale) || SCALES[0];
  const track = MELODY_TRACKS.find((entry) => entry.id === state.melodyTrack) || MELODY_TRACKS[0];
  const scaleLabel = keyName(state.song.keyIndex, scale.id);
  const subject =
    el.studio.dataset.mobileView === 'piano'
      ? `${track.name} · ${scaleLabel}`
      : `Part ${state.section} · ${scaleLabel}`;

  const away = offscreenPlayhead(start, steps);
  const readout = `${subject} · ${start + 1}–${end} / ${steps}`;
  const text = away ? `▶ Tap ${away.from}–${away.to} · ${readout}` : readout;

  /* The loop paints every step, so only touch the DOM when the readout changes. */
  if (text === el.mobilePageLabel.textContent) return;

  el.mobilePageLabel.textContent = text;
  el.mobilePageLabel.dataset.offscreen = String(Boolean(away));
  el.mobilePageLabel.title = away
    ? `The music is playing steps ${away.from}–${away.to}. Tap here to jump to them, or turn Follow on to keep up.`
    : `Steps ${start + 1}–${end} of ${steps}`;

  /* The warning is also the door: while it shows, the readout is a jump button. */
  if (away) {
    el.mobilePageLabel.setAttribute('role', 'button');
    el.mobilePageLabel.tabIndex = 0;
    el.mobilePageLabel.setAttribute(
      'aria-label',
      `The music is playing steps ${away.from}–${away.to}. Jump to those steps.`
    );
  } else {
    el.mobilePageLabel.removeAttribute('role');
    el.mobilePageLabel.removeAttribute('tabindex');
    el.mobilePageLabel.removeAttribute('aria-label');
  }

  renderFollow();
  if (away) {
    el.follow.title = `The music is on steps ${away.from}–${away.to} — turn Follow on to watch`;
  }
}

/* Stand the view on the page the playhead is really on. */
function jumpToPlayingPage() {
  if (!transport.playing || state.playStep === null) return;

  const steps = partSteps();
  const pageCount = Math.max(1, Math.ceil(steps / mobileStepPageSize));
  mobileStepPage = Math.min(pageCount - 1, Math.floor(state.playStep / mobileStepPageSize));
  applyMobileStepPage();

  const first = mobileStepPage * mobileStepPageSize + 1;
  const last = Math.min(first + mobileStepPageSize - 1, steps);
  setMessage(
    `Showing steps ${first}–${last} — turn Follow on to keep up with the music.`
  );
}

/* Which page the playhead is on, when the kid asked the view to stay put. */
function offscreenPlayhead(start, steps) {
  if (state.follow || !transport.playing || state.playStep === null) return null;
  if (state.playStep >= start && state.playStep < start + mobileStepPageSize) return null;
  const from = Math.floor(state.playStep / mobileStepPageSize) * mobileStepPageSize + 1;
  return { from, to: Math.min(from + mobileStepPageSize - 1, steps) };
}

/*
 * Messages float over the stage. Park them just under the control bar (and the
 * chord shelf when it stacks below it) so the Chords row and the bar stay
 * readable; the toast is pointer-inert, so it can no longer hide a tap target.
 */
function syncToastTop() {
  if (!el.mobileBar) return;
  const scroller =
    el.studio.dataset.mobileView === 'piano' ? el.melodyScroll : el.gridScroll;
  if (!scroller || !scroller.offsetParent) return;
  const box = scroller.getBoundingClientRect();
  const head = scroller.querySelector('.bg-grid-head, .bg-melody-columns');
  const headBox = head ? head.getBoundingClientRect() : null;
  const root = document.documentElement;
  // The step-number strip at the top of the stage holds no controls.
  const top = headBox ? headBox.top : box.top;
  const height = headBox ? Math.max(12, headBox.height - 1) : 15;
  root.style.setProperty('--bg-toast-top', `${top.toFixed(2)}px`);
  root.style.setProperty('--bg-toast-height', `${height.toFixed(2)}px`);
  root.style.setProperty('--bg-toast-left', `${(box.left + box.width / 2).toFixed(2)}px`);
  root.style.setProperty('--bg-toast-max', `${Math.max(80, box.width - 8).toFixed(2)}px`);
}

function changeMobileStepPage(delta) {
  const pageCount = Math.ceil(partSteps() / mobileStepPageSize);
  mobileStepPage = Math.min(pageCount - 1, Math.max(0, mobileStepPage + delta));
  applyMobileStepPage();
}

window.addEventListener('resize', () =>
  window.requestAnimationFrame(() => {
    applyMobileStepPage();
    if (el.studio.dataset.mobileView === 'songs') renderLibrary();
  })
);

function selectSection(section) {
  if (!SECTION_IDS.includes(section) || section === state.section) return;

  state.section = section;
  renderPartTabs();
  renderGrid();
  renderMelody();

  const active = el.partTabs.querySelector(`[data-part="${section}"]`);
  if (active) active.focus({ preventScroll: true });

  if (transport.playing === 'part') {
    restartPartLoop(section);
  }
}

function restartPartLoop(section) {
  if (!audio.ctx) return;
  transport.sequence = [section];
  transport.stepIndex = 0;
  transport.scheduled = [];
  transport.nextStepTime = audio.ctx.currentTime + 0.06;
  state.playKey = null;
  el.transportStatus.textContent = `Looping part ${section}`;
}

/*
 * A new part length starts the loop again, so the steps already booked at the
 * old length are dropped instead of sounding against the new pads.
 */
function restartLoopAtStart() {
  if (!transport.playing || !audio.ctx) return;
  transport.stepIndex = 0;
  transport.scheduled = [];
  transport.nextStepTime = audio.ctx.currentTime + 0.06;
  state.playKey = null;
}

/* ----------------------------------------------------------------- order */

function renderChain() {
  const chain = chainForPlayback(state.song);
  el.chainList.replaceChildren(
    ...chain.map((section, index) => {
      const block = document.createElement('button');
      block.type = 'button';
      block.className = 'bg-chain-block';
      block.dataset.part = section;
      block.dataset.index = String(index);
      block.title = 'Tap to take this part out of the song';
      block.setAttribute('aria-label', `Remove part ${section}, song position ${index + 1}`);

      const letter = document.createElement('span');
      letter.className = 'bg-chain-letter';
      letter.textContent = section;

      const cross = document.createElement('span');
      cross.className = 'bg-chain-cross';
      cross.setAttribute('aria-hidden', 'true');
      cross.textContent = '×';

      block.append(letter, cross);
      block.addEventListener('click', () => {
        removeChainSection(state.song, index);
        markChanged();
        renderChain();
      });
      return block;
    })
  );

  el.chainCount.textContent = `${chain.length} part${chain.length === 1 ? '' : 's'} · loops until you stop`;
  const full = chain.length >= MAX_CHAIN;
  for (const button of el.addButtons.querySelectorAll('button')) {
    button.disabled = full;
  }
}

function buildAddButtons() {
  el.addButtons.replaceChildren(
    ...SECTION_IDS.map((section) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bg-btn ghost small';
      button.textContent = `+ ${section}`;
      button.setAttribute('aria-label', `Add part ${section} to the song order`);
      button.addEventListener('click', () => {
        if (!addChainSection(state.song, section)) {
          setMessage(`Song order is full — take a part out to add another.`);
          return;
        }
        markChanged();
        renderChain();
      });
      return button;
    })
  );
}

/* --------------------------------------------------------------- library */

/*
 * One shared question dialog. The answers are big buttons with the song names
 * on them, and closing it — including with Escape — always means "keep my
 * work", never "throw it away".
 */
let confirmAnswer = null;

function askKid(prompt) {
  if (el.confirmDialog.open) el.confirmDialog.close('cancel');
  el.confirmTitle.textContent = prompt.title;
  el.confirmBody.textContent = prompt.body;
  el.confirmYes.textContent = prompt.confirmLabel || 'Yes';
  el.confirmCancel.textContent = prompt.cancelLabel || 'Keep editing';
  el.confirmDialog.returnValue = 'cancel';
  el.confirmDialog.showModal();
  el.confirmCancel.focus();
  return new Promise((resolve) => {
    confirmAnswer = resolve;
  });
}

el.confirmYes.addEventListener('click', () => el.confirmDialog.close('yes'));
el.confirmCancel.addEventListener('click', () => el.confirmDialog.close('cancel'));
el.confirmDialog.addEventListener('close', () => {
  const answer = el.confirmDialog.returnValue === 'yes';
  const resolve = confirmAnswer;
  confirmAnswer = null;
  if (resolve) resolve(answer);
});

function renderLibrary() {
  const page = libraryPage({
    songs: library,
    page: mobileLibraryPage,
    pageSize: libraryPageSize(),
  });
  // Deleting the last song on the page folds the list back to a real page.
  mobileLibraryPage = page.page;

  el.libraryCount.textContent = page.countLabel;
  el.libraryPageLabel.textContent = page.label;
  el.libraryPagePrev.disabled = !page.canPrev;
  el.libraryPageNext.disabled = !page.canNext;
  el.songList.classList.toggle('is-empty', library.length === 0);

  if (!library.length) {
    const empty = document.createElement('div');
    empty.className = 'bg-library-empty';

    const mark = document.createElement('span');
    mark.className = 'bg-library-empty-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '🌱';

    const text = document.createElement('p');
    text.className = 'bg-library-empty-text';
    text.textContent =
      'Your songs will live here. Make something you like, press Save song, and it waits for you next time. Press New song whenever you want a fresh start.';

    const start = document.createElement('button');
    start.type = 'button';
    start.className = 'bg-btn accent bg-library-empty-action';
    start.textContent = 'Make a song';
    start.addEventListener('click', () => startNewSong());

    empty.append(mark, text, start);
    el.songList.replaceChildren(empty);
    return;
  }

  el.songList.replaceChildren(
    ...page.songs.map((song) => {
      const current = Boolean(song.id) && song.id === state.song.id;
      const item = document.createElement('article');
      item.className = current ? 'bg-song is-current' : 'bg-song';

      const load = document.createElement('button');
      load.type = 'button';
      load.className = 'bg-song-load';
      load.setAttribute('aria-label', current ? `${song.name}, open now` : `Load ${song.name}`);
      if (current) load.setAttribute('aria-current', 'true');

      const name = document.createElement('span');
      name.className = 'bg-song-name';
      name.textContent = song.name;

      if (current) {
        const now = document.createElement('span');
        now.className = 'bg-song-now';
        now.textContent = 'Now open';
        name.append(' ', now);
      }

      const meta = document.createElement('span');
      meta.className = 'bg-song-meta';
      const parts = chainForPlayback(song).length;
      meta.textContent = `${song.tempo} BPM · ${parts} part${parts === 1 ? '' : 's'} · ${keyName(
        song.keyIndex,
        song.scale
      )}`;

      load.append(name, meta);
      load.addEventListener('click', () => loadSong(song));

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'bg-song-delete';
      remove.textContent = '🗑';
      remove.setAttribute('aria-label', `Delete ${song.name}`);
      remove.addEventListener('click', () => deleteSong(song));

      item.append(load, remove);
      return item;
    })
  );
}

async function loadSong(entry) {
  const song = normalizeSong(entry);
  if (!song) return;

  if (song.id && song.id === state.song.id) {
    setMessage(`“${song.name}” is already open.`);
    return;
  }

  // An untouched starter beat is dirty but not work a kid would miss, so only
  // real edits get the question.
  const kept = await askBefore({
    shouldAsk: state.dirty && isUnsaved(state.song, library),
    prompt: discardPrompt({ kind: 'open', currentName: state.song.name, targetName: song.name }),
    ask: askKid,
  });
  if (!kept) {
    setMessage(`Kept “${state.song.name}”. Nothing was thrown away.`);
    return;
  }

  stopPlayback();
  el.draftNotice.hidden = true;
  state.song = song;
  state.section = 'A';
  state.melodyTrack = songMelody(song);
  mobileStepPage = 0;
  state.dirty = false;
  writeWorking();
  renderAll();
  setMobileView('beat');
  el.studio.scrollTop = 0;
  setMessage(`Loaded “${song.name}”. Have fun with it.`);
}

async function deleteSong(entry) {
  const wasOpen = entry.id === state.song.id;
  const ok = await askBefore({
    shouldAsk: true,
    prompt: deletePrompt({ name: entry.name, isOpen: wasOpen }),
    ask: askKid,
  });
  if (!ok) {
    setMessage(`Kept “${entry.name}”.`);
    return;
  }

  const nextLibrary = removeSong(library, entry.id);
  if (!writeLibrary(nextLibrary)) {
    setMessage('Could not delete — this browser blocked storage. Try again.');
    return;
  }
  library = nextLibrary;

  if (wasOpen) {
    // The music stays on screen as an unsaved song instead of vanishing.
    state.song.id = null;
    markChanged();
  }

  renderLibrary();
  renderSaveState();
  setMessage(
    wasOpen
      ? `Deleted “${entry.name}”. It stays open here — press Save song to keep it.`
      : `Deleted “${entry.name}”.`
  );
}

function writeLibrary(songs = library) {
  return persistLibrary(window.localStorage, songs);
}

/* ------------------------------------------------------------------ save */

function renderSaveState() {
  const badge = saveBadge(state.song, state.dirty);
  el.songName.textContent = state.song.name;
  el.saveState.textContent = badge.label;
  el.saveState.dataset.state = badge.kind;
  el.mobileSongName.textContent = state.song.name;
  el.mobileSongName.title = state.song.name;
  el.mobileSongState.textContent = badge.label;
  el.mobileSongState.dataset.state = badge.kind;
  if (el.mobileStateDot) {
    // At 480px landscape the page chip carries the state as a small dot.
    el.mobileStateDot.dataset.state = badge.kind;
    el.mobileStateDot.title = badge.label;
  }
  if (el.mobileStateBadge) {
    // Views without a pager keep the state as a word in the bar instead.
    el.mobileStateBadge.textContent = badge.short;
    el.mobileStateBadge.dataset.state = badge.kind;
  }
  if (el.mobileSongShort) {
    // The compact chip on short landscape screens has room for one clear word.
    el.mobileSongShort.textContent = badge.short;
    el.mobileSongShort.dataset.state = badge.kind;
  }
}

function warnLibraryFull() {
  setMessage('My Songs is full. Delete a song before saving a new one.');
}

function openSaveDialog() {
  if (!libraryHasRoom(library, state.song.id)) {
    warnLibraryFull();
    return;
  }

  el.nameInput.value = state.song.name;
  el.saveDialog.returnValue = 'cancel';
  el.saveDialog.showModal();
  el.nameInput.focus();
  el.nameInput.select();
}

function commitSave(rawName) {
  if (!libraryHasRoom(library, state.song.id)) {
    warnLibraryFull();
    return;
  }

  const previousName = state.song.name;
  const wasSaved = Boolean(state.song.id);
  const name = cleanName(rawName, 'Untitled song');
  state.song.name = name;
  if (!state.song.id) state.song.id = makeId();

  const nextLibrary = upsertSong(library, state.song);
  if (!writeLibrary(nextLibrary)) {
    state.dirty = true;
    renderSaveState();
    setMessage('Could not save — this browser blocked storage. Try again or use another browser.');
    return;
  }
  library = nextLibrary;
  mobileLibraryPage = 0;
  writeWorking();

  state.dirty = false;
  el.draftNotice.hidden = true;
  renderSaveState();
  renderLibrary();
  setMessage(
    wasSaved && previousName !== name
      ? `Renamed to “${name}”.`
      : `Saved “${name}” to My Songs.`
  );
}

/* ------------------------------------------------------------------- new */

function startFreshSong(prefix) {
  stopPlayback();
  state.song = freshSong(library);
  state.section = 'A';
  /*
   * The new song keeps the starter's own melody instrument instead of borrowing
   * the last song's: an untouched starter has to stay identical to what
   * `freshSong` made, or it counts as unsaved work the kid never did (and the
   * draft banner would greet them after a reload).
   */
  state.melodyTrack = songMelody(state.song);
  mobileStepPage = 0;
  // A starter nobody has touched is a draft, not unsaved work: the chip says
  // "Draft" until the kid actually changes something.
  state.dirty = false;
  writeWorking();
  renderAll();
  setMobileView('beat');
  el.draftNotice.hidden = true;
  setMessage(
    `${prefix} “${state.song.name}” has a starter beat in part A — change anything you like.`
  );
}

async function startNewSong() {
  const kept = await askBefore({
    shouldAsk: state.dirty && isUnsaved(state.song, library),
    prompt: discardPrompt({ kind: 'new', currentName: state.song.name }),
    ask: askKid,
  });
  if (!kept) {
    setMessage(`Kept “${state.song.name}”. Nothing was thrown away.`);
    return;
  }

  startFreshSong('Fresh page!');
}

/* -------------------------------------------------------------- surprise */

async function startRandomSong() {
  // A surprise is work too: never throw one away without asking first.
  const kept = await askBefore({
    shouldAsk: state.dirty && isUnsaved(state.song, library),
    prompt: discardPrompt({ kind: 'new', currentName: state.song.name }),
    ask: askKid,
  });
  if (!kept) {
    setMessage(`Kept “${state.song.name}”. Nothing was thrown away.`);
    return;
  }

  const surprise = randomSong({ songs: library });
  stopPlayback();
  state.song = surprise.song;
  state.section = 'A';
  state.melodyTrack = songMelody(state.song);
  mobileStepPage = 0;
  // The tune is already music the kid would miss, so it counts as unsaved.
  state.dirty = true;
  writeWorking();
  renderAll();
  setMobileView('beat');
  el.draftNotice.hidden = true;
  setMessage(
    `${surprise.genre.emoji} ${surprise.genre.name}! A random tune appeared — press Play, or change anything you like.`
  );
}

async function discardDraft() {
  const ok = await askBefore({
    shouldAsk: true,
    prompt: {
      title: 'Discard this draft?',
      body: `“${state.song.name}” is not in My Songs yet, so throwing it away means it is gone for good.`,
      confirmLabel: 'Discard it',
      cancelLabel: 'Keep it',
    },
    ask: askKid,
  });
  if (!ok) return;
  startFreshSong('Draft discarded.');
}

/* -------------------------------------------------------------- transport */

/* Start every voice planted on one step, and hand back what sounded. */
function triggerStep(sectionId, localStep, when) {
  if (!state.song.patterns[sectionId]) return [];

  const voices = stepVoices(state.song, sectionId, localStep);
  for (const voice of voices) {
    if (voice.kind === 'drum') {
      audio.playDrum(voice.sound, when);
    } else {
      audio.playNote(
        voice.sound,
        voice.midi,
        when,
        voice.duration,
        voice.level ?? 1,
        voice.beats ?? 1
      );
    }
  }
  return voices;
}

/*
 * The loop's own log. A page can set `window.__beatGardenTrace = []` before it
 * presses play, and every step the scheduler hands to the audio engine lands
 * here with its part, step and exact time — the evidence a test reads instead
 * of guessing from labels. Nothing records when no one asks.
 */
function traceStep(event, voices) {
  if (typeof window === 'undefined') return;
  const trace = window.__beatGardenTrace;
  if (!Array.isArray(trace)) return;
  trace.push({
    stepIndex: event.stepIndex,
    sectionId: event.sectionId,
    localStep: event.localStep,
    when: event.when,
    bars: songBars(state.song),
    stepsPerPart: event.stepsPerPart,
    voices: voices.map((voice) => ({
      trackId: voice.trackId,
      kind: voice.kind,
      sound: voice.sound,
      midi: voice.midi ?? null,
      beats: voice.beats ?? null,
    })),
  });
}

function schedule() {
  if (!transport.playing || !audio.ctx) return;

  const now = audio.ctx.currentTime;
  // A tab that was asleep catches up now instead of firing a burst of late notes.
  if (transport.nextStepTime < now - RESYNC_LAG_SECONDS) {
    transport.nextStepTime = now + 0.03;
  }

  const plan = planSteps({
    sequence: transport.sequence,
    bars: songBars(state.song),
    tempo: state.song.tempo,
    startIndex: transport.stepIndex,
    startTime: transport.nextStepTime,
    until: now + LOOKAHEAD_SECONDS,
  });

  for (const event of plan.events) {
    const voices = triggerStep(event.sectionId, event.localStep, event.when);
    traceStep(event, voices);
    transport.scheduled.push({
      time: event.when,
      stepIndex: event.stepIndex,
      sectionId: event.sectionId,
    });
  }
  while (transport.scheduled.length > 96) transport.scheduled.shift();

  transport.stepIndex = plan.nextStepIndex;
  transport.nextStepTime = plan.nextStepTime;
  paintPlayheadFromClock();
}

async function startPlayback(mode) {
  if (transport.playing === mode) {
    stopPlayback();
    return;
  }

  const sequence = mode === 'song' ? chainForPlayback(state.song) : [state.section];
  const hasSound = sequence.some((section) => !isPatternEmpty(state.song.patterns[section]));
  if (!hasSound) {
    setMessage(
      mode === 'song'
        ? 'The song is empty. Tap some pads in part A to plant the first sounds.'
        : `Part ${state.section} is empty. Tap some pads first.`
    );
    return;
  }

  const ok = await ensureAudio();
  if (!ok) return;

  if (transport.playing) stopPlayback({ quiet: true });

  transport.playing = mode;
  transport.sequence = sequence;
  transport.stepIndex = 0;
  transport.scheduled = [];
  transport.nextStepTime = audio.ctx.currentTime + 0.08;

  // Clear the old paint before the first tick, or it wipes the step that tick paints.
  state.playKey = null;
  clearPlayheadPaint();

  window.clearInterval(transport.timer);
  transport.timer = window.setInterval(schedule, 25);
  schedule();
  // Name the song while it plays, so a renamed song is recognisable here too.
  const name = state.song.name;
  el.transportStatus.textContent =
    mode === 'song' ? `Playing “${name}”` : `Looping part ${state.section} of “${name}”`;
  setMessage(
    mode === 'song' ? `Playing “${name}”.` : `Looping part ${state.section} of “${name}”.`
  );
  updateTransportButtons();
}

function stopPlayback({ quiet = false } = {}) {
  window.clearInterval(transport.timer);
  transport.timer = 0;
  transport.playing = null;
  transport.sequence = [];
  transport.stepIndex = 0;
  transport.scheduled = [];
  state.playKey = null;

  // Long notes must not keep ringing after the kid presses stop.
  if (audio.ready) audio.stopAll();

  clearPlayheadPaint();
  el.transportStatus.textContent = quiet ? el.transportStatus.textContent : 'Ready when you are';
  updateTransportButtons();
}

function updateTransportButtons() {
  const playingSong = transport.playing === 'song';
  const playingPart = transport.playing === 'part';

  el.playSong.textContent = playingSong ? '❚❚ Stop song' : '▶ Play song';
  el.playSong.setAttribute('aria-pressed', String(playingSong));
  el.playPart.textContent = playingPart ? '❚❚ Stop part' : '▶ Play part';
  el.playPart.setAttribute('aria-pressed', String(playingPart));
  el.stop.disabled = !transport.playing;

  el.mobilePlaySong.setAttribute('aria-pressed', String(playingSong));
  el.mobilePlaySong.setAttribute('aria-label', playingSong ? 'Stop song' : 'Play song');
  el.mobilePlayPart.setAttribute('aria-pressed', String(playingPart));
  el.mobilePlayPart.setAttribute('aria-label', playingPart ? 'Stop part' : 'Play part');
  el.mobileStop.disabled = !transport.playing;
}

function clearPlayheadPaint() {
  for (const cell of state.playCells) cell.classList.remove('is-playing');
  state.playCells = [];
  state.playStep = null;
  renderPageReadout();

  for (const tab of el.partTabs.querySelectorAll('.bg-part-tab')) {
    tab.classList.remove('is-playing');
  }
  for (const block of el.chainList.querySelectorAll('.bg-chain-block')) {
    block.classList.remove('is-current');
  }
}

function keepPlayheadInView() {
  if (!state.follow) return;
  const cell = state.playCells[0];
  const scroller = el.gridScroll;
  if (!cell || !scroller || scroller.scrollWidth <= scroller.clientWidth) return;

  const wrap = scroller.getBoundingClientRect();
  const rect = cell.getBoundingClientRect();
  const label = scroller.querySelector('.bg-track-label');
  const labelWidth = label ? label.getBoundingClientRect().width : 0;
  const left = wrap.left + labelWidth + 8;
  const right = wrap.right - 10;

  if (rect.left < left) scroller.scrollLeft -= left - rect.left;
  else if (rect.right > right) scroller.scrollLeft += rect.right - right;
}

/*
 * Three octaves of piano do not always fit on the screen, so the playing note
 * pulls its own row into view — the same help the step pager gives sideways.
 */
function keepPianoNoteInView(localStep) {
  if (!state.follow) return;
  if (el.studio.dataset.mobileView !== 'piano') return;
  const pattern = state.song.patterns[state.section];
  const scroller = el.melodyScroll;
  if (!scroller || pattern?.steps?.[state.melodyTrack]?.[localStep] !== true) return;
  if (scroller.scrollHeight <= scroller.clientHeight + 1) return;

  const degree = stepNote(state.song, state.section, state.melodyTrack, localStep);
  const cell = pianoCellEls.get(pianoKey(state.melodyTrack, degree, localStep));
  if (!cell) return;

  const wrap = scroller.getBoundingClientRect();
  const box = cell.getBoundingClientRect();
  const head = scroller.querySelector('.bg-melody-columns');
  const top = wrap.top + (head ? head.getBoundingClientRect().height : 0);

  if (box.top < top) scroller.scrollTop -= top - box.top;
  else if (box.bottom > wrap.bottom) scroller.scrollTop += box.bottom - wrap.bottom;
}

function paintPlayhead(localStep, sectionId, sequenceIndex) {
  /*
   * Turning the page is the kid's choice: with Follow off the steps stay on
   * whichever page they chose and the music keeps playing on its own.
   */
  if (state.follow) {
    const start = mobileStepPage * mobileStepPageSize;
    if (localStep < start || localStep >= start + mobileStepPageSize) {
      mobileStepPage = Math.floor(localStep / mobileStepPageSize);
      applyMobileStepPage();
    }
  }

  state.playStep = localStep;
  renderPageReadout();

  for (const cell of state.playCells) cell.classList.remove('is-playing');
  state.playCells = [];

  for (const track of TRACKS) {
    const cell = cellEls.get(cellKey(track.id, localStep));
    if (!cell) continue;
    cell.classList.add('is-playing');
    state.playCells.push(cell);
  }

  if (sectionId === state.section) {
    const scale = SCALES.find((entry) => entry.id === state.song.scale) || SCALES[0];
    for (let degree = 0; degree < scaleDegreeCount(scale.id); degree += 1) {
      const cell = pianoCellEls.get(pianoKey(state.melodyTrack, degree, localStep));
      if (!cell) continue;
      cell.classList.add('is-playing');
      state.playCells.push(cell);
    }
  }

  keepPlayheadInView();
  keepPianoNoteInView(localStep);

  for (const tab of el.partTabs.querySelectorAll('.bg-part-tab')) {
    tab.classList.toggle('is-playing', tab.dataset.part === sectionId);
  }

  for (const block of el.chainList.querySelectorAll('.bg-chain-block')) {
    block.classList.toggle(
      'is-current',
      transport.playing === 'song' && Number(block.dataset.index) === sequenceIndex
    );
  }

  el.transportStatus.textContent =
    transport.playing === 'song'
      ? `Playing “${state.song.name}” · part ${sectionId} · ${sequenceIndex + 1}/${transport.sequence.length}`
      : `Looping part ${sectionId} of “${state.song.name}”`;
}

function paintPlayheadFromClock() {
  const now = audio.ctx.currentTime;
  let entry = null;
  for (const item of transport.scheduled) {
    if (item.time <= now) entry = item;
  }

  if (entry && entry.stepIndex !== state.playKey) {
    state.playKey = entry.stepIndex;
    const steps = partSteps();
    const sequenceIndex = Math.floor(entry.stepIndex / steps) % transport.sequence.length;
    paintPlayhead(entry.stepIndex % steps, entry.sectionId, sequenceIndex);
  }
}

/* ---------------------------------------------------------------- controls */

function renderTempo() {
  el.tempo.value = String(state.song.tempo);
  el.tempoValue.textContent = String(state.song.tempo);
}

function renderKey() {
  el.key.value = String(state.song.keyIndex);
  el.scale.value = state.song.scale;
}

function renderLength() {
  if (!el.bars) return;
  el.bars.value = String(songBars(state.song));
}

function renderVolume() {
  el.volume.value = String(Math.round(state.volume * 100));
  el.volumeValue.textContent = `${Math.round(state.volume * 100)}%`;
}

function updateMuteButton() {
  el.mute.textContent = state.muted ? '🔇' : '🔊';
  el.mute.setAttribute('aria-pressed', String(state.muted));
  el.mute.setAttribute('aria-label', state.muted ? 'Unmute sound' : 'Mute sound');
}

function renderFollow() {
  if (!el.follow) return;
  el.follow.setAttribute('aria-pressed', String(state.follow));
  el.follow.setAttribute(
    'aria-label',
    state.follow
      ? 'Follow the playhead: on. Turn off to keep the steps still.'
      : 'Follow the playhead: off. Turn on to page the steps with the music.'
  );
  el.follow.title = state.follow
    ? 'Following the playhead: the steps turn the page with the music'
    : 'Not following: the steps stay where you put them';
}

function renderAll() {
  renderTempo();
  renderKey();
  renderLength();
  renderVolume();
  updateMuteButton();
  renderFollow();
  renderSaveState();
  renderPartTabs();
  renderChords();
  renderGrid();
  renderMelody();
  renderChain();
  renderLibrary();
  updateTransportButtons();
}

/* ----------------------------------------------------------------- events */

el.playSong.addEventListener('click', () => startPlayback('song'));
el.playPart.addEventListener('click', () => startPlayback('part'));
el.stop.addEventListener('click', () => stopPlayback());

el.mobilePlaySong.addEventListener('click', () => startPlayback('song'));
el.mobilePlayPart.addEventListener('click', () => startPlayback('part'));
el.mobileStop.addEventListener('click', () => stopPlayback());
el.mobileSave.addEventListener('click', openSaveDialog);
el.mobileNewSong.addEventListener('click', startNewSong);
el.randomSong.addEventListener('click', startRandomSong);
el.mobilePagePrev.addEventListener('click', () => changeMobileStepPage(-1));
el.mobilePageNext.addEventListener('click', () => changeMobileStepPage(1));

/* While the warning shows, its readout is a button that jumps to the music. */
el.mobilePageLabel.addEventListener('click', () => {
  if (el.mobilePageLabel.dataset.offscreen === 'true') jumpToPlayingPage();
});
el.mobilePageLabel.addEventListener('keydown', (event) => {
  if (el.mobilePageLabel.dataset.offscreen !== 'true') return;
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  jumpToPlayingPage();
});
el.follow.addEventListener('click', () => {
  state.follow = !state.follow;
  writeText(FOLLOW_KEY, state.follow ? '1' : '0');
  renderFollow();
  renderPageReadout();
  setMessage(
    state.follow
      ? 'Following the playhead again: the steps turn the page with the music.'
      : 'Following is off: the steps stay where you put them while the song plays.'
  );
});
el.libraryPagePrev.addEventListener('click', () => {
  mobileLibraryPage -= 1;
  renderLibrary();
});
el.libraryPageNext.addEventListener('click', () => {
  mobileLibraryPage += 1;
  renderLibrary();
});

for (const button of el.mobileModes) {
  button.addEventListener('click', () => setMobileView(button.dataset.mobileView));
}

el.mobilePart.addEventListener('change', () => selectSection(el.mobilePart.value));
el.mobileMelody.addEventListener('change', () => {
  const track = MELODY_TRACKS.find((entry) => entry.id === el.mobileMelody.value);
  if (track) selectMelodyTrack(track);
});

el.save.addEventListener('click', openSaveDialog);
el.newSong.addEventListener('click', startNewSong);

el.draftKeep.addEventListener('click', () => {
  el.draftNotice.hidden = true;
  setMessage('Draft kept. Press Save song when you are ready.');
});
el.draftSave.addEventListener('click', openSaveDialog);
el.draftDiscard.addEventListener('click', discardDraft);

el.saveCancel.addEventListener('click', () => el.saveDialog.close('cancel'));

el.saveDialog.addEventListener('close', () => {
  if (el.saveDialog.returnValue === 'save') commitSave(el.nameInput.value);
});

function clearCurrentPart() {
  if (isPatternEmpty(state.song.patterns[state.section])) return;
  if (!window.confirm(`Clear every sound in part ${state.section}?`)) return;
  clearPattern(state.song, state.section);
  markChanged();
  renderGrid();
  renderMelody();
}

el.clearPart.addEventListener('click', clearCurrentPart);
el.mobileClearPart.addEventListener('click', clearCurrentPart);

/*
 * A new part length has to rebuild the pads (there are more or fewer steps),
 * and it asks first when shortening would drop sounds a kid planted.
 */
function countSoundsBeyond(song, steps) {
  let total = 0;
  for (const section of SECTION_IDS) {
    const pattern = song.patterns[section];
    if (!pattern) continue;
    for (const track of TRACKS) {
      const row = pattern.steps[track.id] || [];
      for (let index = steps; index < row.length; index += 1) {
        if (row[index] === true) total += 1;
      }
    }
  }
  return total;
}

/* Rebuild the pads after a length change; the pager re-clamps its own page. */
function drawPartOfLength() {
  pianoSignature = '';
  buildGrid();
  renderMelody();
  renderPartTabs();
}

function changePartLength(rawBars) {
  const current = songBars(state.song);
  const next = Math.round(Number(rawBars));
  if (!Number.isFinite(next) || next === current) {
    renderLength();
    return;
  }

  const steps = next * STEPS_PER_BAR;
  const dropped = next < current ? countSoundsBeyond(state.song, steps) : 0;
  if (
    dropped > 0 &&
    !window.confirm(
      `Make every part ${next} bar${next === 1 ? '' : 's'}? ${dropped} sound${
        dropped === 1 ? '' : 's'
      } after step ${steps} will be removed.`
    )
  ) {
    renderLength();
    return;
  }

  const applied = setSongBars(state.song, next);
  if (applied === null) return;
  restartLoopAtStart();
  drawPartOfLength();
  markChanged();
  const appliedSteps = applied * STEPS_PER_BAR;
  setMessage(
    `Every part is now ${applied} bar${applied === 1 ? '' : 's'} — ${appliedSteps} steps.`
  );
}

el.bars.addEventListener('change', () => changePartLength(el.bars.value));

el.tempo.addEventListener('input', () => {
  const value = Number(el.tempo.value);
  if (!Number.isFinite(value)) return;
  state.song.tempo = Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, Math.round(value)));
  el.tempoValue.textContent = String(state.song.tempo);
  audio.setTempo(state.song.tempo);

  if (transport.playing && audio.ctx) {
    transport.nextStepTime = audio.ctx.currentTime + 0.04;
    transport.scheduled = [];
  }

  markChanged();
});

el.key.addEventListener('change', () => {
  const value = Math.round(Number(el.key.value));
  if (!Number.isFinite(value) || value < 0 || value > 11) return;
  state.song.keyIndex = value;
  renderChords();
  renderGrid();
  renderMelody();
  markChanged();
});

el.scale.addEventListener('change', () => {
  const result = setSongScale(state.song, el.scale.value);
  if (!result) return;
  renderChords();
  renderGrid();
  renderMelody();
  markChanged();
  setMessage(
    result.moved
      ? `${scaleName(result.scale)} scale. Notes it does not have moved to the closest ones.`
      : `${scaleName(result.scale)} scale is ready. The piano only shows notes that fit.`
  );
});

el.volume.addEventListener('input', () => {
  const value = Number(el.volume.value);
  if (!Number.isFinite(value)) return;
  state.volume = Math.min(1, Math.max(0, value / 100));
  el.volumeValue.textContent = `${Math.round(state.volume * 100)}%`;
  audio.setVolume(state.volume);
  writeText(VOLUME_KEY, String(Math.round(state.volume * 100)));
});

el.mute.addEventListener('click', () => {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  writeMuted(state.muted);
  updateMuteButton();
});

/* ------------------------------------------------------------- full screen */

/*
 * Phones hide the browser bars while the studio fills the display. Where the
 * browser has no element full screen (iPhone Safari, or an embedded frame) the
 * button explains the home-screen route instead of doing nothing.
 */
const canFullscreen = Boolean(
  el.fullscreen && el.studio && document.fullscreenEnabled && el.studio.requestFullscreen
);
const launchedStandalone =
  window.navigator.standalone === true ||
  window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
const fullscreenIcon = el.fullscreen?.querySelector('[data-icon]');
const fullscreenLabel = el.fullscreen?.querySelector('[data-label]');

function renderFullscreenButton() {
  if (!el.fullscreen) return;
  const active = Boolean(document.fullscreenElement);
  el.fullscreen.hidden = launchedStandalone && !active;
  if (fullscreenIcon) fullscreenIcon.textContent = active ? '⤡' : '⛶';
  if (fullscreenLabel) fullscreenLabel.textContent = active ? 'Exit' : 'Full';
  el.fullscreen.setAttribute('aria-pressed', String(active));
  el.fullscreen.setAttribute(
    'aria-label',
    active
      ? 'Leave full screen'
      : canFullscreen
        ? 'Play in full screen'
        : 'How to play full screen'
  );
}

el.fullscreen?.addEventListener('click', async () => {
  if (!canFullscreen) {
    setMessage('On iPhone: tap Share, then Add to Home Screen. Beat Garden then opens without the browser bars.');
    return;
  }

  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await el.studio.requestFullscreen({ navigationUI: 'hide' });
    }
  } catch (error) {
    /* Full screen can be refused, for example inside an embedded frame. */
  }
  renderFullscreenButton();
});

document.addEventListener('fullscreenchange', renderFullscreenButton);
renderFullscreenButton();

window.addEventListener('beforeunload', writeWorking);

/* ------------------------------------------------------------------- boot */

for (let key = 0; key < 12; key += 1) {
  el.key.add(new Option(rootName(key), String(key)));
}
for (const scale of SCALES) {
  el.scale.add(new Option(scale.name, scale.id));
}
for (const section of SECTION_IDS) {
  el.mobilePart.add(new Option(section, section));
}
for (const track of MELODY_TRACKS) {
  el.mobileMelody.add(new Option(track.name, track.id));
}

for (const bars of BARS_CHOICES) {
  el.bars.add(new Option(`${bars} bar${bars === 1 ? '' : 's'}`, String(bars)));
}

buildAddButtons();
buildMelodyTabs();
buildGrid();
renderAll();
setMobileView('beat');
el.draftNotice.hidden = !restoredDraft;
