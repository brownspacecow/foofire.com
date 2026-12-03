import test from 'node:test';
import assert from 'node:assert/strict';

import { frameView, sameView, MAX_DPR, MIN_VIEW_H, MIN_VIEW_W } from './js/layout.js';

test('the canvas takes the frame size on a phone', () => {
  assert.deepEqual(frameView(360, 640, 2), { viewW: 360, viewH: 640, dpr: 2 });
  assert.deepEqual(frameView(390, 844, 2), { viewW: 390, viewH: 844, dpr: 2 });
});

test('a narrower frame narrows the canvas, which is the clipped-edge fix', () => {
  const before = frameView(360, 638, 2);
  const after = frameView(345, 638, 2);
  assert.equal(before.viewW, 360);
  assert.equal(after.viewW, 345);
  assert.equal(sameView(before, after), false);
});

test('tiny frames clamp to the smallest playable view', () => {
  assert.deepEqual(frameView(200, 120, 1), { viewW: MIN_VIEW_W, viewH: MIN_VIEW_H, dpr: 1 });
});

test('device pixel ratio is capped so phones do not oversize the backing store', () => {
  assert.equal(frameView(390, 844, 3).dpr, MAX_DPR);
  assert.equal(frameView(390, 844, 1.5).dpr, 1.5);
});

test('missing measurements fall back instead of producing NaN sizes', () => {
  assert.deepEqual(frameView(undefined, null, 0), { viewW: MIN_VIEW_W, viewH: MIN_VIEW_H, dpr: 1 });
});

test('an unchanged frame reports the same view so the canvas is not rebuilt', () => {
  const a = frameView(360, 640, 2);
  assert.equal(sameView(a, frameView(360, 640, 2)), true);
  assert.equal(sameView(a, frameView(360, 640, 1)), false);
  assert.equal(sameView(a, frameView(361, 640, 2)), false);
  assert.equal(sameView(null, a), false);
  assert.equal(sameView(a, undefined), false);
});

test('fractional frame measurements round to whole pixels', () => {
  assert.deepEqual(frameView(390.4, 844.6, 2), { viewW: 390, viewH: 845, dpr: 2 });
});
