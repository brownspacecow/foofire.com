/* Foos — pixel-art scene drawing. All scenes use a 640 x 416 buffer. */

import { creatureSprite, drawSprite, personSprite } from './sprites.js';
import { SPECIES } from './content.js';

export const VIEW_W = 640;
export const VIEW_H = 416;
export const TILE = 32;

export const THEMES = {
  meadow: {
    ground: '#2f6b3a', groundAlt: '#357641', tuft: '#1c4a2c', tuftLight: '#5fae52',
    tall: '#1b4c2d', tallBlade: '#4c9b4d', tallTip: '#b7ea74',
    path: '#b78854', pathAlt: '#9b6f43', pathSpeck: '#d8b078', pathDark: '#7e5936',
    stone: '#6f768f', stoneLight: '#9aa2bc', stoneDark: '#3c425d',
    water: '#255e8c', waterLight: '#7ac7e8', waterDark: '#173e63',
    treeDark: '#173c28', treeMid: '#245c36', treeLight: '#4b9146', trunk: '#5b3a26',
    rock: '#6a6b84', rockLight: '#9b9cb8', rockDark: '#3c3b52',
    flowers: ['#fff1cf', '#ff8a8a', '#ffd166'], roof: '#a6413b', roofDark: '#6e2828', wall: '#f0dcc0',
    bridge: '#8f603f', bridgeLight: '#c28f5c', bridgeDark: '#593a27',
    battleGround: '#2f6b3a', battleGroundDark: '#1d452b', battleAccent: '#5fae52',
  },
  marsh: {
    ground: '#275a4d', groundAlt: '#2d6556', tuft: '#173e36', tuftLight: '#53a58d',
    tall: '#163f39', tallBlade: '#2d7d70', tallTip: '#8ee6c6',
    path: '#968a6b', pathAlt: '#7d7257', pathSpeck: '#c5b895', pathDark: '#5c5340',
    stone: '#687b88', stoneLight: '#94aab5', stoneDark: '#3a4b58',
    water: '#1d4b6f', waterLight: '#74c4df', waterDark: '#122f4a',
    treeDark: '#153c38', treeMid: '#205a50', treeLight: '#3e8e7c', trunk: '#4b3a2b',
    rock: '#60727c', rockLight: '#90a5b0', rockDark: '#36464f',
    flowers: ['#bff5ff', '#ffffff', '#ffd166'], roof: '#3f5f8f', roofDark: '#263c5e', wall: '#d5e2dd',
    bridge: '#8a633f', bridgeLight: '#c49461', bridgeDark: '#503a27',
    battleGround: '#23524b', battleGroundDark: '#153734', battleAccent: '#53a58d',
  },
  peak: {
    ground: '#5c3d34', groundAlt: '#67453a', tuft: '#3f2925', tuftLight: '#a86547',
    tall: '#482a2d', tallBlade: '#9c4b35', tallTip: '#ffc15e',
    path: '#8c6c52', pathAlt: '#735742', pathSpeck: '#c29a76', pathDark: '#543e30',
    stone: '#625a74', stoneLight: '#9389a8', stoneDark: '#3c354c',
    water: '#542f4a', waterLight: '#e07b7b', waterDark: '#341e33',
    treeDark: '#25203a', treeMid: '#38304f', treeLight: '#665075', trunk: '#3f2b29',
    rock: '#514a63', rockLight: '#837a98', rockDark: '#2c283c',
    flowers: ['#ffd166', '#ff8a5c', '#fff1cf'], roof: '#7a4a8c', roofDark: '#4c2c5e', wall: '#d9c8c0',
    bridge: '#7c5c46', bridgeLight: '#b38a69', bridgeDark: '#4b372b',
    battleGround: '#4d3335', battleGroundDark: '#2e1e24', battleAccent: '#d66a42',
  },
};

