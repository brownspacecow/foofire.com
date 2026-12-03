/**
 * Procedural zones: the town of Ashfall Gate, the Bleakmoor, the Ossuary and
 * the Choir Pit. Tiles, props, lights, spawns, exits and A* pathfinding.
 */

import { RNG, clamp, dist2 } from './util.js?v=2f0a4b2956';

export const TILE = 64;
export const T = {
  VOID: 0,
  FLOOR: 1,
  WALL: 2,
  RUBBLE: 3,
  STAIR_DOWN: 4,
  STAIR_UP: 5,
  PATH: 6,
  WATER: 7,
};

const WALKABLE = new Set([T.FLOOR, T.RUBBLE, T.STAIR_DOWN, T.STAIR_UP, T.PATH]);
const SLOW = new Set([T.RUBBLE]);

export const ZONE_DEFS = {
  town: {
    id: 'town',
    name: 'Ashfall Gate',
    subtitle: 'The last lamp before the moor',
    kind: 'town',
    level: 1,
    ambience: 'town',
    w: 34,
    h: 24,
    darkness: 0.16,
    ambientLight: 'warm',
  },
  moor: {
    id: 'moor',
    name: 'The Bleakmoor',
    subtitle: 'Where the ash falls upward',
    kind: 'outdoor',
    level: 2,
    ambience: 'moor',
    w: 48,
    h: 40,
    darkness: 0.52,
    ambientLight: 'cold',
  },
  ossuary: {
    id: 'ossuary',
    name: 'The Ossuary',
    subtitle: 'Nine thousand names, one door',
    kind: 'dungeon',
    level: 4,
    ambience: 'ossuary',
    w: 46,
    h: 40,
    darkness: 0.74,
    ambientLight: 'none',
  },
  choir: {
    id: 'choir',
    name: 'The Choir Pit',
    subtitle: 'It has been singing since the ninth watch',
    kind: 'arena',
    level: 7,
    ambience: 'choir',
    w: 34,
    h: 30,
    darkness: 0.82,
    ambientLight: 'none',
  },
};

const PALETTES = {
  town: {
    floor: '#5f5648',
    floorAlt: '#564d40',
    path: '#6a5a46',
    rubble: '#63594a',
    wall: '#3a3128',
    wallTop: '#6f5d4a',
    wallEdge: '#93795c',
    mortar: '#3a332b',
    fog: '#0b0908',
    light: '#ffb46b',
    sky: '#0d0a08',
  },
  outdoor: {
    floor: '#39412f',
    floorAlt: '#323a2a',
    path: '#4b4636',
    rubble: '#414536',
    wall: '#2a2f25',
    wallTop: '#4a5242',
    wallEdge: '#6b755b',
    mortar: '#20241d',
    fog: '#0d1110',
    light: '#9fd0a8',
    sky: '#0b0f0e',
  },
  dungeon: {
    floor: '#363a39',
    floorAlt: '#303433',
    path: '#3d4140',
    rubble: '#414540',
    wall: '#23272a',
    wallTop: '#464c4e',
    wallEdge: '#68706f',
    mortar: '#191c1d',
    fog: '#070809',
    light: '#ffbe76',
    sky: '#060708',
  },
  arena: {
    floor: '#352b3a',
    floorAlt: '#2f2634',
    path: '#3d3243',
    rubble: '#41364a',
    wall: '#261e2c',
    wallTop: '#4a3a55',
    wallEdge: '#6b527c',
    mortar: '#191320',
    fog: '#0a070c',
    light: '#d59bff',
    sky: '#09060b',
  },
};

const idx = (zone, x, y) => y * zone.w + x;

export function tileAt(zone, x, y) {
  if (x < 0 || y < 0 || x >= zone.w || y >= zone.h) return T.VOID;
  return zone.tiles[y * zone.w + x];
}

export function setTile(zone, x, y, value) {
  if (x < 0 || y < 0 || x >= zone.w || y >= zone.h) return;
  zone.tiles[y * zone.w + x] = value;
}

export function isWalkable(zone, x, y) {
  if (!WALKABLE.has(tileAt(zone, x, y))) return false;
  if (zone.blocked && x >= 0 && y >= 0 && x < zone.w && y < zone.h) return zone.blocked[y * zone.w + x] === 0;
  return true;
}

