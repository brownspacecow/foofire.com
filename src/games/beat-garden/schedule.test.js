/* -------------------------------------------------------------------------
 * Beat Garden — the step clock, tested as the studio runs it.
 *
 * Every test here drives the same `planSteps` the app calls from its scheduler
 * interval, one tick after another, and checks which part and step each tick
 * books and when. That is where a fixed sixteen-step assumption would show up:
 * a one-bar song must book four steps and loop, an eight-bar song must book all
 * thirty-two, and the pads past slot sixteen must still have voices to play.
 * ---------------------------------------------------------------------- */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LOOKAHEAD_SECONDS,
  MAX_STEPS_PER_TICK,
  planSteps,
  stepSlot,
} from './schedule.js';
import { stepSecondsFor, stepVoices } from './voices.js';
import {
  clearPattern,
  createSong,
  setSongBars,
  setStepNote,
  stepsForBars,
  toggleStep,
} from './song.js';

const near = (actual, expected, tolerance = 1e-6) =>
  Math.abs(actual - expected) <= tolerance;

/**
 * Run the studio's loop: a tick books everything inside its look-ahead window,
 * then the next tick carries on from the cursor it returned.
 */
function runTicks({ sequence, bars, tempo, ticks, tickSeconds = 0.05 }) {
  let index = 0;
  let time = 0;
  const events = [];
  for (let tick = 0; tick < ticks; tick += 1) {
    const plan = planSteps({
      sequence,
      bars,
      tempo,
      startIndex: index,
      startTime: time,
      until: tick * tickSeconds + LOOKAHEAD_SECONDS,
    });
    events.push(...plan.events);
    index = plan.nextStepIndex;
    time = plan.nextStepTime;
  }
  return events;
}

test('a one-bar song books four steps and never a sixteen-step tail', () => {
  const events = runTicks({ sequence: ['A'], bars: 1, tempo: 96, ticks: 200 });
  const steps = events.map((event) => event.localStep);

  assert.ok(steps.length >= 12, `expected a few loops, booked ${steps.length} steps`);
  assert.deepEqual([...new Set(steps)], [0, 1, 2, 3], 'only the one bar is ever played');
  assert.deepEqual(steps.slice(0, 9), [0, 1, 2, 3, 0, 1, 2, 3, 0], 'it loops in order');

  const seconds = stepSecondsFor(96);
  for (const event of events) {
    assert.equal(event.stepsPerPart, 4);
    assert.equal(event.sectionId, 'A');
    assert.equal(event.stepIndex % 4, event.localStep);
  }
  for (let index = 1; index < events.length; index += 1) {
    assert.ok(
      near(events[index].when - events[index - 1].when, seconds),
      `step ${index} is one step after the last one`
    );
  }
});

test('a four-bar song books its sixteen steps in order and wraps', () => {
  const events = runTicks({ sequence: ['A'], bars: 4, tempo: 96, ticks: 200 });
  const steps = events.map((event) => event.localStep);

  assert.deepEqual(
    steps.slice(0, 16),
    Array.from({ length: 16 }, (_, index) => index),
    'every step of the part, in order'
  );
  assert.deepEqual(steps.slice(16, 20), [0, 1, 2, 3], 'it wraps to the first step');
  assert.equal(Math.max(...steps), 15, 'there is no step sixteen in a four-bar part');
  assert.ok(events.every((event) => event.stepsPerPart === 16));
});

test('an eight-bar song books all thirty-two steps, including past slot sixteen', () => {
  const events = runTicks({ sequence: ['A'], bars: 8, tempo: 96, ticks: 300 });
  const steps = events.map((event) => event.localStep);

  assert.deepEqual(
    steps.slice(0, 32),
    Array.from({ length: 32 }, (_, index) => index),
    'the whole eight bars are played once per loop'
  );
  assert.deepEqual(steps.slice(32, 40), [0, 1, 2, 3, 4, 5, 6, 7], 'then it wraps');
  assert.ok(steps.includes(16) && steps.includes(20) && steps.includes(31));
  assert.equal(Math.max(...steps), 31);
  assert.ok(events.every((event) => event.stepsPerPart === 32));
});