const hash = (x, y, seed = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

function drawBase(ctx, x, y, theme, alt = false) {
  ctx.fillStyle = alt ? theme.groundAlt : theme.ground;
  ctx.fillRect(x, y, TILE, TILE);
  for (let i = 0; i < 7; i += 1) {
    const px = Math.floor(hash(x, y, i) * 28) + 2;
    const py = Math.floor(hash(x, y, i + 20) * 28) + 2;
    ctx.fillStyle = i % 3 === 0 ? theme.tuftLight : theme.tuft;
    ctx.fillRect(x + px, y + py, 2, 2);
  }
}

function drawTree(ctx, x, y, theme, variant) {
  drawBase(ctx, x, y, theme, variant % 2 === 1);
  ctx.fillStyle = 'rgba(4, 6, 16, 0.25)';
  ctx.fillRect(x + 12, y + 27, 16, 4);
  ctx.fillStyle = theme.trunk;
  ctx.fillRect(x + 13, y + 18, 6, 11);
  ctx.fillStyle = theme.treeDark;
  ctx.fillRect(x + 5, y + 5, 22, 16);
  ctx.fillRect(x + 2, y + 9, 28, 8);
  ctx.fillRect(x + 8, y + 2, 16, 5);
  ctx.fillRect(x + 9, y + 20, 14, 3);
  ctx.fillStyle = theme.treeMid;
  ctx.fillRect(x + 6, y + 7, 15, 10);
  ctx.fillRect(x + 11, y + 4, 10, 5);
  ctx.fillRect(x + 4, y + 11, 8, 4);
  ctx.fillStyle = theme.treeLight;
  ctx.fillRect(x + 9, y + 6, 5, 3);
  ctx.fillRect(x + 18, y + 9, 4, 3);
  ctx.fillRect(x + 7, y + 13, 3, 2);
  if (variant === 2) {
    ctx.fillStyle = theme.treeLight;
    ctx.fillRect(x + 20, y + 15, 2, 2);
    ctx.fillRect(x + 4, y + 17, 2, 2);
  }
}

function drawTallGrass(ctx, x, y, theme) {
  ctx.fillStyle = theme.tall;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(x, y + 27, TILE, 5);
  for (let i = 0; i < 4; i += 1) {
    const bx = x + 3 + i * 7 + ((x + y + i) % 2);
    const by = y + 20 - (i % 2) * 3;
    ctx.fillStyle = theme.tallBlade;
    ctx.fillRect(bx, by, 3, 10);
    ctx.fillRect(bx + 2, by - 5, 3, 6);
    ctx.fillStyle = theme.tallTip;
    ctx.fillRect(bx + 3, by - 7, 2, 3);
    ctx.fillStyle = theme.tuft;
    ctx.fillRect(bx - 2, by + 5, 2, 5);
  }
}

function drawPath(ctx, x, y, theme) {
  ctx.fillStyle = theme.path;
  ctx.fillRect(x, y, TILE, TILE);
  const edge = (x + y) % 2 === 0;
  ctx.fillStyle = theme.pathAlt;
  if (edge) ctx.fillRect(x, y + 29, TILE, 3);
  else ctx.fillRect(x + 29, y, 3, TILE);
  for (let i = 0; i < 5; i += 1) {
    const px = Math.floor(hash(x, y, i + 4) * 26) + 3;
    const py = Math.floor(hash(x, y, i + 30) * 26) + 3;
    ctx.fillStyle = i % 2 ? theme.pathSpeck : theme.pathDark;
    ctx.fillRect(x + px, y + py, i % 2 ? 3 : 2, 2);
  }
}

function drawStone(ctx, x, y, theme) {
  ctx.fillStyle = theme.stone;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = theme.stoneDark;
  ctx.fillRect(x, y, TILE, 2);
  ctx.fillRect(x, y, 2, TILE);
  ctx.fillRect(x, y + 15, TILE, 2);
  ctx.fillRect(x + 15, y, 2, 15);
  ctx.fillRect(x + 7, y + 17, 2, 15);
  ctx.fillRect(x + 23, y + 17, 2, 15);
  ctx.fillStyle = theme.stoneLight;
  ctx.fillRect(x + 4, y + 4, 8, 2);
  ctx.fillRect(x + 19, y + 19, 7, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(x + 2, y + 30, TILE - 2, 2);
}

function drawFlowers(ctx, x, y, theme) {
  drawBase(ctx, x, y, theme, true);
  const spots = [[6, 8], [21, 12], [12, 22], [25, 24]];
  spots.forEach(([dx, dy], i) => {
    const color = theme.flowers[(x + y + i) % theme.flowers.length];
    ctx.fillStyle = theme.tuft;
    ctx.fillRect(x + dx + 1, y + dy + 2, 2, 5);
    ctx.fillStyle = color;
    ctx.fillRect(x + dx - 1, y + dy, 2, 2);
    ctx.fillRect(x + dx + 2, y + dy, 2, 2);
    ctx.fillRect(x + dx + 1, y + dy - 2, 2, 2);
    ctx.fillStyle = theme.tuftLight;
    ctx.fillRect(x + dx, y + dy + 1, 2, 2);
  });
}

function drawWater(ctx, x, y, theme, time) {
  ctx.fillStyle = theme.water;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = theme.waterDark;
  ctx.fillRect(x, y, TILE, 3);
  ctx.fillRect(x, y + 29, TILE, 3);
  const phase = Math.floor(time / 420 + (x + y) * 0.05) % 3;
  ctx.fillStyle = theme.waterLight;
  ctx.fillRect(x + 4 + phase * 3, y + 8, 9, 2);
  ctx.fillRect(x + 17 - phase * 2, y + 17, 11, 2);
  ctx.fillRect(x + 8 + phase, y + 24, 7, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x + 6 + phase * 3, y + 8, 3, 1);
}

function drawBridge(ctx, x, y, theme) {
  ctx.fillStyle = theme.bridgeDark;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = theme.bridge;
  for (let i = 0; i < 4; i += 1) ctx.fillRect(x + i * 8 + 1, y, 6, TILE);
  ctx.fillStyle = theme.bridgeLight;
  ctx.fillRect(x, y + 3, TILE, 2);
  ctx.fillRect(x, y + 28, TILE, 2);
  ctx.fillStyle = theme.bridgeDark;
  ctx.fillRect(x, y + 12, TILE, 2);
  ctx.fillRect(x, y + 20, TILE, 2);
}

function drawRock(ctx, x, y, theme) {
  ctx.fillStyle = theme.groundAlt;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = theme.rockDark;
  ctx.fillRect(x + 2, y + 20, 28, 10);
  ctx.fillRect(x + 4, y + 7, 24, 16);
  ctx.fillRect(x + 8, y + 3, 16, 6);
  ctx.fillStyle = theme.rock;
  ctx.fillRect(x + 6, y + 8, 20, 12);
  ctx.fillRect(x + 10, y + 5, 12, 5);
  ctx.fillRect(x + 4, y + 22, 24, 5);
  ctx.fillStyle = theme.rockLight;
  ctx.fillRect(x + 9, y + 7, 8, 3);
  ctx.fillRect(x + 20, y + 11, 4, 3);
  ctx.fillRect(x + 6, y + 23, 5, 2);
  ctx.fillStyle = theme.rockDark;
  ctx.fillRect(x + 13, y + 15, 3, 7);
}

function drawHouse(ctx, x, y, theme) {
  ctx.fillStyle = theme.wall;
  ctx.fillRect(x, y + 14, TILE, 18);
  ctx.fillStyle = theme.roofDark;
  ctx.fillRect(x, y, TILE, 16);
  ctx.fillStyle = theme.roof;
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      ctx.fillRect(x + 2 + c * 8 + (r % 2) * 2, y + 2 + r * 5, 5, 3);
    }
  }
  ctx.fillStyle = theme.wall;
  ctx.fillRect(x, y + 14, 4, 3);
  ctx.fillRect(x + 28, y + 14, 4, 3);
  ctx.fillStyle = theme.roofDark;
  ctx.fillRect(x + 5, y + 20, 7, 10);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x + 23, y + 21, 5, 5);
  ctx.fillStyle = theme.roofDark;
  ctx.fillRect(x + 25, y + 21, 1, 5);
  ctx.fillRect(x + 23, y + 23, 5, 1);
}

