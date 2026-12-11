/* -------------------------------------------------------------------------
 * Beat Garden — the song library and the "are you sure?" questions around it.
 *
 * Everything here is plain data in and data out: a storage-like object
 * (`getItem` / `setItem`, normally `window.localStorage`), the saved song list,
 * and the messages the studio asks before it throws work away. Keeping it out
 * of the DOM means a kid's library, a rename and the unsaved-work guard can be
 * tested directly with a fake storage.
 * ---------------------------------------------------------------------- */

import {
  MAX_LIBRARY,
  createSong,
  normalizeSong,
  normalizeSongList,
  songFromJSON,
  songToJSON,
} from './song.js';

export const SONGS_KEY = 'beatGarden.songs.v1';
export const WORKING_KEY = 'beatGarden.working.v1';

const readKey = (storage, key) => {
  try {
    return storage?.getItem(key) ?? null;
  } catch (error) {
    return null;
  }
};

const writeKey = (storage, key, value) => {
  try {
    storage?.setItem(key, value);
    return true;
  } catch (error) {
    /* Storage can be blocked; the song still works for this visit. */
    return false;
  }
};

/* ------------------------------------------------------------------ saves */

/** Every saved song, newest first. Broken entries are dropped, never fatal. */
export function readLibrary(storage) {
  const raw = readKey(storage, SONGS_KEY);
  if (!raw) return [];
  try {
    return normalizeSongList(JSON.parse(raw));
  } catch (error) {
    return [];
  }
}

export function writeLibrary(storage, songs) {
  return writeKey(storage, SONGS_KEY, JSON.stringify(normalizeSongList(songs)));
}

/** The song a kid was last working on, so a reload opens it again. */
export function readWorking(storage) {
  return songFromJSON(readKey(storage, WORKING_KEY));
}

export function writeWorking(storage, song) {
  return writeKey(storage, WORKING_KEY, songToJSON(song));
}

/* ---------------------------------------------------------------- helpers */

