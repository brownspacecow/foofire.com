/* -------------------------------------------------------------------------
 * Beat Garden — surprise songs.
 *
 * A random song is just ordinary song data, built from one of a few friendly
 * genres: a tempo, a scale, a drum groove, a chord progression, a bass line
 * and a little melody, all in the key so nothing can sound wrong. Every choice
 * comes from an injected `rng`, so a test can pin a seed and get the same song.
 * ---------------------------------------------------------------------- */

import { chordPalette, createSong, clearPattern, scaleDegreeCount, SCALES } from './song.js';
import { uniqueSongName } from './library.js';

/**
 * One genre is a layer of rhythms plus the ingredients a kid would recognise:
 * disco bounces on every beat, a lullaby is slow and sparse, arcade music is
 * fast and twinkly. `tempo` is the range the dice picks from.
 */
export const GENRES = [
  {
    id: 'disco',
    name: 'Disco',
    emoji: '🪩',
    tempo: [112, 122],
    scales: ['dorian', 'major', 'minor'],
    melody: ['keys', 'bells'],
    drums: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], ghostHat: 0.3 },
    chords: { steps: [2, 6, 10, 14], progressions: [[0, 1, 2, 1], [0, 1, 3, 1], [0, 2, 1, 3]] },
    bass: { steps: [0, 2, 4, 6, 8, 10, 12, 14], jump: 0.25 },
    lead: { steps: [2, 6, 10, 14], neighbour: 0.25 },
  },
  {
    id: 'hip-hop',
    name: 'Hip hop',
    emoji: '🎤',
    tempo: [84, 96],
    scales: ['minor-pentatonic', 'minor', 'blues'],
    melody: ['keys', 'bells'],
    drums: { kick: [0, 3, 6, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], ghostHat: 0.2 },
    chords: { steps: [0, 8], progressions: [[0, 2], [0, 1], [0, 3]] },
    bass: { steps: [0, 6, 8, 12], jump: 0.15 },
    lead: { steps: [2, 7, 10, 14], neighbour: 0.4 },
  },
  {
    id: 'rock',
    name: 'Rock',
    emoji: '🎸',
    tempo: [120, 144],
    scales: ['mixolydian', 'major', 'minor-pentatonic'],
    melody: ['keys', 'bells'],
    drums: { kick: [0, 3, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], ghostHat: 0 },
    chords: { steps: [0, 4, 8, 12], progressions: [[0, 1, 2, 1], [0, 2, 1, 3], [0, 0, 1, 1]] },
    bass: { steps: [0, 2, 4, 6, 8, 10, 12, 14], jump: 0.1 },
    lead: { steps: [0, 4, 8, 12], neighbour: 0.2 },
  },
  {
    id: 'techno',
    name: 'Dance',
    emoji: '🎧',
    tempo: [124, 136],
    scales: ['minor', 'dorian', 'minor-pentatonic'],
    melody: ['bells', 'keys'],
    drums: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], ghostHat: 0.45 },
    chords: { steps: [3, 11], progressions: [[0, 1], [0, 2], [0, 3]] },
    bass: { steps: [0, 2, 4, 6, 8, 10, 12, 14], jump: 0.35 },
    lead: { steps: [1, 5, 9, 13], neighbour: 0.5 },
  },
  {
    id: 'lullaby',
    name: 'Lullaby',
    emoji: '🌙',
    tempo: [66, 78],
    scales: ['major', 'lydian', 'pentatonic'],
    melody: ['bells', 'keys'],
    drums: { kick: [0, 8], snare: [], hat: [], ghostHat: 0 },
    chords: { steps: [0, 8], progressions: [[0, 1], [0, 2], [0, 1]] },
    bass: { steps: [0, 8], jump: 0 },
    lead: { steps: [0, 3, 6, 10, 14], neighbour: 0.2 },
  },
  {
    id: 'reggae',
    name: 'Reggae',
    emoji: '🌴',
    tempo: [72, 86],
    scales: ['dorian', 'major', 'minor'],
    melody: ['keys', 'bells'],
    drums: { kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14], ghostHat: 0.15 },
    chords: { steps: [2, 6, 10, 14], progressions: [[0, 1, 0, 2], [0, 2, 1, 2], [0, 0, 1, 1]] },
    bass: { steps: [0, 4, 8, 12], jump: 0.2 },
    lead: { steps: [2, 6, 10, 14], neighbour: 0.3 },
  },
  {
    id: 'arcade',
    name: 'Arcade',
    emoji: '🕹️',
    tempo: [140, 152],
    scales: ['major', 'lydian', 'mixolydian'],
    melody: ['bells'],
    drums: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [1, 3, 5, 7, 9, 11, 13, 15], ghostHat: 0.2 },
    chords: { steps: [0, 4, 8, 12], progressions: [[0, 2, 1, 2], [0, 1, 2, 3], [0, 3, 1, 2]] },
    bass: { steps: [0, 2, 4, 6, 8, 10, 12, 14], jump: 0.4 },
    lead: { steps: [0, 2, 4, 6, 8, 10, 12, 14], neighbour: 0.45 },
  },
];

