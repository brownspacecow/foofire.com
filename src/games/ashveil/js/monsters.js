/** Monster definitions: stats, resistances, behaviour and art palettes. */

export const MONSTERS = {
  husk: {
    id: 'husk',
    name: 'Ash Husk',
    kind: 'melee',
    hp: 36,
    dmg: [4, 8],
    speed: 58,
    radius: 15,
    height: 44,
    reach: 48,
    attackSpeed: 0.95,
    aggro: 420,
    xp: 16,
    resist: { physical: 0, fire: -20, shadow: 30 },
    palette: { body: '#4a4b42', trim: '#6b6a56', glow: '#9fd8b4', metal: '#3a3a33' },
    sprite: 'husk',
  },
  crawler: {
    id: 'crawler',
    name: 'Grave Crawler',
    kind: 'melee',
    hp: 26,
    dmg: [3, 6],
    speed: 122,
    radius: 13,
    height: 28,
    reach: 42,
    attackSpeed: 1.15,
    aggro: 460,
    xp: 15,
    resist: { physical: 5, fire: 0, shadow: 20 },
    palette: { body: '#3b3630', trim: '#6f5c47', glow: '#c8e29a', metal: '#2b2722' },
    sprite: 'crawler',
  },
  wretch: {
    id: 'wretch',
    name: 'Moor Wretch',
    kind: 'ranged',
    hp: 30,
    dmg: [5, 9],
    speed: 72,
    radius: 14,
    height: 40,
    reach: 300,
    attackSpeed: 0.7,
    aggro: 520,
    xp: 21,
    projectile: { speed: 330, type: 'physical', color: '#b8a06a', size: 5 },
    resist: { physical: 0, fire: 0, shadow: 15 },
    palette: { body: '#3f3a30', trim: '#7d6a4a', glow: '#e8c98a', metal: '#26221c' },
    sprite: 'wretch',
  },
  bloat: {
    id: 'bloat',
    name: 'Bloat',
    kind: 'exploder',
    hp: 48,
    dmg: [10, 16],
    speed: 78,
    radius: 18,
    height: 40,
    reach: 46,
    attackSpeed: 1,
    aggro: 440,
    xp: 24,
    resist: { physical: 25, fire: -35, shadow: 10 },
    palette: { body: '#4a423a', trim: '#75604a', glow: '#d0e07a', metal: '#2d2925' },
    sprite: 'bloat',
  },
  skeleton: {
    id: 'skeleton',
    name: 'Ossuary Skeleton',
    kind: 'melee',
    hp: 58,
    dmg: [6, 11],
    speed: 80,
    radius: 15,
    height: 46,
    reach: 52,
    attackSpeed: 1,
    aggro: 460,
    xp: 27,
    resist: { physical: 25, fire: -10, shadow: 50 },
    palette: { body: '#b2ab94', trim: '#8a826e', glow: '#7fe0c8', metal: '#4d483c' },
    sprite: 'skeleton',
  },
  ghoul: {
    id: 'ghoul',
    name: 'Ghoul',
    kind: 'melee',
    hp: 72,
    dmg: [8, 14],
    speed: 92,
    radius: 16,
    height: 42,
    reach: 50,
    attackSpeed: 1.05,
    aggro: 500,
    xp: 32,
    resist: { physical: 10, fire: 0, shadow: 25 },
    palette: { body: '#5a5a48', trim: '#8b7c5c', glow: '#c6f08c', metal: '#33332a' },
    sprite: 'ghoul',
  },
  warlock: {
    id: 'warlock',
    name: 'Pale Warlock',
    kind: 'caster',
    hp: 50,
    dmg: [9, 15],
    speed: 66,
    radius: 15,
    height: 46,
    reach: 320,
    attackSpeed: 0.55,
    aggro: 560,
    xp: 38,
    projectile: { speed: 240, type: 'shadow', color: '#b07bff', size: 7 },
    resist: { physical: 10, fire: 0, shadow: 60 },
    palette: { body: '#3a3348', trim: '#6b5a86', glow: '#b07bff', metal: '#241f2e' },
    sprite: 'warlock',
  },
  marrow: {
    id: 'marrow',
    name: 'Marrow, the Kneeling King',
    kind: 'boss',
    hp: 760,
    dmg: [9, 15],
    speed: 60,
    radius: 34,
    height: 96,
    reach: 92,
    attackSpeed: 0.75,
    aggro: 900,
    xp: 900,
    resist: { physical: 15, fire: 15, shadow: 55 },
    palette: { body: '#4d3f57', trim: '#b9a86e', glow: '#c07bff', metal: '#2a2230' },
    sprite: 'marrow',
  },
};

export const ELITE_MODS = [
  {
    id: 'champion',
    name: 'Champion',
    color: '#ffcf6a',
    apply: (monster) => {
      monster.maxHp = Math.round(monster.maxHp * 1.9);
      monster.hp = monster.maxHp;
      monster.damageMin = Math.round(monster.damageMin * 1.3);
      monster.damageMax = Math.round(monster.damageMax * 1.3);
      monster.scale = 1.22;
    },
  },
  {
    id: 'frenzied',
    name: 'Frenzied',
    color: '#ff7d5c',
    apply: (monster) => {
      monster.speed *= 1.45;
      monster.attackSpeed *= 1.35;
    },
  },
  {
    id: 'warded',
    name: 'Warded',
    color: '#7fc8ff',
    apply: (monster) => {
      monster.resist = { ...monster.resist };
      for (const key of Object.keys(monster.resist)) monster.resist[key] += 35;
    },
  },
  {
    id: 'vampiric',
    name: 'Vampiric',
    color: '#ff6fa5',
    apply: (monster) => {
      monster.leech = 0.35;
    },
  },
];

export function getMonster(id) {
  return MONSTERS[id] || MONSTERS.husk;
}

const PREFIXES = ['Grim', 'Ashen', 'Bleeding', 'Hollow', 'Cursed', 'Sallow', 'Rotten'];

export function eliteName(def, rng) {
  const mod = rng.pick(ELITE_MODS);
  return { mod, name: `${rng.pick(PREFIXES)} ${def.name}` };
}
