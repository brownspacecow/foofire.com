/* Foos — pure battle, growth and save helpers. No DOM here. */

import {
  SPECIES,
  SPECIES_ORDER,
  MOVES,
  ITEMS,
  TYPE_STRONG,
  TYPE_WEAK,
  PARTY_MAX,
  MAX_LEVEL,
  SAVE_KEY,
  STARTERS,
} from './content.js';

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

let uidCounter = 0;

export function makeUid(prefix = 'f') {
  uidCounter += 1;
  return `${prefix}${Date.now().toString(36)}${uidCounter.toString(36)}`;
}

export function xpToNext(level) {
  return 16 + level * 10;
}

export function statsAt(speciesId, level) {
  const base = SPECIES[speciesId].base;
  const g = level - 5;
  return {
    maxHp: Math.max(12, Math.round(base.hp + g * 5)),
    atk: Math.max(8, Math.round(base.atk + g * 2.2)),
    def: Math.max(6, Math.round(base.def + g * 2)),
    spd: Math.max(5, Math.round(base.spd + g * 1.5)),
  };
}

export function movesFor(speciesId, level) {
  const list = SPECIES[speciesId].moves
    .filter(([at]) => at <= level)
    .map(([, id]) => id);
  const unique = [...new Set(list)];
  return unique.slice(-4);
}

export function createFoos(speciesId, level = 5) {
  const species = SPECIES[speciesId];
  if (!species) throw new Error(`Unknown species: ${speciesId}`);
  const lvl = clamp(Math.floor(level), 1, MAX_LEVEL);
  const stats = statsAt(speciesId, lvl);
  const foo = {
    uid: makeUid(),
    speciesId,
    level: lvl,
    xp: 0,
    hp: stats.maxHp,
    moves: movesFor(speciesId, lvl),
  };
  if (species.evolvesTo && species.evolveLevel && lvl >= species.evolveLevel) {
    foo.speciesId = species.evolvesTo;
    foo.hp = statsAt(foo.speciesId, lvl).maxHp;
    foo.moves = movesFor(foo.speciesId, lvl);
  }
  return foo;
}

export function speciesOf(foo) {
  return SPECIES[foo.speciesId];
}

export function statsOf(foo) {
  return statsAt(foo.speciesId, foo.level);
}

export function typeMultiplier(moveType, defenderType) {
  if (TYPE_STRONG[moveType] === defenderType) return 1.5;
  if (TYPE_WEAK[moveType] === defenderType) return 0.65;
  return 1;
}

export function effectivenessLabel(moveType, defenderType) {
  const mult = typeMultiplier(moveType, defenderType);
  if (mult > 1) return 'Strong';
  if (mult < 1) return 'Weak';
  return 'Even';
}

export function damageRange(attacker, defender, move) {
  if (move.kind === 'heal') return { min: 0, max: 0 };
  const a = statsOf(attacker);
  const d = statsOf(defender);
  const base = Math.floor(((2 * attacker.level) / 5 + 2) * move.power * (a.atk / Math.max(1, d.def)) / 16) + 2;
  const mult = typeMultiplier(move.type, speciesOf(defender).type);
  const low = Math.max(1, Math.round(base * 0.9 * mult));
  const high = Math.max(low, Math.round(base * 1.1 * mult));
  return { min: low, max: high };
}

function rollDamage(attacker, defender, move, rng) {
  const a = statsOf(attacker);
  const d = statsOf(defender);
  const base = Math.floor(((2 * attacker.level) / 5 + 2) * move.power * (a.atk / Math.max(1, d.def)) / 16) + 2;
  const mult = typeMultiplier(move.type, speciesOf(defender).type);
  const jitter = 0.9 + rng() * 0.2;
  return Math.max(1, Math.round(base * jitter * mult));
}

export function catchChance(enemy, jarId) {
  const jar = ITEMS[jarId];
  if (!jar || jar.kind !== 'jar' || enemy.hp <= 0) return 0;
  const stats = statsOf(enemy);
  const hpFactor = 1.7 - 0.92 * (enemy.hp / stats.maxHp);
  return clamp(speciesOf(enemy).catchRate * jar.bonus * hpFactor, 0.05, 0.96);
}

