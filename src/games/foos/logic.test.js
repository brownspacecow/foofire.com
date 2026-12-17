/* Node checks for the pure Foos rules, maps and sprites. */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SPECIES,
  SPECIES_ORDER,
  MOVES,
  ZONES,
  HEARTHMERE,
  WARDENS,
  PARTY_MAX,
  STARTERS,
} from './content.js';
import {
  createFoos,
  speciesOf,
  statsOf,
  movesFor,
  xpToNext,
  typeMultiplier,
  catchChance,
  createBattle,
  playerUseMove,
  playerSwap,
  playerUseItem,
  playerThrowJar,
  playerRun,
  addExperience,
  chooseStarter,
  newGameState,
  normaliseState,
  addCaughtFoo,
  caughtCount,
  registerSeen,
  registerCaught,
  recordBattleWin,
  restParty,
  blackout,
  buyItem,
  partyToRoost,
  roostToParty,
  wardenPosition,
  isWalkableTile,
} from './logic.js';
import { CREATURE_SPRITES, allSpriteEntries } from './sprites.js';

const MAPS = { hearthmere: HEARTHMERE, ...ZONES };

test('all twelve journal species exist with sprites, moves and descriptions', () => {
  assert.equal(SPECIES_ORDER.length, 12);
  for (const id of SPECIES_ORDER) {
    assert.ok(SPECIES[id], `missing species ${id}`);
    assert.ok(CREATURE_SPRITES[id], `missing sprite ${id}`);
    assert.ok(SPECIES[id].desc.length > 10);
    assert.ok(SPECIES[id].moves.length > 0);
    const moves = movesFor(id, 15);
    assert.ok(moves.length > 0 && moves.length <= 4);
    for (const move of moves) assert.ok(MOVES[move], `missing move ${move}`);
  }
  assert.ok(CREATURE_SPRITES.gloamhart, 'boss sprite missing');
});

test('all sprites are 16 x 16 with known palette letters', () => {
  for (const [id, sprite] of allSpriteEntries()) {
    assert.equal(sprite.rows.length, 16, `${id} row count`);
    sprite.rows.forEach((row, index) => {
      assert.equal(row.length, 16, `${id} row ${index} width`);
      for (const ch of row) {
        if (ch !== '.') assert.ok(sprite.palette[ch], `${id} row ${index} unknown ${ch}`);
      }
    });
  }
});

test('maps are 20 x 13 and their key places are reachable', () => {
  for (const [id, map] of Object.entries(MAPS)) {
    assert.equal(map.rows.length, 13, `${id} height`);
    map.rows.forEach((row, index) => assert.equal(row.length, 20, `${id} row ${index}`));
  }

  const reachable = (mapId, sx, sy) => {
    const map = MAPS[mapId];
    const seen = new Set([`${sx},${sy}`]);
    const queue = [[sx, sy]];
    while (queue.length) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const key = `${nx},${ny}`;
        if (seen.has(key)) continue;
        if (nx < 0 || ny < 0 || nx >= 20 || ny >= 13) continue;
        const tile = map.rows[ny][nx];
        if (!isWalkableTile(tile)) continue;
        seen.add(key);
        queue.push([nx, ny]);
      }
    }
    return seen;
  };
  const adjacent = (set, x, y) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => set.has(`${x + dx},${y + dy}`));

  const hearth = reachable('hearthmere', HEARTHMERE.start.x, HEARTHMERE.start.y);
  assert.ok(hearth.has('19,9'), 'hearthmere east exit');
  assert.ok(adjacent(hearth, 10, 4), 'shrine reachable');
  assert.ok(adjacent(hearth, 8, 5), 'elder reachable');
  assert.ok(adjacent(hearth, 12, 6), 'merchant reachable');

  const moss = reachable('mosswild', 1, 9);
  assert.ok(moss.has('0,9') && moss.has('19,9'), 'mosswild exits');
  assert.ok(adjacent(moss, 8, 4), 'mosswild waystone');
  assert.ok(adjacent(moss, 18, 9), 'rowan approach');

  const marsh = reachable('marsh', 1, 9);
  assert.ok(marsh.has('0,9') && marsh.has('19,9'), 'marsh exits');
  assert.ok(adjacent(marsh, 7, 4), 'marsh waystone');
  assert.ok(adjacent(marsh, 18, 9), 'luma approach');

  const peak = reachable('peak', 1, 9);
  assert.ok(peak.has('0,9'), 'peak west exit');
  assert.ok(adjacent(peak, 4, 8), 'peak waystone');
  assert.ok(adjacent(peak, 9, 8), 'errol approach');
  assert.ok(adjacent(peak, 15, 4), 'beacon approach');

  // The corridors behind each Warden are only reachable with our tile walk when open.
  assert.ok(reachable('peak', 1, 9).has('15,5'), 'beacon front tile reachable');
  for (const warden of Object.values(WARDENS)) {
    assert.ok(isWalkableTile(MAPS[warden.map].rows[warden.afterY][warden.afterX]), `${warden.id} side step must be walkable`);
  }
});