test('the song order repeats once per part length, not once per sixteen steps', () => {
  const short = runTicks({ sequence: ['A', 'B'], bars: 1, tempo: 120, ticks: 140 });
  const shortLabels = short.slice(0, 12).map((event) => `${event.sectionId}${event.localStep}`);
  assert.deepEqual(shortLabels, [
    'A0', 'A1', 'A2', 'A3',
    'B0', 'B1', 'B2', 'B3',
    'A0', 'A1', 'A2', 'A3',
  ]);

  const long = runTicks({ sequence: ['A', 'B'], bars: 8, tempo: 120, ticks: 340 });
  assert.equal(long[0].sectionId, 'A');
  assert.equal(long[0].localStep, 0);
  assert.equal(long[31].sectionId, 'A');
  assert.equal(long[31].localStep, 31, 'part A keeps going to the end of its eight bars');
  assert.equal(long[32].sectionId, 'B');
  assert.equal(long[32].localStep, 0, 'part B starts only after all of A');
});

test('a tick never skips or repeats a step, whatever its look-ahead window', () => {
  const bars = 8;
  const sequence = ['A'];
  const tempo = 140;
  const seconds = stepSecondsFor(tempo);

  let index = 0;
  let time = 0;
  const steps = [];
  // Each tick looks a different distance ahead, the way a busy tab does.
  for (let tick = 0; tick < 120; tick += 1) {
    const plan = planSteps({
      sequence,
      bars,
      tempo,
      startIndex: index,
      startTime: time,
      until: time + (tick % 5) * 0.04,
    });
    steps.push(...plan.events.map((event) => event.localStep));
    if (plan.events.length) {
      index = plan.nextStepIndex;
      time = plan.nextStepTime;
    }
  }

  assert.ok(steps.length > 32);
  for (let position = 0; position < steps.length; position += 1) {
    assert.equal(
      steps[position],
      position % 32,
      `step ${position} of the run should be slot ${position % 32}`
    );
  }
  // Two ticks are never closer than one step apart on the same slot.
  assert.ok(near(seconds, 60 / tempo / 4));
});

test('planSteps caps a tick and reports where the next one continues', () => {
  const plan = planSteps({
    sequence: ['A', 'B'],
    bars: 8,
    tempo: 96,
    startIndex: 30,
    startTime: 5,
    until: 100,
    limit: 5,
  });

  assert.equal(plan.events.length, 5);
  assert.deepEqual(
    plan.events.map((event) => [event.sectionId, event.localStep]),
    [['A', 30], ['A', 31], ['B', 0], ['B', 1], ['B', 2]]
  );
  assert.equal(plan.nextStepIndex, 35);
  const seconds = stepSecondsFor(96);
  assert.ok(near(plan.events[0].when, 5));
  assert.ok(near(plan.events[4].when, 5 + seconds * 4));
  assert.ok(near(plan.nextStepTime, 5 + seconds * 5));

  const guarded = planSteps({ sequence: ['A'], bars: 1, tempo: 96, until: 1000 });
  assert.equal(guarded.events.length, MAX_STEPS_PER_TICK, 'one tick can never run away');
});

test('a missing or silly part length falls back to sixteen steps', () => {
  assert.equal(stepsForBars(undefined), 16);
  assert.equal(stepsForBars('nope'), 16);

  const slot = stepSlot({ sequence: [], bars: 'nope', stepIndex: 0 });
  assert.equal(slot.sectionId, 'A');
  assert.equal(slot.localStep, 0);
  assert.equal(slot.stepsPerPart, 16);

  assert.equal(stepSlot({ sequence: ['A'], bars: 1, stepIndex: -4 }).localStep, 0);
});

test('every step of an eight-bar part, including past sixteen, has voices to play', () => {
  const song = createSong('Long part');
  setSongBars(song, 8);
  clearPattern(song, 'A');
  for (let step = 0; step < 32; step += 1) {
    toggleStep(song, 'A', 'kick', step);
  }
  toggleStep(song, 'A', 'keys', 20);
  toggleStep(song, 'A', 'keys', 31);
  setStepNote(song, 'A', 'keys', 31, 4);

  for (let step = 0; step < 32; step += 1) {
    const voices = stepVoices(song, 'A', step);
    assert.ok(
      voices.some((voice) => voice.trackId === 'kick'),
      `step ${step + 1} of eight bars still plays its kick`
    );
  }
  assert.ok(
    stepVoices(song, 'A', 20).some((voice) => voice.trackId === 'keys'),
    'a pad planted past slot sixteen makes a note'
  );
  assert.ok(
    stepVoices(song, 'A', 31).some((voice) => voice.trackId === 'keys'),
    'the last pad of the eighth bar makes a note'
  );
  assert.deepEqual(stepVoices(song, 'A', 32), [], 'there is no step 33 in an eight-bar part');
});
