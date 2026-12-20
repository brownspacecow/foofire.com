/* ------------------------------------------------------------------ *
 * Drone Drop — pure rules, tuning and round generation
 * ------------------------------------------------------------------ */

export const GAME_ID = 'drone-drop';

export const RUN_SECONDS = 75;
export const TAPS_TO_LOAD = 6;
export const LOAD_DECAY = 0.24;

export const CLIMB_TIME = 0.95;
export const DROP_TIME = 0.55;
export const RESULT_TIME = 0.95;
export const RETURN_TIME = 0.75;

export const MAIN_BASE = 100;
export const SIDE_BASE = 30;
export const STREAK_BONUS = 10;
export const STREAK_CAP = 50;
export const TOWN_STEP = 3;
export const MAX_LEVEL = 5;

export const TOWNS = [
  { name: 'Maple Lane', houses: 5 },
  { name: 'Sunny Park', houses: 6 },
  { name: 'Clover Hill', houses: 7 },
  { name: 'Star Harbor', houses: 8 },
  { name: 'Moonlit Row', houses: 9 },
];

export const DOT_COLORS = ['sky', 'pink', 'mint', 'lilac', 'peach'];

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (current, target, rate, dt) => lerp(current, target, 1 - Math.exp(-rate * dt));
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOutCubic = (t) => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export function levelFor(mainHits) {
  const hits = Math.max(0, Math.floor(Number(mainHits) || 0));
  return Math.min(MAX_LEVEL, 1 + Math.floor(hits / TOWN_STEP));
}

export function townFor(level) {
  return TOWNS[clamp(Math.floor(level) || 1, 1, MAX_LEVEL) - 1];
}

export function mainRadiusFor(level) {
  const safe = clamp(Math.floor(level) || 1, 1, MAX_LEVEL);
  return 26 - (safe - 1) * 1.5;
}

export function smallRadiusFor() {
  return 11;
}

export function formatTime(seconds) {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 0;
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** Where a bobbing house dot is at a given time. */
export function dotPosition(house, time) {
  return {
    x: house.x + Math.sin(time * house.speed + house.phase) * house.amp,
    y: house.y + Math.cos(time * house.speed * 0.83 + house.phase * 1.7) * house.amp,
  };
}

/**
 * Decide what the reticle is on. The main house wins ties, then the nearest
 * neighbor dot inside its hit ring, otherwise a miss.
 */
export function judgeDrop(reticle, houses, { mainSlack = 10, smallSlack = 8 } = {}) {
  const main = houses.find((house) => house.type === 'main');
  if (main) {
    const distance = Math.hypot(reticle.x - main.x, reticle.y - main.y);
    if (distance <= main.radius + mainSlack) {
      return { kind: 'main', houseId: main.id, distance };
    }
  }

  let best = null;
  for (const house of houses) {
    if (house.type === 'main') continue;
    const distance = Math.hypot(reticle.x - house.x, reticle.y - house.y);
    if (distance <= house.radius + smallSlack && (!best || distance < best.distance)) {
      best = { kind: 'house', houseId: house.id, distance };
    }
  }
  return best || { kind: 'miss', houseId: null, distance: null };
}

/** Points and the new main-house streak after a drop lands. */
export function scoreDrop(kind, streakBefore = 0) {
  const streak = Math.max(0, Math.floor(Number(streakBefore) || 0));
  if (kind === 'main') {
    const bonus = Math.min(STREAK_CAP, streak * STREAK_BONUS);
    return { points: MAIN_BASE + bonus, streak: streak + 1 };
  }
  if (kind === 'house') return { points: SIDE_BASE, streak: 0 };
  return { points: 0, streak: 0 };
}

/**
 * Build one sky town: a golden main house dot plus neighbor dots.
 * `field` is the rectangle dots must stay inside, `scale` shrinks art on phones.
 */
export function buildRound({ level = 1, field, scale = 1, rng = Math.random } = {}) {
  const safeLevel = clamp(Math.floor(level) || 1, 1, MAX_LEVEL);
  const town = townFor(safeLevel);
  const mainR = mainRadiusFor(safeLevel) * scale;
  const smallR = smallRadiusFor() * scale;
  const amp = (2 + Math.min(4, safeLevel) * 0.45) * scale;
  const speed = 0.55 + safeLevel * 0.14;
  const bob = () => ({
    phase: rng() * Math.PI * 2,
    amp,
    speed: speed * (0.9 + rng() * 0.2),
  });

  const x0 = Math.min(field.x0, field.x1);
  const x1 = Math.max(field.x0, field.x1);
  const y0 = Math.min(field.y0, field.y1);
  const y1 = Math.max(field.y0, field.y1);
  const between = (min, max) => (max <= min ? (min + max) / 2 : min + rng() * (max - min));

  const mainX = between(x0 + mainR + amp + 4, x1 - mainR - amp - 4);
  const mainY = between(y0 + mainR + amp + 6 * scale, y1 - mainR - amp);
  const main = {
    id: 'main',
    type: 'main',
    x: mainX,
    y: mainY,
    radius: mainR,
    ...bob(),
  };

  const houses = [main];
  const wanted = town.houses - 1;

  const fits = (x, y, gapMain, gapSmall) => {
    for (const other of houses) {
      const gap = other.type === 'main' ? gapMain : gapSmall;
      if (Math.hypot(x - other.x, y - other.y) < mainR + smallR + gap) return false;
    }
    /* Keep the "MAIN HOUSE" label above the golden dot clear. */
    const labelW = mainR + 22 * scale;
    if (
      Math.abs(x - mainX) < labelW &&
      y > mainY - mainR - 34 * scale &&
      y < mainY - mainR + 4 * scale
    ) {
      return false;
    }
    return true;
  };

  const tryPlace = (gapMain, gapSmall, attempts) => {
    for (let i = 0; i < attempts && houses.length - 1 < wanted; i += 1) {
      const x = between(x0 + smallR + amp + 2, x1 - smallR - amp - 2);
      const y = between(y0 + smallR + amp + 2, y1 - smallR - amp - 2);
      if (!fits(x, y, gapMain, gapSmall)) continue;
      houses.push({
        id: `house-${houses.length}`,
        type: 'house',
        x,
        y,
        radius: smallR,
        color: DOT_COLORS[Math.floor(rng() * DOT_COLORS.length) % DOT_COLORS.length],
        ...bob(),
      });
    }
  };

  tryPlace(24 * scale, 18 * scale, 240);
  if (houses.length - 1 < wanted) tryPlace(14 * scale, 10 * scale, 180);
  return houses;
}

/** Headline and friendly note for the results card. */
export function resultTitle({ mainHits = 0 } = {}) {
  const hits = Math.max(0, Math.floor(Number(mainHits) || 0));
  if (hits >= 9) {
    return {
      title: 'Sky-high legend!',
      note: 'The whole town is fed and the main house is glowing. Those drones earned a rest.',
    };
  }
  if (hits >= 6) {
    return {
      title: 'Top of the town!',
      note: 'Egg after egg landed on the golden main house. What a streak!',
    };
  }
  if (hits >= 3) {
    return {
      title: 'A fine delivery day!',
      note: 'The town is happy and the drones are humming all the way home.',
    };
  }
  if (hits >= 1) {
    return {
      title: 'The town is fed!',
      note: 'You reached the main house. Keep the streak going for bigger points.',
    };
  }
  return {
    title: 'Good flying!',
    note: 'Try the golden main house next time. It is worth 100 points or more.',
  };
}
