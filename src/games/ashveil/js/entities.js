/**
 * Simulation: the player's click-to-move body, monster AI (including the boss),
 * projectiles, ground effects, loot and particles. Rendering lives in render.js.
 */

import { audio } from './audio.js?v=256c47d420';
import { getMonster, ELITE_MODS } from './monsters.js?v=3dd1fd66cc';
import {
  TILE,
  T,
  isWalkable,
  tileAt,
  findPath,
  lineOfSight,
  pixelToTile,
  tileCenter,
} from './world.js?v=13decac731';
import { clamp, dist, angleTo, approachAngle, TAU, RNG } from './util.js?v=2f0a4b2956';

const rng = new RNG('ashveil-entities');
let entityId = 0;

/* ------------------------------------------------------------------ */
/* Construction                                                        */
/* ------------------------------------------------------------------ */

export function createPlayer(hero, cls) {
  return {
    id: 0,
    team: 'player',
    x: 0,
    y: 0,
    radius: cls.stats.radius,
    height: 62,
    facing: -Math.PI / 2,
    speed: cls.stats.speed,
    path: [],
    pathT: 0,
    targetId: 0,
    attackCd: 0,
    swingT: 0,
    swingDir: 0,
    castT: 0,
    hurtT: 0,
    moving: false,
    stepT: 0,
    invulnUntil: 0,
    potionCd: 0,
    dead: false,
    bobPhase: 0,
    aimAngle: 0,
    level: hero.level,
  };
}

export function createMonster(game, typeId, x, y, opts = {}) {
  const def = getMonster(typeId);
  const level = opts.level || game.zone.level || 1;
  const scaling = 1 + Math.max(0, level - 1) * 0.15;
  const monster = {
    id: (entityId += 1),
    team: 'enemy',
    type: def.id,
    def,
    sprite: def.sprite,
    kind: def.kind,
    name: def.name,
    x,
    y,
    homeX: x,
    homeY: y,
    radius: def.radius,
    height: def.height,
    maxHp: Math.round(def.hp * scaling),
    hp: 0,
    damageMin: Math.round(def.dmg[0] * (1 + Math.max(0, level - 1) * 0.13)),
    damageMax: Math.round(def.dmg[1] * (1 + Math.max(0, level - 1) * 0.13)),
    speed: def.speed,
    reach: def.reach,
    attackSpeed: def.attackSpeed,
    aggro: def.aggro,
    xp: Math.round(def.xp * scaling),
    resist: { ...def.resist },
    state: 'idle',
    path: [],
    pathT: rng.range(0, 0.4),
    attackCd: rng.range(0.2, 0.9),
    windup: 0,
    facing: rng.range(0, TAU),
    hurtT: 0,
    dead: false,
    deathT: 0,
    scale: 1,
    elite: false,
    mods: [],
    slowUntil: 0,
    vulnUntil: 0,
    stunUntil: 0,
    poison: null,
    burn: null,
    leech: 0,
    fuse: 0,
    enraged: false,
    bossCd: null,
    minion: false,
    summoned: false,
    wanderT: rng.range(1, 4),
    alertT: 0,
  };
  monster.hp = monster.maxHp;

  if (opts.elite && def.kind !== 'boss') {
    monster.elite = true;
    const mod = rng.pick(ELITE_MODS);
    monster.mods.push(mod.id);
    mod.apply(monster);
    monster.colorMod = mod.color;
    monster.name = `${mod.name} ${def.name}`;
    monster.xp = Math.round(monster.xp * 2.2);
  }

  if (def.kind === 'boss') {
    monster.bossCd = { slam: 3.4, wail: 5.6, summon: 9 };
    monster.maxHp = Math.round(def.hp * (1 + Math.max(0, level - 1) * 0.06));
    monster.hp = monster.maxHp;
  }
  return monster;
}

export function createMinion(game, opts) {
  const def = getMonster(opts.type || 'skeleton');
  const level = game.hero.level;
  const rank = opts.level || 1;
  const minion = {
    id: (entityId += 1),
    team: 'ally',
    type: def.id,
    def,
    sprite: def.sprite,
    kind: 'melee',
    name: opts.name || 'Risen Bones',
    x: opts.x,
    y: opts.y,
    radius: def.radius,
    height: def.height,
    maxHp: Math.round((36 + level * 9) * (0.8 + rank * 0.22)),
    hp: 0,
    damageMin: Math.round((6 + level * 2) * (0.8 + rank * 0.24)),
    damageMax: Math.round((10 + level * 3) * (0.8 + rank * 0.24)),
    speed: 104,
    reach: 50,
    attackSpeed: 1.1,
    aggro: 520,
    xp: 0,
    resist: {},
    state: 'guard',
    path: [],
    pathT: 0,
    attackCd: rng.range(0, 0.4),
    windup: 0,
    facing: 0,
    hurtT: 0,
    dead: false,
    deathT: 0,
    scale: 1,
    elite: false,
    mods: [],
    slowUntil: 0,
    vulnUntil: 0,
    stunUntil: 0,
    poison: null,
    minion: true,
    expires: game.time + (opts.duration || 20),
    bobPhase: rng.range(0, TAU),
  };
  minion.hp = minion.maxHp;
  return minion;
}

