import type { MusicTrack, SynthMood } from '../types/content';
import { getAudioUrl } from './media';

export interface AudioState {
  unlocked: boolean;
  muted: boolean;
  playing: boolean;
  currentTrack: MusicTrack | null;
  isSynthFallback: boolean;
}

type Listener = (state: AudioState) => void;

const MOOD_CHORDS: Record<SynthMood, number[][]> = {
  nostalgic: [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 349.23], // Fmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
  ],
  upbeat: [
    [293.66, 369.99, 440.0, 523.25],
    [246.94, 293.66, 369.99, 440.0],
    [196.0, 246.94, 293.66, 369.99],
    [220.0, 277.18, 329.63, 440.0],
  ],
  warm: [
    [246.94, 311.13, 369.99, 440.0],
    [220.0, 277.18, 329.63, 415.3],
    [196.0, 246.94, 293.66, 369.99],
    [174.61, 220.0, 261.63, 329.63],
  ],
  romantic: [
    [261.63, 329.63, 392.0, 493.88],
    [246.94, 293.66, 392.0, 440.0],
    [220.0, 261.63, 329.63, 440.0],
    [174.61, 220.0, 261.63, 329.63],
  ],
  playful: [
    [329.63, 392.0, 493.88, 587.33],
    [293.66, 349.23, 440.0, 523.25],
    [261.63, 329.63, 392.0, 493.88],
    [293.66, 392.0, 440.0, 523.25],
  ],
  dreamy: [
    [220.0, 277.18, 329.63, 415.3],
    [196.0, 246.94, 311.13, 392.0],
    [174.61, 220.0, 277.18, 349.23],
    [196.0, 261.63, 329.63, 440.0],
  ],
};

const CROSSFADE_DURATION_MS = 4500;
const MASTER_MUSIC_GAIN = 0.85;
const SYNTH_BASE_GAIN = 0.075;
const DECK_COUNT = 3;

class AudioEngine {
  private tracks = new Map<string, MusicTrack>();
  private listeners = new Set<Listener>();
  private state: AudioState = {
    unlocked: false,
    muted: false,
    playing: false,
    currentTrack: null,
    isSynthFallback: true,
  };

  private decks: HTMLAudioElement[] = [];
  private deckGains: GainNode[] = [];
  private deckLevels: number[] = Array(DECK_COUNT).fill(0);
  private activeDeckIdx = 0;

  private fadeRafId: number | null = null;
  private loopTimerId: number | null = null;
  private pendingCancelWait: (() => void) | null = null;
  private preloadedUrls = new Set<string>();
  private preloadAudio: HTMLAudioElement | null = null;

  private audioCtx: AudioContext | null = null;
  private musicMasterGain: GainNode | null = null;
  private webAudioRouted = false;

