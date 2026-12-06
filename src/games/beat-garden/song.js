/* -------------------------------------------------------------------------
 * Beat Garden — the song model.
 *
 * A song is four parts (A–D), each a 16-step grid across six instruments,
 * plus a song order (the chain) that plays those parts in any sequence.
 * Everything here is plain data and pure helpers so it can be tested in Node
 * and saved straight to localStorage.
 * ---------------------------------------------------------------------- */

const VERSION = 2;
export const STEPS_PER_PATTERN = 16;
export const SECTION_IDS = ['A', 'B', 'C', 'D'];
export const MAX_CHAIN = 16;
export const MAX_LIBRARY = 40;

const DEFAULT_TEMPO = 96;
export const MIN_TEMPO = 60;
export const MAX_TEMPO = 160;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** The scales a kid can choose. Degrees always start at the key note. */
export const SCALES = [
  { id: 'pentatonic', name: 'Pentatonic', intervals: [0, 2, 4, 7, 9] },
  { id: 'major', name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'minor', name: 'Minor', intervals: [0, 2, 3, 5, 7, 8, 10] },
];
export const DEFAULT_SCALE = 'pentatonic';

const ROOT_MIDI = 48; // C3. Each instrument shifts this by its octave.

/**
 * The six rows of the studio. Drum rows play a hit; melodic rows play one
 * note per step from the selected scale.
 */
export const TRACKS = [
  {
    id: 'kick',
    name: 'Kick',
    emoji: '🥁',
    kind: 'drum',
    sound: 'kick',
    color: '#ff2e63',
  },
  {
    id: 'snare',
    name: 'Snare',
    emoji: '🪘',
    kind: 'drum',
    sound: 'snare',
    color: '#ff8a00',
  },
  {
    id: 'hat',
    name: 'Hats',
    emoji: '✨',
    kind: 'drum',
    sound: 'hat',
    color: '#ffd93d',
  },
  {
    id: 'bass',
    name: 'Bass',
    emoji: '🐻',
    kind: 'melodic',
    sound: 'bass',
    color: '#3ddc84',
    octave: -1,
    defaultNote: 0,
  },
  {
    id: 'keys',
    name: 'Keys',
    emoji: '🎹',
    kind: 'melodic',
    sound: 'keys',
    color: '#2ec4ff',
    octave: 0,
    defaultNote: 2,
  },
  {
    id: 'bells',
    name: 'Bells',
    emoji: '🔔',
    kind: 'melodic',
    sound: 'bells',
    color: '#c084fc',
    octave: 1,
    defaultNote: 4,
  },
];

const trackById = (id) => TRACKS.find((track) => track.id === id) || null;

