/**
 * Loot: base items, magic/rare/unique affixes, tooltip descriptions and
 * stat aggregation. Everything is procedural, Diablo-style.
 */

import { RNG, clamp } from './util.js?v=2f0a4b2956';

export const RARITY = {
  common: { key: 'common', label: 'Common', color: '#cfc8b8', weight: 14, affixes: [0, 0] },
  magic: { key: 'magic', label: 'Magic', color: '#7793f0', weight: 56, affixes: [1, 2] },
  rare: { key: 'rare', label: 'Rare', color: '#e6c766', weight: 26, affixes: [3, 4] },
  unique: { key: 'unique', label: 'Unique', color: '#d8914e', weight: 4, affixes: [0, 0] },
};

export const SLOTS = ['weapon', 'armor', 'helm', 'ring'];

export const SLOT_LABELS = {
  weapon: 'Weapon',
  armor: 'Armour',
  helm: 'Helm',
  ring: 'Ring',
};

export const ICONS = {
  sword: '<path d="M18.5 3.5 20 5l-9.6 9.6-1.4-1.4L18.5 3.5Z"/><path d="m8 15 1 1-4.5 4.5-1-1L8 15Z"/><path d="m5.5 11.5 2 2"/><path d="m12.5 18.5 2 2"/>',
  axe: '<path d="M4 20 15 8"/><path d="M13 4c3-1 6 0 7 2 1 2 0 5-2 7l-6-6c0-1 .4-2.4 1-3Z"/><path d="M9 10l5 5"/>',
  bow: '<path d="M6 21C4 14 6 6 14 3c-2 4-2 9 2 14"/><path d="M6 21 20 4"/><path d="M8 17l2-2"/><path d="M11 13l2-2"/>',
  staff: '<path d="M8 21 16 9"/><circle cx="16.8" cy="7.2" r="3.1"/><path d="M6 18l3 2"/>',
  wand: '<path d="M6 20 16 9"/><path d="m14 4 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z"/>',
  dagger: '<path d="M12 2 16 9l-4 7-4-7 4-7Z"/><path d="M7 16h10"/><path d="M12 16v5"/>',
  armor: '<path d="M8 3 12 5l4-2 5 3-2 5-2-1v11H7V10L5 11 3 6l5-3Z"/><path d="M12 5v16"/>',
  helm: '<path d="M4 13a8 8 0 0 1 16 0v7h-4v-6h-3v6H7v-6H4v-1Z"/><path d="M12 5v8"/>',
  ring: '<circle cx="12" cy="14" r="6"/><path d="m10 8 2-5 2 5"/>',
};

