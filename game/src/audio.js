// Lantern Tide — every sound is synthesised with WebAudio at runtime.
// No audio files, no network: oscillators and filtered noise only.

let ctx = null;
let master = null;
let muted = false;
let ambienceStarted = false;

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.55;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  if (ensureContext() && !ambienceStarted) {
    ambienceStarted = true;
    startAmbience();
  }
}

export function toggleMute() {
  muted = !muted;
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.03);
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ freq, freqEnd, type = 'sine', at = 0, dur = 0.2, gain = 0.2 }) {
  if (!ensureContext()) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ at = 0, dur = 0.25, gain = 0.2, freq = 900, q = 0.8, sweepTo = null }) {
  if (!ensureContext()) return;
  const t0 = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// Gentle looping lake ambience: slow filtered noise swells (lapped water)
// plus a very quiet high shimmer. Built once, runs under everything.
function startAmbience() {
  if (!ctx) return;
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04; // brown-ish, soft
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
}

const SOUNDS = {
  cast() {
    noiseBurst({ dur: 0.32, gain: 0.10, freq: 500, sweepTo: 1800, q: 1.4 });
  },
  splash() {
    noiseBurst({ dur: 0.28, gain: 0.22, freq: 1100, sweepTo: 420, q: 0.7 });
    tone({ freq: 320, freqEnd: 120, dur: 0.18, gain: 0.08 });
  },
  nibble() {
    tone({ freq: 660, dur: 0.07, gain: 0.05, type: 'triangle' });
  },
  bite() {
    tone({ freq: 1180, dur: 0.10, gain: 0.16, type: 'triangle' });
    tone({ freq: 1560, at: 0.09, dur: 0.14, gain: 0.16, type: 'triangle' });
    noiseBurst({ dur: 0.2, gain: 0.14, freq: 1400, sweepTo: 500 });
  },
  hook() {
    noiseBurst({ dur: 0.16, gain: 0.16, freq: 2000, sweepTo: 700, q: 1.2 });
    tone({ freq: 220, freqEnd: 440, dur: 0.14, gain: 0.10, type: 'triangle' });
  },
  reelTick() {
    tone({ freq: 1900 + Math.random() * 500, dur: 0.03, gain: 0.025, type: 'square' });
  },
  surge() {
    noiseBurst({ dur: 0.35, gain: 0.13, freq: 700, sweepTo: 1600, q: 1.0 });
  },
  lineBreak() {
    tone({ freq: 1400, freqEnd: 180, dur: 0.3, gain: 0.18, type: 'sawtooth' });
    noiseBurst({ dur: 0.3, gain: 0.18, freq: 900, sweepTo: 240 });
  },
  escape() {
    tone({ freq: 520, freqEnd: 260, dur: 0.35, gain: 0.10, type: 'triangle' });
    noiseBurst({ at: 0.05, dur: 0.25, gain: 0.10, freq: 1000, sweepTo: 400 });
  },
  catchCommon() {
    [523, 659, 784].forEach((f, i) => tone({ freq: f, at: i * 0.09, dur: 0.22, gain: 0.13, type: 'triangle' }));
    noiseBurst({ dur: 0.3, gain: 0.12, freq: 1200, sweepTo: 500 });
  },
  catchRare() {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      tone({ freq: f, at: i * 0.10, dur: 0.34, gain: 0.14, type: 'triangle' }));
    tone({ freq: 262, dur: 0.6, gain: 0.07 });
    noiseBurst({ dur: 0.4, gain: 0.12, freq: 1500, sweepTo: 600 });
  },
  catchLegendary() {
    [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) =>
      tone({ freq: f, at: i * 0.11, dur: 0.45, gain: 0.15, type: 'triangle' }));
    [131, 196, 262].forEach((f) => tone({ freq: f, dur: 0.9, gain: 0.06 }));
    noiseBurst({ at: 0.2, dur: 0.6, gain: 0.10, freq: 2400, sweepTo: 900, q: 1.6 });
  },
  coin() {
    tone({ freq: 1568, dur: 0.08, gain: 0.09, type: 'square' });
    tone({ freq: 2093, at: 0.07, dur: 0.16, gain: 0.09, type: 'square' });
  },
  uiClick() {
    tone({ freq: 840, dur: 0.06, gain: 0.06, type: 'triangle' });
  },
  nightEnd() {
    [659, 523, 440, 392].forEach((f, i) =>
      tone({ freq: f, at: i * 0.22, dur: 0.5, gain: 0.11, type: 'triangle' }));
  },
};

export function playSound(name) {
  const fn = SOUNDS[name];
  if (fn) {
    try { fn(); } catch { /* audio must never break the game */ }
  }
}
