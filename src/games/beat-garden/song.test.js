import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BARS,
  MAX_BARS,
  MAX_LIBRARY,
  MIN_BARS,
  SCALES,
  SECTION_IDS,
  STEPS_PER_BAR,
  STEPS_PER_PATTERN,
  TRACKS,
  addChainSection,
  chainForPlayback,
  chordLabel,
  chordMidis,
  chordPalette,
  clampBars,
  clearPattern,
  countSteps,
  createPattern,
  createSong,
  defaultChord,
  isPatternEmpty,
  isTrackMuted,
  keyName,
  libraryHasRoom,
  midiName,
  normalizeChain,
  normalizeChord,
  normalizeSong,
  normalizeSongList,
  noteNameFor,
  noteToMidi,
  patternLength,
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
  songFromJSON,
  songMelody,
  songToJSON,
  stepChord,
  stepHold,
  stepLength,
  stepNote,
  stepsForBars,
  toggleStep,
  toggleTrackMute,
} from './song.js';

test('a new song has four parts, seven tracks and a starter beat', () => {
  const song = createSong('Test song');

  assert.equal(song.name, 'Test song');
  assert.equal(song.tempo, 96);
  assert.equal(song.keyIndex, 0);
  assert.equal(song.scale, 'pentatonic');
  assert.deepEqual(song.chain, ['A']);
  assert.deepEqual(Object.keys(song.patterns), SECTION_IDS);

  for (const section of SECTION_IDS) {
    const pattern = song.patterns[section];
    for (const track of TRACKS) {
      assert.equal(pattern.steps[track.id].length, STEPS_PER_PATTERN);
      if (track.kind === 'melodic') {
        assert.equal(pattern.notes[track.id].length, STEPS_PER_PATTERN);
      }
    }
    assert.equal(pattern.chords.length, STEPS_PER_PATTERN);
  }

  assert.deepEqual(song.patterns.A.chords[0], { root: 0, quality: 'major' });
  assert.deepEqual(song.patterns.A.chords[8], { root: 5, quality: 'major' });
  assert.equal(song.patterns.A.steps.chords[0], true);
  assert.equal(song.patterns.A.steps.chords[4], false);
  assert.equal(song.patterns.B.steps.chords[0], false);

  assert.equal(song.patterns.A.notes.bass[0], 0);
  assert.equal(song.patterns.A.notes.bass[6], 2);
  assert.equal(song.patterns.A.notes.keys[2], 2);
  assert.equal(song.patterns.A.notes.keys[10], 4);
  assert.equal(song.patterns.A.steps.kick[0], true);
  assert.equal(song.patterns.A.steps.kick[1], false);
  assert.equal(countSteps(song.patterns.A) > 0, true);
  assert.equal(isPatternEmpty(song.patterns.B), true);
  assert.equal(countSteps(song.patterns.B), 0);
});

test('a part is four bars by default and the model knows its length', () => {
  const song = createSong('Bars');
  assert.equal(DEFAULT_BARS, 4);
  assert.equal(STEPS_PER_BAR, 4);
  assert.equal(song.bars, 4);
  assert.equal(songBars(song), 4);
  assert.equal(stepsForBars(4), 16);
  assert.equal(stepsForBars(1), 4);
  assert.equal(createPattern(2).steps.kick.length, 8);
  assert.equal(patternLength(song.patterns.A), 16);

  // Nothing in a part can be indexed past its own last step.
  assert.equal(toggleStep(song, 'B', 'kick', 99), true);
  assert.equal(song.patterns.B.steps.kick[15], true);
});

test('parts can grow and shrink, keeping the sounds that still fit', () => {
  const song = createSong('Growing');
  assert.equal(setSongBars(song, 8), 8);
  assert.equal(song.bars, 8);

  for (const section of SECTION_IDS) {
    const pattern = song.patterns[section];
    for (const track of TRACKS) {
      assert.equal(pattern.steps[track.id].length, 32);
      if (track.kind === 'melodic') assert.equal(pattern.notes[track.id].length, 32);
    }
    assert.equal(pattern.chords.length, 32);
    assert.equal(patternLength(pattern), 32);
  }

  // The starter groove and its chords survive, and new steps are empty.
  assert.equal(song.patterns.A.steps.kick[12], true);
  assert.equal(song.patterns.A.steps.kick[20], false);
  assert.deepEqual(song.patterns.A.chords[8], { root: 5, quality: 'major' });
  assert.equal(song.patterns.A.chords[20], null);

  // Shrinking drops the steps past the new end but keeps the start.
  assert.equal(setSongBars(song, 1), 1);
  assert.equal(song.patterns.A.steps.kick.length, 4);
  assert.equal(song.patterns.A.chords.length, 4);
  assert.equal(song.patterns.A.steps.kick[0], true);
  assert.equal(song.patterns.A.steps.kick[3], false);

  // Clearing a part respects the part length.
  assert.equal(clearPattern(song, 'D').steps.kick.length, 4);
  assert.equal(song.patterns.D.chords.length, 4);

  // Lengths clamp to one bar and eight bars.
  assert.equal(setSongBars(song, 0), MIN_BARS);
  assert.equal(setSongBars(song, 99), MAX_BARS);
  assert.equal(clampBars('nope'), DEFAULT_BARS);
  assert.equal(songBars(null), DEFAULT_BARS);
  assert.equal(setSongBars(null, 4), null);
});

test('shrinking a part shortens the notes that used to reach its end', () => {
  const song = createSong('Holds');
  clearPattern(song, 'B');
  assert.equal(toggleStep(song, 'B', 'keys', 2), true);
  assert.equal(setStepLength(song, 'B', 'keys', 2, 99), 14);

  assert.equal(setSongBars(song, 1), 1);
  assert.equal(stepLength(song, 'B', 'keys', 2), 2);
  assert.equal(song.patterns.B.steps.keys[2], true);
  assert.equal(setStepLength(song, 'B', 'keys', 2, 5), 2);

  assert.equal(setSongBars(song, 2), 2);
  assert.equal(song.patterns.B.lengths.keys[2], 2);
});

