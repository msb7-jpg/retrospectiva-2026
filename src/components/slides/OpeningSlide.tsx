import { motion } from 'framer-motion';
import { ArrowDown, Headphones, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SiteConfig } from '../../types/content';

interface OpeningSlideProps {
  config: SiteConfig;
  onStart: () => void;
}

function getTimeTogether(anniversaryIso: string) {
  const start = new Date(`${anniversaryIso}T00:00:00`);
  const now = new Date();
  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.max(
    0,
    Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  );

  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();

  return { years, months, days, totalDays, hours, minutes, seconds };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function OpeningSlide({ config, onStart }: OpeningSlideProps) {
  const [elapsed, setElapsed] = useState(() => getTimeTogether(config.anniversaryDate));

  useEffect(() => {
    setElapsed(getTimeTogether(config.anniversaryDate));
    const timer = window.setInterval(() => {
      setElapsed(getTimeTogether(config.anniversaryDate));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.anniversaryDate]);

  return (
    <section className="story-slide paper-grain flex flex-col justify-between bg-[#FAF6F0] px-6 pt-16 pb-10 text-[#221D1A]">
      {/* Subtle decorative warm blobs */}
      <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#F3DFDC]/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-[#F3E8D4]/80 blur-3xl" />

      <div className="relative z-10 flex items-center justify-between pt-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#70645D]">
          {config.opening.eyebrow}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#F3DFDC] px-2.5 py-1 text-[11px] font-medium text-[#D1655B]">
          <Sparkles className="h-3 w-3" />
          {config.coupleNames}
        </span>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 my-auto"
      >
        <p className="font-serif text-lg italic text-[#D1655B]">
          “{config.opening.subtitle}”
        </p>

        <h1 className="mt-3 font-serif text-[2.5rem] font-medium leading-[1.05] tracking-tight text-[#221D1A]">
          {config.opening.title}
        </h1>

        <p className="mt-4 max-w-[32ch] text-[15px] leading-relaxed text-[#70645D]">
          {config.opening.description}
        </p>

        {/* Live counter since 18/04/2023 */}
        <div className="mt-6 rounded-2xl border border-[#221D1A]/8 bg-white/75 p-4 shadow-xs backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#70645D]">
              Juntos desde 18/04/2023
            </span>
            <span className="font-mono text-[11px] font-medium text-[#D1655B]">
              {elapsed.totalDays.toLocaleString('pt-BR')} dias
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#FAF6F0] py-2">
              <div className="font-serif text-2xl font-medium">{elapsed.years}</div>
              <div className="text-[11px] text-[#70645D]">anos</div>
            </div>
            <div className="rounded-xl bg-[#FAF6F0] py-2">
              <div className="font-serif text-2xl font-medium">{elapsed.months}</div>
              <div className="text-[11px] text-[#70645D]">meses</div>
            </div>
            <div className="rounded-xl bg-[#FAF6F0] py-2">
              <div className="font-serif text-2xl font-medium">{elapsed.days}</div>
              <div className="text-[11px] text-[#70645D]">dias</div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#221D1A]/8 pt-2.5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#D1655B]" />
              <span className="font-mono text-xs font-medium text-[#221D1A]">
                {pad2(elapsed.hours)}h : {pad2(elapsed.minutes)}m : {pad2(elapsed.seconds)}s
              </span>
            </div>
            <span className="font-serif text-[11px] italic text-[#70645D]">
              e nossa história continua...
            </span>
          </div>
        </div>
      </motion.div>

      <div className="relative z-10 flex flex-col items-center gap-3 pb-4">
        <button
          type="button"
          onClick={onStart}
          className="flex w-full items-center justify-center gap-2.5 rounded-full bg-[#221D1A] px-6 py-4 text-sm font-semibold text-[#FAF6F0] shadow-md transition active:scale-[0.98]"
        >
          <span>{config.opening.ctaLabel}</span>
          <ArrowDown className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 text-xs text-[#70645D]">
          <Headphones className="h-3.5 w-3.5 text-[#D1655B]" />
          <span>{config.opening.soundHint}</span>
        </div>
      </div>
    </section>
  );
}
