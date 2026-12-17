/* ------------------------------------------------------------------ *
 * Zoo Sling — canvas illustrations
 * Every habitat, animal, customer, snack and scoop is drawn with paths,
 * so the game needs no image files and looks the same everywhere.
 * ------------------------------------------------------------------ */

export const INK = '#20312b';
const TAU = Math.PI * 2;
const FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/* ------------------------------------------------------------ helpers */

function rr(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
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

const ell = (ctx, x, y, rx, ry, rot = 0) => {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
};

const circ = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
};

function paint(ctx, fillColor, strokeColor = INK, lw = 3) {
  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function line(ctx, x1, y1, x2, y2, color = INK, lw = 2.5) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function heartShape(ctx, cx, cy, size) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.85);
  ctx.bezierCurveTo(cx - size * 1.35, cy + size * 0.05, cx - size * 0.85, cy - size * 0.95, cx, cy - size * 0.25);
  ctx.bezierCurveTo(cx + size * 0.85, cy - size * 0.95, cx + size * 1.35, cy + size * 0.05, cx, cy + size * 0.85);
  ctx.closePath();
}

function drawEye(ctx, x, y, r, mode = 'open', lookX = 1.4) {
  if (mode === 'happy') {
    ctx.beginPath();
    ctx.arc(x, y + r * 0.35, r * 1.15, Math.PI * 1.12, Math.PI * 1.88);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(2.4, r * 0.55);
    ctx.lineCap = 'round';
    ctx.stroke();
    return;
  }
  circ(ctx, x, y, r);
  paint(ctx, '#ffffff', INK, 2.2);
  circ(ctx, x + lookX, y + 0.5, r * 0.54);
  paint(ctx, INK, null);
  circ(ctx, x + lookX - r * 0.22, y - r * 0.22, r * 0.2);
  paint(ctx, '#ffffff', null);
}

const eyeMode = (a) => (a.happy > 0 ? 'happy' : 'open');
const mouthOpen = (a) => !a.fed && !(a.yuck > 0);
const tongue = (ctx, x, y, r = 5) => {
  ell(ctx, x, y, r, r * 0.8);
  paint(ctx, '#ff8698', '#7c2a3c', 1.6);
};

/* ---------------------------------------------------------- animal art */

function penguin(ctx, a) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  ell(ctx, -13, 0, 17, 8);
  paint(ctx, '#ff9d2e');
  ell(ctx, 15, 1, 17, 8);
  paint(ctx, '#ff9d2e');
  ell(ctx, -28, -55, 14, 31, -0.28);
  paint(ctx, '#243044');
  ell(ctx, 0, -58, 40, 56);
  paint(ctx, '#243044');
  ell(ctx, 6, -49, 27, 43);
  paint(ctx, '#fffdf5', null);
  ell(ctx, 17, -86, 25, 23);
  paint(ctx, '#fffdf5', null);
  ctx.save();
  ctx.globalAlpha = 0.5;
  circ(ctx, 29, -68, 6);
  paint(ctx, '#ff9db0', null);
  ctx.restore();
  drawEye(ctx, 11, -92, 5.2, mode);
  drawEye(ctx, 27, -91, 5.2, mode);
  if (open) {
    ell(ctx, 39, -72, 11, 8);
    paint(ctx, '#5a1f2d', INK, 2.4);
    ctx.beginPath();
    ctx.moveTo(24, -83);
    ctx.lineTo(57, -78);
    ctx.lineTo(27, -71);
    ctx.closePath();
    paint(ctx, '#ff9d2e', INK, 2.8);
    ctx.beginPath();
    ctx.moveTo(27, -67);
    ctx.lineTo(53, -67);
    ctx.lineTo(26, -56);
    ctx.closePath();
    paint(ctx, '#f08a1c', INK, 2.8);
  } else {
    ctx.beginPath();
    ctx.moveTo(25, -82);
    ctx.lineTo(56, -76);
    ctx.lineTo(25, -63);
    ctx.closePath();
    paint(ctx, '#ff9d2e', INK, 2.8);
  }
}

function polarBear(ctx, a) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  rr(ctx, -54, -20, 34, 24, 12);
  paint(ctx, '#f7f3e8');
  rr(ctx, -2, -16, 36, 22, 11);
  paint(ctx, '#f7f3e8');
  ell(ctx, -38, -63, 18, 29, 0.4);
  paint(ctx, '#f7f3e8');
  ell(ctx, -6, -58, 54, 46);
  paint(ctx, '#f7f3e8');
  ell(ctx, 16, -94, 25, 15, -0.12);
  paint(ctx, '#4fb8e8');
  rr(ctx, -12, -82, 17, 52, 8);
  paint(ctx, '#3b9ed4');
  circ(ctx, 0, -147, 14);
  paint(ctx, '#f7f3e8');
  circ(ctx, 0, -147, 6.5);
  paint(ctx, '#8fb9d0', INK, 2);
  circ(ctx, 44, -150, 14);
  paint(ctx, '#f7f3e8');
  circ(ctx, 44, -150, 6.5);
  paint(ctx, '#8fb9d0', INK, 2);
  circ(ctx, 27, -112, 38);
  paint(ctx, '#f7f3e8');
  ell(ctx, 55, -104, 22, 17);
  paint(ctx, '#fffdf5', INK, 2.8);
  ell(ctx, 73, -110, 9, 6.5);
  paint(ctx, '#25313d', null);
  drawEye(ctx, 28, -122, 4.8, mode);
  drawEye(ctx, 46, -123, 4.8, mode);
  if (open) {
    ell(ctx, 59, -92, 11, 9);
    paint(ctx, '#5a1f2d', INK, 2.4);
    tongue(ctx, 59, -88, 5.5);
  } else {
    ctx.beginPath();
    ctx.moveTo(68, -98);
    ctx.quadraticCurveTo(60, -89, 52, -96);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
}

function walrus(ctx, a) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  ell(ctx, -44, -16, 24, 15, 0.15);
  paint(ctx, '#8a5c3b');
  ell(ctx, 12, -8, 28, 14);
  paint(ctx, '#8a5c3b');
  ell(ctx, 0, -48, 62, 44);
  paint(ctx, '#9a6a45');
  ell(ctx, 2, -44, 46, 29);
  paint(ctx, '#b9865d', null);
  ell(ctx, 58, -18, 20, 14, 0.4);
  paint(ctx, '#8a5c3b');
  circ(ctx, 36, -86, 34);
  paint(ctx, '#b9865d');
  ell(ctx, 60, -74, 25, 19);
  paint(ctx, '#e4b990', INK, 2.8);
  ell(ctx, 76, -84, 9, 6.5);
  paint(ctx, '#3a2a24', null);
  drawEye(ctx, 34, -97, 4.8, mode);
  drawEye(ctx, 52, -94, 4.8, mode);
  /* Whiskers and tusks sit in front of the muzzle. */
  for (let i = 0; i < 3; i += 1) {
    line(ctx, 64, -72 + i * 4, 88, -78 + i * 7, '#6f4a32', 1.8);
  }
  ctx.beginPath();
  ctx.moveTo(48, -64);
  ctx.quadraticCurveTo(48, -34, 54, -30);
  ctx.quadraticCurveTo(58, -36, 56, -64);
  ctx.closePath();
  paint(ctx, '#fff6dc', INK, 2.4);
  ctx.beginPath();
  ctx.moveTo(66, -62);
  ctx.quadraticCurveTo(68, -32, 74, -28);
  ctx.quadraticCurveTo(78, -36, 74, -62);
  ctx.closePath();
  paint(ctx, '#fff6dc', INK, 2.4);
  if (open) {
    ell(ctx, 62, -66, 12, 9);
    paint(ctx, '#5a1f2d', INK, 2.4);
    tongue(ctx, 62, -63, 5.5);
  } else {
    ctx.beginPath();
    ctx.moveTo(72, -68);
    ctx.quadraticCurveTo(64, -61, 54, -68);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
}

function dolphin(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const flap = Math.sin(t * 3.2 + (a.seed || 0)) * 5 - 6 + (a.happy > 0 ? -10 : 0);
  ctx.save();
  ctx.translate(0, flap * 0.2);
  ctx.beginPath();
  ctx.moveTo(-50, 4);
  ctx.quadraticCurveTo(-78, -6, -86, -22);
  ctx.quadraticCurveTo(-66, -14, -55, -12);
  ctx.lineTo(-55, 20);
  ctx.lineTo(-88, 32);
  ctx.quadraticCurveTo(-70, 12, -50, 10);
  ctx.closePath();
  paint(ctx, '#3b8fd6');
  ctx.beginPath();
  ctx.moveTo(-20, -24);
  ctx.quadraticCurveTo(-4, -58, 16, -30);
  ctx.closePath();
  paint(ctx, '#3b8fd6');
  ell(ctx, -8, 0, 61, 31, -0.06);
  paint(ctx, '#4ea7e8');
  ctx.beginPath();
  ctx.moveTo(-54, 12);
  ctx.quadraticCurveTo(-6, 42, 42, 20);
  ctx.quadraticCurveTo(-4, 24, -48, 2);
  ctx.closePath();
  paint(ctx, '#c5eaff', null);
  ctx.save();
  ctx.translate(8, 22);
  ctx.rotate(0.45 + flap * 0.015);
  ell(ctx, 0, 8, 13, 25);
  paint(ctx, '#3b8fd6');
  ctx.restore();
  ell(ctx, 55, -3, 23, 14, 0.02);
  paint(ctx, '#4ea7e8');
  ell(ctx, 80, 0, 16, 9, 0.02);
  paint(ctx, '#62b8ee');
  if (open) {
    ell(ctx, 74, 2, 13, 6.5);
    paint(ctx, '#3d1c2d', INK, 2.2);
    ctx.beginPath();
    ctx.moveTo(58, -9);
    ctx.quadraticCurveTo(86, -11, 99, -2);
    ctx.quadraticCurveTo(84, 0, 58, -2);
    ctx.closePath();
    paint(ctx, '#62b8ee', INK, 2.6);
    ctx.beginPath();
    ctx.moveTo(61, 5);
    ctx.quadraticCurveTo(86, 4, 98, 3);
    ctx.quadraticCurveTo(82, 12, 60, 12);
    ctx.closePath();
    paint(ctx, '#62b8ee', INK, 2.6);
  } else {
    ctx.beginPath();
    ctx.moveTo(58, -2);
    ctx.quadraticCurveTo(84, 0, 98, -2);
    ctx.quadraticCurveTo(84, 10, 58, 8);
    ctx.closePath();
    paint(ctx, '#62b8ee', INK, 2.6);
  }
  drawEye(ctx, 42, -9, 5.2, mode, 2);
  ctx.restore();
}

function turtle(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const kick = Math.sin(t * 2.6 + (a.seed || 0)) * 0.22;
  const flipper = (x, y, angle) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + kick);
    ell(ctx, 0, 14, 16, 27);
    paint(ctx, '#8ac96a');
    ctx.restore();
  };
  flipper(-42, 16, -0.8);
  flipper(12, 18, 0.45);
  ell(ctx, -6, -2, 52, 37);
  paint(ctx, '#4f9a52');
  ell(ctx, -6, -2, 42, 28);
  paint(ctx, '#3b7f45', null);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU;
    circ(ctx, -6 + Math.cos(angle) * 22, -2 + Math.sin(angle) * 14, 7);
    paint(ctx, '#5aa85c', '#2c6438', 2);
  }
  circ(ctx, -6, -2, 7);
  paint(ctx, '#5aa85c', '#2c6438', 2);
  ell(ctx, 42, -12, 23, 20);
  paint(ctx, '#8ac96a');
  ell(ctx, 62, -8, 13, 9);
  paint(ctx, '#cfe8a1', INK, 2.4);
  drawEye(ctx, 45, -21, 4.6, mode);
  if (open) {
    ell(ctx, 64, -8, 9, 8);
    paint(ctx, '#5a1f2d', INK, 2.4);
    tongue(ctx, 64, -5, 4.2);
  } else {
    ctx.beginPath();
    ctx.moveTo(67, -10);
    ctx.quadraticCurveTo(61, -3, 54, -9);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
}

