// Emberwild — sound effects, synthesized with WebAudio. One job: make a
// short sound for each game event. No audio files, no network, and silence
// until the player first interacts (browsers require a gesture).
let ctx = null;
let muted = false;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = audio();
  if (!ac || ac.state === 'suspended') return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

function noiseBurst(dur, gain, lowpass) {
  if (muted) return;
  const ac = audio();
  if (!ac || ac.state === 'suspended') return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.15, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  } catch {
    // As above: never break the game for a sound.
  }
}

export const sfx = {
  gather() { noiseBurst(0.09, 0.2, 900); tone(180, 0.08, 'triangle', 0.1, 120); },
  pickup() { tone(660, 0.09, 'sine', 0.12, 990); },
  eat() { tone(420, 0.12, 'sine', 0.12, 620); tone(560, 0.1, 'sine', 0.08, 760); },
  build() { noiseBurst(0.16, 0.22, 700); tone(140, 0.16, 'triangle', 0.14, 90); },
  swing() { noiseBurst(0.07, 0.1, 2400); },
  hurt() { tone(160, 0.25, 'sawtooth', 0.16, 70); noiseBurst(0.15, 0.18, 500); },
  wolfDown() { tone(320, 0.3, 'sawtooth', 0.1, 90); },
  night() { tone(98, 1.4, 'sine', 0.1, 65); tone(147, 1.4, 'sine', 0.06, 98); },
  dawn() { tone(523, 0.3, 'sine', 0.1); tone(659, 0.3, 'sine', 0.1); tone(784, 0.45, 'sine', 0.1); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.12), i * 140)); },
};

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

// Unlock audio on the first gesture, so later sounds may play.
export function unlockAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}
