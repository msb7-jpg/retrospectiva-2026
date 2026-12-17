import { AnimatePresence, motion } from 'framer-motion';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { audioEngine, type AudioState } from '../lib/audioEngine';
import type { MusicTrack, ThemeMode } from '../types/content';

interface MusicPillProps {
  theme: ThemeMode;
  dimmed?: boolean;
  pendingTrack?: MusicTrack | null;
  onUnlockAudio?: () => void;
}

export function MusicPill({
  theme,
  dimmed = false,
  pendingTrack = null,
  onUnlockAudio,
}: MusicPillProps) {
  const [audioState, setAudioState] = useState<AudioState>(() => audioEngine.getState());

  useEffect(() => {
    return audioEngine.subscribe(setAudioState);
  }, []);

  const isDark = theme === 'dark';

  // When reloaded directly into a slide > 0 before audio gesture
  if (!audioState.unlocked) {
    if (!pendingTrack || !onUnlockAudio) return null;

    return (
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] z-30 flex justify-center px-4 transition-all duration-500 ${
          dimmed ? 'opacity-25 grayscale' : 'opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={onUnlockAudio}
          aria-label={`Tocar música ${pendingTrack.title}`}
          className={`pointer-events-auto flex max-w-[92%] items-center gap-2 rounded-full border px-3.5 py-1.5 shadow-sm backdrop-blur-md transition active:scale-95 ${
            isDark
              ? 'border-white/15 bg-[#221E1B]/85 text-[#FAF6F0]'
              : 'border-[#221D1A]/10 bg-[#FAF6F0]/90 text-[#221D1A]'
          }`}
        >
          <Play className="h-3 w-3 fill-current text-[#D1655B]" />
          <span className="truncate text-xs font-semibold">
            Toque para ouvir · {pendingTrack.title}
          </span>
        </button>
      </div>
    );
  }

  if (!audioState.currentTrack) {
    return null;
  }

  const active = audioState.playing && !audioState.muted;

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] z-30 flex justify-center px-4 transition-all duration-500 ${
        dimmed ? 'opacity-25 grayscale' : 'opacity-100'
      }`}
    >
      <button
        type="button"
        onClick={() => audioEngine.toggleMute()}
        aria-label={audioState.muted ? 'Ativar música' : 'Silenciar música'}
        className={`pointer-events-auto flex max-w-[92%] items-center gap-2.5 rounded-full border px-3.5 py-1.5 shadow-sm backdrop-blur-md transition-colors ${
          isDark
            ? 'border-white/15 bg-[#221E1B]/80 text-[#FAF6F0]'
            : 'border-[#221D1A]/10 bg-[#FAF6F0]/85 text-[#221D1A]'
        }`}
      >
        {/* Minimalist equalizer bars */}
        <div className="flex h-3.5 items-end gap-[2px]">
          {[0, 1, 2].map((bar) => (
            <motion.span
              key={bar}
              className="w-[2.5px] rounded-full bg-[#D1655B]"
              animate={
                active
                  ? { height: ['35%', '100%', '45%', '85%', '35%'] }
                  : { height: '30%' }
              }
              transition={
                active
                  ? {
                      repeat: Infinity,
                      duration: 0.9 + bar * 0.22,
                      ease: 'easeInOut',
                    }
                  : { duration: 0.2 }
              }
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={audioState.currentTrack.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22 }}
            className="flex min-w-0 items-center gap-1.5 text-left"
          >
            <span className="truncate text-xs font-semibold">
              {audioState.currentTrack.title}
            </span>
            <span
              className={`truncate text-[11px] ${
                isDark ? 'text-white/55' : 'text-[#70645D]'
              }`}
            >
              · {audioState.currentTrack.artist}
            </span>
          </motion.div>
        </AnimatePresence>

        <span className="ml-1 shrink-0 opacity-75">
          {audioState.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </span>
      </button>
    </div>
  );
}
