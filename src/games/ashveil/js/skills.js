/**
 * Hero classes and their active skills. Skill casts receive the live Game
 * instance (see game.js) and the world-space aim point.
 */

import { audio } from './audio.js?v=256c47d420';
import { TILE } from './world.js?v=13decac731';
import { clamp } from './util.js?v=2f0a4b2956';

const ICON = {
  charge: '<path d="M4 18c4-1 6-3 8-6l4-4"/><path d="m16 4 4-1-1 4"/><path d="M3 21c5 0 7-2 10-6"/>',
  aura: '<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  slam: '<path d="m12 3 3 7h6l-5 4 2 7-6-4-6 4 2-7-5-4h6l3-7Z"/>',
  bloom: '<circle cx="12" cy="12" r="3"/><path d="M12 9V4M12 15v5M9 12H4M15 12h5M9.8 9.8 6 6M14.2 14.2 18 18M14.2 9.8 18 6M9.8 14.2 6 18"/>',
  wither: '<circle cx="12" cy="10" r="6"/><path d="M9 9h.1M15 9h.1M10 14l2 2 2-2M7 20h10"/>',
  sentinel: '<path d="M9 3h6l-1 4h-4L9 3Z"/><path d="M8 8h8v6l-4 3-4-3V8Z"/><path d="M12 17v4M8 21h8"/>',
  fan: '<path d="M4 20 20 6M4 20 20 12M4 20 20 20M4 20 12 4"/>',
  step: '<path d="M14 3c-4 2-6 6-6 10"/><path d="m4 17 4 4 3-4"/><path d="M13 6c4 2 5 7 3 12"/>',
  rain: '<path d="M6 3v10M12 6v10M18 3v10"/><path d="m4 17 2 4 2-4M10 20l2 4 2-4M16 17l2 4 2-4"/>',
};

