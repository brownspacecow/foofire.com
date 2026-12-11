/* -------------------------------------------------------------------------
 * Beat Garden — the song model.
 *
 * A song is four parts (A–D), each a grid of one to eight bars across seven
 * instruments, plus a song order (the chain) that plays those parts in any
 * sequence. Every part is the same length until the kid picks another one.
 * Everything here is plain data and pure helpers so it can be tested in Node
 * and saved straight to localStorage.
 * ---------------------------------------------------------------------- */

const VERSION = 7;
/** One bar is four steps: a step is a sixteenth note in four-four time. */
export const STEPS_PER_BAR = 4;
export const DEFAULT_BARS = 4;
export const MIN_BARS = 1;
export const MAX_BARS = 8;
/** The part lengths the Length picker offers, in bars. */
export const BARS_CHOICES = [1, 2, 4, 8];
/** Steps in a part at the default four bars. */
export const STEPS_PER_PATTERN = DEFAULT_BARS * STEPS_PER_BAR;
export const SECTION_IDS = ['A', 'B', 'C', 'D'];
export const MAX_CHAIN = 16;
export const MAX_LIBRARY = 40;

const DEFAULT_TEMPO = 96;
export const MIN_TEMPO = 60;
export const MAX_TEMPO = 160;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * The scales a kid can choose. Degrees always start at the key note, and the
 * melody piano offers three octaves of them, so degree 5 of the pentatonic
 * scale is the key note one octave up.
 */
export const SCALES = [
  { id: 'pentatonic', name: 'Pentatonic', intervals: [0, 2, 4, 7, 9] },
  { id: 'major', name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'minor', name: 'Minor', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'minor-pentatonic', name: 'Minor pentatonic', intervals: [0, 3, 5, 7, 10] },
  { id: 'blues', name: 'Blues', intervals: [0, 3, 5, 6, 7, 10] },
  { id: 'dorian', name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { id: 'mixolydian', name: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10] },
  { id: 'lydian', name: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11] },
];
export const DEFAULT_SCALE = 'pentatonic';

/** How many octaves of a scale the melody piano and the song model offer. */
export const MELODY_OCTAVES = 3;

const ROOT_MIDI = 48; // C3. Each instrument shifts this by its octave.

/**
 * The seven rows of the studio. Drum rows play a hit, melodic rows play one
 * note per step from the selected scale, and the chord row plays a whole
 * chord (three notes together) on each step that has one.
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
  {
    id: 'chords',
    name: 'Chords',
    emoji: '🌼',
    kind: 'chord',
    sound: 'keys',
    color: '#ff7bd5',
    octave: 0,
    defaultNote: 0,
  },
];

const trackById = (id) => TRACKS.find((track) => track.id === id) || null;

/** The instrument a melody is written on. It is saved with the song. */
export const DEFAULT_MELODY = 'keys';

const isMelodyTrack = (id) =>
  TRACKS.some((track) => track.kind === 'melodic' && track.id === id);

/** The melody instrument of a song, defaulting to Keys for older saves. */
export function songMelody(song) {
  const melody = song && song.melody;
  return isMelodyTrack(melody) ? melody : DEFAULT_MELODY;
}

/** Remember which instrument the melody is written on; null when invalid. */
export function setSongMelody(song, trackId) {
  if (!song || !isMelodyTrack(trackId)) return null;
  song.melody = trackId;
  return song.melody;
}

const clampInt = (value, min, max, fallback = min) => {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

/** How many bars a part can be: a whole number from one to eight. */
export function clampBars(value) {
  // A missing length (an older save) means the default, not zero bars.
  if (value === null || value === undefined || value === '') return DEFAULT_BARS;
  return clampInt(value, MIN_BARS, MAX_BARS, DEFAULT_BARS);
}

/** The length of every part in a song, in bars. */
export function songBars(song) {
  return clampBars(song && song.bars);
}

/** How many steps a part of this many bars has. */
export function stepsForBars(bars) {
  return clampBars(bars) * STEPS_PER_BAR;
}

/**
 * How many steps a pattern really has. The arrays are the source of truth, so
 * a save from before parts could change length (sixteen steps) still works.
 */
export function patternLength(pattern) {
  const steps = pattern?.steps?.kick;
  if (Array.isArray(steps) && steps.length > 0) return steps.length;
  const chords = pattern?.chords;
  if (Array.isArray(chords) && chords.length > 0) return chords.length;
  return STEPS_PER_PATTERN;
}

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
  return clampInt(value, 0, scaleDegreeCount(scaleId) - 1, 0);
}