test('a saved song keeps its part length and older saves stay four bars', () => {
  const song = createSong('Saved length');
  setSongBars(song, 8);

  const restored = songFromJSON(songToJSON(song));
  assert.equal(songBars(restored), 8);
  assert.equal(restored.patterns.A.steps.hat.length, 32);

  // Saves from before parts could change length have sixteen steps: four bars.
  const old = normalizeSong({ version: 6, name: 'Old save' });
  assert.equal(songBars(old), 4);
  assert.equal(old.patterns.A.steps.kick.length, STEPS_PER_PATTERN);

  // A save that claims more bars than it holds grows with empty steps.
  const longer = normalizeSong({ name: 'Half', bars: 8, patterns: { A: createPattern(2) } });
  assert.equal(longer.patterns.A.steps.kick.length, 32);
  assert.equal(longer.patterns.A.steps.kick[20], false);

  // Junk lengths become the default; the rest stay inside one to eight bars.
  assert.equal(songBars(normalizeSong({ name: 'Junk', bars: 'nope' })), DEFAULT_BARS);
  assert.equal(songBars(normalizeSong({ name: 'Junk', bars: 99 })), MAX_BARS);
  assert.equal(songBars(normalizeSong({ name: 'Junk', bars: -3 })), MIN_BARS);
});

test('toggling a step flips only that cell', () => {
  const song = createSong();
  clearPattern(song, 'B');

  assert.equal(toggleStep(song, 'B', 'snare', 5), true);
  assert.equal(song.patterns.B.steps.snare[5], true);
  assert.equal(song.patterns.B.steps.snare[4], false);
  assert.equal(song.patterns.B.steps.kick[5], false);

  assert.equal(toggleStep(song, 'B', 'snare', 5), false);
  assert.equal(song.patterns.B.steps.snare[5], false);

  assert.equal(toggleStep(song, 'Z', 'snare', 5), null);
  assert.equal(toggleStep(song, 'B', 'nope', 5), null);

  // Out-of-range positions clamp to the nearest real step.
  assert.equal(toggleStep(song, 'B', 'snare', 99), true);
  assert.equal(song.patterns.B.steps.snare[STEPS_PER_PATTERN - 1], true);
  assert.equal(toggleStep(song, 'B', 'snare', 99), false);
});

test('step edits clamp into range and notes start from the track default', () => {
  const song = createSong();
  clearPattern(song, 'C');

  assert.equal(toggleStep(song, 'C', 'hat', 99), true);
  assert.equal(song.patterns.C.steps.hat[STEPS_PER_PATTERN - 1], true);

  assert.equal(toggleStep(song, 'C', 'hat', -4), true);
  assert.equal(song.patterns.C.steps.hat[0], true);

  assert.equal(stepNote(song, 'C', 'keys', 0), 2);
  assert.equal(stepNote(song, 'C', 'keys', 9), 2);
  assert.equal(stepNote(song, 'C', 'kick', 0), 0);
  assert.equal(setStepNote(song, 'C', 'keys', 3, 5), 5);
  assert.equal(stepNote(song, 'C', 'keys', 3), 5);
  assert.equal(setStepNote(song, 'C', 'keys', 3, 99), 14);
  assert.equal(stepNote(song, 'C', 'keys', 3), 14);
  assert.equal(setStepNote(song, 'C', 'keys', 99, 2), 2);
  assert.equal(stepNote(song, 'C', 'keys', STEPS_PER_PATTERN - 1), 2);
  assert.equal(setStepNote(song, 'C', 'kick', 0, 2), null);
});

test('chords are planted, swapped and lifted from a step', () => {
  const song = createSong('Chords');
  clearPattern(song, 'A');

  assert.equal(stepChord(song, 'A', 0), null);
  assert.deepEqual(placeChord(song, 'A', 0, { root: 0, quality: 'major' }), {
    chord: { root: 0, quality: 'major' },
    on: true,
  });
  assert.equal(song.patterns.A.steps.chords[0], true);
  assert.deepEqual(stepChord(song, 'A', 0), { root: 0, quality: 'major' });

  // The same chord again lifts it off, but remembers which chord it was.
  assert.deepEqual(placeChord(song, 'A', 0, { root: 0, quality: 'major' }), {
    chord: { root: 0, quality: 'major' },
    on: false,
  });
  assert.equal(song.patterns.A.steps.chords[0], false);
  assert.deepEqual(stepChord(song, 'A', 0), { root: 0, quality: 'major' });
  assert.equal(placeChord(song, 'A', 0, { root: 0, quality: 'major' }).on, true);

  // A different chord on a lit step swaps places instead of removing.
  assert.deepEqual(placeChord(song, 'A', 0, { root: 7, quality: 'major' }), {
    chord: { root: 7, quality: 'major' },
    on: true,
  });
  assert.equal(chordLabel(stepChord(song, 'A', 0), 0), 'G');
  assert.equal(song.patterns.A.steps.chords[0], true);

  // Planting straight on the grid still gets a real chord to play.
  assert.equal(toggleStep(song, 'A', 'chords', 4), true);
  assert.deepEqual(stepChord(song, 'A', 4), defaultChord(song.scale));
  assert.equal(toggleStep(song, 'A', 'chords', 4), false);

  assert.equal(placeChord(song, 'A', 'nope', { root: 0, quality: 'major' }), null);
  assert.equal(placeChord(song, 'Z', 0, { root: 0, quality: 'major' }), null);
  assert.equal(placeChord(song, 'A', 0, null).on, true);
  assert.deepEqual(stepChord(song, 'A', 0), defaultChord(song.scale));
});