const clampInt = (value, min, max, fallback = min) => {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

/** Trim, squeeze spaces and cap the length of a song name. */
export function cleanName(value, fallback = 'Untitled song') {
  const text =
    typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  return text || fallback;
}

function clampTempo(value) {
  return clampInt(value, MIN_TEMPO, MAX_TEMPO, DEFAULT_TEMPO);
}

function clampKey(value) {
  return clampInt(value, 0, 11, 0);
}

function scaleById(scaleId) {
  return SCALES.find((scale) => scale.id === scaleId) || SCALES[0];
}

export function scaleName(scaleId) {
  return scaleById(scaleId).name;
}

function normalizeScale(value) {
  return SCALES.some((scale) => scale.id === value) ? value : DEFAULT_SCALE;
}

function clampDegree(value, scaleId = DEFAULT_SCALE) {
  const scale = scaleById(scaleId);
  return clampInt(value, 0, scale.intervals.length - 1, 0);
}

export function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `song-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** An all-unmuted map, or a normalized copy of a saved one. */
function muteMap(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return Object.fromEntries(TRACKS.map((track) => [track.id, source[track.id] === true]));
}

/** One empty part: sixteen silent steps and a starting note on each step. */
export function createPattern() {
  const steps = {};
  const notes = {};

  for (const track of TRACKS) {
    steps[track.id] = Array(STEPS_PER_PATTERN).fill(false);
    if (track.kind === 'melodic') {
      notes[track.id] = Array(STEPS_PER_PATTERN).fill(track.defaultNote);
    }
  }

  return { steps, notes };
}

/** The little beat that waits in part A so the page makes music immediately. */
function seedStarterGroove(pattern) {
  if (!pattern || !pattern.steps) return pattern;

  const put = (trackId, positions) => {
    for (const position of positions) {
      if (pattern.steps[trackId] && position < STEPS_PER_PATTERN) {
        pattern.steps[trackId][position] = true;
      }
    }
  };

  put('kick', [0, 4, 8, 12]);
  put('snare', [4, 12]);
  put('hat', [0, 2, 4, 6, 8, 10, 12, 14]);
  put('bass', [0, 6, 8, 14]);
  put('keys', [2, 10]);

  // A tiny two-note melody shows that each step can have its own pitch.
  pattern.notes.bass[6] = 2;
  pattern.notes.keys[10] = 4;

  return pattern;
}

/** A fresh song with a starter beat in part A. */
export function createSong(name = 'New song') {
  const song = {
    version: VERSION,
    id: null,
    name: cleanName(name),
    tempo: DEFAULT_TEMPO,
    keyIndex: 0,
    scale: DEFAULT_SCALE,
    patterns: {},
    chain: ['A'],
    muted: muteMap(),
  };

  for (const section of SECTION_IDS) {
    song.patterns[section] = createPattern();
  }

  seedStarterGroove(song.patterns.A);
  return song;
}

/* ------------------------------------------------------------- normalising */

function normalizePattern(raw, scaleId = DEFAULT_SCALE) {
  const pattern = createPattern();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return pattern;

  const steps = raw.steps && typeof raw.steps === 'object' ? raw.steps : {};
  const notes = raw.notes && typeof raw.notes === 'object' ? raw.notes : {};

  for (const track of TRACKS) {
    const source = Array.isArray(steps[track.id]) ? steps[track.id] : [];
    for (let index = 0; index < STEPS_PER_PATTERN; index += 1) {
      pattern.steps[track.id][index] = source[index] === true;
    }
    if (track.kind === 'melodic') {
      const stored = notes[track.id];
      if (Array.isArray(stored)) {
        for (let index = 0; index < STEPS_PER_PATTERN; index += 1) {
          pattern.notes[track.id][index] = clampDegree(
            stored[index] ?? track.defaultNote,
            scaleId
          );
        }
      } else {
        // Version 1 stored one note for the whole part. Keep that sound by
        // giving every step the same degree until a kid edits the melody.
        pattern.notes[track.id].fill(
          clampDegree(stored ?? track.defaultNote, scaleId)
        );
      }
    }
  }

  return pattern;
}

export function normalizeChain(raw) {
  if (!Array.isArray(raw)) return ['A'];
  const chain = raw
    .filter((entry) => typeof entry === 'string')
    .map((entry) => entry.trim().toUpperCase().slice(0, 1))
    .filter((entry) => SECTION_IDS.includes(entry))
    .slice(0, MAX_CHAIN);

  return chain.length ? chain : ['A'];
}

/**
 * Turn anything at all (an old save, a hand-edited file, a corrupt value)
 * into a valid song, or null when it is not even an object.
 */
export function normalizeSong(raw, { fallbackName = 'Untitled song' } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const patterns = raw.patterns && typeof raw.patterns === 'object' ? raw.patterns : {};
  const scale = normalizeScale(raw.scale);
  const song = {
    version: VERSION,
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : null,
    name: cleanName(raw.name, fallbackName),
    tempo: clampTempo(raw.tempo),
    keyIndex: clampKey(raw.keyIndex),
    scale,
    patterns: {},
    chain: normalizeChain(raw.chain),
    muted: muteMap(raw.muted),
  };

  for (const section of SECTION_IDS) {
    song.patterns[section] = normalizePattern(patterns[section], scale);
  }

  return song;
}

export function songToJSON(song) {
  return JSON.stringify(normalizeSong(song) || createSong());
}

export function songFromJSON(text) {
  if (typeof text !== 'string') return null;
  try {
    return normalizeSong(JSON.parse(text));
  } catch (error) {
    return null;
  }
}

/** A saved library on disk, with any broken entry quietly dropped. */
export function normalizeSongList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => normalizeSong(entry))
    .filter((song) => song !== null)
    .slice(0, MAX_LIBRARY);
}

/** A full library still has room to overwrite a song that is already saved. */
export function libraryHasRoom(songs, songId) {
  const list = Array.isArray(songs) ? songs : [];
  return (
    list.length < MAX_LIBRARY ||
    (Boolean(songId) && list.some((song) => song.id === songId))
  );
}

/* ----------------------------------------------------------------- editing */

function sectionPattern(song, section) {
  if (!song || !song.patterns) return null;
  return song.patterns[section] || null;
}

function isSectionValid(section) {
  return SECTION_IDS.includes(section);
}

/** Flip one step; returns the new value, or null when the request is invalid. */
export function toggleStep(song, section, trackId, index) {
  const pattern = sectionPattern(song, section);
  const track = trackById(trackId);
  if (!pattern || !track) return null;
  const position = clampInt(index, 0, STEPS_PER_PATTERN - 1, -1);
  if (position < 0 || !Array.isArray(pattern.steps[track.id])) return null;

  pattern.steps[track.id][position] = !pattern.steps[track.id][position];
  return pattern.steps[track.id][position];
}

export function isTrackMuted(song, trackId) {
  return song?.muted?.[trackId] === true;
}

/** Mute one instrument for the whole song; returns its new state. */
export function toggleTrackMute(song, trackId) {
  if (!song || !trackById(trackId)) return null;
  song.muted = muteMap(song.muted);
  song.muted[trackId] = !song.muted[trackId];
  return song.muted[trackId];
}

/** Set the scale degree for one melodic step. Returns the clamped degree. */
export function setStepNote(song, section, trackId, step, noteIndex) {
  const pattern = sectionPattern(song, section);
  const track = trackById(trackId);
  if (!pattern || !track || track.kind !== 'melodic') return null;
  const position = clampInt(step, 0, STEPS_PER_PATTERN - 1, -1);
  if (position < 0 || !Array.isArray(pattern.notes[track.id])) return null;

  const degree = clampDegree(noteIndex, song.scale);
  pattern.notes[track.id][position] = degree;
  return degree;
}

/** The scale degree used by one step. */
export function stepNote(song, section, trackId, step) {
  const pattern = sectionPattern(song, section);
  const track = trackById(trackId);
  if (!pattern || !track || track.kind !== 'melodic') return 0;
  const position = clampInt(step, 0, STEPS_PER_PATTERN - 1, 0);
  return clampDegree(pattern.notes[track.id]?.[position] ?? track.defaultNote, song.scale);
}

/** Change the scale and fold any now-too-high degrees into its top note. */
export function setSongScale(song, scaleId) {
  const scale = SCALES.find((entry) => entry.id === scaleId);
  if (!song || !scale) return null;

  song.scale = scale.id;
  let moved = 0;

  for (const section of SECTION_IDS) {
    const pattern = song.patterns?.[section];
    if (!pattern) continue;
    for (const track of TRACKS) {
      if (track.kind !== 'melodic') continue;
      const degrees = pattern.notes?.[track.id];
      if (!Array.isArray(degrees)) continue;
      for (let index = 0; index < degrees.length; index += 1) {
        const next = clampDegree(degrees[index], scale.id);
        if (next !== degrees[index]) {
          degrees[index] = next;
          moved += 1;
        }
      }
    }
  }

  return { scale: scale.id, moved };
}

export function clearPattern(song, section) {
  if (!isSectionValid(section) || !song || !song.patterns) return null;
  song.patterns[section] = createPattern();
  return song.patterns[section];
}

export function isPatternEmpty(pattern) {
  if (!pattern || !pattern.steps) return true;
  return TRACKS.every((track) => (pattern.steps[track.id] || []).every((on) => on !== true));
}

export function countSteps(pattern) {
  if (!pattern || !pattern.steps) return 0;
  return TRACKS.reduce(
    (total, track) => total + (pattern.steps[track.id] || []).filter((on) => on === true).length,
    0
  );
}

/* -------------------------------------------------------------- song order */

/** The order playback walks, always safe to index. */
export function chainForPlayback(song) {
  return normalizeChain(song && song.chain);
}

export function addChainSection(song, section) {
  if (!song || !isSectionValid(section)) return false;
  const chain = normalizeChain(song.chain);
  if (chain.length >= MAX_CHAIN) return false;
  song.chain = [...chain, section];
  return true;
}

export function removeChainSection(song, index) {
  if (!song) return false;
  const chain = normalizeChain(song.chain);
  const position = clampInt(index, 0, chain.length - 1, -1);
  if (position < 0) return false;
  chain.splice(position, 1);
  song.chain = chain.length ? chain : ['A'];
  return true;
}

/* ------------------------------------------------------------------- notes */

export function noteToMidi(trackId, noteIndex, keyIndex, scaleId = DEFAULT_SCALE) {
  const track = trackById(trackId);
  const octave = track ? track.octave || 0 : 0;
  const scale = scaleById(scaleId);
  const degree = clampDegree(noteIndex, scale.id);
  return ROOT_MIDI + clampKey(keyIndex) + octave * 12 + scale.intervals[degree];
}

export function midiName(midi) {
  const value = Math.round(Number(midi));
  if (!Number.isFinite(value)) return '—';
  const pitch = ((value % 12) + 12) % 12;
  const octave = Math.floor(value / 12) - 1;
  return `${NOTE_NAMES[pitch]}${octave}`;
}

export function noteNameFor(trackId, noteIndex, keyIndex, scaleId = DEFAULT_SCALE) {
  return midiName(noteToMidi(trackId, noteIndex, keyIndex, scaleId));
}

export function rootName(keyIndex) {
  return NOTE_NAMES[clampKey(keyIndex)];
}

export function keyName(keyIndex, scaleId = DEFAULT_SCALE) {
  return `${rootName(keyIndex)} ${scaleName(scaleId).toLowerCase()}`;
}
