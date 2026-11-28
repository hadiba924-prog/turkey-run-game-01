// Gobble Dash — all sound is synthesized live with WebAudio.
// One clear job: tiny bleeps and jingles, no audio files, no network.
// Every call is safe before the first user gesture: the context is created
// lazily and any failure is swallowed, so headless screenshot runs stay quiet.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = !!value;
}
export function isMuted() {
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch (_) {
    return null;
  }
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (_) {
    /* sound is garnish; never break the game */
  }
}

function thud(vol = 0.25) {
  const ac = audio();
  if (!ac) return;
  try {
    const t0 = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.12);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
  } catch (_) {
    /* ignore */
  }
}

export const sfx = {
  // The turkey's own voice: three fast descending clucks.
  gobble() {
    tone(620, 0.07, 'square', 0.10, 0, 380);
    tone(560, 0.07, 'square', 0.10, 0.09, 340);
    tone(700, 0.10, 'square', 0.12, 0.18, 420);
  },
  jump() {
    tone(280, 0.16, 'sine', 0.14, 0, 640);
  },
  land() {
    thud(0.10);
  },
  pickup() {
    tone(880, 0.07, 'triangle', 0.14);
    tone(1318, 0.10, 'triangle', 0.14, 0.06);
  },
  drumstick() {
    tone(660, 0.08, 'triangle', 0.15);
    tone(880, 0.08, 'triangle', 0.15, 0.08);
    tone(1100, 0.14, 'triangle', 0.15, 0.16);
  },
  heart() {
    tone(523, 0.12, 'sine', 0.15);
    tone(784, 0.20, 'sine', 0.15, 0.11);
  },
  hit() {
    thud(0.30);
    tone(160, 0.25, 'sawtooth', 0.16, 0, 70);
  },
  spotted() {
    tone(980, 0.09, 'square', 0.09);
    tone(980, 0.09, 'square', 0.09, 0.12);
  },
  stage() {
    tone(523, 0.10, 'triangle', 0.14);
    tone(659, 0.10, 'triangle', 0.14, 0.10);
    tone(784, 0.18, 'triangle', 0.14, 0.20);
  },
  click() {
    tone(740, 0.05, 'square', 0.08);
  },
  caught() {
    tone(392, 0.22, 'sawtooth', 0.14, 0, 330);
    tone(311, 0.22, 'sawtooth', 0.14, 0.22, 262);
    tone(233, 0.45, 'sawtooth', 0.16, 0.44, 175);
  },
  escaped() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.15, i * 0.11));
  },
};