test('every wild encounter has a catchable species in the journal', () => {
  for (const [zoneId, zone] of Object.entries(ZONES)) {
    assert.ok(zone.encounters?.length, `${zoneId} needs encounters`);
    const total = zone.encounters.reduce((sum, entry) => sum + entry.weight, 0);
    assert.equal(total, 100, `${zoneId} weights`);
    for (const entry of zone.encounters) {
      assert.ok(SPECIES_ORDER.includes(entry.species), `${zoneId}: ${entry.species}`);
      assert.ok(entry.min <= entry.max);
    }
  }
  const found = new Set(Object.values(ZONES).flatMap((zone) => zone.encounters.map((entry) => entry.species)));
  for (const starter of STARTERS) assert.ok(found.has(starter), `starter ${starter} should be findable in the wild`);
  assert.equal(found.size, 12, 'all twelve species should be catchable');
});

test('zone levels keep early Tide foes fair and save evolved Tide for Cinder Peak', () => {
  const marsh = Object.fromEntries(ZONES.marsh.encounters.map((entry) => [entry.species, entry]));
  for (const id of ['kelpup', 'dewfin']) {
    assert.ok(marsh[id], `marsh should still have ${id}`);
    assert.ok(marsh[id].max <= 7, `${id} in Mistmere Marsh should not pass Lv 7`);
  }
  assert.equal(marsh.tidelisk, undefined, 'Tidelisk waits for Cinder Peak');
  assert.equal(marsh.reedhound, undefined, 'Reedhound waits for Cinder Peak');
  const peak = new Set(ZONES.peak.encounters.map((entry) => entry.species));
  assert.ok(peak.has('tidelisk') && peak.has('reedhound'), 'evolved Tide Foos live on Cinder Peak');
  assert.ok(newGameState().items.lumenjar >= 8, 'a new journey starts with jars for several catches');
});

test('type chart, stats and growth behave', () => {
  assert.equal(typeMultiplier('ember', 'moss'), 1.5);
  assert.equal(typeMultiplier('tide', 'ember'), 1.5);
  assert.equal(typeMultiplier('moss', 'tide'), 1.5);
  assert.equal(typeMultiplier('ember', 'tide'), 0.65);
  assert.equal(typeMultiplier('wild', 'ember'), 1);

  const kit = createFoos('cindkit', 5);
  assert.equal(kit.level, 5);
  assert.ok(kit.moves.includes('steadycharge'), 'starters get a steady neutral move at Lv 5');
  assert.equal(kit.hp, statsOf(kit).maxHp);
  assert.ok(statsOf(createFoos('cindkit', 9)).atk > statsOf(kit).atk);

  const evo = createFoos('cindkit', 8);
  const oldMax = statsOf(evo).maxHp;
  evo.xp = xpToNext(8) - 1;
  const fakeBattle = { log: [], rewards: { levelUps: [], evolved: [] } };
  addExperience(fakeBattle, evo, 1, true);
  assert.equal(evo.level, 9);
  assert.equal(evo.speciesId, 'pyrelope');
  assert.equal(speciesOf(evo).name, 'Pyrelope');
  assert.equal(fakeBattle.rewards.evolved[0].to, 'Pyrelope');
  assert.ok(statsOf(evo).maxHp > oldMax);
  assert.ok(evo.hp > 0);
  assert.ok(evo.moves.includes('steadycharge'), 'evolved starters keep Steady Charge');
  assert.ok(evo.moves.includes('flamepounce'), 'evolved starters learn their Lv 9 move');
  for (const starter of STARTERS) {
    assert.ok(movesFor(starter, 5).includes('steadycharge'), `${starter} learns Steady Charge`);
    const evolved = movesFor(SPECIES[starter].evolvesTo, 9);
    assert.ok(evolved.length === 4 && evolved.includes('steadycharge'), `${starter} evolution keeps four moves`);
  }
  for (const id of ['hearthmend', 'mistmend', 'rootmend']) {
    assert.equal(MOVES[id].heal, 0.4, `${id} heals 40% of max HP`);
  }
});

