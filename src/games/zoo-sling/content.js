/* ------------------------------------------------------------------ *
 * Zoo Sling — content, tuning and save helpers
 * Everything a grown-up might want to balance lives here.
 * ------------------------------------------------------------------ */

export const GAME_ID = 'zoo-sling';
export const SAVE_KEY = 'zooSling.v1';

/* The canvas uses a world up to 600 units tall; width follows the screen. */
export const WORLD_HEIGHT = 600;

export const FOODS = {
  meat: { name: 'Meat', emoji: '🍖', color: '#c9563a' },
  fish: { name: 'Fish', emoji: '🐟', color: '#4ea9df' },
  clams: { name: 'Clams', emoji: '🦪', color: '#e6bfa8' },
  greens: { name: 'Greens', emoji: '🥬', color: '#58b957' },
  shrimp: { name: 'Shrimp', emoji: '🦐', color: '#ff9270' },
  melon: { name: 'Melon', emoji: '🍉', color: '#ff6373' },
  banana: { name: 'Banana', emoji: '🍌', color: '#ffd23f' },
  berries: { name: 'Berries', emoji: '🍇', color: '#6b5bd6' },
};

export const FLAVORS = {
  strawberry: {
    name: 'Strawberry',
    emoji: '🍓',
    color: '#ff7fa3',
    dark: '#a82d55',
    scoop: '#ff8fb0',
    light: '#ffe0e8',
  },
  chocolate: {
    name: 'Chocolate',
    emoji: '🍫',
    color: '#a96845',
    dark: '#55321f',
    scoop: '#8b5739',
    light: '#ecd2bd',
  },
  vanilla: {
    name: 'Vanilla',
    emoji: '🍦',
    color: '#ffe08a',
    dark: '#986a10',
    scoop: '#fff0c4',
    light: '#fff7df',
  },
};

export const FLAVOR_IDS = ['strawberry', 'chocolate', 'vanilla'];

/*
 * mouth / body / bubble are local coordinates for an animal facing right,
 * with its feet (or body centre for swimmers) at 0,0. The renderer flips
 * it left to face the slingshot, so collision uses the same numbers.
 */
export const ZONES = [
  {
    id: 'arctic',
    name: 'Arctic',
    icon: '❄️',
    foods: ['meat', 'fish', 'clams'],
    animals: [
      {
        type: 'penguin',
        name: 'Pippa',
        species: 'Penguin',
        food: 'meat',
        scale: 1.0,
        yShift: 0,
        mouth: [44, -73],
        body: { x: 0, y: -58, rx: 40, ry: 58 },
        bubble: [0, -140],
      },
      {
        type: 'polarBear',
        name: 'Barnaby',
        species: 'Polar Bear',
        food: 'fish',
        scale: 1.02,
        yShift: 4,
        mouth: [62, -94],
        body: { x: -2, y: -72, rx: 54, ry: 68 },
        bubble: [0, -184],
      },
      {
        type: 'walrus',
        name: 'Wally',
        species: 'Walrus',
        food: 'clams',
        scale: 0.96,
        yShift: 2,
        mouth: [64, -66],
        body: { x: 0, y: -50, rx: 62, ry: 46 },
        bubble: [0, -158],
      },
    ],
  },
  {
    id: 'aquatics',
    name: 'Aquatics',
    icon: '🐠',
    foods: ['fish', 'greens', 'shrimp'],
    animals: [
      {
        type: 'dolphin',
        name: 'Coral',
        species: 'Dolphin',
        food: 'fish',
        scale: 0.95,
        yShift: -112,
        mouth: [78, 2],
        body: { x: -8, y: 0, rx: 58, ry: 32 },
        bubble: [0, -62],
      },
      {
        type: 'turtle',
        name: 'Shelly',
        species: 'Sea Turtle',
        food: 'greens',
        scale: 0.98,
        yShift: -38,
        mouth: [64, -8],
        body: { x: -4, y: -2, rx: 54, ry: 38 },
        bubble: [0, -64],
      },
      {
        type: 'puffer',
        name: 'Puff',
        species: 'Pufferfish',
        food: 'shrimp',
        scale: 0.93,
        yShift: -128,
        mouth: [48, 8],
        body: { x: 0, y: 0, rx: 46, ry: 46 },
        bubble: [0, -74],
      },
    ],
  },
  {
    id: 'safari',
    name: 'Safari',
    icon: '🦁',
    foods: ['meat', 'greens', 'melon'],
    animals: [
      {
        type: 'lion',
        name: 'Leo',
        species: 'Lion',
        food: 'meat',
        scale: 0.96,
        yShift: 0,
        mouth: [58, -82],
        body: { x: -6, y: -68, rx: 54, ry: 60 },
        bubble: [0, -180],
      },
      {
        type: 'giraffe',
        name: 'Gigi',
        species: 'Giraffe',
        food: 'greens',
        scale: 0.95,
        yShift: 4,
        mouth: [80, -212],
        body: { x: -10, y: -128, rx: 42, ry: 100 },
        bubble: [6, -296],
      },
      {
        type: 'elephant',
        name: 'Ellie',
        species: 'Elephant',
        food: 'melon',
        scale: 1.0,
        yShift: 2,
        mouth: [66, -74],
        body: { x: -8, y: -70, rx: 58, ry: 64 },
        bubble: [0, -172],
      },
    ],
  },
  {
    id: 'jungle',
    name: 'Jungle',
    icon: '🌴',
    foods: ['meat', 'banana', 'berries'],
    animals: [
      {
        type: 'tiger',
        name: 'Raja',
        species: 'Tiger',
        food: 'meat',
        scale: 0.98,
        yShift: 0,
        mouth: [58, -80],
        body: { x: -8, y: -62, rx: 54, ry: 54 },
        bubble: [0, -166],
      },
      {
        type: 'monkey',
        name: 'Mango',
        species: 'Monkey',
        food: 'banana',
        scale: 0.95,
        yShift: 4,
        mouth: [44, -86],
        body: { x: 0, y: -50, rx: 36, ry: 44 },
        bubble: [0, -166],
      },
      {
        type: 'toucan',
        name: 'Toco',
        species: 'Toucan',
        food: 'berries',
        scale: 0.96,
        yShift: 0,
        mouth: [64, -76],
        body: { x: 0, y: -52, rx: 32, ry: 42 },
        bubble: [4, -142],
      },
    ],
  },
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((zone) => [zone.id, zone]));