// Solid props (sarcophagi, pillars, trees) are collision bodies but not tiles.
// Pathfinding has to know about them or click-to-move walks straight into them.
export function markSolidProps(zone) {
  const size = zone.w * zone.h;
  const blocked = new Uint8Array(size);
  const owner = new Int32Array(size).fill(-1);
  const tilesByProp = [];
  zone.props.forEach((prop, index) => {
    if (!prop.solid) return;
    const reach = (prop.radius || 18) + 12;
    const minX = Math.max(0, Math.floor((prop.x - reach) / TILE));
    const maxX = Math.min(zone.w - 1, Math.floor((prop.x + reach) / TILE));
    const minY = Math.max(0, Math.floor((prop.y - reach) / TILE));
    const maxY = Math.min(zone.h - 1, Math.floor((prop.y + reach) / TILE));
    const tiles = [];
    const containX = Math.floor(prop.x / TILE);
    const containY = Math.floor(prop.y / TILE);
    for (let ty = minY; ty <= maxY; ty += 1) {
      for (let tx = minX; tx <= maxX; tx += 1) {
        const cx = tx * TILE + TILE / 2;
        const cy = ty * TILE + TILE / 2;
        const isContainingTile = tx === containX && ty === containY;
        if (!isContainingTile && Math.hypot(cx - prop.x, cy - prop.y) >= reach) continue;
        const idx = ty * zone.w + tx;
        if (!WALKABLE.has(zone.tiles[idx])) continue;
        if (blocked[idx]) continue;
        blocked[idx] = 1;
        owner[idx] = index;
        tiles.push(idx);
      }
    }
    if (tiles.length) tilesByProp.push({ index, tiles });
  });

  const startX = Math.floor(zone.start.x / TILE);
  const startY = Math.floor(zone.start.y / TILE);
  const startIdx = startY * zone.w + startX;

  // Anchors that must stay mutually reachable: the spawn and every exit.
  const anchors = [startIdx];
  for (const exit of zone.exits) {
    const ex = Math.floor((exit.x + (exit.w || 0) / 2) / TILE);
    const ey = Math.floor((exit.y + (exit.h || 0) / 2) / TILE);
    let best = -1;
    for (let r = 0; r <= 3 && best < 0; r += 1) {
      for (let oy = -r; oy <= r && best < 0; oy += 1) {
        for (let ox = -r; ox <= r && best < 0; ox += 1) {
          const tx = ex + ox;
          const ty = ey + oy;
          if (tx < 0 || ty < 0 || tx >= zone.w || ty >= zone.h) continue;
          if (WALKABLE.has(zone.tiles[ty * zone.w + tx])) best = ty * zone.w + tx;
        }
      }
    }
    if (best >= 0) anchors.push(best);
  }

  const flood = () => {
    const seen = new Uint8Array(size);
    const queue = [startIdx];
    if (blocked[startIdx]) return seen;
    seen[startIdx] = 1;
    for (let head = 0; head < queue.length; head += 1) {
      const idx = queue[head];
      const x = idx % zone.w;
      const y = (idx / zone.w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= zone.w || ny >= zone.h) continue;
        const nIdx = ny * zone.w + nx;
        if (seen[nIdx] || blocked[nIdx] || !WALKABLE.has(zone.tiles[nIdx])) continue;
        seen[nIdx] = 1;
        queue.push(nIdx);
      }
    }
    return seen;
  };

  // A sarcophagus in a one-tile doorway would seal a room. If blocking props
  // disconnects the spawn from an exit, unblock the offending props until the
  // zone is whole again (decoration must never wall the player in).
  for (let guard = 0; guard < 60; guard += 1) {
    const reach = flood();
    const lost = anchors.find((idx) => !reach[idx]);
    if (lost === undefined) break;
    const lostX = lost % zone.w;
    const lostY = (lost / zone.w) | 0;
    let pick = -1;
    let pickDist = Infinity;
    for (let y = 0; y < zone.h; y += 1) {
      for (let x = 0; x < zone.w; x += 1) {
        const idx = y * zone.w + x;
        if (!blocked[idx]) continue;
        const touchesReach =
          (x > 0 && reach[idx - 1]) ||
          (x < zone.w - 1 && reach[idx + 1]) ||
          (y > 0 && reach[idx - zone.w]) ||
          (y < zone.h - 1 && reach[idx + zone.w]);
        if (!touchesReach) continue;
        const d = Math.abs(x - lostX) + Math.abs(y - lostY);
        if (d < pickDist) {
          pickDist = d;
          pick = idx;
        }
      }
    }
    if (pick < 0) break;
    const propIndex = owner[pick];
    if (propIndex < 0) {
      blocked[pick] = 0;
      continue;
    }
    const prop = zone.props[propIndex];
    // Anything that would seal the map becomes walk-through decor instead of a
    // collision body, so pathing and collision never disagree about it again.
    if (prop) prop.solid = false;
    for (const idx of tilesByProp.find((entry) => entry.index === propIndex).tiles) {
      blocked[idx] = 0;
      owner[idx] = -1;
    }
  }

  zone.blocked = blocked;
}

export function tileCost(zone, x, y) {
  return SLOW.has(tileAt(zone, x, y)) ? 1.7 : 1;
}

export function pixelToTile(x, y) {
  return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) };
}

export function tileCenter(tx, ty) {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
}

function fillRect(zone, x, y, w, h, tile) {
  for (let ty = y; ty < y + h; ty += 1) {
    for (let tx = x; tx < x + w; tx += 1) setTile(zone, tx, ty, tile);
  }
}

function blankZone(def) {
  const zone = {
    ...def,
    w: def.w,
    h: def.h,
    tiles: new Uint8Array(def.w * def.h).fill(T.VOID),
    seen: new Uint8Array(def.w * def.h),
    props: [],
    lights: [],
    decals: [],
    spawns: [],
    exits: [],
    npcs: [],
    boss: null,
    start: { x: TILE * 2, y: TILE * 2 },
    palette: PALETTES[def.kind === 'outdoor' ? 'outdoor' : def.kind] || PALETTES.dungeon,
  };
  return zone;
}

function addLight(zone, tx, ty, radius, color, intensity = 1, flicker = 0.18) {
  zone.lights.push({
    x: tx * TILE + TILE / 2,
    y: ty * TILE + TILE / 2,
    radius,
    color,
    intensity,
    flicker,
    phase: Math.random() * Math.PI * 2,
  });
}

function addProp(zone, tx, ty, type, opts = {}) {
  zone.props.push({
    x: tx * TILE + TILE / 2,
    y: ty * TILE + TILE / 2,
    type,
    scale: opts.scale || 1,
    solid: opts.solid !== undefined ? opts.solid : true,
    radius: opts.radius || 18,
    rotate: opts.rotate || 0,
    variant: opts.variant || 0,
  });
}

