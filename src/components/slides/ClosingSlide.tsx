import { motion } from 'framer-motion';
import { Heart, RotateCcw, Sparkles } from 'lucide-react';
import type { SiteConfig } from '../../types/content';

interface ClosingSlideProps {
  config: SiteConfig;
  isActive: boolean;
  onRestart: () => void;
  onJumpToQuiz: () => void;
}

export function ClosingSlide({
  config,
  isActive,
  onRestart,
  onJumpToQuiz,
}: ClosingSlideProps) {
  return (
    <section className="story-slide paper-grain flex flex-col justify-between bg-[#FAF6F0] px-6 pt-18 pb-22 text-[#221D1A]">
      <div className="pointer-events-none absolute -top-16 left-0 h-56 w-56 rounded-full bg-[#F3DFDC]/70 blur-3xl" />

      <motion.div
        initial={false}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0.4, y: 12 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 my-auto"
      >
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F3DFDC] px-3 py-1 text-[11px] font-medium text-[#D1655B]">
          <Heart className="h-3.5 w-3.5 fill-current" />
          <span>{config.closing.eyebrow}</span>
        </div>

        <h2 className="mt-4 font-serif text-[2rem] font-medium leading-[1.12]">
          {config.closing.title}
        </h2>

        <div className="mt-5 space-y-3.5 text-[14.5px] leading-relaxed text-[#70645D]">
          {config.closing.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        <p className="mt-6 font-serif text-lg italic text-[#D1655B]">
          {config.closing.signature}
        </p>
      </motion.div>

      <div className="relative z-10 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onRestart}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#221D1A] py-3.5 text-sm font-semibold text-[#FAF6F0] shadow-sm transition active:scale-[0.98]"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Recomeçar do início</span>
        </button>

        <button
          type="button"
          onClick={onJumpToQuiz}
          className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#221D1A]/12 bg-white/75 py-2.5 text-xs font-medium text-[#70645D]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#D1655B]" />
          <span>Ir para o Quiz novamente</span>
        </button>
      </div>
    </section>
  );
}