test('chord choices follow the key and the scale', () => {
  const major = chordPalette('major');
  const minor = chordPalette('minor');
  assert.deepEqual(major.map((chord) => chord.root), [0, 2, 4, 5, 7, 9]);
  assert.deepEqual(major.map((chord) => chord.quality), [
    'major',
    'minor',
    'minor',
    'major',
    'major',
    'minor',
  ]);
  assert.deepEqual(minor.map((chord) => chord.root), [0, 3, 5, 7, 8, 10]);
  assert.deepEqual(minor.map((chord) => chord.quality), [
    'minor',
    'major',
    'minor',
    'minor',
    'major',
    'major',
  ]);
  assert.equal(major.length, 6);
  assert.equal(minor.length, 6);
  assert.equal(major[0].quality, 'major');
  assert.equal(minor[0].quality, 'minor');
  assert.deepEqual(defaultChord('minor'), { root: 0, quality: 'minor' });

  assert.equal(chordLabel({ root: 0, quality: 'major' }, 0), 'C');
  assert.equal(chordLabel({ root: 9, quality: 'minor' }, 0), 'Am');
  assert.equal(chordLabel({ root: 3, quality: 'major' }, 0), 'D#');
  assert.equal(chordLabel({ root: 0, quality: 'minor' }, 7), 'Gm');
  // Names roll into the next octave instead of piling up on B.
  assert.equal(chordLabel({ root: 5, quality: 'major' }, 7), 'C');
  assert.equal(chordLabel({ root: 10, quality: 'major' }, 7), 'F');
  assert.equal(chordLabel({ root: 4, quality: 'minor' }, 11), 'D#m');
  assert.equal(chordLabel(null, 0), '');

  assert.deepEqual(chordMidis({ root: 0, quality: 'major' }, 0), [60, 64, 67]);
  assert.deepEqual(chordMidis({ root: 9, quality: 'minor' }, 0), [69, 72, 76]);
  assert.deepEqual(chordMidis({ root: 0, quality: 'minor' }, 7), [67, 70, 74]);
  assert.deepEqual(chordMidis(null, 0), [60, 64, 67]);

  assert.deepEqual(normalizeChord({ root: 4, quality: 'nope' }), {
    root: 4,
    quality: 'major',
  });
  assert.deepEqual(normalizeChord({ root: 99, quality: 'minor' }), {
    root: 11,
    quality: 'minor',
  });
  assert.equal(normalizeChord(null), null);
  assert.equal(normalizeChord('C'), null);
});

test('junk chords are cleaned and old saves get a silent chord row', () => {
  const restored = normalizeSong({
    patterns: {
      A: {
        steps: { chords: [true, true, true] },
        chords: [{ root: 99, quality: 'minor' }, 'nope', { quality: 'major' }],
      },
    },
  });

  assert.equal(restored.patterns.A.steps.chords[0], true);
  assert.deepEqual(restored.patterns.A.chords[0], { root: 11, quality: 'minor' });
  // A lit step always sounds, so a missing chord falls back to home.
  assert.deepEqual(restored.patterns.A.chords[1], { root: 0, quality: 'major' });
  assert.deepEqual(restored.patterns.A.chords[2], { root: 0, quality: 'major' });
  assert.equal(restored.patterns.A.chords.length, STEPS_PER_PATTERN);
  assert.equal(restored.patterns.A.chords[3], null);

  const old = normalizeSong({ version: 2, patterns: { A: { steps: { keys: [true] } } } });
  assert.deepEqual(old.patterns.A.chords, Array(STEPS_PER_PATTERN).fill(null));
  assert.equal(old.patterns.A.steps.chords.some(Boolean), false);
});

test('clearing a part leaves the rest of the song alone', () => {
  const song = createSong();
  clearPattern(song, 'A');

  assert.equal(isPatternEmpty(song.patterns.A), true);
  assert.equal(isPatternEmpty(song.patterns.B), true);
  assert.equal(song.chain.length >= 1, true);
});

test('normalizeSong turns junk into a playable song', () => {
  const song = normalizeSong({
    name: '   Space   song  ',
    tempo: 9_999,
    keyIndex: -8,
    chain: ['a', 'B', 'Q', 4, 'c', 'd'],
    patterns: {
      A: {
        steps: { kick: [true, 1, 'yes', null, true], snare: 'nope' },
        notes: { bass: 99, keys: -3, bells: 2 },
      },
      Z: { steps: { kick: [true] } },
    },
  });

  assert.ok(song);
  assert.equal(song.name, 'Space song');
  assert.equal(song.tempo, 160);
  assert.equal(song.keyIndex, 0);
  assert.deepEqual(song.chain, ['A', 'B', 'C', 'D']);
  assert.equal(song.patterns.A.steps.kick[0], true);
  assert.equal(song.patterns.A.steps.kick[1], false);
  assert.equal(song.patterns.A.steps.kick[4], true);
  assert.equal(song.patterns.A.steps.kick[5], false);
  assert.deepEqual(song.patterns.A.notes.bass, Array(STEPS_PER_PATTERN).fill(14));
  assert.deepEqual(song.patterns.A.notes.keys, Array(STEPS_PER_PATTERN).fill(0));
  assert.deepEqual(song.patterns.A.notes.bells, Array(STEPS_PER_PATTERN).fill(2));
  assert.deepEqual(Object.keys(song.patterns), SECTION_IDS);

  for (const track of TRACKS) {
    assert.equal(song.patterns.Z, undefined);
    assert.equal(song.patterns.A.steps[track.id].length, STEPS_PER_PATTERN);
  }
});

