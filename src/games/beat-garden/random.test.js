import assert from 'node:assert/strict';
import test from 'node:test';
import { GENRES, GENRE_IDS, randomSong } from './random.js';
import {
  MAX_TEMPO,
  MIN_TEMPO,
  SCALES,
  TRACKS,
  normalizeSong,
  scaleDegreeCount,
  songToJSON,
} from './song.js';

const MELODIC = TRACKS.filter((track) => track.kind === 'melodic').map((track) => track.id);

/** A tiny seeded die (mulberry32), so a test can roll the same song twice. */
function seeded(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

test('the same dice roll the same surprise song', () => {
  const first = randomSong({ songs: [], rng: seeded(7) });
  const second = randomSong({ songs: [], rng: seeded(7) });
  assert.equal(songToJSON(first.song), songToJSON(second.song));
  assert.deepEqual(first.genre, second.genre);
});

test('every genre makes a song a kid can play straight away', () => {
  for (const id of GENRE_IDS) {
    const profile = GENRES.find((genre) => genre.id === id);
    for (const seed of [1, 2, 3, 11, 99]) {
      const { song, genre } = randomSong({ songs: [], rng: seeded(seed), genre: id });
      assert.equal(genre.id, id);
      assert.equal(genre.name, profile.name);
      assert.equal(song.name.startsWith(profile.name), true, `${id} names its genre`);
      assert.ok(normalizeSong(song), `${id} is a valid song`);

      const [low, high] = profile.tempo;
      assert.ok(song.tempo >= low && song.tempo <= high, `${id} tempo ${song.tempo}`);
      assert.ok(song.tempo >= MIN_TEMPO && song.tempo <= MAX_TEMPO);
      assert.ok(song.keyIndex >= 0 && song.keyIndex <= 11, `${id} key`);
      assert.ok(SCALES.some((scale) => scale.id === song.scale), `${id} scale`);
      assert.ok(MELODIC.includes(song.melody), `${id} melody instrument`);

      const part = song.patterns.A;
      assert.equal(part.steps.kick.some(Boolean), true, `${id} has a kick`);
      assert.equal(part.steps.chords.some(Boolean), true, `${id} has chords`);

      const degrees = scaleDegreeCount(song.scale);
      for (const track of MELODIC) {
        for (const degree of part.notes[track]) {
          assert.ok(degree >= 0 && degree < degrees, `${id} ${track} degree ${degree}`);
        }
      }

      part.steps.chords.forEach((on, step) => {
        if (!on) return;
        assert.ok(part.chords[step], `${id} lights step ${step} with no chord`);
        assert.equal(typeof part.chords[step].root, 'number');
      });

      const lit = TRACKS.reduce(
        (total, track) => total + part.steps[track.id].filter(Boolean).length,
        0
      );
      assert.ok(lit >= 8, `${id} rolls a groove (${lit} steps)`);
      assert.ok(song.chain.length >= 1 && song.chain[0] === 'A', `${id} starts at part A`);
    }
  }
});

test('the dice really roll: keys, tempos, genres and part counts all vary', () => {
  const keys = new Set();
  const tempos = new Set();
  const genres = new Set();
  const partCounts = new Set();
  const melodies = new Set();

  for (let seed = 1; seed <= 60; seed += 1) {
    const { song, genre } = randomSong({ rng: seeded(seed * 17) });
    keys.add(song.keyIndex);
    tempos.add(song.tempo);
    genres.add(genre.id);
    partCounts.add(song.chain.length);
    melodies.add(song.melody);
  }

  assert.ok(keys.size >= 6, `keys seen: ${keys.size}`);
  assert.ok(tempos.size >= 5, `tempos seen: ${tempos.size}`);
  assert.equal(genres.size, GENRE_IDS.length, 'every genre turns up');
  assert.deepEqual([...partCounts].sort(), [1, 2], 'sometimes one part, sometimes two');
  assert.ok(melodies.size >= 2, 'the tune moves between instruments');
});

test('a second surprise song gets its own name', () => {
  const songs = [{ name: 'Disco tune' }, { name: 'Disco tune 2' }];
  const { song } = randomSong({ songs, rng: seeded(4), genre: 'disco' });
  assert.equal(song.name, 'Disco tune 3');

  const free = randomSong({ songs: [], rng: seeded(4), genre: 'disco' });
  assert.equal(free.song.name, 'Disco tune');
});

test('the real dice make playable songs too', () => {
  for (let run = 0; run < 25; run += 1) {
    const { song } = randomSong({ songs: [] });
    const saved = normalizeSong(song);
    assert.ok(saved);
    assert.equal(saved.patterns.A.steps.chords.some(Boolean), true);
    assert.ok(saved.tempo >= MIN_TEMPO && saved.tempo <= MAX_TEMPO);
    assert.equal(saved.patterns.A.steps.kick.some(Boolean), true);
  }
});