export function tileChar(map, x, y) {
  return map.rows[y]?.[x] || '#';
}

export function drawMap(ctx, map, time = 0) {
  const theme = THEMES[map.theme] || THEMES.meadow;
  for (let y = 0; y < map.rows.length; y += 1) {
    const row = map.rows[y];
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      const px = x * TILE;
      const py = y * TILE;
      const variant = (x * 7 + y * 13) % 3;
      if (ch === '#') drawTree(ctx, px, py, theme, variant);
      else if (ch === ',') drawTallGrass(ctx, px, py, theme);
      else if (ch === '_') drawPath(ctx, px, py, theme);
      else if (ch === 's') drawStone(ctx, px, py, theme);
      else if (ch === 'f') drawFlowers(ctx, px, py, theme);
      else if (ch === '~') drawWater(ctx, px, py, theme, time);
      else if (ch === '=') drawBridge(ctx, px, py, theme);
      else if (ch === '^') drawRock(ctx, px, py, theme);
      else if (ch === 'h') drawHouse(ctx, px, py, theme);
      else drawBase(ctx, px, py, theme, variant === 2);
    }
  }
  // A soft dark edge frames the map like an old cartridge screen.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(4, 5, 16, 0.25)');
  grad.addColorStop(0.12, 'rgba(4, 5, 16, 0)');
  grad.addColorStop(0.88, 'rgba(4, 5, 16, 0)');
  grad.addColorStop(1, 'rgba(4, 5, 16, 0.32)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawShadow(ctx, cx, by, w = 22) {
  ctx.fillStyle = 'rgba(3, 4, 14, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, by, w, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWaystone(ctx, px, py, time, shrine = false) {
  const cx = px + 16;
  const pulse = Math.floor(time / 360) % 2;
  drawShadow(ctx, cx, py + 29, 16);
  // pedestal
  ctx.fillStyle = '#2b2f4c';
  ctx.fillRect(cx - 11, py + 21, 22, 8);
  ctx.fillStyle = '#565c85';
  ctx.fillRect(cx - 9, py + 19, 18, 5);
  ctx.fillStyle = '#9da6d6';
  ctx.fillRect(cx - 7, py + 19, 14, 2);
  // obelisk / shrine bowl
  ctx.fillStyle = '#1b1d38';
  ctx.fillRect(cx - 6, py + 8, 12, 12);
  ctx.fillStyle = shrine ? '#d8a34b' : '#5a6ea8';
  ctx.fillRect(cx - 4, py + 9, 8, 10);
  ctx.fillStyle = shrine ? '#ffe39a' : '#a3c9ff';
  ctx.fillRect(cx - 4, py + 9, 2, 10);
  // glow
  const glow = shrine ? '#ffb347' : '#7fe1ff';
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 4, py + 1, 8, 8);
  ctx.fillRect(cx - 2, py - 2 - pulse, 4, 6);
  ctx.fillRect(cx - 6, py + 3 + pulse, 12, 4);
  ctx.fillStyle = shrine ? '#fff7cf' : '#e9fbff';
  ctx.fillRect(cx - 2, py + 1, 4, 4);
  ctx.fillRect(cx - 1, py + 4, 2, 2);
  if (pulse) {
    ctx.fillRect(cx - 10, py + 1, 2, 2);
    ctx.fillRect(cx + 8, py - 1, 2, 2);
  }
}