test('normalizeSong refuses values that are not songs', () => {
  assert.equal(normalizeSong(null), null);
  assert.equal(normalizeSong('song'), null);
  assert.equal(normalizeSong([]), null);
  assert.equal(normalizeSong(42), null);

  const empty = normalizeSong({});
  assert.ok(empty);
  assert.equal(empty.name, 'Untitled song');
  assert.deepEqual(empty.chain, ['A']);
  assert.equal(empty.tempo, 96);
});

test('version 1 single-note saves become per-step melodies', () => {
  const restored = normalizeSong({
    version: 1,
    patterns: {
      A: { steps: { keys: [true] }, notes: { bass: 2, keys: 4, bells: 0 } },
    },
  });

  assert.equal(restored.scale, 'pentatonic');
  assert.deepEqual(restored.patterns.A.notes.bass, Array(STEPS_PER_PATTERN).fill(2));
  assert.deepEqual(restored.patterns.A.notes.keys, Array(STEPS_PER_PATTERN).fill(4));
  assert.deepEqual(restored.patterns.A.notes.bells, Array(STEPS_PER_PATTERN).fill(0));
  assert.equal(restored.patterns.A.steps.keys[0], true);
});

test('songs survive a JSON round trip', () => {
  const song = createSong('Round trip');
  song.chain = ['A', 'B', 'A', 'A'];
  song.tempo = 128;
  song.keyIndex = 7;
  toggleStep(song, 'B', 'bells', 3);
  placeChord(song, 'B', 8, { root: 5, quality: 'major' });
  placeChord(song, 'B', 12, { root: 9, quality: 'minor' });

  const restored = songFromJSON(songToJSON(song));
  assert.deepEqual(restored, normalizeSong(song));
  assert.equal(restored.patterns.B.steps.chords[8], true);
  assert.equal(restored.patterns.B.chords[8].root, 5);
  assert.equal(restored.patterns.B.chords[12].quality, 'minor');
  assert.equal(restored.patterns.B.steps.chords[12], true);
  assert.equal(songFromJSON('{not json'), null);
  assert.equal(songFromJSON(undefined), null);
});

test('notes, tempo, chain and library order survive the app save/load paths', () => {
  const song = createSong('Reload proof');
  song.id = 'reload-proof';
  song.tempo = 140;
  song.keyIndex = 2;
  song.chain = ['A', 'B', 'A'];
  clearPattern(song, 'A');
  clearPattern(song, 'B');

  setStepNote(song, 'A', 'bass', 0, 0);
  setStepNote(song, 'A', 'bass', 4, 2);
  setStepNote(song, 'A', 'keys', 2, 2);
  setStepNote(song, 'A', 'keys', 6, 4);
  setStepNote(song, 'A', 'bells', 1, 0);
  setStepNote(song, 'A', 'bells', 5, 4);
  setStepNote(song, 'B', 'bass', 2, 1);
  setStepNote(song, 'B', 'keys', 0, 3);
  setStepNote(song, 'B', 'bells', 4, 0);
  for (const step of [0, 4, 8, 12]) toggleStep(song, 'A', 'bass', step);
  for (const step of [2, 6, 10, 14]) toggleStep(song, 'A', 'keys', step);
  for (const step of [1, 5, 9, 13]) toggleStep(song, 'A', 'bells', step);
  for (const step of [2, 10]) toggleStep(song, 'B', 'bass', step);
  toggleStep(song, 'B', 'keys', 0);
  toggleStep(song, 'B', 'bells', 4);

  const expected = normalizeSong(song);
  const restoredWorking = songFromJSON(songToJSON(song));
  const storedLibrary = [
    song,
    ...Array.from({ length: 39 }, (_, index) => {
      const old = createSong(`Old ${index}`);
      old.id = `old-${index}`;
      return old;
    }),
  ];
  const restoredLibrary = normalizeSongList(JSON.parse(JSON.stringify(storedLibrary)));

  assert.deepEqual(restoredWorking, expected);
  assert.deepEqual(restoredLibrary[0], expected);
  assert.deepEqual(
    restoredLibrary.map((entry) => entry.id),
    storedLibrary.map((entry) => entry.id)
  );
  assert.equal(restoredLibrary.length, MAX_LIBRARY);
  assert.equal(restoredWorking.tempo, 140);
  assert.deepEqual(restoredWorking.chain, ['A', 'B', 'A']);
  assert.equal(restoredWorking.patterns.A.notes.bass[0], 0);
  assert.equal(restoredWorking.patterns.A.notes.bass[4], 2);
  assert.equal(restoredWorking.patterns.A.notes.keys[2], 2);
  assert.equal(restoredWorking.patterns.A.notes.keys[6], 4);
  assert.equal(restoredWorking.patterns.B.notes.bass[2], 1);
  assert.equal(restoredWorking.patterns.B.notes.keys[0], 3);
  assert.equal(restoredWorking.patterns.A.steps.bass[0], true);
  assert.equal(restoredWorking.patterns.A.steps.bass[4], true);
  assert.equal(restoredWorking.patterns.A.steps.keys[2], true);
  assert.equal(restoredWorking.patterns.A.steps.bells[13], true);
  assert.equal(restoredWorking.patterns.B.steps.bass[10], true);
  assert.equal(restoredWorking.patterns.B.steps.keys[0], true);
  assert.equal(restoredWorking.patterns.B.steps.bells[4], true);
});