export const CUSTOMER_LOOKS = [
  { hair: 'pigtails', skin: '#f3c19c', shirt: '#ff6b8b', pants: '#3f6fd8', hairColor: '#5a3423' },
  { hair: 'cap', skin: '#8d5a3b', shirt: '#37b7c9', pants: '#f4a63a', hairColor: '#1f1c1c', capColor: '#ffd93d' },
  { hair: 'curly', skin: '#f1b58a', shirt: '#ffd93d', pants: '#7c4dcc', hairColor: '#a45a2a' },
  { hair: 'bun', skin: '#f7d3b5', shirt: '#7bd06b', pants: '#35405b', hairColor: '#2c2320' },
  { hair: 'short', skin: '#c98e63', shirt: '#ff9a5a', pants: '#2f7f8f', hairColor: '#2a1c16' },
];

/* Customer facing right locally: mouth sits at the front of the face. */
export const CUSTOMER_MOUTH = { x: 23, y: -116 };

export const UPGRADES = [
  {
    id: 'power',
    name: 'Power Bands',
    icon: '💪',
    blurb: 'Stiffer rubber bands launch every snack and scoop harder.',
    max: 4,
    costs: [30, 60, 100, 150],
    effect: (level) => `+${level * 8}% launch strength`,
  },
  {
    id: 'snacks',
    name: 'Snack Pack',
    icon: '🎒',
    blurb: 'Carry one more snack on every zoo visit.',
    max: 4,
    costs: [25, 50, 85, 125],
    effect: (level) => `+${level} snack${level === 1 ? '' : 's'} each visit`,
  },
  {
    id: 'aim',
    name: 'Aim Guide',
    icon: '🎯',
    blurb: 'The dotted aim line reaches farther toward the landing spot.',
    max: 4,
    costs: [20, 45, 75, 110],
    effect: (level) => `${Math.round(Math.min(1, 0.5 + level * 0.15) * 100)}% dotted guide`,
  },
  {
    id: 'mouth',
    name: 'Big Mouth',
    icon: '😮',
    blurb: 'Bigger mouths catch snacks and ice cream for both animals and customers.',
    max: 4,
    costs: [30, 65, 105, 155],
    effect: (level) => `+${level * 15}% catch size`,
  },
  {
    id: 'clock',
    name: 'Bonus Clock',
    icon: '⏱️',
    blurb: 'More time in every ice-cream bonus round.',
    max: 4,
    costs: [35, 70, 110, 160],
    effect: (level) => `+${level * 5} bonus seconds`,
  },
  {
    id: 'tip',
    name: 'Golden Scoop',
    icon: '🥇',
    blurb: 'More coins from zoo snacks and bigger ice-cream tips.',
    max: 4,
    costs: [40, 80, 130, 190],
    effect: (level) => `+${level * 20}% coins`,
  },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((upgrade) => [upgrade.id, upgrade]));

export const BASE_SNACKS = 5;
export const BASE_BONUS_SECONDS = 28;
export const FEED_BASE_COINS = 12;
export const SERVE_BASE_COINS = 14;
export const MAX_PULL = 118;
export const LAUNCH_K = 7.3;
export const GRAVITY = 760;
export const MIN_PULL = 16;