function addWaypointNear(zone, tx, ty) {
  for (let r = 1; r <= 7; r += 1) {
    for (let oy = -r; oy <= r; oy += 1) {
      for (let ox = -r; ox <= r; ox += 1) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
        const x = tx + ox;
        const y = ty + oy;
        if (!isWalkable(zone, x, y)) continue;
        // Never park a solid prop in a corridor: it needs open ground around it.
        let openNeighbours = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (isWalkable(zone, x + dx, y + dy)) openNeighbours += 1;
        }
        if (openNeighbours < 3) continue;
        const wx = x * TILE + TILE / 2;
        const wy = y * TILE + TILE / 2;
        if (zone.props.some((p) => p.solid && Math.hypot(p.x - wx, p.y - wy) < 80)) continue;
        if (zone.exits.some((e) => Math.hypot(e.x + e.w / 2 - wx, e.y + e.h / 2 - wy) < 120)) continue;
        addProp(zone, x, y, 'waypoint', { solid: true, radius: 24 });
        return true;
      }
    }
  }
  return false;
}

function wallify(zone) {
  const floors = [];
  for (let y = 0; y < zone.h; y += 1) {
    for (let x = 0; x < zone.w; x += 1) {
      if (WALKABLE.has(tileAt(zone, x, y))) floors.push([x, y]);
    }
  }
  for (const [x, y] of floors) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= zone.w || ny >= zone.h) continue;
        if (tileAt(zone, nx, ny) === T.VOID) setTile(zone, nx, ny, T.WALL);
      }
    }
  }
}

function carveRoad(zone, points) {
  for (const [x, y] of points) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (tileAt(zone, x + dx, y + dy) !== T.VOID) setTile(zone, x + dx, y + dy, T.PATH);
      }
    }
  }
}

function connectRooms(zone, a, b, rng) {
  const horizontalFirst = rng.chance(0.5);
  const carve = (x1, y1, x2, y2) => {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y += 1) {
      for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x += 1) {
        setTile(zone, x, y, T.FLOOR);
      }
    }
  };
  if (horizontalFirst) {
    carve(a.cx, a.cy, b.cx, a.cy);
    carve(b.cx, a.cy, b.cx, b.cy);
  } else {
    carve(a.cx, a.cy, a.cx, b.cy);
    carve(a.cx, b.cy, b.cx, b.cy);
  }
}

function addWallTorches(zone, rng, count) {
  const walls = [];
  for (let y = 1; y < zone.h - 1; y += 1) {
    for (let x = 1; x < zone.w - 1; x += 1) {
      if (tileAt(zone, x, y) !== T.WALL) continue;
      const nearFloor =
        isWalkable(zone, x, y + 1) || isWalkable(zone, x - 1, y) || isWalkable(zone, x + 1, y);
      if (nearFloor) walls.push([x, y]);
    }
  }
  const chosen = rng.shuffle(walls).slice(0, count);
  for (const [x, y] of chosen) {
    addProp(zone, x, y, 'torch', { solid: false, scale: 1 });
    addLight(zone, x, y, 250, '#ffb066', 0.9, 0.25);
  }
}

function ensureReachable(zone, startTx, startTy) {
  const seen = new Uint8Array(zone.w * zone.h);
  const queue = [startTy * zone.w + startTx];
  seen[queue[0]] = 1;
  while (queue.length) {
    const cur = queue.pop();
    const x = cur % zone.w;
    const y = (cur / zone.w) | 0;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (!isWalkable(zone, nx, ny)) continue;
        const ni = idx(zone, nx, ny);
        if (seen[ni]) continue;
        seen[ni] = 1;
        queue.push(ni);
      }
    }
  }
  for (let y = 0; y < zone.h; y += 1) {
    for (let x = 0; x < zone.w; x += 1) {
      if (WALKABLE.has(tileAt(zone, x, y)) && !seen[idx(zone, x, y)]) setTile(zone, x, y, T.VOID);
    }
  }
}

