/* ------------------------------------------------------------------ *
 * Drone Drop — screen layout, backdrop and frame rendering
 * ------------------------------------------------------------------ */

import { clamp, dotPosition } from './rules.js';
import * as art from './art.js';

export const CRADLE_Y = art.CRADLE_Y;

export function computeLayout(width, height) {
  const W = Math.max(1, width);
  const H = Math.max(1, height);
  const short = H < 420;
  const compact = W < 640;

  const groundH = short ? 46 : compact ? 84 : clamp(H * 0.165, 88, 106);
  const groundTop = H - groundH;
  const climbGap = short ? 66 : compact ? 124 : Math.min(150, H * 0.25);
  const hoverY = groundTop - climbGap;
  const topPad = short ? 20 : compact ? 36 : 46;
  const fieldTop = topPad + 6;
  const fieldBottom = hoverY - (short ? 30 : 42);

  const dotScale = short
    ? clamp(H / 300, 0.66, 0.82)
    : compact
      ? clamp(W / 500, 0.78, 0.95)
      : clamp(Math.min(W / 1000, H / 640), 0.84, 1.04);
  const squadScale = short
    ? clamp(H / 360, 0.64, 0.78)
    : compact
      ? clamp(W / 460, 0.8, 0.94)
      : clamp(Math.min(W / 1000, H / 620), 0.86, 1.04);
  const humanScale = short
    ? clamp(H / 350, 0.64, 0.78)
    : compact
      ? clamp(W / 470, 0.8, 0.94)
      : clamp(Math.min(W / 1020, H / 620), 0.86, 1.02);

  const retR = short ? 24 : compact ? 29 : 34;
  const field = { x0: 12, x1: W - 12, y0: fieldTop, y1: fieldBottom };
  const aimBounds = {
    x0: retR + 6,
    x1: W - retR - 6,
    y0: Math.max(fieldTop - 2, retR + 4),
    y1: fieldBottom + 2,
  };
  const centerX = W / 2;
  const helperOffset = clamp(W * 0.27, 88, 168);
  const footY = H - (short ? 2 : 6);
  const baseDroneY = groundTop - 14 * squadScale;

  return {
    W,
    H,
    short,
    compact,
    groundH,
    groundTop,
    climbGap,
    hoverY,
    topPad,
    fieldTop,
    fieldBottom,
    dotScale,
    squadScale,
    humanScale,
    retR,
    field,
    aimBounds,
    centerX,
    helperOffset,
    footY,
    baseDroneY,
    mainSlack: short ? 8 : 10,
    smallSlack: short ? 6 : 8,
    touchLift: Math.min(56, Math.max(36, H * 0.085)),
    humans: {
      loaderX: centerX,
      leftX: centerX - helperOffset,
      rightX: centerX + helperOffset,
      footY,
    },
  };
}

function makeRng(seed = 20261220) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function createBackdrop(layout) {
  const { W, H, groundTop, groundH, fieldBottom, dotScale } = layout;
  const rng = makeRng(Math.round(W * 31 + H * 17 + 7));

  const starCount = clamp(Math.round((W * H) / 8500), 34, 96);
  const starColors = ['#ffffff', '#fff3d6', '#d9e6ff', '#ffe6c7'];
  const stars = Array.from({ length: starCount }, () => {
    const sparkle = rng() < 0.075;
    return {
      nx: 0.02 + rng() * 0.96,
      ny: Math.pow(rng(), 1.22) * 0.68,
      r: (sparkle ? 1.5 : 0.55) + rng() * (sparkle ? 1 : 1.35),
      base: 0.35 + rng() * 0.55,
      phase: rng() * Math.PI * 2,
      speed: 0.6 + rng() * 1.6,
      color: starColors[Math.floor(rng() * starColors.length)],
      sparkle,
    };
  });

  const cloudCount = clamp(Math.round(W / 230), 2, 6);
  const cloudTop = fieldBottom + 14;
  const cloudBottom = groundTop - 20;
  const clouds = Array.from({ length: cloudCount }, (_, index) => {
    const y = cloudBottom > cloudTop ? cloudTop + rng() * (cloudBottom - cloudTop) : (cloudTop + cloudBottom) / 2;
    return {
      x: (index / cloudCount) * W + rng() * 160,
      y,
      s: 0.7 + rng() * 0.6,
      speed: 4 + rng() * 8,
      alpha: 0.09 + rng() * 0.08,
    };
  });

  const houseCount = clamp(Math.round(W / 135), 4, 8);
  const propK = clamp(dotScale, 0.78, 1.02);
  const townHouses = Array.from({ length: houseCount }, (_, index) => ({
    nx: (index + 0.2 + rng() * 0.6) / houseCount,
    dy: (rng() - 0.5) * 8,
    w: (14 + rng() * 8) * propK,
    h: (8 + rng() * 5) * propK,
    roof: (6 + rng() * 4) * propK,
    chimney: rng() < 0.55,
  }));
  const tinyTrees = Array.from({ length: 4 }, () => ({
    nx: 0.04 + rng() * 0.92,
    dy: (rng() - 0.3) * 8,
    w: (10 + rng() * 8) * propK,
    h: (18 + rng() * 12) * propK,
  }));

  const tuftCount = clamp(Math.round(W / 55), 8, 22);
  const tufts = Array.from({ length: tuftCount }, () => ({
    x: rng() * W,
    y: groundTop + 24 + rng() * Math.max(4, groundH - 26),
  }));

  const flowerCount = clamp(Math.round(W / 95), 4, 12);
  const flowerColors = ['#fff4e0', '#ffb3d1', '#ffe37a', '#cdb9ff'];
  const flowers = Array.from({ length: flowerCount }, () => ({
    x: 14 + rng() * (W - 28),
    y: groundTop + 24 + rng() * Math.max(4, groundH - 30),
    r: 2.1 + rng() * 1.1,
    phase: rng() * Math.PI * 2,
    color: flowerColors[Math.floor(rng() * flowerColors.length)],
  }));

  return { stars, clouds, townHouses, tinyTrees, tufts, flowers };
}

export function renderScene(ctx, view, layout, backdrop, state) {
  const { w, h, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const time = state.animTime;
  const liveHouses = state.houses.map((house) => {
    const p = dotPosition(house, time);
    return { ...house, x: p.x, y: p.y };
  });

  art.drawSky(ctx, layout);

  ctx.save();
  if (state.shake > 0) {
    ctx.translate(Math.sin(time * 113) * state.shake * 6, Math.cos(time * 97) * state.shake * 4.5);
  }
  art.drawStars(ctx, layout, backdrop, time);
  art.drawMoon(ctx, layout, time);
  art.drawClouds(ctx, layout, backdrop, time);
  art.drawHorizon(ctx, layout, backdrop);
  art.drawGround(ctx, layout, backdrop);
  art.drawProps(ctx, layout, state, time);
  art.drawHumans(ctx, layout, state, time);
  art.drawHouses(ctx, layout, state, liveHouses, time);
  art.drawTossEggs(ctx, state, layout);
  art.drawSquad(ctx, layout, state, time);
  art.drawDropEgg(ctx, layout, state, liveHouses);
  art.drawRipples(ctx, state);
  art.drawParticles(ctx, state);
  art.drawReticle(ctx, layout, state, time);
  art.drawPopups(ctx, state);
  art.drawTapPrompt(ctx, layout, state, time);
  ctx.restore();
}

export { art };
