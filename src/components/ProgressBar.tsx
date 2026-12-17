import type { ThemeMode } from '../types/content';

interface ProgressBarProps {
  totalActs: number;
  currentAct: number;
  actProgress: number; // 0..1 within current act
  actLabel: string;
  theme: ThemeMode;
  dimmed?: boolean;
  onJumpToAct?: (actIndex: number) => void;
}

export function ProgressBar({
  totalActs,
  currentAct,
  actProgress,
  actLabel,
  theme,
  dimmed = false,
  onJumpToAct,
}: ProgressBarProps) {
  const isDark = theme === 'dark';

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 top-0 z-30 px-4 pt-[max(12px,env(safe-area-inset-top))] transition-all duration-500 ${
        dimmed ? 'opacity-25 grayscale' : 'opacity-100'
      }`}
    >
      <div className="pointer-events-auto flex items-center gap-1.5">
        {Array.from({ length: totalActs }).map((_, idx) => {
          const fill =
            idx < currentAct ? 1 : idx === currentAct ? Math.max(0.15, actProgress) : 0;

          return (
            <button
              key={idx}
              type="button"
              aria-label={`Ir para Ato ${idx + 1}`}
              onClick={() => onJumpToAct?.(idx)}
              className={`group relative h-1 flex-1 overflow-hidden rounded-full transition-colors ${
                isDark ? 'bg-white/20' : 'bg-[#221D1A]/15'
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isDark ? 'bg-[#FAF6F0]' : 'bg-[#D1655B]'
                }`}
                style={{ width: `${fill * 100}%` }}
              />
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <span
          className={`font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${
            isDark ? 'text-white/65' : 'text-[#70645D]'
          }`}
        >
          {actLabel}
        </span>
      </div>
    </div>
  );
}