function puffer(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const puff = 1 + Math.sin(t * 2.4 + (a.seed || 0)) * 0.025 + (a.happy > 0 ? 0.06 : 0);
  ctx.save();
  ctx.scale(puff, puff);
  for (let i = 0; i < 11; i += 1) {
    const angle = -Math.PI + (i / 10) * Math.PI;
    const x = Math.cos(angle) * 45;
    const y = Math.sin(angle) * 45;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 4);
    ctx.lineTo(x + Math.cos(angle) * 15, y + Math.sin(angle) * 15);
    ctx.lineTo(x + 6, y - 2);
    ctx.closePath();
    paint(ctx, '#f5a623', INK, 2.2);
  }
  const fin = Math.sin(t * 5 + (a.seed || 0)) * 0.3;
  ctx.save();
  ctx.translate(-42, 4);
  ctx.rotate(-0.5 + fin);
  ell(ctx, 0, 0, 16, 9);
  paint(ctx, '#ffb84d');
  ctx.restore();
  ctx.save();
  ctx.translate(-8, 34);
  ctx.rotate(0.45 - fin);
  ell(ctx, 0, 0, 15, 8);
  paint(ctx, '#ffb84d');
  ctx.restore();
  circ(ctx, 0, 0, 48);
  paint(ctx, '#ffd45a');
  ell(ctx, 0, 16, 34, 25);
  paint(ctx, '#fff0b8', null);
  for (let i = 0; i < 5; i += 1) {
    circ(ctx, -18 + i * 9, -22 + (i % 2) * 7, 3.4);
    paint(ctx, '#f5a623', null);
  }
  drawEye(ctx, 10, -12, 7.5, mode, 2);
  drawEye(ctx, 30, -12, 7.5, mode, 2);
  ctx.save();
  ctx.globalAlpha = 0.55;
  circ(ctx, 20, 10, 7);
  paint(ctx, '#ffb07a', null);
  ctx.restore();
  if (open) {
    ell(ctx, 45, 8, 11, 13);
    paint(ctx, '#ff7c93', INK, 2.8);
    ell(ctx, 45, 8, 5.5, 7.5);
    paint(ctx, '#5a1f2d', null);
  } else {
    ctx.beginPath();
    ctx.moveTo(44, 2);
    ctx.quadraticCurveTo(53, 8, 44, 15);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

function lion(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const sway = Math.sin(t * 2.5 + (a.seed || 0)) * 8;
  ctx.beginPath();
  ctx.moveTo(-48, -58);
  ctx.quadraticCurveTo(-82, -62, -78 + sway, -92);
  ctx.strokeStyle = '#c9742a';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();
  ell(ctx, -78 + sway, -96, 10, 13, -0.4);
  paint(ctx, '#8a4a1d');
  rr(ctx, -42, -28, 22, 30, 10);
  paint(ctx, '#e5a135');
  rr(ctx, 8, -24, 22, 26, 10);
  paint(ctx, '#e5a135');
  ell(ctx, -10, -54, 48, 36);
  paint(ctx, '#f2b33d');
  ell(ctx, -6, -44, 32, 22);
  paint(ctx, '#ffe0a3', null);
  /* Scalloped mane */
  circ(ctx, 34, -102, 48);
  paint(ctx, '#c9742a');
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * TAU;
    circ(ctx, 34 + Math.cos(angle) * 47, -102 + Math.sin(angle) * 47, 13);
    paint(ctx, '#b86424', INK, 2.4);
  }
  circ(ctx, 34, -102, 43);
  paint(ctx, '#c9742a', null);
  circ(ctx, 26, -140, 12);
  paint(ctx, '#f2b33d');
  circ(ctx, 26, -140, 5.5);
  paint(ctx, '#f6c9a5', INK, 2);
  circ(ctx, 32, -102, 31);
  paint(ctx, '#f6bd4c');
  ell(ctx, 51, -93, 20, 15);
  paint(ctx, '#fff0c9', INK, 2.6);
  ell(ctx, 64, -100, 8, 5.5);
  paint(ctx, '#6b3a2a', null);
  drawEye(ctx, 33, -110, 4.6, mode);
  drawEye(ctx, 48, -109, 4.6, mode);
  if (open) {
    ell(ctx, 57, -82, 11, 9.5);
    paint(ctx, '#5a1f2d', INK, 2.6);
    tongue(ctx, 57, -78, 5.5);
  } else {
    ctx.beginPath();
    ctx.moveTo(66, -88);
    ctx.quadraticCurveTo(58, -79, 49, -87);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
  for (const wx of [50, 60, 68]) line(ctx, wx, -89, wx + 6, -93, '#9b7a58', 1.5);
}

function giraffe(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const swish = Math.sin(t * 2.4 + (a.seed || 0)) * 6;
  ctx.beginPath();
  ctx.moveTo(-44, -82);
  ctx.quadraticCurveTo(-74, -84, -70 + swish, -58);
  ctx.strokeStyle = '#e2b13d';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke();
  ell(ctx, -70 + swish, -52, 7, 11, 0.3);
  paint(ctx, '#a15f24');
  for (const lx of [-42, -14, 4, 26]) {
    rr(ctx, lx, -70, 16, 70 - (lx === -42 ? 0 : 2), 7);
    paint(ctx, '#f4c54e');
    rr(ctx, lx - 1, -8, 18, 9, 4);
    paint(ctx, '#5f3d25');
  }
  ell(ctx, -16, -84, 54, 36);
  paint(ctx, '#f4c54e');
  ctx.beginPath();
  ctx.moveTo(4, -98);
  ctx.quadraticCurveTo(18, -150, 36, -206);
  ctx.lineTo(64, -200);
  ctx.quadraticCurveTo(48, -142, 36, -92);
  ctx.closePath();
  paint(ctx, '#f4c54e');
  line(ctx, 2, -103, 37, -204, '#a15f24', 6);
  for (const [sx, sy, ss] of [
    [-30, -92, 13],
    [-6, -76, 11],
    [14, -94, 9],
    [26, -130, 9],
    [16, -148, 6.5],
    [24, -176, 7],
  ]) {
    ell(ctx, sx, sy, ss, ss * 0.8, 0.2);
    paint(ctx, '#b86f2c', null);
  }
  line(ctx, 38, -232, 34, -250, '#a15f24', 6);
  circ(ctx, 34, -253, 6.5);
  paint(ctx, '#8a4a1d');
  line(ctx, 58, -232, 64, -248, '#a15f24', 6);
  circ(ctx, 65, -251, 6.5);
  paint(ctx, '#8a4a1d');
  ell(ctx, 20, -220, 12, 7, -0.5);
  paint(ctx, '#f4c54e');
  ell(ctx, 64, -222, 13, 21, 0.08);
  paint(ctx, '#f4c54e');
  ell(ctx, 75, -214, 18, 14);
  paint(ctx, '#ffe2ad', INK, 2.6);
  ell(ctx, 88, -220, 6, 4.5);
  paint(ctx, '#6b3a2a', null);
  drawEye(ctx, 59, -228, 4.2, mode, 1.4);
  if (open) {
    ell(ctx, 76, -213, 12, 9);
    paint(ctx, '#5a1f2d', INK, 2.4);
    tongue(ctx, 76, -209, 5);
  } else {
    ctx.beginPath();
    ctx.moveTo(88, -214);
    ctx.quadraticCurveTo(80, -205, 68, -213);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
}

function elephant(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const swing = Math.sin(t * 2 + (a.seed || 0)) * 5;
  for (const lx of [-46, -20, 10, 32]) {
    rr(ctx, lx, -42, 25, 42, 11);
    paint(ctx, '#93a8bb');
    rr(ctx, lx - 1, -8, 27, 10, 5);
    paint(ctx, '#74899d');
  }
  ell(ctx, -10, -70, 58, 48);
  paint(ctx, '#93a8bb');
  ell(ctx, -10, -58, 38, 30);
  paint(ctx, '#a8bccd', null);
  ctx.beginPath();
  ctx.moveTo(-46, -106);
  ctx.quadraticCurveTo(-62, -86, -48, -66);
  ctx.strokeStyle = '#93a8bb';
  ctx.lineWidth = 7;
  ctx.stroke();
  /* Big floppy ear */
  ell(ctx, 4, -108, 33, 39, -0.18);
  paint(ctx, '#8096aa');
  ell(ctx, 8, -108, 21, 27, -0.18);
  paint(ctx, '#e8b7c1', null);
  circ(ctx, 36, -98, 38);
  paint(ctx, '#93a8bb');
  drawEye(ctx, 39, -108, 5, mode);
  /* Trunk curls forward and down, leaving the mouth clear. */
  ctx.beginPath();
  ctx.moveTo(56, -112);
  ctx.quadraticCurveTo(88, -104 + swing, 92, -74);
  ctx.quadraticCurveTo(94, -54, 82, -50 + swing);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 23;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#93a8bb';
  ctx.lineWidth = 17;
  ctx.stroke();
  line(ctx, 72, -88, 85, -84, '#74899d', 2);
  for (const [tx, ty, rot] of [
    [52, -62, 0.25],
    [72, -60, -0.1],
  ]) {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(0, 16, 7, 20);
    ctx.quadraticCurveTo(9, 6, 6, -2);
    ctx.closePath();
    paint(ctx, '#fff6dc', INK, 2.3);
    ctx.restore();
  }
  if (open) {
    ell(ctx, 63, -76, 12, 10);
    paint(ctx, '#5a1f2d', INK, 2.4);
    tongue(ctx, 63, -72, 5.5);
  } else {
    ctx.beginPath();
    ctx.moveTo(72, -80);
    ctx.quadraticCurveTo(64, -72, 54, -80);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
}

function tiger(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const sway = Math.sin(t * 2.8 + (a.seed || 0)) * 8;
  ctx.beginPath();
  ctx.moveTo(-54, -58);
  ctx.quadraticCurveTo(-88, -64, -80 + sway, -92);
  ctx.strokeStyle = '#f28b2e';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#2a2627';
  ctx.lineWidth = 3;
  for (const [sx, sy] of [
    [-76, -74],
    [-70, -86],
  ]) {
    line(ctx, sx, sy, sx + 12, sy + 6, '#2a2627', 4);
  }
  ell(ctx, -80 + sway, -94, 8, 11, -0.4);
  paint(ctx, '#2a2627');
  rr(ctx, -42, -28, 23, 30, 11);
  paint(ctx, '#e77c22');
  rr(ctx, 8, -24, 23, 26, 11);
  paint(ctx, '#e77c22');
  ell(ctx, -10, -54, 50, 36);
  paint(ctx, '#f28b2e');
  ell(ctx, -4, -42, 31, 21);
  paint(ctx, '#fff6e7', null);
  for (const [sx, sy] of [
    [-42, -74],
    [-34, -56],
    [-22, -80],
    [-8, -78],
  ]) {
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy - 12);
    ctx.quadraticCurveTo(sx + 4, sy, sx - 4, sy + 13);
    ctx.strokeStyle = '#2a2627';
    ctx.lineWidth = 5.5;
    ctx.stroke();
  }
  circ(ctx, 10, -130, 13);
  paint(ctx, '#f28b2e');
  circ(ctx, 10, -130, 6.5);
  paint(ctx, '#f4b29b', INK, 2);
  circ(ctx, 54, -130, 13);
  paint(ctx, '#f28b2e');
  circ(ctx, 54, -130, 6.5);
  paint(ctx, '#f4b29b', INK, 2);
  circ(ctx, 34, -98, 36);
  paint(ctx, '#f28b2e');
  for (const sx of [8, 22, 58]) {
    ctx.beginPath();
    ctx.moveTo(sx - 4, -128);
    ctx.quadraticCurveTo(sx + 3, -118, sx - 3, -110);
    ctx.strokeStyle = '#2a2627';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ell(ctx, 52, -88, 20, 15);
  paint(ctx, '#fff6e7', INK, 2.6);
  ell(ctx, 62, -95, 8, 5.5);
  paint(ctx, '#e97a8a', null);
  drawEye(ctx, 33, -105, 4.6, mode);
  drawEye(ctx, 49, -105, 4.6, mode);
  if (open) {
    ell(ctx, 57, -80, 12, 10);
    paint(ctx, '#5a1f2d', INK, 2.6);
    tongue(ctx, 57, -76, 5.5);
    for (const fx of [49, 66]) {
      ctx.beginPath();
      ctx.moveTo(fx - 3, -89);
      ctx.lineTo(fx + 3, -89);
      ctx.lineTo(fx, -82);
      ctx.closePath();
      paint(ctx, '#fffdf5', INK, 1.6);
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(66, -84);
    ctx.quadraticCurveTo(58, -75, 48, -84);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
}

function monkey(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const sway = Math.sin(t * 3 + (a.seed || 0)) * 8;
  ctx.beginPath();
  ctx.moveTo(-22, -44);
  ctx.bezierCurveTo(-66, -40, -70, -86 + sway, -40, -84 + sway * 0.4);
  ctx.strokeStyle = '#7b4a2a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();
  ell(ctx, -18, -10, 18, 11);
  paint(ctx, '#7b4a2a');
  ell(ctx, 20, -10, 18, 11);
  paint(ctx, '#7b4a2a');
  ell(ctx, 0, -50, 34, 40);
  paint(ctx, '#9a6138');
  ell(ctx, 4, -46, 22, 28);
  paint(ctx, '#e6b486', null);
  ctx.save();
  ctx.translate(8, -58);
  ctx.rotate(0.6 + Math.sin(t * 4) * 0.12);
  ell(ctx, 0, 12, 12, 28);
  paint(ctx, '#9a6138');
  ctx.restore();
  circ(ctx, -16, -108, 16);
  paint(ctx, '#7b4a2a');
  circ(ctx, -16, -108, 9);
  paint(ctx, '#e6b486', null);
  circ(ctx, 46, -109, 16);
  paint(ctx, '#7b4a2a');
  circ(ctx, 46, -109, 9);
  paint(ctx, '#e6b486', null);
  circ(ctx, 15, -102, 33);
  paint(ctx, '#9a6138');
  ell(ctx, 23, -98, 25, 21);
  paint(ctx, '#f1c79f', null);
  circ(ctx, 34, -104, 24);
  paint(ctx, '#f1c79f', null);
  ell(ctx, 40, -88, 17, 13);
  paint(ctx, '#f7d8b6', INK, 2.2);
  circ(ctx, 46, -94, 3.6);
  paint(ctx, '#6b412d', null);
  drawEye(ctx, 34, -108, 4.4, mode);
  drawEye(ctx, 48, -108, 4.4, mode);
  if (open) {
    ell(ctx, 42, -86, 10, 9);
    paint(ctx, '#5a1f2d', INK, 2.4);
    tongue(ctx, 42, -82, 4.8);
  } else {
    ctx.beginPath();
    ctx.moveTo(50, -88);
    ctx.quadraticCurveTo(43, -80, 34, -87);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  /* A little tuft on top. */
  for (const [tx, ty] of [
    [9, -134],
    [17, -138],
    [25, -134],
  ]) {
    line(ctx, tx, ty + 5, tx + 1, ty - 3, '#7b4a2a', 4);
  }
}

function toucan(ctx, a, t) {
  const open = mouthOpen(a);
  const mode = eyeMode(a);
  const bob = Math.sin(t * 2.3 + (a.seed || 0)) * 0.04;
  ctx.save();
  ctx.rotate(bob);
  /* Tail and feet */
  ctx.beginPath();
  ctx.moveTo(-16, -22);
  ctx.lineTo(-52, 0);
  ctx.lineTo(-40, -22);
  ctx.lineTo(-58, -22);
  ctx.lineTo(-26, -44);
  ctx.closePath();
  paint(ctx, '#243044');
  line(ctx, -12, -4, -14, 4, '#f5a623', 4);
  line(ctx, 10, -4, 10, 4, '#f5a623', 4);
  line(ctx, -22, 4, 20, 4, '#8a4a1d', 7);
  ell(ctx, -2, -48, 28, 38);
  paint(ctx, '#243044');
  ell(ctx, 8, -42, 17, 27);
  paint(ctx, '#fffdf5', null);
  ell(ctx, -20, -48, 10, 26, 0.3);
  paint(ctx, '#182130');
  circ(ctx, 16, -86, 25);
  paint(ctx, '#243044');
  ell(ctx, 24, -78, 20, 16);
  paint(ctx, '#fffdf5', null);
  /* Big tropical beak, open when hungry. */
  if (open) {
    ell(ctx, 62, -77, 16, 11);
    paint(ctx, '#5a1f2d', INK, 2.4);
    ctx.beginPath();
    ctx.moveTo(34, -92);
    ctx.quadraticCurveTo(72, -106, 96, -82);
    ctx.quadraticCurveTo(72, -83, 36, -80);
    ctx.closePath();
    paint(ctx, '#ffb02e', INK, 2.8);
    ell(ctx, 91, -84, 8, 6);
    paint(ctx, '#ff5a36', INK, 2);
    ctx.beginPath();
    ctx.moveTo(36, -70);
    ctx.quadraticCurveTo(68, -68, 87, -70);
    ctx.quadraticCurveTo(66, -50, 36, -58);
    ctx.closePath();
    paint(ctx, '#ff9a1f', INK, 2.8);
    ell(ctx, 81, -64, 7, 5);
    paint(ctx, '#ff5a36', INK, 2);
  } else {
    ctx.beginPath();
    ctx.moveTo(34, -94);
    ctx.quadraticCurveTo(78, -104, 96, -80);
    ctx.quadraticCurveTo(74, -58, 36, -64);
    ctx.closePath();
    paint(ctx, '#ffb02e', INK, 2.8);
    ell(ctx, 90, -82, 8, 11);
    paint(ctx, '#ff5a36', INK, 2);
  }
  circ(ctx, 24, -95, 8);
  paint(ctx, '#59c3ff', INK, 2.2);
  drawEye(ctx, 25, -95, 4, mode);
  ctx.restore();
}

const ANIMAL_DRAWERS = { penguin, polarBear, walrus, dolphin, turtle, puffer, lion, giraffe, elephant, tiger, monkey, toucan };

export function drawAnimal(ctx, animal, t = 0) {
  const drawer = ANIMAL_DRAWERS[animal.type];
  if (!drawer) return;
  const jump = animal.happy > 0 ? -Math.abs(Math.sin(t * 12 + animal.seed)) * 12 : 0;
  ctx.save();
  ctx.translate(animal.pos.x, animal.pos.y + jump);
  ctx.scale(-animal.scale, animal.scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  drawer(ctx, animal, t);
  ctx.restore();
}

/* ------------------------------------------------------------ customers */

export function drawCustomer(ctx, c, t = 0) {
  const look = c.look;
  const jump = c.servedPose ? -Math.abs(Math.sin(t * 10)) * 8 : 0;
  const bounce = c.active ? Math.sin(t * 4 + c.seed) * 2 : 0;
  ctx.save();
  ctx.translate(c.pos.x, c.pos.y + jump + bounce);
  ctx.scale(-c.scale, c.scale);
  ctx.globalAlpha = c.alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const sway = Math.sin(t * 2.5 + c.seed) * 3;
  /* Legs and shoes */
  rr(ctx, -17, -38, 15, 38, 6);
  paint(ctx, look.pants);
  rr(ctx, 5, -38, 15, 38, 6);
  paint(ctx, look.pants);
  ell(ctx, -12, 0, 12, 7);
  paint(ctx, '#2d2b38');
  ell(ctx, 14, 0, 12, 7);
  paint(ctx, '#2d2b38');

  /* Body and arms */
  rr(ctx, -26, -96, 52, 64, 22);
  paint(ctx, look.shirt);
  ell(ctx, 0, -68, 16, 22);
  paint(ctx, 'rgba(255,255,255,0.22)', null);

  /* Back arm waves a little, front arm holds a scoop once served. */
  ctx.save();
  ctx.translate(-26, -86);
  ctx.rotate(-0.5 + sway * 0.02);
  rr(ctx, -10, 0, 14, 38, 8);
  paint(ctx, look.shirt);
  circ(ctx, -3, 40, 9);
  paint(ctx, look.skin);
  ctx.restore();
  ctx.save();
  ctx.translate(26, -86);
  if (c.servedPose) ctx.rotate(-1.9);
  else ctx.rotate(0.35 - sway * 0.02);
  rr(ctx, -4, 0, 14, 38, 8);
  paint(ctx, look.shirt);
  circ(ctx, 3, 40, 9);
  paint(ctx, look.skin);
  if (c.servedPose) {
    ctx.beginPath();
    ctx.moveTo(-9, 44);
    ctx.lineTo(15, 44);
    ctx.lineTo(3, 74);
    ctx.closePath();
    paint(ctx, '#e8a85c', INK, 2.4);
    circ(ctx, 3, 34, 15);
    paint(ctx, c.flavorColor || '#ffd6e0', INK, 2.4);
  }
  ctx.restore();

  /* Neck and head */
  rr(ctx, -8, -106, 16, 16, 6);
  paint(ctx, look.skin);
  circ(ctx, 1, -118, 27);
  paint(ctx, look.skin);

  /* Hair styles */
  ctx.save();
  ctx.fillStyle = look.hairColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  if (look.hair === 'pigtails') {
    circ(ctx, 1, -130, 28);
    paint(ctx, look.hairColor);
    for (const px of [-30, 30]) {
      circ(ctx, px, -112, 13);
      paint(ctx, look.hairColor);
      circ(ctx, px, -98, 7);
      paint(ctx, look.hairColor);
    }
    circ(ctx, 2, -121, 22);
    paint(ctx, look.skin, null);
  } else if (look.hair === 'cap') {
    circ(ctx, 1, -130, 27);
    paint(ctx, look.hairColor);
    ctx.beginPath();
    ctx.arc(1, -130, 28, Math.PI, TAU);
    ctx.closePath();
    paint(ctx, look.capColor);
    rr(ctx, 14, -131, 28, 8, 4);
    paint(ctx, look.capColor);
    circ(ctx, 2, -120, 21);
    paint(ctx, look.skin, null);
  } else if (look.hair === 'curly') {
    for (let i = 0; i < 9; i += 1) {
      const angle = Math.PI + (i / 8) * Math.PI;
      circ(ctx, 1 + Math.cos(angle) * 24, -122 + Math.sin(angle) * 25, 12);
      paint(ctx, look.hairColor, INK, 2.4);
    }
    circ(ctx, 2, -120, 21);
    paint(ctx, look.skin, null);
  } else if (look.hair === 'bun') {
    circ(ctx, 1, -130, 27);
    paint(ctx, look.hairColor);
    circ(ctx, -4, -158, 14);
    paint(ctx, look.hairColor);
    circ(ctx, 2, -121, 21);
    paint(ctx, look.skin, null);
  } else {
    circ(ctx, 1, -131, 27);
    paint(ctx, look.hairColor);
    ctx.beginPath();
    ctx.moveTo(-22, -128);
    ctx.quadraticCurveTo(-4, -146, 26, -134);
    ctx.quadraticCurveTo(8, -124, -22, -122);
    ctx.closePath();
    paint(ctx, look.hairColor, null);
    circ(ctx, 3, -120, 21);
    paint(ctx, look.skin, null);
  }
  ctx.restore();

  /* Face */
  const mode = c.servedPose ? 'happy' : 'open';
  drawEye(ctx, 10, -124, 4.2, mode, 1.2);
  drawEye(ctx, 23, -124, 4.2, mode, 1.2);
  ctx.save();
  ctx.globalAlpha = 0.4;
  circ(ctx, -4, -112, 5.5);
  paint(ctx, '#ff8a9a', null);
  circ(ctx, 29, -111, 5.5);
  paint(ctx, '#ff8a9a', null);
  ctx.restore();
  if (c.servedPose) {
    ctx.beginPath();
    ctx.arc(18, -113, 8, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.stroke();
  } else if (c.active) {
    ell(ctx, 20, -112, 8.5, 8);
    paint(ctx, '#5a1f2d', INK, 2.4);
    tongue(ctx, 20, -109, 4.6);
  } else {
    line(ctx, 14, -112, 25, -112, INK, 2.6);
  }
  ctx.restore();
}

/* ------------------------------------------------------------ slingshot */

export function drawSlingshot(ctx, x, baseY, pouchX, pouchY, options = {}) {
  const { loaded = null, pulled = false, t = 0, band = '#b5425a', cart = false } = options;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const topLeft = { x: x - 23, y: baseY - 104 };
  const topRight = { x: x + 21, y: baseY - 112 };
  const fork = { x, y: baseY - 50 };

  if (cart) {
    /* A little striped ice-cream cart under the bonus slingshot. */
    rr(ctx, x - 48, baseY - 14, 96, 36, 9);
    paint(ctx, '#fff3e0', INK, 3);
    for (let i = 0; i < 4; i += 1) {
      rr(ctx, x - 42 + i * 22, baseY - 10, 14, 28, 4);
      paint(ctx, i % 2 === 0 ? '#ff8fb0' : '#fff8e7', null);
    }
    circ(ctx, x - 26, baseY + 25, 11);
    paint(ctx, '#3d3b4a', INK, 3);
    circ(ctx, x + 26, baseY + 25, 11);
    paint(ctx, '#3d3b4a', INK, 3);
    circ(ctx, x - 26, baseY + 25, 4);
    paint(ctx, '#fff8e7', null);
    circ(ctx, x + 26, baseY + 25, 4);
    paint(ctx, '#fff8e7', null);
  } else {
    ell(ctx, x, baseY + 4, 38, 12);
    paint(ctx, 'rgba(20, 34, 28, 0.25)', null);
  }

  /* Back band first, then the wooden fork, then food and front band. */
  ctx.beginPath();
  ctx.moveTo(topLeft.x, topLeft.y);
  ctx.quadraticCurveTo((topLeft.x + pouchX) / 2, (topLeft.y + pouchY) / 2 + 8, pouchX - 5, pouchY);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = band;
  ctx.lineWidth = 5;
  ctx.stroke();

  const wood = '#a86a34';
  const woodLight = '#cc8b4c';
  for (const [from, to, width] of [
    [{ x: x - 6, y: baseY + 4 }, { x: fork.x - 4, y: fork.y + 6 }, 19],
    [{ x: fork.x - 6, y: fork.y + 10 }, topLeft, 16],
    [{ x: fork.x + 4, y: fork.y + 8 }, topRight, 16],
  ]) {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = INK;
    ctx.lineWidth = width + 7;
    ctx.stroke();
    ctx.strokeStyle = wood;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(from.x - 3, from.y);
    ctx.lineTo(to.x - 3, to.y);
    ctx.strokeStyle = woodLight;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  /* A few leather wraps around the handle. */
  for (let i = 0; i < 3; i += 1) {
    line(ctx, x - 13, baseY - 14 - i * 12, x + 12, baseY - 18 - i * 12, '#6f4222', 5);
  }
  if (pulled) {
    /* A stretched rubber band highlight while aiming. */
    ctx.save();
    ctx.globalAlpha = 0.45 + Math.sin(t * 14) * 0.12;
    ctx.beginPath();
    ctx.moveTo(topRight.x, topRight.y);
    ctx.quadraticCurveTo((topRight.x + pouchX) / 2, (topRight.y + pouchY) / 2 + 8, pouchX + 5, pouchY);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 6]);
    ctx.stroke();
    ctx.restore();
  }

  if (loaded) {
    drawFood(ctx, loaded, pouchX, pouchY, 26);
    /* Little fingers of the pouch gripping the snack. */
    rr(ctx, pouchX - 13, pouchY + 9, 26, 12, 6);
    paint(ctx, '#7a4a2c', INK, 2.4);
  } else {
    rr(ctx, pouchX - 12, pouchY - 5, 24, 17, 8);
    paint(ctx, '#7a4a2c', INK, 2.6);
  }

  ctx.beginPath();
  ctx.moveTo(topRight.x, topRight.y);
  ctx.quadraticCurveTo((topRight.x + pouchX) / 2, (topRight.y + pouchY) / 2 + 8, pouchX + 6, pouchY + 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = band;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
}

/* ----------------------------------------------------------------- food */

export function drawFood(ctx, type, x, y, size = 26, rotation = 0, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size / 28, size / 28);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;

  switch (type) {
    case 'meat': {
      ell(ctx, -9, 1, 15, 11, -0.25);
      paint(ctx, '#c9563a', INK, 2.6);
      ell(ctx, -11, -2, 6, 3.5, -0.25);
      paint(ctx, '#ee8d70', null);
      rr(ctx, 4, -3, 22, 6.5, 3.2);
      paint(ctx, '#fff3d9', INK, 2.4);
      circ(ctx, 10, -6, 4);
      paint(ctx, '#fff3d9', INK, 2.2);
      circ(ctx, 10, 6, 4);
      paint(ctx, '#fff3d9', INK, 2.2);
      break;
    }
    case 'fish': {
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(-22, -10);
      ctx.lineTo(-22, 10);
      ctx.closePath();
      paint(ctx, '#3f98d2', INK, 2.4);
      ell(ctx, 1, 0, 16, 10);
      paint(ctx, '#5ab5ea', INK, 2.6);
      ctx.beginPath();
      ctx.moveTo(-2, -8);
      ctx.lineTo(3, -16);
      ctx.lineTo(8, -7);
      ctx.closePath();
      paint(ctx, '#3f98d2', INK, 2.2);
      circ(ctx, 9, -2, 3);
      paint(ctx, '#fff', null);
      circ(ctx, 10, -1.5, 1.5);
      paint(ctx, INK, null);
      break;
    }
    case 'clams': {
      ctx.beginPath();
      ctx.moveTo(-14, 10);
      ctx.arc(0, 10, 16, Math.PI, TAU);
      ctx.closePath();
      paint(ctx, '#f2d3bf', INK, 2.6);
      for (const angle of [-0.7, -0.2, 0.2, 0.7]) {
        line(ctx, 0, 10, Math.sin(angle) * 15, 10 - Math.cos(angle) * 15, '#c79276', 2);
      }
      circ(ctx, 0, 4, 4.2);
      paint(ctx, '#fffdf5', INK, 2);
      break;
    }
    case 'greens': {
      ctx.beginPath();
      ctx.moveTo(-16, 12);
      ctx.quadraticCurveTo(-22, -6, -8, -14);
      ctx.quadraticCurveTo(2, -6, -4, 8);
      ctx.closePath();
      paint(ctx, '#72c653', INK, 2.4);
      ctx.beginPath();
      ctx.moveTo(-2, 12);
      ctx.quadraticCurveTo(-2, -8, 10, -16);
      ctx.quadraticCurveTo(20, -2, 8, 10);
      ctx.closePath();
      paint(ctx, '#8ad86b', INK, 2.4);
      ctx.beginPath();
      ctx.moveTo(2, 14);
      ctx.quadraticCurveTo(14, -2, 22, -2);
      ctx.quadraticCurveTo(20, 12, 8, 14);
      ctx.closePath();
      paint(ctx, '#5ab957', INK, 2.4);
      line(ctx, 2, 13, 18, 4, '#3f8f45', 2);
      break;
    }
    case 'shrimp': {
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0.3, Math.PI * 1.55);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#ff9270';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, 9);
      ctx.lineTo(-18, 18);
      ctx.lineTo(-7, 15);
      ctx.closePath();
      paint(ctx, '#ff7a5c', INK, 2.2);
      circ(ctx, 11, 4, 2);
      paint(ctx, INK, null);
      break;
    }
    case 'melon': {
      ctx.beginPath();
      ctx.moveTo(-16, 12);
      ctx.lineTo(16, 12);
      ctx.quadraticCurveTo(0, -20, -16, 12);
      ctx.closePath();
      paint(ctx, '#ff6373', INK, 2.6);
      ctx.beginPath();
      ctx.moveTo(-18, 10);
      ctx.quadraticCurveTo(0, -24, 18, 10);
      ctx.strokeStyle = '#3e9c4f';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      for (const [sx, sy] of [[-5, 4], [4, 1], [0, 8]]) {
        ell(ctx, sx, sy, 1.8, 2.8);
        paint(ctx, '#3a2626', null);
      }
      break;
    }
    case 'banana': {
      ctx.beginPath();
      ctx.moveTo(-17, 6);
      ctx.quadraticCurveTo(-2, 19, 16, 4);
      ctx.quadraticCurveTo(17, 16, 6, 18);
      ctx.quadraticCurveTo(-12, 20, -17, 6);
      ctx.closePath();
      paint(ctx, '#ffd23f', INK, 2.6);
      ctx.beginPath();
      ctx.moveTo(-18, 6);
      ctx.quadraticCurveTo(-4, -2, 9, -14);
      ctx.quadraticCurveTo(14, -18, 19, -13);
      ctx.quadraticCurveTo(10, -10, 2, 0);
      ctx.quadraticCurveTo(-8, 10, -17, 10);
      ctx.closePath();
      paint(ctx, '#ffe066', INK, 2.6);
      circ(ctx, 18, -13, 3.5);
      paint(ctx, '#7a4a2c', INK, 2);
      break;
    }
    case 'berries':
    default: {
      ctx.beginPath();
      ctx.moveTo(4, -8);
      ctx.quadraticCurveTo(12, -18, 18, -14);
      ctx.quadraticCurveTo(14, -6, 6, -4);
      ctx.closePath();
      paint(ctx, '#5ab957', INK, 2.2);
      for (const [bx, by] of [[-6, 1], [6, 2], [0, 10], [0, -5]]) {
        circ(ctx, bx, by, 7.5);
        paint(ctx, '#6b5bd6', INK, 2.4);
        circ(ctx, bx - 2.4, by - 2.4, 2);
        paint(ctx, '#a99ef0', null);
      }
      break;
    }
  }
  ctx.restore();
}

export function drawScoop(ctx, flavorId, x, y, size = 26, rotation = 0, alpha = 1) {
  const colors = {
    strawberry: ['#ff8fb0', '#a82d55'],
    chocolate: ['#8b5739', '#4d2c1b'],
    vanilla: ['#fff0c4', '#986a10'],
  }[flavorId] || ['#ff8fb0', '#a82d55'];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size / 28, size / 28);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  /* Cone */
  ctx.beginPath();
  ctx.moveTo(-12, 2);
  ctx.lineTo(12, 2);
  ctx.lineTo(0, 24);
  ctx.closePath();
  paint(ctx, '#e8a85c', INK, 2.6);
  line(ctx, -7, 8, 6, 15, '#b57a3a', 1.8);
  line(ctx, 7, 8, -5, 15, '#b57a3a', 1.8);
  /* Scoop */
  circ(ctx, 0, -6, 14);
  paint(ctx, colors[0], INK, 2.6);
  ctx.beginPath();
  ctx.arc(0, -8, 9, Math.PI * 1.05, Math.PI * 1.55);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.globalAlpha = alpha * 0.65;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  circ(ctx, -3, -1, 2.2);
  paint(ctx, colors[1], null);
  circ(ctx, 5, -4, 1.8);
  paint(ctx, colors[1], null);
  ctx.restore();
}

/* --------------------------------------------------------- speech bubbles */

export function drawSpeechBubble(ctx, x, y, label, foodType, options = {}) {
  const {
    tone = '#ffffff',
    dim = false,
    iconOnly = false,
    scale = 1,
    fed = false,
    color = '#ffd93d',
    scoopFlavor = null,
  } = options;
  const drawIcon = (cx, cy, iconDrawSize) => {
    if (scoopFlavor) drawScoop(ctx, scoopFlavor, cx, cy, iconDrawSize);
    else drawFood(ctx, foodType, cx, cy, iconDrawSize);
  };
  ctx.save();
  ctx.globalAlpha = dim ? 0.72 : 1;
  ctx.font = `800 ${13 * scale}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const text = iconOnly ? '' : label;
  const textWidth = text ? ctx.measureText(text).width : 0;
  const iconSize = 21 * scale;
  const padX = 9 * scale;
  const gap = text ? 5 * scale : 0;
  const width = padX * 2 + iconSize + gap + textWidth;
  const height = (fed ? 26 : 31) * scale;
  let left = x - width / 2;
  left = Math.max(5, Math.min(left, (ctx.canvas?.__worldW || 2000) - width - 5));

  /* Soft drop shadow then the bubble */
  rr(ctx, left + 2.5, y - height / 2 + 3, width, height, height / 2);
  paint(ctx, 'rgba(18, 30, 25, 0.25)', null);
  rr(ctx, left, y - height / 2, width, height, height / 2);
  paint(ctx, fed ? '#fff8dc' : tone, INK, 2.6 * scale);
  ctx.beginPath();
  ctx.moveTo(x - 6 * scale, y + height / 2 - 2);
  ctx.lineTo(x, y + height / 2 + 9 * scale);
  ctx.lineTo(x + 7 * scale, y + height / 2 - 2);
  ctx.closePath();
  paint(ctx, fed ? '#fff8dc' : tone, INK, 2.6 * scale);
  /* Hide the seam line over the tail. */
  ctx.beginPath();
  ctx.moveTo(x - 4.5 * scale, y + height / 2 - 1);
  ctx.lineTo(x + 5.5 * scale, y + height / 2 - 1);
  ctx.strokeStyle = fed ? '#fff8dc' : tone;
  ctx.lineWidth = 3.6 * scale;
  ctx.stroke();
  if (iconOnly) {
    drawIcon(left + width / 2, y + 0.5, iconSize);
  } else if (fed) {
    heartShape(ctx, left + padX + 7 * scale, y + 0.5, 7 * scale);
    paint(ctx, '#ff6b8b', INK, 2 * scale);
    ctx.fillStyle = INK;
    ctx.fillText(text, left + padX + 19 * scale, y + 0.8);
  } else {
    drawIcon(left + padX + iconSize / 2, y + 1, iconSize);
    ctx.fillStyle = INK;
    ctx.fillText(text, left + padX + iconSize + gap, y + 0.8);
  }
  /* The coloured dots on the side hint at the order colour. */
  if (!iconOnly && !fed) {
    circ(ctx, left + width - 6 * scale, y - height / 2 + 3 * scale, 3.6 * scale);
    paint(ctx, color, INK, 1.8 * scale);
  }
  ctx.restore();
}

/* ------------------------------------------------------------ backdrops */

function sky(ctx, w, h, stops) {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

function snowflake(ctx, x, y, r, alpha = 0.8) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(angle) * r, y - Math.sin(angle) * r);
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArctic(ctx, w, h, t) {
  sky(ctx, w, h, [
    [0, '#1a2a66'],
    [0.34, '#4b57aa'],
    [0.58, '#8fd2e8'],
    [0.82, '#d7f0f2'],
  ]);
  ctx.save();
  for (let i = 0; i < 26; i += 1) {
    const sx = ((i * 173.7) % 1000) / 1000 * w;
    const sy = ((i * 67.3) % 190) + 10;
    const twinkle = 0.45 + 0.35 * Math.sin(t * 1.6 + i);
    circ(ctx, sx, sy, i % 4 === 0 ? 2 : 1.3);
    paint(ctx, `rgba(255,255,255,${twinkle.toFixed(2)})`, null);
  }
  /* Aurora ribbons */
  for (let band = 0; band < 3; band += 1) {
    ctx.beginPath();
    for (let x = -20; x <= w + 20; x += 24) {
      const y = 70 + band * 34 + Math.sin(x * 0.011 + t * 0.4 + band) * 26;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(120,255,200,0.32)', 'rgba(130,200,255,0.26)', 'rgba(255,150,220,0.2)'][band];
    ctx.lineWidth = 20 - band * 4;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  /* Moon */
  ctx.save();
  ctx.globalAlpha = 0.22;
  circ(ctx, w - 86, 86, 52);
  paint(ctx, '#fff6cf', null);
  ctx.restore();
  circ(ctx, w - 86, 86, 27);
  paint(ctx, '#fff3bd', null);
  /* Distant mountains */
  const peak = (x, y, pw, ph, color) => {
    ctx.beginPath();
    ctx.moveTo(x - pw / 2, y);
    ctx.lineTo(x, y - ph);
    ctx.lineTo(x + pw / 2, y);
    ctx.closePath();
    paint(ctx, color, null);
  };
  const waterline = h * 0.66;
  peak(w * 0.2, waterline + 4, w * 0.46, 122, '#6e82c4');
  peak(w * 0.47, waterline + 4, w * 0.5, 158, '#7b91d0');
  peak(w * 0.76, waterline + 4, w * 0.42, 108, '#6d82c2');
  ctx.beginPath();
  ctx.moveTo(w * 0.3, waterline - 92);
  ctx.lineTo(w * 0.35, waterline - 108);
  ctx.lineTo(w * 0.39, waterline - 82);
  ctx.lineTo(w * 0.42, waterline - 96);
  ctx.lineTo(w * 0.48, waterline - 130);
  ctx.lineTo(w * 0.54, waterline - 84);
  ctx.closePath();
  paint(ctx, '#e8f4ff', null);

  /* Sea */
  const sea = ctx.createLinearGradient(0, waterline, 0, h);
  sea.addColorStop(0, '#3b94c8');
  sea.addColorStop(1, '#155a91');
  ctx.fillStyle = sea;
  ctx.fillRect(0, waterline, w, h - waterline);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i += 1) {
    const y = waterline + 24 + i * 24;
    const offset = Math.sin(t * 0.8 + i) * 14;
    ctx.beginPath();
    for (let x = -30 + offset; x < w + 30; x += 48) {
      ctx.moveTo(x, y + (i % 2) * 8);
      ctx.quadraticCurveTo(x + 12, y - 4 + (i % 2) * 8, x + 24, y + (i % 2) * 8);
    }
    ctx.stroke();
  }
  ctx.restore();

  /* Icebergs */
  const drawBerg = (cx, top, bw, bh, tone = '#f4fbff') => {
    ctx.beginPath();
    ctx.moveTo(cx - bw / 2, waterline + 10);
    ctx.lineTo(cx - bw * 0.32, top + bh * 0.46);
    ctx.lineTo(cx - bw * 0.16, top + bh * 0.2);
    ctx.lineTo(cx - bw * 0.03, top);
    ctx.lineTo(cx + bw * 0.2, top + bh * 0.36);
    ctx.lineTo(cx + bw * 0.36, top + bh * 0.6);
    ctx.lineTo(cx + bw / 2, waterline + 10);
    ctx.closePath();
    paint(ctx, tone, INK, 3);
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.03, top);
    ctx.lineTo(cx + bw * 0.08, waterline + 6);
    ctx.lineTo(cx + bw * 0.36, top + bh * 0.6);
    ctx.lineTo(cx + bw * 0.2, top + bh * 0.36);
    ctx.closePath();
    paint(ctx, '#bfe7f5', null);
    ctx.save();
    ctx.globalAlpha = 0.6;
    ell(ctx, cx, waterline + 12, bw * 0.6, 9);
    paint(ctx, '#bfe7f5', null);
    ctx.restore();
  };
  drawBerg(w * 0.28, waterline - 88, w * 0.2, 112);
  drawBerg(w * 0.55, waterline - 58, w * 0.16, 84, '#eaf8ff');
  drawBerg(w * 0.79, waterline - 74, w * 0.14, 88, '#eefaff');

  /* Snow foreground */
  const snowTop = h * 0.855;
  ctx.beginPath();
  ctx.moveTo(0, snowTop + 12);
  ctx.quadraticCurveTo(w * 0.26, snowTop - 16, w * 0.5, snowTop + 2);
  ctx.quadraticCurveTo(w * 0.78, snowTop + 16, w, snowTop - 8);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  const snow = ctx.createLinearGradient(0, snowTop, 0, h);
  snow.addColorStop(0, '#fbfeff');
  snow.addColorStop(1, '#c5e6f2');
  paint(ctx, snow, '#8dbbd3', 3);
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 170, 200, 0.35)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 5; i += 1) {
    const y = snowTop + 26 + i * 12;
    ctx.beginPath();
    ctx.moveTo(w * 0.06 + i * w * 0.04, y);
    ctx.quadraticCurveTo(w * 0.2, y - 8, w * 0.34 + i * 12, y);
    ctx.stroke();
  }
  ctx.restore();
  /* Drifting snowflakes */
  for (let i = 0; i < 26; i += 1) {
    const fx = ((i * 137.5 + t * (14 + (i % 5) * 4)) % (w + 40)) - 20;
    const fy = ((i * 91.7 + t * (24 + (i % 4) * 6)) % (h * 0.86)) + 4;
    snowflake(ctx, fx, fy, i % 3 === 0 ? 3.2 : 2, 0.72);
  }
}

function drawCoral(ctx, x, y, s, color, dark) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 19;
  const branches = [
    [0, 0, 0, -54],
    [0, -26, -28, -46],
    [-14, -34, -24, -72],
    [0, -36, 28, -58],
    [16, -46, 22, -82],
  ];
  for (const [x1, y1, x2, y2] of branches) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 12;
  for (const [x1, y1, x2, y2] of branches) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = dark;
  ctx.lineWidth = 4;
  for (const [x1, y1, x2, y2] of branches.slice(1)) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAquatics(ctx, w, h, t) {
  sky(ctx, w, h, [
    [0, '#0c79ad'],
    [0.38, '#075d8f'],
    [0.75, '#06416d'],
    [1, '#052c4f'],
  ]);
  /* Light rays */
  for (let i = 0; i < 5; i += 1) {
    const x = (i / 5) * w + Math.sin(t * 0.25 + i) * 24;
    ctx.beginPath();
    ctx.moveTo(x - 26, 0);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x + 130, h * 0.82);
    ctx.lineTo(x + 20, h * 0.82);
    ctx.closePath();
    paint(ctx, 'rgba(160, 232, 255, 0.075)', null);
  }
  /* Surface shimmer */
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#bdefff';
  ctx.lineWidth = 4;
  for (let x = -20; x < w + 20; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, 18 + Math.sin(t * 1.4 + x * 0.02) * 5);
    ctx.quadraticCurveTo(x + 12, 8, x + 24, 18);
    ctx.stroke();
  }
  ctx.restore();
  /* Distant reef */
  ctx.beginPath();
  ctx.moveTo(0, h * 0.86);
  ctx.quadraticCurveTo(w * 0.18, h * 0.74, w * 0.34, h * 0.82);
  ctx.quadraticCurveTo(w * 0.54, h * 0.70, w * 0.72, h * 0.82);
  ctx.quadraticCurveTo(w * 0.88, h * 0.74, w, h * 0.83);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  paint(ctx, '#0b5880', null);
  const bubbles = [];
  for (let i = 0; i < 22; i += 1) {
    const bx = ((i * 149.3) % 1) * w;
    const by = h - (((i * 83.1 + t * (22 + (i % 5) * 7)) % (h * 0.9)) + 10);
    bubbles.push([bx, by, 2 + (i % 4) * 1.4]);
  }
  bubbles.forEach(([bx, by, r]) => {
    circ(ctx, bx, by, r);
    paint(ctx, 'rgba(190,240,255,0.12)', 'rgba(190,240,255,0.6)', 1.6);
  });
  /* Coral clusters */
  drawCoral(ctx, w * 0.06, h * 0.9, 1.05, '#ff7c9c', '#d94c74');
  drawCoral(ctx, w * 0.95, h * 0.91, 1.15, '#ffab4a', '#d97a2b');
  drawCoral(ctx, w * 0.34, h * 0.93, 0.62, '#b68cff', '#8458d6');
  drawCoral(ctx, w * 0.7, h * 0.94, 0.55, '#5fd4c4', '#2fa99d');
  /* Seaweed */
  ctx.strokeStyle = '#2e9e7a';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (const [sx, len, phase] of [
    [w * 0.25, 82, 0],
    [w * 0.88, 94, 1.5],
    [w * 0.56, 64, 3],
  ]) {
    ctx.beginPath();
    ctx.moveTo(sx, h * 0.94);
    ctx.quadraticCurveTo(sx + Math.sin(t * 1.5 + phase) * 18, h * 0.94 - len * 0.5, sx + Math.sin(t * 1.2 + phase) * 8, h * 0.94 - len);
    ctx.stroke();
  }
  /* Little fish in the background */
  for (let i = 0; i < 6; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const fx = ((((i * 211 + t * (18 + i * 4) * dir) % (w + 100)) + w + 100) % (w + 100)) - 50;
    const fy = 120 + i * 46 + Math.sin(t * 1.8 + i) * 8;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(dir, 1);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-22, -8);
    ctx.lineTo(-22, 8);
    ctx.closePath();
    paint(ctx, '#ffd166', null);
    ell(ctx, 0, 0, 13, 7);
    paint(ctx, '#ffd166', null);
    ctx.restore();
  }
  /* Sandy floor */
  const sandTop = h * 0.9;
  ctx.beginPath();
  ctx.moveTo(0, sandTop + 8);
  ctx.quadraticCurveTo(w * 0.25, sandTop - 12, w * 0.5, sandTop + 2);
  ctx.quadraticCurveTo(w * 0.78, sandTop + 14, w, sandTop - 4);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  const sand = ctx.createLinearGradient(0, sandTop, 0, h);
  sand.addColorStop(0, '#f4dca6');
  sand.addColorStop(1, '#c9a36a');
  paint(ctx, sand, '#8b6b40', 3);
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 5; i += 1) {
    ell(ctx, w * 0.1 + i * w * 0.19, sandTop + 24 + (i % 3) * 11, 22, 4);
    paint(ctx, '#b68f59', null);
  }
  ctx.restore();
  /* A rock ledge for the slingshot, far left */
  ell(ctx, w * 0.13, sandTop - 2, 66, 20);
  paint(ctx, '#6b7f8f', INK, 3);
  ell(ctx, w * 0.13 - 12, sandTop - 8, 30, 8);
  paint(ctx, '#879bab', null);
  /* A couple of front plants */
  ctx.save();
  ctx.globalAlpha = 0.9;
  drawCoral(ctx, w * 0.03, h + 8, 0.75, '#ff8a6b', '#d45a44');
  drawCoral(ctx, w * 0.99, h + 8, 0.8, '#ff7c9c', '#d94c74');
  ctx.restore();
}

function drawSafari(ctx, w, h, t) {
  sky(ctx, w, h, [
    [0, '#f3933f'],
    [0.38, '#ffc56b'],
    [0.72, '#ffe3a3'],
    [1, '#f4c46f'],
  ]);
  /* Sun and glow */
  ctx.save();
  ctx.globalAlpha = 0.22;
  circ(ctx, w * 0.72, h * 0.26, 108);
  paint(ctx, '#fff2b0', null);
  ctx.globalAlpha = 0.32;
  circ(ctx, w * 0.72, h * 0.26, 74);
  paint(ctx, '#fff6c8', null);
  ctx.restore();
  circ(ctx, w * 0.72, h * 0.26, 46);
  paint(ctx, '#fff1a8', null);
  /* Clouds */
  for (const [cx, cy, cs] of [
    [w * 0.16, 92, 1],
    [w * 0.46, 62, 0.75],
    [w * 0.88, 122, 0.7],
  ]) {
    ctx.save();
    ctx.globalAlpha = 0.62;
    ell(ctx, cx, cy, 52 * cs, 17 * cs);
    paint(ctx, '#fff8ec', null);
    ell(ctx, cx - 22 * cs, cy - 10 * cs, 26 * cs, 16 * cs);
    paint(ctx, '#fff8ec', null);
    ell(ctx, cx + 14 * cs, cy - 14 * cs, 30 * cs, 18 * cs);
    paint(ctx, '#fff8ec', null);
    ctx.restore();
  }
  /* Hills */
  const hill = (base, height, color) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, base);
    for (let x = 0; x <= w; x += w / 6) {
      ctx.quadraticCurveTo(x + w / 12, base - height * (0.55 + 0.25 * Math.sin(x * 0.01)), x + w / 6, base);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    paint(ctx, color, null);
  };
  hill(h * 0.72, 58, '#e6a257');
  hill(h * 0.78, 42, '#d28942');
  /* Acacia trees on the horizon */
  const acacia = (x, y, s, color = '#5c3d25') => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(2, -82);
    ctx.moveTo(2, -52);
    ctx.lineTo(-34, -86);
    ctx.moveTo(2, -62);
    ctx.lineTo(38, -92);
    ctx.stroke();
    for (const [ex, ey, rx] of [
      [-22, -94, 54],
      [26, -100, 58],
      [2, -112, 46],
    ]) {
      ell(ctx, ex, ey, rx, 15);
      paint(ctx, color, null);
    }
    ctx.restore();
  };
  acacia(w * 0.3, h * 0.8, 0.92, '#6d4a2d');
  acacia(w * 0.88, h * 0.81, 0.72, '#7a5534');
  acacia(w * 0.03, h * 0.81, 0.6, '#7a5534');
  /* Ground */
  const groundTop = h * 0.81;
  const ground = ctx.createLinearGradient(0, groundTop, 0, h);
  ground.addColorStop(0, '#e3ae51');
  ground.addColorStop(0.45, '#cf9442');
  ground.addColorStop(1, '#a66e2d');
  ctx.beginPath();
  ctx.moveTo(0, groundTop + 8);
  ctx.quadraticCurveTo(w * 0.3, groundTop - 10, w * 0.6, groundTop + 5);
  ctx.quadraticCurveTo(w * 0.82, groundTop + 13, w, groundTop - 3);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  paint(ctx, ground, '#825627', 3);
  /* Grass and little rocks */
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i += 1) {
    const gx = (i / 14) * w + ((i * 53) % 37);
    const gy = groundTop + 26 + ((i * 47) % 46);
    const sway = Math.sin(t * 2 + i) * 2;
    ctx.strokeStyle = i % 2 === 0 ? '#8a9b36' : '#b38033';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + sway, gy - 10, gx - 4 + sway, gy - 18);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 5 + sway, gy - 9, gx + 9 + sway, gy - 15);
    ctx.stroke();
  }
  for (const [rx, ry, rr0] of [
    [w * 0.21, h * 0.93, 15],
    [w * 0.62, h * 0.95, 19],
    [w * 0.9, h * 0.92, 13],
  ]) {
    ell(ctx, rx, ry, rr0, rr0 * 0.55);
    paint(ctx, '#a98254', INK, 2.2);
  }
}

function drawJungle(ctx, w, h, t) {
  sky(ctx, w, h, [
    [0, '#0c3f30'],
    [0.35, '#1e6f48'],
    [0.68, '#4a9f5e'],
    [0.86, '#7fc774'],
  ]);
  /* Soft sun rays from the canopy */
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(w * (0.12 + i * 0.2), 0);
    ctx.lineTo(w * (0.2 + i * 0.2), 0);
    ctx.lineTo(w * (0.32 + i * 0.2), h * 0.8);
    ctx.lineTo(w * (0.1 + i * 0.2), h * 0.8);
    ctx.closePath();
    paint(ctx, 'rgba(220, 255, 180, 0.06)', null);
  }
  /* Waterfall */
  const wfX = w * 0.72;
  const wfW = Math.max(54, w * 0.075);
  const wfTop = h * 0.16;
  const wfBottom = h * 0.8;
  rr(ctx, wfX - wfW / 2 - 10, wfTop - 10, wfW + 20, wfBottom - wfTop + 20, 18);
  paint(ctx, '#2e6f58', INK, 3);
  const wfGrad = ctx.createLinearGradient(0, wfTop, 0, wfBottom);
  wfGrad.addColorStop(0, '#c8f4ff');
  wfGrad.addColorStop(1, '#6cc9ec');
  rr(ctx, wfX - wfW / 2, wfTop, wfW, wfBottom - wfTop, 14);
  paint(ctx, wfGrad, INK, 2.5);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    const sx = wfX - wfW / 2 + 9 + (i / 4) * (wfW - 18);
    ctx.beginPath();
    for (let y = wfTop + 10; y < wfBottom - 12; y += 26) {
      const yy = y + ((t * 50 + i * 13) % 26);
      ctx.moveTo(sx, yy);
      ctx.lineTo(sx, Math.min(wfBottom - 8, yy + 11));
    }
    ctx.stroke();
  }
  ctx.restore();
  /* Pool below the waterfall */
  ell(ctx, wfX, wfBottom + 4, wfW * 1.5, 24);
  paint(ctx, '#5ab8c9', INK, 3);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i += 1) {
    ell(ctx, wfX + Math.sin(t * 1.4 + i) * 14, wfBottom - 4 + i * 8, wfW * (0.4 + i * 0.22), 5);
    ctx.stroke();
  }
  ctx.restore();
  /* Distant jungle canopy blobs */
  for (let layer = 0; layer < 2; layer += 1) {
    const color = layer === 0 ? '#175a3c' : '#114b33';
    const base = h * (0.68 + layer * 0.1);
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, base);
    for (let i = 0; i < 9; i += 1) {
      const x = (i / 8) * w;
      const r = w * (0.09 + layer * 0.01) + (i % 3) * 12;
      ctx.quadraticCurveTo(x - r, base - 40 - (i % 2) * 25, x + r * 0.2, base + 6);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    paint(ctx, color, null);
  }
  /* Leaves along the top corners */
  const leaf = (x, y, len, angle, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -len * 0.34, len, 0);
    ctx.quadraticCurveTo(len * 0.45, len * 0.34, 0, 0);
    ctx.closePath();
    paint(ctx, color, INK, 2.6);
    line(ctx, 8, 0, len - 10, 0, 'rgba(10,45,30,0.45)', 2.4);
    ctx.restore();
  };
  leaf(-12, 24, 140, 0.3, '#2d8a52');
  leaf(-14, 76, 120, 0.68, '#1f7444');
  leaf(w + 12, 28, 150, Math.PI - 0.28, '#2d8a52');
  leaf(w + 8, 86, 120, Math.PI - 0.7, '#1f7444');
  leaf(w * 0.36, -4, 108, 1.2, '#2b8550');
  leaf(w * 0.5, -6, 92, 1.85, '#3a9760');
  /* Hanging vines */
  ctx.save();
  ctx.strokeStyle = '#206b43';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const [vx, vl, ph] of [
    [w * 0.16, 130, 0],
    [w * 0.92, 150, 1.2],
    [w * 0.4, 86, 2.4],
  ]) {
    const sway = Math.sin(t * 1.1 + ph) * 10;
    ctx.beginPath();
    ctx.moveTo(vx, 0);
    ctx.quadraticCurveTo(vx + sway, vl * 0.5, vx + sway * 0.4, vl);
    ctx.stroke();
    ell(ctx, vx + sway * 0.4, vl + 4, 10, 6, 0.6);
    paint(ctx, '#3d9b5c', INK, 2.2);
  }
  ctx.restore();
  /* Big leaves behind the animals */
  leaf(w * 0.04, h * 0.82, 120, -0.85, '#2b8550');
  leaf(w * 0.03, h * 0.88, 105, -0.45, '#38965c');
  leaf(w * 0.98, h * 0.8, 120, Math.PI + 0.8, '#2b8550');
  leaf(w * 0.99, h * 0.88, 100, Math.PI + 0.45, '#38965c');
  /* Mossy ground */
  const groundTop = h * 0.84;
  ctx.beginPath();
  ctx.moveTo(0, groundTop + 10);
  ctx.quadraticCurveTo(w * 0.25, groundTop - 10, w * 0.52, groundTop + 4);
  ctx.quadraticCurveTo(w * 0.8, groundTop + 14, w, groundTop - 2);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  const ground = ctx.createLinearGradient(0, groundTop, 0, h);
  ground.addColorStop(0, '#6bab53');
  ground.addColorStop(1, '#39743f');
  paint(ctx, ground, '#214c2d', 3);
  for (const [rx, ry, rw] of [
    [w * 0.2, h * 0.9, 30],
    [w * 0.47, h * 0.93, 38],
    [w * 0.9, h * 0.91, 26],
  ]) {
    ell(ctx, rx, ry, rw, rw * 0.45);
    paint(ctx, '#7d8b7a', '#2d4a36', 2.4);
  }
  /* Butterflies */
  for (let i = 0; i < 3; i += 1) {
    const bx = w * (0.18 + i * 0.3) + Math.sin(t * 1.2 + i * 2) * 28;
    const by = h * (0.5 + (i % 2) * 0.12) + Math.cos(t * 1.7 + i) * 18;
    const flap = 0.4 + Math.abs(Math.sin(t * 8 + i)) * 0.6;
    ctx.save();
    ctx.translate(bx, by);
    ell(ctx, -5 * flap, -2, 6 * flap, 8, -0.4);
    paint(ctx, i === 0 ? '#ffd93d' : i === 1 ? '#ff9d6b' : '#8fe3ff', INK, 1.8);
    ell(ctx, 5 * flap, -2, 6 * flap, 8, 0.4);
    paint(ctx, i === 0 ? '#ffd93d' : i === 1 ? '#ff9d6b' : '#8fe3ff', INK, 1.8);
    ctx.restore();
  }
}

export function drawHabitatBackdrop(ctx, zoneId, w, h, t) {
  if (zoneId === 'arctic') drawArctic(ctx, w, h, t);
  else if (zoneId === 'aquatics') drawAquatics(ctx, w, h, t);
  else if (zoneId === 'safari') drawSafari(ctx, w, h, t);
  else drawJungle(ctx, w, h, t);
}

/* What each animal stands on (drawn behind it). */
export function drawPerch(ctx, zoneId, pos, index, scale = 1) {
  ctx.save();
  ctx.lineJoin = 'round';
  if (zoneId === 'arctic') {
    const rx = 58 * scale;
    ell(ctx, pos.x, pos.y + 6, rx, 15);
    paint(ctx, '#b3dceb', INK, 3);
    rr(ctx, pos.x - rx, pos.y + 5, rx * 2, 18, 9);
    paint(ctx, '#e9f8fc', INK, 3);
    ell(ctx, pos.x, pos.y + 5, rx, 13);
    paint(ctx, '#ffffff', INK, 3);
  } else if (zoneId === 'safari') {
    ell(ctx, pos.x, pos.y + 6, 56 * scale, 11);
    paint(ctx, 'rgba(102, 68, 30, 0.35)', null);
    for (let i = 0; i < 3; i += 1) {
      const gx = pos.x - 30 + i * 28;
      ctx.beginPath();
      ctx.moveTo(gx, pos.y + 8);
      ctx.lineTo(gx - 5, pos.y - 7);
      ctx.moveTo(gx, pos.y + 8);
      ctx.lineTo(gx + 5, pos.y - 5);
      ctx.strokeStyle = '#7d6f2b';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  } else if (zoneId === 'jungle') {
    if (index === 2) {
      /* A mossy stump for the toucan */
      rr(ctx, pos.x - 36, pos.y - 6, 72, 34, 9);
      paint(ctx, '#8a5a36', INK, 3);
      ell(ctx, pos.x, pos.y - 6, 38, 13);
      paint(ctx, '#b07a4a', INK, 3);
      ell(ctx, pos.x + 12, pos.y - 8, 13, 5);
      paint(ctx, '#6ca653', null);
      line(ctx, pos.x, pos.y + 2, pos.x + 22, pos.y + 6, '#c99963', 4);
    } else {
      ell(ctx, pos.x, pos.y + 6, 58 * scale, 11);
      paint(ctx, 'rgba(20, 55, 32, 0.35)', null);
    }
  } else if (zoneId === 'aquatics') {
    /* Swimmers get a few motion bubbles trailing behind them. */
    ctx.strokeStyle = 'rgba(200, 244, 255, 0.55)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i += 1) {
      circ(ctx, pos.x + 40 + i * 17, pos.y - 18 - i * 12, 4 + i * 1.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------- bonus scenery */

export function drawBonusBackdrop(ctx, kind, w, h, t) {
  sky(ctx, w, h, [
    [0, '#8fd8f2'],
    [0.45, '#c8ecf7'],
    [0.72, '#ffe3c2'],
    [1, '#ffd0c2'],
  ]);
  /* Sun and clouds */
  ctx.save();
  ctx.globalAlpha = 0.3;
  circ(ctx, w * 0.12, 86, 70);
  paint(ctx, '#fff5b8', null);
  ctx.restore();
  circ(ctx, w * 0.12, 86, 34);
  paint(ctx, '#fff1a8', null);
  for (const [cx, cy, cs] of [
    [w * 0.42, 72, 0.8],
    [w * 0.78, 96, 0.9],
  ]) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ell(ctx, cx, cy, 54 * cs, 15 * cs);
    paint(ctx, '#fffdf7', null);
    ell(ctx, cx - 20 * cs, cy - 9 * cs, 24 * cs, 15 * cs);
    paint(ctx, '#fffdf7', null);
    ell(ctx, cx + 16 * cs, cy - 12 * cs, 28 * cs, 17 * cs);
    paint(ctx, '#fffdf7', null);
    ctx.restore();
  }
  /* Distant grass strip */
  ctx.beginPath();
  ctx.moveTo(0, h * 0.8);
  ctx.quadraticCurveTo(w * 0.3, h * 0.76, w * 0.6, h * 0.8);
  ctx.quadraticCurveTo(w * 0.82, h * 0.82, w, h * 0.78);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  paint(ctx, '#a6dd8c', null);

  const baseY = h * 0.82;
  if (kind === 'truck') {
    /* A cheerful ice-cream van */
    const left = w * 0.3;
    const right = w * 0.985;
    const truckW = right - left;
    const top = h * 0.24;
    const bodyBottom = baseY + 18;
    /* Ground shadow */
    ell(ctx, left + truckW / 2, bodyBottom + 6, truckW * 0.52, 20);
    paint(ctx, 'rgba(35, 50, 45, 0.16)', null);
    /* Body */
    rr(ctx, left, top, truckW, bodyBottom - top, 28);
    paint(ctx, '#fff4e4', INK, 4);
    /* Pink lower half */
    rr(ctx, left, top + (bodyBottom - top) * 0.62, truckW, (bodyBottom - top) * 0.38, 22);
    paint(ctx, '#ffa3bd', INK, 4);
    /* Cab on the left */
    rr(ctx, left - 24, top + 46, truckW * 0.25, bodyBottom - top - 46, 22);
    paint(ctx, '#b8e9f4', INK, 4);
    rr(ctx, left - 10, top + 60, truckW * 0.16, 42, 12);
    paint(ctx, '#e9fbff', INK, 3);
    /* Serving window */
    const winX = left + truckW * 0.34;
    const winY = top + 40;
    const winW = truckW * 0.46;
    const winH = 92;
    rr(ctx, winX, winY, winW, winH, 18);
    paint(ctx, '#5ab5c9', INK, 4);
    rr(ctx, winX + 8, winY + 8, winW - 16, winH - 16, 13);
    paint(ctx, '#c4f0f5', INK, 2.4);
    /* Shelves of cones in the window */
    for (let i = 0; i < 4; i += 1) {
      drawScoop(ctx, ['strawberry', 'vanilla', 'chocolate', 'vanilla'][i], winX + 34 + i * ((winW - 68) / 3), winY + 50, 34);
    }
    /* Awning */
    for (let i = 0; i < 6; i += 1) {
      const segW = winW / 6;
      rr(ctx, winX + i * segW - 4, winY - 18, segW + 1, 30, 8);
      paint(ctx, i % 2 === 0 ? '#ff7fa3' : '#fff8e7', INK, 2.8);
    }
    /* Sign on top */
    rr(ctx, left + truckW * 0.26, top - 50, truckW * 0.52, 54, 18);
    paint(ctx, '#fff8e7', INK, 4);
    ctx.fillStyle = '#e04479';
    ctx.font = `900 ${Math.max(16, 24)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ICE CREAM', left + truckW * 0.52, top - 22);
    /* Giant cone on the roof */
    const coneX = left + truckW * 0.86;
    ctx.beginPath();
    ctx.moveTo(coneX - 20, top - 26);
    ctx.lineTo(coneX + 20, top - 26);
    ctx.lineTo(coneX, top + 20);
    ctx.closePath();
    paint(ctx, '#e8a85c', INK, 3.5);
    circ(ctx, coneX, top - 54, 30);
    paint(ctx, '#ff9dbb', INK, 4);
    circ(ctx, coneX - 4, top - 76, 22);
    paint(ctx, '#fff0c4', INK, 4);
    circ(ctx, coneX + 4, top - 94, 11);
    paint(ctx, '#ff6373', INK, 3.5);
    /* Wheels */
    for (const wx of [left + truckW * 0.18, left + truckW * 0.78]) {
      circ(ctx, wx, bodyBottom + 2, 30);
      paint(ctx, '#33353f', INK, 4);
      circ(ctx, wx, bodyBottom + 2, 14);
      paint(ctx, '#d7e1e8', INK, 3);
      circ(ctx, wx, bodyBottom + 2, 5);
      paint(ctx, '#8a97a3', null);
    }
    /* Bunting along the left side */
    bunting(ctx, 8, 24, left + truckW * 0.3, 50, t);
  } else {
    /* A pastel ice-cream parlor */
    const left = w * 0.27;
    const right = w * 1.02;
    const pw = right - left;
    const top = h * 0.14;
    const bottom = baseY + 20;
    rr(ctx, left, top + 26, pw, bottom - top - 26, 18);
    paint(ctx, '#fff1e6', INK, 4);
    /* Mint stripes */
    for (let i = 0; i < 5; i += 1) {
      rr(ctx, left + 12 + i * (pw / 5), top + 34, pw / 10, bottom - top - 46, 8);
      paint(ctx, i % 2 === 0 ? '#ffd7e2' : '#fff8ef', null);
    }
    /* Roof */
    rr(ctx, left - 22, top, pw + 44, 58, 22);
    paint(ctx, '#ff8fb0', INK, 4);
    /* Sign */
    rr(ctx, left + pw * 0.24, top - 44, pw * 0.52, 62, 20);
    paint(ctx, '#fff8e7', INK, 4);
    ctx.fillStyle = '#d6497e';
    ctx.font = `900 ${Math.max(18, 28)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SCOOPS', left + pw * 0.5, top - 11);
    /* Big window */
    const winX = left + pw * 0.12;
    const winY = top + 88;
    const winW = pw * 0.4;
    const winH = 104;
    rr(ctx, winX, winY, winW, winH, 20);
    paint(ctx, '#8fd6df', INK, 4);
    rr(ctx, winX + 9, winY + 9, winW - 18, winH - 18, 14);
    paint(ctx, '#d5f4f6', INK, 2.4);
    line(ctx, winX + winW / 2, winY + 10, winX + winW / 2, winY + winH - 10, INK, 3);
    for (let i = 0; i < 3; i += 1) {
      drawScoop(ctx, ['strawberry', 'chocolate', 'vanilla'][i], winX + 36 + i * ((winW - 72) / 2), winY + winH - 34, 28);
    }
    /* Door */
    const doorX = left + pw * 0.64;
    rr(ctx, doorX, top + 86, pw * 0.18, bottom - top - 86, 20);
    paint(ctx, '#88d4c4', INK, 4);
    circ(ctx, doorX + pw * 0.135, top + 160, 6);
    paint(ctx, '#ffe066', INK, 2.4);
    /* Awning over the window */
    const awnX = winX - 12;
    const awnW = winW + 24;
    const segs = 6;
    for (let i = 0; i < segs; i += 1) {
      rr(ctx, awnX + (i * awnW) / segs, winY - 26, awnW / segs + 1, 32, 8);
      paint(ctx, i % 2 === 0 ? '#ff7fa3' : '#fff8e7', INK, 2.8);
    }
    /* A big cone beside the door */
    const bx = left + pw * 0.9;
    rr(ctx, bx - 28, top + 116, 56, 78, 14);
    paint(ctx, '#fff8e7', INK, 3.5);
    drawScoop(ctx, 'vanilla', bx, top + 104, 56);
    bunting(ctx, left + 10, top + 74, left + pw * 0.5, 8, t);
  }

  /* Foreground pavement with a warm checker pattern */
  const floorTop = h * 0.83;
  const floor = ctx.createLinearGradient(0, floorTop, 0, h);
  floor.addColorStop(0, '#ffe3d6');
  floor.addColorStop(1, '#f7c6b7');
  ctx.beginPath();
  ctx.moveTo(0, floorTop);
  ctx.quadraticCurveTo(w * 0.5, floorTop - 8, w, floorTop);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  paint(ctx, floor, '#c58272', 3.5);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, floorTop);
  ctx.quadraticCurveTo(w * 0.5, floorTop - 8, w, floorTop);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.clip();
  const tile = Math.max(52, w / 11);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  for (let row = 0; row < 4; row += 1) {
    const y = floorTop + row * 36 - 6;
    for (let col = -1; col < Math.ceil(w / tile) + 1; col += 1) {
      if ((col + row) % 2 === 0) continue;
      ctx.beginPath();
      ctx.moveTo(col * tile + (row % 2) * (tile / 2), y);
      ctx.lineTo(col * tile + tile + (row % 2) * (tile / 2), y);
      ctx.lineTo(col * tile + tile + 22 + (row % 2) * (tile / 2), y + 36);
      ctx.lineTo(col * tile + 22 + (row % 2) * (tile / 2), y + 36);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function bunting(ctx, x1, y1, x2, sag, t) {
  const y2 = y1;
  const colors = ['#ffd93d', '#ff7fa3', '#7bd06b', '#6ec8f5', '#b992ff'];
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2);
  ctx.stroke();
  for (let i = 1; i < 6; i += 1) {
    const u = i / 6;
    const x = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * ((x1 + x2) / 2) + u * u * x2;
    const y = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * ((y1 + y2) / 2 + sag) + u * u * y2;
    const sway = Math.sin(t * 2 + i) * 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x + 10, y);
    ctx.lineTo(x + sway, y + 22);
    ctx.closePath();
    paint(ctx, colors[i % colors.length], INK, 2.2);
  }
  ctx.restore();
}

/* --------------------------------------------------- map illustrations */

export const ZONE_ART = {
  arctic: `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="zsArcSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2d70"/><stop offset=".55" stop-color="#5a7fd0"/><stop offset="1" stop-color="#c8ecf5"/></linearGradient></defs>
    <rect width="400" height="300" fill="url(#zsArcSky)"/>
    <path d="M-20 70 Q 60 20 130 64 T 280 58 T 430 70" fill="none" stroke="#7dffd0" stroke-opacity=".45" stroke-width="22" stroke-linecap="round"/>
    <path d="M-20 100 Q 80 50 170 94 T 430 96" fill="none" stroke="#b28cff" stroke-opacity=".33" stroke-width="15" stroke-linecap="round"/>
    <circle cx="330" cy="52" r="22" fill="#fff3bd"/>
    <polygon points="40,188 96,110 150,188" fill="#7288c9"/><polygon points="86,120 96,110 108,124 98,134 90,126" fill="#eef8ff"/>
    <polygon points="220,188 284,94 352,188" fill="#6479bc"/><polygon points="270,110 284,94 300,116 286,128 276,116" fill="#eef8ff"/>
    <rect y="186" width="400" height="114" fill="#2d86bd"/>
    <path d="M0 214 Q 50 204 100 214 T 200 214 T 300 214 T 400 214" fill="none" stroke="#a8e2f5" stroke-opacity=".5" stroke-width="4"/>
    <polygon points="28,250 44,208 70,190 86,216 104,242 108,270 22,270" fill="#f4fbff" stroke="#20312b" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="70,190 76,242 104,242 86,216" fill="#b9e3f3"/>
    <polygon points="300,278 318,232 346,214 368,248 378,286 290,286" fill="#eaf8ff" stroke="#20312b" stroke-width="4" stroke-linejoin="round"/>
    <path d="M0 252 Q 100 232 200 248 T 400 246 L400 300 L0 300Z" fill="#f7fdff" stroke="#8dbbd3" stroke-width="4"/>
    <g transform="translate(165 206)">
      <ellipse cx="0" cy="50" rx="50" ry="12" fill="#d6eef8" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="0" cy="-14" rx="24" ry="36" fill="#243044" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="4" cy="-8" rx="15" ry="26" fill="#fffdf5"/>
      <circle cx="4" cy="-46" r="15" fill="#fffdf5"/>
      <circle cx="8" cy="-48" r="3" fill="#20312b"/>
      <polygon points="17,-46 32,-41 17,-36" fill="#ff9d2e" stroke="#20312b" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="-8" cy="40" rx="13" ry="6" fill="#ff9d2e" stroke="#20312b" stroke-width="3"/>
    </g>
    <g transform="translate(266 246)">
      <ellipse cx="0" cy="-14" rx="44" ry="34" fill="#f7f3e8" stroke="#20312b" stroke-width="4"/>
      <circle cx="30" cy="-44" r="26" fill="#f7f3e8" stroke="#20312b" stroke-width="4"/>
      <circle cx="12" cy="-66" r="9" fill="#f7f3e8" stroke="#20312b" stroke-width="3"/>
      <circle cx="50" cy="-66" r="9" fill="#f7f3e8" stroke="#20312b" stroke-width="3"/>
      <ellipse cx="56" cy="-38" rx="15" ry="11" fill="#fffdf5" stroke="#20312b" stroke-width="3"/>
      <ellipse cx="68" cy="-42" rx="5" ry="4" fill="#25313d"/>
      <circle cx="32" cy="-50" r="3.4" fill="#20312b"/>
      <path d="M-38 -22 Q 0 -10 30 -22" fill="none" stroke="#4fb8e8" stroke-width="10" stroke-linecap="round"/>
    </g>
    <g transform="translate(330 262)">
      <ellipse cx="0" cy="-24" rx="38" ry="26" fill="#9a6a45" stroke="#20312b" stroke-width="4"/>
      <circle cx="22" cy="-48" r="21" fill="#b9865d" stroke="#20312b" stroke-width="4"/>
      <path d="M28 -34 L31 -4 M40 -34 L45 -5" stroke="#fff6dc" stroke-width="6" stroke-linecap="round"/>
      <circle cx="30" cy="-52" r="3" fill="#20312b"/>
    </g>
  </svg>`,
  aquatics: `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="zsAqSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1088bb"/><stop offset=".55" stop-color="#075d90"/><stop offset="1" stop-color="#06385f"/></linearGradient></defs>
    <rect width="400" height="300" fill="url(#zsAqSea)"/>
    <polygon points="40,0 86,0 190,300 90,300" fill="#b7efff" opacity=".08"/>
    <polygon points="220,0 266,0 370,300 276,300" fill="#b7efff" opacity=".08"/>
    <path d="M30 0 Q 50 30 34 60 M130 0 Q 150 26 134 54" fill="none" stroke="#c5f2ff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>
    <path d="M0 246 Q 80 218 160 244 T 400 238 L400 300 L0 300Z" fill="#f0d7a1" stroke="#8b6b40" stroke-width="4"/>
    <g fill="none" stroke-linecap="round" stroke-width="12">
      <path d="M36 260 L36 208 M36 230 L16 214 M22 220 L14 190" stroke="#ff7c9c"/>
      <path d="M366 262 L366 204 M366 228 L386 210 M380 218 L390 182" stroke="#ffab4a"/>
      <path d="M104 260 L104 232 M104 244 L90 232" stroke="#b68cff" stroke-width="9"/>
    </g>
    <g transform="translate(180 128) rotate(-8)">
      <path d="M-66 2 Q -88 -6 -98 -22 Q -80 -18 -66 -12 Q -76 6 -98 22 Q -84 20 -62 12Z" fill="#3b8fd6" stroke="#20312b" stroke-width="4"/>
      <path d="M-26 -22 Q -10 -56 12 -28Z" fill="#3b8fd6" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="-2" cy="0" rx="64" ry="32" fill="#4ea7e8" stroke="#20312b" stroke-width="4"/>
      <path d="M-52 10 Q -4 40 44 18 Q -4 22 -46 0Z" fill="#c5eaff"/>
      <ellipse cx="62" cy="0" rx="24" ry="11" fill="#62b8ee" stroke="#20312b" stroke-width="4"/>
      <circle cx="44" cy="-12" r="5" fill="#fff"/><circle cx="45" cy="-12" r="3" fill="#20312b"/>
      <path d="M4 22 L22 46 L30 20Z" fill="#3b8fd6" stroke="#20312b" stroke-width="4"/>
    </g>
    <g transform="translate(92 176)">
      <ellipse cx="0" cy="0" rx="44" ry="30" fill="#4f9a52" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="0" cy="0" rx="34" ry="22" fill="#3b7f45"/>
      <circle cx="0" cy="0" r="22" fill="none" stroke="#7dc47d" stroke-width="5" stroke-dasharray="8 8"/>
      <circle cx="36" cy="-8" r="19" fill="#8ac96a" stroke="#20312b" stroke-width="4"/>
      <circle cx="42" cy="-14" r="3.5" fill="#20312b"/>
      <ellipse cx="16" cy="24" rx="16" ry="9" transform="rotate(30 16 24)" fill="#8ac96a" stroke="#20312b" stroke-width="4"/>
    </g>
    <g transform="translate(306 176)">
      <g fill="#f5a623" stroke="#20312b" stroke-width="3" stroke-linejoin="round">
        <polygon points="-38,-16 -24,-14 -34,-34"/><polygon points="-18,-38 -8,-38 -13,-54"/><polygon points="4,-38 16,-37 10,-54"/><polygon points="24,-30 36,-24 28,-42"/>
      </g>
      <circle cx="0" cy="0" r="40" fill="#ffd45a" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="0" cy="14" rx="27" ry="20" fill="#fff0b8"/>
      <circle cx="10" cy="-10" r="6.5" fill="#fff" stroke="#20312b" stroke-width="2.5"/><circle cx="11" cy="-10" r="3" fill="#20312b"/>
      <circle cx="25" cy="-10" r="6.5" fill="#fff" stroke="#20312b" stroke-width="2.5"/><circle cx="26" cy="-10" r="3" fill="#20312b"/>
      <ellipse cx="37" cy="6" rx="10" ry="12" fill="#ff7c93" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="37" cy="6" rx="4.5" ry="6" fill="#5a1f2d"/>
    </g>
    <g fill="none" stroke="#c5f2ff" stroke-opacity=".65" stroke-width="3">
      <circle cx="248" cy="56" r="6"/><circle cx="266" cy="38" r="4"/><circle cx="284" cy="64" r="7"/><circle cx="70" cy="86" r="5"/><circle cx="54" cy="66" r="3"/>
    </g>
  </svg>`,
  safari: `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="zsSafSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef8a3c"/><stop offset=".52" stop-color="#ffc96e"/><stop offset="1" stop-color="#ffe5a8"/></linearGradient><linearGradient id="zsSafGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfa64c"/><stop offset="1" stop-color="#b07a33"/></linearGradient></defs>
    <rect width="400" height="300" fill="url(#zsSafSky)"/>
    <circle cx="302" cy="82" r="64" fill="#fff2b0" opacity=".32"/>
    <circle cx="302" cy="82" r="34" fill="#fff1a8"/>
    <path d="M0 210 Q 90 170 190 204 T 400 194 L400 300 L0 300Z" fill="#e09b50"/>
    <path d="M0 236 Q 110 208 220 232 T 400 224 L400 300 L0 300Z" fill="url(#zsSafGround)" stroke="#825627" stroke-width="4"/>
    <g transform="translate(78 222)">
      <path d="M0 0 L2 -84 M2 -54 L-36 -88 M2 -64 L42 -94" fill="none" stroke="#5c3d25" stroke-width="11" stroke-linecap="round"/>
      <ellipse cx="-24" cy="-96" rx="54" ry="15" fill="#5c3d25"/><ellipse cx="26" cy="-102" rx="58" ry="16" fill="#5c3d25"/><ellipse cx="2" cy="-114" rx="46" ry="15" fill="#5c3d25"/>
    </g>
    <g transform="translate(232 258)">
      <rect x="-34" y="-74" width="22" height="74" rx="10" fill="#93a8bb" stroke="#20312b" stroke-width="4"/>
      <rect x="-4" y="-74" width="22" height="74" rx="10" fill="#93a8bb" stroke="#20312b" stroke-width="4"/>
      <rect x="26" y="-74" width="22" height="74" rx="10" fill="#93a8bb" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="-6" cy="-84" rx="58" ry="46" fill="#93a8bb" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="-6" cy="-126" rx="36" ry="34" fill="#93a8bb" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="-24" cy="-130" rx="24" ry="29" fill="#8096aa" stroke="#20312b" stroke-width="4"/>
      <circle cx="10" cy="-134" r="4.5" fill="#20312b"/>
      <path d="M24 -120 Q 48 -112 46 -78 Q 44 -58 58 -60" fill="none" stroke="#20312b" stroke-width="21" stroke-linecap="round"/>
      <path d="M24 -120 Q 48 -112 46 -78 Q 44 -58 58 -60" fill="none" stroke="#93a8bb" stroke-width="15" stroke-linecap="round"/>
      <path d="M24 -108 Q 26 -94 36 -96" fill="none" stroke="#fff6dc" stroke-width="8" stroke-linecap="round"/>
    </g>
    <g transform="translate(332 268)">
      <rect x="-26" y="-52" width="12" height="52" rx="5" fill="#f4c54e" stroke="#20312b" stroke-width="4"/>
      <rect x="2" y="-52" width="12" height="52" rx="5" fill="#f4c54e" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="-8" cy="-62" rx="36" ry="25" fill="#f4c54e" stroke="#20312b" stroke-width="4"/>
      <path d="M2 -70 Q 6 -124 24 -160 L44 -156 Q 28 -120 22 -66Z" fill="#f4c54e" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="38" cy="-168" rx="24" ry="16" fill="#f4c54e" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="56" cy="-160" rx="13" ry="10" fill="#ffe2ad" stroke="#20312b" stroke-width="3.5"/>
      <circle cx="42" cy="-174" r="3.5" fill="#20312b"/>
      <path d="M30 -184 L28 -198 M46 -186 L48 -200" stroke="#a15f24" stroke-width="5" stroke-linecap="round"/>
      <circle cx="-20" cy="-64" r="8" fill="#b86f2c"/><circle cx="8" cy="-54" r="7" fill="#b86f2c"/>
      <path d="M-38 -64 Q -58 -68 -50 -92" fill="none" stroke="#e2b13d" stroke-width="5" stroke-linecap="round"/>
    </g>
    <path d="M18 272 L14 260 M22 272 L26 258 M196 280 L192 268 M200 280 L205 266 M368 282 L364 270 M372 282 L378 268" stroke="#8a9b36" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  jungle: `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="zsJunBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b3b2e"/><stop offset=".5" stop-color="#226f4b"/><stop offset="1" stop-color="#66b86b"/></linearGradient></defs>
    <rect width="400" height="300" fill="url(#zsJunBg)"/>
    <path d="M0 300 L0 196 Q 85 162 170 192 Q 250 160 400 188 L400 300Z" fill="#15573c"/>
    <rect x="282" y="40" width="46" height="182" rx="14" fill="#c9f4ff" stroke="#20312b" stroke-width="4"/>
    <path d="M294 48 V214 M306 52 V220 M318 48 V212" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="305" cy="228" rx="62" ry="20" fill="#58b6c9" stroke="#20312b" stroke-width="4"/>
    <path d="M0 300 L0 248 Q 90 220 190 244 T 400 236 L400 300Z" fill="#69aa52" stroke="#214c2d" stroke-width="4"/>
    <g stroke="#20312b" stroke-width="4" stroke-linejoin="round">
      <path d="M-4 28 Q 44 8 108 38 Q 56 60 -4 76Z" fill="#2e8c55"/>
      <path d="M-8 88 Q 50 82 98 112 Q 44 122 -8 128Z" fill="#1f7444"/>
      <path d="M404 32 Q 356 12 292 42 Q 344 64 404 80Z" fill="#2e8c55"/>
      <path d="M408 96 Q 350 92 302 120 Q 356 128 408 132Z" fill="#1f7444"/>
    </g>
    <g transform="translate(154 262)">
      <ellipse cx="-60" cy="0" rx="20" ry="12" fill="#7d8b7a" stroke="#20312b" stroke-width="4"/>
      <path d="M-46 -52 Q -90 -48 -86 -90 Q -62 -82 -46 -68" fill="none" stroke="#7b4a2a" stroke-width="9" stroke-linecap="round"/>
      <ellipse cx="-8" cy="-52" rx="48" ry="34" fill="#f28b2e" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="-2" cy="-42" rx="30" ry="20" fill="#fff6e7"/>
      <path d="M-38 -70 Q -30 -56 -38 -46 M-22 -76 Q -14 -62 -22 -52 M-6 -78 Q 2 -64 -6 -54" fill="none" stroke="#2a2627" stroke-width="5" stroke-linecap="round"/>
      <circle cx="34" cy="-98" r="36" fill="#f28b2e" stroke="#20312b" stroke-width="4"/>
      <circle cx="12" cy="-128" r="12" fill="#f28b2e" stroke="#20312b" stroke-width="4"/><circle cx="52" cy="-130" r="12" fill="#f28b2e" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="54" cy="-88" rx="20" ry="15" fill="#fff6e7" stroke="#20312b" stroke-width="3.5"/>
      <ellipse cx="64" cy="-94" rx="7" ry="5" fill="#e97a8a"/>
      <ellipse cx="54" cy="-80" rx="11" ry="9" fill="#5a1f2d"/>
      <circle cx="34" cy="-105" r="4.5" fill="#20312b"/><circle cx="49" cy="-105" r="4.5" fill="#20312b"/>
      <path d="M8 -120 Q 14 -114 8 -108" fill="none" stroke="#2a2627" stroke-width="5" stroke-linecap="round"/>
    </g>
    <g transform="translate(228 196)">
      <ellipse cx="0" cy="0" rx="30" ry="36" fill="#9a6138" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="4" cy="6" rx="19" ry="24" fill="#e6b486"/>
      <circle cx="-22" cy="-36" r="14" fill="#7b4a2a" stroke="#20312b" stroke-width="4"/><circle cx="30" cy="-36" r="14" fill="#7b4a2a" stroke="#20312b" stroke-width="4"/>
      <circle cx="4" cy="-32" r="30" fill="#9a6138" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="14" cy="-28" rx="22" ry="19" fill="#f1c79f"/>
      <ellipse cx="24" cy="-18" rx="14" ry="10" fill="#f7d8b6"/>
      <ellipse cx="24" cy="-18" rx="8" ry="7" fill="#5a1f2d"/>
      <circle cx="16" cy="-38" r="4" fill="#20312b"/><circle cx="28" cy="-38" r="4" fill="#20312b"/>
    </g>
    <g transform="translate(300 150)">
      <path d="M-8 18 L-38 48 L-20 22 L-44 30 L-14 4Z" fill="#243044" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="0" cy="0" rx="26" ry="36" fill="#243044" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="6" cy="6" rx="15" ry="25" fill="#fffdf5"/>
      <circle cx="14" cy="-34" r="23" fill="#243044" stroke="#20312b" stroke-width="4"/>
      <ellipse cx="26" cy="-26" rx="17" ry="13" fill="#fffdf5"/>
      <path d="M30 -42 Q 72 -56 94 -30 Q 68 -30 32 -28Z" fill="#ffb02e" stroke="#20312b" stroke-width="4" stroke-linejoin="round"/>
      <path d="M32 -18 Q 66 -16 86 -18 Q 62 2 32 -8Z" fill="#ff9a1f" stroke="#20312b" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="22" cy="-44" r="7" fill="#59c3ff" stroke="#20312b" stroke-width="3"/><circle cx="23" cy="-44" r="3" fill="#20312b"/>
    </g>
    <g fill="none" stroke="#1d5c3d" stroke-width="5" stroke-linecap="round">
      <path d="M64 0 Q 76 46 66 92"/><path d="M362 0 Q 352 54 362 112"/>
    </g>
    <circle cx="86" cy="112" r="8" fill="#ffd93d" stroke="#20312b" stroke-width="3"/><circle cx="92" cy="106" r="7" fill="#ffd93d" stroke="#20312b" stroke-width="3"/>
  </svg>`,
};

export const ICE_CREAM_ART = {
  truck: `<svg viewBox="0 0 140 96" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <ellipse cx="70" cy="84" rx="56" ry="7" fill="#20312b" opacity=".18"/>
    <rect x="18" y="30" width="106" height="46" rx="12" fill="#fff4e4" stroke="#20312b" stroke-width="4"/>
    <path d="M18 60 H124 V66 Q124 76 114 76 H28 Q18 76 18 66Z" fill="#ffa3bd" stroke="#20312b" stroke-width="4"/>
    <rect x="8" y="44" width="30" height="32" rx="9" fill="#b8e9f4" stroke="#20312b" stroke-width="4"/>
    <rect x="14" y="50" width="17" height="14" rx="4" fill="#e9fbff" stroke="#20312b" stroke-width="2.5"/>
    <rect x="48" y="42" width="52" height="24" rx="7" fill="#c4f0f5" stroke="#20312b" stroke-width="3.5"/>
    <path d="M48 44 L54 34 H94 L100 44Z" fill="#ff7fa3" stroke="#20312b" stroke-width="3.5" stroke-linejoin="round"/>
    <line x1="68" y1="44" x2="66" y2="34" stroke="#20312b" stroke-width="3"/><line x1="82" y1="44" x2="84" y2="34" stroke="#20312b" stroke-width="3"/>
    <circle cx="38" cy="78" r="12" fill="#33353f" stroke="#20312b" stroke-width="4"/><circle cx="38" cy="78" r="4.5" fill="#d7e1e8"/>
    <circle cx="100" cy="78" r="12" fill="#33353f" stroke="#20312b" stroke-width="4"/><circle cx="100" cy="78" r="4.5" fill="#d7e1e8"/>
    <rect x="46" y="12" width="54" height="18" rx="7" fill="#fff8e7" stroke="#20312b" stroke-width="3.5"/>
    <text x="73" y="26" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="10" fill="#e04479">ICE CREAM</text>
    <polygon points="108,26 122,26 115,40" fill="#e8a85c" stroke="#20312b" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="114" cy="20" r="9" fill="#ff9dbb" stroke="#20312b" stroke-width="3"/>
  </svg>`,
  parlor: `<svg viewBox="0 0 140 96" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <ellipse cx="70" cy="86" rx="58" ry="6" fill="#20312b" opacity=".18"/>
    <rect x="16" y="30" width="108" height="52" rx="8" fill="#fff1e6" stroke="#20312b" stroke-width="4"/>
    <rect x="10" y="20" width="120" height="18" rx="8" fill="#ff8fb0" stroke="#20312b" stroke-width="4"/>
    <rect x="38" y="7" width="64" height="21" rx="8" fill="#fff8e7" stroke="#20312b" stroke-width="3.5"/>
    <text x="70" y="21.5" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="10.5" fill="#d6497e">SCOOPS</text>
    <rect x="24" y="44" width="48" height="26" rx="7" fill="#c9eef2" stroke="#20312b" stroke-width="3.5"/>
    <path d="M22 48 L30 38 H66 L74 48Z" fill="#ff7fa3" stroke="#20312b" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="64,66 72,66 68,78" fill="#e8a85c" stroke="#20312b" stroke-width="2.5"/>
    <circle cx="68" cy="62" r="7" fill="#ff9dbb" stroke="#20312b" stroke-width="2.5"/>
    <rect x="86" y="44" width="26" height="38" rx="8" fill="#88d4c4" stroke="#20312b" stroke-width="3.5"/>
    <circle cx="105" cy="64" r="2.6" fill="#ffe066" stroke="#20312b" stroke-width="1.5"/>
  </svg>`,
};