test('an unsaved draft round-trips without touching the saved library', () => {
  const saved = createSong('Saved base');
  saved.id = 'saved-base';
  saved.tempo = 110;
  const library = normalizeSongList([saved]);
  const storedLibrary = JSON.stringify(library);

  const draft = createSong('New song');
  draft.tempo = 132;
  draft.keyIndex = 5;
  draft.chain = ['A', 'B'];
  clearPattern(draft, 'A');
  clearPattern(draft, 'B');
  setStepNote(draft, 'A', 'bass', 0, 0);
  setStepNote(draft, 'A', 'bass', 4, 2);
  setStepNote(draft, 'A', 'keys', 2, 2);
  setStepNote(draft, 'A', 'keys', 6, 4);
  setStepNote(draft, 'A', 'bells', 1, 0);
  setStepNote(draft, 'A', 'bells', 5, 4);
  setStepNote(draft, 'B', 'bass', 2, 1);
  setStepNote(draft, 'B', 'keys', 0, 3);
  setStepNote(draft, 'B', 'bells', 4, 0);
  for (const step of [0, 4, 8, 12]) toggleStep(draft, 'A', 'bass', step);
  for (const step of [2, 6, 10, 14]) toggleStep(draft, 'A', 'keys', step);
  for (const step of [1, 5, 9, 13]) toggleStep(draft, 'A', 'bells', step);
  toggleStep(draft, 'B', 'bass', 2);
  toggleStep(draft, 'B', 'keys', 0);
  toggleStep(draft, 'B', 'bells', 4);

  const restored = songFromJSON(songToJSON(draft));
  const libraryAfter = normalizeSongList(JSON.parse(storedLibrary));

  assert.deepEqual(restored, normalizeSong(draft));
  assert.equal(restored.id, null);
  assert.equal(restored.tempo, 132);
  assert.equal(restored.keyIndex, 5);
  assert.deepEqual(restored.chain, ['A', 'B']);
  assert.equal(restored.patterns.A.notes.bass[0], 0);
  assert.equal(restored.patterns.A.notes.bass[4], 2);
  assert.equal(restored.patterns.A.notes.keys[2], 2);
  assert.equal(restored.patterns.A.notes.keys[6], 4);
  assert.equal(restored.patterns.B.notes.bass[2], 1);
  assert.equal(restored.patterns.B.notes.keys[0], 3);
  assert.equal(restored.patterns.A.steps.bass[0], true);
  assert.equal(restored.patterns.A.steps.keys[2], true);
  assert.equal(restored.patterns.A.steps.bells[13], true);
  assert.equal(restored.patterns.B.steps.bass[2], true);
  assert.equal(restored.patterns.B.steps.keys[0], true);
  assert.equal(restored.patterns.B.steps.bells[4], true);
  assert.deepEqual(libraryAfter, library);
  assert.equal(libraryAfter.length, 1);
  assert.equal(libraryAfter[0].id, 'saved-base');
  assert.equal(libraryAfter[0].tempo, 110);
  assert.equal(JSON.stringify(libraryAfter), storedLibrary);
});

test('song order drops unknown letters and falls back to A', () => {
  assert.deepEqual(normalizeChain(undefined), ['A']);
  assert.deepEqual(normalizeChain([]), ['A']);
  assert.deepEqual(normalizeChain(['A', 'x', 'b', 'B']), ['A', 'B', 'B']);
  assert.equal(normalizeChain(new Array(40).fill('A')).length, 16);

  const song = createSong();
  assert.deepEqual(chainForPlayback(song), ['A']);
  assert.equal(addChainSection(song, 'B'), true);
  assert.equal(addChainSection(song, 'Q'), false);
  assert.deepEqual(song.chain, ['A', 'B']);
  assert.equal(removeChainSection(song, 0), true);
  assert.deepEqual(song.chain, ['B']);
  assert.equal(removeChainSection(song, 0), true);
  assert.deepEqual(song.chain, ['A']);
});

test('notes follow the key, octave and selected scale', () => {
  assert.equal(noteToMidi('bass', 0, 0), 36);
  assert.equal(noteToMidi('keys', 2, 0), 52);
  assert.equal(noteToMidi('bells', 4, 0), 69);
  assert.equal(noteToMidi('keys', 0, 7), 55);
  assert.equal(noteToMidi('keys', 3, 0, 'major'), 53);
  assert.equal(noteToMidi('keys', 2, 0, 'minor'), 51);

  assert.equal(midiName(36), 'C2');
  assert.equal(midiName(52), 'E3');
  assert.equal(midiName(69), 'A4');
  assert.equal(noteNameFor('bass', 0, 0), 'C2');
  assert.equal(noteNameFor('keys', 3, 0, 'major'), 'F3');
  assert.equal(rootName(7), 'G');
  assert.equal(scaleName('minor'), 'Minor');
  assert.equal(keyName(0), 'C pentatonic');
  assert.equal(keyName(7, 'major'), 'G major');
  assert.deepEqual(SCALES.map((scale) => scale.id), [
    'pentatonic',
    'major',
    'minor',
    'minor-pentatonic',
    'blues',
    'dorian',
    'mixolydian',
    'lydian',
  ]);
});

test('each step can carry a different scale note', () => {
  const song = createSong('Melody');
  song.scale = 'major';
  clearPattern(song, 'A');

  setStepNote(song, 'A', 'keys', 0, 0);
  setStepNote(song, 'A', 'keys', 4, 2);
  setStepNote(song, 'A', 'keys', 8, 4);
  setStepNote(song, 'A', 'keys', 12, 6);
  for (const step of [0, 4, 8, 12]) toggleStep(song, 'A', 'keys', step);

  assert.deepEqual(
    [0, 4, 8, 12].map((step) => stepNote(song, 'A', 'keys', step)),
    [0, 2, 4, 6]
  );
  assert.equal(new Set(song.patterns.A.notes.keys).size, 4);

  const restored = songFromJSON(songToJSON(song));
  assert.equal(restored.scale, 'major');
  assert.deepEqual(restored.patterns.A.notes.keys, song.patterns.A.notes.keys);

  // Pentatonic has no F or B, so those notes move to the closest ones it does
  // have. The notes that are in both scales keep their exact pitch.
  const result = setSongScale(song, 'pentatonic');
  assert.equal(result.scale, 'pentatonic');
  assert.equal(result.moved > 0, true);
  assert.equal(stepNote(song, 'A', 'keys', 8), 3);
  assert.equal(stepNote(song, 'A', 'keys', 12), 5);
  assert.equal(
    noteToMidi('keys', 3, 0, 'pentatonic'),
    noteToMidi('keys', 4, 0, 'major')
  );
  assert.equal(setSongScale(song, 'nope'), null);
});