/** The friendliest unused name: My song 1, My song 2, My song 3 … */
export function nextSongName(songs) {
  const taken = new Set(
    (Array.isArray(songs) ? songs : []).map((song) => String(song?.name || '').trim().toLowerCase())
  );
  for (let number = 1; number <= MAX_LIBRARY + 1; number += 1) {
    const name = `My song ${number}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
  return `My song ${taken.size + 1}`;
}

/**
 * An unused name based on a word: "Disco tune", then "Disco tune 2" and so on,
 * so two surprise songs never land in My Songs with the same name.
 */
export function uniqueSongName(songs, base) {
  const taken = new Set(
    (Array.isArray(songs) ? songs : []).map((song) => String(song?.name || '').trim().toLowerCase())
  );
  const root = String(base || 'My song').trim() || 'My song';
  if (!taken.has(root.toLowerCase())) return root;
  for (let number = 2; number <= MAX_LIBRARY + 2; number += 1) {
    const name = `${root} ${number}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
  return `${root} ${taken.size + 1}`;
}

/** A fresh starter song with the next free name. */
export function freshSong(songs) {
  return createSong(nextSongName(songs));
}

export function findSong(songs, id) {
  if (!id) return null;
  return (Array.isArray(songs) ? songs : []).find((song) => song.id === id) || null;
}

/** Two songs hold the same music, name and id. */
export function sameSong(a, b) {
  if (!a || !b) return false;
  try {
    return songToJSON(a) === songToJSON(b);
  } catch (error) {
    return false;
  }
}

/**
 * Save a song into the library, replacing its old copy. Saving and renaming are
 * the same action: the newest version goes first and keeps the song's id.
 */
export function upsertSong(songs, song) {
  const list = Array.isArray(songs) ? songs : [];
  const snapshot = normalizeSong(song);
  if (!snapshot) return list.slice();
  return [snapshot, ...list.filter((entry) => entry.id !== snapshot.id)].slice(0, MAX_LIBRARY);
}

export function removeSong(songs, id) {
  return (Array.isArray(songs) ? songs : []).filter((song) => song.id !== id);
}

/**
 * One page of My Songs, with the labels the list shows. Deleting songs can
 * leave the page a kid was looking at past the end, so the page is clamped
 * here: the readout and the paging buttons always describe the songs that are
 * still stored, never a range that reaches a deleted one.
 */
export function libraryPage({ songs, page = 0, pageSize = 6 } = {}) {
  const list = Array.isArray(songs) ? songs : [];
  const size = Math.max(1, Math.floor(Number(pageSize) || 1));
  const pageCount = Math.max(1, Math.ceil(list.length / size));
  const wanted = Math.floor(Number(page) || 0);
  const current = Math.min(pageCount - 1, Math.max(0, wanted));
  const start = current * size;
  const end = Math.min(list.length, start + size);

  return {
    page: current,
    pageCount,
    start,
    end,
    songs: list.slice(start, end),
    countLabel:
      list.length === 0
        ? 'Nothing saved yet'
        : `${list.length} saved song${list.length === 1 ? '' : 's'}`,
    label: list.length ? `${start + 1}–${end} / ${list.length}` : 'No songs',
    canPrev: current > 0,
    canNext: current < pageCount - 1,
  };
}

/** The saved copy of the song being edited, when it has been saved at all. */
export function savedCopy(songs, song) {
  return song?.id ? findSong(songs, song.id) : null;
}

/** True when the studio is holding work that is not in My Songs yet. */
export function isUnsaved(song, songs) {
  if (!song) return false;
  const saved = savedCopy(songs, song);
  if (saved) return !sameSong(saved, song);
  // A fresh starter song nobody has touched is not work a kid would miss.
  return !sameSong(song, createSong(song.name));
}

/**
 * What the studio calls the song being edited. A starter nobody has touched is
 * a "Draft", not "Unsaved changes": a kid who has only pressed New song has
 * nothing to lose yet. `short` is the one-word version the compact bar shows.
 */
export function saveBadge(song, dirty = false) {
  if (dirty) return { label: 'Unsaved changes', short: 'Unsaved', kind: 'dirty' };
  if (song?.id) return { label: 'Saved', short: 'Saved', kind: 'saved' };
  return { label: 'Draft', short: 'Draft', kind: 'draft' };
}

/* ----------------------------------------------------------------- asking */

/** The question before opening another song or starting a fresh one. */
export function discardPrompt({ kind = 'open', currentName, targetName }) {
  const current = currentName || 'This song';
  if (kind === 'new') {
    return {
      title: 'Start a new song?',
      body: `“${current}” has changes you have not saved yet. Starting fresh throws those changes away.`,
      confirmLabel: 'Start fresh',
      cancelLabel: `Keep “${current}”`,
    };
  }
  const target = targetName || 'that song';
  return {
    title: `Open “${target}”?`,
    body: `“${current}” has changes you have not saved yet. Opening “${target}” throws those changes away.`,
    confirmLabel: `Open “${target}”`,
    cancelLabel: 'Keep editing',
  };
}

/** The question before a saved song disappears. */
export function deletePrompt({ name, isOpen = false }) {
  const title = `Delete “${name || 'this song'}”?`;
  return {
    title,
    body: isOpen
      ? 'It goes away from My Songs for good. You are playing this one now, so it stays open here as an unsaved song.'
      : 'It goes away from My Songs for good.',
    confirmLabel: 'Delete it',
    cancelLabel: 'Keep it',
  };
}

/**
 * Ask only when there is something to lose. `ask` shows the question and
 * resolves true for yes; cancelling, closing or pressing Escape is a no, and a
 * no always keeps the kid's work exactly where it is.
 */
export async function askBefore({ shouldAsk = true, prompt, ask }) {
  if (!shouldAsk) return true;
  if (typeof ask !== 'function') return false;
  return (await ask(prompt)) === true;
}