export const CLASSES = [
  {
    id: 'emberknight',
    name: 'Emberknight',
    epithet: 'Sworn to the Ninth Watch',
    color: '#e8a45c',
    blurb:
      'The last torch-bearer of a watch that never stood down. Heavy steel, heavier oaths, and a fire that answers when called.',
    crest: 'shield',
    stats: { hp: 158, mana: 52, damage: [6, 11], attackSpeed: 1.02, crit: 5, radius: 17, speed: 205 },
    attack: { kind: 'melee', name: 'Cleave', reach: 78, arc: 1.5 },
    skills: [
      {
        id: 'embercharge',
        name: 'Ember Charge',
        icon: ICON.charge,
        cost: 9,
        cooldown: 6,
        maxRank: 5,
        desc: (rank) =>
          `Lunge through the dark, burning everything you pass for ${Math.round(16 + (rank - 1) * 7)}–${Math.round(
            24 + (rank - 1) * 10,
          )} fire damage. Cannot be struck mid-charge.`,
        cast(game, rank, aim) {
          const player = game.player;
          const dx = aim.x - player.x;
          const dy = aim.y - player.y;
          const len = Math.hypot(dx, dy) || 1;
          const distance = 210;
          const nx = dx / len;
          const ny = dy / len;
          game.charge = {
            x0: player.x,
            y0: player.y,
            x1: player.x + nx * distance,
            y1: player.y + ny * distance,
            t: 0,
            dur: 0.18,
            min: 16 + (rank - 1) * 7,
            max: 24 + (rank - 1) * 10,
            hit: new Set(),
          };
          audio.play('fire');
          game.shake(6);
        },
      },
      {
        id: 'cinderaura',
        name: 'Cinder Aura',
        icon: ICON.aura,
        cost: 15,
        cooldown: 12,
        maxRank: 5,
        desc: (rank) =>
          `Wreathe yourself in embers for 8s, burning nearby foes for ${(5 + (rank - 1) * 2.5).toFixed(
            1,
          )} fire damage every half second.`,
        cast(game, rank) {
          game.effects.push({
            kind: 'aura',
            follow: true,
            x: game.player.x,
            y: game.player.y,
            radius: 118,
            duration: 8,
            t: 0,
            tick: 0,
            tickRate: 0.5,
            min: 5 + (rank - 1) * 2.5,
            max: 6 + (rank - 1) * 2.5,
            type: 'fire',
            color: '#ff9a4a',
          });
          audio.play('fire');
          game.flash('Embers answer.');
        },
      },
      {
        id: 'earthsplitter',
        name: 'Earthsplitter',
        icon: ICON.slam,
        cost: 20,
        cooldown: 9,
        maxRank: 5,
        desc: (rank) =>
          `Slam the ground, dealing ${Math.round(24 + (rank - 1) * 11)}–${Math.round(
            34 + (rank - 1) * 15,
          )} physical damage in a 150 radius and stunning for 1.2s.`,
        cast(game, rank) {
          const px = game.player.x;
          const py = game.player.y;
          game.areaDamage(px, py, 150, 24 + (rank - 1) * 11, 34 + (rank - 1) * 15, {
            type: 'physical',
            stun: 1.2,
            knock: 90,
          });
          game.effects.push({
            kind: 'shockwave',
            x: px,
            y: py,
            radius: 150,
            duration: 0.55,
            t: 0,
            color: '#ffcf8a',
          });
          game.shake(12);
          audio.play('explode');
        },
      },
    ],
  },
  {
    id: 'bonecaller',
    name: 'Bonecaller',
    epithet: 'Keeper of the Ninth Name',
    color: '#9ad8c0',
    blurb:
      'A grave-clerk who learned that the dead can be filed, borrowed and occasionally returned. Bone remembers every grudge.',
    crest: 'skull',
    stats: { hp: 118, mana: 96, damage: [5, 9], attackSpeed: 1.0, crit: 6, radius: 16, speed: 198 },
    attack: { kind: 'projectile', name: 'Bone Shard', reach: 520, projectile: 'boneShard', speed: 640 },
    skills: [
      {
        id: 'gravebloom',
        name: 'Grave Bloom',
        icon: ICON.bloom,
        cost: 12,
        cooldown: 4,
        maxRank: 5,
        desc: (rank) =>
          `Burst the ground at the aim point for ${Math.round(15 + (rank - 1) * 7)}–${Math.round(
            23 + (rank - 1) * 10,
          )} shadow damage and poison the wounded for 4s.`,
        cast(game, rank, aim) {
          game.areaDamage(aim.x, aim.y, 95, 15 + (rank - 1) * 7, 23 + (rank - 1) * 10, {
            type: 'shadow',
            poison: 3 + rank,
            poisonDuration: 4,
          });
          game.effects.push({
            kind: 'bloom',
            x: aim.x,
            y: aim.y,
            radius: 95,
            duration: 0.6,
            t: 0,
            color: '#9be0c4',
          });
          game.shake(4);
          audio.play('castShadow');
        },
      },
      {
        id: 'wither',
        name: 'Wither',
        icon: ICON.wither,
        cost: 18,
        cooldown: 10,
        maxRank: 5,
        desc: (rank) =>
          `Curse an area for ${6 + rank}s. Cursed foes move ${Math.round(
            35 + rank * 3,
          )}% slower and take 25% more damage from every source.`,
        cast(game, rank, aim) {
          game.effects.push({
            kind: 'curse',
            x: aim.x,
            y: aim.y,
            radius: 130,
            duration: 6 + rank,
            t: 0,
            slow: 0.34 + rank * 0.03,
            vuln: 0.25,
            color: '#8f6fd8',
          });
          game.monsters.forEach((monster) => {
            if (Math.hypot(monster.x - aim.x, monster.y - aim.y) < 130) {
              monster.slowUntil = Math.max(monster.slowUntil || 0, game.time + 6 + rank);
              monster.vulnUntil = Math.max(monster.vulnUntil || 0, game.time + 6 + rank);
            }
          });
          audio.play('castShadow');
          game.flash('Wither.');
        },
      },
      {
        id: 'bonesentinel',
        name: 'Bone Sentinel',
        icon: ICON.sentinel,
        cost: 30,
        cooldown: 18,
        maxRank: 5,
        desc: (rank) =>
          `Raise a skeletal sentinel for ${18 + rank * 2}s. It fights for you, and it remembers being asked.`,
        cast(game, rank, aim) {
          const spot = game.freeSpotNear(aim.x, aim.y, 40) || { x: game.player.x, y: game.player.y };
          game.summonMinion({
            type: 'skeleton',
            x: spot.x,
            y: spot.y,
            duration: 18 + rank * 2,
            level: rank,
            name: rank >= 4 ? 'Bone Sentinel' : 'Risen Bones',
          });
          game.effects.push({
            kind: 'bloom',
            x: spot.x,
            y: spot.y,
            radius: 70,
            duration: 0.7,
            t: 0,
            color: '#d8f0d0',
          });
          audio.play('bone');
        },
      },
    ],
  },
  {
    id: 'gloomrunner',
    name: 'Gloomrunner',
    epithet: 'The Arrow That Waits',
    color: '#8fb6e8',
    blurb:
      'A ridge-walker who trades in distances. Fires three arrows where one will do, and is gone before the first lands.',
    crest: 'bow',
    stats: { hp: 126, mana: 74, damage: [5, 9], attackSpeed: 1.15, crit: 8, radius: 16, speed: 216 },
    attack: { kind: 'projectile', name: 'Piercing Bolt', reach: 560, projectile: 'arrow', speed: 780, pierce: 1 },
    skills: [
      {
        id: 'fanknives',
        name: 'Fan of Knives',
        icon: ICON.fan,
        cost: 9,
        cooldown: 4,
        maxRank: 5,
        desc: (rank) =>
          `Throw five blades in a wide arc, each for ${Math.round(9 + (rank - 1) * 4)}–${Math.round(
            14 + (rank - 1) * 6,
          )} physical damage.`,
        cast(game, rank, aim) {
          const base = Math.atan2(aim.y - game.player.y, aim.x - game.player.x);
          for (let i = -2; i <= 2; i += 1) {
            const a = base + i * 0.17;
            game.spawnProjectile({
              x: game.player.x,
              y: game.player.y,
              angle: a,
              speed: 700,
              damage: { min: 9 + (rank - 1) * 4, max: 14 + (rank - 1) * 6 },
              type: 'physical',
              radius: 6,
              color: '#dfe8f5',
              sprite: 'knife',
              pierce: 0,
              life: 0.75,
            });
          }
          audio.play('swing');
        },
      },
      {
        id: 'shadowstep',
        name: 'Shadowstep',
        icon: ICON.step,
        cost: 11,
        cooldown: 6,
        maxRank: 5,
        desc: (rank) =>
          `Step through shadow up to 240 units. Leaves a burst that deals ${Math.round(
            12 + (rank - 1) * 6,
          )}–${Math.round(18 + (rank - 1) * 8)} shadow damage where you arrive.`,
        cast(game, rank, aim) {
          const player = game.player;
          const dx = aim.x - player.x;
          const dy = aim.y - player.y;
          const len = Math.hypot(dx, dy) || 1;
          const travel = Math.min(240, len);
          const target = game.freeSpotNear(player.x + (dx / len) * travel, player.y + (dy / len) * travel, 0);
          if (!target) return false;
          game.effects.push({
            kind: 'bloom',
            x: player.x,
            y: player.y,
            radius: 50,
            duration: 0.4,
            t: 0,
            color: '#6d7bb8',
          });
          player.x = target.x;
          player.y = target.y;
          player.invulnUntil = game.time + 0.45;
          game.areaDamage(target.x, target.y, 80, 12 + (rank - 1) * 6, 18 + (rank - 1) * 8, {
            type: 'shadow',
            knock: 40,
          });
          game.effects.push({
            kind: 'bloom',
            x: target.x,
            y: target.y,
            radius: 80,
            duration: 0.45,
            t: 0,
            color: '#8a9be0',
          });
          audio.play('teleport');
          game.cameraKick(4);
          return true;
        },
      },
      {
        id: 'rainofcinders',
        name: 'Rain of Cinders',
        icon: ICON.rain,
        cost: 24,
        cooldown: 12,
        maxRank: 5,
        desc: (rank) =>
          `Call down eight volleys on the aim point. Each strikes for ${Math.round(
            8 + (rank - 1) * 4,
          )}–${Math.round(12 + (rank - 1) * 6)} damage in a small area.`,
        cast(game, rank, aim) {
          game.effects.push({
            kind: 'rain',
            x: aim.x,
            y: aim.y,
            radius: 104,
            duration: 2.6,
            t: 0,
            tick: 0,
            tickRate: 0.31,
            shots: 8,
            min: 8 + (rank - 1) * 4,
            max: 12 + (rank - 1) * 6,
            color: '#ffb27a',
            type: 'physical',
          });
          audio.play('arrow');
          setTimeout(() => audio.play('arrow'), 120);
        },
      },
    ],
  },
];

export const CLASS_BY_ID = new Map(CLASSES.map((entry) => [entry.id, entry]));

export const POTION_HEAL = 55;
export const POTION_MANA = 40;

export function classSkillList(cls) {
  return cls.skills.map((skill) => ({ ...skill, cost: skill.cost, cooldown: skill.cooldown }));
}

export function skillRank(hero, skillId) {
  return hero.skills[skillId] || 0;
}

export function skillDamage(skill, rank) {
  return { rank: clamp(rank, 1, 5) };
}