export const GENRE_IDS = GENRES.map((genre) => genre.id);

const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

const scaleIntervals = (scaleId) =>
  (SCALES.find((scale) => scale.id === scaleId) || SCALES[0]).intervals;

/**
 * The row of a chord root in the first octave. Every chord the shelf offers is
 * built from scale notes, so its root always has a row to point at.
 */
function rootDegree(intervals, semitones) {
  const index = intervals.indexOf(((semitones % 12) + 12) % 12);
  return index === -1 ? 0 : index;
}

/** Lay down one part: drums, then chords, then bass and tune over the chords. */
function buildPart({ song, profile, scaleId, section, variation, rng }) {
  const pattern = clearPattern(song, section);
  const intervals = scaleIntervals(scaleId);
  const degrees = scaleDegreeCount(scaleId);
  const length = intervals.length;

  const put = (trackId, steps) => {
    for (const step of steps) {
      if (step >= 0 && step < pattern.steps[trackId].length) pattern.steps[trackId][step] = true;
    }
  };

  put('kick', profile.drums.kick);
  put('snare', profile.drums.snare);
  put('hat', profile.drums.hat);

  // A sprinkle of extra hats off the beat keeps the groove from sounding stiff.
  const ghost = profile.drums.ghostHat || 0;
  if (ghost) {
    for (let step = 1; step < pattern.steps.hat.length; step += 2) {
      if (rng() < ghost) pattern.steps.hat[step] = true;
    }
  }

  // Chords from this scale's own shelf, so every one of them fits the tune.
  const palette = chordPalette(scaleId);
  const progressions = profile.chords.progressions;
  const progression = pick(progressions, rng).slice();
  if (variation) progression.reverse();

  const chordSteps = profile.chords.steps;
  const chordByStep = new Map();
  chordSteps.forEach((step, index) => {
    const chord = palette[progression[index % progression.length] % palette.length];
    pattern.steps.chords[step] = true;
    pattern.chords[step] = { ...chord };
    chordByStep.set(step, chord);
  });

  // The chord sounding at a step: the last one planted, or the first to come.
  const chordSounding = (step) => {
    let found = chordByStep.get(chordSteps[0]);
    for (const chordStep of chordSteps) {
      if (chordStep <= step && chordByStep.has(chordStep)) found = chordByStep.get(chordStep);
    }
    return found;
  };

  // Bass follows the chords, dropping or lifting an octave for bounce.
  for (const step of profile.bass.steps) {
    if (variation && rng() < 0.2) continue;
    const chord = chordSounding(step);
    const lift = rng() < (profile.bass.jump || 0) ? length : 0;
    const degree = Math.min(degrees - 1, rootDegree(intervals, chord.root) + lift);
    pattern.steps.bass[step] = true;
    pattern.notes.bass[step] = degree;
  }

  // A tune an octave above the chords, leaning on notes the chord already has.
  for (const step of profile.lead.steps) {
    if (variation && rng() < 0.35) continue;
    if (!variation && profile.lead.steps.length > 4 && rng() < 0.2) continue;
    const chord = chordSounding(step);
    const neighbour = rng() < profile.lead.neighbour ? 1 : 0;
    const degree = Math.min(
      degrees - 1,
      rootDegree(intervals, chord.root) + length + neighbour
    );
    pattern.steps[song.melody][step] = true;
    pattern.notes[song.melody][step] = degree;
    // Some notes ring for two beats instead of one.
    if (rng() < 0.25) pattern.lengths[song.melody][step] = 2;
  }

  // Second parts get a little fill at the end of the bar.
  if (variation) {
    pattern.steps.snare[15] = true;
    if (rng() < 0.5) pattern.steps.kick[14] = true;
  }

  return pattern;
}

/**
 * A whole random song, ready for the studio: `{ song, genre }` where `genre` is
 * just `{ id, name, emoji }` for the message that says what arrived.
 */
export function randomSong({ songs = [], rng = Math.random, genre = null } = {}) {
  const profile = GENRES.find((entry) => entry.id === genre) || pick(GENRES, rng);
  const scaleId = pick(profile.scales, rng);
  const song = createSong(uniqueSongName(songs, `${profile.name} tune`));

  const [low, high] = profile.tempo;
  song.tempo = low + Math.floor(rng() * (high - low + 1));
  song.keyIndex = Math.min(11, Math.floor(rng() * 12));
  song.scale = scaleId;
  song.melody = pick(profile.melody, rng);

  buildPart({ song, profile, scaleId, section: 'A', variation: false, rng });

  // Sometimes the surprise comes with a second part to build a song from.
  if (rng() < 0.55) {
    buildPart({ song, profile, scaleId, section: 'B', variation: true, rng });
    song.chain = ['A', 'B'];
  } else {
    clearPattern(song, 'B');
    song.chain = ['A'];
  }

  return {
    song,
    genre: { id: profile.id, name: profile.name, emoji: profile.emoji },
  };
}