function activeFoo(battle) {
  return battle.party[battle.activeIndex];
}

function currentEnemy(battle) {
  return battle.enemies[battle.enemyIndex];
}

function addLog(battle, text, kind = '') {
  battle.log.push({ text, kind });
  if (battle.log.length > 40) battle.log.shift();
}

function healFoo(foo, amount) {
  const max = statsOf(foo).maxHp;
  const before = foo.hp;
  foo.hp = Math.min(max, foo.hp + amount);
  return foo.hp - before;
}

function nextAliveEnemyIndex(battle) {
  return battle.enemies.findIndex((enemy) => enemy.hp > 0);
}

function nextAlivePartyIndex(battle, skip = -1) {
  for (let i = 0; i < battle.party.length; i += 1) {
    if (i !== skip && battle.party[i].hp > 0) return i;
  }
  return -1;
}

function awardEnemyDefeat(battle, enemy) {
  battle.defeatedCount += 1;
  const species = speciesOf(enemy);
  battle.totalXp += Math.round((species.xpBase || 10) + enemy.level * 4);
  battle.totalCoins += 8 + enemy.level * 3;
}

function chooseEnemyMove(battle, enemy) {
  const foe = activeFoo(battle);
  const usable = enemy.moves
    .map((id) => ({ id, move: MOVES[id] }))
    .filter(({ move }) => move);
  const heals = usable.filter(({ move }) => move.kind === 'heal');
  const hpRatio = enemy.hp / statsOf(enemy).maxHp;
  if (heals.length && hpRatio < 0.36 && !enemy.healedOnce && battle.rng() < 0.65) {
    enemy.healedOnce = true;
    return heals[0].id;
  }
  const attacks = usable.filter(({ move }) => move.kind !== 'heal');
  if (!attacks.length) return usable[0]?.id || 'tackle';
  if (battle.rng() < 0.72) {
    let best = attacks[0];
    let bestScore = -1;
    for (const entry of attacks) {
      const score = damageRange(enemy, foe, entry.move).max + battle.rng() * 0.1;
      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    }
    return best.id;
  }
  return attacks[Math.floor(battle.rng() * attacks.length) % attacks.length].id;
}

function useMove(battle, attacker, defender, moveId, side) {
  const move = MOVES[moveId];
  const attackerName = side === 'player' ? speciesOf(attacker).name : `Foe ${speciesOf(attacker).name}`;
  if (!move) return;

  if (move.kind === 'heal') {
    const healed = healFoo(attacker, Math.round(statsOf(attacker).maxHp * move.heal));
    addLog(
      battle,
      healed > 0
        ? `${attackerName} used ${move.name} and restored ${healed} HP.`
        : `${attackerName} used ${move.name}, but its HP was already full.`,
      'heal'
    );
    battle.fx.push({ type: 'heal', side });
    return;
  }

  if (battle.rng() > move.accuracy) {
    addLog(battle, `${attackerName} used ${move.name}, but it missed!`, 'miss');
    battle.fx.push({ type: 'miss', side });
    return;
  }

  const damage = rollDamage(attacker, defender, move, battle.rng);
  defender.hp = Math.max(0, defender.hp - damage);
  const mult = typeMultiplier(move.type, speciesOf(defender).type);
  const note = mult > 1 ? ' It is super effective!' : mult < 1 ? ' It is not very effective.' : '';
  addLog(battle, `${attackerName} used ${move.name}. ${damage} damage!${note}`, mult > 1 ? 'strong' : 'hit');
  battle.fx.push({ type: 'hit', side: side === 'player' ? 'enemy' : 'player', amount: damage, mult });
  if (move.drain) {
    const healed = healFoo(attacker, Math.max(1, Math.round(damage * move.drain)));
    if (healed > 0) {
      addLog(battle, `${attackerName} drained ${healed} HP.`, 'heal');
      battle.fx.push({ type: 'heal', side });
    }
  }
}

