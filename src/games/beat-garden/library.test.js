/* -------------------------------------------------------------------------
 * Beat Garden — the song library, tested through a fake localStorage.
 *
 * These cover what a kid can lose: several saved songs, opening one again with
 * its held notes intact, renaming, deleting, and the questions asked before
 * unsaved work disappears.
 * ---------------------------------------------------------------------- */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SONGS_KEY,
  WORKING_KEY,
  askBefore,
  deletePrompt,
  discardPrompt,
  findSong,
  freshSong,
  isUnsaved,
  libraryPage,
  nextSongName,
  readLibrary,
  readWorking,
  removeSong,
  saveBadge,
  upsertSong,
  writeLibrary,
  writeWorking,
} from './library.js';
import {
  STEPS_PER_PATTERN,
  clearPattern,
  createSong,
  setSongBars,
  setSongMelody,
  setStepLength,
  setStepNote,
  songBars,
  songToJSON,
  stepHold,
  stepLength,
  stepNote,
  toggleStep,
  toggleTrackMute,
} from './song.js';

/** A stand-in for window.localStorage, so saves can be inspected and reloaded. */
function fakeStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

/** A song a kid might make: a held keys note, a kick, its own tempo and name. */
function heldSong(id = 'song-a', name = 'Twinkle toes') {
  const song = createSong(name);
  song.id = id;
  song.tempo = 108;
  clearPattern(song, 'A');
  toggleStep(song, 'A', 'kick', 0);
  toggleStep(song, 'A', 'keys', 0);
  setStepLength(song, 'A', 'keys', 0, 3);
  return song;
}

test('a song with a lengthened note and lit tail cells comes back from storage', () => {
  const storage = fakeStorage();
  const song = heldSong();

  assert.equal(writeLibrary(storage, upsertSong([], song)), true);
  const [back] = readLibrary(storage);

  assert.equal(back.id, 'song-a');
  assert.equal(back.name, 'Twinkle toes');
  assert.equal(back.tempo, 108);
  assert.equal(stepLength(back, 'A', 'keys', 0), 3);
  assert.equal(back.patterns.A.steps.keys[0], true);
  assert.equal(back.patterns.A.steps.keys[1], false);
  // The two tail cells are still covered by the note that starts on step 0.
  assert.deepEqual(stepHold(back, 'A', 'keys', 1), { onset: 0, length: 3, held: true });
  assert.deepEqual(stepHold(back, 'A', 'keys', 2), { onset: 0, length: 3, held: true });
  assert.deepEqual(stepHold(back, 'A', 'keys', 3), { onset: -1, length: 0, held: false });
  assert.equal(back.patterns.A.steps.kick[0], true);
});

test('one-bar and eight-bar songs come back from storage with their length and content', () => {
  const storage = fakeStorage();

  const short = createSong('Short loop');
  short.id = 'song-short';
  setSongBars(short, 1);
  clearPattern(short, 'A');
  toggleStep(short, 'A', 'kick', 3);
  toggleStep(short, 'A', 'keys', 3);
  setStepNote(short, 'A', 'keys', 3, 4);

  const long = createSong('Long loop');
  long.id = 'song-long';
  setSongBars(long, 8);
  clearPattern(long, 'B');
  toggleStep(long, 'B', 'kick', 20);
  toggleStep(long, 'B', 'keys', 30);
  setStepLength(long, 'B', 'keys', 30, 2);
  toggleStep(long, 'B', 'keys', 31);
  setStepNote(long, 'B', 'keys', 31, 6);

  writeLibrary(storage, upsertSong(upsertSong([], short), long));
  writeWorking(storage, long);

  // A reload reads the saved list and the working song back again.
  const saved = readLibrary(storage);
  const backShort = findSong(saved, 'song-short');
  const backLong = findSong(saved, 'song-long');

  assert.equal(songBars(backShort), 1);
  assert.equal(backShort.patterns.A.steps.kick.length, 4, 'the one-bar part keeps its four steps');
  assert.equal(backShort.patterns.A.chords.length, 4);
  assert.equal(backShort.patterns.A.steps.kick[3], true);
  assert.equal(stepNote(backShort, 'A', 'keys', 3), 4);
  assert.equal(backShort.patterns.A.steps.kick[4], undefined, 'nothing past the one bar comes back');

  assert.equal(songBars(backLong), 8);
  assert.equal(backLong.patterns.B.steps.kick.length, 32);
  assert.equal(backLong.patterns.B.steps.kick[20], true, 'a pad past slot sixteen survived');
  assert.equal(backLong.patterns.B.steps.keys[31], true);
  assert.equal(stepLength(backLong, 'B', 'keys', 30), 2, 'the hold past slot sixteen survived');
  assert.equal(stepNote(backLong, 'B', 'keys', 31), 6);
  assert.equal(songToJSON(backLong), songToJSON(long), 'nothing changed on the way back');

  const working = readWorking(storage);
  assert.equal(songBars(working), 8);
  assert.equal(working.patterns.B.steps.kick[20], true);
  assert.equal(songToJSON(working), songToJSON(long));
});