test('battles resolve turns, speed, healing and victory rewards', () => {
  // Fixed rng keeps accuracy, crit-free damage and AI choice stable.
  const rng = () => 0.2;
  const kit = createFoos('cindkit', 6);
  const bug = createFoos('mossback', 3);
  const items = { salve: 1, lumenjar: 2, moonjar: 0 };
  const battle = createBattle({ party: [kit], enemies: [bug], items, kind: 'wild', rng });
  assert.equal(battle.activeIndex, 0);
  assert.equal(battle.canCatch, true);

  let guard = 0;
  while (!battle.over && guard < 12) {
    const idx = kit.moves.indexOf('emberspark');
    playerUseMove(battle, idx >= 0 ? idx : 0);
    guard += 1;
  }
  assert.equal(battle.result, 'win');
  assert.ok(battle.rewards.xp > 0);
  assert.ok(battle.rewards.coins > 0);
  assert.equal(bug.hp, 0);

  const state = newGameState();
  const beforeCoins = state.coins;
  const rewards = recordBattleWin(state, battle);
  assert.equal(state.coins, beforeCoins + rewards.coins);
});

test('slower foes still act first when they are faster', () => {
  const slow = createFoos('mossback', 5);
  const fast = createFoos('shardbat', 5);
  const hpBefore = slow.hp;
  const battle = createBattle({ party: [slow], enemies: [fast], items: {}, kind: 'wild', rng: () => 0.1 });
  playerUseMove(battle, 0);
  assert.ok(slow.hp < hpBefore, 'faster wild Foo should attack first');
  assert.ok(battle.turn >= 2);
});

test('catching uses jars, depends on HP, and a failed throw lets the foe act', () => {
  const kit = createFoos('cindkit', 7);
  const enemy = createFoos('glimworm', 4);
  const items = { lumenjar: 2, moonjar: 0 };
  const fullChance = catchChance(enemy, 'lumenjar');
  enemy.hp = 1;
  const lowChance = catchChance(enemy, 'lumenjar');
  assert.ok(lowChance > fullChance);
  assert.equal(catchChance(enemy, 'salve'), 0);

  const good = createBattle({ party: [kit], enemies: [enemy], items: { lumenjar: 1 }, kind: 'wild', rng: () => 0 });
  playerThrowJar(good, 'lumenjar');
  assert.equal(good.result, 'caught');
  assert.equal(good.caught, enemy);
  assert.equal(good.items.lumenjar, 0);

  const rolls = [0.99, 0.1, 0.1, 0.1, 0.1];
  const unlucky = createBattle({ party: [kit], enemies: [createFoos('glimworm', 4)], items: { lumenjar: 1 }, kind: 'wild', rng: () => (rolls.length ? rolls.shift() : 0.1) });
  const hpBefore = kit.hp;
  playerThrowJar(unlucky, 'lumenjar');
  assert.equal(unlucky.over, false);
  assert.ok(kit.hp < hpBefore, 'enemy should get a turn after a failed jar');
  assert.equal(unlucky.items.lumenjar, 0);
});

test('swap, items, run and trainer rules', () => {
  const a = createFoos('cindkit', 6);
  const b = createFoos('dewfin', 6);
  const items = { salve: 1 };
  a.hp = 10;
  const wild = createBattle({ party: [a, b], enemies: [createFoos('glimworm', 3)], items, kind: 'wild', rng: () => 0.5 });
  playerSwap(wild, 1);
  assert.equal(wild.activeIndex, 1);
  const bBefore = b.hp;
  playerUseItem(wild, 'salve', 0);
  assert.equal(items.salve, 0);
  assert.ok(a.hp > 10, 'salve heals the chosen Foo');
  assert.ok(b.hp <= bBefore, 'using an item lets the foe act');

  const flee = createBattle({ party: [a, b], enemies: [createFoos('glimworm', 3)], items: {}, kind: 'wild', rng: () => 0.5 });
  playerRun(flee);
  assert.equal(flee.result, 'fled');
  assert.equal(flee.over, true);

  const warden = createBattle({
    party: [a, b],
    enemies: [createFoos('glimworm', 3)],
    items: {},
    kind: 'warden',
    trainer: { name: 'Warden Test' },
    bonusCoins: 50,
    rng: () => 0.1,
  });
  assert.equal(warden.canCatch, false);
  assert.equal(warden.canRun, false);
  playerRun(warden);
  assert.equal(warden.over, false, 'cannot run from a Warden');
});

