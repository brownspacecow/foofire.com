/* ------------------------------------------------------------------ *
 * Drone Drop — canvas artwork. Everything is drawn in code.
 * ------------------------------------------------------------------ */

import { clamp, lerp, easeOutCubic, DROP_TIME } from './rules.js';

export const CRADLE_Y = 31;

const TAU = Math.PI * 2;
const INK = '#0b0a24';
const CREAM = '#fff8e7';
const GOLD = '#ffd93d';
const CORAL = '#ff6b7a';
const MINT = '#8ef5d6';
const FONT = '"Trebuchet MS", "Segoe UI", Inter, system-ui, sans-serif';

export const DOT_STYLES = {
  sky: { light: '#d4f6ff', base: '#6cd8ff', glow: 'rgba(108, 216, 255, 0.5)' },
  pink: { light: '#ffe2f0', base: '#ff9bcf', glow: 'rgba(255, 155, 207, 0.48)' },
  mint: { light: '#dcfff5', base: '#7ef0c8', glow: 'rgba(126, 240, 200, 0.48)' },
  lilac: { light: '#efe6ff', base: '#c2a8ff', glow: 'rgba(194, 168, 255, 0.5)' },
  peach: { light: '#ffecd8', base: '#ffb77f', glow: 'rgba(255, 183, 127, 0.46)' },
};

const DRONE_LOOKS = {
  mint: { body: '#5fe3c4', light: '#c9fff2' },
  gold: { body: '#ffd45c', light: '#fff4c4' },
  coral: { body: '#ff8b9c', light: '#ffe0e6' },
};

const LOOKS = {
  loader: {
    skin: '#f6c59b',
    hair: '#4a2c1d',
    shirt: '#ffd447',
    accent: '#ff7a59',
    pants: '#2f3f86',
    hat: 'cap',
    hatColor: '#ff6b7a',
    wave: 0,
  },
  left: {
    skin: '#c98a5e',
    hair: '#2c1a17',
    shirt: '#67e0c6',
    accent: '#1f9a86',
    pants: '#3b2f70',
    hat: 'pigtails',
    wave: 1.9,
  },
  right: {
    skin: '#8d5a3b',
    hair: '#1f1614',
    shirt: '#c3a6ff',
    accent: '#7a5ad6',
    pants: '#26346b',
    hat: 'straw',
    wave: 3.4,
  },
};

/* ------------------------------------------------------------------ *
 * Small helpers
 * ------------------------------------------------------------------ */

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function starPath(ctx, x, y, outer, inner, points, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / points;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function sparkle(ctx, x, y, r, color = '#fff3b0', alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  starPath(ctx, x, y, r, r * 0.3, 4, 0);
  ctx.fill();
  ctx.restore();
}

export function eggPath(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.18);
  ctx.bezierCurveTo(r * 0.6, -r * 1.18, r * 0.94, -r * 0.35, r * 0.94, r * 0.18);
  ctx.bezierCurveTo(r * 0.94, r * 0.85, r * 0.5, r * 1.12, 0, r * 1.12);
  ctx.bezierCurveTo(-r * 0.5, r * 1.12, -r * 0.94, r * 0.85, -r * 0.94, r * 0.18);
  ctx.bezierCurveTo(-r * 0.94, -r * 0.35, -r * 0.6, -r * 1.18, 0, -r * 1.18);
  ctx.closePath();
}