test('a song saved before part lengths existed opens at four bars', () => {
  const legacySteps = Array(16).fill(false);
  legacySteps[0] = true;
  legacySteps[15] = true;
  const legacy = {
    version: 6,
    id: 'song-old',
    name: 'Old song',
    tempo: 100,
    patterns: { A: { steps: { kick: legacySteps } } },
  };
  const storage = fakeStorage({
    [SONGS_KEY]: JSON.stringify([legacy]),
    [WORKING_KEY]: JSON.stringify(legacy),
  });

  const [back] = readLibrary(storage);
  assert.equal(songBars(back), 4);
  assert.equal(back.patterns.A.steps.kick.length, STEPS_PER_PATTERN);
  assert.equal(back.patterns.A.steps.kick[0], true);
  assert.equal(back.patterns.A.steps.kick[15], true);

  const working = readWorking(storage);
  assert.equal(songBars(working), 4);
  assert.equal(working.patterns.A.steps.kick.length, 16);
});

test('a kid can keep several songs and open an older one with its music intact', () => {
  const storage = fakeStorage();
  const first = heldSong('song-a', 'Twinkle toes');

  const second = createSong('Moon march');
  second.id = 'song-b';
  second.tempo = 72;
  second.keyIndex = 7;
  toggleTrackMute(second, 'hat');
  toggleStep(second, 'B', 'snare', 4);

  let songs = upsertSong([], first);
  songs = upsertSong(songs, second);
  assert.deepEqual(
    songs.map((song) => song.name),
    ['Moon march', 'Twinkle toes'],
    'the newest song is first in My Songs'
  );
  assert.equal(writeLibrary(storage, songs), true);

  // Start the second song, then open the first one again.
  writeWorking(storage, second);
  const reopenedSecond = readWorking(storage);
  assert.equal(reopenedSecond.name, 'Moon march');
  assert.equal(reopenedSecond.tempo, 72);
  assert.equal(reopenedSecond.patterns.B.steps.snare[4], true);

  writeWorking(storage, findSong(readLibrary(storage), 'song-a'));
  const reopenedFirst = readWorking(storage);
  assert.equal(reopenedFirst.name, 'Twinkle toes');
  assert.equal(reopenedFirst.tempo, 108);
  assert.equal(stepLength(reopenedFirst, 'A', 'keys', 0), 3);
  assert.equal(songToJSON(reopenedFirst), songToJSON(first), 'nothing changed on the way back');
  assert.equal(reopenedFirst.patterns.B.steps.snare[4], false, 'parts stay their own');

  const secondStillSaved = findSong(readLibrary(storage), 'song-b');
  assert.equal(stepLength(secondStillSaved, 'A', 'keys', 0), 1);
  assert.equal(reopenedSecond.muted.hat, true);
  assert.equal(reopenedFirst.muted.hat, false, 'mute state belongs to its own song');
  assert.equal(reopenedFirst.keyIndex, 0);
});

test('the song being worked on comes back after a reload', () => {
  const storage = fakeStorage();
  const song = heldSong();
  writeLibrary(storage, upsertSong([], song));
  writeWorking(storage, song);

  // A reload reads the same two keys again.
  const afterReload = readWorking(storage);
  assert.ok(afterReload);
  assert.equal(songToJSON(afterReload), songToJSON(song));
  assert.equal(stepLength(afterReload, 'A', 'keys', 0), 3);
});