  private synthMasterGain: GainNode | null = null;
  private synthStepTimer: number | null = null;
  private synthChordIndex = 0;
  private duckTimeoutId: number | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pauseForBackground();
        } else if (this.state.unlocked && !this.state.muted && this.state.currentTrack) {
          this.resumeFromBackground();
        }
      });
    }
  }

  configure(tracks: MusicTrack[]) {
    this.tracks.clear();
    for (const track of tracks) {
      this.tracks.set(track.id, track);
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): AudioState {
    return { ...this.state };
  }

  getTrack(trackId: string | undefined): MusicTrack | null {
    if (!trackId) return null;
    return this.tracks.get(trackId) ?? null;
  }

  private emit() {
    const snapshot = { ...this.state };
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
        this.musicMasterGain = this.audioCtx.createGain();
        this.musicMasterGain.gain.value = MASTER_MUSIC_GAIN;
        this.musicMasterGain.connect(this.audioCtx.destination);

        this.synthMasterGain = this.audioCtx.createGain();
        this.synthMasterGain.gain.value = 0;
        this.synthMasterGain.connect(this.audioCtx.destination);
      }
    }

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }

    return this.audioCtx;
  }

  private ensureDecks() {
    if (typeof window === 'undefined') return;
    if (this.decks.length === 0) {
      for (let i = 0; i < DECK_COUNT; i++) {
        const deck = new Audio();
        deck.preload = 'auto';
        deck.volume = 0;
        deck.setAttribute('playsinline', '');
        this.decks.push(deck);
      }
    }

    if (!this.webAudioRouted && this.audioCtx && this.musicMasterGain) {
      try {
        const gains: GainNode[] = [];
        for (const deck of this.decks) {
          const src = this.audioCtx.createMediaElementSource(deck);
          const gain = this.audioCtx.createGain();
          gain.gain.value = 0;
          src.connect(gain);
          gain.connect(this.musicMasterGain);
          deck.volume = 1;
          gains.push(gain);
        }
        this.deckGains = gains;
        this.webAudioRouted = true;
      } catch {
        // Fallback to native deck.volume if MediaElementSource cannot attach
        this.webAudioRouted = false;
      }
    }
  }

  private setDeckLevel(idx: number, level: number) {
    const clamped = Math.max(0, Math.min(1, level));
    this.deckLevels[idx] = clamped;

    const deck = this.decks[idx];
    if (!deck) return;

    if (this.webAudioRouted) {
      const gain = this.deckGains[idx];
      if (gain && this.audioCtx) {
        gain.gain.setValueAtTime(clamped, this.audioCtx.currentTime);
      }
      deck.volume = 1;
    } else {
      deck.volume = clamped * MASTER_MUSIC_GAIN;
    }
  }

  unlock(initialTrackId?: string) {
    this.ensureAudioContext();
    this.ensureDecks();

    for (const deck of this.decks) {
      if (!deck.src) {
        deck.muted = true;
        deck.muted = this.state.muted;
      }
    }

    this.state.unlocked = true;
    this.state.playing = !this.state.muted;
    this.emit();

    if (initialTrackId) {
      this.playTrack(initialTrackId);
    }
  }

  preloadTrack(trackId: string | undefined) {
    if (!trackId || typeof window === 'undefined') return;
    const track = this.tracks.get(trackId);
    const audioUrl = getAudioUrl(track?.file);
    if (!audioUrl || this.preloadedUrls.has(audioUrl)) return;

    this.preloadedUrls.add(audioUrl);
    if (!this.preloadAudio) {
      this.preloadAudio = new Audio();
      this.preloadAudio.preload = 'auto';
    }
    this.preloadAudio.src = audioUrl;
    this.preloadAudio.load();
  }

  playTrack(trackId: string | undefined) {
    if (!trackId) return;
    const track = this.tracks.get(trackId);
    if (!track) return;

    if (this.state.currentTrack?.id === track.id && (this.state.playing || !this.state.unlocked)) {
      return;
    }

    const audioUrl = getAudioUrl(track.file);
    this.state.currentTrack = track;
    this.state.isSynthFallback = !audioUrl;
    this.emit();

    if (!this.state.unlocked) return;

    if (audioUrl) {
      this.stopSynth();
      this.crossfadeToAudio(audioUrl, track);
    } else {
      this.stopHtmlDecks();
      this.startSynth(track.synthMood ?? 'warm');
    }
  }

  duck(durationMs = 650) {
    if (!this.audioCtx || this.state.muted) return;
    const now = this.audioCtx.currentTime;

    if (this.duckTimeoutId !== null) {
      window.clearTimeout(this.duckTimeoutId);
      this.duckTimeoutId = null;
    }

    if (this.musicMasterGain) {
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(0.28, now, 0.04);
    }

    if (this.synthMasterGain && this.state.isSynthFallback) {
      this.synthMasterGain.gain.cancelScheduledValues(now);
      this.synthMasterGain.gain.setTargetAtTime(SYNTH_BASE_GAIN * 0.35, now, 0.04);
    }

    this.duckTimeoutId = window.setTimeout(() => {
      if (!this.audioCtx || this.state.muted) return;
      const t = this.audioCtx.currentTime;
      if (this.musicMasterGain) {
        this.musicMasterGain.gain.cancelScheduledValues(t);
        this.musicMasterGain.gain.setTargetAtTime(MASTER_MUSIC_GAIN, t, 0.18);
      }
      if (this.synthMasterGain && this.state.isSynthFallback) {
        this.synthMasterGain.gain.cancelScheduledValues(t);
        this.synthMasterGain.gain.setTargetAtTime(SYNTH_BASE_GAIN, t, 0.18);
      }
      this.duckTimeoutId = null;
    }, durationMs);
  }

  toggleMute() {
    this.setMuted(!this.state.muted);
  }

  setMuted(muted: boolean) {
    this.state.muted = muted;
    this.state.playing = this.state.unlocked && !muted;

    for (const deck of this.decks) {
      deck.muted = muted;
    }

    if (this.audioCtx && this.synthMasterGain) {
      const now = this.audioCtx.currentTime;
      const target = muted || !this.state.isSynthFallback ? 0 : SYNTH_BASE_GAIN;
      this.synthMasterGain.gain.cancelScheduledValues(now);
      this.synthMasterGain.gain.setTargetAtTime(target, now, 0.15);
    }

    this.emit();
  }

  private pauseForBackground() {
    for (const deck of this.decks) {
      deck.pause();
    }
    if (this.audioCtx && this.synthMasterGain) {
      this.synthMasterGain.gain.setTargetAtTime(0, this.audioCtx.currentTime, 0.08);
    }
  }

  private resumeFromBackground() {
    const track = this.state.currentTrack;
    if (!track) return;
    const audioUrl = getAudioUrl(track.file);
    if (audioUrl) {
      const active = this.decks[this.activeDeckIdx];
      void active?.play().catch(() => {});
    } else if (this.audioCtx && this.synthMasterGain) {
      void this.audioCtx.resume();
      this.synthMasterGain.gain.setTargetAtTime(SYNTH_BASE_GAIN, this.audioCtx.currentTime, 0.25);
    }
  }

  private stopHtmlDecks() {
    if (this.pendingCancelWait) {
      this.pendingCancelWait();
      this.pendingCancelWait = null;
    }
    if (this.fadeRafId !== null) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    if (this.loopTimerId !== null) {
      window.clearInterval(this.loopTimerId);
      this.loopTimerId = null;
    }
    for (let i = 0; i < this.decks.length; i++) {
      this.decks[i].pause();
      this.setDeckLevel(i, 0);
    }
  }

  private crossfadeToAudio(url: string, track: MusicTrack) {
    this.ensureAudioContext();
    this.ensureDecks();
    if (this.decks.length < DECK_COUNT) return;

    if (this.pendingCancelWait) {
      this.pendingCancelWait();
      this.pendingCancelWait = null;
    }

    // Pick the inactive deck with the lowest current volume so an active fade stays intact
    const candidates = [0, 1, 2].filter((i) => i !== this.activeDeckIdx);
    let incomingIdx = candidates[0];
    if (this.deckLevels[candidates[1]] < this.deckLevels[incomingIdx]) {
      incomingIdx = candidates[1];
    }

    const incoming = this.decks[incomingIdx];
    this.activeDeckIdx = incomingIdx;

    const startTime = Math.max(0, track.startTime ?? 0);
    const endTime = track.endTime ?? null;
    const useNativeLoop = startTime === 0 && endTime === null;

    incoming.pause();
    incoming.src = url;
    incoming.loop = useNativeLoop;
    incoming.muted = this.state.muted;
    this.setDeckLevel(incomingIdx, 0);

    let started = false;
    let cancelled = false;
    let readyTimeoutId: number | null = null;

    const cleanupListeners = () => {
      incoming.removeEventListener('canplay', onReady);
      incoming.removeEventListener('loadeddata', onReady);
      if (readyTimeoutId !== null) {
        window.clearTimeout(readyTimeoutId);
        readyTimeoutId = null;
      }
    };

    this.pendingCancelWait = () => {
      cancelled = true;
      cleanupListeners();
    };

    const startCrossfade = () => {
      if (started || cancelled) return;
      started = true;
      cleanupListeners();
      this.pendingCancelWait = null;

      try {
        if (startTime > 0) {
          incoming.currentTime = startTime;
        }
      } catch {
        // Ignore seek errors before metadata settles
      }

      void incoming.play().catch(() => {});

      if (this.loopTimerId !== null) {
        window.clearInterval(this.loopTimerId);
        this.loopTimerId = null;
      }

      if (!useNativeLoop) {
        this.loopTimerId = window.setInterval(() => {
          const currentIdx = this.activeDeckIdx;
          const current = this.decks[currentIdx];
          if (!current || current.paused) return;

          const targetEnd =
            endTime !== null
              ? endTime
              : current.duration && Number.isFinite(current.duration)
                ? current.duration - 0.15
                : null;

          if (targetEnd !== null) {
            const remaining = targetEnd - current.currentTime;
            if (remaining <= 0) {
              current.currentTime = startTime;
              this.setDeckLevel(currentIdx, 1);
            } else if (remaining < 0.65 && this.fadeRafId === null) {
              this.setDeckLevel(currentIdx, Math.max(0.25, remaining / 0.65));
            }
          }
        }, 150);
      }

      if (this.fadeRafId !== null) {
        cancelAnimationFrame(this.fadeRafId);
      }

      const startPerf = performance.now();
      const startLevels = [...this.deckLevels];

      const step = (now: number) => {
        const t = Math.min(1, (now - startPerf) / CROSSFADE_DURATION_MS);
        // S-curved equal-power crossfade over 4.5s for long, smooth track overlap
        const s = t * t * (3 - 2 * t);
        const incomingGain = Math.sin(s * Math.PI * 0.5);
        const outgoingFactor = Math.cos(s * Math.PI * 0.5);

        for (let i = 0; i < this.decks.length; i++) {
          if (i === incomingIdx) {
            this.setDeckLevel(i, startLevels[i] + (1 - startLevels[i]) * incomingGain);
          } else {
            this.setDeckLevel(i, startLevels[i] * outgoingFactor);
          }
        }

        if (t < 1) {
          this.fadeRafId = requestAnimationFrame(step);
        } else {
          for (let i = 0; i < this.decks.length; i++) {
            if (i !== incomingIdx) {
              this.decks[i].pause();
              this.setDeckLevel(i, 0);
            }
          }
          this.fadeRafId = null;
        }
      };

      this.fadeRafId = requestAnimationFrame(step);
    };

    const onReady = () => startCrossfade();

    if (incoming.readyState >= 3) {
      startCrossfade();
    } else {
      incoming.addEventListener('canplay', onReady, { once: true });
      incoming.addEventListener('loadeddata', onReady, { once: true });
      readyTimeoutId = window.setTimeout(startCrossfade, 1500);
      incoming.load();
    }
  }

  private startSynth(mood: SynthMood) {
    if (!this.audioCtx || !this.synthMasterGain) return;
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }

    if (this.synthStepTimer !== null) {
      window.clearInterval(this.synthStepTimer);
      this.synthStepTimer = null;
    }

    const chords = MOOD_CHORDS[mood] ?? MOOD_CHORDS.warm;
    const targetGain = this.state.muted ? 0 : SYNTH_BASE_GAIN;
    const now = this.audioCtx.currentTime;
    this.synthMasterGain.gain.cancelScheduledValues(now);
    this.synthMasterGain.gain.setTargetAtTime(targetGain, now, 0.35);

    const playChord = () => {
      if (!this.audioCtx || !this.synthMasterGain || this.state.muted) return;
      const chord = chords[this.synthChordIndex % chords.length];
      this.synthChordIndex += 1;

      const t0 = this.audioCtx.currentTime;
      chord.forEach((freq, idx) => {
        if (!this.audioCtx || !this.synthMasterGain) return;
        const osc = this.audioCtx.createOscillator();
        const filter = this.audioCtx.createBiquadFilter();
        const env = this.audioCtx.createGain();

        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;

        filter.type = 'lowpass';
        filter.frequency.value = 950;

        const noteStart = t0 + idx * 0.08;
        env.gain.setValueAtTime(0.0001, noteStart);
        env.gain.linearRampToValueAtTime(0.22 / chord.length, noteStart + 0.35);
        env.gain.exponentialRampToValueAtTime(0.0001, noteStart + 3.1);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.synthMasterGain);

        osc.start(noteStart);
        osc.stop(noteStart + 3.2);
      });
    };

    playChord();
    this.synthStepTimer = window.setInterval(playChord, 2800);
  }

  private stopSynth() {
    if (this.synthStepTimer !== null) {
      window.clearInterval(this.synthStepTimer);
      this.synthStepTimer = null;
    }
    if (this.audioCtx && this.synthMasterGain) {
      this.synthMasterGain.gain.setTargetAtTime(0, this.audioCtx.currentTime, 0.25);
    }
  }
}

export const audioEngine = new AudioEngine();