export const BASES = [
  // Weapons
  { id: 'weathered_blade', name: 'Weathered Blade', slot: 'weapon', icon: 'sword', minDmg: 5, maxDmg: 9, speed: 1.25, req: 1, tier: 1 },
  { id: 'short_sword', name: 'Short Sword', slot: 'weapon', icon: 'sword', minDmg: 7, maxDmg: 12, speed: 1.15, req: 2, tier: 1 },
  { id: 'grave_hatchet', name: 'Grave Hatchet', slot: 'weapon', icon: 'axe', minDmg: 9, maxDmg: 15, speed: 1.05, req: 3, tier: 2 },
  { id: 'ash_dagger', name: 'Ash Dagger', slot: 'weapon', icon: 'dagger', minDmg: 6, maxDmg: 11, speed: 1.4, req: 2, tier: 2 },
  { id: 'bone_wand', name: 'Bone Wand', slot: 'weapon', icon: 'wand', minDmg: 7, maxDmg: 13, speed: 1.15, req: 2, tier: 2 },
  { id: 'hunting_bow', name: 'Hunting Bow', slot: 'weapon', icon: 'bow', minDmg: 7, maxDmg: 12, speed: 1.1, req: 2, tier: 2 },
  { id: 'broad_sword', name: 'Broad Sword', slot: 'weapon', icon: 'sword', minDmg: 11, maxDmg: 18, speed: 0.95, req: 4, tier: 3 },
  { id: 'long_bow', name: 'Long Bow', slot: 'weapon', icon: 'bow', minDmg: 10, maxDmg: 16, speed: 1.05, req: 4, tier: 3 },
  { id: 'grave_staff', name: 'Grave Staff', slot: 'weapon', icon: 'staff', minDmg: 12, maxDmg: 20, speed: 0.86, req: 5, tier: 4 },
  { id: 'war_cleaver', name: 'War Cleaver', slot: 'weapon', icon: 'axe', minDmg: 15, maxDmg: 25, speed: 0.86, req: 6, tier: 4 },
  // Armour
  { id: 'padded_vest', name: 'Padded Vest', slot: 'armor', icon: 'armor', armor: 8, req: 1, tier: 1 },
  { id: 'bone_harness', name: 'Bone Harness', slot: 'armor', icon: 'armor', armor: 16, req: 3, tier: 2 },
  { id: 'chain_mail', name: 'Chain Mail', slot: 'armor', icon: 'armor', armor: 26, req: 5, tier: 3 },
  { id: 'grave_plate', name: 'Grave Plate', slot: 'armor', icon: 'armor', armor: 38, req: 7, tier: 4 },
  // Helms
  { id: 'leather_cap', name: 'Leather Cap', slot: 'helm', icon: 'helm', armor: 4, req: 1, tier: 1 },
  { id: 'iron_helm', name: 'Iron Helm', slot: 'helm', icon: 'helm', armor: 10, req: 3, tier: 2 },
  { id: 'bone_crown', name: 'Bone Crown', slot: 'helm', icon: 'helm', armor: 16, req: 6, tier: 3 },
  // Rings
  { id: 'copper_ring', name: 'Copper Ring', slot: 'ring', icon: 'ring', req: 1, tier: 1 },
  { id: 'silver_ring', name: 'Silver Ring', slot: 'ring', icon: 'ring', req: 4, tier: 2 },
  { id: 'obsidian_ring', name: 'Obsidian Ring', slot: 'ring', icon: 'ring', req: 7, tier: 3 },
];

const BASE_BY_ID = new Map(BASES.map((base) => [base.id, base]));