test('renaming a saved song keeps its music and does not make a second copy', () => {
  const storage = fakeStorage();
  writeLibrary(storage, upsertSong([], heldSong('song-a', 'Twinkle toes')));

  const [saved] = readLibrary(storage);
  saved.name = 'Twinkle toes 2';
  writeLibrary(storage, upsertSong(readLibrary(storage), saved));

  const songs = readLibrary(storage);
  assert.equal(songs.length, 1, 'renaming replaces the old copy');
  assert.equal(songs[0].id, 'song-a');
  assert.equal(songs[0].name, 'Twinkle toes 2');
  assert.equal(stepLength(songs[0], 'A', 'keys', 0), 3);
});

test('deleting a song takes only that one away', () => {
  const storage = fakeStorage();
  let songs = upsertSong([], heldSong('song-a', 'Twinkle toes'));
  songs = upsertSong(songs, createSong('Moon march'));
  songs[0].id = 'song-b';
  writeLibrary(storage, songs);

  writeLibrary(storage, removeSong(readLibrary(storage), 'song-b'));

  const left = readLibrary(storage);
  assert.equal(left.length, 1);
  assert.equal(left[0].name, 'Twinkle toes');
  assert.equal(stepLength(left[0], 'A', 'keys', 0), 3);
  assert.equal(findSong(left, 'song-b'), null);
});

test('new songs get the next friendly name a kid can rename', () => {
  assert.equal(nextSongName([]), 'My song 1');
  assert.equal(nextSongName([{ name: 'My song 1' }]), 'My song 2');
  assert.equal(nextSongName([{ name: 'my song 2' }]), 'My song 1');
  assert.equal(
    nextSongName([{ name: 'My song 1' }, { name: 'My song 2' }, { name: 'My song 3' }]),
    'My song 4'
  );

  const fresh = freshSong([{ name: 'My song 1' }]);
  assert.equal(fresh.name, 'My song 2');
  assert.equal(fresh.id, null);
  assert.equal(fresh.patterns.A.steps.kick[0], true, 'a fresh song still has its starter beat');
});

test('a just-planted note counts as work a kid would lose', () => {
  const saved = heldSong();
  const songs = upsertSong([], saved);

  assert.equal(isUnsaved(saved, songs), false);
  assert.equal(isUnsaved(createSong('My song 9'), songs), false, 'an untouched starter song is not a loss');

  const edited = heldSong();
  toggleStep(edited, 'A', 'snare', 2);
  assert.equal(isUnsaved(edited, songs), true);

  const freshAndEdited = createSong('My song 9');
  toggleStep(freshAndEdited, 'A', 'snare', 2);
  assert.equal(isUnsaved(freshAndEdited, songs), true);
});

test('the unsaved-work guard asks with both song names and cancelling keeps the edits', async () => {
  const storage = fakeStorage();
  const songs = upsertSong(upsertSong([], heldSong('song-a', 'Twinkle toes')), {
    ...createSong('Moon march'),
    id: 'song-b',
  });
  writeLibrary(storage, songs);
  writeWorking(storage, heldSong('song-a', 'Twinkle toes'));
  const edited = readWorking(storage);
  toggleStep(edited, 'A', 'hat', 3);
  writeWorking(storage, edited);

  const before = readWorking(storage);
  assert.equal(isUnsaved(before, readLibrary(storage)), true);

  let asked = null;
  const cancel = async (prompt) => {
    asked = prompt;
    return false;
  };
  const proceed = await askBefore({
    shouldAsk: isUnsaved(before, readLibrary(storage)),
    prompt: discardPrompt({ kind: 'open', currentName: 'Twinkle toes', targetName: 'Moon march' }),
    ask: cancel,
  });

  assert.equal(proceed, false, 'cancelling refuses to throw the edits away');
  assert.match(asked.title, /Moon march/);
  assert.match(asked.body, /Twinkle toes/);
  assert.match(asked.body, /not saved/);
  assert.equal(asked.confirmLabel, 'Open “Moon march”');
  assert.match(asked.cancelLabel, /Keep editing/);

  // The work is still exactly where it was.
  const stillThere = readWorking(storage);
  assert.equal(songToJSON(stillThere), songToJSON(before));
  assert.equal(stillThere.patterns.A.steps.hat[3], true);
  assert.equal(findSong(readLibrary(storage), 'song-b').name, 'Moon march');
});