export function createLootDrop(x, y, payload) {
  return {
    x,
    y,
    item: payload.item || null,
    gold: payload.gold || 0,
    potion: payload.potion || null,
    t: rng.range(0, TAU),
    age: 0,
    picked: false,
  };
}

/* ------------------------------------------------------------------ */
/* Movement helpers                                                    */
/* ------------------------------------------------------------------ */

function blockedAt(game, entity, x, y) {
  const zone = game.zone;
  const r = entity.radius * 0.58;
  const samples = [
    [0, 0],
    [-r, 0],
    [r, 0],
    [0, -r],
    [0, r],
  ];
  for (const [ox, oy] of samples) {
    const tx = Math.floor((x + ox) / TILE);
    const ty = Math.floor((y + oy) / TILE);
    if (!isWalkable(zone, tx, ty)) return true;
  }
  for (const prop of zone.props) {
    if (!prop.solid) continue;
    const minDist = prop.radius + entity.radius * 0.55;
    if (Math.abs(prop.x - x) > minDist || Math.abs(prop.y - y) > minDist) continue;
    if (Math.hypot(prop.x - x, prop.y - y) < minDist) return true;
  }
  return false;
}

export function moveEntity(game, entity, dx, dy) {
  if (!dx && !dy) return false;
  let moved = false;
  const nx = entity.x + dx;
  if (!blockedAt(game, entity, nx, entity.y)) {
    entity.x = nx;
    moved = true;
  }
  const ny = entity.y + dy;
  if (!blockedAt(game, entity, entity.x, ny)) {
    entity.y = ny;
    moved = true;
  }
  return moved;
}

function separateMonsters(game, dt) {
  const list = game.monsters;
  for (let i = 0; i < list.length; i += 1) {
    const a = list[i];
    if (a.dead) continue;
    for (let j = i + 1; j < list.length; j += 1) {
      const b = list[j];
      if (b.dead) continue;
      const min = (a.radius + b.radius) * 0.82;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < min) {
        const push = ((min - d) / d) * 0.5;
        const ax = a.x - dx * push;
        const ay = a.y - dy * push;
        const bx = b.x + dx * push;
        const by = b.y + dy * push;
        if (!blockedAt(game, a, ax, ay)) {
          a.x = ax;
          a.y = ay;
        }
        if (!blockedAt(game, b, bx, by)) {
          b.x = bx;
          b.y = by;
        }
      }
    }
  }
}

/** Follow a tile path. Returns true when the path is finished or blocked. */
function followPath(game, entity, dt, speed) {
  if (!entity.path || !entity.path.length) return true;
  const node = entity.path[0];
  const target = tileCenter(node.x, node.y);
  const d = dist(entity.x, entity.y, target.x, target.y);
  if (d < 7) {
    entity.path.shift();
    if (!entity.path.length) return true;
  }
  const goal = entity.path[0];
  const aim = tileCenter(goal.x, goal.y);
  const ang = angleTo(entity.x, entity.y, aim.x, aim.y);
  const step = speed * dt;
  const moved = moveEntity(game, entity, Math.cos(ang) * Math.min(step, d + 4), Math.sin(ang) * Math.min(step, d + 4));
  entity.facing = approachAngle(entity.facing, ang, dt * 12);
  if (!moved) {
    // Re-route around the obstruction next decision tick.
    entity.path = [];
    return true;
  }
  return false;
}

