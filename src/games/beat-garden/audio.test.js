/* -------------------------------------------------------------------------
 * Beat Garden — audio-layer tests for held notes.
 *
 * The scheduler only decides *when* a step starts; these tests drive the real
 * synth with a fake AudioContext and check what it actually schedules: the
 * oscillators start, the envelope holds while the note is held, everything is
 * released on time, and no voice is left ringing or doubled.
 * ---------------------------------------------------------------------- */

import test from 'node:test';
import assert from 'node:assert/strict';

import { GardenAudio } from './audio.js';
import { stepSecondsFor, stepVoices } from './voices.js';
import { clearPattern, createSong, setStepLength, toggleStep, toggleTrackMute } from './song.js';

/* --------------------------------------------------------- fake web audio */

function paramStub(initial = 0) {
  return {
    value: initial,
    events: [],
    setValueAtTime(value, time) {
      this.events.push({ type: 'set', value, time });
      return this;
    },
    linearRampToValueAtTime(value, time) {
      this.events.push({ type: 'linear', value, time });
      return this;
    },
    exponentialRampToValueAtTime(value, time) {
      this.events.push({ type: 'exp', value, time });
      return this;
    },
    cancelAndHoldAtTime(time) {
      this.events.push({ type: 'hold', time });
      return this;
    },
    cancelScheduledValues(time) {
      this.events.push({ type: 'cancel', time });
      return this;
    },
    setTargetAtTime(value, time, constant) {
      this.events.push({ type: 'target', value, time, constant });
      return this;
    },
  };
}

function nodeStub() {
  return {
    connect() {
      return this;
    },
    disconnect() {},
  };
}

function makeContext(currentTime = 0) {
  const ctx = {
    currentTime,
    sampleRate: 48000,
    state: 'running',
    destination: nodeStub(),
    oscillators: [],
    gains: [],
    resume() {
      return Promise.resolve();
    },
    createGain() {
      const gain = { ...nodeStub(), gain: paramStub(1) };
      ctx.gains.push(gain);
      return gain;
    },
    createOscillator() {
      const osc = {
        ...nodeStub(),
        type: 'sine',
        frequency: paramStub(440),
        detune: paramStub(0),
        startedAt: null,
        stoppedAt: null,
        start(time) {
          this.startedAt = time;
        },
        stop(time) {
          this.stoppedAt = time;
        },
      };
      ctx.oscillators.push(osc);
      return osc;
    },
    createBiquadFilter() {
      return {
        ...nodeStub(),
        type: 'lowpass',
        frequency: paramStub(1000),
        Q: paramStub(1),
      };
    },
    createDynamicsCompressor() {
      return {
        ...nodeStub(),
        threshold: paramStub(-24),
        knee: paramStub(10),
        ratio: paramStub(4),
        attack: paramStub(0.01),
        release: paramStub(0.2),
      };
    },
    createDelay() {
      return { ...nodeStub(), delayTime: paramStub(0.2) };
    },
    createBuffer(channels, length) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createBufferSource() {
      return { ...nodeStub(), buffer: null, start() {}, stop() {} };
    },
  };
  return ctx;
}

function readyAudio(currentTime = 0) {
  const ctx = makeContext(currentTime);
  const audio = new GardenAudio();
  audio.build(ctx);
  return { audio, ctx };
}

const envelope = (voice) => voice.gain.gain.events;
const near = (actual, expected, tolerance = 1e-9) =>
  Math.abs(actual - expected) <= tolerance;

/* ------------------------------------------------------------- song setup */

function songWithHeldKeys(beats) {
  const song = createSong('Held note test');
  song.tempo = 96;
  clearPattern(song, 'A');
  toggleStep(song, 'A', 'keys', 0);
  setStepLength(song, 'A', 'keys', 0, beats);
  return song;
}

/* ------------------------------------------------------------------ tests */