/** Affix definitions. `value` scales a little with item level. */
const AFFIXES = [
  { id: 'cruel', kind: 'prefix', name: 'Cruel', stat: 'dmgPct', min: 6, max: 14, growth: 0.05, slots: ['weapon', 'ring'], fmt: (v) => `+${v}% Damage` },
  { id: 'fervent', kind: 'prefix', name: 'Fervent', stat: 'atkSpeed', min: 4, max: 9, growth: 0.02, slots: ['weapon', 'ring'], fmt: (v) => `+${v}% Attack Speed` },
  { id: 'vital', kind: 'prefix', name: 'Vital', stat: 'maxHp', min: 8, max: 18, growth: 0.14, slots: ['armor', 'helm', 'ring'], fmt: (v) => `+${v} Life` },
  { id: 'arcane', kind: 'prefix', name: 'Arcane', stat: 'maxMana', min: 6, max: 14, growth: 0.12, slots: ['armor', 'helm', 'ring'], fmt: (v) => `+${v} Mana` },
  { id: 'ember', kind: 'prefix', name: 'Ember', stat: 'fireDmg', min: 2, max: 5, growth: 0.16, slots: ['weapon', 'ring'], fmt: (v) => `+${v} Fire Damage` },
  { id: 'umbral', kind: 'prefix', name: 'Umbral', stat: 'shadowDmg', min: 2, max: 5, growth: 0.16, slots: ['weapon', 'ring'], fmt: (v) => `+${v} Shadow Damage` },
  { id: 'keen', kind: 'prefix', name: 'Keen', stat: 'crit', min: 3, max: 6, growth: 0.02, slots: ['weapon', 'ring'], fmt: (v) => `+${v}% Critical Strike` },
  { id: 'warded', kind: 'prefix', name: 'Warded', stat: 'armor', min: 5, max: 13, growth: 0.14, slots: ['armor', 'helm'], fmt: (v) => `+${v} Armour` },
  { id: 'swift', kind: 'prefix', name: 'Swift', stat: 'moveSpeed', min: 3, max: 6, growth: 0.012, slots: ['armor', 'helm', 'ring'], fmt: (v) => `+${v}% Movement Speed` },
  { id: 'gleaming', kind: 'prefix', name: 'Gleaming', stat: 'light', min: 28, max: 55, growth: 0.02, slots: ['helm', 'ring'], fmt: (v) => `+${v} Light Radius` },
  { id: 'leeching', kind: 'prefix', name: 'Thirsting', stat: 'leech', min: 2, max: 4, growth: 0.02, slots: ['weapon', 'ring'], fmt: (v) => `${v}% Life Steal` },
  { id: 'sage', kind: 'prefix', name: 'Sage', stat: 'manaRegen', min: 1, max: 2, growth: 0.05, slots: ['ring', 'helm'], fmt: (v) => `+${v} Mana per second` },
  { id: 'wolf', kind: 'suffix', name: 'of the Wolf', stat: 'moveSpeed', min: 4, max: 8, growth: 0.012, slots: ['armor', 'helm', 'ring'], fmt: (v) => `+${v}% Movement Speed` },
  { id: 'embers', kind: 'suffix', name: 'of Embers', stat: 'resistFire', min: 6, max: 13, growth: 0.03, slots: ['armor', 'helm', 'ring'], fmt: (v) => `+${v}% Fire Resistance` },
  { id: 'grave', kind: 'suffix', name: 'of the Grave', stat: 'resistShadow', min: 6, max: 13, growth: 0.03, slots: ['armor', 'helm', 'ring'], fmt: (v) => `+${v}% Shadow Resistance` },
  { id: 'vigor', kind: 'suffix', name: 'of Vigor', stat: 'maxHp', min: 10, max: 22, growth: 0.14, slots: ['armor', 'helm', 'ring', 'weapon'], fmt: (v) => `+${v} Life` },
  { id: 'insight', kind: 'suffix', name: 'of Insight', stat: 'maxMana', min: 8, max: 18, growth: 0.12, slots: ['armor', 'helm', 'ring', 'weapon'], fmt: (v) => `+${v} Mana` },
  { id: 'ruin', kind: 'suffix', name: 'of Ruin', stat: 'dmgPct', min: 8, max: 15, growth: 0.05, slots: ['weapon'], fmt: (v) => `+${v}% Damage` },
  { id: 'owl', kind: 'suffix', name: 'of the Owl', stat: 'crit', min: 3, max: 7, growth: 0.02, slots: ['weapon', 'ring'], fmt: (v) => `+${v}% Critical Strike` },
  { id: 'warding', kind: 'suffix', name: 'of Warding', stat: 'resistAll', min: 4, max: 8, growth: 0.025, slots: ['armor', 'helm', 'ring'], fmt: (v) => `+${v}% All Resistances` },
  { id: 'choir', kind: 'suffix', name: 'of the Choir', stat: 'shadowDmg', min: 3, max: 7, growth: 0.16, slots: ['weapon'], fmt: (v) => `+${v} Shadow Damage` },
];

const AFFIX_BY_ID = new Map(AFFIXES.map((affix) => [affix.id, affix]));

