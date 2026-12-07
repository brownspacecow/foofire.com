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
  askBefore,
  deletePrompt,
  discardPrompt,
  findSong,
  freshSong,
  isUnsaved,
  nextSongName,
  readLibrary,
  readWorking,
  removeSong,
  upsertSong,
  writeLibrary,
  writeWorking,
} from './library.js';
import {
  clearPattern,
  createSong,
  setStepLength,
  songToJSON,
  stepHold,
  stepLength,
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