function drawSign(ctx, px, py) {
  drawShadow(ctx, px + 16, py + 29, 13);
  ctx.fillStyle = '#4b3122';
  ctx.fillRect(px + 14, py + 14, 4, 16);
  ctx.fillStyle = '#7b5335';
  ctx.fillRect(px + 5, py + 8, 22, 11);
  ctx.fillStyle = '#c49461';
  ctx.fillRect(px + 6, py + 9, 20, 3);
  ctx.fillStyle = '#3b261c';
  ctx.fillRect(px + 9, py + 14, 14, 1);
  ctx.fillRect(px + 9, py + 17, 9, 1);
}

function drawBeacon(ctx, px, py, time, lit) {
  const cx = px + 16;
  drawShadow(ctx, cx, py + 30, 18);
  ctx.fillStyle = '#2a2c46';
  ctx.fillRect(cx - 12, py + 13, 24, 19);
  ctx.fillStyle = '#666a94';
  ctx.fillRect(cx - 10, py + 15, 7, 17);
  ctx.fillStyle = '#1b1d34';
  ctx.fillRect(cx - 4, py + 21, 9, 11);
  ctx.fillRect(cx - 11, py + 11, 22, 4);
  ctx.fillStyle = '#9397c2';
  ctx.fillRect(cx - 9, py + 11, 18, 2);
  const pulse = Math.floor(time / 300) % 2;
  if (lit) {
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(cx - 7, py - 2, 14, 13);
    ctx.fillStyle = '#ffe39a';
    ctx.fillRect(cx - 4, py - 4 - pulse, 8, 12);
    ctx.fillStyle = '#fff9e0';
    ctx.fillRect(cx - 2, py, 4, 5);
    ctx.fillStyle = '#7fe1ff';
    ctx.fillRect(cx - 10, py + 2 + pulse, 3, 3);
    ctx.fillRect(cx + 8, py - 1, 3, 3);
  } else {
    ctx.fillStyle = '#3a2460';
    ctx.fillRect(cx - 8, py - 3, 16, 14);
    ctx.fillStyle = '#6c45a8';
    ctx.fillRect(cx - 5, py - 5 + pulse, 10, 13);
    ctx.fillStyle = '#ff4f7b';
    ctx.fillRect(cx - 3, py + 1, 2, 3);
    ctx.fillRect(cx + 2, py + 1, 2, 3);
    ctx.fillStyle = '#b993ff';
    ctx.fillRect(cx - 11, py + 1 - pulse, 3, 3);
    ctx.fillRect(cx + 9, py + 3, 3, 2);
  }
}

