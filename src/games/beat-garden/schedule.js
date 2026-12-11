/* -------------------------------------------------------------------------
 * Beat Garden — the step clock.
 *
 * Playback walks the song order one step at a time. This decides which part
 * and which step of it every tick books, and when each one should sound, with
 * no DOM and no audio, so the real loop can be checked in Node for any part
 * length. The studio schedules straight from `planSteps`, so a test that runs
 * this function is running the app's own loop.
 * ---------------------------------------------------------------------- */

import { stepsForBars } from './song.js';
import { stepSecondsFor } from './voices.js';

/** How far ahead of the clock the loop books audio, in seconds. */
export const LOOKAHEAD_SECONDS = 0.15;
/** A tab that was asleep catches up now instead of firing a burst of late notes. */
export const RESYNC_LAG_SECONDS = 0.3;
/** A safety cap, so one tick can never schedule forever. */
export const MAX_STEPS_PER_TICK = 40;

/**
 * Where one absolute step lands: which slot of the song order, and which step
 * of that part. Every part is the same length, so the whole song order repeats
 * every `stepsPerPart` steps.
 */
export function stepSlot({ sequence, bars, stepIndex }) {
  const parts = Array.isArray(sequence) && sequence.length ? sequence : ['A'];
  const steps = stepsForBars(bars);
  const position = Math.max(0, Math.floor(Number(stepIndex) || 0));
  const sequenceIndex = Math.floor(position / steps) % parts.length;
  return {
    sectionId: parts[sequenceIndex],
    localStep: position % steps,
    sequenceIndex,
    stepsPerPart: steps,
  };
}

/**
 * The steps one scheduler tick should book: in order, each at its own time,
 * from `startIndex` / `startTime` until the look-ahead horizon. The returned
 * cursor is where the next tick carries on, so no step is skipped or repeated,
 * whatever the part length is.
 */
export function planSteps({
  sequence,
  bars,
  tempo,
  startIndex = 0,
  startTime = 0,
  until = 0,
  limit = MAX_STEPS_PER_TICK,
}) {
  const events = [];
  const seconds = stepSecondsFor(tempo);
  const max = Math.max(1, Math.floor(Number(limit) || MAX_STEPS_PER_TICK));
  let index = Math.max(0, Math.floor(Number(startIndex) || 0));
  let when = Number(startTime) || 0;
  const horizon = Number(until) || 0;

  while (when < horizon && events.length < max) {
    events.push({
      stepIndex: index,
      when,
      ...stepSlot({ sequence, bars, stepIndex: index }),
    });
    index += 1;
    when += seconds;
  }

  return { events, nextStepIndex: index, nextStepTime: when };
}
