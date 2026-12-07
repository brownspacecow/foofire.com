/* -------------------------------------------------------------------------
 * Beat Garden — what one step sounds like.
 *
 * The song model knows which pads are lit and how many beats a note holds;
 * this turns a step into the voices the audio engine should start, with their
 * lengths in seconds. Keeping it out of the DOM means the scheduling the app
 * really does can be checked in Node against a fake AudioContext.
 * ---------------------------------------------------------------------- */

import {
  TRACKS,
  chordMidis,
  isTrackMuted,
  noteToMidi,
  stepChord,
  stepLength,
  stepNote,
} from './song.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Seconds per step — one sixteenth note — at a tempo. */
export function stepSecondsFor(tempo) {
  return 60 / clamp(Number(tempo) || 96, 40, 240) / 4;
}

/**
 * The voices one step of one part starts. Each held note carries its own
 * audible length, so a four-beat note is scheduled four beats long.
 */
export function stepVoices(song, section, step) {
  const pattern = song?.patterns?.[section];
  if (!pattern) return [];

  const seconds = stepSecondsFor(song.tempo);
  const voices = [];

  for (const track of TRACKS) {
    if (pattern.steps?.[track.id]?.[step] !== true) continue;
    if (isTrackMuted(song, track.id)) continue;

    if (track.kind === 'drum') {
      voices.push({ trackId: track.id, sound: track.sound, kind: 'drum' });
      continue;
    }

    if (track.kind === 'chord') {
      const chord = stepChord(song, section, step);
      if (!chord) continue;
      // A chord rings a little past its step so it never sounds clipped.
      const beats = stepLength(song, section, track.id, step);
      const duration = seconds * Math.max(2.2, beats * 0.95);
      for (const midi of chordMidis(chord, song.keyIndex)) {
        voices.push({
          trackId: track.id,
          sound: track.sound,
          kind: 'note',
          midi,
          duration,
          level: 0.5,
          beats,
        });
      }
      continue;
    }

    // A held note rings for as many beats as it is long, never less than the
    // instrument's own natural tail.
    const beats = stepLength(song, section, track.id, step);
    const natural = track.sound === 'bells' ? 2.4 : track.sound === 'keys' ? 1.5 : 1.1;
    const duration = seconds * Math.max(natural, beats * 0.95);
    voices.push({
      trackId: track.id,
      sound: track.sound,
      kind: 'note',
      midi: noteToMidi(
        track.id,
        stepNote(song, section, track.id, step),
        song.keyIndex,
        song.scale
      ),
      duration,
      beats,
    });
  }

  return voices;
}