/** How many note rows a scale has across the three octaves of the piano. */
export function scaleDegreeCount(scaleId = DEFAULT_SCALE) {
  return scaleById(scaleId).intervals.length * MELODY_OCTAVES;
}

/** Semitones above the key note for one degree, wrapping up into later octaves. */
function degreePitch(scale, degree) {
  const length = scale.intervals.length;
  return Math.floor(degree / length) * 12 + scale.intervals[degree % length];
}

/** The degree of `scale` closest to a pitch, so a scale change keeps the tune. */
function degreeForPitch(scale, semitones) {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let degree = 0; degree < scale.intervals.length * MELODY_OCTAVES; degree += 1) {
    const distance = Math.abs(degreePitch(scale, degree) - semitones);
    if (distance < bestDistance) {
      best = degree;
      bestDistance = distance;
    }
  }
  return best;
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

/** One empty part of `bars` bars, with a starting note on each step. */
export function createPattern(bars = DEFAULT_BARS) {
  const length = stepsForBars(bars);
  const steps = {};
  const notes = {};
  const lengths = {};
  const chords = Array(length).fill(null);

  for (const track of TRACKS) {
    steps[track.id] = Array(length).fill(false);
    lengths[track.id] = Array(length).fill(1);
    if (track.kind === 'melodic') {
      notes[track.id] = Array(length).fill(track.defaultNote);
    }
  }

  return { steps, notes, lengths, chords };
}

/** The little beat that waits in part A so the page makes music immediately. */
function seedStarterGroove(pattern) {
  if (!pattern || !pattern.steps) return pattern;

  const put = (trackId, positions) => {
    for (const position of positions) {
      // A one-bar part only keeps the hits that fit; the rest are silent.
      if (pattern.steps[trackId] && position < pattern.steps[trackId].length) {
        pattern.steps[trackId][position] = true;
      }
    }
  };

  put('kick', [0, 4, 8, 12]);
  put('snare', [4, 12]);
  put('hat', [0, 2, 4, 6, 8, 10, 12, 14]);
  put('bass', [0, 6, 8, 14]);
  put('keys', [2, 10]);
  put('chords', [0, 8]);

  // A tiny two-note melody shows that each step can have its own pitch.
  pattern.notes.bass[6] = 2;
  pattern.notes.keys[10] = 4;

  // Two friendly chords (home, then a lift) show off the chord row.
  pattern.chords[0] = { root: 0, quality: 'major' };
  pattern.chords[8] = { root: 5, quality: 'major' };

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
    melody: DEFAULT_MELODY,
    bars: DEFAULT_BARS,
    patterns: {},
    chain: ['A'],
    muted: muteMap(),
  };

  for (const section of SECTION_IDS) {
    song.patterns[section] = createPattern(song.bars);
  }

  seedStarterGroove(song.patterns.A);
  return song;
}

/* ------------------------------------------------------------- normalising */