function afterEnemyFaints(battle) {
  const enemy = currentEnemy(battle);
  if (enemy && enemy.hp <= 0) {
    awardEnemyDefeat(battle, enemy);
    addLog(battle, `Foe ${speciesOf(enemy).name} fainted!`, 'faint');
    battle.fx.push({ type: 'faint', side: 'enemy' });
    const next = nextAliveEnemyIndex(battle);
    if (next === -1) {
      finishVictory(battle);
      return false;
    }
    battle.enemyIndex = next;
    const incoming = currentEnemy(battle);
    addLog(battle, `${battle.trainer ? battle.trainer.name : 'A foe'} sent out ${speciesOf(incoming).name}!`, 'info');
    battle.fx.push({ type: 'enter', side: 'enemy' });
  }
  return true;
}

function afterPlayerFaints(battle) {
  const fainted = activeFoo(battle);
  if (fainted && fainted.hp <= 0) {
    addLog(battle, `${speciesOf(fainted).name} fainted!`, 'faint');
    battle.fx.push({ type: 'faint', side: 'player' });
    const next = nextAlivePartyIndex(battle, battle.activeIndex);
    if (next === -1) {
      battle.over = true;
      battle.result = 'lose';
      battle.log.push({ text: 'All of your Foos are out of light...', kind: 'lose' });
      return false;
    }
    battle.activeIndex = next;
    addLog(battle, `Go, ${speciesOf(activeFoo(battle)).name}!`, 'info');
    battle.fx.push({ type: 'enter', side: 'player' });
  }
  return true;
}

function finishVictory(battle) {
  battle.over = true;
  battle.result = 'win';
  const bonuses = battle.bonusCoins || 0;
  battle.rewards = {
    xp: battle.totalXp,
    coins: battle.totalCoins + bonuses,
    bonusCoins: bonuses,
    levelUps: [],
    evolved: [],
  };
  grantExperience(battle);
}

function grantExperience(battle) {
  const active = activeFoo(battle);
  const xp = battle.totalXp;
  if (!active || xp <= 0) return;
  for (let i = 0; i < battle.party.length; i += 1) {
    const foo = battle.party[i];
    if (!foo || foo.hp <= 0) continue;
    const share = foo === active ? xp : Math.max(1, Math.round(xp / 2));
    addExperience(battle, foo, share, foo === active);
  }
}

export function addExperience(battle, foo, amount, isActive = true) {
  foo.xp += amount;
  while (foo.level < MAX_LEVEL && foo.xp >= xpToNext(foo.level)) {
    foo.xp -= xpToNext(foo.level);
    const beforeStats = statsOf(foo);
    foo.level += 1;
    const afterStats = statsOf(foo);
    const hpGain = afterStats.maxHp - beforeStats.maxHp;
    if (foo.hp > 0) foo.hp = Math.min(afterStats.maxHp, foo.hp + hpGain);
    if (isActive) {
      battle.rewards.levelUps.push({ uid: foo.uid, name: speciesOf(foo).name, level: foo.level });
    }
    learnMovesForLevel(battle, foo, foo.level, isActive);
    const species = speciesOf(foo);
    if (species.evolvesTo && species.evolveLevel && foo.level >= species.evolveLevel) {
      const oldName = species.name;
      const oldMax = statsOf(foo).maxHp;
      foo.speciesId = species.evolvesTo;
      const newMax = statsOf(foo).maxHp;
      if (foo.hp > 0) foo.hp = Math.min(newMax, foo.hp + (newMax - oldMax));
      foo.moves = movesFor(foo.speciesId, foo.level);
      const newName = speciesOf(foo).name;
      battle.rewards.evolved.push({ uid: foo.uid, from: oldName, to: newName, speciesId: foo.speciesId });
      addLog(battle, `${oldName} evolved into ${newName}!`, 'levelup');
    }
  }
  if (foo.level >= MAX_LEVEL) foo.xp = 0;
}

function learnMovesForLevel(battle, foo, level, announce) {
  const newMoves = SPECIES[foo.speciesId].moves
    .filter(([at, id]) => at === level && !foo.moves.includes(id))
    .map(([, id]) => id);
  for (const id of newMoves) {
    if (foo.moves.length >= 4) foo.moves.shift();
    foo.moves.push(id);
    if (announce) {
      addLog(battle, `${speciesOf(foo).name} learned ${MOVES[id].name}!`, 'levelup');
      battle.rewards.levelUps.push({ uid: foo.uid, name: speciesOf(foo).name, level, learned: MOVES[id].name });
    }
  }
}

