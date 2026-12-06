/**
 * The look of Ashveil: painted canvas 2.5D. Terrain is baked once per zone,
 * creatures and props are drawn in depth order, then lamplight, fog, embers.
 */

import { TILE, T } from './world.js?v=13decac731';
import { clamp, dist, TAU, shade, alpha, mixHex } from './util.js?v=2f0a4b2956';
import { RARITY } from './items.js?v=79f459c2da';

const hash2 = (x, y, seed = 0) => {
  let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1442695041, 2246822519) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function shadow(ctx, x, y, rx, ry, a = 0.4) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawMinimap(canvas, game) {
  const ctx = canvas.getContext('2d');
  const zone = game.zone;
  const size = canvas.width;
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#0a0908';
  ctx.fillRect(0, 0, size, size);
  const scale = size / Math.max(zone.w, zone.h);
  const ox = (size - zone.w * scale) / 2;
  const oy = (size - zone.h * scale) / 2;
  const palette = zone.palette;
  for (let y = 0; y < zone.h; y += 1) {
    for (let x = 0; x < zone.w; x += 1) {
      if (!zone.seen[y * zone.w + x]) continue;
      const tile = zone.tiles[y * zone.w + x];
      if (tile === T.VOID) continue;
      if (tile === T.WALL) ctx.fillStyle = '#2b2620';
      else if (tile === T.WATER) ctx.fillStyle = '#1d2e33';
      else if (tile === T.STAIR_DOWN || tile === T.STAIR_UP) ctx.fillStyle = '#c9a86a';
      else if (tile === T.PATH) ctx.fillStyle = '#5a4b38';
      else ctx.fillStyle = palette.floor;
      ctx.fillRect(ox + x * scale, oy + y * scale, Math.ceil(scale), Math.ceil(scale));
    }
  }
  // Exits.
  for (const exit of zone.exits) {
    const x = ox + (exit.x / TILE) * scale;
    const y = oy + (exit.y / TILE) * scale;
    ctx.fillStyle = exit.kind === 'stairs' ? '#e8c27a' : '#7fc8ff';
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, TAU);
    ctx.fill();
  }
  // NPCs.
  for (const npc of zone.npcs) {
    ctx.fillStyle = '#8fe0b8';
    ctx.fillRect(ox + (npc.x / TILE) * scale - 2, oy + (npc.y / TILE) * scale - 2, 4, 4);
  }
  // Monsters, only those close enough to trouble you.
  for (const monster of game.monsters) {
    if (monster.dead) continue;
    if (dist(monster.x, monster.y, game.player.x, game.player.y) > 820) continue;
    ctx.fillStyle = monster.elite ? '#e6c766' : monster.kind === 'boss' ? '#c07bff' : '#c25a4a';
    const r = monster.kind === 'boss' ? 3.4 : 2;
    ctx.beginPath();
    ctx.arc(ox + (monster.x / TILE) * scale, oy + (monster.y / TILE) * scale, r, 0, TAU);
    ctx.fill();
  }
  if (game.loot.length) {
    for (const drop of game.loot) {
      if (drop.picked) continue;
      ctx.fillStyle = drop.item ? RARITY[drop.item.rarity].color : '#e8c766';
      ctx.fillRect(ox + (drop.x / TILE) * scale - 1.4, oy + (drop.y / TILE) * scale - 1.4, 2.8, 2.8);
    }
  }
  // Player arrow.
  const px = ox + (game.player.x / TILE) * scale;
  const py = oy + (game.player.y / TILE) * scale;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.player.facing + Math.PI / 2);
  ctx.fillStyle = '#f5e6c8';
  ctx.beginPath();
  ctx.moveTo(0, -4.5);
  ctx.lineTo(3.4, 3.6);
  ctx.lineTo(0, 2);
  ctx.lineTo(-3.4, 3.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Terrain baking                                                      */
/* ------------------------------------------------------------------ */

export function renderTerrain(zone) {
  const canvas = document.createElement('canvas');
  canvas.width = zone.w * TILE;
  canvas.height = zone.h * TILE;
  const ctx = canvas.getContext('2d');
  const palette = zone.palette;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, W, H);

  // Floors first.
  for (let y = 0; y < zone.h; y += 1) {
    for (let x = 0; x < zone.w; x += 1) {
      const tile = zone.tiles[y * zone.w + x];
      const px = x * TILE;
      const py = y * TILE;
      if (tile === T.VOID) continue;
      if (tile === T.WALL) continue;

      if (tile === T.WATER) {
        ctx.fillStyle = '#1a2b2e';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(120, 180, 190, 0.07)';
        for (let i = 0; i < 4; i += 1) {
          const wy = py + 10 + i * 14 + hash2(x, y + i) * 6;
          ctx.fillRect(px + 6 + hash2(x + i, y) * 18, wy, 18 + hash2(x, y + i * 3) * 22, 2);
        }
        // Shoreline: rims where the bog meets land.
        const neighbours = [
          [0, -1, 'top'],
          [0, 1, 'bottom'],
          [-1, 0, 'left'],
          [1, 0, 'right'],
        ];
        for (const [dx, dy, side] of neighbours) {
          const nt = zone.tiles[(y + dy) * zone.w + (x + dx)];
          if (nt === T.WATER || nt === T.VOID) continue;
          ctx.fillStyle = 'rgba(10, 18, 18, 0.55)';
          if (side === 'top') ctx.fillRect(px, py, TILE, 6);
          if (side === 'bottom') ctx.fillRect(px, py + TILE - 6, TILE, 6);
          if (side === 'left') ctx.fillRect(px, py, 6, TILE);
          if (side === 'right') ctx.fillRect(px + TILE - 6, py, 6, TILE);
          ctx.fillStyle = 'rgba(150, 200, 195, 0.12)';
          if (side === 'top') ctx.fillRect(px, py + 4, TILE, 2);
          if (side === 'bottom') ctx.fillRect(px, py + TILE - 6, TILE, 2);
          if (side === 'left') ctx.fillRect(px + 4, py, 2, TILE);
          if (side === 'right') ctx.fillRect(px + TILE - 6, py, 2, TILE);
        }
        continue;
      }

      let base = palette.floor;
      if (tile === T.PATH) base = palette.path;
      if (tile === T.RUBBLE) base = palette.rubble;
      if (tile === T.STAIR_DOWN || tile === T.STAIR_UP) base = palette.floor;

      const n = hash2(x, y);
      // Smooth, tile-crossing brightness variation (blocky noise reads as a grid).
      const gx = x / 7;
      const gy = y / 7;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const fx = gx - x0;
      const fy = gy - y0;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const h00 = hash2(x0, y0, 9);
      const h10 = hash2(x0 + 1, y0, 9);
      const h01 = hash2(x0, y0 + 1, 9);
      const h11 = hash2(x0 + 1, y0 + 1, 9);
      const top = h00 + (h10 - h00) * sx;
      const bottom = h01 + (h11 - h01) * sx;
      const region = top + (bottom - top) * sy;
      const variation = (n - 0.5) * 0.03 + (region - 0.5) * 0.12;
      ctx.fillStyle = shade(base, variation);
      ctx.fillRect(px, py, TILE + 1, TILE + 1);

      if (zone.kind === 'town' || zone.kind === 'dungeon' || zone.kind === 'arena') {
        // Cobbles / flagstones, individually shaded.
        const cells = 4;
        const cell = TILE / cells;
        ctx.fillStyle = palette.mortar;
        ctx.fillRect(px, py, TILE, TILE);
        for (let sy = 0; sy < cells; sy += 1) {
          for (let sx = 0; sx < cells; sx += 1) {
            const n2 = hash2(x * cells + sx, y * cells + sy, 21);
            const stone = shade(base, (n2 - 0.5) * 0.26);
            const ox = px + sx * cell + (sy % 2 ? cell * 0.2 : 0);
            const oy = py + sy * cell;
            if (n2 < 0.09) continue; // a missing stone here and there
            const cx2 = ox + cell * (0.44 + n2 * 0.12);
            const cy2 = oy + cell * (0.44 + (1 - n2) * 0.12);
            const rx = cell * (0.29 + n2 * 0.17);
            const ry = cell * (0.27 + n2 * 0.16);
            ctx.fillStyle = stone;
            ctx.beginPath();
            ctx.ellipse(cx2, cy2, rx, ry, (n2 - 0.5) * 1.2, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(cx2 - 0.4, cy2 - 0.6, rx * 0.9, ry * 0.86, (n2 - 0.5) * 0.5, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
          }
        }
        // Wear and moss in the joints.
        if (n > 0.78) {
          ctx.fillStyle = alpha(zone.kind === 'arena' ? '#5b4462' : '#4a5138', 0.35);
          ctx.fillRect(px + 6, py + TILE - 12, TILE * 0.4, 4);
        }
      } else {
        // Moorland: soft moss patches, tufts, pebbles, wheel ruts on the road.
        for (let i = 0; i < 2; i += 1) {
          const n2 = hash2(x + i * 7, y + i * 3, 31);
          ctx.fillStyle = alpha(n2 > 0.5 ? '#252d22' : '#4d573c', 0.11);
          ctx.beginPath();
          ctx.ellipse(px + 12 + n2 * (TILE - 24), py + 10 + hash2(x, y + i, 32) * (TILE - 20), 16 + n2 * 14, 10 + n2 * 8, n2 * 3, 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = shade(base, 0.18);
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1.3;
        const tufts = 3 + Math.floor(n * 3);
        for (let i = 0; i < tufts; i += 1) {
          const gx = px + hash2(x + i, y, 7) * TILE;
          const gy = py + hash2(x, y + i, 8) * TILE;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + (hash2(i, x + y) - 0.5) * 7, gy - 5 - hash2(i, y, 2) * 5);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (tile === T.PATH) {
          // Worn edges where the road gives way to turf, plus pressed stones.
          const isPath = (dx, dy) => {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= zone.w || ny >= zone.h) return true;
            return zone.tiles[ny * zone.w + nx] === T.PATH;
          };
          ctx.fillStyle = 'rgba(38, 38, 27, 0.4)';
          if (!isPath(0, -1)) ctx.fillRect(px, py, TILE, 5);
          if (!isPath(0, 1)) ctx.fillRect(px, py + TILE - 5, TILE, 5);
          if (!isPath(-1, 0)) ctx.fillRect(px, py, 5, TILE);
          if (!isPath(1, 0)) ctx.fillRect(px + TILE - 5, py, 5, TILE);
          for (let i = 0; i < 2; i += 1) {
            const sn = hash2(x + i * 5, y - i * 3, 61);
            if (sn > 0.55) {
              ctx.fillStyle = 'rgba(96, 94, 78, 0.5)';
              ctx.beginPath();
              ctx.ellipse(px + 10 + sn * (TILE - 20), py + 12 + hash2(y, x + i, 62) * (TILE - 24), 3.2, 2.2, sn, 0, TAU);
              ctx.fill();
            }
          }
        }
        if (hash2(x, y, 44) > 0.72) {
          ctx.fillStyle = '#5a5c4c';
          ctx.beginPath();
          ctx.ellipse(px + hash2(x, y, 45) * TILE, py + hash2(y, x, 46) * TILE, 3, 2.2, 0, 0, TAU);
          ctx.fill();
        }
      }

      if (tile === T.STAIR_UP || tile === T.STAIR_DOWN) {
        const down = tile === T.STAIR_DOWN;
        for (let i = 0; i < 4; i += 1) {
          const stepY = py + i * (TILE / 4);
          ctx.fillStyle = shade(palette.wallTop, down ? 0.16 - i * 0.04 : -0.05 + i * 0.05);
          ctx.fillRect(px + 5, stepY + 4, TILE - 10, TILE / 4 - 6);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(px + 5, stepY + TILE / 4 - 3, TILE - 10, 3);
        }
        ctx.strokeStyle = 'rgba(255, 200, 130, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 6, py + 5, TILE - 12, TILE - 10);
      }

      // Cracks and small rubble on plain floor.
      if (hash2(x, y, 11) > 0.86 && tile !== T.STAIR_DOWN) {
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const cx = px + 16 + hash2(x, y, 12) * 30;
        const cy = py + 16 + hash2(x, y, 13) * 30;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 10, cy + 6);
        ctx.lineTo(cx + 15, cy + 2);
        ctx.stroke();
      }
    }
  }


  // Walls with a visible face.
  const H_WALL = 26;
  for (let y = 0; y < zone.h; y += 1) {
    for (let x = 0; x < zone.w; x += 1) {
      if (zone.tiles[y * zone.w + x] !== T.WALL) continue;
      const px = x * TILE;
      const py = y * TILE;
      const above = y > 0 ? zone.tiles[(y - 1) * zone.w + x] : T.VOID;
      const left = x > 0 ? zone.tiles[y * zone.w + x - 1] : T.VOID;
      const right = x < zone.w - 1 ? zone.tiles[y * zone.w + x + 1] : T.VOID;

      ctx.fillStyle = shade(palette.wall, (hash2(x, y) - 0.5) * 0.06);
      ctx.fillRect(px, py, TILE, TILE);

      // Vertical brick pattern.
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      for (let row = 0; row < 3; row += 1) {
        const rowY = py + row * (TILE / 3);
        ctx.beginPath();
        ctx.moveTo(px, rowY);
        ctx.lineTo(px + TILE, rowY);
        ctx.stroke();
        const offset = row % 2 ? TILE * 0.5 : TILE * 0.25;
        ctx.beginPath();
        ctx.moveTo(px + offset, rowY);
        ctx.lineTo(px + offset, rowY + TILE / 3);
        ctx.stroke();
      }

      if (above !== T.WALL) {
        // Top face and lit rim.
        ctx.fillStyle = shade(palette.wallTop, (hash2(x, y, 2) - 0.5) * 0.1);
        ctx.fillRect(px, py - H_WALL, TILE, H_WALL);
        ctx.fillStyle = alpha(palette.wallEdge, 0.5);
        ctx.fillRect(px, py - H_WALL, TILE, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(px, py - 4, TILE, 4);
      }
      if (left !== T.WALL) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(px, py - H_WALL, 3, TILE + H_WALL);
      }
      if (right !== T.WALL) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(px + TILE - 3, py - H_WALL, 3, TILE + H_WALL);
      }
      // Ambient occlusion where walls meet floor below.
      if (y + 1 < zone.h && zone.tiles[(y + 1) * zone.w + x] !== T.WALL) {
        const g = ctx.createLinearGradient(0, py + TILE - 18, 0, py + TILE + 10);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.5)');
        ctx.fillStyle = g;
        ctx.fillRect(px, py + TILE - 18, TILE, 28);
      }
    }
  }

  // Town roofs sit above the walls so the village reads as buildings.
  if (zone.kind === 'town' && zone.houses) {
    for (const house of zone.houses) drawRoof(ctx, house, palette);
  }

  return canvas;
}