test('the melody piano offers three octaves of the scale', () => {
  assert.equal(scaleDegreeCount('pentatonic'), 15);
  assert.equal(scaleDegreeCount('major'), 21);
  assert.equal(scaleDegreeCount('minor'), 21);

  // The key note comes back every five pentatonic degrees and every seven
  // major or minor ones.
  assert.equal(noteToMidi('keys', 0, 0), 48);
  assert.equal(noteToMidi('keys', 5, 0), 60);
  assert.equal(noteToMidi('keys', 10, 0), 72);
  assert.equal(noteToMidi('keys', 7, 0, 'major'), 60);
  assert.equal(noteToMidi('keys', 14, 0, 'major'), 72);
  assert.equal(noteNameFor('keys', 14, 0, 'major'), 'C5');
  assert.equal(noteToMidi('keys', 4, 0, 'minor'), 55);

  // The top of the third octave is the last row, and nothing goes past it.
  assert.equal(noteNameFor('keys', 20, 0, 'major'), 'B5');
  assert.equal(noteToMidi('keys', 99, 0, 'major'), noteToMidi('keys', 20, 0, 'major'));
  assert.equal(noteToMidi('keys', -4, 0), 48);

  // A note from the top octave survives a save and a scale change.
  const song = createSong('High notes');
  song.scale = 'major';
  clearPattern(song, 'A');
  assert.equal(setStepNote(song, 'A', 'keys', 0, 19), 19);
  toggleStep(song, 'A', 'keys', 0);
  assert.equal(stepNote(song, 'A', 'keys', 0), 19);
  assert.equal(noteNameFor('keys', 19, 0, 'major'), 'A5');

  const restored = songFromJSON(songToJSON(song));
  assert.equal(stepNote(restored, 'A', 'keys', 0), 19);
  assert.equal(normalizeSong({ name: 'Too high', patterns: { A: { notes: { keys: [40] } } } })
    .patterns.A.notes.keys[0], 14);
  assert.equal(setSongScale(song, 'pentatonic').moved > 0, true);
  assert.equal(stepNote(song, 'A', 'keys', 0) <= scaleDegreeCount('pentatonic') - 1, true);
});

test('every scale climbs in tune and brings chords that fit it', () => {
  for (const scale of SCALES) {
    // A scale starts on the key note, climbs inside one octave, and repeats
    // nothing, so the piano rows never jump backwards.
    assert.equal(scale.intervals[0], 0, scale.id);
    assert.equal(scale.intervals.length >= 5 && scale.intervals.length <= 7, true, scale.id);
    for (let index = 1; index < scale.intervals.length; index += 1) {
      assert.equal(scale.intervals[index] > scale.intervals[index - 1], true, scale.id);
      assert.equal(scale.intervals[index] < 12, true, scale.id);
    }

    // Three octaves of rows, each one higher than the row below it, with the
    // key note again every time the scale wraps.
    const rows = scaleDegreeCount(scale.id);
    assert.equal(rows, scale.intervals.length * 3, scale.id);
    assert.equal(noteNameFor('keys', 0, 0, scale.id), 'C3', scale.id);
    assert.equal(noteToMidi('keys', scale.intervals.length, 0, scale.id), 60, scale.id);
    for (let degree = 1; degree < rows; degree += 1) {
      assert.equal(
        noteToMidi('keys', degree, 0, scale.id) > noteToMidi('keys', degree - 1, 0, scale.id),
        true,
        `${scale.id} row ${degree}`
      );
    }

    // Every chord shelf starts at home and only sits on notes of the scale.
    const palette = chordPalette(scale.id);
    assert.equal(palette.length >= 5, true, scale.id);
    assert.equal(palette[0].root, 0, scale.id);
    for (const chord of palette) {
      assert.equal(
        scale.intervals.includes(chord.root),
        true,
        `${scale.id} chord on root ${chord.root}`
      );
    }
  }

  assert.equal(scaleName('minor-pentatonic'), 'Minor pentatonic');
  assert.equal(scaleName('mixolydian'), 'Mixolydian');
  assert.equal(keyName(7, 'dorian'), 'G dorian');
  assert.equal(keyName(2, 'lydian'), 'D lydian');
  assert.equal(scaleDegreeCount('minor-pentatonic'), 15);
  assert.equal(scaleDegreeCount('blues'), 18);
  assert.equal(scaleDegreeCount('mixolydian'), 21);
  assert.equal(chordPalette('blues').length, 5);
  assert.equal(chordPalette('dorian').length, 6);
  assert.deepEqual(chordPalette('nope'), chordPalette('pentatonic'));
  assert.deepEqual(defaultChord('lydian'), { root: 0, quality: 'major' });

  // The blues scale has its minor third and its blue note, and the mode's flat
  // seventh can be played and saved like any other note.
  assert.equal(noteNameFor('keys', 1, 0, 'blues'), 'D#3');
  assert.equal(noteNameFor('keys', 3, 0, 'blues'), 'F#3');
  assert.equal(noteNameFor('keys', 6, 0, 'mixolydian'), 'A#3');
  const mode = createSong('Mode');
  mode.scale = 'lydian';
  clearPattern(mode, 'A');
  setStepNote(mode, 'A', 'keys', 0, 3);
  toggleStep(mode, 'A', 'keys', 0);
  const sharpFourth = noteToMidi('keys', 3, 0, 'lydian');
  assert.equal(midiName(sharpFourth), 'F#3');
  const moved = setSongScale(mode, 'major');
  assert.equal(moved.scale, 'major');
  // The sharp fourth keeps its row number but drops a semitone to plain F, and
  // the app says so instead of claiming nothing moved.
  assert.equal(moved.moved, 1);
  assert.equal(stepNote(mode, 'A', 'keys', 0), 3);
  assert.equal(noteNameFor('keys', 3, 0, 'major'), 'F3');
  assert.equal(
    Math.abs(noteToMidi('keys', stepNote(mode, 'A', 'keys', 0), 0, 'major') - sharpFourth),
    1
  );
  assert.equal(songFromJSON(songToJSON(mode)).scale, 'major');
  assert.equal(normalizeSong({ name: 'Mood', scale: 'dorian' }).scale, 'dorian');
  assert.equal(normalizeSong({ name: 'Mood', scale: 'polka' }).scale, 'pentatonic');
});