test('a three-beat note starts, holds for three beats and is released', () => {
  const song = songWithHeldKeys(3);
  const seconds = stepSecondsFor(song.tempo);
  const [voice] = stepVoices(song, 'A', 0);

  assert.equal(voice.trackId, 'keys');
  assert.equal(voice.kind, 'note');
  assert.equal(voice.beats, 3);
  assert.ok(near(voice.duration, seconds * 3 * 0.95, 1e-9));

  const { audio, ctx } = readyAudio();
  const start = 2;
  const played = audio.playNote(
    voice.sound,
    voice.midi,
    start,
    voice.duration,
    voice.level ?? 1,
    voice.beats
  );

  const oscillators = ctx.oscillators;
  assert.ok(oscillators.length >= 2, 'the keys patch should start its oscillators');

  // Keys: 4 ms attack, 200 ms decay, 160 ms release, peak 0.26.
  const decayAt = start + 0.004 + 0.2;
  const holdAt = start + voice.duration;
  const stopAt = holdAt + 0.16;

  for (const osc of oscillators) {
    assert.equal(osc.startedAt, start);
    assert.ok(
      near(osc.stoppedAt, stopAt + 0.03),
      `oscillator should stop when the release ends, got ${osc.stoppedAt}`
    );
    assert.ok(osc.stoppedAt > osc.startedAt, 'a voice never stops before it starts');
  }

  const events = envelope(played);
  // Ramp up to the peak, then the sustain it holds while the note is down.
  const peakEvent = events.find((event) => event.type === 'linear');
  assert.ok(near(peakEvent.time, start + 0.004), 'attack reaches the peak on time');
  assert.ok(near(peakEvent.value, 0.26), 'the keys peak level');

  const sustainEvent = events.filter((event) => event.type === 'linear')[1];
  assert.ok(near(sustainEvent.time, decayAt), 'decay lands at the decay point');
  assert.ok(
    sustainEvent.value > 0.26 * 0.35,
    `a held note must stay audible, its sustain was ${sustainEvent.value}`
  );
  assert.ok(sustainEvent.value > 0.02, 'the held level is well above silence');

  const hold = events.find((event) => event.type === 'hold');
  assert.ok(hold, 'the envelope holds its sustain until the note lets go');
  assert.ok(
    near(hold.time, holdAt, 1e-9),
    `the note should be held until ${holdAt}, it let go at ${hold.time}`
  );

  const release = events.filter((event) => event.type === 'exp').at(-1);
  assert.ok(near(release.time, stopAt), 'the release ends when the note is over');
  assert.equal(release.value, 0.0001);
});

test('a four-beat note sounds longer than a one-beat note', () => {
  const seconds = stepSecondsFor(96);
  const { audio, ctx } = readyAudio();

  const longVoice = stepVoices(songWithHeldKeys(4), 'A', 0)[0];
  const shortVoice = stepVoices(songWithHeldKeys(1), 'A', 0)[0];

  assert.ok(near(longVoice.duration, seconds * 4 * 0.95, 1e-9));
  assert.ok(near(shortVoice.duration, seconds * 1.5, 1e-9), 'a one-beat note keeps its tail');

  const long = audio.playNote(longVoice.sound, longVoice.midi, 2, longVoice.duration, 1, longVoice.beats);
  const longStop = ctx.oscillators[0].stoppedAt;

  const short = audio.playNote(shortVoice.sound, shortVoice.midi, 2, shortVoice.duration, 1, shortVoice.beats);
  const shortStop = ctx.oscillators.at(-1).stoppedAt;

  assert.ok(
    near(longStop - shortStop, (longVoice.duration - shortVoice.duration), 1e-9),
    `the four-beat note should ring ${longVoice.duration - shortVoice.duration}s longer`
  );
  assert.ok(longStop > shortStop, 'the long note is still sounding after the short one stops');

  // What actually differs: the long note stays loud while it is held, the short
  // one keeps the patch's natural decay and lets it ring out.
  const longSustain = envelope(long).filter((event) => event.type === 'linear')[1].value;
  const shortSustain = envelope(short).filter((event) => event.type === 'linear')[1].value;
  assert.ok(longSustain > shortSustain * 4, 'the held note sustains, the one-beat note decays away');
});