function drawRoof(ctx, house, palette) {
  const x = house.x * TILE;
  const y = house.y * TILE;
  const w = house.w * TILE;
  const h = house.h * TILE;
  const top = y - 30;
  const bottom = y + h + 4;
  const ridge = top + (bottom - top) * 0.5;

  // Eave shadow on the ground.
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(x - 8, bottom, w + 16, 16);

  // Roof body: two slopes, the lower one catching less light.
  const upper = ctx.createLinearGradient(0, top, 0, ridge);
  upper.addColorStop(0, '#6a4a37');
  upper.addColorStop(1, '#4a3327');
  ctx.fillStyle = upper;
  ctx.fillRect(x - 6, top, w + 12, ridge - top);
  const lower = ctx.createLinearGradient(0, ridge, 0, bottom);
  lower.addColorStop(0, '#3c2a21');
  lower.addColorStop(1, '#2a1d17');
  ctx.fillStyle = lower;
  ctx.fillRect(x - 6, ridge, w + 12, bottom - ridge);

  // Shingle rows.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.2;
  const rows = Math.max(4, Math.round((bottom - top) / 16));
  for (let i = 0; i < rows; i += 1) {
    const ry = top + (i / rows) * (bottom - top);
    ctx.beginPath();
    ctx.moveTo(x - 6, ry);
    ctx.lineTo(x + w + 6, ry);
    ctx.stroke();
    const stagger = i % 2 ? 18 : 0;
    for (let sx = x - 6 + stagger; sx < x + w + 6; sx += 36) {
      ctx.beginPath();
      ctx.moveTo(sx, ry);
      ctx.lineTo(sx, ry + (bottom - top) / rows);
      ctx.stroke();
    }
  }

  // Ridge beam and eave trim.
  ctx.fillStyle = '#241a14';
  ctx.fillRect(x - 8, ridge - 2, w + 16, 4);
  ctx.fillStyle = 'rgba(255, 220, 170, 0.1)';
  ctx.fillRect(x - 8, ridge - 2, w + 16, 1.5);
  ctx.fillStyle = '#2a1d16';
  ctx.fillRect(x - 8, bottom - 4, w + 16, 5);

  // Gable triangles at the short ends.
  ctx.fillStyle = '#33241c';
  ctx.beginPath();
  ctx.moveTo(x - 6, top);
  ctx.lineTo(x - 6, bottom);
  ctx.lineTo(x - 20, bottom);
  ctx.lineTo(x - 6, top);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w + 6, top);
  ctx.lineTo(x + w + 20, bottom);
  ctx.lineTo(x + w + 6, bottom);
  ctx.closePath();
  ctx.fill();

  // Chimney with a thread of smoke.
  const chimX = x + w * 0.7;
  const chimY = top + (bottom - top) * 0.28;
  ctx.fillStyle = '#41352c';
  ctx.fillRect(chimX, chimY - 18, 16, 26);
  ctx.fillStyle = '#5a4a3c';
  ctx.fillRect(chimX - 2, chimY - 22, 20, 6);
  ctx.fillStyle = 'rgba(190, 190, 180, 0.08)';
  ctx.beginPath();
  ctx.arc(chimX + 8, chimY - 34, 12, 0, Math.PI * 2);
  ctx.fill();

  // A warm doorway at the front of the house.
  const doorX = x + w * 0.5;
  ctx.fillStyle = 'rgba(255, 178, 96, 0.14)';
  ctx.beginPath();
  ctx.ellipse(doorX, bottom + 6, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1511';
  ctx.fillRect(doorX - 9, bottom - 26, 18, 26);
}

