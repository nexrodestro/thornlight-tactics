// audio-synth.js — all sound is synthesised with WebAudio; no audio files.
// A soft plucked-string loop under battle, and one-shot cues per event.

let ctx = null;
let muted = false;
let musicTimer = null;

export function setMuted(value) {
  muted = value;
  if (muted) stopMusic();
  return muted;
}
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  select() { tone(660, 0.08, "triangle", 0.06); },
  move() { tone(330, 0.12, "triangle", 0.05, 440); },
  hit() { noiseBurst(0.14, 0.16); tone(160, 0.16, "square", 0.07, 90); },
  crit() { noiseBurst(0.2, 0.2); tone(880, 0.22, "sawtooth", 0.08, 220); },
  miss() { tone(520, 0.16, "sine", 0.06, 240); },
  heal() { tone(523, 0.2, "sine", 0.08); tone(784, 0.28, "sine", 0.08, null, 0.1); },
  fire() { noiseBurst(0.4, 0.18); tone(110, 0.4, "sawtooth", 0.06, 55); },
  death() { tone(392, 0.3, "triangle", 0.09, 130); },
  turn() { tone(440, 0.1, "triangle", 0.05); tone(587, 0.14, "triangle", 0.05, null, 0.08); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, "triangle", 0.1, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "triangle", 0.09, null, i * 0.16)); },
};

// Gentle D-major pentatonic plucks; starts on first user gesture only.
export function startMusic() {
  if (muted || musicTimer) return;
  const scale = [293.66, 329.63, 369.99, 440, 493.88, 587.33];
  let step = 0;
  musicTimer = setInterval(() => {
    if (muted || document.hidden) return;
    const note = scale[(step * 2 + Math.floor(step / 4)) % scale.length];
    tone(note, 0.7, "triangle", 0.028);
    if (step % 8 === 0) tone(146.83, 1.6, "sine", 0.04);
    step++;
  }, 620);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
