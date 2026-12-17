import { audioEngine } from './audioEngine';

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration permission errors
    }
  }
}

export function playCorrectSfx() {
  vibrate(25);
  if (audioEngine.getState().muted) return;

  const ctx = audioEngine.ensureAudioContext();
  if (!ctx) return;

  audioEngine.duck(600);
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.065;
    const osc = ctx.createOscillator();
    const oscHarmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    oscHarmonic.type = 'triangle';
    oscHarmonic.frequency.setValueAtTime(freq * 2, start);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);

    osc.connect(gain);
    oscHarmonic.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    oscHarmonic.start(start);
    osc.stop(start + 0.42);
    oscHarmonic.stop(start + 0.42);
  });
}

export function playWrongSfx() {
  vibrate([35, 45, 35]);
  if (audioEngine.getState().muted) return;

  const ctx = audioEngine.ensureAudioContext();
  if (!ctx) return;

  audioEngine.duck(650);
  const now = ctx.currentTime;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc1.type = 'sawtooth';
  osc2.type = 'sawtooth';

  osc1.frequency.setValueAtTime(158, now);
  osc1.frequency.linearRampToValueAtTime(132, now + 0.42);

  osc2.frequency.setValueAtTime(164, now);
  osc2.frequency.linearRampToValueAtTime(137, now + 0.42);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(750, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.14, now + 0.025);
  gain.gain.setValueAtTime(0.13, now + 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 0.48);
  osc2.stop(now + 0.48);
}

export function playCelebrationSfx() {
  vibrate([30, 40, 60]);
  if (audioEngine.getState().muted) return;

  const ctx = audioEngine.ensureAudioContext();
  if (!ctx) return;

  audioEngine.duck(950);
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.085;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (idx === notes.length - 1 ? 0.75 : 0.42));

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.8);
  });
}
