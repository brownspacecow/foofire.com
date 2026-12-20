/* ------------------------------------------------------------------ *
 * Drone Drop — synthesised sound. No audio files are downloaded.
 * ------------------------------------------------------------------ */

import { readMuted, writeMuted } from '../../utils/audio-prefs.js';

const VOLUME = 0.3;

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = readMuted();
let hum = null;
let humOn = false;
let humLevel = 1;

function ensure() {
  if (ctx) return ctx;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  try {
    ctx = new AudioCtor();
  } catch (error) {
    return null;
  }

  master = ctx.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  master.connect(ctx.destination);

  noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

  /* Soft rotor hum: three detuned voices through a low-pass. */
  const humGain = ctx.createGain();
  humGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  filter.Q.value = 0.8;
  filter.connect(humGain);
  humGain.connect(master);

  const voices = [
    { freq: 92, type: 'triangle', gain: 0.5 },
    { freq: 138, type: 'sawtooth', gain: 0.16 },
    { freq: 184, type: 'triangle', gain: 0.12 },
  ].map(({ freq, type, gain }) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g);
    g.connect(filter);
    osc.start();
    return osc;
  });

  hum = { gain: humGain, filter, voices };
  return ctx;
}

export function initAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function isMuted() {
  return muted;
}

/** Ephemeral mute used by the shared pause overlay when it ducks sound. */
export function setMuted(next) {
  muted = Boolean(next);
  if (master && ctx) {
    master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02);
  }
}

/** Player mute choice, remembered for every game on the site. */
export function toggleMuted() {
  setMuted(!muted);
  writeMuted(muted);
  return muted;
}

export function setFlight(active, level = 1) {
  const nextOn = Boolean(active);
  const nextLevel = Math.max(0.2, Math.min(1.4, level));
  if (nextOn === humOn && Math.abs(nextLevel - humLevel) < 0.05) return;
  humOn = nextOn;
  humLevel = nextLevel;
  if (!ctx || !hum) return;
  const target = humOn ? 0.06 * humLevel : 0;
  hum.gain.gain.setTargetAtTime(target, ctx.currentTime, humOn ? 0.12 : 0.08);
  hum.filter.frequency.setTargetAtTime(humOn ? 460 + 180 * humLevel : 320, ctx.currentTime, 0.15);
}

function tone(freq, duration, { type = 'sine', volume = 0.16, delay = 0, slideTo = null } = {}) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, freq), start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.04);
}

function noise(duration, { volume = 0.12, delay = 0, type = 'lowpass', freq = 1200, slideTo = null, q = 0.8 } = {}) {
  if (!ctx || muted || !noiseBuffer) return;
  const start = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, start);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(start);
  src.stop(start + duration + 0.05);
}

export function playUi() {
  initAudio();
  tone(660, 0.07, { type: 'triangle', volume: 0.1 });
}

export function playTap(progress = 0) {
  initAudio();
  const p = Math.max(0, Math.min(1, progress));
  tone(480 + p * 460, 0.06, { type: 'triangle', volume: 0.15 });
  tone(960 + p * 700, 0.035, { type: 'sine', volume: 0.05, delay: 0.01 });
  noise(0.025, { volume: 0.035, freq: 2400, type: 'highpass' });
}

export function playLaunch() {
  initAudio();
  tone(190, 0.32, { type: 'sawtooth', volume: 0.09, slideTo: 640 });
  tone(380, 0.3, { type: 'triangle', volume: 0.1, slideTo: 980, delay: 0.03 });
  noise(0.34, { volume: 0.11, freq: 500, slideTo: 2200, type: 'bandpass', q: 0.7 });
}

export function playDrop() {
  initAudio();
  tone(760, 0.16, { type: 'sine', volume: 0.12, slideTo: 280 });
  noise(0.22, { volume: 0.1, freq: 1600, slideTo: 420, type: 'bandpass', q: 0.9 });
}

export function playImpact(kind, streak = 1) {
  initAudio();
  if (kind === 'main') {
    const lift = Math.min(4, Math.max(0, streak - 1)) * 22;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, index) => {
      tone(freq + lift, 0.24, { type: 'triangle', volume: 0.16, delay: index * 0.075 });
      tone((freq + lift) * 2, 0.14, { type: 'sine', volume: 0.05, delay: index * 0.075 });
    });
    noise(0.3, { volume: 0.07, freq: 5200, type: 'highpass', delay: 0.02 });
    return;
  }
  if (kind === 'house') {
    tone(440, 0.16, { type: 'triangle', volume: 0.14 });
    tone(587.33, 0.22, { type: 'triangle', volume: 0.14, delay: 0.09 });
    noise(0.1, { volume: 0.04, freq: 3000, type: 'highpass' });
    return;
  }
  tone(250, 0.3, { type: 'sawtooth', volume: 0.1, slideTo: 110 });
  tone(180, 0.22, { type: 'sine', volume: 0.12, slideTo: 90, delay: 0.06 });
  noise(0.16, { volume: 0.08, freq: 420, type: 'lowpass' });
}

export function playTick() {
  initAudio();
  tone(880, 0.05, { type: 'triangle', volume: 0.08 });
}

export function playTimeUp() {
  initAudio();
  const notes = [659.25, 523.25, 392, 261.63];
  notes.forEach((freq, index) => {
    tone(freq, 0.32, { type: 'triangle', volume: 0.15, delay: index * 0.16 });
    tone(freq / 2, 0.32, { type: 'sine', volume: 0.07, delay: index * 0.16 });
  });
}