export function drawWorldScene(ctx, { map, state, entities, time = 0, reducedMotion = false }) {
  drawMap(ctx, map, reducedMotion ? 0 : time);
  const sorted = entities.slice().sort((a, b) => a.y - b.y);
  for (const ent of sorted) {
    const px = ent.x * TILE;
    const py = ent.y * TILE;
    if (ent.kind === 'shrine' || ent.kind === 'waystone') {
      drawWaystone(ctx, px, py, time, ent.kind === 'shrine');
    } else if (ent.kind === 'sign') {
      drawSign(ctx, px, py);
    } else if (ent.kind === 'beacon') {
      drawBeacon(ctx, px, py, time, Boolean(state.flags?.gloamDefeated));
    } else if (ent.palette) {
      drawShadow(ctx, px + 16, py + 29, 13);
      const sprite = personSprite(ent.palette, ent.facing || 'down');
      drawSprite(ctx, sprite, px, py - 2, 2, sprite.flip);
    }
  }
  // player
  const ppx = state.x * TILE;
  const ppy = state.y * TILE;
  const bob = state.bob && !reducedMotion ? -1 : 0;
  drawShadow(ctx, ppx + 16, ppy + 29, 13);
  const sprite = personSprite('player', state.facing || 'down');
  drawSprite(ctx, sprite, ppx, ppy - 2 + bob, 2, sprite.flip);
}