export function createBattle({
  party,
  enemies,
  items,
  kind = 'wild',
  trainer = null,
  bonusCoins = 0,
  rng = Math.random,
}) {
  if (!party?.length) throw new Error('A battle needs at least one Foo.');
  if (!enemies?.length) throw new Error('A battle needs at least one enemy.');
  const activeIndex = Math.max(0, party.findIndex((foo) => foo.hp > 0));
  const battle = {
    kind,
    trainer,
    party,
    enemies,
    activeIndex,
    enemyIndex: 0,
    items,
    bonusCoins,
    canCatch: kind === 'wild',
    canRun: kind === 'wild',
    rng,
    log: [],
    fx: [],
    turn: 1,
    over: false,
    result: null,
    rewards: null,
    totalXp: 0,
    totalCoins: 0,
    defeatedCount: 0,
    caught: null,
    catchAttempts: 0,
  };
  const foe = currentEnemy(battle);
  addLog(
    battle,
    kind === 'wild'
      ? `A wild ${speciesOf(foe).name} appeared!`
      : `${trainer ? trainer.name : 'A challenger'} wants to battle!`,
    'info'
  );
  if (kind !== 'wild') {
    addLog(battle, `${trainer ? trainer.name : 'A challenger'} sent out ${speciesOf(foe).name}!`, 'info');
  }
  addLog(battle, `Go, ${speciesOf(activeFoo(battle)).name}!`, 'info');
  return battle;
}

function enemyTurn(battle) {
  if (battle.over) return;
  const enemy = currentEnemy(battle);
  const player = activeFoo(battle);
  if (!enemy || enemy.hp <= 0 || !player || player.hp <= 0) return;
  const moveId = chooseEnemyMove(battle, enemy);
  useMove(battle, enemy, player, moveId, 'enemy');
  afterPlayerFaints(battle);
}

export function playerUseMove(battle, moveIndex) {
  if (battle.over) return battle;
  const player = activeFoo(battle);
  const enemy = currentEnemy(battle);
  const moveId = player.moves[moveIndex];
  if (!player || !enemy || !moveId || !MOVES[moveId]) return battle;
  const playerSpeed = statsOf(player).spd;
  const enemySpeed = statsOf(enemy).spd;
  const playerFirst = playerSpeed >= enemySpeed;

  if (playerFirst) {
    useMove(battle, player, enemy, moveId, 'player');
    const enemyBefore = battle.enemyIndex;
    const enemyStillHere = enemy.hp > 0;
    if (!afterEnemyFaints(battle)) return finishTurn(battle);
    if (enemyStillHere && battle.enemyIndex === enemyBefore) enemyTurn(battle);
  } else {
    enemyTurn(battle);
    if (battle.over) return finishTurn(battle);
    if (player === activeFoo(battle) && player.hp > 0 && currentEnemy(battle)?.hp > 0) {
      useMove(battle, player, currentEnemy(battle), moveId, 'player');
      afterEnemyFaints(battle);
    }
  }
  return finishTurn(battle);
}

function finishTurn(battle) {
  if (!battle.over) battle.turn += 1;
  return battle;
}

export function playerSwap(battle, partyIndex, options = {}) {
  if (battle.over) return battle;
  const target = battle.party[partyIndex];
  if (!target || target.hp <= 0 || partyIndex === battle.activeIndex) return battle;
  battle.activeIndex = partyIndex;
  addLog(battle, `Go, ${speciesOf(target).name}!`, 'info');
  battle.fx.push({ type: 'enter', side: 'player' });
  if (!options.free) enemyTurn(battle);
  return finishTurn(battle);
}

