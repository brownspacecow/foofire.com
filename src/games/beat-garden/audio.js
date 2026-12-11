/* -------------------------------------------------------------------------
 * Beat Garden — synthesised instruments.
 *
 * No samples and no files: a kick is a sine that falls, a snare is noise in a
 * band, and the melodic rows are simple subtractive/FM voices. Everything
 * runs through one compressor, so a busy grid stays friendly on small
 * speakers instead of cracking.
 * ---------------------------------------------------------------------- */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mtof = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.volume = 0.8;
    this.muted = false;
    this.tempo = 96;
    this.noiseBuffer = null;
    // One ringing voice per instrument and pitch, so a repeated press takes
    // over from the note still sounding there instead of stacking on it.
    this.voices = new Map();
  }

  async start() {
    if (!this.ctx) this.build();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return this.ctx;
  }

  createContext() {
    const AudioCtor =
      typeof window !== 'undefined'
        ? window.AudioContext || window.webkitAudioContext
        : null;
    if (!AudioCtor) throw new Error('This browser does not support Web Audio.');
    return new AudioCtor();
  }

  build(context) {
    const ctx = context || this.createContext();
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 20;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.2;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.gainFor(this.volume);
    this.master.connect(compressor);
    compressor.connect(ctx.destination);

    this.dry = ctx.createGain();
    this.dry.gain.value = 0.9;
    this.dry.connect(this.master);

    // A shared dotted-eighth echo for the melodic rows.
    this.delayIn = ctx.createGain();
    this.delayIn.gain.value = 1;
    this.delay = ctx.createDelay(2);
    this.delayWet = ctx.createGain();
    this.delayWet.gain.value = 0.4;
    this.feedback = ctx.createGain();
    this.feedback.gain.value = 0.24;

    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;

    this.delayIn.connect(this.delay);
    this.delay.connect(damp);
    damp.connect(this.feedback);
    this.feedback.connect(this.delay);
    damp.connect(this.delayWet);
    this.delayWet.connect(this.master);

    this.setTempo(this.tempo);
    this.ready = true;
  }

  gainFor(value) {
    return 0.9 * Math.pow(clamp(value, 0, 1), 1.5);
  }

  setTempo(bpm) {
    this.tempo = clamp(Number(bpm) || 96, 40, 240);
    if (!this.ctx) return;
    const dottedEighth = (60 / this.tempo) * 0.75;
    this.delay.delayTime.setTargetAtTime(clamp(dottedEighth, 0.06, 1.4), this.ctx.currentTime, 0.05);
  }

  setVolume(value) {
    this.volume = clamp(Number(value) || 0, 0, 1);
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(
      this.muted ? 0 : this.gainFor(this.volume),
      this.ctx.currentTime,
      0.02
    );
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(
      this.muted ? 0 : this.gainFor(this.volume),
      this.ctx.currentTime,
      0.015
    );
  }

  noise() {
    if (this.noiseBuffer) return this.noiseBuffer;
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  playDrum(sound, when) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const start = Math.max(Number(when) || ctx.currentTime, ctx.currentTime + 0.001);
    const cleanups = [];

    if (sound === 'kick') {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(155, start);
      osc.frequency.exponentialRampToValueAtTime(44, start + 0.16);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(0.95, start + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
      osc.connect(amp);
      amp.connect(this.dry);
      osc.start(start);
      osc.stop(start + 0.44);
      cleanups.push(osc, amp);
    } else if (sound === 'snare') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noise();
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1900;
      band.Q.value = 0.8;
      const noiseAmp = ctx.createGain();
      noiseAmp.gain.setValueAtTime(0.55, start);
      noiseAmp.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      noise.connect(band);
      band.connect(noiseAmp);
      noiseAmp.connect(this.dry);

      const body = ctx.createOscillator();
      const bodyAmp = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(190, start);
      body.frequency.exponentialRampToValueAtTime(130, start + 0.08);
      bodyAmp.gain.setValueAtTime(0.16, start);
      bodyAmp.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
      body.connect(bodyAmp);
      bodyAmp.connect(this.dry);

      noise.start(start);
      noise.stop(start + 0.22);
      body.start(start);
      body.stop(start + 0.12);
      cleanups.push(noise, band, noiseAmp, body, bodyAmp);
    } else {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noise();
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 7600;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.2, start);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.055);
      noise.connect(high);
      high.connect(amp);
      amp.connect(this.dry);
      noise.start(start);
      noise.stop(start + 0.08);
      cleanups.push(noise, high, amp);
    }

    this.cleanupAfter(cleanups, start + 0.6);
  }

  playNote(sound, midi, when, duration = 0.25, level = 1, beats = 1) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const start = Math.max(Number(when) || ctx.currentTime, ctx.currentTime + 0.002);
    const frequency = mtof(Number(midi) || 60);
    const length = Math.max(0.06, Number(duration) || 0.25);
    const loudness = clamp(Number(level) || 0, 0, 1) || 1;

    const voiceKey = `${sound}:${Math.round(Number(midi) || 60)}`;
    this.releaseVoice(this.voices.get(voiceKey), start);

    const amp = ctx.createGain();
    amp.gain.value = 0.0001;
    amp.connect(this.dry);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.connect(amp);

    const send = ctx.createGain();
    send.gain.value = 0;
    send.connect(this.delayIn);

    const sources = [];
    const nodes = [amp, filter, send];

    const addOsc = (type, freq, level, detune = 0) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      osc.detune.setValueAtTime(detune, start);
      const gain = ctx.createGain();
      gain.gain.value = level;
      osc.connect(gain);
      gain.connect(filter);
      sources.push(osc);
      nodes.push(gain);
      return osc;
    };

    let peak = 0.24;
    let attack = 0.004;
    let decay = 0.16;
    let sustain = 0.2;
    let release = 0.14;

    if (sound === 'bass') {
      addOsc('sawtooth', frequency, 0.5);
      addOsc('sine', frequency / 2, 0.7);
      filter.frequency.setValueAtTime(1100, start);
      filter.frequency.exponentialRampToValueAtTime(240, start + 0.14);
      peak = 0.34;
      attack = 0.006;
      decay = 0.08;
      sustain = 0.6;
      release = 0.09;
      send.gain.value = 0.04;
    } else if (sound === 'bells') {
      const carrier = addOsc('sine', frequency, 0.9);
      const modulator = ctx.createOscillator();
      modulator.type = 'sine';
      modulator.frequency.setValueAtTime(frequency * 3.01, start);
      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(frequency * 1.4, start);
      modGain.gain.exponentialRampToValueAtTime(1, start + 0.35);
      modulator.connect(modGain);
      modGain.connect(carrier.frequency);
      sources.push(modulator);
      nodes.push(modGain);
      addOsc('sine', frequency * 2.004, 0.12);
      filter.frequency.setValueAtTime(7200, start);
      peak = 0.22;
      attack = 0.003;
      decay = 0.35;
      sustain = 0.02;
      release = 0.55;
      send.gain.value = 0.35;
    } else {
      addOsc('triangle', frequency, 0.7);
      addOsc('sine', frequency * 2, 0.14);
      filter.frequency.setValueAtTime(3400, start);
      peak = 0.26;
      attack = 0.004;
      decay = 0.2;
      sustain = 0.04;
      release = 0.16;
      send.gain.value = 0.18;
    }

    // Chords play several voices at once, so they can ask to sit lower.
    send.gain.value *= loudness;

    // A short note keeps its natural decay, but a note dragged out to hold
    // several beats has to stay audible while it is held, so its sustain floor
    // is lifted above the tiny tail a one-shot note is allowed to leave.
    const holdFloor = sound === 'bass' ? 0.62 : sound === 'bells' ? 0.28 : 0.42;
    const sustaining = Number(beats) > 1;
    const held = Math.max(
      0.0002,
      peak * loudness * (sustaining ? Math.max(sustain, holdFloor) : sustain)
    );
    const peakLevel = peak * loudness;
    const decayAt = start + attack + decay;
    const holdAt = Math.max(start + length, decayAt + 0.02);
    const stopAt = holdAt + release;

    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(peakLevel, start + attack);
    amp.gain.linearRampToValueAtTime(held, decayAt);
    if (typeof amp.gain.cancelAndHoldAtTime === 'function') {
      amp.gain.cancelAndHoldAtTime(holdAt);
    } else {
      amp.gain.cancelScheduledValues(holdAt);
      amp.gain.setValueAtTime(held, holdAt);
    }
    amp.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    for (const osc of sources) {
      osc.start(start);
      osc.stop(stopAt + 0.03);
    }

    const voice = { sound, midi, gain: amp, sources, stopAt, dead: false };
    this.voices.set(voiceKey, voice);
    this.cleanupAfter(nodes.concat(sources), stopAt + 0.2, () => {
      if (this.voices.get(voiceKey) === voice) this.voices.delete(voiceKey);
    });
    return voice;
  }

  /** Fade a ringing voice out quickly and stop its oscillators. */
  releaseVoice(voice, when) {
    if (!voice || voice.dead || !this.ctx) return;
    voice.dead = true;
    const at = Math.max(Number(when) || this.ctx.currentTime, this.ctx.currentTime);
    const fade = 0.05;

    try {
      if (typeof voice.gain.gain.cancelAndHoldAtTime === 'function') {
        voice.gain.gain.cancelAndHoldAtTime(at);
      } else {
        voice.gain.gain.cancelScheduledValues(at);
        voice.gain.gain.setValueAtTime(0.0001, at);
      }
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, at + fade);
    } catch (error) {
      /* the gain is already gone */
    }

    for (const osc of voice.sources) {
      try {
        osc.stop(at + fade + 0.01);
      } catch (error) {
        /* this voice was already stopped */
      }
    }
  }

  /** Silence everything, used when playback stops or the song restarts. */
  stopAll(when) {
    if (!this.ctx) return;
    for (const [key, voice] of this.voices) {
      this.releaseVoice(voice, when);
      this.voices.delete(key);
    }
  }

  activeVoiceCount() {
    return this.voices.size;
  }

  cleanupAfter(nodes, time, done) {
    if (!this.ctx) return;
    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000) + 60;
    globalThis.setTimeout(() => {
      for (const node of nodes) {
        try {
          node.disconnect();
        } catch (error) {
          /* already disconnected */
        }
      }
      if (done) done();
    }, delayMs);
  }
}