export function createDefaultSave() {
  return {
    coins: 0,
    totalEarned: 0,
    upgrades: Object.fromEntries(UPGRADES.map((upgrade) => [upgrade.id, 0])),
    bestStars: Object.fromEntries(ZONES.map((zone) => [zone.id, 0])),
    meta: {
      bonusAppearances: 0,
      tutorialSeen: false,
    },
  };
}

const toWhole = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : fallback;
};

export function normalizeSave(raw) {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;

  base.coins = toWhole(raw.coins);
  base.totalEarned = Math.max(base.coins, toWhole(raw.totalEarned));

  if (raw.upgrades && typeof raw.upgrades === 'object') {
    for (const upgrade of UPGRADES) {
      base.upgrades[upgrade.id] = Math.min(upgrade.max, toWhole(raw.upgrades[upgrade.id]));
    }
  }

  if (raw.bestStars && typeof raw.bestStars === 'object') {
    for (const zone of ZONES) {
      base.bestStars[zone.id] = Math.min(3, toWhole(raw.bestStars[zone.id]));
    }
  }

  if (raw.meta && typeof raw.meta === 'object') {
    base.meta.bonusAppearances = Math.max(0, toWhole(raw.meta.bonusAppearances));
    base.meta.tutorialSeen = Boolean(raw.meta.tutorialSeen);
  }

  return base;
}

export function upgradeCost(save, id) {
  const upgrade = UPGRADE_BY_ID[id];
  if (!upgrade) return null;
  const level = save?.upgrades?.[id] ?? 0;
  if (level >= upgrade.max) return null;
  return upgrade.costs[level];
}

export function hasAffordableUpgrade(save) {
  return UPGRADES.some((upgrade) => {
    const cost = upgradeCost(save, upgrade.id);
    return cost !== null && cost <= save.coins;
  });
}

export function getTuning(save) {
  const levels = save?.upgrades ?? {};
  return {
    power: 1 + 0.08 * (levels.power ?? 0),
    snacks: BASE_SNACKS + (levels.snacks ?? 0),
    guide: Math.min(1, 0.5 + 0.15 * (levels.aim ?? 0)),
    catchScale: 1 + 0.15 * (levels.mouth ?? 0),
    bonusSeconds: BASE_BONUS_SECONDS + 5 * (levels.clock ?? 0),
    coinMult: 1 + 0.2 * (levels.tip ?? 0),
  };
}

export function feedCoins(save) {
  return Math.round(FEED_BASE_COINS * getTuning(save).coinMult);
}

export function serveCoins(save) {
  return Math.round(SERVE_BASE_COINS * getTuning(save).coinMult);
}

export function completionCoins(stars, save) {
  return Math.round((20 + stars * 10) * getTuning(save).coinMult);
}

export function bonusTimeBonus(timeLeft, save) {
  return Math.round((20 + Math.ceil(Math.max(0, timeLeft)) * 2) * getTuning(save).coinMult);
}

export function ratingStars(hits, throws, completed) {
  if (!completed) return 0;
  const accuracy = throws > 0 ? hits / throws : 0;
  if (accuracy >= 0.8) return 3;
  if (accuracy >= 0.55) return 2;
  return 1;
}

export function ratingTitle(stars, completed = true) {
  if (!completed) {
    return { title: 'Almost there!', note: 'The snacks ran out. Give it another go!' };
  }
  if (stars >= 3) {
    return { title: 'Amazing aim!', note: 'Every animal got exactly what it wanted.' };
  }
  if (stars === 2) {
    return { title: 'Great job!', note: 'Dinner is served, with only a little mess.' };
  }
  return { title: 'Well done!', note: 'Everyone got a snack. Try again for more stars!' };
}

export function bonusStars(served, total) {
  if (served >= total) return 3;
  if (served >= total - 1) return 2;
  if (served >= 1) return 1;
  return 0;
}

export function bonusRating(served, total, cleared) {
  if (cleared || served >= total) {
    return { title: 'Sweet scoops!', note: 'The whole line got their ice cream. What a rush!' };
  }
  if (served === 0) {
    return { title: "Time's up!", note: 'No scoops landed this time. Try the next truck!' };
  }
  return { title: 'Yummy effort!', note: 'Some happy customers and extra coins in your pocket.' };
}

export function buildBonusOrder(random = Math.random) {
  const pool = [...FLAVOR_IDS];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const extra = pool[Math.floor(random() * pool.length)];
  const insertAt = Math.floor(random() * (pool.length + 1));
  pool.splice(insertAt, 0, extra);
  return pool;
}

export function loadSave(storage) {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    return normalizeSave(raw ? JSON.parse(raw) : null);
  } catch (error) {
    return createDefaultSave();
  }
}

export function storeSave(storage, save) {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (error) {
    /* A blocked storage just means progress is not kept between visits. */
  }
}