export function playerUseItem(battle, itemId, targetIndex) {
  if (battle.over) return battle;
  const item = ITEMS[itemId];
  const target = battle.party[targetIndex];
  if (!item || item.kind !== 'heal' || !target || target.hp <= 0 || (battle.items[itemId] || 0) <= 0) {
    return battle;
  }
  if (target.hp >= statsOf(target).maxHp) return battle;
  battle.items[itemId] -= 1;
  const healed = healFoo(target, item.amount);
  addLog(battle, `You used a ${item.name}. ${speciesOf(target).name} recovered ${healed} HP.`, 'heal');
  battle.fx.push({ type: 'heal', side: targetIndex === battle.activeIndex ? 'player' : 'party' });
  enemyTurn(battle);
  return finishTurn(battle);
}

export function playerThrowJar(battle, jarId) {
  if (battle.over || !battle.canCatch) return battle;
  const jar = ITEMS[jarId];
  if (!jar || jar.kind !== 'jar' || (battle.items[jarId] || 0) <= 0) return battle;
  const enemy = currentEnemy(battle);
  if (!enemy || enemy.hp <= 0) return battle;

  battle.items[jarId] -= 1;
  battle.catchAttempts += 1;
  const chance = catchChance(enemy, jarId);
  const roll = battle.rng();
  battle.fx.push({ type: 'throw', jar: jarId });
  if (roll < chance) {
    battle.over = true;
    battle.result = 'caught';
    battle.caught = enemy;
    battle.catchChance = chance;
    addLog(battle, `You threw a ${jar.name}... Gotcha! ${speciesOf(enemy).name} was caught!`, 'catch');
    battle.fx.push({ type: 'catch', side: 'enemy' });
    return battle;
  }
  addLog(battle, `You threw a ${jar.name}... ${speciesOf(enemy).name} broke free!`, 'miss');
  battle.fx.push({ type: 'breakfree', side: 'enemy' });
  enemyTurn(battle);
  return finishTurn(battle);
}

export function playerRun(battle) {
  if (battle.over || !battle.canRun) return battle;
  battle.over = true;
  battle.result = 'fled';
  addLog(battle, 'You slipped away into the grass.', 'info');
  return battle;
}

/* ------------------------------------------------------------- campaign */

export function newGameState() {
  return {
    version: 1,
    map: 'hearthmere',
    x: 9,
    y: 10,
    facing: 'up',
    starterChosen: false,
    party: [],
    roost: [],
    items: { salve: 4, bigsalve: 1, lumenjar: 8, moonjar: 0 },
    coins: 120,
    journal: { seen: [], caught: [] },
    flags: { rowan: false, luma: false, errol: false, gloamDefeated: false },
    checkpoint: { map: 'hearthmere', name: 'Hearth Shrine', x: 9, y: 10, facing: 'up' },
    caughtScores: 0,
    started: Date.now(),
    defeated: 0,
  };
}

export function normaliseState(raw) {
  const fresh = newGameState();
  if (!raw || typeof raw !== 'object') return fresh;
  const state = {
    ...fresh,
    ...raw,
    items: { ...fresh.items, ...(raw.items || {}) },
    journal: {
      seen: Array.isArray(raw.journal?.seen) ? raw.journal.seen.filter((id) => SPECIES[id]) : [],
      caught: Array.isArray(raw.journal?.caught) ? raw.journal.caught.filter((id) => SPECIES[id]) : [],
    },
    flags: { ...fresh.flags, ...(raw.flags || {}) },
    checkpoint: { ...fresh.checkpoint, ...(raw.checkpoint || {}) },
  };
  if (!Array.isArray(state.party)) state.party = [];
  if (!Array.isArray(state.roost)) state.roost = [];
  const cleanFoos = (foo) => {
    if (!foo || !SPECIES[foo.speciesId]) return null;
    const level = clamp(Number(foo.level) || 5, 1, MAX_LEVEL);
    const stats = statsAt(foo.speciesId, level);
    return {
      uid: String(foo.uid || makeUid()),
      speciesId: foo.speciesId,
      level,
      xp: Math.max(0, Number(foo.xp) || 0),
      hp: clamp(Number.isFinite(Number(foo.hp)) ? Number(foo.hp) : stats.maxHp, 0, stats.maxHp),
      moves: Array.isArray(foo.moves) ? foo.moves.filter((id) => MOVES[id]).slice(-4) : movesFor(foo.speciesId, level),
    };
  };
  state.party = state.party.map(cleanFoos).filter(Boolean).slice(0, PARTY_MAX);
  state.party.forEach((foo) => { if (!foo.moves.length) foo.moves = movesFor(foo.speciesId, foo.level); });
  state.roost = state.roost.map(cleanFoos).filter(Boolean);
  // An old or broken save without a starter cannot be continued.
  if (!state.starterChosen || !state.party.length) return fresh;
  return state;
}