test('a fainted Foo is replaced without a free attack, and a new Warden team member does not attack on entry', () => {
  // Slower, frail Cindkit faints before acting; Dewfin comes in and must not attack that turn.
  const frail = createFoos('cindkit', 4);
  frail.hp = 1;
  const bench = createFoos('dewfin', 8);
  const foe = createFoos('reedhound', 12);
  const battle = createBattle({ party: [frail, bench], enemies: [foe], items: {}, kind: 'wild', rng: () => 0.1 });
  assert.ok(statsOf(foe).spd > statsOf(frail).spd, 'foe should be faster');
  const foeHpBefore = foe.hp;
  playerUseMove(battle, 0);
  assert.equal(battle.activeIndex, 1, 'bench Foo should come in');
  assert.equal(foe.hp, foeHpBefore, 'the replacement Foo must not attack on the same turn');
  assert.equal(bench.hp, statsOf(bench).maxHp, 'the replacement Foo should not be hit again this turn');

  // A fast Foo knocks out the first Warden Foo; the next one enters but waits its turn.
  const strong = createFoos('pyrelope', 13);
  const first = createFoos('mossback', 2);
  const second = createFoos('glimworm', 2);
  const duel = createBattle({
    party: [strong],
    enemies: [first, second],
    items: {},
    kind: 'warden',
    trainer: { name: 'Warden Test' },
    rng: () => 0.1,
  });
  const sun = strong.moves.indexOf('sunbrand');
  playerUseMove(duel, sun >= 0 ? sun : 0);
  assert.equal(duel.over, false);
  assert.equal(duel.enemyIndex, 1, 'second Warden Foo should be sent out');
  assert.equal(second.hp, statsOf(second).maxHp, 'the new foe waits for its turn');
  assert.equal(strong.hp, statsOf(strong).maxHp, 'the new foe must not attack on entry');
  playerUseMove(duel, sun >= 0 ? sun : 0);
  assert.equal(duel.result, 'win');
});

test('campaign state: starter, journal, party cap, rest and blackout', () => {
  const fresh = newGameState();
  assert.equal(fresh.starterChosen, false);
  assert.equal(chooseStarter(fresh, 'not-a-foo'), null);
  const starter = chooseStarter(fresh, 'dewfin');
  assert.equal(starter.speciesId, 'dewfin');
  assert.equal(caughtCount(fresh), 1);
  assert.equal(chooseStarter(fresh, 'cindkit'), null);

  assert.equal(registerSeen(fresh, 'mossback'), true);
  assert.equal(registerSeen(fresh, 'mossback'), false);
  assert.equal(caughtCount(fresh), 1);
  registerCaught(fresh, 'mossback');
  assert.equal(caughtCount(fresh), 2);

  // Fill the party and let one extra rest in the Roost.
  for (const id of ['glimworm', 'kelpup', 'mossback']) fresh.party.push(createFoos(id, 5));
  assert.equal(fresh.party.length, PARTY_MAX);
  const extra = createFoos('shardbat', 5);
  const placed = addCaughtFoo(fresh, extra);
  assert.equal(placed.where, 'roost');
  assert.equal(fresh.roost.length, 1);
  assert.equal(roostToParty(fresh, 0), false, 'party is full');
  assert.equal(partyToRoost(fresh, 0), true);
  fresh.party[0].hp = 1;
  fresh.roost[0].hp = 1;
  restParty(fresh, 'Test Waystone', { x: 3, y: 4, facing: 'down' });
  assert.equal(fresh.party.every((foo) => foo.hp === statsOf(foo).maxHp), true);
  assert.deepEqual(fresh.checkpoint, { map: 'hearthmere', name: 'Test Waystone', x: 3, y: 4, facing: 'down' });
  assert.equal(roostToParty(fresh, 0), true, 'room after resting one');
  assert.equal(fresh.party.length, PARTY_MAX);

  fresh.party.forEach((foo) => { foo.hp = 0; });
  const coinsBefore = fresh.coins;
  const lost = blackout(fresh);
  assert.ok(lost.coinsLost > 0);
  assert.equal(fresh.coins, coinsBefore - lost.coinsLost);
  assert.ok(fresh.party.every((foo) => foo.hp === statsOf(foo).maxHp));

  fresh.coins = 30;
  assert.equal(buyItem(fresh, 'salve'), true);
  assert.equal(fresh.coins, 0);
  assert.equal(buyItem(fresh, 'salve'), false);

  const copy = normaliseState(JSON.parse(JSON.stringify(fresh)));
  assert.equal(copy.starterChosen, true);
  assert.equal(copy.party.length, PARTY_MAX);
  assert.equal(copy.roost.length, 1);
  assert.equal(normaliseState(null).starterChosen, false);
  assert.equal(normaliseState({ starterChosen: true, party: [] }).starterChosen, false);

  const garden = createFoos('mossprig', 5);
  fresh.party[0] = garden;
  assert.equal(caughtCount(fresh) >= 2, true);
});

test('wardens move aside after their flag is set', () => {
  const state = newGameState();
  const rowan = WARDENS.rowan;
  assert.deepEqual(wardenPosition(rowan, state), { x: rowan.x, y: rowan.y });
  state.flags.rowan = true;
  assert.deepEqual(wardenPosition(rowan, state), { x: rowan.afterX, y: rowan.afterY });
});