test('the guard opens the other song when the kid says yes', async () => {
  let asked = 0;
  const proceed = await askBefore({
    shouldAsk: true,
    prompt: discardPrompt({ kind: 'open', currentName: 'Twinkle toes', targetName: 'Moon march' }),
    ask: async () => {
      asked += 1;
      return true;
    },
  });
  assert.equal(proceed, true);
  assert.equal(asked, 1);
});

test('a clean song switches without asking at all', async () => {
  let asked = 0;
  const proceed = await askBefore({
    shouldAsk: false,
    prompt: discardPrompt({ kind: 'open', currentName: 'A', targetName: 'B' }),
    ask: async () => {
      asked += 1;
      return false;
    },
  });
  assert.equal(proceed, true);
  assert.equal(asked, 0);
});

test('starting a new song asks first and names the song at risk', async () => {
  let asked = null;
  const proceed = await askBefore({
    shouldAsk: true,
    prompt: discardPrompt({ kind: 'new', currentName: 'Twinkle toes' }),
    ask: async (prompt) => {
      asked = prompt;
      return false;
    },
  });

  assert.equal(proceed, false);
  assert.equal(asked.title, 'Start a new song?');
  assert.match(asked.body, /Twinkle toes/);
  assert.match(asked.body, /not saved/);
  assert.equal(asked.confirmLabel, 'Start fresh');
});

test('deleting asks with the song name and can be cancelled', async () => {
  const prompt = deletePrompt({ name: 'Moon march' });
  assert.match(prompt.title, /Moon march/);
  assert.equal(prompt.confirmLabel, 'Delete it');
  assert.equal(prompt.cancelLabel, 'Keep it');

  const openPrompt = deletePrompt({ name: 'Moon march', isOpen: true });
  assert.match(openPrompt.body, /stays open/);

  let asked = null;
  const proceed = await askBefore({
    shouldAsk: true,
    prompt,
    ask: async (question) => {
      asked = question;
      return false;
    },
  });
  assert.equal(proceed, false);
  assert.equal(asked.title, 'Delete “Moon march”?');
});

test('a question with no way to ask is a no, never a silent discard', async () => {
  const proceed = await askBefore({
    shouldAsk: true,
    prompt: discardPrompt({ kind: 'open', currentName: 'A', targetName: 'B' }),
    ask: null,
  });
  assert.equal(proceed, false);
});

test('a new song reads as a draft until the kid changes something', () => {
  const songs = upsertSong([], { ...createSong('Space tune'), id: 'song-a' });
  const fresh = freshSong(songs);

  // New song gives a starter beat: nothing a kid made, so nothing to lose.
  assert.equal(isUnsaved(fresh, songs), false);
  assert.deepEqual(saveBadge(fresh, false), {
    label: 'Draft',
    short: 'Draft',
    kind: 'draft',
  });

  // One tapped pad turns it into work that would be missed.
  toggleStep(fresh, 'A', 'kick', 1);
  assert.equal(isUnsaved(fresh, songs), true);
  assert.deepEqual(saveBadge(fresh, true), {
    label: 'Unsaved changes',
    short: 'Unsaved',
    kind: 'dirty',
  });

  // Saving settles it (the studio gives the song an id on the way in);
  // changing the saved copy marks it again.
  fresh.id = 'song-b';
  const [saved] = upsertSong(songs, fresh);
  assert.deepEqual(saveBadge(saved, false), {
    label: 'Saved',
    short: 'Saved',
    kind: 'saved',
  });
  assert.equal(saveBadge(saved, true).label, 'Unsaved changes');

  // A song written on another instrument must not smuggle that instrument into
  // the next starter, or New song would look edited the moment it is made.
  const bells = { ...createSong('Bells tune'), id: 'song-c' };
  setSongMelody(bells, 'bells');
  const nextFresh = freshSong([bells, ...songs]);
  assert.equal(isUnsaved(nextFresh, [bells, ...songs]), false);
  assert.equal(saveBadge(nextFresh, false).kind, 'draft');
});