export function freeSpotNear(game, x, y, radius = 40) {
  if (!blockedAt(game, game.player, x, y)) return { x, y };
  for (let i = 0; i < 24; i += 1) {
    const a = rng.range(0, TAU);
    const r = radius + rng.range(10, 90);
    const nx = x + Math.cos(a) * r;
    const ny = y + Math.sin(a) * r;
    if (!blockedAt(game, game.player, nx, ny)) return { x: nx, y: ny };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Player                                                              */
/* ------------------------------------------------------------------ */

export function updatePlayer(game, dt) {
  const player = game.player;
  const hero = game.hero;
  const cls = game.cls;

  if (hero.hp <= 0 && !player.dead) {
    player.dead = true;
    game.onPlayerDeath();
  }
  if (player.dead) return;

  player.attackCd = Math.max(0, player.attackCd - dt);
  player.swingT = Math.max(0, player.swingT - dt * 6);
  player.castT = Math.max(0, player.castT - dt * 5);
  player.hurtT = Math.max(0, player.hurtT - dt * 4);
  player.potionCd = Math.max(0, player.potionCd - dt);
  player.speed = cls.stats.speed * (1 + (game.hero.stats.moveSpeed || 0) / 100);

  // Regeneration.
  const manaRegen = 1.6 + (hero.stats.manaRegen || 0) + hero.level * 0.12;
  hero.mana = Math.min(hero.maxMana, hero.mana + manaRegen * dt);
  hero.hp = Math.min(hero.maxHp, hero.hp + (0.3 + hero.level * 0.08) * dt);

  // Aura effects follow the player.
  for (const effect of game.effects) {
    if (effect.follow) {
      effect.x = player.x;
      effect.y = player.y;
    }
  }

  // Ember Charge movement.
  if (game.charge) {
    const charge = game.charge;
    charge.t += dt;
    const k = clamp(charge.t / charge.dur, 0, 1);
    const nx = charge.x0 + (charge.x1 - charge.x0) * k;
    const ny = charge.y0 + (charge.y1 - charge.y0) * k;
    if (!blockedAt(game, player, nx, ny)) {
      player.x = nx;
      player.y = ny;
    } else {
      charge.t = charge.dur;
    }
    player.facing = angleTo(charge.x0, charge.y0, charge.x1, charge.y1);
    player.invulnUntil = Math.max(player.invulnUntil, game.time + 0.1);
    for (const monster of game.monsters) {
      if (monster.dead || charge.hit.has(monster.id)) continue;
      if (dist(player.x, player.y, monster.x, monster.y) < 62 + monster.radius) {
        charge.hit.add(monster.id);
        game.dealDamage(monster, rng.range(charge.min, charge.max), 'fire', { crit: false, knock: 60 });
        emitParticles(game, {
          x: monster.x,
          y: monster.y,
          count: 8,
          color: '#ff9a4a',
          type: 'ember',
          speed: 120,
          life: 0.5,
        });
      }
    }
    if (k >= 1) {
      game.charge = null;
      emitParticles(game, {
        x: player.x,
        y: player.y,
        count: 14,
        color: '#ffb066',
        type: 'ember',
        speed: 160,
        life: 0.7,
      });
    }
    return;
  }

  const target = game.monsters.find((m) => m.id === player.targetId && !m.dead);
  if (player.targetId && !target) player.targetId = 0;

  let attacking = false;
  if (target) {
    const d = dist(player.x, player.y, target.x, target.y);
    const desired = attackReach(game);
    player.aimAngle = angleTo(player.x, player.y, target.x, target.y);
    if (d <= desired + target.radius) {
      player.path = [];
      player.facing = player.aimAngle;
      if (player.attackCd <= 0) performBasicAttack(game, target);
      attacking = true;
    } else if (player.attackCd <= 0.15 || !player.path.length) {
      player.pathT -= dt;
      if (player.pathT <= 0) {
        player.pathT = 0.28;
        const path = findPath(game.zone, player.x, player.y, target.x, target.y);
        if (path) player.path = path;
      }
    }
  }

  if (!attacking) {
    if (player.path.length) {
      const done = followPath(game, player, dt, player.speed);
      player.moving = !done;
      if (done) player.path = [];
      if (player.moving) {
        player.stepT -= dt;
        if (player.stepT <= 0) {
          player.stepT = 0.3;
          audio.play('step');
          emitParticles(game, {
            x: player.x + rng.range(-6, 6),
            y: player.y + 6,
            count: 1,
            color: game.zone.kind === 'outdoor' ? '#5d6652' : '#6a6157',
            type: 'dust',
            speed: 18,
            life: 0.5,
            size: 4,
          });
        }
      }
    } else {
      player.moving = false;
    }
  }

  // Direction toward cursor when standing still.
  if (!player.moving && !target) {
    player.facing = approachAngle(player.facing, player.aimAngle, dt * 14);
  }

  game.markExplored();
  game.playerLightRadius = 430 + (hero.stats.light || 0) * 0.6;
}

function attackReach(game) {
  const attack = game.cls.attack;
  return attack.kind === 'melee' ? attack.reach : Math.min(attack.reach, 360);
}

function performBasicAttack(game, target) {
  const player = game.player;
  const hero = game.hero;
  const cls = game.cls;
  const stats = hero.stats;
  const wMin = stats.minDmg || cls.stats.damage[0];
  const wMax = stats.maxDmg || cls.stats.damage[1];
  const levelScale = 1 + (hero.level - 1) * 0.08;
  const min = (wMin + hero.flatDamage) * (1 + stats.dmgPct / 100) * levelScale;
  const max = (wMax + hero.flatDamage) * (1 + stats.dmgPct / 100) * levelScale;
  const aps = (stats.attackSpeed || cls.stats.attackSpeed) * (1 + stats.atkSpeed / 100);
  player.attackCd = 1 / Math.max(0.45, aps);
  player.swingT = 1;
  player.swingDir = player.facing;
  player.castT = cls.attack.kind === 'projectile' ? 1 : 0;

  if (cls.attack.kind === 'melee') {
    audio.play('swing');
    game.swings.push({ x: player.x, y: player.y, angle: player.facing, t: 0, dur: 0.22, arc: cls.attack.arc, color: cls.color });
    const arc = cls.attack.arc;
    let hitAny = false;
    for (const monster of game.monsters) {
      if (monster.dead) continue;
      const d = dist(player.x, player.y, monster.x, monster.y);
      if (d > cls.attack.reach + monster.radius) continue;
      const a = angleTo(player.x, player.y, monster.x, monster.y);
      const diff = Math.abs(((a - player.facing + Math.PI * 3) % TAU) - Math.PI);
      if (diff > arc / 2) continue;
      hitAny = true;
      game.dealDamage(monster, rng.range(min, max), 'physical', {
        fire: stats.fireDmg,
        shadow: stats.shadowDmg,
        leech: stats.leech,
        knock: 34,
      });
    }
    if (!hitAny) {
      const ahead = { x: player.x + Math.cos(player.facing) * 50, y: player.y + Math.sin(player.facing) * 50 };
      emitParticles(game, { x: ahead.x, y: ahead.y, count: 3, color: '#b9a98c', type: 'dust', speed: 40, life: 0.3 });
    }
  } else {
    audio.play(cls.attack.projectile === 'arrow' ? 'arrow' : 'bone');
    game.spawnProjectile({
      x: player.x + Math.cos(player.facing) * 22,
      y: player.y + Math.sin(player.facing) * 22,
      angle: player.facing,
      speed: cls.attack.speed,
      damage: { min, max },
      fire: stats.fireDmg,
      shadow: stats.shadowDmg,
      leech: stats.leech,
      type: 'physical',
      radius: 7,
      color: cls.attack.projectile === 'arrow' ? '#e6ddc4' : '#dfe9e0',
      sprite: cls.attack.projectile,
      pierce: cls.attack.pierce || 0,
      life: 0.85,
    });
    player.facing = angleTo(player.x, player.y, target.x, target.y);
  }
}

export function usePotion(game, kind) {
  const hero = game.hero;
  const player = game.player;
  if (player.potionCd > 0 || player.dead) return false;
  const count = kind === 'health' ? hero.potions.health : hero.potions.mana;
  if (count <= 0) {
    game.flash(kind === 'health' ? 'No healing draughts left.' : 'No ether draughts left.');
    audio.play('deny');
    return false;
  }
  if (kind === 'health') {
    if (hero.hp >= hero.maxHp) return false;
    hero.potions.health -= 1;
    hero.hp = Math.min(hero.maxHp, hero.hp + 70 + hero.level * 14);
    emitParticles(game, { x: player.x, y: player.y, count: 16, color: '#7fe0a0', type: 'spark', speed: 70, life: 0.8, gravity: -30 });
  } else {
    if (hero.mana >= hero.maxMana) return false;
    hero.potions.mana -= 1;
    hero.mana = Math.min(hero.maxMana, hero.mana + 40 + hero.level * 5);
    emitParticles(game, { x: player.x, y: player.y, count: 16, color: '#7fa8ff', type: 'spark', speed: 70, life: 0.8, gravity: -30 });
  }
  player.potionCd = 0.65;
  audio.play('potion');
  return true;
}

/* ------------------------------------------------------------------ */
/* Monsters                                                            */
/* ------------------------------------------------------------------ */

export function updateMonsters(game, dt) {
  const player = game.player;
  const now = game.time;

  for (const monster of game.monsters) {
    if (monster.dead) {
      monster.deathT += dt;
      continue;
    }
    monster.hurtT = Math.max(0, monster.hurtT - dt * 4);
    monster.attackCd -= dt;
    if (monster.windup > 0) {
      monster.windup -= dt;
      if (monster.windup <= 0) strikeMonster(game, monster);
      if (monster.kind !== 'boss') continue;
    }

    const slowed = monster.slowUntil > now ? 0.55 : 1;
    const stunned = monster.stunUntil > now;
    if (stunned) {
      emitParticles(game, {
        x: monster.x + rng.range(-10, 10),
        y: monster.y - monster.height * 0.7,
        count: 1,
        color: '#ffd68a',
        type: 'spark',
        speed: 20,
        life: 0.4,
      });
      continue;
    }

    // Damage over time.
    if (monster.poison && monster.poison.until > now) {
      monster.dotT = (monster.dotT || 0) + dt;
      if (monster.dotT >= 0.5) {
        monster.dotT = 0;
        game.dealDamage(monster, monster.poison.dps, 'shadow', { silent: true, dot: true });
      }
    }

    const d = dist(monster.x, monster.y, player.x, player.y);
    const canSee = d < monster.aggro && lineOfSight(game.zone, monster.x, monster.y, player.x, player.y);

    if (monster.kind === 'boss') {
      updateBoss(game, monster, dt, d);
      continue;
    }

    if (monster.team === 'ally') {
      updateAlly(game, monster, dt);
      continue;
    }

    if (canSee || monster.state === 'chase' || monster.alertT > 0) {
      if (d < 700) {
        monster.state = 'chase';
        monster.alertT = 2.2;
      }
    }
    monster.alertT = Math.max(0, monster.alertT - dt);

    if (monster.state === 'chase' && !player.dead) {
      monster.facing = approachAngle(monster.facing, angleTo(monster.x, monster.y, player.x, player.y), dt * 9);
      const reach = monster.kind === 'exploder' ? 54 : monster.reach;
      if (monster.kind === 'exploder' && d < 64) {
        monster.fuse += dt;
        if (monster.fuse > 0.7) {
          explodeMonster(game, monster);
          continue;
        }
      } else if (d > reach * 0.86) {
        monster.pathT -= dt;
        if (monster.pathT <= 0) {
          monster.pathT = 0.35 + rng.range(0, 0.2);
          const path = findPath(game.zone, monster.x, monster.y, player.x, player.y);
          if (path) monster.path = path.slice(0, 26);
        }
        followPath(game, monster, dt, monster.speed * slowed);
      } else if (monster.attackCd <= 0 && monster.kind !== 'exploder') {
        monster.windup = monster.kind === 'melee' ? 0.3 : 0.45;
        monster.attackCd = 1 / monster.attackSpeed + 0.15;
      }
    } else {
      // Idle drift around the spawn point.
      monster.state = 'idle';
      monster.wanderT -= dt;
      if (monster.wanderT <= 0 && !monster.path.length) {
        monster.wanderT = rng.range(2.5, 6);
        const homeTx = Math.floor(monster.homeX / TILE);
        const homeTy = Math.floor(monster.homeY / TILE);
        const tx = homeTx + rng.int(-3, 3);
        const ty = homeTy + rng.int(-3, 3);
        if (isWalkable(game.zone, tx, ty)) {
          const path = findPath(game.zone, monster.x, monster.y, tx * TILE + TILE / 2, ty * TILE + TILE / 2);
          if (path) monster.path = path;
        }
      }
      if (monster.path.length) followPath(game, monster, dt, monster.speed * 0.45 * slowed);
    }
  }

  // Summoned allies.
  for (const minion of game.minions) {
    minion.hurtT = Math.max(0, minion.hurtT - dt * 4);
    if (minion.dead) {
      minion.deathT += dt;
      continue;
    }
    minion.attackCd -= dt;
    if (minion.stunUntil > game.time) continue;
    updateAlly(game, minion, dt);
  }
  for (let i = game.minions.length - 1; i >= 0; i -= 1) {
    const minion = game.minions[i];
    if (minion.dead && minion.deathT > 1.1) game.minions.splice(i, 1);
  }

  separateMonsters(game, dt);

  // Clean up the dead once their fall has played.
  for (let i = game.monsters.length - 1; i >= 0; i -= 1) {
    const monster = game.monsters[i];
    if (monster.dead && monster.deathT > 1.1) game.monsters.splice(i, 1);
  }
}

function strikeMonster(game, monster) {
  const player = game.player;
  const d = dist(monster.x, monster.y, player.x, player.y);
  const reach = monster.kind === 'melee' || monster.kind === 'boss' ? monster.reach + player.radius : 620;
  monster.attackAnim = 1;
  if (d > reach) return;

  if (monster.kind === 'melee' || monster.kind === 'boss') {
    audio.playAt('hit', d, clamp((monster.x - player.x) / 600, -0.9, 0.9));
    emitParticles(game, {
      x: (monster.x + player.x) / 2,
      y: (monster.y + player.y) / 2 - 20,
      count: 7,
      color: '#b8473f',
      type: 'blood',
      speed: 130,
      life: 0.5,
      gravity: 240,
    });
    game.damagePlayer(rng.range(monster.damageMin, monster.damageMax), 'physical');
  } else if (monster.kind === 'ranged' || monster.kind === 'caster') {
    const proj = monster.def.projectile;
    audio.playAt(monster.kind === 'caster' ? 'castShadow' : 'arrow', d, clamp((monster.x - player.x) / 600, -0.9, 0.9));
    game.spawnProjectile({
      x: monster.x,
      y: monster.y - 24,
      angle: angleTo(monster.x, monster.y, player.x, player.y),
      speed: proj.speed,
      damage: { min: monster.damageMin, max: monster.damageMax },
      type: proj.type,
      radius: proj.size + 2,
      color: proj.color,
      sprite: monster.kind === 'caster' ? 'shadowBolt' : 'arrow',
      team: 'enemy',
      pierce: 0,
      life: 2.4,
    });
  }
}

function explodeMonster(game, monster) {
  monster.dead = true;
  monster.deathT = 0;
  audio.play('explode');
  game.shake(10);
  const d = dist(monster.x, monster.y, game.player.x, game.player.y);
  if (d < 120) game.damagePlayer(rng.range(monster.damageMin, monster.damageMax) * 1.4, 'fire');
  emitParticles(game, {
    x: monster.x,
    y: monster.y - 10,
    count: 30,
    color: '#a8c25a',
    type: 'smoke',
    speed: 200,
    life: 1.1,
    size: 8,
  });
  emitParticles(game, {
    x: monster.x,
    y: monster.y - 10,
    count: 20,
    color: '#e8d06a',
    type: 'ember',
    speed: 260,
    life: 0.8,
  });
  game.onMonsterKilled(monster);
}

function updateAlly(game, minion, dt) {
  const now = game.time;
  if (now > minion.expires) {
    minion.dead = true;
    minion.deathT = 0.6;
    emitParticles(game, {
      x: minion.x,
      y: minion.y - 20,
      count: 12,
      color: '#9ad8c0',
      type: 'soul',
      speed: 50,
      life: 1,
      gravity: -50,
    });
    return;
  }
  if (minion.windup > 0) {
    minion.windup -= dt;
    if (minion.windup <= 0) {
      const target = game.monsters.find((m) => m.id === minion.targetId && !m.dead);
      if (target) {
        const d = dist(minion.x, minion.y, target.x, target.y);
        if (d < minion.reach + target.radius + 10) {
          game.dealDamage(target, rng.range(minion.damageMin, minion.damageMax), 'physical', { knock: 20 });
          audio.play('bone');
        }
      }
    }
    return;
  }
  let target = game.monsters.find((m) => m.id === minion.targetId && !m.dead);
  if (!target || dist(minion.x, minion.y, target.x, target.y) > 620) {
    let best = null;
    let bestD = Infinity;
    for (const monster of game.monsters) {
      if (monster.dead) continue;
      const d = dist(minion.x, minion.y, monster.x, monster.y);
      if (d < 420 && d < bestD) {
        best = monster;
        bestD = d;
      }
    }
    target = best;
    minion.targetId = target ? target.id : 0;
  }
  if (target) {
    const d = dist(minion.x, minion.y, target.x, target.y);
    minion.facing = approachAngle(minion.facing, angleTo(minion.x, minion.y, target.x, target.y), dt * 10);
    if (d > minion.reach + target.radius * 0.8) {
      minion.pathT -= dt;
      if (minion.pathT <= 0) {
        minion.pathT = 0.4;
        const path = findPath(game.zone, minion.x, minion.y, target.x, target.y);
        if (path) minion.path = path.slice(0, 14);
      }
      followPath(game, minion, dt, minion.speed);
    } else if (minion.attackCd <= 0) {
      minion.windup = 0.28;
      minion.attackCd = 1 / minion.attackSpeed;
    }
  } else {
    const d = dist(minion.x, minion.y, game.player.x, game.player.y);
    if (d > 90) {
      minion.pathT -= dt;
      if (minion.pathT <= 0) {
        minion.pathT = 0.5;
        const path = findPath(game.zone, minion.x, minion.y, game.player.x, game.player.y);
        if (path) minion.path = path.slice(0, 12);
      }
      followPath(game, minion, dt, minion.speed);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Boss                                                                */
/* ------------------------------------------------------------------ */

function updateBoss(game, boss, dt, d) {
  const player = game.player;
  const now = game.time;
  boss.bossCd.slam -= dt;
  boss.bossCd.wail -= dt;
  boss.bossCd.summon -= dt;

  if (!boss.enraged && boss.hp / boss.maxHp < 0.35) {
    boss.enraged = true;
    boss.speed *= 1.25;
    boss.attackSpeed *= 1.3;
    game.flash('Marrow rises. The choir screams.', '#ffb0e0');
    game.shake(14);
    audio.play('boss');
  }

  boss.facing = approachAngle(boss.facing, angleTo(boss.x, boss.y, player.x, player.y), dt * 5);

  if (boss.windup > 0) {
    boss.windup -= dt;
    if (boss.windup <= 0) {
      if (d < boss.reach + player.radius + 20) {
        game.damagePlayer(rng.range(boss.damageMin, boss.damageMax), 'shadow');
        emitParticles(game, { x: player.x, y: player.y - 20, count: 14, color: '#b06bff', type: 'soul', speed: 120, life: 0.7 });
      }
      audio.play('hit');
    }
    return;
  }

  if (d > 120) {
    boss.pathT -= dt;
    if (boss.pathT <= 0) {
      boss.pathT = 0.45;
      const path = findPath(game.zone, boss.x, boss.y, player.x, player.y);
      if (path) boss.path = path.slice(0, 16);
    }
    followPath(game, boss, dt, boss.speed);
  }

  if (boss.bossCd.slam <= 0 && d < 420) {
    boss.bossCd.slam = 5.5;
    const tx = player.x;
    const ty = player.y;
    // 1.4s + 130 radius: escaping needs 147px, i.e. ~0.72s of running with a
    // 205-speed hero, which leaves a real human a reaction window. At the old
    // 1.05s / 145 it was mathematically undodgeable for anyone but a bot.
    game.telegraphs.push({
      x: tx,
      y: ty,
      radius: 130,
      t: 0,
      duration: 1.4,
      color: '#c07bff',
      onDone: () => {
        game.areaDamagePlayer(tx, ty, 130, boss.damageMin, boss.damageMax + 3, 'shadow');
        emitParticles(game, { x: tx, y: ty, count: 26, color: '#a86bff', type: 'soul', speed: 160, life: 0.9 });
        game.shake(11);
        audio.play('explode');
      },
    });
    boss.attackAnim = 1;
  }

  if (boss.bossCd.wail <= 0 && d < 620) {
    boss.bossCd.wail = 6.4;
    const base = angleTo(boss.x, boss.y, player.x, player.y);
    for (let i = -3; i <= 3; i += 1) {
      game.spawnProjectile({
        x: boss.x,
        y: boss.y - 30,
        angle: base + i * 0.13,
        speed: 260,
        damage: { min: boss.damageMin, max: boss.damageMax },
        type: 'shadow',
        radius: 10,
        color: '#c07bff',
        sprite: 'shadowBolt',
        team: 'enemy',
        pierce: 0,
        life: 2.6,
      });
    }
    audio.play('castShadow');
    game.flash('The choir wails.', '#c9a6ff');
    boss.attackAnim = 1;
  }

  if (boss.bossCd.summon <= 0 && boss.hp < boss.maxHp * 0.95) {
    boss.bossCd.summon = 20;
    const types = ['skeleton', 'ghoul', 'warlock'];
    for (let i = 0; i < 3; i += 1) {
      const a = rng.range(0, TAU);
      const spot = freeSpotNear(game, boss.x + Math.cos(a) * 120, boss.y + Math.sin(a) * 120, 10);
      if (!spot) continue;
      const add = createMonster(game, rng.pick(types), spot.x, spot.y, { level: Math.min(game.zone.level, game.hero.level + 1) });
      add.summoned = true;
      add.alertT = 3;
      add.state = 'chase';
      game.monsters.push(add);
      emitParticles(game, { x: spot.x, y: spot.y, count: 16, color: '#b06bff', type: 'soul', speed: 60, life: 0.9 });
    }
    audio.play('cast');
    game.flash('The kneeling king calls his court.');
    boss.attackAnim = 1;
  }

  if (d < boss.reach + player.radius && boss.attackCd <= 0) {
    boss.windup = 0.4;
    boss.attackCd = 1 / boss.attackSpeed + 0.3;
  }
}

/* ------------------------------------------------------------------ */
/* Projectiles                                                         */
/* ------------------------------------------------------------------ */

export function updateProjectiles(game, dt) {
  for (let i = game.projectiles.length - 1; i >= 0; i -= 1) {
    const p = game.projectiles[i];
    p.life -= dt;
    if (p.life <= 0) {
      game.projectiles.splice(i, 1);
      continue;
    }
    const steps = Math.max(1, Math.ceil((p.speed * dt) / 14));
    const stepDt = dt / steps;
    let removed = false;
    for (let s = 0; s < steps && !removed; s += 1) {
      p.x += Math.cos(p.angle) * p.speed * stepDt;
      p.y += Math.sin(p.angle) * p.speed * stepDt;

      const tx = Math.floor(p.x / TILE);
      const ty = Math.floor(p.y / TILE);
      const tile = tileAt(game.zone, tx, ty);
      if (tile === T.WALL || tile === T.VOID) {
        emitParticles(game, {
          x: p.x,
          y: p.y,
          count: 5,
          color: p.color,
          type: 'spark',
          speed: 90,
          life: 0.3,
        });
        game.projectiles.splice(i, 1);
        removed = true;
        break;
      }

      if (p.team === 'enemy') {
        const player = game.player;
        if (!player.dead && dist(p.x, p.y, player.x, player.y - 16) < p.radius + player.radius) {
          game.damagePlayer(rng.range(p.damage.min, p.damage.max), p.type);
          emitParticles(game, { x: p.x, y: p.y, count: 8, color: p.color, type: 'spark', speed: 100, life: 0.4 });
          game.projectiles.splice(i, 1);
          removed = true;
          break;
        }
        if (game.minions.some((m) => !m.dead && dist(p.x, p.y, m.x, m.y - 16) < p.radius + m.radius)) {
          game.projectiles.splice(i, 1);
          removed = true;
          break;
        }
        continue;
      }

      // Player projectiles can strike enemy minions... and enemies.
      for (const monster of game.monsters) {
        if (monster.dead) continue;
        if (p.hit && p.hit.has(monster.id)) continue;
        if (dist(p.x, p.y, monster.x, monster.y - monster.height * 0.42) > p.radius + monster.radius) continue;
        p.hit = p.hit || new Set();
        p.hit.add(monster.id);
        game.dealDamage(monster, rng.range(p.damage.min, p.damage.max), p.type, {
          fire: p.fire,
          shadow: p.shadow,
          leech: p.leech,
          crit: true,
          knock: 26,
        });
        emitParticles(game, { x: p.x, y: p.y, count: 6, color: p.color, type: 'spark', speed: 110, life: 0.35 });
        if (p.pierce > 0) {
          p.pierce -= 1;
          p.damage.min *= 0.8;
          p.damage.max *= 0.8;
        } else {
          game.projectiles.splice(i, 1);
          removed = true;
          break;
        }
      }
    }
  }
}

export function updateSwings(game, dt) {
  for (let i = game.swings.length - 1; i >= 0; i -= 1) {
    const swing = game.swings[i];
    swing.t += dt;
    if (swing.t >= swing.dur) game.swings.splice(i, 1);
  }
}

export function updateTelegraphs(game, dt) {
  for (let i = game.telegraphs.length - 1; i >= 0; i -= 1) {
    const tele = game.telegraphs[i];
    tele.t += dt;
    if (tele.t >= tele.duration) {
      tele.onDone();
      game.telegraphs.splice(i, 1);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Effects                                                             */
/* ------------------------------------------------------------------ */

export function updateEffects(game, dt) {
  for (let i = game.effects.length - 1; i >= 0; i -= 1) {
    const effect = game.effects[i];
    effect.t += dt;
    if (effect.t >= effect.duration) {
      game.effects.splice(i, 1);
      continue;
    }
    if (effect.kind === 'aura') {
      effect.tick -= dt;
      if (effect.tick <= 0) {
        effect.tick = effect.tickRate;
        for (const monster of game.monsters) {
          if (monster.dead) continue;
          if (dist(effect.x, effect.y, monster.x, monster.y) > effect.radius + monster.radius) continue;
          game.dealDamage(monster, rng.range(effect.min, effect.max), effect.type, { silent: true, dot: true });
          emitParticles(game, {
            x: monster.x,
            y: monster.y - monster.height * 0.5,
            count: 3,
            color: '#ff9a4a',
            type: 'ember',
            speed: 40,
            life: 0.5,
            gravity: -40,
          });
        }
      }
    } else if (effect.kind === 'curse') {
      effect.tick = (effect.tick || 0) - dt;
      if (effect.tick <= 0) {
        effect.tick = 0.5;
        for (const monster of game.monsters) {
          if (monster.dead) continue;
          if (dist(effect.x, effect.y, monster.x, monster.y) > effect.radius) continue;
          monster.slowUntil = Math.max(monster.slowUntil, game.time + 0.6);
          monster.vulnUntil = Math.max(monster.vulnUntil, game.time + 0.6);
        }
      }
    } else if (effect.kind === 'rain') {
      effect.tick -= dt;
      if (effect.tick <= 0 && effect.shots > 0) {
        effect.tick = effect.tickRate;
        effect.shots -= 1;
        const a = rng.range(0, TAU);
        const r = rng.range(0, effect.radius);
        const x = effect.x + Math.cos(a) * r;
        const y = effect.y + Math.sin(a) * r;
        game.effects.push({ kind: 'rainHit', x, y, radius: 42, duration: 0.3, t: 0, color: effect.color });
        game.areaDamage(x, y, 46, effect.min, effect.max, { type: effect.type });
        emitParticles(game, { x, y, count: 5, color: effect.color, type: 'spark', speed: 80, life: 0.3, gravity: 200 });
        audio.playAt('arrow', dist(x, y, game.player.x, game.player.y), clamp((x - game.player.x) / 600, -0.9, 0.9));
      }
    }
  }
}

export function updateParticles(game, dt) {
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      game.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    p.vx *= 1 - (p.drag || 1.2) * dt;
    p.vy *= 1 - (p.drag || 1.2) * dt;
    p.rot = (p.rot || 0) + (p.spin || 0) * dt;
  }
}

export function emitParticles(game, opts) {
  const {
    x,
    y,
    count = 6,
    color = '#ffffff',
    type = 'spark',
    speed = 100,
    life = 0.5,
    size = 3,
    gravity = 0,
    angle = null,
    spread = TAU,
    drag = 1.5,
  } = opts;
  for (let i = 0; i < count; i += 1) {
    if (game.particles.length > 520) break;
    const a = angle === null ? rng.range(0, TAU) : angle + rng.range(-spread / 2, spread / 2);
    const v = speed * rng.range(0.35, 1.15);
    game.particles.push({
      x: x + rng.range(-4, 4),
      y: y + rng.range(-4, 4),
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: life * rng.range(0.6, 1.2),
      maxLife: life,
      color,
      type,
      size: size * rng.range(0.6, 1.3),
      gravity,
      drag,
      rot: rng.range(0, TAU),
      spin: rng.range(-6, 6),
    });
  }
}

/* ------------------------------------------------------------------ */
/* Loot                                                                */
/* ------------------------------------------------------------------ */

export function updateLoot(game, dt) {
  for (const drop of game.loot) {
    drop.t += dt;
    drop.age += dt;
  }
}

export function pickupLoot(game, drop) {
  if (drop.item) {
    const added = game.hero.inventory.length < 40 && game.addItem(drop.item);
    if (!added) {
      game.flash('Your pack is full.');
      audio.play('deny');
      return false;
    }
    audio.play('loot');
    game.flash(`${drop.item.name}`, '#' + ({ common: 'cfc8b8', magic: '7793f0', rare: 'e6c766', unique: 'd8914e' }[drop.item.rarity] || 'ffffff'));
    emitParticles(game, { x: drop.x, y: drop.y - 16, count: 12, color: '#ffe6a8', type: 'spark', speed: 70, life: 0.6, gravity: -40 });
  } else if (drop.gold) {
    game.hero.gold += drop.gold;
    audio.play('gold');
    game.addText(drop.x, drop.y - 20, `+${drop.gold} gold`, '#f3cf72', 14);
  } else if (drop.potion) {
    game.hero.potions[drop.potion] += 1;
    audio.play('potion');
    game.addText(drop.x, drop.y - 20, `+${drop.potion === 'health' ? 'Healing' : 'Ether'} Draught`, '#9ad8c0', 13);
  }
  drop.picked = true;
  return true;
}