test('a fresh press on the same pad takes over from the ringing voice', () => {
  const { audio, ctx } = readyAudio();
  const first = audio.playNote('keys', 60, 0, 2, 1, 3);
  const firstOsc = ctx.oscillators[0];
  const firstRelease = envelope(first).filter((event) => event.type === 'exp').at(-1).time;
  assert.ok(
    near(firstOsc.stoppedAt, firstRelease + 0.03),
    'the first press rings for its full length'
  );
  assert.equal(audio.activeVoiceCount(), 1);

  audio.playNote('keys', 60, 0.5, 2, 1, 3);

  assert.equal(audio.activeVoiceCount(), 1, 'one pad rings once, not twice');
  assert.ok(first.dead, 'the first voice is released');
  assert.ok(
    firstOsc.stoppedAt <= 0.5 + 0.06,
    `the old voice fades out under the new one, it stopped at ${firstOsc.stoppedAt}`
  );

  const events = envelope(first);
  const hold = events.filter((event) => event.type === 'hold').at(-1);
  assert.ok(near(hold.time, 0.5), 'the old voice is cut at the moment of the new press');
});

test('different pitches on one instrument keep their own voices', () => {
  const { audio } = readyAudio();
  audio.playNote('keys', 60, 0, 1, 1, 2);
  audio.playNote('keys', 67, 0, 1, 1, 2);
  assert.equal(audio.activeVoiceCount(), 2, 'a chord holds all of its notes at once');

  audio.playNote('keys', 67, 0.5, 1, 1, 2);
  assert.equal(audio.activeVoiceCount(), 2, 'only the repeated pitch is taken over');
});

test('stopping playback releases every ringing note', () => {
  const { audio, ctx } = readyAudio();
  audio.playNote('keys', 60, 0, 3, 1, 4);
  audio.playNote('bells', 72, 0, 3, 1, 4);
  audio.playNote('bass', 36, 0, 3, 1, 4);
  assert.equal(audio.activeVoiceCount(), 3);

  audio.stopAll(1);

  assert.equal(audio.activeVoiceCount(), 0, 'nothing is left ringing');
  for (const osc of ctx.oscillators) {
    assert.ok(
      osc.stoppedAt <= 1.06 + 1e-9,
      `every oscillator fades out at the stop, got ${osc.stoppedAt}`
    );
  }
});

test('a stopped voice keeps its release envelope, not a hard cut', () => {
  const { audio } = readyAudio();
  const voice = audio.playNote('bells', 72, 0, 4, 1, 4);
  audio.stopAll(0.8);

  const events = envelope(voice).filter((event) => event.time >= 0.8 - 1e-9);
  assert.ok(events.some((event) => event.type === 'hold' || event.type === 'cancel'));
  const fade = events.filter((event) => event.type === 'exp').at(-1);
  assert.ok(near(fade.value, 0.0001), 'the voice fades to silence rather than clicking off');
  assert.ok(fade.time > 0.8 && fade.time <= 0.8 + 0.06, 'the fade is short and starts at the stop');
});

test('the step scheduler starts drums and held notes from the song model', () => {
  const song = songWithHeldKeys(4);
  toggleStep(song, 'A', 'kick', 0);
  toggleStep(song, 'A', 'chords', 0);

  const voices = stepVoices(song, 'A', 0);
  const drum = voices.find((voice) => voice.trackId === 'kick');
  const keys = voices.find((voice) => voice.trackId === 'keys');
  const chord = voices.filter((voice) => voice.trackId === 'chords');

  assert.equal(drum.kind, 'drum');
  assert.equal(drum.duration, undefined, 'drums have nothing to hold');
  assert.equal(keys.beats, 4);
  assert.equal(chord.length, 3, 'a chord plays three notes together');
  for (const note of chord) assert.equal(note.level, 0.5);

  assert.deepEqual(stepVoices(song, 'A', 1), [], 'an unlit step makes no sound');

  toggleTrackMute(song, 'keys');
  assert.ok(
    stepVoices(song, 'A', 0).every((voice) => voice.trackId !== 'keys'),
    'a muted track is silent'
  );
});
