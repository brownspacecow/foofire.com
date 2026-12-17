/* ------------------------------------------------------------------ *
 * Zoo Sling — tiny Web Audio sound kit
 * Every sound is synthesised: no audio files, no network requests.
 * ------------------------------------------------------------------ */

export function createZooAudio(initialMuted = false) {
  let muted = Boolean(initialMuted);
  let ctx = null;
  let master = null;

  const ensure = () => {
    if (muted) return null;
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        ctx = new AudioCtor();
        master = ctx.createGain();
        master.gain.value = 0.24;
        master.connect(ctx.destination);
      } catch (error) {
        ctx = null;
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const tone = (freq, start, duration, { type = 'sine', gain = 0.35, slideTo = null } = {}) => {
    const audio = ensure();
    if (!audio) return;
    const at = audio.currentTime + start;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), at + duration);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(amp);
    amp.connect(master);
    osc.start(at);
    osc.stop(at + duration + 0.03);
  };

  const noise = (start, duration, gain = 0.2) => {
    const audio = ensure();
    if (!audio) return;
    const length = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = audio.createBufferSource();
    src.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    const amp = audio.createGain();
    amp.gain.value = gain;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    src.start(audio.currentTime + start);
  };

  const sounds = {
    click() {
      tone(560, 0, 0.06, { type: 'triangle', gain: 0.22, slideTo: 720 });
    },
    pick() {
      tone(520, 0, 0.07, { type: 'sine', gain: 0.25, slideTo: 780 });
    },
    stretch() {
      tone(210, 0, 0.09, { type: 'triangle', gain: 0.16, slideTo: 300 });
    },
    launch() {
      noise(0, 0.16, 0.22);
      tone(320, 0, 0.16, { type: 'triangle', gain: 0.24, slideTo: 620 });
    },
    chomp() {
      tone(392, 0, 0.1, { type: 'triangle', gain: 0.32 });
      tone(523, 0.08, 0.1, { type: 'triangle', gain: 0.32 });
      tone(659, 0.16, 0.16, { type: 'triangle', gain: 0.34 });
    },
    coin() {
      tone(988, 0, 0.08, { type: 'square', gain: 0.12 });
      tone(1319, 0.06, 0.16, { type: 'square', gain: 0.11 });
    },
    yuck() {
      tone(250, 0, 0.13, { type: 'sawtooth', gain: 0.16, slideTo: 150 });
      tone(190, 0.11, 0.18, { type: 'triangle', gain: 0.18, slideTo: 110 });
    },
    bonus() {
      [392, 494, 587, 784].forEach((freq, i) => {
        tone(freq, i * 0.09, 0.2, { type: 'triangle', gain: 0.28 });
      });
    },
    serve() {
      tone(784, 0, 0.09, { type: 'sine', gain: 0.28 });
      tone(1047, 0.07, 0.16, { type: 'sine', gain: 0.26 });
      noise(0.02, 0.1, 0.1);
    },
    timeUp() {
      [523, 440, 349, 262].forEach((freq, i) => {
        tone(freq, i * 0.11, 0.2, { type: 'triangle', gain: 0.26 });
      });
    },
    upgrade() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        tone(freq, i * 0.075, 0.2, { type: 'triangle', gain: 0.28 });
      });
      tone(1319, 0.3, 0.22, { type: 'sine', gain: 0.2 });
    },
    star() {
      tone(1175, 0, 0.14, { type: 'sine', gain: 0.22 });
      tone(1760, 0.04, 0.22, { type: 'sine', gain: 0.14 });
    },
    buzz() {
      tone(140, 0, 0.14, { type: 'square', gain: 0.12, slideTo: 120 });
    },
  };

  return {
    unlock() {
      ensure();
    },
    setMuted(next) {
      muted = Boolean(next);
      if (muted && ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
      if (!muted) ensure();
    },
    isMuted() {
      return muted;
    },
    play(name) {
      if (muted) return;
      sounds[name]?.();
    },
  };
}
