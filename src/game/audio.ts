// Web Audio API - Ambient music & sound effects
let audioCtx: AudioContext | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicPlaying = false;
let muted = false;

export function toggleMute() {
  muted = !muted;
  if (musicGain) musicGain.gain.value = muted ? 0 : 0.12;
  if (sfxGain) sfxGain.gain.value = muted ? 0 : 0.35;
  return muted;
}

export function isMuted() { return muted; }
let oscillators: OscillatorNode[] = [];

function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    musicGain = audioCtx.createGain();
    musicGain.gain.value = 0.12;
    musicGain.connect(audioCtx.destination);
    sfxGain = audioCtx.createGain();
    sfxGain.gain.value = 0.35;
    sfxGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return { ctx: audioCtx, mg: musicGain!, sg: sfxGain! };
}

// --- Ambient Space Music ---
export function startMusic() {
  if (musicPlaying) return;
  const { ctx, mg } = ensureAudio();
  musicPlaying = true;

  // Deep bass drone
  const bass = ctx.createOscillator();
  bass.type = 'sine';
  bass.frequency.value = 55;
  const bassGain = ctx.createGain();
  bassGain.gain.value = 0.15;
  bass.connect(bassGain);
  bassGain.connect(mg);
  bass.start();

  // Sub harmonic
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.value = 36.7;
  const subGain = ctx.createGain();
  subGain.gain.value = 0.1;
  sub.connect(subGain);
  subGain.connect(mg);
  sub.start();

  // Ethereal pad
  const pad = ctx.createOscillator();
  pad.type = 'triangle';
  pad.frequency.value = 220;
  const padGain = ctx.createGain();
  padGain.gain.value = 0.04;
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  padFilter.frequency.value = 400;
  pad.connect(padFilter);
  padFilter.connect(padGain);
  padGain.connect(mg);
  pad.start();

  // High shimmer
  const shimmer = ctx.createOscillator();
  shimmer.type = 'sine';
  shimmer.frequency.value = 880;
  const shimGain = ctx.createGain();
  shimGain.gain.value = 0.015;
  const shimFilter = ctx.createBiquadFilter();
  shimFilter.type = 'bandpass';
  shimFilter.frequency.value = 900;
  shimFilter.Q.value = 5;
  shimmer.connect(shimFilter);
  shimFilter.connect(shimGain);
  shimGain.connect(mg);
  shimmer.start();

  // LFO for pad
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.08;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.03;
  lfo.connect(lfoGain);
  lfoGain.connect(padGain.gain);
  lfo.start();

  // Second LFO for shimmer
  const lfo2 = ctx.createOscillator();
  lfo2.type = 'sine';
  lfo2.frequency.value = 0.15;
  const lfo2Gain = ctx.createGain();
  lfo2Gain.gain.value = 0.01;
  lfo2.connect(lfo2Gain);
  lfo2Gain.connect(shimGain.gain);
  lfo2.start();

  oscillators = [bass, sub, pad, shimmer, lfo, lfo2];
}

export function stopMusic() {
  musicPlaying = false;
  oscillators.forEach(o => { try { o.stop(); } catch(e){} });
  oscillators = [];
}

export function setMusicVolume(vol: number) {
  if (musicGain) musicGain.gain.value = vol;
}

// --- Sound Effects ---
function playTone(freq: number, duration: number, type: OscillatorType = 'sine', vol = 0.3) {
  const { ctx, sg } = ensureAudio();
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(sg);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

function playNoise(duration: number, vol = 0.3) {
  const { ctx, sg } = ensureAudio();
  const bufferSize = ctx.sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 800;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(sg);
  source.start();
}

export function playThrust() {
  const { ctx, sg } = ensureAudio();
  const bufferSize = ctx.sampleRate * 0.08;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = 0.06;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 600;
  filter.Q.value = 2;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(sg);
  source.start();
}

export function playLand() {
  playTone(440, 0.15, 'sine', 0.3);
  setTimeout(() => playTone(554, 0.15, 'sine', 0.3), 100);
  setTimeout(() => playTone(659, 0.3, 'sine', 0.3), 200);
}

export function playCrash() {
  playNoise(0.6, 0.5);
  playTone(80, 0.4, 'sawtooth', 0.3);
  setTimeout(() => playTone(60, 0.3, 'square', 0.2), 100);
}

export function playExplosion() {
  playNoise(0.8, 0.4);
  playTone(50, 0.5, 'sawtooth', 0.25);
  playTone(40, 0.6, 'square', 0.15);
}

export function playLevelUp() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => {
    setTimeout(() => playTone(n, 0.2, 'sine', 0.25), i * 120);
  });
}

export function playSelect() {
  playTone(800, 0.08, 'square', 0.1);
}

export function playWind() {
  const { ctx, sg } = ensureAudio();
  const bufferSize = ctx.sampleRate * 0.3;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = 0.08;
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 300;
  filter.Q.value = 3;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(sg);
  source.start();
}

export function playWarning() {
  playTone(1000, 0.1, 'square', 0.15);
  setTimeout(() => playTone(1000, 0.1, 'square', 0.15), 150);
}
