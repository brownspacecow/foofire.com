/* Foos — tiny original chiptune synth. No external sounds. */

const SCENES = {
  title: {
    stepMs: 210,
    lead: [64, null, 67, 69, 71, null, 69, 67, 64, null, 62, 64, 67, null, 64, null],
    bass: [40, null, null, null, 45, null, null, null, 40, null, null, null, 43, null, 47, null],
  },
  world: {
    stepMs: 190,
    lead: [67, 69, 71, null, 74, 71, 69, null, 67, 64, 62, 64, 67, null, null, null],
    bass: [43, null, null, 43, 40, null, null, 40, 45, null, 45, null, 47, null, 43, null],
  },
  battle: {
    stepMs: 140,
    lead: [69, 72, 76, 72, 74, 72, 69, 67, 69, 72, 76, 79, 76, 72, 69, null],
    bass: [45, null, 45, null, 41, null, 41, null, 43, null, 43, null, 47, null, 45, null],
  },
  gloam: {
    stepMs: 155,
    lead: [62, 65, 69, 65, 63, 67, 70, 67, 62, 65, 69, 72, 71, 68, 65, 62],
    bass: [38, null, 38, null, 41, null, 41, null, 39, null, 39, null, 43, null, 43, null],
  },
};

export function createAudio(initiallyMuted = false) {
  let muted = Boolean(initiallyMuted);
  let ctx = null;
  let master = null;
  let musicTimer = 0;
  let musicStep = 0;
  let scene = 'off';
  let unlocked = false;

  const midiToFreq = (midi) => 440 * 2 ** ((midi - 69) / 12);

  function ensure() {
    if (ctx) return ctx;
    const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    } catch (error) {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    if (!unlocked) {
      unlocked = true;
      if (scene !== 'off') startTimer();
    }
  }

  function setMuted(next) {
    muted = Boolean(next);
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
  }

  function tone(freq, duration = 0.08, type = 'square', volume = 0.12, slideTo = null, delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + 0.01 + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  function noise(duration = 0.1, volume = 0.08, delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    const length = Math.max(1, Math.floor(c.sampleRate * duration));
    const buffer = c.createBuffer(1, length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, c.currentTime + 0.01 + delay);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration + 0.01 + delay);
    src.buffer = buffer;
    src.connect(gain);
    gain.connect(master);
    src.start(c.currentTime + 0.01 + delay);
  }

  function playTick() {
    if (!ctx || muted) return;
    const conf = SCENES[scene];
    if (!conf) return;
    const step = musicStep % conf.lead.length;
    const lead = conf.lead[step];
    const bass = conf.bass[step];
    if (lead != null) tone(midiToFreq(lead), conf.stepMs / 1000 * 0.85, 'square', 0.028);
    if (bass != null) tone(midiToFreq(bass), conf.stepMs / 1000 * 1.7, 'triangle', 0.07);
    if (step % 4 === 0) noise(0.025, 0.022);
    musicStep += 1;
  }

  function stopTimer() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = 0;
  }

  function startTimer() {
    stopTimer();
    if (!ctx || !unlocked || scene === 'off') return;
    musicStep = 0;
    playTick();
    const conf = SCENES[scene];
    musicTimer = setInterval(playTick, conf.stepMs);
  }

  function setScene(next) {
    if (next === scene) return;
    scene = next;
    if (!unlocked || !ctx) {
      return;
    }
    if (next === 'off') stopTimer();
    else startTimer();
  }

  function sfx(name) {
    unlock();
    if (muted) return;
    switch (name) {
      case 'move':
        tone(180, 0.025, 'triangle', 0.04);
        break;
      case 'select':
        tone(520, 0.045, 'square', 0.06);
        break;
      case 'confirm':
        tone(660, 0.06, 'square', 0.08);
        tone(880, 0.08, 'square', 0.07, null, 0.055);
        break;
      case 'cancel':
        tone(330, 0.06, 'square', 0.06, 220);
        break;
      case 'bump':
        tone(120, 0.06, 'triangle', 0.05, 90);
        break;
      case 'encounter':
        [440, 554, 659, 880].forEach((f, i) => tone(f, 0.09, 'square', 0.07, null, i * 0.07));
        noise(0.14, 0.05);
        break;
      case 'hit':
        noise(0.1, 0.09);
        tone(220, 0.1, 'square', 0.09, 110);
        break;
      case 'strong':
        noise(0.12, 0.11);
        tone(330, 0.09, 'square', 0.1, 160);
        tone(660, 0.12, 'square', 0.07, 990, 0.05);
        break;
      case 'miss':
        tone(280, 0.12, 'triangle', 0.05, 140);
        break;
      case 'faint':
        tone(440, 0.28, 'triangle', 0.08, 90);
        break;
      case 'heal':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.1, 'triangle', 0.08, null, i * 0.065));
        break;
      case 'levelup':
        [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.11, 'square', 0.07, null, i * 0.075));
        break;
      case 'coin':
        tone(988, 0.06, 'square', 0.06);
        tone(1319, 0.1, 'square', 0.06, null, 0.06);
        break;
      case 'throw':
        tone(660, 0.13, 'square', 0.06, 1320);
        break;
      case 'catch':
        [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.14, 'square', 0.07, null, i * 0.08));
        break;
      case 'breakfree':
        noise(0.08, 0.08);
        tone(392, 0.12, 'square', 0.07, 196);
        break;
      case 'win':
        [523, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, 'square', 0.08, null, i * 0.11));
        break;
      case 'lose':
        [392, 349, 311, 262].forEach((f, i) => tone(f, 0.24, 'triangle', 0.08, null, i * 0.17));
        break;
      case 'catch_fail':
        tone(392, 0.12, 'square', 0.06, 262);
        break;
      default:
        tone(440, 0.05, 'square', 0.05);
    }
  }

  return {
    isMuted: () => muted,
    setMuted,
    toggleMuted: () => {
      setMuted(!muted);
      return muted;
    },
    unlock,
    setScene,
    sfx,
  };
}