function scatterDecor(zone, rng, floorTypes) {
  for (let y = 1; y < zone.h - 1; y += 1) {
    for (let x = 1; x < zone.w - 1; x += 1) {
      const tile = tileAt(zone, x, y);
      if (tile === T.FLOOR && rng.chance(0.018)) setTile(zone, x, y, T.RUBBLE);
      if (rng.chance(0.16)) {
        zone.decals.push({
          x: x * TILE + rng.range(10, TILE - 10),
          y: y * TILE + rng.range(10, TILE - 10),
          type: rng.pick(floorTypes),
          scale: rng.range(0.6, 1.4),
          rot: rng.range(0, Math.PI * 2),
          alpha: rng.range(0.25, 0.6),
        });
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Town                                                                */
/* ------------------------------------------------------------------ */

function generateTown(zone, rng) {
  fillRect(zone, 0, 0, zone.w, zone.h, T.PATH);
  fillRect(zone, 0, 0, zone.w, 1, T.WALL);
  fillRect(zone, 0, zone.h - 1, zone.w, 1, T.WALL);
  fillRect(zone, 0, 0, 1, zone.h, T.WALL);
  fillRect(zone, zone.w - 1, 0, 1, zone.h, T.WALL);

  // Cobbled square in the middle of the hamlet.
  for (let y = 6; y < 17; y += 1) {
    for (let x = 6; x < 27; x += 1) {
      if (tileAt(zone, x, y) !== T.WALL) setTile(zone, x, y, T.FLOOR);
    }
  }

  const houses = [
    { x: 3, y: 3, w: 7, h: 5 },
    { x: 23, y: 3, w: 8, h: 5 },
    { x: 4, y: 17, w: 7, h: 5 },
    { x: 23, y: 17, w: 8, h: 5 },
  ];
  zone.houses = houses;
  for (const house of houses) {
    fillRect(zone, house.x, house.y, house.w, house.h, T.WALL);
    fillRect(zone, house.x + 1, house.y + 1, house.w - 2, house.h - 2, T.FLOOR);
    const doorX = house.x + Math.floor(house.w / 2);
    setTile(zone, doorX, house.y + house.h - 1, T.FLOOR);
    addProp(zone, house.x + 1.4, house.y + 1.4, 'barrel', { solid: true, radius: 14 });
    addProp(zone, house.x + house.w - 1.4, house.y + house.h - 1.6, 'crate', { solid: true, radius: 15 });
  }

  // The well at the heart of the square. It is dry. It has been dry for years.
  addProp(zone, 16, 11, 'well', { solid: true, radius: 30, scale: 1.1 });
  addLight(zone, 16, 11, 320, '#ffb066', 0.55, 0.05);

  // Stalls and braziers.
  addProp(zone, 20, 9, 'stall', { solid: true, radius: 26 });
  addProp(zone, 11, 14, 'stall', { solid: true, radius: 26 });
  addProp(zone, 8, 9, 'brazier', { solid: true, radius: 16 });
  addLight(zone, 8, 9, 300, '#ffa95e', 1, 0.3);
  addProp(zone, 24, 14, 'brazier', { solid: true, radius: 16 });
  addLight(zone, 24, 14, 300, '#ffa95e', 1, 0.3);
  addProp(zone, 20.5, 6.6, 'brazier', { solid: true, radius: 16 });
  addLight(zone, 20.5, 6.6, 280, '#ffa95e', 0.9, 0.3);
  addProp(zone, 11.5, 16.4, 'brazier', { solid: true, radius: 16 });
  addLight(zone, 11.5, 16.4, 280, '#ffa95e', 0.9, 0.3);
  addProp(zone, 15, 4.2, 'fence', { solid: false, radius: 10 });
  addProp(zone, 16.2, 4.2, 'fence', { solid: false, radius: 10 });
  addProp(zone, 17.4, 4.2, 'fence', { solid: false, radius: 10 });

  // Dead tree and graves, because this is still that kind of town.
  addProp(zone, 28, 8, 'tree', { solid: true, radius: 20, scale: 1.15 });
  addProp(zone, 5, 13, 'grave', { solid: false, radius: 12, rotate: 0.2 });
  addProp(zone, 6.4, 14.2, 'grave', { solid: false, radius: 12, rotate: -0.15 });

  // Waypoint: a standing stone with a cold blue flame.
  addProp(zone, 27, 19.4, 'waypoint', { solid: true, radius: 24 });
  addLight(zone, 27, 19.4, 300, '#7fc8ff', 0.8, 0.1);

  zone.start = { x: 15 * TILE, y: 14 * TILE };
  zone.exits.push({
    x: 31 * TILE,
    y: 12 * TILE,
    w: TILE,
    h: TILE * 2,
    to: 'moor',
    spawn: 'west',
    label: 'The Bleakmoor',
    kind: 'gate',
  });
  addProp(zone, 30.5, 12.5, 'gate', { solid: false, radius: 30, scale: 1.2 });

  zone.npcs.push(
    { id: 'maren', name: 'Sister Maren', x: 17.2 * TILE, y: 15.1 * TILE, role: 'healer' },
    { id: 'voss', name: 'Peddler Voss', x: 12.2 * TILE, y: 13.6 * TILE, role: 'vendor' },
  );

  for (let i = 0; i < 10; i += 1) {
    const tx = rng.int(2, zone.w - 3);
    const ty = rng.int(2, zone.h - 3);
    if (tileAt(zone, tx, ty) !== T.PATH && tileAt(zone, tx, ty) !== T.FLOOR) continue;
    if (zone.props.some((p) => dist2(p.x, p.y, tx * TILE, ty * TILE) < 90000)) continue;
    addProp(zone, tx, ty, rng.pick(['crate', 'barrel', 'bones', 'urn', 'bench', 'sack']), {
      solid: rng.chance(0.4),
      radius: 12,
      rotate: rng.range(-0.4, 0.4),
    });
  }

  // A cart by the eastern road and a pair of lantern posts at the gate.
  addProp(zone, 28.5, 14.5, 'cart', { solid: true, radius: 26, rotate: -0.15 });
  addProp(zone, 26, 11.4, 'lantern', { solid: true, radius: 10 });
  addLight(zone, 26, 11.4, 210, '#ffb066', 0.7, 0.2);
  addProp(zone, 13, 12.4, 'bench', { solid: false, radius: 12, rotate: 0 });
  addProp(zone, 20, 12.6, 'bench', { solid: false, radius: 12, rotate: 0.1 });
  // Market clutter around the well so the square reads as lived in.
  addProp(zone, 14.2, 9.6, 'barrel', { solid: true, radius: 12 });
  addProp(zone, 13.1, 10.3, 'crate', { solid: true, radius: 13 });
  addProp(zone, 17.8, 9.5, 'sack', { solid: false, radius: 10 });
  addProp(zone, 18.6, 12.9, 'crate', { solid: true, radius: 13 });
  addProp(zone, 17.6, 13.6, 'barrel', { solid: true, radius: 12 });
  addProp(zone, 12.6, 15.2, 'bench', { solid: false, radius: 12, rotate: -0.08 });
  addProp(zone, 19.4, 15.5, 'sack', { solid: false, radius: 10 });
  addProp(zone, 15.3, 16.2, 'crate', { solid: true, radius: 13 });

  addWallTorches(zone, rng, 0);
  scatterDecor(zone, rng, ['cobble', 'straw', 'puddle', 'mud', 'grass']);
  zone.decals = zone.decals.filter((decal) => Math.random() > 0.4);
}

/* ------------------------------------------------------------------ */
/* Bleakmoor                                                           */
/* ------------------------------------------------------------------ */

function generateMoor(zone, rng) {
  fillRect(zone, 1, 1, zone.w - 2, zone.h - 2, T.FLOOR);
  // Ragged edge so the moor reads as a place, not a box.
  for (let y = 0; y < zone.h; y += 1) {
    for (let x = 0; x < zone.w; x += 1) {
      const edge = Math.min(x, y, zone.w - 1 - x, zone.h - 1 - y);
      if (edge < 2 + Math.floor(rng.range(0, 2))) setTile(zone, x, y, T.WALL);
    }
  }

  const startTx = 4;
  const startTy = Math.floor(zone.h / 2);
  const gateTx = zone.w - 4;
  const gateTy = Math.floor(zone.h / 2) + rng.int(-3, 3);

  // A winding road, guaranteed walkable, links the town gate to the crypt.
  const road = [];
  let y = startTy;
  for (let x = 2; x <= zone.w - 3; x += 1) {
    y = clamp(y + rng.int(-1, 1), 5, zone.h - 6);
    const target = Math.round(((x - 2) / (zone.w - 5)) * (gateTy - startTy)) + startTy;
    if (Math.abs(y - target) > 2) y += Math.sign(target - y);
    road.push([x, clamp(y, 5, zone.h - 6)]);
  }
  carveRoad(zone, road);
  // Road end pushes to the gate.
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) setTile(zone, gateTx + dx, gateTy + dy, T.PATH);
  }

  // Obstacles: bog, rock, dead woods, ruined walls.
  const occupied = new Set();
  const key = (x, y) => `${x},${y}`;
  for (const [x, yy] of road) {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) occupied.add(key(x + dx, yy + dy));
    }
  }
  for (let i = 0; i < 46; i += 1) {
    const cx = rng.int(4, zone.w - 5);
    const cy = rng.int(4, zone.h - 5);
    const size = rng.int(1, 3);
    for (let dy = 0; dy < size; dy += 1) {
      for (let dx = 0; dx < size; dx += 1) {
        if (occupied.has(key(cx + dx, cy + dy))) continue;
        const tile = rng.chance(0.5) ? T.WALL : T.WATER;
        setTile(zone, cx + dx, cy + dy, tile);
        occupied.add(key(cx + dx, cy + dy));
      }
    }
  }

  // Standing stones and drowned trees along the road.
  for (let i = 0; i < 14; i += 1) {
    const [tx, ty] = rng.pick(road);
    const side = rng.sign();
    const px = tx + side * rng.int(2, 4);
    const py = ty + rng.int(-2, 2);
    if (isWalkable(zone, px, py) && !occupied.has(key(px, py))) {
      addProp(zone, px, py, rng.pick(['tree', 'tree', 'grave', 'grave', 'rock', 'obelisk']), {
        solid: true,
        radius: 16,
        scale: rng.range(0.8, 1.3),
        rotate: rng.range(-0.3, 0.3),
      });
      occupied.add(key(px, py));
    }
  }

  // A ruined chapel to the north, because the moor needs a silhouette.
  const chapelX = 15;
  const chapelY = 5;
  for (let x = chapelX; x < chapelX + 7; x += 1) {
    setTile(zone, x, chapelY, T.WALL);
    setTile(zone, x, chapelY + 5, T.WALL);
  }
  for (let y2 = chapelY; y2 <= chapelY + 5; y2 += 1) {
    setTile(zone, chapelX, y2, T.WALL);
    setTile(zone, chapelX + 6, y2, T.WALL);
  }
  fillRect(zone, chapelX + 1, chapelY + 1, 5, 4, T.FLOOR);
  setTile(zone, chapelX + 3, chapelY + 5, T.FLOOR);
  setTile(zone, chapelX + 6, chapelY + 2, T.FLOOR);
  addProp(zone, chapelX + 3, chapelY + 2, 'statue', { solid: true, radius: 18 });
  addProp(zone, chapelX + 1.4, chapelY + 4, 'candle', { solid: false, radius: 8 });
  addLight(zone, chapelX + 1.4, chapelY + 4, 260, '#ffb066', 0.8, 0.4);
  addProp(zone, chapelX + 5, chapelY + 1.3, 'candle', { solid: false, radius: 8 });
  addLight(zone, chapelX + 5, chapelY + 1.3, 220, '#ffb066', 0.7, 0.5);

  // The crypt mouth.
  addProp(zone, gateTx, gateTy, 'crypt', { solid: false, radius: 40, scale: 1.25 });
  addLight(zone, gateTx, gateTy, 300, '#8fd8c0', 0.7, 0.2);
  for (let i = 0; i < 5; i += 1) {
    addProp(zone, gateTx - 2 + i * 0.7, gateTy - 2.2, 'grave', { solid: false, radius: 10, rotate: rng.range(-0.2, 0.2) });
  }

  zone.start = { x: startTx * TILE, y: startTy * TILE };
  zone.exits.push({
    x: 4 * TILE,
    y: startTy * TILE,
    w: TILE,
    h: TILE,
    to: 'town',
    spawn: 'gate',
    label: 'Ashfall Gate',
    kind: 'gate',
  });
  zone.exits.push({
    x: gateTx * TILE,
    y: gateTy * TILE,
    w: TILE,
    h: TILE,
    to: 'ossuary',
    spawn: 'north',
    label: 'The Ossuary',
    kind: 'stairs',
  });

  // Waypoint at the roadside, a little south of the road's midpoint.
  const wpIndex = Math.floor(road.length * 0.45);
  const [wpx, wpy] = road[wpIndex];
  addProp(zone, wpx, wpy + 3, 'waypoint', { solid: true, radius: 22, scale: 0.9 });
  addLight(zone, wpx, wpy + 3, 280, '#7fc8ff', 0.7, 0.1);

  addWallTorches(zone, rng, 0);
  scatterDecor(zone, rng, ['grass', 'mud', 'bone', 'ash', 'puddle']);
  zone.lights.push({ x: zone.w * TILE * 0.5, y: zone.h * TILE * 0.35, radius: 900, color: '#3b5a4d', intensity: 0.1, flicker: 0, phase: 0 });

  // Wandering dead.
  const pool = ['husk', 'crawler', 'husk', 'wretch', 'crawler', 'bloat'];
  let placed = 0;
  let guard = 0;
  while (placed < 15 && guard < 900) {
    guard += 1;
    const tx = rng.int(6, zone.w - 6);
    const ty = rng.int(5, zone.h - 6);
    if (!isWalkable(zone, tx, ty)) continue;
    if (Math.abs(tx - startTx) < 8) continue;
    if (zone.props.some((p) => p.solid && dist2(p.x, p.y, tx * TILE, ty * TILE) < 70 * 70)) continue;
    zone.spawns.push({
      type: rng.pick(pool),
      x: tx * TILE + TILE / 2,
      y: ty * TILE + TILE / 2,
      elite: rng.chance(0.14),
    });
    placed += 1;
  }
}

