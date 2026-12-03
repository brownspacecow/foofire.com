/**
 * Ashveil's soundscape. Everything is synthesised on the fly with WebAudio:
 * combat hits, spell casts, loot chimes, plus a slow generative score and a
 * wind / drip / distant-bell ambience bed per zone. No audio files.
 */

import { clamp, RNG } from './util.js?v=2f0a4b2956';

const midi = (note) => 440 * Math.pow(2, (note - 69) / 12);

const PROFILE = {
  town: {
    drone: [98, 146.83],
    wind: 0.35,
    chords: [
      [50, 57, 62, 65],
      [47, 54, 58, 62],
      [45, 52, 57, 60],
      [43, 50, 57, 62],
    ],
    chordGap: 9,
    events: ['bell', 'crow', 'windGust'],
  },
  moor: {
    drone: [73.42, 110],
    wind: 0.7,
    chords: [
      [38, 45, 50, 53],
      [41, 48, 53, 56],
      [36, 43, 48, 51],
      [34, 41, 46, 50],
    ],
    chordGap: 8,
    events: ['crow', 'windGust', 'windGust'],
  },
  ossuary: {
    drone: [55, 82.41],
    wind: 0.14,
    chords: [
      [33, 40, 45, 51],
      [34, 41, 46, 52],
      [31, 38, 43, 50],
      [29, 36, 41, 48],
    ],
    chordGap: 10,
    events: ['drip', 'creak', 'bell'],
  },
  choir: {
    drone: [36.71, 55],
    wind: 0.1,
    chords: [
      [28, 35, 40, 45],
      [29, 36, 41, 46],
      [28, 34, 39, 45, 51],
      [30, 37, 42, 47],
    ],
    chordGap: 7,
    events: ['whisper', 'bell', 'drip'],
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.reverb = null;
    this.reverbSend = null;
    this.noiseBuf = null;
    this.muted = false;
    this.amb = null;
    this.chordTimer = null;
    this.eventTimer = null;
    this.zone = null;
    this.rng = new RNG('ashveil-audio');
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    comp.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(comp);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.9;
    this.sfxBus.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.42;
    this.musicBus.connect(this.master);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(3.4, 2.6);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.5;
    this.reverbSend.connect(this.reverb);
    this.reverb.connect(this.master);

    this.noiseBuf = this.makeNoise(3);
    this.ready = true;
    if (this.pendingZone) {
      const zone = this.pendingZone;
      this.pendingZone = null;
      this.setAmbience(zone);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.08);
  }

  makeNoise(seconds) {
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + white * 0.08) * 0.98;
      data[i] = last;
    }
    return buffer;
  }

  makeImpulse(seconds, decay) {
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buffer;
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** One enveloped oscillator note. */
  note({
    freq = 220,
    freqEnd = null,
    type = 'sine',
    dur = 0.25,
    gain = 0.2,
    attack = 0.006,
    detune = 0,
    filter = null,
    filterEnd = null,
    dest = 'sfx',
    wet = 0.25,
    pan = 0,
  }) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    if (detune) osc.detune.value = detune;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    let node = osc;
    if (filter) {
      const biquad = ctx.createBiquadFilter();
      biquad.type = 'lowpass';
      biquad.frequency.setValueAtTime(filter, t0);
      if (filterEnd) biquad.frequency.exponentialRampToValueAtTime(filterEnd, t0 + dur);
      biquad.Q.value = 1.2;
      node.connect(biquad);
      node = biquad;
    }
    node.connect(env);

    const bus = dest === 'music' ? this.musicBus : this.sfxBus;
    if (pan && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      env.connect(panner);
      panner.connect(bus);
      if (wet > 0) {
        const send = ctx.createGain();
        send.gain.value = wet;
        panner.connect(send);
        send.connect(this.reverbSend);
      }
    } else {
      env.connect(bus);
      if (wet > 0) {
        const send = ctx.createGain();
        send.gain.value = wet;
        env.connect(send);
        send.connect(this.reverbSend);
      }
    }

    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Filtered noise burst, the backbone of every impact. */
  hiss({ dur = 0.2, gain = 0.15, freq = 1200, freqEnd = null, q = 0.8, type = 'lowpass', dest = 'sfx', wet = 0.2 }) {
    if (!this.ctx || this.muted || !this.noiseBuf) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 1;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t0);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxBus);
    if (wet > 0) {
      const send = ctx.createGain();
      send.gain.value = wet;
      env.connect(send);
      send.connect(this.reverbSend);
    }
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  play(name, opts = {}) {
    if (!this.ctx) return;
    const pan = typeof opts.pan === 'number' ? opts.pan : 0;
    switch (name) {
      case 'ui':
        this.note({ freq: 660, type: 'triangle', dur: 0.07, gain: 0.05, wet: 0.1 });
        break;
      case 'uiOpen':
        this.note({ freq: 392, freqEnd: 523, type: 'triangle', dur: 0.16, gain: 0.06, wet: 0.25 });
        break;
      case 'uiClose':
        this.note({ freq: 392, freqEnd: 262, type: 'triangle', dur: 0.14, gain: 0.05, wet: 0.2 });
        break;
      case 'deny':
        this.note({ freq: 150, type: 'square', dur: 0.12, gain: 0.04, wet: 0.05 });
        this.note({ freq: 110, type: 'square', dur: 0.18, gain: 0.04, wet: 0.05 });
        break;
      case 'swing':
        this.hiss({ dur: 0.16, gain: 0.12, freq: 1900, freqEnd: 320, q: 1.4, type: 'bandpass', wet: 0.08 });
        this.note({ freq: 190, freqEnd: 120, type: 'triangle', dur: 0.1, gain: 0.05 });
        break;
      case 'hit':
        this.hiss({ dur: 0.13, gain: 0.2, freq: 1400, freqEnd: 180, wet: 0.12 });
        this.note({ freq: 120, freqEnd: 62, type: 'sine', dur: 0.16, gain: 0.2 });
        break;
      case 'crit':
        this.hiss({ dur: 0.18, gain: 0.24, freq: 2600, freqEnd: 240, wet: 0.2 });
        this.note({ freq: 96, freqEnd: 48, type: 'sine', dur: 0.24, gain: 0.26 });
        this.note({ freq: 880, freqEnd: 660, type: 'triangle', dur: 0.18, gain: 0.06, wet: 0.4 });
        break;
      case 'hurt':
        this.note({ freq: 150, freqEnd: 84, type: 'sawtooth', dur: 0.2, gain: 0.11, filter: 900, wet: 0.1 });
        this.hiss({ dur: 0.12, gain: 0.08, freq: 700, wet: 0.1 });
        break;
      case 'arrow':
        this.hiss({ dur: 0.12, gain: 0.05, freq: 3000, freqEnd: 900, type: 'bandpass', q: 1.8, wet: 0.1 });
        break;
      case 'bone':
        this.note({ freq: 520, freqEnd: 300, type: 'triangle', dur: 0.14, gain: 0.07, wet: 0.25 });
        this.hiss({ dur: 0.09, gain: 0.05, freq: 2400, type: 'bandpass', wet: 0.1 });
        break;
      case 'cast':
        this.note({ freq: 260, freqEnd: 780, type: 'sine', dur: 0.32, gain: 0.11, wet: 0.45 });
        this.note({ freq: 390, freqEnd: 1170, type: 'triangle', dur: 0.32, gain: 0.04, wet: 0.5 });
        break;
      case 'castShadow':
        this.note({ freq: 420, freqEnd: 140, type: 'sawtooth', dur: 0.35, gain: 0.07, filter: 800, wet: 0.4 });
        break;
      case 'fire':
        this.hiss({ dur: 0.4, gain: 0.14, freq: 900, freqEnd: 200, wet: 0.3 });
        this.note({ freq: 180, freqEnd: 90, type: 'sawtooth', dur: 0.3, gain: 0.06, filter: 600, wet: 0.2 });
        break;
      case 'loot':
        this.note({ freq: 987.77, type: 'sine', dur: 0.4, gain: 0.09, wet: 0.6, dest: 'sfx' });
        this.note({ freq: 1318.51, type: 'sine', dur: 0.55, gain: 0.06, wet: 0.6 });
        break;
      case 'gold':
        [1046.5, 1318.5, 1568].forEach((freq, i) => {
          setTimeout(() => this.note({ freq, type: 'triangle', dur: 0.12, gain: 0.05, wet: 0.2 }), i * 55);
        });
        break;
      case 'potion':
        this.note({ freq: 300, freqEnd: 620, type: 'sine', dur: 0.22, gain: 0.08, wet: 0.3 });
        break;
      case 'levelup':
        [293.66, 349.23, 440, 587.33].forEach((freq, i) => {
          setTimeout(
            () => this.note({ freq, type: 'triangle', dur: 1.1, gain: 0.07, attack: 0.05, wet: 0.7 }),
            i * 110,
          );
        });
        break;
      case 'death':
        this.note({ freq: 160, freqEnd: 40, type: 'sawtooth', dur: 1.1, gain: 0.12, filter: 600, wet: 0.4 });
        this.hiss({ dur: 0.9, gain: 0.1, freq: 400, freqEnd: 80, wet: 0.3 });
        break;
      case 'explode':
        this.hiss({ dur: 0.6, gain: 0.3, freq: 900, freqEnd: 60, wet: 0.35 });
        this.note({ freq: 80, freqEnd: 30, type: 'sine', dur: 0.5, gain: 0.28, wet: 0.2 });
        break;
      case 'step':
        this.hiss({
          dur: 0.07,
          gain: 0.03 + Math.random() * 0.015,
          freq: 380 + Math.random() * 160,
          wet: 0.06,
        });
        break;
      case 'portal':
        this.note({ freq: 120, freqEnd: 640, type: 'sine', dur: 0.9, gain: 0.1, wet: 0.8 });
        this.note({ freq: 180, freqEnd: 960, type: 'triangle', dur: 0.9, gain: 0.05, wet: 0.9 });
        break;
      case 'boss':
        this.note({ freq: 55, freqEnd: 36, type: 'sawtooth', dur: 2.2, gain: 0.22, filter: 220, wet: 0.5 });
        this.hiss({ dur: 1.8, gain: 0.12, freq: 300, freqEnd: 60, wet: 0.5 });
        break;
      case 'victory':
        [220, 261.63, 329.63, 440].forEach((freq, i) => {
          setTimeout(
            () => this.note({ freq, type: 'triangle', dur: 2.4, gain: 0.07, attack: 0.15, wet: 0.9 }),
            i * 200,
          );
        });
        break;
      case 'teleport':
        this.note({ freq: 800, freqEnd: 200, type: 'sine', dur: 0.4, gain: 0.09, wet: 0.5 });
        break;
      default:
        break;
    }
    if (pan) void pan;
  }

  /** Soft positional cue: pan by screen side, gain by distance. */
  playAt(name, distance = 0, pan = 0) {
    if (distance > 780) return;
    this.play(name, { pan, gainScale: clamp(1 - distance / 820, 0.15, 1) });
  }

  setAmbience(zoneKey) {
    this.zone = zoneKey;
    if (!this.ctx) {
      this.pendingZone = zoneKey;
      return;
    }
    this.stopAmbience(true);
    const profile = PROFILE[zoneKey] || PROFILE.moor;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, t0);
    bus.gain.exponentialRampToValueAtTime(0.6, t0 + 3);
    bus.connect(this.musicBus);

    const nodes = [];
    const mkDrone = (freq, detune, gain) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 210;
      lp.Q.value = 3;
      const g = ctx.createGain();
      g.gain.value = gain;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.045 + Math.random() * 0.03;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 70;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      lfo.start();
      osc.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start();
      nodes.push(osc, lfo, lp, g);
    };
    mkDrone(profile.drone[0], -6, 0.05);
    mkDrone(profile.drone[1], 5, 0.03);

    // Wind bed.
    if (profile.wind > 0) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 420;
      bp.Q.value = 0.6;
      const g = ctx.createGain();
      g.gain.value = 0.16 * profile.wind;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);
      lfo.start();
      src.connect(bp);
      bp.connect(g);
      g.connect(bus);
      src.start();
      nodes.push(src, bp, g, lfo);
    }

    this.amb = { bus, nodes };

    const playChord = () => {
      if (!this.amb) return;
      const chord = this.rng.pick(profile.chords);
      const rootOctave = this.rng.chance(0.35) ? 12 : 0;
      chord.forEach((note, i) => {
        this.note({
          freq: midi(note + rootOctave),
          type: i === 0 ? 'triangle' : 'sine',
          dur: 9 + this.rng.range(0, 3),
          gain: 0.028,
          attack: 3.4,
          wet: 0.85,
          dest: 'music',
        });
      });
    };
    playChord();
    this.chordTimer = setInterval(playChord, profile.chordGap * 1000);

    const playEvent = () => {
      if (!this.amb) return;
      const evt = this.rng.pick(profile.events);
      const pan = this.rng.range(-0.8, 0.8);
      if (evt === 'bell') {
        this.note({
          freq: midi(this.rng.pick([45, 48, 50, 52, 57])),
          type: 'sine',
          dur: 4.2,
          gain: 0.035,
          attack: 0.02,
          wet: 0.95,
          dest: 'music',
          pan,
        });
        this.note({
          freq: midi(this.rng.pick([69, 72, 74])) ,
          type: 'sine',
          dur: 3,
          gain: 0.012,
          attack: 0.02,
          wet: 0.95,
          dest: 'music',
          pan,
        });
      } else if (evt === 'crow') {
        this.note({ freq: 720, freqEnd: 420, type: 'sawtooth', dur: 0.28, gain: 0.03, wet: 0.5, pan, filter: 1800 });
        setTimeout(
          () => this.note({ freq: 640, freqEnd: 380, type: 'sawtooth', dur: 0.22, gain: 0.025, wet: 0.5, pan }),
          260,
        );
      } else if (evt === 'drip') {
        this.note({ freq: 1200, freqEnd: 500, type: 'sine', dur: 0.18, gain: 0.035, wet: 0.9, pan });
      } else if (evt === 'creak') {
        this.note({ freq: 90, freqEnd: 140, type: 'sawtooth', dur: 0.9, gain: 0.025, filter: 300, wet: 0.6, pan });
      } else if (evt === 'whisper') {
        this.hiss({ dur: 1.4, gain: 0.03, freq: 1100, freqEnd: 700, type: 'bandpass', q: 2, wet: 0.9 });
      } else if (evt === 'windGust') {
        this.hiss({ dur: 2.4, gain: 0.05, freq: 260, freqEnd: 700, type: 'bandpass', q: 0.7, wet: 0.4 });
      }
    };
    this.eventTimer = setInterval(playEvent, 7000);
  }

  stopAmbience(immediate = false) {
    if (this.chordTimer) clearInterval(this.chordTimer);
    if (this.eventTimer) clearInterval(this.eventTimer);
    this.chordTimer = null;
    this.eventTimer = null;
    if (!this.ctx || !this.amb) return;
    const { bus, nodes } = this.amb;
    const t0 = this.ctx.currentTime;
    const fade = immediate ? 0.2 : 1.6;
    bus.gain.cancelScheduledValues(t0);
    bus.gain.setTargetAtTime(0.0001, t0, fade / 3);
    nodes.forEach((node) => {
      try {
        if (typeof node.stop === 'function') node.stop(t0 + fade + 0.2);
      } catch {
        /* already stopped */
      }
    });
    this.amb = null;
  }
}

export const audio = new AudioEngine();