export const UNIQUES = [
  {
    id: 'emberfall',
    name: 'Emberfall',
    baseId: 'broad_sword',
    flavor: 'The last torch of the Ninth Watch, quenched in something that was not water.',
    affixes: [
      { stat: 'dmgPct', value: 32, text: '+32% Damage' },
      { stat: 'fireDmg', value: 12, text: '+12 Fire Damage' },
      { stat: 'crit', value: 8, text: '+8% Critical Strike' },
    ],
  },
  {
    id: 'widows_band',
    name: "The Widow's Band",
    baseId: 'silver_ring',
    flavor: 'She wore it to the wedding. She wore it after.',
    affixes: [
      { stat: 'leech', value: 6, text: '6% Life Steal' },
      { stat: 'maxHp', value: 28, text: '+28 Life' },
      { stat: 'resistShadow', value: 18, text: '+18% Shadow Resistance' },
    ],
  },
  {
    id: 'crown_of_ash',
    name: 'Crown of Ash',
    baseId: 'bone_crown',
    flavor: 'The ash never settles on the brow of a king.',
    affixes: [
      { stat: 'light', value: 120, text: '+120 Light Radius' },
      { stat: 'resistAll', value: 14, text: '+14% All Resistances' },
      { stat: 'maxMana', value: 25, text: '+25 Mana' },
    ],
  },
  {
    id: 'mourning_shroud',
    name: 'Mourning Shroud',
    baseId: 'bone_harness',
    flavor: 'Woven from the veils of six sisters who did not come back.',
    affixes: [
      { stat: 'maxHp', value: 48, text: '+48 Life' },
      { stat: 'armor', value: 24, text: '+24 Armour' },
      { stat: 'moveSpeed', value: 9, text: '+9% Movement Speed' },
    ],
  },
  {
    id: 'gravewhisper',
    name: 'Gravewhisper',
    baseId: 'grave_staff',
    flavor: 'It remembers every name spoken over a grave. It repeats them at night.',
    affixes: [
      { stat: 'shadowDmg', value: 18, text: '+18 Shadow Damage' },
      { stat: 'maxMana', value: 34, text: '+34 Mana' },
      { stat: 'manaRegen', value: 2.5, text: '+2.5 Mana per second' },
    ],
  },
  {
    id: 'thorn_of_the_choir',
    name: 'Thorn of the Choir',
    baseId: 'ash_dagger',
    flavor: 'Every hymn needs a knife to keep time.',
    affixes: [
      { stat: 'atkSpeed', value: 18, text: '+18% Attack Speed' },
      { stat: 'crit', value: 12, text: '+12% Critical Strike' },
      { stat: 'leech', value: 4, text: '4% Life Steal' },
    ],
  },
];

const RARE_FIRST = ['Grim', 'Ash', 'Bone', 'Mourn', 'Dusk', 'Grave', 'Cinder', 'Hollow', 'Sable', 'Pale', 'Rue', 'Thorn'];
const RARE_SECOND = ['oak', 'fang', 'wake', 'veil', 'song', 'brand', 'shroud', 'throne', 'spire', 'coil', 'bite', 'writ'];

let uidCounter = 0;
const nextUid = () => {
  uidCounter += 1;
  return `it_${Date.now().toString(36)}_${uidCounter}`;
};

export function rollRarity(rng, ilvl) {
  const entries = [
    { value: 'common', weight: 16 },
    { value: 'magic', weight: 56 },
    { value: 'rare', weight: 26 },
    { value: 'unique', weight: ilvl >= 5 ? 5 : 1 },
  ];
  return rng.weighted(entries);
}

function pickBase(rng, ilvl, slot) {
  const pool = BASES.filter((base) => (!slot || base.slot === slot) && base.req <= ilvl + 2);
  const fallback = BASES.filter((base) => !slot || base.slot === slot);
  const from = pool.length ? pool : fallback;
  // Higher tiers get rarer.
  const weighted = from.map((base) => ({
    value: base,
    weight: 1 / (1 + Math.max(0, base.tier - 1) * 1.5),
  }));
  return rng.weighted(weighted);
}

function rollAffixValue(rng, affix, ilvl) {
  const raw = rng.range(affix.min, affix.max) * (1 + Math.max(0, ilvl - 1) * affix.growth);
  const value = Math.round(raw * 10) / 10;
  return affix.stat === 'manaRegen' ? Math.round(value * 10) / 10 : Math.round(value);
}