test('a note can be dragged to hold for more beats', () => {
  const song = createSong('Long notes');
  clearPattern(song, 'A');
  assert.equal(stepLength(song, 'A', 'keys', 0), 1);
  assert.deepEqual(stepHold(song, 'A', 'keys', 0), { onset: -1, length: 0, held: false });

  toggleStep(song, 'A', 'keys', 0);
  assert.equal(stepLength(song, 'A', 'keys', 0), 1);
  assert.equal(setStepLength(song, 'A', 'keys', 0, 3), 3);
  assert.equal(stepLength(song, 'A', 'keys', 0), 3);

  // Steps 1 and 2 are now held by the note that starts on step 0.
  assert.deepEqual(stepHold(song, 'A', 'keys', 0), { onset: 0, length: 3, held: false });
  assert.deepEqual(stepHold(song, 'A', 'keys', 2), { onset: 0, length: 3, held: true });
  assert.deepEqual(stepHold(song, 'A', 'keys', 3), { onset: -1, length: 0, held: false });

  // A note never runs past the end of the part, and only a lit step can hold.
  assert.equal(setStepLength(song, 'A', 'keys', 0, 99), 16);
  assert.equal(setStepLength(song, 'A', 'keys', 5, 4), null);
  toggleStep(song, 'A', 'keys', 12);
  assert.equal(setStepLength(song, 'A', 'keys', 12, 9), 4);

  // Taking a note away clears its hold; planting it again starts at one beat.
  toggleStep(song, 'A', 'keys', 0);
  assert.deepEqual(stepHold(song, 'A', 'keys', 2), { onset: -1, length: 0, held: false });
  toggleStep(song, 'A', 'keys', 0);
  assert.equal(stepLength(song, 'A', 'keys', 0), 1);

  // Chords hold too, and a held chord is removed from the step that starts it.
  placeChord(song, 'A', 4, defaultChord(song.scale));
  assert.equal(setStepLength(song, 'A', 'chords', 4, 2), 2);
  assert.deepEqual(stepHold(song, 'A', 'chords', 5), { onset: 4, length: 2, held: true });

  // A pad with its own note stays its own pad, even when an earlier long note
  // reaches over it, so tapping it takes away that note and not the long one.
  toggleStep(song, 'A', 'keys', 8);
  assert.equal(setStepLength(song, 'A', 'keys', 8, 3), 3);
  toggleStep(song, 'A', 'keys', 9);
  assert.deepEqual(stepHold(song, 'A', 'keys', 9), { onset: 9, length: 1, held: false });
  toggleStep(song, 'A', 'keys', 9);
  assert.deepEqual(stepHold(song, 'A', 'keys', 9), { onset: 8, length: 3, held: true });
  assert.equal(stepLength(song, 'A', 'keys', 8), 3);

  // Long holds are saved with the song.
  const restored = songFromJSON(songToJSON(song));
  assert.equal(stepLength(restored, 'A', 'keys', 12), 4);
  assert.equal(stepLength(restored, 'A', 'chords', 4), 2);

  // Saves from before notes could be held give every note one step.
  const old = normalizeSong({
    version: 4,
    name: 'Old',
    patterns: { A: { steps: { keys: [true, true] }, notes: { keys: [0, 2] } } },
  });
  assert.equal(stepLength(old, 'A', 'keys', 0), 1);
  assert.deepEqual(stepHold(old, 'A', 'keys', 1), { onset: 1, length: 1, held: false });

  // Junk lengths are repaired instead of breaking the part.
  const junk = normalizeSong({
    name: 'Junk',
    patterns: {
      A: { steps: { keys: [true, true] }, lengths: { keys: [0, 99, 'x'] } },
    },
  });
  assert.equal(stepLength(junk, 'A', 'keys', 0), 1);
  assert.equal(stepLength(junk, 'A', 'keys', 1), 15);
  assert.equal(stepLength(junk, 'A', 'keys', 2), 1);

  // Changing scale keeps the hold.
  const tune = createSong('Scale');
  tune.scale = 'major';
  toggleStep(tune, 'A', 'keys', 0);
  setStepLength(tune, 'A', 'keys', 0, 4);
  setSongScale(tune, 'pentatonic');
  assert.equal(stepLength(tune, 'A', 'keys', 0), 4);
  assert.equal(stepHold(tune, 'A', 'keys', 3).held, true);
});