/* ------------------------------------------------------------------ */
/* Ossuary                                                             */
/* ------------------------------------------------------------------ */

function generateOssuary(zone, rng) {
  const rooms = [];
  let attempts = 0;
  while (rooms.length < 9 && attempts < 260) {
    attempts += 1;
    const rw = rng.int(5, 10);
    const rh = rng.int(5, 9);
    const x = rng.int(2, zone.w - rw - 3);
    const y = rng.int(2, zone.h - rh - 3);
    const rect = { x, y, w: rw, h: rh, cx: Math.floor(x + rw / 2), cy: Math.floor(y + rh / 2) };
    const overlaps = rooms.some(
      (r) =>
        rect.x < r.x + r.w + 2 &&
        rect.x + rect.w + 2 > r.x &&
        rect.y < r.y + r.h + 2 &&
        rect.y + rect.h + 2 > r.y,
    );
    if (overlaps) continue;
    rooms.push(rect);
    fillRect(zone, x, y, rw, rh, T.FLOOR);
  }

  for (let i = 1; i < rooms.length; i += 1) {
    connectRooms(zone, rooms[i - 1], rooms[i], rng);
  }
  // A couple of loops so it doesn't play like a corridor snake.
  for (let i = 0; i < 2 && rooms.length > 3; i += 1) {
    connectRooms(zone, rng.pick(rooms), rng.pick(rooms), rng);
  }

  wallify(zone);
  ensureReachable(zone, rooms[0].cx, rooms[0].cy);

  // Farthest room from the entrance gets the stair down.
  let far = rooms[1];
  let best = -1;
  for (const room of rooms) {
    const d = dist2(room.cx, room.cy, rooms[0].cx, rooms[0].cy);
    if (d > best) {
      best = d;
      far = room;
    }
  }

  zone.start = { x: rooms[0].cx * TILE, y: rooms[0].cy * TILE };

  for (const room of rooms) {
    if (room === rooms[0]) continue;
    const isFar = room === far;
    // Sarcophagi line the walls.
    if (room.w >= 6) {
      addProp(zone, room.x + 1, room.y + 1, 'sarcophagus', { solid: true, radius: 22, rotate: 0 });
      addProp(zone, room.x + room.w - 2, room.y + room.h - 2, 'sarcophagus', {
        solid: true,
        radius: 22,
        rotate: Math.PI,
      });
    }
    if (rng.chance(0.75)) {
      addProp(zone, room.x + room.w / 2, room.y + room.h / 2, 'bones', { solid: false, radius: 8 });
    }
    if (rng.chance(0.5) && room.w > 6) {
      addProp(zone, room.cx, room.cy, 'pillar', { solid: true, radius: 18 });
      addLight(zone, room.cx, room.cy, 180, '#ffb066', 0.4, 0.15);
    }
    if (isFar) {
      const stairX = room.cx;
      const stairY = room.cy + Math.max(1, Math.floor(room.h / 2) - 1);
      setTile(zone, stairX, stairY, T.STAIR_DOWN);
      addProp(zone, stairX + 1.6, stairY, 'candle', { solid: false, radius: 8 });
      addLight(zone, stairX + 1.6, stairY, 260, '#ffb066', 0.7, 0.35);
      zone.exits.push({
        x: stairX * TILE + TILE / 2,
        y: stairY * TILE + TILE / 2,
        w: TILE,
        h: TILE,
        to: 'choir',
        spawn: 'north',
        label: 'The Choir Pit',
        kind: 'stairs',
      });
    }
  }

  // Stair back up at the entrance room.
  setTile(zone, rooms[0].cx, rooms[0].cy - 1, T.STAIR_UP);
  zone.exits.push({
    x: rooms[0].cx * TILE,
    y: (rooms[0].cy - 1) * TILE,
    w: TILE,
    h: TILE,
    to: 'moor',
    spawn: 'crypt',
    label: 'The Bleakmoor',
    kind: 'stairs',
  });

  addWallTorches(zone, rng, 16);

  // Scattered bones, cracked flagstones, old blood.
  for (const room of rooms) {
    if (rng.chance(0.6)) {
      addProp(zone, room.x + 1.5, room.y + room.h - 1.5, 'urn', { solid: false, radius: 9 });
    }
  }
  scatterDecor(zone, rng, ['bone', 'crack', 'blood', 'straw']);
  zone.decals = zone.decals.filter((decal) => Math.random() > 0.45);

  // The dead, in every room but the entrance.
  const pool = ['skeleton', 'ghoul', 'warlock', 'crawler', 'skeleton', 'bloat', 'ghoul'];
  for (const room of rooms) {
    if (room === rooms[0]) continue;
    const count = rng.int(2, 4);
    for (let i = 0; i < count; i += 1) {
      const tx = rng.int(room.x, room.x + room.w - 1);
      const ty = rng.int(room.y, room.y + room.h - 1);
      if (!isWalkable(zone, tx, ty)) continue;
      if (zone.props.some((p) => p.solid && dist2(p.x, p.y, tx * TILE, ty * TILE) < 60 * 60)) continue;
      zone.spawns.push({
        type: rng.pick(pool),
        x: tx * TILE + TILE / 2,
        y: ty * TILE + TILE / 2,
        elite: rng.chance(0.2),
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* Choir Pit                                                           */
/* ------------------------------------------------------------------ */

function generateChoir(zone, rng) {
  const cx = Math.floor(zone.w / 2);
  const cy = Math.floor(zone.h / 2);
  const radius = Math.min(zone.w, zone.h) / 2 - 3;
  for (let y = 0; y < zone.h; y += 1) {
    for (let x = 0; x < zone.w; x += 1) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= radius) setTile(zone, x, y, T.FLOOR);
    }
  }
  wallify(zone);

  // Ring of pillars.
  const pillarCount = 10;
  for (let i = 0; i < pillarCount; i += 1) {
    const a = (i / pillarCount) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * (radius - 2.4));
    const py = Math.round(cy + Math.sin(a) * (radius - 2.4));
    addProp(zone, px, py, 'pillar', { solid: true, radius: 20, scale: 1.2 });
  }

  // Broken pews and bones.
  for (let i = 0; i < 8; i += 1) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(3, radius - 3);
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r);
    if (!isWalkable(zone, px, py)) continue;
    addProp(zone, px, py, rng.pick(['pew', 'bones', 'urn', 'candle']), { solid: false, radius: 10 });
    if (rng.chance(0.4)) addLight(zone, px, py, 220, '#c48bff', 0.5, 0.3);
  }

  // Entrance stair from the Ossuary, at the south edge.
  setTile(zone, cx, zone.h - 4, T.STAIR_UP);
  setTile(zone, cx, zone.h - 5, T.FLOOR);
  zone.start = { x: cx * TILE, y: (zone.h - 6) * TILE };
  zone.exits.push({
    x: cx * TILE,
    y: (zone.h - 4) * TILE,
    w: TILE,
    h: TILE,
    to: 'ossuary',
    spawn: 'stairs',
    label: 'The Ossuary',
    kind: 'stairs',
  });

  // The altar and the thing standing on it.
  addProp(zone, cx, cy - 2, 'altar', { solid: true, radius: 34, scale: 1.2 });
  addLight(zone, cx, cy - 2, 420, '#b06bff', 0.9, 0.25);
  zone.boss = {
    type: 'marrow',
    x: cx * TILE,
    y: (cy - 4) * TILE,
    name: 'Marrow, the Kneeling King',
  };

  zone.lights.push({ x: cx * TILE, y: cy * TILE, radius: 780, color: '#4b2a63', intensity: 0.16, flicker: 0.05, phase: 0 });

  scatterDecor(zone, rng, ['bone', 'blood', 'crack', 'ash']);
  zone.decals = zone.decals.filter(() => Math.random() > 0.5);
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export function generateZone(id, seed = 'ashveil') {
  const def = ZONE_DEFS[id];
  if (!def) throw new Error(`Unknown zone: ${id}`);
  const zone = blankZone(def);
  const rng = new RNG(`${seed}:${id}`);
  if (def.kind === 'town') generateTown(zone, rng);
  else if (def.kind === 'outdoor') generateMoor(zone, rng);
  else if (def.kind === 'arena') generateChoir(zone, rng);
  else generateOssuary(zone, rng);

  // Every zone has a waypoint, including the two that used to lack one (a death
  // in the Choir Pit meant re-walking the whole crypt).
  if (id === 'ossuary') addWaypointNear(zone, Math.floor(zone.start.x / TILE) + 4, Math.floor(zone.start.y / TILE));
  if (id === 'choir') addWaypointNear(zone, Math.floor(zone.start.x / TILE) + 3, Math.floor(zone.start.y / TILE) + 1);

  markSolidProps(zone);
  zone.seed = seed;
  zone.spawnPoints = {
    west: { x: 5 * TILE, y: Math.floor(zone.h / 2) * TILE },
    gate: { x: (zone.w - 4) * TILE, y: Math.floor(zone.h / 2) * TILE },
    north: { x: zone.start.x, y: zone.start.y + TILE * 2 },
    crypt: { x: zone.start.x, y: zone.start.y + TILE * 2 },
    stairs: { x: zone.start.x, y: zone.start.y },
    default: { x: zone.start.x, y: zone.start.y },
  };
  if (id === 'ossuary') {
    zone.spawnPoints.north = { x: zone.start.x, y: zone.start.y + TILE };
  }
  if (id === 'choir') {
    zone.spawnPoints.north = { x: zone.start.x, y: zone.start.y + TILE };
  }
  if (id === 'moor') {
    zone.spawnPoints.crypt = { x: zone.w * TILE - 6 * TILE, y: Math.floor(zone.h / 2) * TILE };
    zone.spawnPoints.west = { x: 5 * TILE, y: Math.floor(zone.h / 2) * TILE };
  }
  if (id === 'town') {
    zone.spawnPoints.gate = { x: (zone.w - 5) * TILE, y: 12 * TILE };
  }
  return zone;
}

export function markSeen(zone, playerX, playerY, radius = 6.5) {
  const { tx, ty } = pixelToTile(playerX, playerY);
  const r = Math.ceil(radius);
  let added = false;
  for (let y = ty - r; y <= ty + r; y += 1) {
    for (let x = tx - r; x <= tx + r; x += 1) {
      if (x < 0 || y < 0 || x >= zone.w || y >= zone.h) continue;
      if (Math.hypot(x - tx, y - ty) > radius) continue;
      const index = y * zone.w + x;
      if (!zone.seen[index]) {
        zone.seen[index] = 1;
        added = true;
      }
    }
  }
  return added;
}

export function lineOfSight(zone, ax, ay, bx, by) {
  const a = pixelToTile(ax, ay);
  const b = pixelToTile(bx, by);
  let x = a.tx;
  let y = a.ty;
  const dx = Math.abs(b.tx - x);
  const dy = Math.abs(b.ty - y);
  const sx = x < b.tx ? 1 : -1;
  const sy = y < b.ty ? 1 : -1;
  let err = dx - dy;
  let guard = 0;
  while (guard < 200) {
    guard += 1;
    if (x === b.tx && y === b.ty) return true;
    const tile = tileAt(zone, x, y);
    if (tile === T.WALL || tile === T.VOID) return false;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
  return false;
}

/**
 * A* over the tile grid. Returns tile coords from start to goal (excluding the
 * starting tile), or null when there is no route.
 */
export function findPath(zone, startX, startY, goalX, goalY) {
  const sx = clamp(Math.floor(startX / TILE), 0, zone.w - 1);
  const sy = clamp(Math.floor(startY / TILE), 0, zone.h - 1);
  const gx = clamp(Math.floor(goalX / TILE), 0, zone.w - 1);
  const gy = clamp(Math.floor(goalY / TILE), 0, zone.h - 1);
  if (!isWalkable(zone, gx, gy)) return null;
  if (sx === gx && sy === gy) return [{ x: gx, y: gy }];

  const size = zone.w * zone.h;
  const open = [{ x: sx, y: sy, g: 0, f: 0 }];
  const best = new Float32Array(size).fill(Infinity);
  const came = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const startIdx = sy * zone.w + sx;
  best[startIdx] = 0;

  const heur = (x, y) => {
    const dx = Math.abs(x - gx);
    const dy = Math.abs(y - gy);
    return (dx + dy) + (Math.SQRT2 - 2) * Math.min(dx, dy);
  };

  let iterations = 0;
  while (open.length && iterations < 12000) {
    iterations += 1;
    let bestIndex = 0;
    for (let i = 1; i < open.length; i += 1) {
      if (open[i].f < open[bestIndex].f) bestIndex = i;
    }
    const current = open.splice(bestIndex, 1)[0];
    const ci = current.y * zone.w + current.x;
    if (closed[ci]) continue;
    closed[ci] = 1;
    if (current.x === gx && current.y === gy) {
      const path = [];
      let node = ci;
      while (node !== startIdx && node !== -1) {
        path.push({ x: node % zone.w, y: (node / zone.w) | 0 });
        node = came[node];
      }
      path.reverse();
      return path.length ? path : null;
    }
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue;
        const nx = current.x + dx;
        const ny = current.y + dy;
        if (!isWalkable(zone, nx, ny)) continue;
        if (dx && dy) {
          if (!isWalkable(zone, current.x + dx, current.y) || !isWalkable(zone, current.x, current.y + dy)) continue;
        }
        const ni = ny * zone.w + nx;
        if (closed[ni]) continue;
        const step = (dx && dy ? Math.SQRT2 : 1) * tileCost(zone, nx, ny);
        const tentative = current.g + step;
        if (tentative >= best[ni]) continue;
        best[ni] = tentative;
        came[ni] = ci;
        open.push({ x: nx, y: ny, g: tentative, f: tentative + heur(nx, ny) * 1.05 });
      }
    }
  }
  return null;
}

export function randomWalkableNear(zone, x, y, radiusTiles = 6, rng) {
  const { tx, ty } = pixelToTile(x, y);
  for (let i = 0; i < 40; i += 1) {
    const nx = tx + Math.round((rng ? rng.range(-1, 1) : Math.random() * 2 - 1) * radiusTiles);
    const ny = ty + Math.round((rng ? rng.range(-1, 1) : Math.random() * 2 - 1) * radiusTiles);
    if (isWalkable(zone, nx, ny)) return tileCenter(nx, ny);
  }
  return { x, y };
}
