import { motion } from 'framer-motion';
import { Eye, HeartHandshake, MessageCircleHeart, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { WrappedCard } from '../../types/content';

interface WrappedSlideProps {
  card: WrappedCard;
  periodLabel: string;
  isActive: boolean;
  revealedSecret?: boolean;
  onRevealSecret?: () => void;
  nudgeKey?: number;
}

function useCountUp(target: number, isActive: boolean, durationMs = 1100) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!isActive) return;
    let raf = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, isActive, durationMs]);

  return value;
}

export function WrappedSlide({
  card,
  periodLabel,
  isActive,
  revealedSecret,
  onRevealSecret,
  nudgeKey = 0,
}: WrappedSlideProps) {
  const [localRevealed, setLocalRevealed] = useState(false);
  const [nudgeShake, setNudgeShake] = useState(false);

  const isPresence = card.kind === 'presence';
  const isRevealed = revealedSecret ?? localRevealed;
  const focusLocked = isPresence && !isRevealed;

  useEffect(() => {
    if (nudgeKey <= 0 || !focusLocked) return;
    setNudgeShake(true);
    const t = window.setTimeout(() => setNudgeShake(false), 450);
    return () => window.clearTimeout(t);
  }, [nudgeKey, focusLocked]);

  const handleToggleSecret = () => {
    if (onRevealSecret) {
      if (!isRevealed) {
        onRevealSecret();
      } else {
        setLocalRevealed((prev) => !prev);
      }
      return;
    }
    setLocalRevealed((prev) => !prev);
  };

  const bigNumTarget =
    card.kind === 'presence' || card.kind === 'volume' || card.kind === 'speed'
      ? card.bigNumber
      : 0;
  const animatedBig = useCountUp(bigNumTarget, isActive);

  return (
    <section className="story-slide paper-grain-dark flex flex-col justify-between bg-[#171412] px-6 pt-16 pb-20 text-[#FAF6F0]">
      <div
        className={`pointer-events-none absolute -top-24 right-0 h-60 w-60 rounded-full bg-[#D1655B]/15 blur-3xl transition-opacity duration-500 ${
          focusLocked ? 'opacity-25' : 'opacity-100'
        }`}
      />
      <div
        className={`pointer-events-none absolute -bottom-24 -left-10 h-60 w-60 rounded-full bg-[#C79A5B]/12 blur-3xl transition-opacity duration-500 ${
          focusLocked ? 'opacity-25' : 'opacity-100'
        }`}
      />

      <div className="relative z-10 flex flex-1 flex-col justify-center">
        <div
          className={`transition-all duration-500 ${
            focusLocked ? 'opacity-35 grayscale-[70%] saturate-50' : 'opacity-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E68378]">
              {card.eyebrow}
            </span>
            <span className="font-mono text-[10px] text-white/45">{periodLabel}</span>
          </div>

          <h2 className="mt-2 font-serif text-[1.85rem] font-medium leading-tight">
            {card.headline}
          </h2>
        </div>

        {card.kind === 'presence' && (
          <div className="mt-6 space-y-4">
            <div
              className={`rounded-3xl border border-white/10 bg-[#221E1B] p-6 transition-all duration-500 ${
                focusLocked ? 'opacity-35 grayscale-[70%] saturate-50' : 'opacity-100'
              }`}
            >
              <div className="font-serif text-6xl font-medium tracking-tight text-[#E68378]">
                {animatedBig}
                <span className="text-4xl">{card.bigSuffix}</span>
              </div>
              <p className="mt-2 text-sm text-white/80">{card.subStat}</p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/8 px-3 py-1.5 text-xs text-[#C79A5B]">
                <Zap className="h-3.5 w-3.5" />
                <span>{card.streak}</span>
              </div>
            </div>

            <motion.button
              type="button"
              onClick={handleToggleSecret}
              animate={nudgeShake ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }}
              transition={{ duration: 0.36 }}
              className={`relative z-20 w-full rounded-2xl border p-4 text-left transition-all active:scale-[0.99] ${
                focusLocked
                  ? 'border-[#E68378] bg-[#E68378]/18 ring-2 ring-[#E68378]/75 shadow-[0_0_28px_rgba(230,131,120,0.3)]'
                  : 'border-[#E68378]/35 bg-[#E68378]/10'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#E68378]">
                <span>{card.secretLabel}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {focusLocked && (
                    <span className="rounded-full bg-[#E68378] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#171412]">
                      Toque para continuar
                    </span>
                  )}
                  <Eye className="h-4 w-4" />
                </div>
              </div>
              {isRevealed ? (
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 text-xs leading-relaxed text-white/90"
                >
                  {card.secretReveal}
                </motion.p>
              ) : (
                <p className="mt-1.5 text-[11px] text-white/75">
                  Toque aqui para revelar e liberar o próximo slide
                </p>
              )}
            </motion.button>
          </div>
        )}

        {card.kind === 'volume' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-3xl border border-white/10 bg-[#221E1B] p-5">
              <div className="font-serif text-5xl font-medium tracking-tight text-[#FAF6F0]">
                {animatedBig.toLocaleString('pt-BR')}
              </div>
              <p className="mt-1.5 text-xs text-white/70">{card.subStat}</p>

              {/* Yas vs Guel proportion bar */}
              <div className="mt-5">
                <div className="mb-1.5 flex justify-between text-xs font-medium">
                  <span>
                    {card.split.yasLabel} ({card.split.yasPercent}%)
                  </span>
                  <span>
                    {card.split.guelLabel} ({card.split.guelPercent}%)
                  </span>
                </div>
                <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: isActive ? `${card.split.yasPercent}%` : 0 }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    className="bg-[#E68378]"
                  />
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: isActive ? `${card.split.guelPercent}%` : 0 }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    className="bg-[#C79A5B]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {card.mediaStats.map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-white/8 bg-white/5 px-4 py-3"
                >
                  <div className="font-mono text-lg font-medium text-[#FAF6F0]">
                    {m.value}
                  </div>
                  <div className="text-xs text-white/60">{m.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {card.kind === 'speed' && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-4 rounded-3xl border border-white/10 bg-[#221E1B] p-5">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-[#E68378]/50 bg-[#E68378]/12">
                <div className="font-serif text-4xl font-medium text-[#FAF6F0]">
                  {animatedBig}
                  <span className="text-xl text-[#E68378]">{card.bigSuffix}</span>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-white/80">{card.subStat}</p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-white/8 bg-white/4 p-4">
              {card.bars.map((bar) => (
                <div key={bar.label}>
                  <div className="flex justify-between text-xs">
                    <span className="text-white/85">{bar.label}</span>
                    <span className="font-mono text-[#C79A5B]">
                      {bar.percent}% · {bar.detail}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: isActive ? `${bar.percent}%` : 0 }}
                      transition={{ duration: 1, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-r from-[#D1655B] to-[#C79A5B]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="font-serif text-sm italic leading-relaxed text-white/75">
              “{card.quote}”
            </p>
          </div>
        )}

        {card.kind === 'trademarks' && (
          <div className="mt-4 space-y-3.5">
            <div className="flex items-center justify-between rounded-2xl border border-[#C79A5B]/35 bg-[#C79A5B]/12 px-4 py-3.5">
              <div>
                <div className="font-serif text-2xl font-medium text-[#FAF6F0]">
                  {card.signatureWord.word}
                </div>
                <div className="text-[11px] text-white/70">{card.signatureWord.note}</div>
              </div>
              <div className="font-mono text-lg font-medium text-[#C79A5B]">
                {card.signatureWord.count}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {card.affection.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-white/5 px-3 py-2 text-xs"
                >
                  <span className="text-white/85">{item.label}</span>
                  <span className="font-mono text-[#E68378]">{item.count}</span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-white/8 bg-[#221E1B] p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] text-white/60">
                <MessageCircleHeart className="h-3.5 w-3.5 text-[#E68378]" />
                <span>Top emojis do ano</span>
              </div>
              <div className="grid grid-cols-5 gap-1 text-center">
                {card.topEmojis.map((em) => (
                  <div key={em.emoji} className="rounded-xl bg-white/5 py-2">
                    <div className="text-xl">{em.emoji}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-white/65">
                      {em.count}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {card.kind === 'dna' && (
          <div className="mt-4 space-y-3.5">
            <div className="space-y-2.5 rounded-3xl border border-white/10 bg-[#221E1B] p-4">
              {card.topics.map((topic, idx) => {
                const pct = Math.round((topic.count / topic.max) * 100);
                return (
                  <div key={topic.label}>
                    <div className="flex justify-between text-xs">
                      <span className="text-white/90">{topic.label}</span>
                      <span className="font-mono text-white/55">{topic.count} msgs</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: isActive ? `${pct}%` : 0 }}
                        transition={{ duration: 0.8 + idx * 0.1, ease: 'easeOut' }}
                        className="h-full rounded-full bg-[#E68378]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-[#C79A5B]" />
              <p className="text-xs leading-relaxed text-white/80">{card.partnerNote}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