function drawPixelCircle(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, Math.max(2, r * 0.34), 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBattleBackdrop(ctx, themeName, time, reducedMotion) {
  const theme = THEMES[themeName] || THEMES.meadow;
  ctx.fillStyle = '#070818';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const bands = ['#0a0c24', '#0e1232', '#141a44', '#1c2456'];
  bands.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 88 - (4 - i) * 26, VIEW_W, 26);
  });
  for (let i = 0; i < 46; i += 1) {
    const sx = Math.floor(hash(i, 1, 3) * VIEW_W);
    const sy = Math.floor(hash(i, 2, 7) * 210) + 6;
    const tw = Math.floor(time / 500 + i) % 5 === 0;
    ctx.fillStyle = tw ? '#fff7cf' : i % 4 === 0 ? '#b7c7ff' : '#6672ad';
    ctx.fillRect(sx, sy, tw ? 3 : 2, tw ? 3 : 2);
  }
  // moon
  const mx = 530;
  const my = 62;
  ctx.fillStyle = '#fff1cf';
  for (let yy = -22; yy <= 22; yy += 2) {
    const half = Math.floor(Math.sqrt(Math.max(0, 22 * 22 - yy * yy)));
    ctx.fillRect(mx - half, my + yy, half * 2, 2);
  }
  ctx.fillStyle = '#d9cbb8';
  ctx.fillRect(mx - 9, my - 8, 6, 5);
  ctx.fillRect(mx + 4, my + 5, 8, 5);
  ctx.fillRect(mx + 2, my - 13, 4, 3);
  // mountains
  ctx.fillStyle = '#11132e';
  for (let i = 0; i < 8; i += 1) {
    const bx = i * 96 - 30;
    const peak = 140 + (i % 3) * 22;
    for (let yy = 0; yy < 26; yy += 2) {
      const w = 96 + yy * 5;
      ctx.fillRect(bx - yy * 2.5, peak + yy, w, 2);
    }
  }
  ctx.fillStyle = '#1a1e42';
  ctx.fillRect(0, 214, VIEW_W, 50);
  // ruined castle silhouette
  ctx.fillStyle = '#0c0e26';
  ctx.fillRect(46, 154, 18, 104);
  ctx.fillRect(64, 172, 42, 86);
  ctx.fillRect(106, 146, 20, 112);
  ctx.fillRect(30, 184, 20, 74);
  for (let i = 0; i < 5; i += 1) ctx.fillRect(46 + i * 6, 146, 4, 8);
  for (let i = 0; i < 4; i += 1) ctx.fillRect(30 + i * 6, 178, 3, 6);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(72, 190, 4, 6);
  ctx.fillRect(96, 204, 4, 5);
  // ground
  ctx.fillStyle = theme.battleGround;
  ctx.fillRect(0, 256, VIEW_W, VIEW_H - 256);
  ctx.fillStyle = theme.battleGroundDark;
  ctx.fillRect(0, 256, VIEW_W, 5);
  for (let i = 0; i < 80; i += 1) {
    const gx = Math.floor(hash(i, 8, 1) * VIEW_W);
    const gy = 266 + Math.floor(hash(i, 9, 2) * 140);
    ctx.fillStyle = i % 4 === 0 ? theme.battleAccent : theme.battleGroundDark;
    ctx.fillRect(gx, gy, 2, i % 3 === 0 ? 4 : 2);
  }
  // stone fight rings
  drawPixelCircle(ctx, 445, 254, 88, 'rgba(4,5,16,0.35)');
  drawPixelCircle(ctx, 445, 250, 80, theme.battleAccent);
  drawPixelCircle(ctx, 445, 249, 70, theme.battleGround + '');
  drawPixelCircle(ctx, 445, 247, 68, theme.battleGroundDark);
  drawPixelCircle(ctx, 178, 386, 96, 'rgba(4,5,16,0.35)');
  drawPixelCircle(ctx, 178, 380, 88, theme.battleAccent);
  drawPixelCircle(ctx, 178, 379, 78, theme.battleGround);
  drawPixelCircle(ctx, 178, 377, 76, theme.battleGroundDark);
  // foreground fog
  ctx.fillStyle = 'rgba(120, 140, 220, 0.08)';
  for (let i = 0; i < 5; i += 1) {
    const fx = i * 150 - 40;
    const fo = reducedMotion ? 0 : Math.round(Math.sin(time / 1600 + i) * 4);
    ctx.fillRect(fx + fo, 330, 110, 4);
    ctx.fillRect(fx + 24 - fo, 342, 70, 3);
  }
}