export function chooseStarter(state, speciesId) {
  if (state.starterChosen || !STARTERS.includes(speciesId)) return null;
  const foo = createFoos(speciesId, 5);
  state.party.push(foo);
  state.starterChosen = true;
  registerSeen(state, speciesId);
  registerCaught(state, speciesId);
  return foo;
}

export function registerSeen(state, speciesId) {
  if (!SPECIES[speciesId] || SPECIES[speciesId].journal === false) return false;
  if (!state.journal.seen.includes(speciesId)) {
    state.journal.seen.push(speciesId);
    return true;
  }
  return false;
}

export function registerCaught(state, speciesId) {
  if (!SPECIES[speciesId] || SPECIES[speciesId].journal === false) return false;
  registerSeen(state, speciesId);
  if (!state.journal.caught.includes(speciesId)) {
    state.journal.caught.push(speciesId);
    return true;
  }
  return false;
}

export function caughtCount(state) {
  return state.journal.caught.filter((id) => SPECIES[id] && SPECIES[id].journal !== false).length;
}

export function addCaughtFoo(state, foo) {
  if (!foo) return { where: 'none' };
  registerCaught(state, foo.speciesId);
  if (state.party.length < PARTY_MAX) {
    if (!foo.uid) foo.uid = makeUid();
    state.party.push(foo);
    return { where: 'party' };
  }
  if (!foo.uid) foo.uid = makeUid();
  state.roost.push(foo);
  return { where: 'roost' };
}

export function recordBattleWin(state, battle) {
  const rewards = battle.rewards || { xp: 0, coins: 0, levelUps: [], evolved: [] };
  state.coins += rewards.coins;
  state.defeated += battle.defeatedCount || 0;
  for (const evo of rewards.evolved) registerCaught(state, evo.speciesId);
  return rewards;
}

export function restParty(state, checkpointName, pos = null) {
  for (const foo of state.party) {
    foo.hp = statsOf(foo).maxHp;
  }
  if (checkpointName) {
    state.checkpoint = {
      map: state.map,
      name: checkpointName,
      x: pos?.x ?? state.x,
      y: pos?.y ?? state.y,
      facing: pos?.facing ?? state.facing,
    };
  }
}

export function blackout(state) {
  const lost = Math.min(state.coins, Math.max(10, Math.round(state.coins * 0.15)));
  state.coins -= lost;
  for (const foo of state.party) foo.hp = statsOf(foo).maxHp;
  return { coinsLost: lost };
}

export function buyItem(state, itemId) {
  const item = ITEMS[itemId];
  if (!item || state.coins < item.price) return false;
  state.coins -= item.price;
  state.items[itemId] = (state.items[itemId] || 0) + 1;
  return true;
}

export function partyToRoost(state, index) {
  if (state.party.length <= 1) return false;
  const foo = state.party[index];
  if (!foo) return false;
  state.party.splice(index, 1);
  state.roost.push(foo);
  return true;
}

export function roostToParty(state, index) {
  if (state.party.length >= PARTY_MAX) return false;
  const foo = state.roost[index];
  if (!foo) return false;
  state.roost.splice(index, 1);
  state.party.push(foo);
  return true;
}

export function wardenPosition(warden, state) {
  const beaten = Boolean(state.flags?.[warden.flag]);
  return beaten ? { x: warden.afterX, y: warden.afterY } : { x: warden.x, y: warden.y };
}

export function isWalkableTile(tile) {
  return !['#', '~', '^', 'h'].includes(tile);
}

export function speciesInOrder() {
  return SPECIES_ORDER.filter((id) => SPECIES[id] && SPECIES[id].journal !== false);
}

/* Keep save keys referenced here for tests without pulling in the DOM. */
export { SAVE_KEY };