export function drawEgg(ctx, x, y, r, rot = 0, options = {}) {
  const {
    outline = INK,
    fill = '#fff5df',
    lineWidth = Math.max(1.8, r * 0.2),
    alpha = 1,
    speckle = true,
  } = options;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  eggPath(ctx, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = outline;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  if (speckle) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.4, r * 0.2, r * 0.34, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(206, 159, 101, 0.55)';
    for (const [dx, dy, size] of [[0.32, 0.28, 0.09], [-0.16, 0.55, 0.07], [0.1, -0.18, 0.06]]) {
      circle(ctx, r * dx, r * dy, r * size);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ *
 * Sky and horizon
 * ------------------------------------------------------------------ */

export function drawSky(ctx, layout) {
  const { W, H, groundTop } = layout;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#070a24');
  sky.addColorStop(0.26, '#131744');
  sky.addColorStop(0.5, '#332370');
  sky.addColorStop(0.72, '#783a86');
  sky.addColorStop(0.88, '#dd6b72');
  sky.addColorStop(1, '#ffb25f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(
    W * 0.5,
    groundTop,
    12,
    W * 0.5,
    groundTop,
    Math.max(W * 0.62, 380)
  );
  glow.addColorStop(0, 'rgba(255, 190, 118, 0.4)');
  glow.addColorStop(0.55, 'rgba(255, 140, 128, 0.12)');
  glow.addColorStop(1, 'rgba(255, 140, 128, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, Math.max(0, groundTop - H * 0.5), W, H * 0.5 + 8);
}

export function drawStars(ctx, layout, backdrop, time) {
  for (const star of backdrop.stars) {
    const alpha = star.base * (0.58 + 0.42 * Math.sin(time * star.speed + star.phase));
    if (star.sparkle) {
      sparkle(ctx, star.nx * layout.W, star.ny * layout.H, star.r * 2.2, star.color, alpha);
    } else {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.color;
      circle(ctx, star.nx * layout.W, star.ny * layout.H, star.r);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawMoon(ctx, layout, time) {
  const R = layout.short ? 12 : layout.compact ? 15 : 18;
  const x = layout.W - clamp(layout.W * 0.075, 42, 84);
  const y = Math.max(R + 2, layout.topPad * 0.48);
  ctx.save();
  ctx.translate(x, y);
  const halo = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 3.4);
  halo.addColorStop(0, 'rgba(255, 233, 178, 0.22)');
  halo.addColorStop(1, 'rgba(255, 233, 178, 0)');
  ctx.fillStyle = halo;
  circle(ctx, 0, 0, R * 3.4);
  ctx.fill();

  ctx.rotate(-0.32 + Math.sin(time * 0.25) * 0.03);
  const start = 0.34 * Math.PI;
  const end = 1.66 * Math.PI;
  const sx = Math.cos(start) * R;
  const sy = Math.sin(start) * R;
  ctx.beginPath();
  ctx.arc(0, 0, R, start, end, false);
  ctx.quadraticCurveTo(R * 0.16, 0, sx, sy);
  ctx.closePath();
  ctx.fillStyle = '#ffefc2';
  ctx.shadowColor = 'rgba(255, 225, 150, 0.55)';
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(226, 190, 124, 0.5)';
  circle(ctx, -R * 0.46, -R * 0.22, R * 0.14);
  ctx.fill();
  circle(ctx, -R * 0.28, R * 0.4, R * 0.1);
  ctx.fill();
  circle(ctx, -R * 0.58, R * 0.16, R * 0.07);
  ctx.fill();
  ctx.restore();
}

export function drawClouds(ctx, layout, backdrop, time) {
  const { W } = layout;
  for (const cloud of backdrop.clouds) {
    const width = 140 * cloud.s;
    const cx = ((cloud.x + time * cloud.speed + 180 * cloud.s) % (W + width * 2.4)) - width * 1.2;
    const alpha = cloud.alpha * (layout.compact ? 0.85 : 1);
    ctx.save();
    ctx.translate(cx, cloud.y);
    ctx.scale(cloud.s, cloud.s);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffe1ec';
    ctx.shadowColor = 'rgba(255, 205, 232, 0.35)';
    ctx.shadowBlur = 18;
    roundRect(ctx, -62, -8, 124, 22, 11);
    ctx.fill();
    circle(ctx, -28, -12, 21);
    ctx.fill();
    circle(ctx, 4, -23, 27);
    ctx.fill();
    circle(ctx, 35, -8, 17);
    ctx.fill();
    ctx.restore();
  }
}

export function drawHorizon(ctx, layout, backdrop) {
  const { W, groundTop: gt } = layout;

  ctx.fillStyle = '#30236c';
  ctx.beginPath();
  ctx.moveTo(0, gt + 22);
  ctx.bezierCurveTo(W * 0.18, gt - 18, W * 0.36, gt + 2, W * 0.54, gt - 14);
  ctx.bezierCurveTo(W * 0.72, gt - 28, W * 0.86, gt + 2, W, gt - 10);
  ctx.lineTo(W, gt + 70);
  ctx.lineTo(0, gt + 70);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#28306f';
  ctx.beginPath();
  ctx.moveTo(0, gt + 32);
  ctx.bezierCurveTo(W * 0.14, gt + 2, W * 0.3, gt + 12, W * 0.46, gt + 4);
  ctx.bezierCurveTo(W * 0.64, gt - 6, W * 0.8, gt + 16, W, gt + 8);
  ctx.lineTo(W, gt + 74);
  ctx.lineTo(0, gt + 74);
  ctx.closePath();
  ctx.fill();

  for (const house of backdrop.townHouses) {
    const x = house.nx * W;
    const baseY = gt + house.dy;
    const w = house.w;
    const h = house.h;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = '#1b2358';
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 3, -h);
    ctx.lineTo(0, -h - house.roof);
    ctx.lineTo(w / 2 + 3, -h);
    ctx.lineTo(w / 2, 3);
    ctx.lineTo(-w / 2, 3);
    ctx.closePath();
    ctx.fill();
    if (house.chimney) ctx.fillRect(w * 0.18, -h - house.roof * 0.85, 5, house.roof * 0.55);
    const glow = ctx.createRadialGradient(0, -h * 0.5, 1, 0, -h * 0.5, 13);
    glow.addColorStop(0, 'rgba(255, 208, 112, 0.55)');
    glow.addColorStop(1, 'rgba(255, 208, 112, 0)');
    ctx.fillStyle = glow;
    circle(ctx, 0, -h * 0.5, 13);
    ctx.fill();
    ctx.fillStyle = '#ffd473';
    ctx.fillRect(-3, -h * 0.5 - 3, 6, 6);
    ctx.restore();
  }

  ctx.fillStyle = '#1c2a63';
  for (const tree of backdrop.tinyTrees) {
    const x = tree.nx * W;
    const y = gt + tree.dy;
    ctx.beginPath();
    ctx.moveTo(x, y - tree.h);
    ctx.lineTo(x + tree.w / 2, y);
    ctx.lineTo(x - tree.w / 2, y);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawGround(ctx, layout, backdrop) {
  const { W, H, groundTop: gt } = layout;
  ctx.beginPath();
  ctx.moveTo(0, gt + 12);
  ctx.bezierCurveTo(W * 0.22, gt - 8, W * 0.78, gt - 8, W, gt + 12);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  const grass = ctx.createLinearGradient(0, gt - 6, 0, H);
  grass.addColorStop(0, '#2e9b80');
  grass.addColorStop(0.55, '#1d7567');
  grass.addColorStop(1, '#12524f');
  ctx.fillStyle = grass;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, gt + 12);
  ctx.bezierCurveTo(W * 0.22, gt - 8, W * 0.78, gt - 8, W, gt + 12);
  ctx.strokeStyle = '#071c2d';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.lineCap = 'round';
  for (const tuft of backdrop.tufts) {
    ctx.strokeStyle = 'rgba(126, 236, 190, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x - 4, tuft.y - 7);
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + 1, tuft.y - 9);
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + 5, tuft.y - 6);
    ctx.stroke();
  }

  for (const flower of backdrop.flowers) {
    ctx.fillStyle = flower.color;
    for (let i = 0; i < 5; i += 1) {
      const a = flower.phase + (i * TAU) / 5;
      circle(ctx, flower.x + Math.cos(a) * flower.r, flower.y + Math.sin(a) * flower.r, flower.r * 0.75);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    circle(ctx, flower.x, flower.y, flower.r * 0.7);
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ *
 * Base camp: pad, barn, tree, sign, egg crate, humans
 * ------------------------------------------------------------------ */

export function drawProps(ctx, layout, state, time) {
  const { W, centerX, groundTop, squadScale, humanScale, footY, dotScale, helperOffset, short } = layout;
  const padY = groundTop + 32 * squadScale;
  ctx.save();
  ctx.translate(centerX, padY);
  ctx.fillStyle = 'rgba(8, 13, 40, 0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 126 * squadScale, 18 * squadScale, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 61, 0.52)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.ellipse(0, 0, 104 * squadScale, 14 * squadScale, 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const propScale = clamp(W / 1000, 0.74, 1) * Math.min(1, humanScale + 0.08);
  if (W >= 700 && !short) {
    drawBarn(ctx, W * 0.075, groundTop + 20, propScale);
    drawTree(ctx, W * 0.185, groundTop + 18, propScale * 0.95, time);
  }
  if (W >= 680) drawSign(ctx, W * 0.89, groundTop + 24, propScale);

  /* Egg crate beside the loader. */
  const crateX = centerX + 54 * humanScale;
  const crateScale = humanScale;
  ctx.save();
  ctx.translate(crateX + 10 * crateScale, footY - 2);
  ctx.scale(crateScale, crateScale);
  ctx.fillStyle = 'rgba(6, 16, 30, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 25, 6, 0, 0, TAU);
  ctx.fill();
  for (const [ex, ey, rot] of [[-10, -25, -0.16], [0, -29, 0.04], [10, -25, 0.18]]) {
    drawEgg(ctx, ex, ey, 7.5, rot, { lineWidth: 2.1 });
  }
  ctx.fillStyle = '#cf8a4f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  roundRect(ctx, -21, -22, 42, 25, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(11, 10, 36, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-18, -12);
  ctx.lineTo(18, -12);
  ctx.moveTo(-21, -4);
  ctx.lineTo(21, -4);
  ctx.stroke();
  ctx.fillStyle = '#ffe2a8';
  for (const [nx, ny] of [[-15, -17], [15, -17], [-15, -8], [15, -8]]) {
    circle(ctx, nx, ny, 1.4);
    ctx.fill();
  }
  ctx.restore();
}

function drawBarn(ctx, x, baseY, s) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(5, 20, 30, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 42, 7, 0, 0, TAU);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillStyle = '#c24c5b';
  roundRect(ctx, -31, -42, 62, 43, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7b2f4b';
  ctx.beginPath();
  ctx.moveTo(-38, -40);
  ctx.lineTo(0, -70);
  ctx.lineTo(38, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe2c2';
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(-27, -40);
  ctx.lineTo(-27, -34);
  ctx.moveTo(27, -40);
  ctx.lineTo(27, -34);
  ctx.strokeStyle = '#ffe2c2';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#43203a';
  roundRect(ctx, -11, -27, 22, 28, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = '#ffe2c2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -25);
  ctx.lineTo(9, -1);
  ctx.moveTo(9, -25);
  ctx.lineTo(-9, -1);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  circle(ctx, 0, -48, 5.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTree(ctx, x, baseY, s, time) {
  const sway = Math.sin(time * 1.1) * 0.03;
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(5, 20, 30, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 28, 6, 0, 0, TAU);
  ctx.fill();
  ctx.rotate(sway);
  ctx.fillStyle = '#7a4a33';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  roundRect(ctx, -5, -24, 10, 28, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#237f6d';
  for (const [cx, cy, r] of [[-14, -34, 18], [13, -36, 19], [0, -52, 22]]) {
    circle(ctx, cx, cy, r);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(112, 224, 183, 0.35)';
  for (const [cx, cy, r] of [[-10, -44, 7], [10, -56, 8], [8, -30, 5]]) {
    circle(ctx, cx, cy, r);
    ctx.fill();
  }
  ctx.restore();
}

function drawSign(ctx, x, baseY, s) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  ctx.fillStyle = '#8b5a35';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundRect(ctx, -3.5, -48, 7, 54, 2);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(-0.05);
  ctx.fillStyle = '#ffe2a8';
  ctx.lineWidth = 3;
  roundRect(ctx, -48, -74, 96, 28, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#22305f';
  ctx.font = `800 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SKY TOWN ↑', 0, -59.5);
  ctx.restore();
}

export function drawHumans(ctx, layout, state, time) {
  const { humans, humanScale } = layout;
  const { loaderBounce, helperBounce, cheer, sad } = state;

  const draw = (look, x, bounce, phase, index) => {
    const raise = clamp(Math.max(bounce, cheer), 0, 1);
    const hop = raise * 6 + cheer * 4.5 * Math.abs(Math.sin(time * 12 + index * 1.4));
    const wave = Math.sin(time * 8.5 + look.wave) * raise;
    drawHuman(ctx, x, humans.footY, humanScale, look, { raise, hop, wave, time, phase, sad });
  };

  draw(LOOKS.left, humans.leftX, helperBounce[0], 0.4, 1);
  draw(LOOKS.right, humans.rightX, helperBounce[1], 1.8, 2);
  draw(LOOKS.loader, humans.loaderX, loaderBounce, 0, 0);
}

function drawHuman(ctx, x, feetY, s, look, pose) {
  const { raise, hop, wave, time } = pose;
  const idle = Math.sin(time * 2 + look.wave) * 1.3 * (1 - raise);
  ctx.save();
  ctx.translate(x, feetY);
  /* Ground shadow stays on the grass while the body hops. */
  ctx.fillStyle = 'rgba(5, 16, 30, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 21 * s, 5.5 * s, 0, 0, TAU);
  ctx.fill();

  ctx.translate(0, (-hop + idle) * s);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  /* Legs and shoes. */
  ctx.fillStyle = look.pants;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  roundRect(ctx, -10.5, -25, 9, 24, 4);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, 1.5, -25, 9, 24, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2b2442';
  ctx.beginPath();
  ctx.ellipse(-7, -2, 8, 4.2, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(7, -2, 8, 4.2, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();

  /* Torso. */
  ctx.fillStyle = look.shirt;
  ctx.lineWidth = 2.8;
  roundRect(ctx, -15, -54, 30, 34, 11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = look.accent;
  roundRect(ctx, -6.5, -43, 13, 11, 3.5);
  ctx.fill();

  /* Pigtails peek out behind the head. */
  if (look.hat === 'pigtails') {
    ctx.fillStyle = look.hair;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    for (const side of [-1, 1]) {
      circle(ctx, side * 14.5, -61, 5.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = GOLD;
      circle(ctx, side * 11.8, -64.5, 2);
      ctx.fill();
      ctx.fillStyle = look.hair;
    }
  }

  /* Hair and face. */
  ctx.fillStyle = look.hair;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, -66, 13.4, 12.2, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = look.skin;
  circle(ctx, 0, -62.5, 11.2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  for (const ex of [-4.1, 4.1]) {
    circle(ctx, ex, -63.4, 1.55);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -59.3, 3.8, 0.14 * Math.PI, 0.86 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 100, 125, 0.35)';
  for (const side of [-1, 1]) {
    circle(ctx, side * 7.4, -58, 2.4);
    ctx.fill();
  }

  /* Hats. */
  if (look.hat === 'cap') {
    ctx.fillStyle = look.hatColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -64, 12.7, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, 1, -66, 15, 5.2, 2.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe27a';
    circle(ctx, 0, -76, 2.2);
    ctx.fill();
  } else if (look.hat === 'straw') {
    ctx.fillStyle = '#f2c768';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -72.5, 19.5, 5.2, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, -10.5, -84, 21, 13, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CORAL;
    roundRect(ctx, -10.5, -75.5, 21, 4, 1.5);
    ctx.fill();
  }

  /* Arms reach from holding an egg to cheering overhead. */
  const waveX = wave * 4;
  const hands = [
    { sx: -12.5, sy: -47, holdX: -7, holdY: -36, upX: -17, upY: -69, elbowX: -19, elbowY: -55 },
    { sx: 12.5, sy: -47, holdX: 7, holdY: -36, upX: 17, upY: -69, elbowX: 19, elbowY: -55 },
  ];

  /* Held egg (behind the hands). */
  const eggAlpha = clamp(1 - raise * 1.8, 0, 1);
  if (eggAlpha > 0.02) {
    drawEgg(ctx, 0, -36 + (raise > 0.3 ? -4 * raise : 0), 8, -0.05, { alpha: eggAlpha, lineWidth: 2.1 });
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i += 1) {
    const arm = hands[i];
    const sign = i === 0 ? -1 : 1;
    const hx = lerp(arm.holdX, arm.upX, raise) + (i === 1 ? waveX : 0);
    const hy = lerp(arm.holdY, arm.upY, raise) + (i === 1 ? wave * 1.5 : 0);
    const ex = lerp(sign * 15, arm.elbowX, raise);
    const ey = lerp(-38, arm.elbowY, raise);
    const mx = lerp(arm.sx, ex, 0.5);
    const my = lerp(arm.sy, ey, 0.5);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 7.4;
    ctx.beginPath();
    ctx.moveTo(arm.sx, arm.sy);
    ctx.quadraticCurveTo(ex, ey, hx, hy);
    ctx.stroke();

    ctx.strokeStyle = look.skin;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(arm.sx, arm.sy);
    ctx.quadraticCurveTo(ex, ey, hx, hy);
    ctx.stroke();

    ctx.strokeStyle = look.shirt;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(arm.sx, arm.sy);
    ctx.lineTo(mx, my);
    ctx.stroke();

    ctx.fillStyle = look.skin;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    circle(ctx, hx, hy, 3.9);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/* ------------------------------------------------------------------ *
 * Sky town: house dots and the aiming circle
 * ------------------------------------------------------------------ */

export function drawHouses(ctx, layout, state, liveHouses, time) {
  const { phase, phaseT, hover, dotFlash, shot, short } = state;
  let alpha = 1;
  if (phase === 'reload' || phase === 'over') alpha = 0.64;
  else if (phase === 'climb') alpha = lerp(0.64, 1, easeOutCubic(clamp(phaseT / 0.95, 0, 1)));
  else if (phase === 'return') alpha = lerp(0.9, 0.5, clamp(phaseT / 0.75, 0, 1));
  const dropT = phase === 'drop' ? clamp(phaseT / DROP_TIME, 0, 1) : 0;

  ctx.save();
  ctx.globalAlpha = alpha;

  /* Neighbor dots first, main house on top. */
  for (const house of liveHouses) {
    if (house.type === 'main') continue;
    drawSmallDot(ctx, layout, house, time, hover, dotFlash, shot, dropT, phase, short);
  }
  for (const house of liveHouses) {
    if (house.type === 'main') {
      drawMainDot(ctx, layout, house, time, hover, dotFlash, shot, dropT, phase, short);
    }
  }
  ctx.restore();
}

function drawSmallDot(ctx, layout, house, time, hover, dotFlash, shot, dropT, phase, short) {
  const style = DOT_STYLES[house.color] || DOT_STYLES.sky;
  const flash = dotFlash && dotFlash.houseId === house.id ? clamp(dotFlash.remaining / dotFlash.total, 0, 1) : 0;
  const hovered = hover && hover.houseId === house.id;
  const targeted = phase === 'drop' && shot && shot.houseId === house.id;
  const r = house.radius * (1 + flash * 0.22 + (hovered ? 0.08 : 0));
  const { x, y } = house;

  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.8);
  glow.addColorStop(0, style.glow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  circle(ctx, x, y, r * 2.8);
  ctx.fill();

  if (hovered || targeted) {
    const ringR = r + 7 + (targeted ? dropT * 5 : Math.sin(time * 6) * 1.2);
    ctx.strokeStyle = MINT;
    ctx.lineWidth = 2.6;
    ctx.globalAlpha *= 0.9;
    circle(ctx, x, y, ringR);
    ctx.stroke();
    ctx.globalAlpha /= 0.9;
  }

  ctx.save();
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = 14;
  const core = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.36, style.light);
  core.addColorStop(1, style.base);
  ctx.fillStyle = core;
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, r * 0.26);
  circle(ctx, x, y, r);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  circle(ctx, x - r * 0.32, y - r * 0.36, r * 0.2);
  ctx.fill();

  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.75})`;
    circle(ctx, x, y, r + 1);
    ctx.fill();
  }

  if (hovered) {
    const pillW = 42;
    const pillH = 19;
    const py = Math.max(12, y - r - 20);
    ctx.fillStyle = 'rgba(8, 10, 34, 0.9)';
    ctx.strokeStyle = MINT;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x - pillW / 2, py - pillH / 2, pillW, pillH, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = MINT;
    ctx.font = `800 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+30', x, py + 0.5);
  }
  void short;
  void layout;
}

function drawHouseGlyph(ctx, x, y, w, h) {
  ctx.fillStyle = '#5a3500';
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.58);
  ctx.lineTo(x - w * 0.58, y - h * 0.02);
  ctx.lineTo(x + w * 0.58, y - h * 0.02);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, x - w * 0.4, y - h * 0.03, w * 0.8, h * 0.56, Math.max(1.5, w * 0.07));
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, x - w * 0.11, y + h * 0.2, w * 0.22, h * 0.33, Math.max(1, w * 0.05));
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  roundRect(ctx, x - w * 0.18, y - h * 0.07, w * 0.14, h * 0.14, 1.5);
  ctx.fill();
}

function drawMainDot(ctx, layout, house, time, hover, dotFlash, shot, dropT, phase, short) {
  const flash = dotFlash && dotFlash.houseId === house.id ? clamp(dotFlash.remaining / dotFlash.total, 0, 1) : 0;
  const hovered = hover && hover.houseId === house.id;
  const targeted = phase === 'drop' && shot && shot.houseId === house.id;
  const r = house.radius * (1 + flash * 0.18 + (hovered ? 0.05 : 0));
  const { x, y } = house;

  const glow = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.85);
  glow.addColorStop(0, `rgba(255, 217, 61, ${0.42 + (hovered ? 0.16 : 0) + flash * 0.2})`);
  glow.addColorStop(0.55, 'rgba(255, 190, 70, 0.14)');
  glow.addColorStop(1, 'rgba(255, 190, 70, 0)');
  ctx.fillStyle = glow;
  circle(ctx, x, y, r * 2.85);
  ctx.fill();

  /* Expanding pulse rings. */
  for (let k = 0; k < 2; k += 1) {
    const cycle = ((time * 0.55 + k * 0.5) % 1 + 1) % 1;
    const ringR = r + 6 + cycle * 22;
    ctx.strokeStyle = `rgba(255, 217, 61, ${(1 - cycle) * 0.55})`;
    ctx.lineWidth = 2.4;
    circle(ctx, x, y, ringR);
    ctx.stroke();
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 233, 150, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([3, 6]);
  ctx.lineDashOffset = -time * 8;
  circle(ctx, x, y, r + 8);
  ctx.stroke();
  ctx.restore();

  if (hovered || targeted) {
    const cycle = targeted ? dropT : (time * 0.9) % 1;
    ctx.strokeStyle = `rgba(255, 236, 150, ${targeted ? 0.95 - dropT * 0.3 : 0.9})`;
    ctx.lineWidth = 3;
    circle(ctx, x, y, r + 10 + (targeted ? cycle * 10 : Math.sin(time * 6) * 1.4));
    ctx.stroke();
  }

  ctx.save();
  ctx.shadowColor = 'rgba(255, 210, 70, 0.85)';
  ctx.shadowBlur = 22;
  const core = ctx.createRadialGradient(x - r * 0.36, y - r * 0.42, r * 0.08, x, y, r);
  core.addColorStop(0, '#fffbdc');
  core.addColorStop(0.36, '#ffe885');
  core.addColorStop(0.82, '#ffc92b');
  core.addColorStop(1, '#ffb31f');
  ctx.fillStyle = core;
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(3, r * 0.15);
  circle(ctx, x, y, r);
  ctx.stroke();

  drawHouseGlyph(ctx, x, y + r * 0.03, r * 0.86, r * 0.78);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  circle(ctx, x - r * 0.42, y - r * 0.46, r * 0.15);
  ctx.fill();

  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.62})`;
    circle(ctx, x, y, r + 1);
    ctx.fill();
  }

  /* Label pill above the main house. */
  const fontPx = clamp(10.5 * layout.dotScale + 0.8, 9, 11.5);
  ctx.font = `800 ${fontPx}px ${FONT}`;
  const label = '★ MAIN HOUSE';
  const pillW = Math.max(88, ctx.measureText(label).width + 20);
  const pillH = 21;
  const py = Math.max(pillH / 2 + 3, y - r - 22);
  ctx.fillStyle = 'rgba(8, 10, 34, 0.9)';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x - pillW / 2, py - pillH / 2, pillW, pillH, 10.5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 6, py + pillH / 2 - 1);
  ctx.lineTo(x, py + pillH / 2 + 6);
  ctx.lineTo(x + 6, py + pillH / 2 - 1);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 10, 34, 0.9)';
  ctx.fill();
  ctx.fillStyle = '#ffe680';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, py + 0.5);
  void short;
}

/* ------------------------------------------------------------------ *
 * Drones, cradle and eggs
 * ------------------------------------------------------------------ */

export function drawSquad(ctx, layout, state, time) {
  const s = layout.squadScale;
  const { droneX: x, droneY: y, droneTilt: tilt, hasEgg, load, phase, eggSway } = state;
  const flying = phase === 'climb' || phase === 'aim' || phase === 'drop' || phase === 'result';
  const rotorPhase = time * (phase === 'climb' ? 28 : 20);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);

  /* Cables from each drone to the egg cradle. */
  const cable = (x1, y1, x2, y2) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(9, 10, 36, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 236, 196, 0.92)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  cable(-35, 8, -16, 40);
  cable(35, 8, 16, 40);
  cable(0, -15, 0, 19);

  /* Egg or empty slot with a loading ring. */
  if (hasEgg) {
    drawEgg(ctx, 0, CRADLE_Y, 14, eggSway || 0, { lineWidth: 2.8 });
  } else {
    ctx.save();
    ctx.translate(0, CRADLE_Y);
    eggPath(ctx, 13.2);
    ctx.fillStyle = 'rgba(255, 248, 231, 0.08)';
    ctx.fill();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255, 248, 231, 0.62)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    const showLoad = phase === 'reload' || phase === 'climb' || phase === 'aim';
    if (showLoad) {
      const progress = clamp(load, 0, 1);
      const ringR = 23.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(9, 10, 36, 0.55)';
      ctx.lineWidth = 5;
      circle(ctx, 0, CRADLE_Y, ringR);
      ctx.stroke();
      if (progress > 0.01) {
        ctx.strokeStyle = GOLD;
        ctx.shadowColor = 'rgba(255, 217, 61, 0.8)';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        ctx.arc(0, CRADLE_Y, ringR, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
  }

  /* Sling bar that holds the egg. */
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(-18, 37);
  ctx.quadraticCurveTo(-18, 48, -7, 48);
  ctx.lineTo(7, 48);
  ctx.quadraticCurveTo(18, 48, 18, 37);
  ctx.stroke();
  ctx.strokeStyle = '#f2b45c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-18, 37);
  ctx.quadraticCurveTo(-18, 48, -7, 48);
  ctx.lineTo(7, 48);
  ctx.quadraticCurveTo(18, 48, 18, 37);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = GOLD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    circle(ctx, side * 18, 37, 2.8);
    ctx.fill();
    ctx.stroke();
  }

  /* Three little drones in a V, leader in the middle. */
  const bob = (offset) => Math.sin(time * 2.4 + offset) * 1.6;
  drawDrone(ctx, -41, 0 + bob(0.4), 0.92, DRONE_LOOKS.mint, rotorPhase, flying);
  drawDrone(ctx, 41, 0 + bob(2.2), 0.92, DRONE_LOOKS.coral, rotorPhase + 1.3, flying);
  drawDrone(ctx, 0, -24 + bob(4), 1, DRONE_LOOKS.gold, rotorPhase + 2.1, flying);

  ctx.restore();
}

function drawDrone(ctx, x, y, s, look, rotorPhase, flying) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const side of [-1, 1]) {
    /* Arm. */
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(side * 9, -2);
    ctx.lineTo(side * 22, -8);
    ctx.stroke();

    /* Motor hub. */
    ctx.fillStyle = '#2b2b63';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRect(ctx, side * 22 - 4.5, -13, 9, 7, 2.5);
    ctx.fill();
    ctx.stroke();

    /* Spinning rotor blur. */
    const rx = 10.5 + Math.sin(rotorPhase + side * 1.4) * 1.7;
    const alpha = (flying ? 0.26 : 0.2) + 0.1 * Math.sin(rotorPhase * 1.6 + side);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(side * 22, -15.5, rx, 3, side * 0.08, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 248, 231, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(side * 22, -15.5, rx, 3, side * 0.08, 0, TAU);
    ctx.stroke();

    ctx.fillStyle = GOLD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    circle(ctx, side * 22, -15.5, 2.3);
    ctx.fill();
    ctx.stroke();
  }

  /* Landing skids. */
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-8, 8);
  ctx.lineTo(-10, 13);
  ctx.lineTo(-3, 13);
  ctx.moveTo(8, 8);
  ctx.lineTo(10, 13);
  ctx.lineTo(3, 13);
  ctx.stroke();

  /* Body. */
  ctx.fillStyle = look.body;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  roundRect(ctx, -14, -9.5, 28, 19.5, 9);
  ctx.fill();
  ctx.stroke();

  /* Belly stripe. */
  ctx.fillStyle = look.light;
  ctx.globalAlpha *= 0.7;
  roundRect(ctx, -8.5, 4.6, 17, 2.8, 1.4);
  ctx.fill();
  ctx.globalAlpha /= 0.7;

  /* Eyes. */
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  for (const ex of [-5.2, 5.2]) {
    circle(ctx, ex, -2.4, 3.4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  for (const ex of [-4.4, 6]) {
    circle(ctx, ex, -1.9, 1.5);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 107, 122, 0.55)';
  for (const side of [-1, 1]) {
    circle(ctx, side * 9.6, 1.6, 1.7);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0.8, 0.8, 2.7, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  /* Top beacon. */
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  circle(ctx, 0, -11.5, 2.3);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawDropEgg(ctx, layout, state, liveHouses) {
  if (state.phase !== 'drop' || !state.shot) return;
  const shot = state.shot;
  const t = clamp(state.phaseT / DROP_TIME, 0, 1);
  const from = { x: shot.startX, y: shot.startY };
  let to = { x: shot.missX, y: shot.missY };
  if (shot.kind !== 'miss' && shot.houseId) {
    const target = liveHouses.find((house) => house.id === shot.houseId);
    if (target) to = { x: target.x, y: target.y };
  }

  const cx = (from.x + to.x) / 2 - (to.y - from.y) * 0.16;
  const cy = (from.y + to.y) / 2 + (to.x - from.x) * 0.16;
  const at = (u) => ({
    x: (1 - u) * (1 - u) * from.x + 2 * (1 - u) * u * cx + u * u * to.x,
    y: (1 - u) * (1 - u) * from.y + 2 * (1 - u) * u * cy + u * u * to.y,
  });
  const radius = 14 * layout.squadScale;

  ctx.save();
  ctx.strokeStyle = shot.kind === 'miss' ? 'rgba(255, 248, 231, 0.22)' : 'rgba(255, 217, 61, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([2, 8]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(cx, cy, to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);

  const spin = t * (shot.kind === 'miss' ? 9 : 5.6);
  for (let k = 2; k >= 0; k -= 1) {
    const u = clamp(t - k * 0.045, 0, 1);
    const p = at(u);
    const r = radius * (1 - 0.42 * u);
    if (k === 0) {
      drawEgg(ctx, p.x, p.y, r, spin, { lineWidth: Math.max(2, 2.8 * layout.squadScale) });
    } else {
      drawEgg(ctx, p.x, p.y, r, spin, {
        lineWidth: 1.5,
        alpha: 0.16 / k,
        speckle: false,
        outline: null,
      });
    }
  }
  ctx.restore();
}

export function drawTossEggs(ctx, state, layout) {
  for (const toss of state.tossEggs) {
    const u = clamp(toss.t / toss.dur, 0, 1);
    const inv = 1 - u;
    const x = inv * inv * toss.x0 + 2 * inv * u * toss.cx + u * u * toss.x1;
    const y = inv * inv * toss.y0 + 2 * inv * u * toss.cy + u * u * toss.y1;
    const r = 8.2 * layout.humanScale * (1 - 0.25 * u);
    drawEgg(ctx, x, y, r, u * toss.spin, {
      alpha: u > 0.82 ? (1 - u) / 0.18 : 1,
      lineWidth: Math.max(1.7, r * 0.22),
    });
  }
}

export function drawRipples(ctx, state) {
  for (const ripple of state.ripples) {
    const u = clamp(ripple.t / ripple.dur, 0, 1);
    ctx.strokeStyle = `rgba(255, 217, 61, ${(1 - u) * 0.6})`;
    ctx.lineWidth = 3 - u * 2;
    circle(ctx, ripple.x, ripple.y, 10 + u * 34);
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ *
 * Aiming reticle: a circle with plus signs inside
 * ------------------------------------------------------------------ */

export function reticleTone(kind) {
  if (kind === 'main') return { stroke: GOLD, fill: 'rgba(255, 217, 61, 0.16)', glow: 'rgba(255, 217, 61, 0.7)' };
  if (kind === 'house') return { stroke: MINT, fill: 'rgba(142, 245, 214, 0.14)', glow: 'rgba(142, 245, 214, 0.6)' };
  return { stroke: CREAM, fill: 'rgba(7, 8, 29, 0.16)', glow: 'rgba(255, 248, 231, 0.45)' };
}

export function drawReticle(ctx, layout, state, time) {
  const { phase, phaseT, aim, hover, shot, reticleBounce } = state;
  const R = layout.retR;

  if (phase === 'drop' && shot) {
    const t = clamp(phaseT / DROP_TIME, 0, 1);
    const tone = reticleTone(shot.kind === 'main' ? 'main' : shot.kind === 'house' ? 'house' : 'idle');
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = tone.stroke;
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.lineWidth = 3.2;
    circle(ctx, aim.x, aim.y, R * (1 + t * 0.95));
    ctx.stroke();
    ctx.globalAlpha = (1 - t) * 0.5;
    ctx.lineWidth = 2;
    circle(ctx, aim.x, aim.y, R * (1 + t * 0.4));
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (phase !== 'aim' && phase !== 'demo') return;
  const kind = hover ? hover.kind : 'none';
  const tone = reticleTone(kind);
  const locked = kind !== 'none';
  const appear = phase === 'aim' ? easeOutCubic(clamp(phaseT / 0.18, 0, 1)) : 1;

  /* Faint aim line from the egg cradle to the reticle. */
  const cradleX = state.droneX;
  const cradleY = state.droneY + CRADLE_Y * layout.squadScale;
  const dx = aim.x - cradleX;
  const dy = aim.y - cradleY;
  const len = Math.hypot(dx, dy);
  if (len > R + 70) {
    const ux = dx / len;
    const uy = dy / len;
    ctx.save();
    ctx.strokeStyle = kind === 'main' ? 'rgba(255, 217, 61, 0.38)' : kind === 'house' ? 'rgba(142, 245, 214, 0.34)' : 'rgba(255, 248, 231, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    ctx.moveTo(cradleX + ux * 28 * layout.squadScale, cradleY + uy * 28 * layout.squadScale);
    ctx.lineTo(aim.x - ux * (R + 8), aim.y - uy * (R + 8));
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(aim.x, aim.y);
  const scale =
    (0.82 + 0.18 * appear) * (1 + (locked ? 0.03 * Math.sin(time * 5) : 0) + reticleBounce * 0.12);
  ctx.scale(scale, scale);
  const k = R / 34;

  ctx.fillStyle = tone.fill;
  circle(ctx, 0, 0, R - 1.5);
  ctx.fill();

  const plus = (px, py, arm) => {
    ctx.beginPath();
    ctx.moveTo(px - arm, py);
    ctx.lineTo(px + arm, py);
    ctx.moveTo(px, py - arm);
    ctx.lineTo(px, py + arm);
    ctx.stroke();
  };
  const mark = (extra, color, glow) => {
    ctx.strokeStyle = color;
    ctx.shadowColor = glow ? tone.glow : 'transparent';
    ctx.shadowBlur = glow ? 11 * k : 0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.lineWidth = (3.2 + extra) * k;
    circle(ctx, 0, 0, R);
    ctx.stroke();

    ctx.lineWidth = (3.2 + extra) * k;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (R - 4), Math.sin(a) * (R - 4));
      ctx.lineTo(Math.cos(a) * (R + 7), Math.sin(a) * (R + 7));
      ctx.stroke();
    }

    ctx.lineWidth = (3.2 + extra) * k;
    plus(0, 0, 8.6 * k);

    ctx.lineWidth = (2.5 + extra * 0.8) * k;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      plus(Math.cos(a) * R * 0.56, Math.sin(a) * R * 0.56, 4.2 * k);
    }
  };

  mark(3.8, 'rgba(7, 8, 29, 0.82)', false);
  mark(0, tone.stroke, true);
  ctx.shadowBlur = 0;

  if (locked) {
    ctx.save();
    ctx.strokeStyle = tone.stroke;
    ctx.globalAlpha = 0.86;
    ctx.lineWidth = 2 * k;
    ctx.setLineDash([6 * k, 7 * k]);
    ctx.lineDashOffset = -time * 26;
    circle(ctx, 0, 0, R + 9.5);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ *
 * Particles, popups and the tap prompt
 * ------------------------------------------------------------------ */

export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const f = clamp(p.life / p.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = p.alpha ?? 1;

    if (p.shape === 'ring') {
      const r = p.size + (1 - f) * p.size * 4.4;
      ctx.globalAlpha = f * 0.85;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      circle(ctx, p.x, p.y, r);
      ctx.stroke();
    } else if (p.shape === 'puff') {
      ctx.globalAlpha = f * 0.5;
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, p.size * (1.2 - 0.4 * f));
      ctx.fill();
    } else {
      ctx.globalAlpha = Math.min(1, f * 1.8) * (p.alpha ?? 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillStyle = p.color;
      if (p.shape === 'star') {
        starPath(ctx, 0, 0, p.size, p.size * 0.32, 4, 0);
        ctx.fill();
      } else if (p.shape === 'plus') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, p.size * 0.38);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.62, 0);
        ctx.lineTo(p.size * 0.62, 0);
        ctx.moveTo(0, -p.size * 0.62);
        ctx.lineTo(0, p.size * 0.62);
        ctx.stroke();
      } else if (p.shape === 'confetti') {
        roundRect(ctx, -p.size * 0.7, -p.size * 0.34, p.size * 1.4, p.size * 0.68, 2);
        ctx.fill();
      } else {
        circle(ctx, 0, 0, p.size * 0.55);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawPopups(ctx, state) {
  for (const pop of state.popups) {
    const t = 1 - pop.life / pop.maxLife;
    const rise = easeOutCubic(t) * 42;
    const fade = pop.life < 0.24 ? pop.life / 0.24 : 1;
    const popScale = t < 0.16 ? 0.72 + (t / 0.16) * 0.34 : 1.06 - 0.06 * Math.min(1, (t - 0.16) / 0.18);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(pop.x, pop.y - rise);
    ctx.scale(popScale, popScale);
    ctx.font = `900 ${pop.size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, pop.size * 0.22);
    ctx.strokeStyle = 'rgba(8, 10, 34, 0.9)';
    ctx.strokeText(pop.text, 0, 0);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }
}

export function drawTapPrompt(ctx, layout, state, time) {
  if (state.phase !== 'reload' || state.mode !== 'playing') return;
  const { centerX, baseDroneY, squadScale, dotScale } = layout;
  const y = baseDroneY - 43 * squadScale - 22 + Math.sin(time * 6.5) * 3;
  const x = centerX;
  const scale = 1 + Math.sin(time * 7) * 0.035;
  const fontPx = clamp(12 * Math.max(0.85, dotScale), 10.5, 13);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.font = `900 ${fontPx}px ${FONT}`;
  const label = 'TAP FAST!';
  const w = ctx.measureText(label).width + 26;
  const h = 26;
  ctx.fillStyle = 'rgba(7, 8, 29, 0.45)';
  roundRect(ctx, -w / 2 + 2.5, -h / 2 + 3, w, h, 13);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  roundRect(ctx, -w / 2, -h / 2, w, h, 13);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6, h / 2 - 1);
  ctx.lineTo(0, h / 2 + 7);
  ctx.lineTo(6, h / 2 - 1);
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-6, h / 2 - 1);
  ctx.lineTo(0, h / 2 + 7);
  ctx.lineTo(6, h / 2 - 1);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0.8);
  ctx.restore();
  void lerp;
}