test('a hand-picked piano note and tempo come back after a reload', () => {
  const storage = fakeStorage();
  const song = createSong('Note test');
  song.id = 'song-note';
  song.tempo = 124;
  clearPattern(song, 'A');
  toggleStep(song, 'A', 'bells', 1);
  setStepNote(song, 'A', 'bells', 1, 5);
  writeLibrary(storage, upsertSong([], song));
  writeWorking(storage, song);

  // A reload reads the working song back with the same note and tempo.
  const reopened = readWorking(storage);
  assert.equal(reopened.tempo, 124);
  assert.equal(reopened.patterns.A.steps.bells[1], true);
  assert.equal(stepNote(reopened, 'A', 'bells', 1), 5, 'the same piano note comes back');
  assert.equal(songToJSON(reopened), songToJSON(song), 'nothing changed on the way back');

  // The copy in My Songs carries them too, ready to open from the list.
  const saved = readLibrary(storage)[0];
  assert.equal(saved.name, 'Note test');
  assert.equal(saved.tempo, 124);
  assert.equal(stepNote(saved, 'A', 'bells', 1), 5);
  assert.equal(saveBadge(saved, false).kind, 'saved');
});

test('the songs pager only ever describes songs that are still there', () => {
  const songs = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((name) => ({
    ...createSong(name),
    id: `song-${name}`,
  }));

  const first = libraryPage({ songs, page: 0, pageSize: 6 });
  assert.equal(first.label, '1–6 / 8');
  assert.equal(first.countLabel, '8 saved songs');
  assert.deepEqual(first.songs.map((s) => s.name), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.equal(first.canPrev, false);
  assert.equal(first.canNext, true);

  const second = libraryPage({ songs, page: 1, pageSize: 6 });
  assert.equal(second.label, '7–8 / 8');
  assert.deepEqual(second.songs.map((s) => s.name), ['g', 'h']);
  assert.equal(second.canPrev, true);
  assert.equal(second.canNext, false);

  // Deleting from the page a kid is on rewrites the readout instead of
  // leaving it pointing at a song that just went away.
  const afterOne = libraryPage({ songs: songs.slice(0, 7), page: 1, pageSize: 6 });
  assert.equal(afterOne.label, '7–7 / 7');
  assert.deepEqual(afterOne.songs.map((s) => s.name), ['g']);
  assert.equal(afterOne.canNext, false);

  // Losing the whole page folds back to the first one, not an empty page 2.
  const folded = libraryPage({ songs: songs.slice(0, 6), page: 1, pageSize: 6 });
  assert.equal(folded.page, 0);
  assert.equal(folded.label, '1–6 / 6');
  assert.equal(folded.canPrev, false);
  assert.equal(folded.canNext, false);
  assert.deepEqual(folded.songs.map((s) => s.name), ['a', 'b', 'c', 'd', 'e', 'f']);

  // One song, then none: the list keeps naming the truth.
  const one = libraryPage({ songs: songs.slice(0, 1), page: 0, pageSize: 6 });
  assert.equal(one.countLabel, '1 saved song');
  assert.equal(one.label, '1–1 / 1');

  const none = libraryPage({ songs: [], page: 5, pageSize: 6 });
  assert.equal(none.page, 0);
  assert.equal(none.countLabel, 'Nothing saved yet');
  assert.equal(none.label, 'No songs');
  assert.deepEqual(none.songs, []);
  assert.equal(none.canPrev, false);
  assert.equal(none.canNext, false);

  // A silly page size still leaves a usable page instead of dividing by zero.
  const guarded = libraryPage({ songs, page: 0, pageSize: 0 });
  assert.equal(guarded.songs.length, 1);
  assert.equal(guarded.label, '1–1 / 8');
});

test('a blocked storage leaves the library alone instead of crashing', () => {
  const blocked = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(readLibrary(blocked), []);
  assert.equal(readWorking(blocked), null);
  assert.equal(writeLibrary(blocked, [heldSong()]), false);
  assert.equal(writeWorking(blocked, heldSong()), false);
});
