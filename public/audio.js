let audioCtx = null;
let soundEnabled = true;

const STORAGE_KEY = 'splendor_sound_v1';

try {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  if (saved === '0') soundEnabled = false;
} catch {
  // Ignore storage errors in restricted contexts
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, soundEnabled ? '1' : '0');
    }
  } catch {
    // Ignore
  }
}

function getCtx() {
  if (!soundEnabled || typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playGemClick() {
  tone(880, 0.09, 'triangle', 0.07, 0);
  tone(1320, 0.07, 'sine', 0.04, 0.02);
}

export function playTakeGems() {
  tone(660, 0.11, 'triangle', 0.07, 0);
  tone(880, 0.11, 'triangle', 0.07, 0.06);
  tone(1100, 0.13, 'sine', 0.06, 0.12);
}

export function playBuyCard() {
  tone(523.25, 0.14, 'triangle', 0.08, 0);
  tone(659.25, 0.14, 'triangle', 0.08, 0.07);
  tone(783.99, 0.22, 'sine', 0.08, 0.14);
}

export function playReserveCard() {
  tone(440, 0.12, 'sine', 0.07, 0);
  tone(587.33, 0.16, 'triangle', 0.07, 0.08);
}

export function playNobleVisit() {
  tone(523.25, 0.18, 'triangle', 0.09, 0);
  tone(659.25, 0.18, 'triangle', 0.09, 0.09);
  tone(783.99, 0.18, 'triangle', 0.09, 0.18);
  tone(1046.5, 0.36, 'sine', 0.1, 0.27);
}

export function playVictory(won) {
  if (won) {
    tone(523.25, 0.2, 'triangle', 0.1, 0);
    tone(659.25, 0.2, 'triangle', 0.1, 0.1);
    tone(783.99, 0.2, 'triangle', 0.1, 0.2);
    tone(1046.5, 0.45, 'sine', 0.11, 0.3);
  } else {
    tone(392.0, 0.22, 'triangle', 0.08, 0);
    tone(349.23, 0.22, 'triangle', 0.08, 0.14);
    tone(293.66, 0.38, 'sine', 0.08, 0.28);
  }
}