export function drawBattleScene(ctx, { enemy, player, themeName = 'meadow', time = 0, fx = {}, kind = 'wild', reducedMotion = false }) {
  drawBattleBackdrop(ctx, kind === 'boss' ? 'peak' : themeName, time, reducedMotion);
  if (!enemy || !player) return;

  const bob = (amp, phase) => (reducedMotion ? 0 : Math.round(Math.sin(time / 520 + phase) * amp));
  const hit = (until) => !reducedMotion && until > time;
  const shake = (until) => (hit(until) ? (Math.floor(time / 45) % 2 === 0 ? -6 : 6) : 0);

  // enemy
  const enemyBoss = kind === 'boss' || enemy.speciesId === 'gloamhart';
  const eScale = enemyBoss ? 8 : 6;
  const eX = 445 - 8 * eScale + shake(fx.enemyHitUntil);
  const eY = (enemyBoss ? 248 : 250) - 16 * eScale + bob(2, 0);
  if (fx.enemyFaintUntil > time && !reducedMotion) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawSprite(ctx, creatureSprite(enemy.speciesId), eX, eY + 20, eScale);
    ctx.restore();
  } else {
    drawSprite(ctx, creatureSprite(enemy.speciesId), eX, eY, eScale);
  }
  if (hit(fx.enemyHitUntil)) drawImpact(ctx, 445, eY + 48, time, true);

  // thrown jar
  if (fx.jarUntil > time && fx.jarFrom && fx.jarTo) {
    const total = fx.jarDuration || 360;
    const p = 1 - Math.max(0, (fx.jarUntil - time) / total);
    const jx = fx.jarFrom.x + (fx.jarTo.x - fx.jarFrom.x) * p;
    const jy = fx.jarFrom.y + (fx.jarTo.y - fx.jarFrom.y) * p - Math.sin(p * Math.PI) * 70;
    drawPixelJar(ctx, Math.round(jx), Math.round(jy), fx.jarId);
  }

  // player Foo
  const pScale = 6;
  const pX = 178 - 8 * pScale + shake(fx.playerHitUntil);
  const pY = 382 - 16 * pScale + bob(2, 1.7);
  const flipPlayer = fx.playerFlip ?? true;
  drawSprite(ctx, creatureSprite(player.speciesId, flipPlayer), pX, pY, pScale);
  if (hit(fx.playerHitUntil)) drawImpact(ctx, 178, pY + 44, time, false);

  // damage numbers
  if (fx.pop && fx.pop.until > time) {
    const p = Math.max(0, (fx.pop.until - time) / 650);
    const cx = fx.pop.side === 'enemy' ? 445 : 178;
    const cy = (fx.pop.side === 'enemy' ? 118 : 242) - (1 - p) * 22;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p * 2.5);
    ctx.font = '20px "Press Start 2P", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#120b24';
    ctx.fillText(String(fx.pop.amount), cx + 3, cy + 3);
    ctx.fillStyle = fx.pop.mult > 1 ? '#ffd166' : fx.pop.mult < 1 ? '#a8c2e8' : '#fff7df';
    ctx.fillText(String(fx.pop.amount), cx, cy);
    ctx.restore();
  }
}