function normalizePattern(raw, scaleId = DEFAULT_SCALE, bars = DEFAULT_BARS) {
  const pattern = createPattern(bars);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return pattern;
  const length = patternLength(pattern);

  const steps = raw.steps && typeof raw.steps === 'object' ? raw.steps : {};
  const notes = raw.notes && typeof raw.notes === 'object' ? raw.notes : {};
  const lengths = raw.lengths && typeof raw.lengths === 'object' ? raw.lengths : {};
  const chords = Array.isArray(raw.chords) ? raw.chords : [];

  for (const track of TRACKS) {
    const source = Array.isArray(steps[track.id]) ? steps[track.id] : [];
    const spellings = Array.isArray(lengths[track.id]) ? lengths[track.id] : [];
    for (let index = 0; index < length; index += 1) {
      pattern.steps[track.id][index] = source[index] === true;
      // Saves from before notes could be held have no lengths: one step each.
      pattern.lengths[track.id][index] = clampInt(
        spellings[index] ?? 1,
        1,
        length - index,
        1
      );
    }
    if (track.kind === 'melodic') {
      const stored = notes[track.id];
      if (Array.isArray(stored)) {
        for (let index = 0; index < length; index += 1) {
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

  for (let index = 0; index < length; index += 1) {
    pattern.chords[index] = normalizeChord(chords[index]);
    // A lit chord step always sounds, even if its chord went missing.
    if (pattern.steps.chords[index] === true && !pattern.chords[index]) {
      pattern.chords[index] = defaultChord(scaleId);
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
    melody: songMelody(raw),
    bars: clampBars(raw.bars),
    patterns: {},
    chain: normalizeChain(raw.chain),
    muted: muteMap(raw.muted),
  };

  for (const section of SECTION_IDS) {
    song.patterns[section] = normalizePattern(patterns[section], scale, song.bars);
  }

  return song;
}

/** A copy of a pattern at another length, keeping everything that fits. */
function resizePattern(pattern, bars, scaleId = DEFAULT_SCALE) {
  const resized = createPattern(bars);
  const length = patternLength(resized);

  const copy = (target, source) => {
    if (!Array.isArray(source)) return;
    for (let index = 0; index < target.length; index += 1) {
      if (source[index] !== undefined) target[index] = source[index];
    }
  };

  for (const track of TRACKS) {
    copy(resized.steps[track.id], pattern?.steps?.[track.id]);
    copy(resized.lengths[track.id], pattern?.lengths?.[track.id]);
    if (track.kind === 'melodic') {
      copy(resized.notes[track.id], pattern?.notes?.[track.id]);
    }
    // A held note can no longer reach past the last step of a shorter part.
    for (let index = 0; index < length; index += 1) {
      resized.lengths[track.id][index] = clampInt(
        resized.lengths[track.id][index],
        1,
        length - index,
        1
      );
    }
  }
  copy(resized.chords, pattern?.chords);

  // Steps that appear when a part grows keep a real chord if they were lit.
  for (let index = 0; index < length; index += 1) {
    if (resized.steps.chords[index] === true && !normalizeChord(resized.chords[index])) {
      resized.chords[index] = defaultChord(scaleId);
    }
  }

  return resized;
}

/**
 * Make every part the same new length. Growing adds empty steps at the end;
 * shrinking drops the steps past the new last bar. Returns the new bar count,
 * or null when there is no song to change.
 */
export function setSongBars(song, bars) {
  if (!song || !song.patterns) return null;
  const next = clampBars(bars);

  for (const section of SECTION_IDS) {
    const pattern = song.patterns[section];
    if (!pattern) continue;
    song.patterns[section] = resizePattern(pattern, next, song.scale);
  }
  song.bars = next;
  return next;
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
  const position = clampInt(index, 0, patternLength(pattern) - 1, -1);
  if (position < 0 || !Array.isArray(pattern.steps[track.id])) return null;

  pattern.steps[track.id][position] = !pattern.steps[track.id][position];
  const on = pattern.steps[track.id][position];

  // A note planted again starts as a single beat, not as its old length.
  if (on && Array.isArray(pattern.lengths?.[track.id])) {
    pattern.lengths[track.id][position] = 1;
  }

  if (on && track.kind === 'chord' && Array.isArray(pattern.chords)) {
    // Planting straight on the grid still gets a real chord to play.
    if (!normalizeChord(pattern.chords[position])) {
      pattern.chords[position] = defaultChord(song.scale);
    }
  }

  return on;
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
  const position = clampInt(step, 0, patternLength(pattern) - 1, -1);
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
  const position = clampInt(step, 0, patternLength(pattern) - 1, 0);
  return clampDegree(pattern.notes[track.id]?.[position] ?? track.defaultNote, song.scale);
}

/** How many steps a note that starts on `step` is held for. */
export function stepLength(song, section, trackId, step) {
  const pattern = sectionPattern(song, section);
  const track = trackById(trackId);
  if (!pattern || !track) return 1;
  const length = patternLength(pattern);
  const position = clampInt(step, 0, length - 1, 0);
  const stored = pattern.lengths?.[track.id]?.[position];
  return clampInt(stored ?? 1, 1, length - position, 1);
}

/**
 * Hold a lit note for more beats. Returns the length it now keeps, or null when
 * there is no step to stretch.
 */
export function setStepLength(song, section, trackId, step, length) {
  const pattern = sectionPattern(song, section);
  const track = trackById(trackId);
  if (!pattern || !track) return null;
  const steps = patternLength(pattern);
  const position = clampInt(step, 0, steps - 1, -1);
  if (position < 0 || pattern.steps?.[track.id]?.[position] !== true) return null;
  if (!Array.isArray(pattern.lengths?.[track.id])) return null;

  const next = clampInt(length, 1, steps - position, 1);
  pattern.lengths[track.id][position] = next;
  return next;
}

/**
 * Which note covers a step: where it starts, how long it is, and whether this
 * step is the note's own start or a later beat held by it.
 */
export function stepHold(song, section, trackId, step) {
  const pattern = sectionPattern(song, section);
  const track = trackById(trackId);
  const position = clampInt(step, 0, patternLength(pattern) - 1, -1);
  if (!pattern || !track || position < 0) return { onset: -1, length: 0, held: false };

  // A step with its own note owns itself, even when an earlier long note
  // reaches over it, so tapping that pad takes away its own note.
  if (pattern.steps?.[track.id]?.[position] === true) {
    return { onset: position, length: stepLength(song, section, track.id, position), held: false };
  }

  for (let onset = 0; onset <= position; onset += 1) {
    if (pattern.steps?.[track.id]?.[onset] !== true) continue;
    const length = stepLength(song, section, track.id, onset);
    if (onset + length > position) return { onset, length, held: onset !== position };
  }

  return { onset: -1, length: 0, held: false };
}

/**
 * Change the scale and move any note the new scale does not have to its
 * closest note, so a melody keeps its shape instead of changing octave.
 */
export function setSongScale(song, scaleId) {
  const scale = SCALES.find((entry) => entry.id === scaleId);
  if (!song || !scale) return null;

  const previous = scaleById(song.scale);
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
        const pitch = degreePitch(previous, clampDegree(degrees[index], previous.id));
        const next = degreeForPitch(scale, pitch);
        // A note counts as moved when its pitch changes (modes can keep the same
        // row number and still lift a note) or when it has to leave its row.
        if (degreePitch(scale, next) !== pitch || next !== degrees[index]) {
          degrees[index] = next;
          moved += 1;
        } else {
          degrees[index] = next;
        }
      }
    }
  }

  return { scale: scale.id, moved };
}

export function clearPattern(song, section) {
  if (!isSectionValid(section) || !song || !song.patterns) return null;
  song.patterns[section] = createPattern(songBars(song));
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

/* ------------------------------------------------------------------ chords */

/**
 * Chords are always in the key, so a kid cannot pick a sour one. Each chord is
 * a root (semitones above the song key) and a quality whose three notes are
 * spelled out here, which is what the pads play.
 */
export const CHORD_QUALITIES = [
  { id: 'major', name: 'Major', intervals: [0, 4, 7], suffix: '' },
  { id: 'minor', name: 'Minor', intervals: [0, 3, 7], suffix: 'm' },
  { id: 'sus2', name: 'Sus2', intervals: [0, 2, 7], suffix: 'sus2' },
  { id: 'sus4', name: 'Sus4', intervals: [0, 5, 7], suffix: 'sus4' },
  { id: 'six', name: 'Six', intervals: [0, 4, 9], suffix: '6' },
  { id: 'dim', name: 'Dim', intervals: [0, 3, 6], suffix: 'dim' },
];

const QUALITY_BY_INTERVALS = new Map(
  CHORD_QUALITIES.map((quality) => [quality.intervals.join(','), quality])
);

const FIFTHS = [0, 2, 4];

/**
 * The chords a scale can offer: every one of them uses only notes the scale
 * has, so nothing a kid picks sounds outside the tune.
 *
 * Seven-note scales get their own triads, stacked from scale notes, which is
 * why lydian offers D major (F natural is not in lydian) and Bm (which is).
 * Five- and six-note scales have no such triads, so they take the first shape
 * that fits, in order of how familiar it sounds, and fill up to five chords.
 */
function chordsForScale(scale) {
  const tones = scale.intervals;
  const belonging = new Set(tones);
  const chords = [];
  const taken = new Set();

  const add = (root, quality) => {
    const key = `${root}:${quality.id}`;
    if (chords.length >= 6 || taken.has(key)) return false;
    taken.add(key);
    chords.push({ root, quality: quality.id });
    return true;
  };

  if (tones.length >= 7) {
    for (let index = 0; index < tones.length; index += 1) {
      const root = tones[index];
      const notes = FIFTHS.map((step) => {
        const position = index + step;
        return tones[position % tones.length] + 12 * Math.floor(position / tones.length);
      });
      const quality = QUALITY_BY_INTERVALS.get(notes.map((note) => note - root).join(','));
      // Skip the one odd-sounding triad each scale has (the diminished one).
      if (quality && quality.id !== 'dim') add(root, quality);
    }
  } else {
    const fits = (root, quality) =>
      quality.intervals.every((interval) => belonging.has((root + interval) % 12));

    for (const root of tones) {
      const quality = CHORD_QUALITIES.find((entry) => fits(root, entry));
      if (quality) add(root, quality);
    }

    // A five-note scale can leave a root without any chord; add a second shape
    // on a root that already works so there are still five to choose from.
    for (const chord of [...chords]) {
      if (chords.length >= 5) break;
      for (const quality of CHORD_QUALITIES) {
        if (chords.length >= 5) break;
        if (fits(chord.root, quality)) add(chord.root, quality);
      }
    }
  }

  // Home first, then up the scale, so the shelf reads like a ladder.
  const order = new Map(CHORD_QUALITIES.map((quality, index) => [quality.id, index]));
  chords.sort((a, b) => a.root - b.root || order.get(a.quality) - order.get(b.quality));
  return chords;
}

const paletteCache = new Map();

function chordQuality(qualityId) {
  return CHORD_QUALITIES.find((entry) => entry.id === qualityId) || CHORD_QUALITIES[0];
}

/** The chord buttons a kid sees, built from the song's scale. */
export function chordPalette(scaleId = DEFAULT_SCALE) {
  const scale = scaleById(scaleId);
  if (!paletteCache.has(scale.id)) paletteCache.set(scale.id, chordsForScale(scale));
  return paletteCache.get(scale.id).map((chord) => ({ ...chord }));
}

/** The first chord of the palette: home. */
export function defaultChord(scaleId = DEFAULT_SCALE) {
  return chordPalette(scaleId)[0];
}

/** A safe chord object, or null when there is no chord there at all. */
export function normalizeChord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const root = Number(raw.root);
  if (!Number.isFinite(root)) return null;
  return { root: clampInt(root, 0, 11, 0), quality: chordQuality(raw.quality).id };
}

/** A pitch class name that wraps past B instead of clamping there. */
function pitchClass(value) {
  const pitch = ((Math.round(Number(value)) || 0) % 12 + 12) % 12;
  return NOTE_NAMES[pitch];
}

/** "C", "Am", "D#" — the short name painted on a pad. */
export function chordLabel(chord, keyIndex = 0) {
  const normalized = normalizeChord(chord);
  if (!normalized) return '';
  return `${pitchClass(clampKey(keyIndex) + normalized.root)}${chordQuality(normalized.quality).suffix}`;
}

/** The three notes to play for one chord, spreading upward from C4. */
export function chordMidis(chord, keyIndex = 0) {
  const normalized = normalizeChord(chord) || defaultChord();
  const root = ROOT_MIDI + 12 + clampKey(keyIndex) + normalized.root;
  return chordQuality(normalized.quality).intervals.map((interval) => root + interval);
}

/** The chord planted on one step, or null. */
export function stepChord(song, section, step) {
  const pattern = sectionPattern(song, section);
  if (!pattern || !Array.isArray(pattern.chords)) return null;
  const position = clampInt(step, 0, patternLength(pattern) - 1, -1);
  if (position < 0) return null;
  return normalizeChord(pattern.chords[position]);
}

/**
 * Tap a chord step: plant the chosen chord, swap to it, or take it away when
 * the same chord is already there. Returns the chord and whether it is on.
 */
export function placeChord(song, section, step, chord) {
  const pattern = sectionPattern(song, section);
  if (!pattern || !Array.isArray(pattern.chords) || !Array.isArray(pattern.steps?.chords)) {
    return null;
  }
  const position = clampInt(step, 0, patternLength(pattern) - 1, -1);
  if (position < 0) return null;

  const next = normalizeChord(chord) || defaultChord(song.scale);
  const current = normalizeChord(pattern.chords[position]);
  const same =
    current && current.root === next.root && current.quality === next.quality;

  if (same && pattern.steps.chords[position] === true) {
    pattern.steps.chords[position] = false;
    return { chord: current, on: false };
  }

  pattern.chords[position] = next;
  pattern.steps.chords[position] = true;
  return { chord: next, on: true };
}

/* ------------------------------------------------------------------- notes */

export function noteToMidi(trackId, noteIndex, keyIndex, scaleId = DEFAULT_SCALE) {
  const track = trackById(trackId);
  const octave = track ? track.octave || 0 : 0;
  const scale = scaleById(scaleId);
  const degree = clampDegree(noteIndex, scale.id);
  return ROOT_MIDI + clampKey(keyIndex) + octave * 12 + degreePitch(scale, degree);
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
