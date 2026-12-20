import test from 'node:test';
import assert from 'node:assert/strict';

import {
  TAPS_TO_LOAD,
  RUN_SECONDS,
  buildRound,
  dotPosition,
  formatTime,
  judgeDrop,
  levelFor,
  mainRadiusFor,
  resultTitle,
  scoreDrop,
  townFor,
} from './rules.js';

const seeded = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

test('towns grow every three main-house hits and stop at five', () => {
  assert.equal(levelFor(0), 1);
  assert.equal(levelFor(2), 1);
  assert.equal(levelFor(3), 2);
  assert.equal(levelFor(12), 5);
  assert.equal(levelFor(99), 5);
  assert.equal(townFor(1).houses, 5);
  assert.equal(townFor(5).houses, 9);
  assert.ok(mainRadiusFor(5) < mainRadiusFor(1));
});

test('a drop is judged against the main house first, then neighbor dots, then a miss', () => {
  const houses = [
    { id: 'main', type: 'main', x: 200, y: 100, radius: 26 },
    { id: 'house-1', type: 'house', x: 400, y: 100, radius: 11 },
  ];
  assert.equal(judgeDrop({ x: 230, y: 100 }, houses).kind, 'main');
  assert.equal(judgeDrop({ x: 412, y: 104 }, houses).kind, 'house');
  assert.equal(judgeDrop({ x: 412, y: 104 }, houses).houseId, 'house-1');
  assert.equal(judgeDrop({ x: 600, y: 300 }, houses).kind, 'miss');
});

test('main-house streak adds points up to the cap and a miss resets it', () => {
  assert.deepEqual(scoreDrop('main', 0), { points: 100, streak: 1 });
  assert.deepEqual(scoreDrop('main', 1), { points: 110, streak: 2 });
  assert.deepEqual(scoreDrop('main', 5), { points: 150, streak: 6 });
  assert.deepEqual(scoreDrop('main', 9), { points: 150, streak: 10 });
  assert.deepEqual(scoreDrop('house', 4), { points: 30, streak: 0 });
  assert.deepEqual(scoreDrop('miss', 4), { points: 0, streak: 0 });
});

test('a round has one main house and the right number of neighbor dots inside the field', () => {
  const field = { x0: 12, x1: 1012, y0: 52, y1: 352 };
  for (const seed of [1, 7, 42, 99, 2026]) {
    for (const level of [1, 3, 5]) {
      const houses = buildRound({ level, field, scale: 1, rng: seeded(seed) });
      assert.equal(houses.length, townFor(level).houses, `seed ${seed}, level ${level}`);
      assert.equal(houses.filter((house) => house.type === 'main').length, 1);
      const main = houses[0];
      assert.equal(main.type, 'main');
      for (const house of houses) {
        for (const time of [0, 1.3, 4.7, 11.2]) {
          const p = dotPosition(house, time);
          assert.ok(p.x - house.radius >= field.x0 - 0.01, 'dot stays inside left edge');
          assert.ok(p.x + house.radius <= field.x1 + 0.01, 'dot stays inside right edge');
          assert.ok(p.y - house.radius >= field.y0 - 0.01, 'dot stays inside top edge');
          assert.ok(p.y + house.radius <= field.y1 + 0.01, 'dot stays inside bottom edge');
        }
      }
      for (let i = 1; i < houses.length; i += 1) {
        const gap = Math.hypot(houses[i].x - main.x, houses[i].y - main.y);
        assert.ok(gap >= main.radius + houses[i].radius + 12, 'neighbor dots clear the main dot');
      }
    }
  }
});

test('a tiny phone field still returns a main house and never throws', () => {
  const field = { x0: 12, x1: 378, y0: 42, y1: 230 };
  const houses = buildRound({ level: 5, field, scale: 0.78, rng: seeded(5) });
  assert.ok(houses.length >= 1);
  assert.equal(houses[0].type, 'main');
  assert.ok(houses.every((house) => Number.isFinite(house.x) && Number.isFinite(house.y)));
});

test('the clock reads like a countdown and loading takes a handful of taps', () => {
  assert.equal(formatTime(RUN_SECONDS), '1:15');
  assert.equal(formatTime(7.2), '0:08');
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(-4), '0:00');
  assert.ok(TAPS_TO_LOAD >= 4 && TAPS_TO_LOAD <= 8);
});

test('results copy celebrates main-house deliveries', () => {
  assert.match(resultTitle({ mainHits: 10 }).title, /legend/i);
  assert.match(resultTitle({ mainHits: 0 }).note, /golden main house/i);
});