function drawDecal(ctx, decal, palette) {
  const { x, y, type, scale = 1, rot = 0, alpha: a = 0.5 } = decal;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.globalAlpha = a;
  if (type === 'blood') {
    ctx.fillStyle = '#4a1c1a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 9, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(11, 5, 4, 3, 0.4, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-10, 6, 3, 2, 0.4, 0, TAU);
    ctx.fill();
  } else if (type === 'bone') {
    ctx.strokeStyle = '#8f8774';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(8, 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-9, -3, 2.4, 0, TAU);
    ctx.arc(9, 4, 2.4, 0, TAU);
    ctx.stroke();
  } else if (type === 'crack') {
    ctx.strokeStyle = '#171512';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(-4, 3);
    ctx.lineTo(2, -4);
    ctx.lineTo(12, 2);
    ctx.lineTo(20, -2);
    ctx.stroke();
  } else if (type === 'puddle') {
    ctx.fillStyle = '#1c2a2c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 200, 200, 0.12)';
    ctx.beginPath();
    ctx.ellipse(-4, -1, 7, 2, 0, 0, TAU);
    ctx.fill();
  } else if (type === 'cobble') {
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-6, -4, 12, 8);
  } else if (type === 'straw') {
    ctx.strokeStyle = '#8a7645';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-9 + i * 5, -6);
      ctx.lineTo(-4 + i * 5, 6);
      ctx.stroke();
    }
  } else if (type === 'grass') {
    ctx.strokeStyle = alpha(palette.wallEdge, 0.8);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 4, 4);
      ctx.lineTo(-10 + i * 4, -5);
      ctx.stroke();
    }
  } else if (type === 'mud') {
    ctx.fillStyle = '#2b2a22';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 5, 0, 0, TAU);
    ctx.fill();
  } else if (type === 'ash') {
    ctx.fillStyle = 'rgba(180, 180, 170, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Main render                                                         */
/* ------------------------------------------------------------------ */

export function renderGame(game, ctx) {
  const { canvas } = ctx;
  const dpr = game.dpr;
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  const cam = game.camera;
  const zone = game.zone;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const shakeX = game.shakeAmount ? (Math.random() - 0.5) * game.shakeAmount : 0;
  const shakeY = game.shakeAmount ? (Math.random() - 0.5) * game.shakeAmount : 0;

  ctx.save();
  ctx.translate(-cam.x + shakeX, -cam.y + shakeY);

  // Terrain.
  if (game.terrainCanvas) {
    const sx = clamp(cam.x, 0, Math.max(0, game.terrainCanvas.width - w));
    const sy = clamp(cam.y, 0, Math.max(0, game.terrainCanvas.height - h));
    const sw = Math.min(w + 4, game.terrainCanvas.width - sx);
    const sh = Math.min(h + 4, game.terrainCanvas.height - sy);
    ctx.drawImage(game.terrainCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
  }

  // Ground decals (blood, bones, cracks) are live, so new ones show up.
  for (const decal of zone.decals) {
    if (decal.x < cam.x - 80 || decal.x > cam.x + w + 80 || decal.y < cam.y - 80 || decal.y > cam.y + h + 80) continue;
    drawDecal(ctx, decal, zone.palette);
  }

  // Depth-sorted actors and props.
  const drawables = [];
  for (const prop of zone.props) {
    if (prop.x < cam.x - 120 || prop.x > cam.x + w + 120 || prop.y < cam.y - 220 || prop.y > cam.y + h + 140) continue;
    drawables.push({ y: prop.y, kind: 'prop', ref: prop });
  }
  for (const monster of game.monsters) {
    if (monster.dead && monster.deathT > 0.9) continue;
    drawables.push({ y: monster.y, kind: 'monster', ref: monster });
  }
  for (const minion of game.minions) drawables.push({ y: minion.y, kind: 'minion', ref: minion });
  drawables.push({ y: game.player.y, kind: 'player', ref: game.player });
  for (const npc of zone.npcs) drawables.push({ y: npc.y, kind: 'npc', ref: npc });
  for (const exit of zone.exits) drawables.push({ y: exit.y, kind: 'exit', ref: exit });

  // Ground effects under everything.
  for (const effect of game.effects) drawGroundEffect(ctx, game, effect);
  for (const tele of game.telegraphs) drawTelegraph(ctx, game, tele);
  for (const drop of game.loot) if (!drop.picked) drawLoot(ctx, game, drop);

  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) {
    if (item.kind === 'prop') drawProp(ctx, game, item.ref);
    else if (item.kind === 'monster') drawMonster(ctx, game, item.ref);
    else if (item.kind === 'minion') drawMonster(ctx, game, item.ref);
    else if (item.kind === 'player') drawPlayer(ctx, game);
    else if (item.kind === 'npc') drawNpc(ctx, game, item.ref);
    else if (item.kind === 'exit') drawExit(ctx, game, item.ref);
  }

  // Swings, projectiles and rising effects above bodies.
  for (const swing of game.swings) drawSwing(ctx, game, swing);
  for (const projectile of game.projectiles) drawProjectile(ctx, game, projectile);
  for (const effect of game.effects) {
    if (effect.kind !== 'aura' && effect.kind !== 'curse') drawEffectOverlay(ctx, game, effect);
  }

  // Floating combat text.
  for (const text of game.texts) {
    ctx.save();
    ctx.globalAlpha = clamp(text.life / text.maxLife, 0, 1);
    ctx.font = `${text.bold ? '700 ' : ''}${text.size}px "Iowan Old Style", "Palatino Linotype", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(text.text, text.x, text.y);
    ctx.fillStyle = text.color;
    ctx.fillText(text.text, text.x, text.y);
    ctx.restore();
  }

  ctx.restore();

  drawLighting(ctx, game, w, h);
  drawFog(ctx, game, cam, w, h);
  drawMist(ctx, game, w, h);
  drawWeather(ctx, game, cam, w, h);
  drawParticles(ctx, game);
  drawVignette(ctx, w, h, zone);
}

/* ------------------------------------------------------------------ */
/* Lighting & atmosphere                                               */
/* ------------------------------------------------------------------ */

function drawLighting(ctx, game, w, h) {
  const zone = game.zone;
  const cam = game.camera;
  const darkness = zone.darkness;
  const lights = [];

  const playerRadius = game.playerLightRadius || 320;
  lights.push({
    x: game.player.x,
    y: game.player.y - 20,
    radius: playerRadius,
    strength: 1,
    flicker: 0.02,
    color: game.cls ? game.cls.color : '#ffb066',
  });
  for (const light of zone.lights) {
    lights.push({
      ...light,
      radius: light.radius || 260,
      strength: light.strength ?? light.intensity ?? 0.6,
    });
  }
  for (const prop of zone.props) {
    if (prop.type === 'brazier' || prop.type === 'torch' || prop.type === 'candle') {
      lights.push({ x: prop.x, y: prop.y - 20, radius: 230, strength: 0.8, flicker: 0.3 });
    }
  }
  for (const projectile of game.projectiles) {
    if (projectile.team === 'player') continue;
    lights.push({ x: projectile.x, y: projectile.y, radius: 90, strength: 0.4, flicker: 0.2 });
  }
  for (const effect of game.effects) {
    if (effect.kind === 'aura') lights.push({ x: effect.x, y: effect.y, radius: effect.radius * 1.5, strength: 0.7, flicker: 0.2 });
    if (effect.kind === 'curse') lights.push({ x: effect.x, y: effect.y, radius: effect.radius, strength: 0.35, flicker: 0 });
  }

  const mask = game.lightCanvas;
  const mctx = mask.getContext('2d');
  const dpr = game.dpr;
  const maskW = Math.floor(w * dpr);
  const maskH = Math.floor(h * dpr);
  if (mask.width !== maskW || mask.height !== maskH) {
    mask.width = maskW;
    mask.height = maskH;
  }
  mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  mctx.clearRect(0, 0, w, h);
  mctx.fillStyle = `rgba(4, 3, 2, ${darkness})`;
  mctx.fillRect(0, 0, w, h);

  mctx.globalCompositeOperation = 'destination-out';
  const time = game.time;
  for (const light of lights) {
    const lx = light.x - cam.x;
    const ly = light.y - cam.y;
    if (lx < -light.radius || ly < -light.radius || lx > w + light.radius || ly > h + light.radius) continue;
    const flicker = 1 + Math.sin(time * 9 + light.x * 0.05) * (light.flicker || 0) * 0.14;
    const radius = light.radius * flicker;
    const g = mctx.createRadialGradient(lx, ly, 0, lx, ly, radius);
    g.addColorStop(0, `rgba(0,0,0,${clamp(light.strength, 0, 1)})`);
    g.addColorStop(0.42, `rgba(0,0,0,${clamp(light.strength, 0, 1) * 0.62})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mctx.fillStyle = g;
    mctx.beginPath();
    mctx.arc(lx, ly, radius, 0, TAU);
    mctx.fill();
  }
  mctx.globalCompositeOperation = 'source-over';

  ctx.drawImage(mask, 0, 0, w, h);

  // Warm additive glow over the lamps.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const light of lights) {
    const lx = light.x - cam.x;
    const ly = light.y - cam.y;
    if (lx < -180 || ly < -180 || lx > w + 180 || ly > h + 180) continue;
    const radius = (light.radius || 200) * 0.75;
    const color = light.color || '#ffb066';
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, radius);
    g.addColorStop(0, alpha(color, 0.16 * (light.strength || 0.6)));
    g.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, radius, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawFog(ctx, game, cam, w, h) {
  const zone = game.zone;
  if (!game.fogCanvas) return;
  const scaleX = w / (zone.w * TILE);
  const scaleY = h / (zone.h * TILE);
  ctx.save();
  ctx.globalAlpha = 0.94;
  ctx.imageSmoothingEnabled = true;
  ctx.filter = 'blur(12px)';
  // Fog is drawn in world space with the camera transform approximated by
  // sampling the visible window; simpler and cheap enough at tile resolution.
  ctx.translate(-cam.x, -cam.y);
  const sx = Math.max(0, Math.floor(cam.x / TILE));
  const sy = Math.max(0, Math.floor(cam.y / TILE));
  const sw = Math.min(zone.w - sx, Math.ceil(w / TILE) + 4);
  const sh = Math.min(zone.h - sy, Math.ceil(h / TILE) + 4);
  if (sw > 0 && sh > 0) {
    ctx.drawImage(
      game.fogCanvas,
      sx,
      sy,
      sw,
      sh,
      sx * TILE,
      sy * TILE,
      sw * TILE,
      sh * TILE,
    );
  }
  ctx.filter = 'none';
  ctx.restore();
  void scaleX;
  void scaleY;
}

function drawMist(ctx, game, w, h) {
  const kind = game.zone.kind;
  if (kind === 'town') return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i += 1) {
    const t = game.time * 0.03 + i * 1.9;
    const x = ((Math.sin(t * 0.7 + i) * 0.5 + 0.5) * (w + 500)) - 250;
    const y = h * (0.32 + (i % 3) * 0.16) + Math.sin(t * 1.2 + i) * 50;
    const radius = 230 + i * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    const tint = kind === 'arena' ? '130, 90, 170' : '120, 150, 140';
    g.addColorStop(0, `rgba(${tint}, 0.055)`);
    g.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawWeather(ctx, game, cam, w, h) {
  // Ash / dust motes drift in every zone.
  const zone = game.zone;
  ctx.save();
  if (zone.kind === 'outdoor') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(30, 45, 40, 0.22)');
    grad.addColorStop(0.6, 'rgba(20, 30, 27, 0.04)');
    grad.addColorStop(1, 'rgba(10, 14, 12, 0.3)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (zone.kind === 'arena') {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7);
    grad.addColorStop(0, 'rgba(120, 60, 160, 0.06)');
    grad.addColorStop(1, 'rgba(8, 5, 12, 0.4)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
  void cam;
}

function drawVignette(ctx, w, h, zone) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.78);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.68, 'rgba(0,0,0,0.2)');
  g.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (zone.kind === 'arena') {
    ctx.fillStyle = 'rgba(90, 40, 120, 0.05)';
    ctx.fillRect(0, 0, w, h);
  }
}

/* ------------------------------------------------------------------ */
/* Particles                                                           */
/* ------------------------------------------------------------------ */

function drawParticles(ctx, game) {
  const cam = game.camera;
  ctx.save();
  for (const p of game.particles) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -40 || sy < -40 || sx > game.viewW + 40 || sy > game.viewH + 40) continue;
    const k = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = k;
    if (p.type === 'ember' || p.type === 'spark' || p.type === 'soul') {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 3.4);
      g.addColorStop(0, alpha(p.color, 0.9));
      g.addColorStop(1, alpha(p.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 3.4, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    } else if (p.type === 'blood') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * 0.9, p.size * 1.6, p.rot || 0, 0, TAU);
      ctx.fill();
    } else if (p.type === 'smoke') {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 5);
      g.addColorStop(0, alpha(p.color, 0.32 * k));
      g.addColorStop(1, alpha(p.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 5, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Player art                                                          */
/* ------------------------------------------------------------------ */

function drawPlayer(ctx, game) {
  const player = game.player;
  const hero = game.hero;
  const cls = game.cls;
  if (player.dead) {
    drawCorpse(ctx, player.x, player.y, cls.color, 0);
    return;
  }
  const t = game.time;
  const moving = player.moving;
  const bob = moving ? Math.sin(t * 11) * 2 : Math.sin(t * 2.4) * 1.2;
  const flip = Math.cos(player.facing) < 0 ? -1 : 1;
  const swing = player.swingT;

  shadow(ctx, player.x, player.y + 2, 20, 9, 0.42);
  ctx.save();
  ctx.translate(player.x, player.y + bob);
  ctx.scale(flip, 1);

  if (player.hurtT > 0.02) {
    ctx.save();
    ctx.globalAlpha = clamp(player.hurtT, 0, 1) * 0.55;
    ctx.fillStyle = '#ff4a4a';
    ctx.beginPath();
    ctx.ellipse(0, -30, 24, 34, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  const warm = cls.color;
  const dark = shade(warm, -0.72);
  const mid = shade(warm, -0.42);
  const steel = '#8d8677';

  // Legs.
  const stride = moving ? Math.sin(t * 12) * 4 : 0;
  ctx.fillStyle = shade(dark, -0.2);
  roundRect(ctx, -9, -26, 7, 26 + stride * 0.3, 3);
  ctx.fill();
  roundRect(ctx, 2, -26, 7, 26 - stride * 0.3, 3);
  ctx.fill();
  ctx.fillStyle = '#1c1916';
  roundRect(ctx, -11, -6, 10, 6, 2);
  ctx.fill();
  roundRect(ctx, 1, -6, 10, 6, 2);
  ctx.fill();

  if (cls.id === 'emberknight') {
    // Cloak.
    ctx.fillStyle = shade('#7d2f24', -0.25);
    ctx.beginPath();
    ctx.moveTo(-16, -54);
    ctx.quadraticCurveTo(-24, -30, -20 + Math.sin(t * 3) * 3, -8);
    ctx.lineTo(14, -8);
    ctx.quadraticCurveTo(18, -32, 13, -54);
    ctx.closePath();
    ctx.fill();
    // Torso plate.
    const g = ctx.createLinearGradient(0, -56, 0, -24);
    g.addColorStop(0, steel);
    g.addColorStop(0.5, '#6d675c');
    g.addColorStop(1, '#3e3a34');
    ctx.fillStyle = g;
    roundRect(ctx, -13, -54, 26, 30, 6);
    ctx.fill();
    ctx.strokeStyle = '#2a2621';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Belt and tabard.
    ctx.fillStyle = shade(warm, -0.3);
    roundRect(ctx, -10, -28, 20, 10, 2);
    ctx.fill();
    ctx.fillStyle = alpha(warm, 0.6);
    ctx.beginPath();
    ctx.moveTo(-6, -22);
    ctx.lineTo(6, -22);
    ctx.lineTo(4, -8);
    ctx.lineTo(-4, -8);
    ctx.closePath();
    ctx.fill();
    // Pauldrons.
    ctx.fillStyle = '#6b6559';
    ctx.beginPath();
    ctx.ellipse(-14, -52, 8, 6, -0.3, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(14, -52, 8, 6, 0.3, 0, TAU);
    ctx.fill();
    // Head + helm.
    ctx.fillStyle = '#c9a98a';
    ctx.beginPath();
    ctx.arc(1, -62, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#57524a';
    ctx.beginPath();
    ctx.arc(1, -63, 8, Math.PI, TAU);
    ctx.fill();
    ctx.fillRect(-7, -63, 16, 3);
    ctx.fillStyle = '#d9b26a';
    ctx.fillRect(-1, -72, 3, 6);
    // Shield arm.
    ctx.fillStyle = '#4a4438';
    roundRect(ctx, -24, -50, 9, 22, 4);
    ctx.fill();
    ctx.fillStyle = alpha(warm, 0.4);
    roundRect(ctx, -22, -46, 5, 12, 2);
    ctx.fill();
    // Sword, held low and to the side rather than across the chest.
    const swingAngle = 0.34 + swing * 1.9;
    ctx.save();
    ctx.translate(19, -34);
    ctx.rotate(swingAngle);
    ctx.fillStyle = '#c8c3b3';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(3.5, -30);
    ctx.lineTo(0, -36);
    ctx.lineTo(-3.5, -30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a6a3a';
    ctx.fillRect(-6, 0, 12, 3);
    ctx.fillRect(-2, 3, 4, 7);
    ctx.restore();
    // Ember glow around the blade.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const eg = ctx.createRadialGradient(18, -42, 0, 18, -42, 26);
    eg.addColorStop(0, 'rgba(255,150,60,0.22)');
    eg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(18, -42, 26, 0, TAU);
    ctx.fill();
    ctx.restore();
  } else if (cls.id === 'bonecaller') {
    // Robe.
    const g = ctx.createLinearGradient(0, -66, 0, -4);
    g.addColorStop(0, '#4f6f63');
    g.addColorStop(0.6, '#334740');
    g.addColorStop(1, '#1b2521');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -56);
    ctx.lineTo(12, -56);
    ctx.quadraticCurveTo(22, -30, 17 + Math.sin(t * 2.2) * 2, -4);
    ctx.lineTo(-17, -4);
    ctx.quadraticCurveTo(-22, -30, -12, -56);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 220, 190, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Bone charms.
    ctx.fillStyle = '#cfd8c5';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(-7 + i * 7, -30 + Math.sin(t * 2 + i) * 1.5, 2.2, 0, TAU);
      ctx.fill();
    }
    // Hood.
    ctx.fillStyle = '#2a3a34';
    ctx.beginPath();
    ctx.moveTo(-12, -54);
    ctx.quadraticCurveTo(-13, -74, 2, -75);
    ctx.quadraticCurveTo(16, -74, 14, -54);
    ctx.quadraticCurveTo(2, -48, -12, -54);
    ctx.closePath();
    ctx.fill();
    // Face shadow with eyes.
    ctx.fillStyle = '#0d1210';
    ctx.beginPath();
    ctx.ellipse(2, -64, 7, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#9be0c4';
    ctx.beginPath();
    ctx.arc(0, -65, 1.7, 0, TAU);
    ctx.arc(5, -65, 1.7, 0, TAU);
    ctx.fill();
    // Staff.
    ctx.save();
    ctx.translate(16, -34);
    ctx.rotate(-0.08 + Math.sin(t * 2) * 0.03);
    ctx.fillStyle = '#6d5a44';
    ctx.fillRect(-2, -36, 4, 60);
    ctx.fillStyle = '#d7dfc9';
    ctx.beginPath();
    ctx.arc(0, -40, 5.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Orbiting bone shards.
    for (let i = 0; i < 3; i += 1) {
      const a = t * 1.4 + (i / 3) * TAU;
      const ox = Math.cos(a) * 22;
      const oy = -38 + Math.sin(a) * 9;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(a);
      ctx.fillStyle = '#e7ead9';
      ctx.fillRect(-1.5, -5, 3, 10);
      ctx.restore();
    }
  } else {
    // Gloomrunner: leathers and a long bow.
    ctx.fillStyle = '#2c3340';
    ctx.beginPath();
    ctx.moveTo(-13, -55);
    ctx.lineTo(13, -55);
    ctx.quadraticCurveTo(19, -32, 15 + Math.sin(t * 2.6) * 3, -8);
    ctx.lineTo(-15, -8);
    ctx.quadraticCurveTo(-19, -32, -13, -55);
    ctx.closePath();
    ctx.fill();
    // Chest straps.
    ctx.strokeStyle = '#6f5c42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.lineTo(9, -30);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -52);
    ctx.lineTo(-7, -34);
    ctx.stroke();
    // Quiver.
    ctx.fillStyle = '#4a3a28';
    roundRect(ctx, -18, -48, 7, 20, 3);
    ctx.fill();
    ctx.fillStyle = '#c9b98f';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(-16 + i * 2, -54, 1.6, 8);
    }
    // Hood.
    ctx.fillStyle = '#39424f';
    ctx.beginPath();
    ctx.moveTo(-11, -54);
    ctx.quadraticCurveTo(-12, -72, 2, -73);
    ctx.quadraticCurveTo(15, -72, 13, -54);
    ctx.quadraticCurveTo(1, -49, -11, -54);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#14181d';
    ctx.beginPath();
    ctx.ellipse(2, -63, 6.4, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#a8c6ef';
    ctx.beginPath();
    ctx.arc(0, -64, 1.6, 0, TAU);
    ctx.arc(5, -64, 1.6, 0, TAU);
    ctx.fill();
    // Bow.
    ctx.save();
    ctx.translate(15, -38);
    ctx.rotate(-0.15 + (swing * 0.25));
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(13, 0, 0, 24);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230, 220, 190, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 24);
    ctx.stroke();
    ctx.restore();
  }

  // Class-coloured rim light.
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = alpha(warm, 0.35);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, -56);
  ctx.quadraticCurveTo(-2, -76, 13, -58);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';

  ctx.restore();

  // Attack animation extra: sword trail for the knight.
  if (swing > 0.1 && cls.id === 'emberknight') {
    ctx.save();
    ctx.translate(player.x, player.y - 38);
    ctx.rotate(player.facing + 0.6 - swing * 1.4);
    ctx.strokeStyle = alpha(warm, swing * 0.5);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 26, -0.5, 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Elite/hero level indicator: a faint sigil under the feet.
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = alpha(warm, 0.6);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 3, 21, 10, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // Hover highlight.
  if (game.hoverEntity === 'player') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 230, 170, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 3, 23, 11, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  void hero;
}

function drawCorpse(ctx, x, y, color, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = shade(color, -0.6);
  ctx.beginPath();
  ctx.ellipse(0, -6, 22, 10, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2a1c18';
  ctx.beginPath();
  ctx.ellipse(4, 2, 16, 5, 0.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Monsters                                                            */
/* ------------------------------------------------------------------ */

function drawMonster(ctx, game, m) {
  const def = m.def;
  const palette = def.palette;
  const t = game.time;
  const deathK = m.dead ? clamp(1 - m.deathT / 1.1, 0, 1) : 1;
  if (m.dead && m.deathT > 1.1) return;

  const flip = Math.cos(m.facing) < 0 ? -1 : 1;
  const scale = m.scale * (m.minion ? 0.9 : 1);
  const bob = m.dead ? 0 : Math.sin(t * 3.4 + m.id) * 1.4;
  const attackLunge = m.attackAnim ? m.attackAnim * 6 : 0;
  m.attackAnim = Math.max(0, (m.attackAnim || 0) - 0.06);

  shadow(ctx, m.x, m.y + 2, m.radius * 1.5 * scale, m.radius * 0.62 * scale, m.dead ? 0.2 : 0.45);

  if (m.dead) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(1, deathK);
    ctx.globalAlpha = deathK;
    ctx.rotate((1 - deathK) * 0.8 * flip);
    drawCorpse(ctx, 0, 0, palette.body, 0);
    ctx.restore();
    return;
  }

  // Elite aura.
  if (m.elite) {
    ctx.save();
    const pulse = 0.5 + Math.sin(t * 3 + m.id) * 0.25;
    const g = ctx.createRadialGradient(m.x, m.y - 10, 6, m.x, m.y - 10, 46);
    g.addColorStop(0, alpha(m.colorMod || '#e6c766', 0.16 * pulse));
    g.addColorStop(1, alpha(m.colorMod || '#e6c766', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(m.x, m.y - 10, 46, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(m.x + Math.cos(m.facing) * attackLunge, m.y + bob);
  ctx.scale(flip * scale, scale);

  // Winding-up attack tell.
  if (m.windup > 0) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -def.height * 0.5, m.radius + 9, -1.2, 1.2);
    ctx.stroke();
    ctx.restore();
  }

  const hurt = m.hurtT > 0.1;
  const body = hurt ? mixHex(palette.body, '#ffffff', 0.45) : palette.body;
  const trim = hurt ? mixHex(palette.trim, '#ffffff', 0.4) : palette.trim;
  const glow = palette.glow;
  const metal = palette.metal;

  if (def.sprite === 'husk') {
    // Hunched, ragged dead.
    ctx.fillStyle = shade(body, -0.3);
    ctx.beginPath();
    ctx.moveTo(-15, -6);
    ctx.quadraticCurveTo(-20, -34, -8, -46);
    ctx.lineTo(10, -46);
    ctx.quadraticCurveTo(20, -30, 14, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.lineTo(-6, -44);
    ctx.lineTo(2, -42);
    ctx.lineTo(-4, -10);
    ctx.closePath();
    ctx.fill();
    // Head.
    ctx.fillStyle = shade(body, 0.14);
    ctx.beginPath();
    ctx.ellipse(4, -52, 8, 9, -0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0c0e0b';
    ctx.beginPath();
    ctx.ellipse(8, -54, 4.6, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(6.5, -55, 1.7, 0, TAU);
    ctx.arc(10, -55, 1.7, 0, TAU);
    ctx.fill();
    // Arms.
    ctx.strokeStyle = shade(body, -0.1);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -38);
    ctx.lineTo(-17, -22);
    ctx.lineTo(-13, -10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -38);
    ctx.lineTo(19 + (m.windup > 0 ? -10 : 0), -24);
    ctx.stroke();
    // Ribs.
    ctx.strokeStyle = alpha(trim, 0.5);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-6, -36 + i * 6);
      ctx.lineTo(8, -34 + i * 6);
      ctx.stroke();
    }
  } else if (def.sprite === 'crawler') {
    // Spider-like grave crawler.
    ctx.fillStyle = shade(body, -0.2);
    ctx.beginPath();
    ctx.ellipse(0, -16, 16, 11, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(-4, -18, 9, 6, -0.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = shade(body, -0.4);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const off = 2 + Math.floor(i / 2) * 6;
      const wig = Math.sin(t * 12 + i + m.id) * 2;
      ctx.beginPath();
      ctx.moveTo(side * 5, -16);
      ctx.lineTo(side * (14 + off), -8 + wig);
      ctx.lineTo(side * (18 + off), -22 + wig * 0.5);
      ctx.stroke();
    }
    // Head and mandibles.
    ctx.fillStyle = shade(body, 0.12);
    ctx.beginPath();
    ctx.arc(13, -13, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(15, -15, 1.6, 0, TAU);
    ctx.arc(15, -11, 1.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#d8cfae';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(17, -12);
    ctx.lineTo(22, -9);
    ctx.moveTo(17, -15);
    ctx.lineTo(21, -18);
    ctx.stroke();
  } else if (def.sprite === 'wretch') {
    // Gaunt archer.
    ctx.strokeStyle = '#242019';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-5, -8);
    ctx.lineTo(-7, -30);
    ctx.moveTo(5, -8);
    ctx.lineTo(7, -30);
    ctx.stroke();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-9, -30);
    ctx.quadraticCurveTo(-12, -50, 0, -56);
    ctx.quadraticCurveTo(12, -50, 9, -30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = trim;
    roundRect(ctx, -8, -40, 16, 12, 3);
    ctx.fill();
    ctx.fillStyle = shade(body, 0.16);
    ctx.beginPath();
    ctx.ellipse(1, -62, 6, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(3, -64, 1.5, 0, TAU);
    ctx.arc(-1, -64, 1.5, 0, TAU);
    ctx.fill();
    // Bow.
    ctx.save();
    ctx.translate(12, -44);
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(12, 0, 0, 18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230, 220, 190, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 18);
    ctx.stroke();
    ctx.restore();
  } else if (def.sprite === 'bloat') {
    // Swollen sac of bad news.
    const pulse = 1 + Math.sin(t * 4 + m.id) * 0.04 + (m.fuse || 0) * 0.5;
    ctx.save();
    ctx.scale(pulse, 1 / pulse);
    ctx.fillStyle = shade(body, -0.15);
    ctx.beginPath();
    ctx.ellipse(0, -26, 20, 22, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = alpha(trim, 0.6);
    ctx.beginPath();
    ctx.ellipse(-6, -30, 10, 11, -0.4, 0, TAU);
    ctx.fill();
    // Seams of sickly light.
    ctx.strokeStyle = alpha(glow, 0.6 + (m.fuse || 0));
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, -34);
    ctx.lineTo(-4, -18);
    ctx.lineTo(8, -26);
    ctx.lineTo(15, -12);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#171611';
    ctx.beginPath();
    ctx.ellipse(2, -46, 8, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-1, -47, 1.5, 0, TAU);
    ctx.arc(5, -47, 1.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = shade(body, -0.4);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-9, -8);
    ctx.lineTo(-11, 0);
    ctx.moveTo(9, -8);
    ctx.lineTo(11, 0);
    ctx.stroke();
  } else if (def.sprite === 'skeleton') {
    // Spear skeleton.
    ctx.fillStyle = palette.body;
    ctx.fillRect(-6, -26, 3, 24);
    ctx.fillRect(3, -26, 3, 24);
    ctx.beginPath();
    ctx.arc(-7, -36, 5, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(5, -36, 5, 0, TAU);
    ctx.fill();
    // Ribcage.
    ctx.strokeStyle = palette.body;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(0, -24);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-8, -42 + i * 5);
      ctx.quadraticCurveTo(0, -44 + i * 5, 8, -42 + i * 5);
      ctx.stroke();
    }
    // Skull.
    ctx.fillStyle = shade(palette.body, 0.1);
    ctx.beginPath();
    ctx.ellipse(1, -56, 7.5, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#14120f';
    ctx.beginPath();
    ctx.ellipse(-1.5, -57, 2.4, 3, 0, 0, TAU);
    ctx.ellipse(4, -57, 2.4, 3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-1.5, -57.5, 1.1, 0, TAU);
    ctx.arc(4, -57.5, 1.1, 0, TAU);
    ctx.fill();
    // Rusted blade.
    ctx.save();
    ctx.translate(13, -40);
    ctx.rotate(-0.25 + (m.windup > 0 ? -0.7 : 0));
    ctx.fillStyle = metal;
    ctx.fillRect(-2, -26, 4, 28);
    ctx.fillStyle = '#9a8a6a';
    ctx.fillRect(-5, 0, 10, 3);
    ctx.restore();
  } else if (def.sprite === 'ghoul') {
    // Crouched, long-clawed.
    const crouch = 6;
    ctx.fillStyle = shade(body, -0.2);
    ctx.beginPath();
    ctx.ellipse(0, -24, 15, 18, 0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(-4, -26, 9, 11, 0.1, 0, TAU);
    ctx.fill();
    // Head.
    ctx.fillStyle = shade(body, 0.12);
    ctx.beginPath();
    ctx.ellipse(10, -40 + crouch, 8, 7, 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0d0c09';
    ctx.beginPath();
    ctx.arc(14, -41 + crouch, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(15, -42 + crouch, 1.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#d8cfae';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(13, -36 + crouch);
    ctx.lineTo(18, -33 + crouch);
    ctx.stroke();
    // Claw arms.
    ctx.strokeStyle = shade(body, 0.05);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -30);
    ctx.lineTo(-18, -16);
    ctx.moveTo(-18, -16);
    ctx.lineTo(-23, -19);
    ctx.moveTo(-18, -16);
    ctx.lineTo(-22, -13);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -30);
    ctx.lineTo(20 + (m.windup > 0 ? -8 : 0), -20);
    ctx.stroke();
    ctx.strokeStyle = '#1b1914';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-7, -10);
    ctx.lineTo(-11, 0);
    ctx.moveTo(7, -10);
    ctx.lineTo(11, 0);
    ctx.stroke();
  } else if (def.sprite === 'warlock') {
    // Floating robed caster.
    const hover = Math.sin(t * 2 + m.id) * 3;
    ctx.save();
    ctx.translate(0, hover);
    const g = ctx.createLinearGradient(0, -60, 0, -4);
    g.addColorStop(0, shade(palette.body, 0.16));
    g.addColorStop(1, shade(palette.body, -0.5));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-10, -56);
    ctx.lineTo(10, -56);
    ctx.quadraticCurveTo(22, -30, 12, -2);
    ctx.lineTo(-12, -2);
    ctx.quadraticCurveTo(-22, -30, -10, -56);
    ctx.closePath();
    ctx.fill();
    // Hood.
    ctx.fillStyle = shade(palette.body, 0.06);
    ctx.beginPath();
    ctx.moveTo(-10, -54);
    ctx.quadraticCurveTo(-11, -70, 2, -71);
    ctx.quadraticCurveTo(15, -70, 12, -54);
    ctx.quadraticCurveTo(1, -49, -10, -54);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b0810';
    ctx.beginPath();
    ctx.ellipse(2, -60, 6, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -61, 1.8, 0, TAU);
    ctx.arc(5, -61, 1.8, 0, TAU);
    ctx.fill();
    // Orb.
    const orbPulse = 1 + Math.sin(t * 5) * 0.12;
    ctx.save();
    ctx.translate(16, -34);
    ctx.scale(orbPulse, orbPulse);
    const og = ctx.createRadialGradient(0, 0, 0, 0, 0, 12);
    og.addColorStop(0, alpha(glow, 0.9));
    og.addColorStop(1, alpha(glow, 0));
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, TAU);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  } else if (def.sprite === 'marrow') {
    drawMarrow(ctx, game, m, palette, t);
  }

  // Minion expiry cue.
  if (m.minion && m.expires - game.time < 3) {
    ctx.globalAlpha = 0.4 + Math.sin(t * 12) * 0.3;
  }
  ctx.restore();

  // Health bar.
  if (!m.dead && (m.hp < m.maxHp || m.elite || m.kind === 'boss')) {
    const w = m.kind === 'boss' ? 90 : 34;
    const x = m.x - w / 2;
    const y = m.y - def.height * scale - 12;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 1, y - 1, w + 2, 5);
    ctx.fillStyle = m.team === 'ally' ? '#7fd8a8' : m.elite ? '#e6c766' : '#b5453c';
    ctx.fillRect(x, y, w * clamp(m.hp / m.maxHp, 0, 1), 3);
    ctx.restore();
  }
  if (!m.dead && (m.elite || m.kind === 'boss')) {
    ctx.save();
    ctx.font = '600 11px "Iowan Old Style", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = m.elite ? (m.colorMod || '#e6c766') : '#d9c2ff';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 3;
    const label = m.name;
    const y = m.y - def.height * scale - 18;
    ctx.strokeText(label, m.x, y);
    ctx.fillText(label, m.x, y);
    ctx.restore();
  }
  if (!m.dead && m.minion) {
    ctx.save();
    ctx.font = '10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = alpha('#b8e8d0', 0.75);
    ctx.fillText(m.name, m.x, m.y - def.height - 16);
    ctx.restore();
  }
}

function drawMarrow(ctx, game, m, palette, t) {
  const breathe = 1 + Math.sin(t * 1.6) * 0.02;
  ctx.save();
  ctx.scale(breathe, breathe);
  // Ragged cloak.
  const g = ctx.createLinearGradient(0, -100, 0, 0);
  g.addColorStop(0, shade(palette.body, 0.18));
  g.addColorStop(1, shade(palette.body, -0.55));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-30, -86);
  ctx.quadraticCurveTo(-52, -40, -42, 0);
  ctx.lineTo(42, 0);
  ctx.quadraticCurveTo(52, -40, 30, -86);
  ctx.closePath();
  ctx.fill();

  // Skeletal ribs.
  ctx.strokeStyle = alpha('#d8cfb0', 0.7);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -74);
  ctx.lineTo(0, -26);
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-16 + i, -66 + i * 7);
    ctx.quadraticCurveTo(0, -70 + i * 7, 16 - i, -66 + i * 7);
    ctx.stroke();
  }

  // Crown.
  ctx.fillStyle = palette.trim;
  ctx.beginPath();
  ctx.moveTo(-16, -96);
  ctx.lineTo(-16, -110);
  ctx.lineTo(-8, -101);
  ctx.lineTo(0, -114);
  ctx.lineTo(8, -101);
  ctx.lineTo(16, -110);
  ctx.lineTo(16, -96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha('#ffd98a', 0.6);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Skull.
  ctx.fillStyle = '#d9d1b4';
  ctx.beginPath();
  ctx.ellipse(0, -86, 15, 17, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#100c14';
  ctx.beginPath();
  ctx.ellipse(-6, -88, 4.4, 6, 0, 0, TAU);
  ctx.ellipse(6, -88, 4.4, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = palette.glow;
  ctx.beginPath();
  ctx.arc(-6, -89, 2.2, 0, TAU);
  ctx.arc(6, -89, 2.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#100c14';
  ctx.fillRect(-3, -74, 6, 4);
  ctx.fillStyle = '#d9d1b4';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(-5 + i * 4, -76, 2, 4);

  // Arms and claw.
  ctx.strokeStyle = '#c9c1a4';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-24, -70);
  ctx.lineTo(-44, -52);
  ctx.lineTo(-38, -30);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(24, -70);
  ctx.lineTo(44 + (m.windup > 0 ? -14 : 0), -50);
  ctx.lineTo(40, -26);
  ctx.stroke();
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-38, -30);
    ctx.lineTo(-46 + i * 4, -22 + i * 2);
    ctx.stroke();
  }

  // Altar light beneath.
  const glow = ctx.createRadialGradient(0, -20, 0, 0, -20, 70);
  glow.addColorStop(0, alpha(palette.glow, 0.25 + Math.sin(t * 3) * 0.06));
  glow.addColorStop(1, alpha(palette.glow, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -20, 70, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Props                                                               */
/* ------------------------------------------------------------------ */

function drawProp(ctx, game, prop) {
  const t = game.time;
  const { x, y, type } = prop;
  const scale = prop.scale || 1;
  const pulse = Math.sin(t * 5 + x * 0.1) * 0.5 + 0.5;

  switch (type) {
    case 'torch': {
      shadow(ctx, x, y + 2, 9, 4, 0.35);
      ctx.fillStyle = '#3c3025';
      ctx.fillRect(x - 2, y - 34, 4, 34);
      ctx.fillStyle = '#5a4936';
      ctx.fillRect(x - 4, y - 36, 8, 5);
      drawFlame(ctx, x, y - 42, 8 + pulse * 2, 18, t);
      break;
    }
    case 'candle': {
      ctx.fillStyle = '#d8cfae';
      ctx.fillRect(x - 1.6, y - 14, 3.2, 14);
      drawFlame(ctx, x, y - 18, 3.4 + pulse, 9, t);
      break;
    }
    case 'brazier': {
      shadow(ctx, x, y + 2, 16, 6, 0.4);
      ctx.fillStyle = '#3a3630';
      ctx.fillRect(x - 3, y - 14, 6, 14);
      ctx.fillStyle = '#51483c';
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 26);
      ctx.lineTo(x + 16, y - 26);
      ctx.lineTo(x + 11, y - 14);
      ctx.lineTo(x - 11, y - 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffb066';
      ctx.beginPath();
      ctx.ellipse(x, y - 26, 12, 4, 0, 0, TAU);
      ctx.fill();
      drawFlame(ctx, x, y - 36, 12 + pulse * 3, 26, t);
      break;
    }
    case 'pillar': {
      shadow(ctx, x, y + 2, 20 * scale, 9 * scale, 0.45);
      const h = 78 * scale;
      const g = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
      g.addColorStop(0, '#3c3630');
      g.addColorStop(0.4, '#574f44');
      g.addColorStop(1, '#28231f');
      ctx.fillStyle = g;
      ctx.fillRect(x - 13, y - h, 26, h);
      ctx.fillStyle = '#5f5649';
      ctx.fillRect(x - 18, y - h - 8, 36, 9);
      ctx.fillRect(x - 18, y - 8, 36, 9);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (let i = 0; i < 3; i += 1) ctx.fillRect(x - 10, y - h + 20 + i * 18, 20, 2);
      break;
    }
    case 'sarcophagus': {
      shadow(ctx, x, y + 3, 26, 10, 0.4);
      ctx.fillStyle = '#3a352e';
      ctx.fillRect(x - 24, y - 20, 48, 22);
      ctx.fillStyle = '#514a3e';
      roundRect(ctx, x - 22, y - 32, 44, 16, 5);
      ctx.fill();
      ctx.strokeStyle = alpha('#c9b98f', 0.35);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#6b6154';
      ctx.fillRect(x - 3, y - 29, 6, 10);
      break;
    }
    case 'bones': {
      ctx.strokeStyle = '#9a9178';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 12 + i * 6, y - 2);
        ctx.lineTo(x - 4 + i * 5, y - 8 - (i % 2) * 3);
        ctx.stroke();
      }
      ctx.fillStyle = '#b3a98e';
      ctx.beginPath();
      ctx.arc(x + 6, y - 10, 4, 0, TAU);
      ctx.fill();
      break;
    }
    case 'tree': {
      shadow(ctx, x, y + 2, 18 * scale, 7 * scale, 0.4);
      const h = 92 * scale;
      ctx.strokeStyle = '#2c2922';
      ctx.lineCap = 'round';
      ctx.lineWidth = 9 * scale;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 5, y - h * 0.5, x + 3, y - h);
      ctx.stroke();
      ctx.lineWidth = 4 * scale;
      const branches = [
        [-3, -0.4, 34, -0.8],
        [3, -0.55, 30, -0.1],
        [-2, -0.75, 24, -1.5],
        [2, -0.68, 20, 0.3],
      ];
      for (const [bx, by, len, ang] of branches) {
        ctx.beginPath();
        ctx.moveTo(x + bx, y + by * h);
        ctx.quadraticCurveTo(
          x + bx + Math.cos(ang) * len * 0.6,
          y + by * h + Math.sin(ang) * len * 0.6,
          x + bx + Math.cos(ang) * len,
          y + by * h + Math.sin(ang) * len,
        );
        ctx.stroke();
      }
      break;
    }
    case 'grave': {
      shadow(ctx, x, y + 1, 12, 5, 0.35);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(prop.rotate || 0);
      ctx.fillStyle = '#4a453c';
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-10, -22);
      ctx.quadraticCurveTo(0, -34, 10, -22);
      ctx.lineTo(10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(-8, -22, 16, 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, -18);
      ctx.lineTo(4, -18);
      ctx.moveTo(0, -22);
      ctx.lineTo(0, -10);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'rock':
    case 'obelisk': {
      shadow(ctx, x, y + 1, 16 * scale, 6 * scale, 0.35);
      if (type === 'obelisk') {
        ctx.fillStyle = '#39352f';
        ctx.beginPath();
        ctx.moveTo(x - 9, y);
        ctx.lineTo(x - 7, y - 52 * scale);
        ctx.lineTo(x, y - 62 * scale);
        ctx.lineTo(x + 7, y - 52 * scale);
        ctx.lineTo(x + 9, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = alpha('#8fb6e8', 0.5);
        ctx.fillRect(x - 1.4, y - 46 * scale, 2.8, 18 * scale);
      } else {
        ctx.fillStyle = '#3a362e';
        ctx.beginPath();
        ctx.ellipse(x, y - 8, 14 * scale, 11 * scale, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#4a453b';
        ctx.beginPath();
        ctx.ellipse(x - 4, y - 12, 7 * scale, 6 * scale, 0, 0, TAU);
        ctx.fill();
      }
      break;
    }
    case 'statue': {
      shadow(ctx, x, y + 2, 16, 6, 0.4);
      ctx.fillStyle = '#3f3a33';
      ctx.fillRect(x - 14, y - 8, 28, 10);
      ctx.fillStyle = '#5b5447';
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 8);
      ctx.lineTo(x - 6, y - 52);
      ctx.quadraticCurveTo(x, y - 62, x + 6, y - 52);
      ctx.lineTo(x + 8, y - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cfc4a8';
      ctx.beginPath();
      ctx.arc(x, y - 56, 5.5, 0, TAU);
      ctx.fill();
      break;
    }
    case 'crate': {
      shadow(ctx, x, y + 2, 14, 5, 0.38);
      const face = ctx.createLinearGradient(x - 12, y - 24, x + 12, y);
      face.addColorStop(0, '#6d5539');
      face.addColorStop(1, '#3f2f1f');
      ctx.fillStyle = face;
      ctx.fillRect(x - 12, y - 23, 24, 23);
      // Top lid catching the light.
      ctx.fillStyle = '#7d6244';
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 23);
      ctx.lineTo(x - 8, y - 27);
      ctx.lineTo(x + 14, y - 27);
      ctx.lineTo(x + 12, y - 23);
      ctx.closePath();
      ctx.fill();
      // Plank seams and iron corners.
      ctx.strokeStyle = 'rgba(28, 19, 12, 0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 12, y - 23 + (i * 23) / 3);
        ctx.lineTo(x + 12, y - 23 + (i * 23) / 3);
        ctx.stroke();
      }
      ctx.fillStyle = '#2c2822';
      ctx.fillRect(x - 12, y - 23, 3, 23);
      ctx.fillRect(x + 9, y - 23, 3, 23);
      ctx.strokeStyle = 'rgba(24, 16, 10, 0.35)';
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 20);
      ctx.lineTo(x + 9, y - 2);
      ctx.moveTo(x + 9, y - 20);
      ctx.lineTo(x - 9, y - 2);
      ctx.stroke();
      break;
    }
    case 'barrel': {
      shadow(ctx, x, y + 1, 10, 4, 0.35);
      const staves = ctx.createLinearGradient(x - 9, 0, x + 9, 0);
      staves.addColorStop(0, '#3a2b1d');
      staves.addColorStop(0.45, '#5d4630');
      staves.addColorStop(1, '#33251a');
      ctx.fillStyle = staves;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 25);
      ctx.quadraticCurveTo(x - 11, y - 12, x - 8, y);
      ctx.lineTo(x + 8, y);
      ctx.quadraticCurveTo(x + 11, y - 12, x + 9, y - 25);
      ctx.closePath();
      ctx.fill();
      // Lid.
      ctx.fillStyle = '#6b5238';
      ctx.beginPath();
      ctx.ellipse(x, y - 25, 9, 3.6, 0, 0, TAU);
      ctx.fill();
      // Stave seams.
      ctx.strokeStyle = 'rgba(24, 16, 10, 0.45)';
      ctx.lineWidth = 1;
      for (const off of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.moveTo(x + off, y - 24);
        ctx.lineTo(x + off * 0.9, y - 1);
        ctx.stroke();
      }
      // Iron hoops.
      ctx.strokeStyle = '#3d3a33';
      ctx.lineWidth = 2.4;
      for (const hy of [y - 20, y - 7]) {
        ctx.beginPath();
        ctx.ellipse(x, hy, 9.2, 3, 0, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(190, 175, 140, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y - 20.6, 9, 2.6, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }
    case 'urn': {
      shadow(ctx, x, y + 1, 8, 3, 0.3);
      ctx.fillStyle = '#57483a';
      ctx.beginPath();
      ctx.ellipse(x, y - 9, 7, 9, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#3a2f26';
      ctx.fillRect(x - 4, y - 20, 8, 3);
      break;
    }
    case 'well': {
      shadow(ctx, x, y + 4, 34, 13, 0.45);
      // Stone rim.
      ctx.fillStyle = '#4b463c';
      ctx.beginPath();
      ctx.ellipse(x, y - 8, 28, 15, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2a2823';
      ctx.beginPath();
      ctx.ellipse(x, y - 12, 20, 10.5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#0d0f10';
      ctx.beginPath();
      ctx.ellipse(x, y - 12, 17, 8.6, 0, 0, TAU);
      ctx.fill();
      // Rim blocks.
      ctx.strokeStyle = 'rgba(150, 140, 118, 0.35)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * TAU;
        const bx = x + Math.cos(a) * 24;
        const by = y - 8 + Math.sin(a) * 12.6;
        ctx.beginPath();
        ctx.moveTo(bx, by - 3);
        ctx.lineTo(bx, by + 2);
        ctx.stroke();
      }
      // Timber frame and crossbeam.
      ctx.fillStyle = '#4a3a29';
      ctx.fillRect(x - 26, y - 60, 5, 44);
      ctx.fillRect(x + 21, y - 60, 5, 44);
      ctx.fillStyle = '#5b4732';
      ctx.fillRect(x - 30, y - 64, 60, 6);
      ctx.fillStyle = '#3a2d20';
      ctx.fillRect(x - 30, y - 58, 60, 2);
      // Rope and bucket.
      ctx.strokeStyle = '#8a7a5c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 58);
      ctx.lineTo(x, y - 40);
      ctx.stroke();
      ctx.fillStyle = '#6b563c';
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 40);
      ctx.lineTo(x + 7, y - 40);
      ctx.lineTo(x + 5, y - 30);
      ctx.lineTo(x - 5, y - 30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#33281c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 37);
      ctx.lineTo(x + 7, y - 37);
      ctx.stroke();
      break;
    }
    case 'stall': {
      shadow(ctx, x, y + 3, 28, 10, 0.35);
      ctx.fillStyle = '#3a2e22';
      ctx.fillRect(x - 24, y - 22, 48, 8);
      ctx.fillRect(x - 20, y - 22, 4, 22);
      ctx.fillRect(x + 16, y - 22, 4, 22);
      ctx.fillStyle = '#5f3f3a';
      ctx.beginPath();
      ctx.moveTo(x - 28, y - 44);
      ctx.lineTo(x + 28, y - 44);
      ctx.lineTo(x + 22, y - 26);
      ctx.lineTo(x - 22, y - 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      for (let i = 0; i < 4; i += 1) ctx.fillRect(x - 22 + i * 12, y - 44, 4, 18);
      break;
    }
    case 'bench': {
      shadow(ctx, x, y + 1, 16, 4, 0.3);
      ctx.fillStyle = '#4a3729';
      ctx.fillRect(x - 16, y - 12, 32, 5);
      ctx.fillRect(x - 16, y - 6, 32, 3);
      ctx.fillStyle = '#2f231a';
      ctx.fillRect(x - 14, y - 8, 3, 8);
      ctx.fillRect(x + 11, y - 8, 3, 8);
      break;
    }
    case 'cart': {
      shadow(ctx, x, y + 3, 30, 10, 0.4);
      ctx.save();
      ctx.rotate(prop.rotate || 0);
      ctx.fillStyle = '#4b3626';
      ctx.fillRect(x - 26, y - 30, 52, 16);
      ctx.fillStyle = '#5f4632';
      ctx.fillRect(x - 26, y - 34, 52, 5);
      ctx.strokeStyle = '#2b1f16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x - 16, y + 2, 9, 0, Math.PI * 2);
      ctx.arc(x + 16, y + 2, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#6b5138';
      ctx.fillRect(x + 24, y - 26, 26, 4);
      ctx.restore();
      break;
    }
    case 'lantern': {
      shadow(ctx, x, y + 1, 8, 4, 0.3);
      ctx.fillStyle = '#332a22';
      ctx.fillRect(x - 2.5, y - 54, 5, 54);
      ctx.fillStyle = '#5b4a38';
      ctx.fillRect(x - 9, y - 58, 18, 4);
      drawFlame(ctx, x, y - 50, 5 + pulse * 1.5, 12, t);
      break;
    }
    case 'sack': {
      shadow(ctx, x, y + 1, 10, 4, 0.3);
      ctx.fillStyle = '#6b5a3f';
      ctx.beginPath();
      ctx.ellipse(x, y - 10, 10, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a3b28';
      ctx.fillRect(x - 3, y - 22, 6, 4);
      break;
    }
    case 'fence': {
      ctx.fillStyle = '#3d3327';
      ctx.fillRect(x - 2, y - 28, 4, 28);
      ctx.fillRect(x - 20, y - 20, 40, 3);
      ctx.fillRect(x - 20, y - 10, 40, 3);
      break;
    }
    case 'gate': {
      shadow(ctx, x, y + 3, 34, 10, 0.4);
      ctx.fillStyle = '#332c24';
      ctx.fillRect(x - 30, y - 80, 8, 82);
      ctx.fillRect(x + 22, y - 80, 8, 82);
      ctx.fillRect(x - 34, y - 84, 68, 9);
      ctx.strokeStyle = '#2a241d';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 22 + i * 11, y - 74);
        ctx.lineTo(x - 22 + i * 11, y - 8);
        ctx.stroke();
      }
      break;
    }
    case 'crypt': {
      shadow(ctx, x, y + 4, 48, 16, 0.45);
      ctx.fillStyle = '#2c2b25';
      ctx.beginPath();
      ctx.moveTo(x - 44, y);
      ctx.lineTo(x - 38, y - 54);
      ctx.quadraticCurveTo(x, y - 92, x + 38, y - 54);
      ctx.lineTo(x + 44, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0a0b09';
      ctx.beginPath();
      ctx.moveTo(x - 22, y);
      ctx.lineTo(x - 20, y - 34);
      ctx.quadraticCurveTo(x, y - 58, x + 20, y - 34);
      ctx.lineTo(x + 22, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#453f34';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(x - 40 + i * 30, y - 48 - (i === 1 ? 12 : 0), 16, 6);
        ctx.fillRect(x - 40 + i * 30, y - 34, 16, 5);
      }
      const g = ctx.createLinearGradient(x, y - 60, x, y);
      g.addColorStop(0, 'rgba(143, 216, 192, 0)');
      g.addColorStop(1, 'rgba(143, 216, 192, 0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 22, y - 60, 44, 60);
      break;
    }
    case 'altar': {
      shadow(ctx, x, y + 4, 48, 16, 0.55);
      // Stepped plinth.
      ctx.fillStyle = '#241f29';
      ctx.fillRect(x - 46, y - 10, 92, 12);
      ctx.fillStyle = '#312936';
      ctx.fillRect(x - 40, y - 20, 80, 12);
      ctx.fillStyle = '#3b3145';
      ctx.fillRect(x - 34, y - 28, 68, 10);
      // Slab.
      const slab = ctx.createLinearGradient(0, y - 58, 0, y - 28);
      slab.addColorStop(0, '#665578');
      slab.addColorStop(0.45, '#463a54');
      slab.addColorStop(1, '#2c2536');
      ctx.fillStyle = slab;
      roundRect(ctx, x - 30, y - 52, 60, 26, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(16, 11, 22, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Rune ring and notches cut into the slab.
      ctx.strokeStyle = 'rgba(206, 146, 255, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, y - 40, 19, 7.5, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(206, 146, 255, 0.32)';
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        ctx.fillRect(x + Math.cos(a) * 15 - 1, y - 40 + Math.sin(a) * 6 - 1, 2, 2);
      }
      // Skulls on the corners, candle stubs at the foot.
      ctx.fillStyle = '#cfc4a8';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x + side * 25, y - 53, 4.6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#241f29';
        ctx.fillRect(x + side * 25 - 2.4, y - 54, 1.6, 1.8);
        ctx.fillRect(x + side * 25 + 0.8, y - 54, 1.6, 1.8);
        ctx.fillStyle = '#cfc4a8';
      }
      ctx.fillStyle = '#7a6448';
      ctx.fillRect(x - 20, y - 33, 3, 8);
      ctx.fillRect(x + 18, y - 33, 3, 8);
      // Candle flames.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const fx of [x - 18.5, x + 19.5]) {
        const fl = ctx.createRadialGradient(fx, y - 36, 0, fx, y - 36, 14);
        fl.addColorStop(0, 'rgba(255, 196, 120, 0.5)');
        fl.addColorStop(1, 'rgba(255, 196, 120, 0)');
        ctx.fillStyle = fl;
        ctx.beginPath();
        ctx.arc(fx, y - 36, 14, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      const g = ctx.createRadialGradient(x, y - 38, 2, x, y - 38, 60);
      g.addColorStop(0, 'rgba(176, 107, 255, 0.24)');
      g.addColorStop(1, 'rgba(176, 107, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 38, 60, 0, TAU);
      ctx.fill();
      break;
    }
    case 'pew': {
      ctx.fillStyle = '#3b2f26';
      ctx.fillRect(x - 18, y - 14, 36, 5);
      ctx.fillRect(x - 16, y - 14, 4, 14);
      ctx.fillRect(x + 12, y - 14, 4, 14);
      break;
    }
    case 'waypoint': {
      shadow(ctx, x, y + 3, 24, 9, 0.4);
      ctx.fillStyle = '#3a3b3c';
      ctx.fillRect(x - 6, y - 52, 12, 52);
      ctx.fillStyle = '#4e5054';
      ctx.fillRect(x - 14, y - 58, 28, 8);
      const g = ctx.createRadialGradient(x, y - 62, 2, x, y - 62, 34);
      g.addColorStop(0, 'rgba(160, 220, 255, 0.8)');
      g.addColorStop(0.4, 'rgba(110, 180, 255, 0.3)');
      g.addColorStop(1, 'rgba(110, 180, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 62, 34, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(200, 240, 255, 0.9)';
      ctx.beginPath();
      ctx.ellipse(x, y - 62 + Math.sin(t * 2) * 2, 6, 10, 0, 0, TAU);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

function drawFlame(ctx, x, y, rx, ry, t) {
  const flick = 1 + Math.sin(t * 9 + x) * 0.12;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 1, x, y, ry * flick);
  g.addColorStop(0, 'rgba(255, 240, 190, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 165, 70, 0.7)');
  g.addColorStop(1, 'rgba(255, 90, 30, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y - ry * 0.25, rx * flick, ry * flick, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawNpc(ctx, game, npc) {
  const t = game.time;
  const isMaren = npc.role === 'healer';
  const color = isMaren ? '#8fb6c8' : '#b08a5a';
  shadow(ctx, npc.x, npc.y + 2, 16, 7, 0.4);
  ctx.save();
  ctx.translate(npc.x, npc.y + Math.sin(t * 2 + npc.x) * 1.2);
  ctx.fillStyle = shade(color, -0.45);
  ctx.beginPath();
  ctx.moveTo(-12, -52);
  ctx.lineTo(12, -52);
  ctx.quadraticCurveTo(18, -26, 14, -2);
  ctx.lineTo(-14, -2);
  ctx.quadraticCurveTo(-18, -26, -12, -52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9a98a';
  ctx.beginPath();
  ctx.arc(0, -58, 7, 0, TAU);
  ctx.fill();
  // Hood or hat.
  ctx.fillStyle = shade(color, -0.25);
  if (isMaren) {
    ctx.beginPath();
    ctx.moveTo(-10, -58);
    ctx.quadraticCurveTo(-9, -72, 0, -74);
    ctx.quadraticCurveTo(9, -72, 10, -58);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -64, 14, 4, 0, 0, TAU);
    ctx.fill();
    ctx.fillRect(-7, -72, 14, 8);
  }
  // Lantern.
  ctx.save();
  ctx.translate(14, -34);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 18);
  g.addColorStop(0, 'rgba(255, 200, 120, 0.7)');
  g.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffcf8a';
  ctx.fillRect(-3, -4, 6, 8);
  ctx.restore();
  ctx.restore();

  // Name and prompt.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '600 12px "Iowan Old Style", Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.lineWidth = 3;
  ctx.strokeText(npc.name, npc.x, npc.y - 84);
  ctx.fillText(npc.name, npc.x, npc.y - 84);
  const near = dist(game.player.x, game.player.y, npc.x, npc.y) < 110;
  if (near) {
    ctx.font = '11px Georgia, serif';
    ctx.fillStyle = '#c9b98f';
    ctx.fillText(isMaren ? 'Click to speak' : 'Click to trade', npc.x, npc.y - 70);
  }
  ctx.restore();
}

function drawExit(ctx, game, exit) {
  if (exit.kind !== 'gate') return;
  const t = game.time;
  ctx.save();
  const near = dist(game.player.x, game.player.y, exit.x, exit.y) < 150;
  if (near) {
    ctx.font = '600 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d9c9a0';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText(exit.label, exit.x, exit.y - 70);
    ctx.fillText(exit.label, exit.x, exit.y - 70);
  }
  const g = ctx.createRadialGradient(exit.x, exit.y - 20, 2, exit.x, exit.y - 20, 40 + Math.sin(t * 2) * 4);
  g.addColorStop(0, 'rgba(160, 210, 190, 0.14)');
  g.addColorStop(1, 'rgba(160, 210, 190, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(exit.x, exit.y - 20, 44, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Effects & projectiles                                               */
/* ------------------------------------------------------------------ */

function drawLoot(ctx, game, drop) {
  const bob = Math.sin(game.time * 2.4 + drop.t) * 2;
  const rarity = drop.item ? RARITY[drop.item.rarity] : null;
  const color = drop.item ? rarity.color : drop.gold ? '#f0c75e' : '#7fd8b8';
  ctx.save();
  shadow(ctx, drop.x, drop.y + 1, 10, 4, 0.35);
  const g = ctx.createRadialGradient(drop.x, drop.y - 10, 0, drop.x, drop.y - 10, 40);
  g.addColorStop(0, alpha(color, drop.item ? 0.28 : 0.18));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(drop.x, drop.y - 10, 40, 0, TAU);
  ctx.fill();

  if (drop.gold) {
    ctx.fillStyle = '#b8912f';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.ellipse(drop.x - 6 + i * 4, drop.y - 2 - (i % 2) * 3, 4, 2, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#f0cf6a';
    ctx.beginPath();
    ctx.ellipse(drop.x + 2, drop.y - 8 + bob * 0.3, 5, 2.4, 0.2, 0, TAU);
    ctx.fill();
  } else if (drop.potion) {
    const isHealth = drop.potion === 'health';
    ctx.fillStyle = '#26302a';
    roundRect(ctx, drop.x - 5, drop.y - 20 + bob, 10, 8, 2);
    ctx.fill();
    ctx.fillStyle = isHealth ? '#a03a32' : '#34508a';
    roundRect(ctx, drop.x - 7, drop.y - 14 + bob, 14, 12, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(drop.x - 4, drop.y - 12 + bob, 2, 6);
  } else if (drop.item) {
    ctx.save();
    ctx.translate(drop.x, drop.y - 14 + bob);
    ctx.fillStyle = alpha(color, 0.18);
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = color;
    roundRect(ctx, -6, -6, 12, 12, 3);
    ctx.fill();
    ctx.restore();
    // Beam.
    const beam = ctx.createLinearGradient(drop.x, drop.y - 64, drop.x, drop.y);
    beam.addColorStop(0, alpha(color, 0));
    beam.addColorStop(1, alpha(color, 0.16));
    ctx.fillStyle = beam;
    ctx.fillRect(drop.x - 6, drop.y - 64, 12, 64);
  }

  // Label.
  if (drop.item || drop.age > 0.3) {
    ctx.font = '600 12px "Iowan Old Style", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    const label = drop.item ? drop.item.name : drop.gold ? `${drop.gold} gold` : drop.potion === 'health' ? 'Healing Draught' : 'Ether Draught';
    ctx.strokeText(label, drop.x, drop.y - 26 + bob);
    ctx.fillStyle = color;
    ctx.fillText(label, drop.x, drop.y - 26 + bob);
  }
  ctx.restore();
}

function drawGroundEffect(ctx, game, effect) {
  const t = game.time;
  if (effect.kind === 'aura') {
    ctx.save();
    const pulse = 0.85 + Math.sin(t * 5) * 0.08;
    const g = ctx.createRadialGradient(effect.x, effect.y, 10, effect.x, effect.y, effect.radius * pulse);
    g.addColorStop(0, 'rgba(255, 150, 60, 0.05)');
    g.addColorStop(0.6, 'rgba(255, 120, 40, 0.12)');
    g.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, effect.radius * pulse, effect.radius * pulse * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = alpha('#ffb066', 0.3);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, effect.radius * pulse, effect.radius * pulse * 0.6, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  } else if (effect.kind === 'curse') {
    ctx.save();
    const k = clamp(effect.t / effect.duration, 0, 1);
    ctx.globalAlpha = 0.55 * (1 - k * 0.3);
    ctx.strokeStyle = '#a98be8';
    ctx.lineWidth = 2;
    for (let ring = 0; ring < 2; ring += 1) {
      const r = effect.radius * (0.5 + ring * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU + t * 0.4 * (ring ? -1 : 1);
        const x = effect.x + Math.cos(a) * r;
        const y = effect.y + Math.sin(a) * r * 0.55;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(120, 80, 180, 0.1)';
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, effect.radius, effect.radius * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  } else if (effect.kind === 'rain') {
    ctx.save();
    const k = 1 - clamp(effect.t / effect.duration, 0, 1);
    ctx.globalAlpha = 0.7 * k + 0.2;
    ctx.strokeStyle = alpha(effect.color, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, effect.radius, effect.radius * 0.5, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTelegraph(ctx, game, tele) {
  const k = clamp(tele.t / tele.duration, 0, 1);
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = alpha(tele.color, 0.16 + k * 0.16);
  ctx.beginPath();
  ctx.ellipse(tele.x, tele.y, tele.radius, tele.radius * 0.55, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = alpha(tele.color, 0.6);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(tele.x, tele.y, tele.radius * k, tele.radius * k * 0.55, 0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(tele.x, tele.y, tele.radius, tele.radius * 0.55, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawEffectOverlay(ctx, game, effect) {
  const t = game.time;
  if (effect.kind === 'bloom') {
    const k = clamp(effect.t / effect.duration, 0, 1);
    ctx.save();
    ctx.globalAlpha = (1 - k) * 0.8;
    ctx.strokeStyle = effect.color;
    ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, effect.radius * (0.3 + k), effect.radius * (0.3 + k) * 0.55, 0, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU + t;
      ctx.beginPath();
      ctx.moveTo(effect.x + Math.cos(a) * effect.radius * 0.3, effect.y - 6);
      ctx.lineTo(effect.x + Math.cos(a) * effect.radius * (0.5 + k), effect.y - 10 + Math.sin(a) * 20);
      ctx.stroke();
    }
    ctx.restore();
  } else if (effect.kind === 'shockwave') {
    const k = clamp(effect.t / effect.duration, 0, 1);
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = effect.color;
    ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, effect.radius * k + 10, (effect.radius * k + 10) * 0.55, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  } else if (effect.kind === 'rainHit') {
    const k = clamp(effect.t / effect.duration, 0, 1);
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = alpha(effect.color, 0.5);
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, effect.radius * k, effect.radius * k * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  } else if (effect.kind === 'rain') {
    const k = 1 - clamp(effect.t / effect.duration, 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.6 * k;
    ctx.strokeStyle = effect.color;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + t * 2;
      const r = effect.radius * (0.2 + ((i * 0.13 + t * 0.4) % 1) * 0.8);
      const x = effect.x + Math.cos(a) * r;
      const y = effect.y + Math.sin(a) * r * 0.5;
      ctx.beginPath();
      ctx.moveTo(x, y - 48);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSwing(ctx, game, swing) {
  const k = clamp(swing.t / swing.dur, 0, 1);
  ctx.save();
  ctx.translate(swing.x, swing.y - 34);
  ctx.rotate(swing.angle - swing.arc / 2 + k * swing.arc);
  ctx.globalAlpha = (1 - k) * 0.7;
  const g = ctx.createLinearGradient(20, 0, 78, 0);
  g.addColorStop(0, alpha(swing.color, 0));
  g.addColorStop(0.6, alpha(swing.color, 0.75));
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 58, -0.5, 0.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.7)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 58, -0.5, 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawProjectile(ctx, game, p) {
  ctx.save();
  if (p.sprite === 'arrow') {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = '#d9cdad';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.fillStyle = '#e8e0c8';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(7, -3);
    ctx.lineTo(7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-9, -4);
    ctx.moveTo(-14, 0);
    ctx.lineTo(-9, 4);
    ctx.stroke();
  } else if (p.sprite === 'boneShard') {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#efe9d6';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-7, -4);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 4);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = alpha('#9be0c4', 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, TAU);
    ctx.fill();
  } else if (p.sprite === 'knife') {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#dfe8f5';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-5, -3);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, 3);
    ctx.closePath();
    ctx.fill();
  } else {
    // Glowing bolt.
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16);
    g.addColorStop(0, alpha(p.color, 0.95));
    g.addColorStop(0.4, alpha(p.color, 0.45));
    g.addColorStop(1, alpha(p.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