function buildAffix(affix, value) {
  return {
    id: affix.id,
    kind: affix.kind,
    name: affix.name,
    stat: affix.stat,
    value,
    text: affix.fmt(value),
  };
}

export function createItem(rng, ilvl = 1, options = {}) {
  const level = clamp(Math.round(ilvl), 1, 12);
  const rarity = options.rarity || rollRarity(rng, level);

  if (rarity === 'unique') {
    const pool = UNIQUES.filter((entry) => (BASE_BY_ID.get(entry.baseId)?.req || 1) <= level + 3);
    const chosen = options.uniqueId
      ? UNIQUES.find((entry) => entry.id === options.uniqueId) || rng.pick(UNIQUES)
      : rng.pick(pool.length ? pool : UNIQUES);
    const base = BASE_BY_ID.get(chosen.baseId) || pickBase(rng, level);
    return finishItem({
      base,
      rarity: 'unique',
      level,
      name: chosen.name,
      affixes: chosen.affixes.map((entry) => ({ ...entry, kind: 'unique' })),
      flavor: chosen.flavor,
      uniqueId: chosen.id,
    });
  }

  const base = (options.baseId && BASE_BY_ID.get(options.baseId)) || pickBase(rng, level, options.slot);
  const range = RARITY[rarity].affixes;
  const count = rng.int(range[0], range[1]);
  const usedStats = new Set();
  const affixes = [];
  let prefix = null;
  let suffix = null;

  const eligible = AFFIXES.filter((affix) => affix.slots.includes(base.slot));
  const shuffled = rng.shuffle(eligible);
  for (const affix of shuffled) {
    if (affixes.length >= count) break;
    if (usedStats.has(affix.stat)) continue;
    usedStats.add(affix.stat);
    const built = buildAffix(affix, rollAffixValue(rng, affix, level));
    affixes.push(built);
    if (affix.kind === 'prefix' && !prefix) prefix = affix.name;
    if (affix.kind === 'suffix' && !suffix) suffix = affix.name;
  }

  let name = base.name;
  if (rarity === 'magic') {
    if (prefix && suffix) name = `${prefix} ${base.name} ${suffix}`;
    else if (prefix) name = `${prefix} ${base.name}`;
    else if (suffix) name = `${base.name} ${suffix}`;
  } else if (rarity === 'rare') {
    name = `${rng.pick(RARE_FIRST)}${rng.pick(RARE_SECOND)}`;
  }

  return finishItem({ base, rarity, level, name, affixes, flavor: null });
}

function finishItem({ base, rarity, level, name, affixes, flavor, uniqueId }) {
  const item = {
    uid: nextUid(),
    baseId: base.id,
    baseName: base.name,
    name,
    slot: base.slot,
    icon: base.icon,
    rarity,
    ilvl: level,
    reqLvl: clamp(base.req + Math.floor((level - 1) / 3), 1, 20),
    base,
    affixes,
    flavor: flavor || null,
    uniqueId: uniqueId || null,
  };
  item.stats = itemStats(item);
  item.value = sellValue(item);
  return item;
}

// Stats that equipment can provide, with neutral starting values.
const STAT_KEYS = [
  'minDmg',
  'maxDmg',
  'attackSpeed',
  'armor',
  'maxHp',
  'maxMana',
  'dmgPct',
  'atkSpeed',
  'fireDmg',
  'shadowDmg',
  'crit',
  'resistAll',
  'resistFire',
  'resistShadow',
  'moveSpeed',
  'light',
  'leech',
  'manaRegen',
];

export function emptyStats() {
  return {
    minDmg: 0,
    maxDmg: 0,
    attackSpeed: 0,
    armor: 0,
    maxHp: 0,
    maxMana: 0,
    dmgPct: 0,
    atkSpeed: 0,
    fireDmg: 0,
    shadowDmg: 0,
    crit: 0,
    resistAll: 0,
    resistFire: 0,
    resistShadow: 0,
    moveSpeed: 0,
    light: 0,
    leech: 0,
    manaRegen: 0,
  };
}