function drawImpact(ctx, cx, cy, time, onEnemy) {
  const dir = Math.floor(time / 45) % 2 === 0 ? -1 : 1;
  ctx.fillStyle = onEnemy ? '#fff1cf' : '#ff9a8a';
  ctx.fillRect(cx - 34, cy - 10, 12, 4);
  ctx.fillRect(cx + 22, cy + 16, 12, 4);
  ctx.fillRect(cx + dir * 26 - 3, cy - 30, 5, 5);
  ctx.fillRect(cx - dir * 20 - 2, cy + 34, 4, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(cx - 6, cy - 4, 5, 5);
  ctx.fillRect(cx + 8, cy + 10, 4, 4);
}

function drawPixelJar(ctx, cx, cy, jarId) {
  const main = jarId === 'moonjar' ? '#9ed8ff' : '#ffd166';
  const light = jarId === 'moonjar' ? '#e8f8ff' : '#fff5c2';
  ctx.fillStyle = '#141024';
  ctx.fillRect(cx - 8, cy - 10, 16, 20);
  ctx.fillRect(cx - 5, cy - 14, 10, 5);
  ctx.fillStyle = main;
  ctx.fillRect(cx - 6, cy - 8, 12, 16);
  ctx.fillRect(cx - 3, cy - 12, 6, 5);
  ctx.fillStyle = light;
  ctx.fillRect(cx - 4, cy - 5, 4, 5);
  ctx.fillStyle = '#fff';
  ctx.fillRect(cx + 1, cy + 2, 2, 2);
}

export function drawTitleScene(ctx, time = 0, reducedMotion = false) {
  ctx.fillStyle = '#070a1e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const sky = ['#080b22', '#0d1334', '#141c48', '#1d285e'];
  sky.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, i * 80, VIEW_W, 80);
  });
  for (let i = 0; i < 70; i += 1) {
    const sx = Math.floor(hash(i, 5, 1) * VIEW_W);
    const sy = Math.floor(hash(i, 6, 2) * 260);
    const tw = !reducedMotion && Math.floor(time / 500 + i * 3) % 7 === 0;
    ctx.fillStyle = tw ? '#fff7cf' : i % 5 === 0 ? '#8fc7ff' : '#6470b0';
    ctx.fillRect(sx, sy, tw ? 3 : 2, tw ? 3 : 2);
  }
  // moon
  const mx = 512;
  const my = 78;
  ctx.fillStyle = '#fff1cf';
  for (let yy = -28; yy <= 28; yy += 2) {
    const half = Math.floor(Math.sqrt(Math.max(0, 28 * 28 - yy * yy)));
    ctx.fillRect(mx - half, my + yy, half * 2, 2);
  }
  ctx.fillStyle = '#d9cbb8';
  ctx.fillRect(mx - 10, my - 10, 8, 6);
  ctx.fillRect(mx + 6, my + 4, 9, 6);
  // far mountains
  ctx.fillStyle = '#101532';
  for (let i = 0; i < 9; i += 1) {
    const bx = i * 84 - 30;
    const peak = 230 + (i % 3) * 20;
    for (let yy = 0; yy < 46; yy += 2) ctx.fillRect(bx - yy * 2.2, peak + yy, 120 + yy * 4.4, 2);
  }
  ctx.fillStyle = '#1a2045';
  for (let i = 0; i < 7; i += 1) {
    const bx = i * 104 - 20;
    const peak = 276 + (i % 2) * 18;
    for (let yy = 0; yy < 36; yy += 2) ctx.fillRect(bx - yy * 2.4, peak + yy, 150 + yy * 4.8, 2);
  }
  // beacon hill and tower
  ctx.fillStyle = '#0c1028';
  ctx.fillRect(0, 320, VIEW_W, 96);
  ctx.fillStyle = '#161c3a';
  ctx.fillRect(420, 298, 190, 30);
  ctx.fillRect(448, 278, 130, 24);
  const cx = 514;
  ctx.fillStyle = '#262b52';
  ctx.fillRect(cx - 16, 214, 32, 70);
  ctx.fillStyle = '#414884';
  ctx.fillRect(cx - 12, 218, 9, 62);
  ctx.fillStyle = '#181b36';
  ctx.fillRect(cx - 6, 244, 12, 40);
  ctx.fillStyle = '#5d66a8';
  ctx.fillRect(cx - 18, 210, 36, 6);
  const glow = reducedMotion ? 0 : Math.round(Math.sin(time / 420) * 2);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(cx - 12, 184 - glow, 24, 28);
  ctx.fillStyle = '#ffe39a';
  ctx.fillRect(cx - 7, 188 - glow, 14, 22);
  ctx.fillStyle = '#fffbe8';
  ctx.fillRect(cx - 3, 194 - glow, 6, 12);
  ctx.fillStyle = '#7fe1ff';
  ctx.fillRect(cx - 24, 198 + glow, 5, 5);
  ctx.fillRect(cx + 19, 188 - glow, 5, 5);
  // foreground trees
  ctx.fillStyle = '#080b1c';
  for (let i = 0; i < 12; i += 1) {
    const tx = i * 58 - 16;
    ctx.fillRect(tx + 8, 350, 10, 66);
    ctx.fillRect(tx, 328, 26, 34);
    ctx.fillRect(tx - 6, 340, 38, 18);
  }
  // road
  ctx.fillStyle = '#1b2142';
  for (let i = 0; i < 9; i += 1) {
    ctx.fillRect(280 - i * 8, 384 + i * 4, 90 + i * 16, 4);
  }
}

export function drawSpriteCenter(ctx, speciesId, cx, cy, scale = 4, flip = false) {
  drawSprite(ctx, creatureSprite(speciesId, flip), cx - 8 * scale, cy - 8 * scale, scale);
}

export function speciesName(id) {
  return SPECIES[id]?.name || id;
}