test('no chord a scale offers ever leaves that scale', () => {
  for (const scale of SCALES) {
    const palette = chordPalette(scale.id);
    assert.equal(palette.length >= 5 && palette.length <= 6, true, `${scale.id} shelf size`);
    assert.equal(palette[0].root, 0, scale.id);

    const belonging = new Set(scale.intervals);
    const labels = new Set();
    for (const chord of palette) {
      const label = chordLabel(chord, 0);
      assert.equal(belonging.has(chord.root), true, `${scale.id}: ${label} rests on the scale`);
      assert.equal(labels.has(label), false, `${scale.id}: ${label} appears once`);
      labels.add(label);

      // The three notes the pads really play, in every key, stay in the scale.
      for (let key = 0; key < 12; key += 1) {
        const midis = chordMidis(chord, key);
        assert.equal(midis.length, 3, `${label} plays three notes`);
        for (const midi of midis) {
          assert.equal(
            belonging.has((((midi - key) % 12) + 12) % 12),
            true,
            `${scale.id}: ${chordLabel(chord, key)} plays ${midiName(midi)}, which is not in the scale`
          );
        }
      }
    }
    assert.equal(labels.size, palette.length, `${scale.id} shelf labels are unique`);
  }

  const shelf = (scaleId) => chordPalette(scaleId).map((chord) => chordLabel(chord, 0));

  // The majors and minors keep the shelves they always had.
  assert.deepEqual(shelf('major'), ['C', 'Dm', 'Em', 'F', 'G', 'Am']);
  assert.deepEqual(shelf('minor'), ['Cm', 'D#', 'Fm', 'Gm', 'G#', 'A#']);

  // Lydian's second chord is D major: F natural is not in lydian, F# is. Bm is
  // in lydian, so it stays.
  assert.deepEqual(shelf('lydian'), ['C', 'D', 'Em', 'G', 'Am', 'Bm']);
  assert.equal(shelf('lydian').includes('Dm'), false);
  assert.deepEqual(shelf('mixolydian'), ['C', 'Dm', 'F', 'Gm', 'Am', 'A#']);
  assert.deepEqual(shelf('dorian'), ['Cm', 'Dm', 'D#', 'F', 'Gm', 'A#']);

  // Five-note scales have no triads of their own, so they offer the sus and
  // six shapes that fit them instead of chords borrowing foreign notes.
  assert.deepEqual(shelf('pentatonic'), ['C', 'Csus2', 'Dsus2', 'Gsus2', 'Am']);
  assert.deepEqual(shelf('minor-pentatonic'), ['Cm', 'Csus4', 'D#', 'Fsus2', 'A#sus2']);
  assert.deepEqual(shelf('blues'), ['Cm', 'D#', 'Fsus2', 'F#6', 'A#sus2']);

  // Labels stay short enough for a button on the narrowest phone.
  for (const scale of SCALES) {
    for (const label of shelf(scale.id)) {
      assert.equal(label.length <= 6, true, `${label} is short`);
    }
  }
});

test('a song remembers the instrument its melody was written on', () => {
  const song = createSong('Instrument');
  assert.equal(songMelody(song), 'keys');

  assert.equal(setSongMelody(song, 'bells'), 'bells');
  assert.equal(song.melody, 'bells');
  assert.equal(songMelody(song), 'bells');
  assert.equal(setSongMelody(song, 'kick'), null);
  assert.equal(setSongMelody(song, 'nope'), null);
  assert.equal(songMelody(song), 'bells');

  // The instrument travels with the saved song, so loading it reopens its rows.
  const restored = songFromJSON(songToJSON(song));
  assert.equal(restored.melody, 'bells');
  assert.equal(songMelody(restored), 'bells');
  assert.equal(songMelody(normalizeSongList([song])[0]), 'bells');

  // Songs saved before the field existed fall back to a playable default.
  assert.equal(songMelody(normalizeSong({ version: 3, name: 'Old', patterns: {} })), 'keys');
  assert.equal(songMelody(normalizeSong({ name: 'Junk', melody: 'drums' })), 'keys');
  assert.equal(songMelody(normalizeSong({ name: 'Junk', melody: 7 })), 'keys');
  assert.equal(songMelody(null), 'keys');
});

test('note names on a pad keep their octave apart', () => {
  // The step pads print these names, so three octaves of the key note have to
  // read differently instead of all showing "C".
  assert.deepEqual(
    [0, 5, 10].map((degree) => noteNameFor('keys', degree, 0)),
    ['C3', 'C4', 'C5']
  );
  assert.deepEqual(
    [0, 7, 14].map((degree) => noteNameFor('bass', degree, 0, 'major')),
    ['C2', 'C3', 'C4']
  );
});

test('each instrument mutes on its own and the mute is saved', () => {
  const song = createSong();
  assert.equal(isTrackMuted(song, 'keys'), false);

  assert.equal(toggleTrackMute(song, 'keys'), true);
  assert.equal(isTrackMuted(song, 'keys'), true);
  assert.equal(isTrackMuted(song, 'bass'), false);

  const restored = songFromJSON(songToJSON(song));
  assert.equal(restored.muted.keys, true);
  assert.equal(restored.muted.bass, false);

  assert.equal(toggleTrackMute(song, 'keys'), false);
  assert.equal(toggleTrackMute(song, 'nope'), null);

  const oldSave = normalizeSong({ name: 'From before mutes' });
  assert.equal(oldSave.muted.kick, false);
  assert.equal(Object.keys(oldSave.muted).length, TRACKS.length);
});

test('a saved library keeps only real songs', () => {
  const list = normalizeSongList([
    createSong('One'),
    null,
    'nope',
    { name: 'Two', tempo: 120 },
  ]);

  assert.equal(list.length, 2);
  assert.equal(list[0].name, 'One');
  assert.equal(list[1].name, 'Two');
  assert.equal(normalizeSongList('library').length, 0);
  assert.equal(createPattern().steps.bells.length, STEPS_PER_PATTERN);
});

test('a full library only has room to overwrite an existing song', () => {
  const songs = Array.from({ length: MAX_LIBRARY }, (_, index) => ({
    id: `song-${index}`,
  }));

  assert.equal(libraryHasRoom(songs, null), false);
  assert.equal(libraryHasRoom(songs, 'song-0'), true);
  assert.equal(libraryHasRoom(songs, 'not-saved'), false);
  assert.equal(libraryHasRoom(songs.slice(1), null), true);
  assert.equal(libraryHasRoom([], 'anything'), true);
});