export function itemStats(item) {
  const stats = emptyStats();
  const base = item.base;
  if (base.minDmg) {
    stats.minDmg = base.minDmg;
    stats.maxDmg = base.maxDmg;
    stats.attackSpeed = base.speed;
  }
  if (base.armor) stats.armor = base.armor;
  for (const affix of item.affixes) {
    if (affix.stat in stats) stats[affix.stat] += affix.value;
  }
  return stats;
}

export function aggregateStats(equipped) {
  const total = emptyStats();
  for (const slot of SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    const stats = itemStats(item);
    if (slot === 'weapon') {
      total.minDmg = stats.minDmg;
      total.maxDmg = stats.maxDmg;
      total.attackSpeed = stats.attackSpeed;
    }
    for (const key of STAT_KEYS) {
      if (key === 'minDmg' || key === 'maxDmg' || key === 'attackSpeed') continue;
      total[key] += stats[key] || 0;
    }
  }
  return total;
}

export function dps(item) {
  if (!item || item.slot !== 'weapon') return 0;
  const stats = itemStats(item);
  const avg = (stats.minDmg + stats.maxDmg) / 2;
  return avg * stats.attackSpeed * (1 + stats.dmgPct / 100);
}

export function sellValue(item) {
  if (!item) return 0;
  const base = { common: 8, magic: 32, rare: 110, unique: 420 }[item.rarity] || 8;
  return Math.round(base + item.ilvl * 7 + (item.affixes.length || 0) * 9);
}

export function scoreItem(item) {
  if (!item) return 0;
  const s = itemStats(item);
  const weaponScore = item.slot === 'weapon' ? ((s.minDmg + s.maxDmg) / 2) * s.attackSpeed * (1 + s.dmgPct / 100) * 2.4 : 0;
  return (
    weaponScore +
    s.armor * 0.55 +
    s.maxHp * 0.85 +
    s.maxMana * 0.28 +
    (s.resistAll + s.resistFire + s.resistShadow) * 1.6 +
    s.crit * 1.1 +
    s.leech * 3.2 +
    s.fireDmg * 2.1 +
    s.shadowDmg * 2.1 +
    s.moveSpeed * 1.4 +
    s.atkSpeed * 1.4
  );
}

export function describeItem(item) {
  if (!item) return null;
  const rarity = RARITY[item.rarity];
  const stats = item.stats || itemStats(item);
  const typeWords = [];
  if (item.rarity !== 'common') typeWords.push(rarity.label);
  typeWords.push(SLOT_LABELS[item.slot]);
  const lines = [];
  if (item.slot === 'weapon') {
    lines.push({
      text: `${stats.minDmg}–${stats.maxDmg} Damage · ${stats.attackSpeed.toFixed(2)}/s`,
      cls: 'stat-base',
    });
    lines.push({ text: `${dps(item).toFixed(1)} damage per second`, cls: 'stat-muted' });
  } else if (stats.armor) {
    lines.push({ text: `${stats.armor} Armour`, cls: 'stat-base' });
  }
  for (const affix of item.affixes) {
    lines.push({ text: affix.text, cls: 'stat-affix' });
  }
  return {
    name: item.name,
    color: rarity.color,
    typeLine: typeWords.join(' '),
    lines,
    flavor: item.flavor,
    reqLvl: item.reqLvl,
    value: item.value,
    rarity: item.rarity,
  };
}

export function makeShopStock(level, seed = Date.now()) {
  const rng = new RNG(`${seed}-shop`);
  const stock = [];
  const slots = ['weapon', 'armor', 'helm', 'ring'];
  for (let i = 0; i < 6; i += 1) {
    const slot = slots[i % slots.length];
    const rarity = i < 2 ? 'magic' : rng.chance(0.25) ? 'rare' : 'magic';
    stock.push(createItem(rng, Math.max(1, level + rng.int(-1, 1)), { slot, rarity }));
  }
  return stock;
}

export { AFFIX_BY_ID };
