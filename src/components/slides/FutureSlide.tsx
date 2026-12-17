import { motion } from 'framer-motion';
import { Lock, Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FutureData } from '../../types/content';
import { OptimizedPhoto } from '../OptimizedPhoto';

interface FutureSlideProps {
  future: FutureData;
}

export function FutureSlide({ future }: FutureSlideProps) {
  const [peekingId, setPeekingId] = useState<string | null>(null);
  const pointerDownAtRef = useRef<number>(0);

  const handlePointerDown = (id: string) => {
    pointerDownAtRef.current = performance.now();
    setPeekingId(id);
  };

  const handlePointerUpOrCancel = (id: string) => {
    const heldMs = performance.now() - pointerDownAtRef.current;
    // Long press peeks while held and hides on release; quick tap toggles in click handler
    if (heldMs > 220) {
      setPeekingId((prev) => (prev === id ? null : prev));
    }
  };

  const handleClick = (id: string) => {
    const heldMs = performance.now() - pointerDownAtRef.current;
    if (heldMs <= 220) {
      setPeekingId((prev) => (prev === id ? null : id));
    }
  };

  return (
    <section className="story-slide paper-grain-dark flex flex-col justify-between bg-[#171412] px-5 pt-15 pb-18 text-[#FAF6F0]">
      <div className="pointer-events-none absolute top-12 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[#D1655B]/15 blur-3xl" />

      <div className="relative z-10 flex flex-1 flex-col justify-center">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C79A5B]">
          {future.eyebrow}
        </span>
        <h2 className="mt-1 font-serif text-[1.6rem] font-medium leading-tight">
          {future.title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-white/65">{future.subtitle}</p>

        <div className="mt-4 space-y-2.5">
          {future.chapters.map((chapter) => {
            const isPeeking = peekingId === chapter.id;

            return (
              <motion.div
                key={chapter.id}
                onPointerDown={() => handlePointerDown(chapter.id)}
                onPointerUp={() => handlePointerUpOrCancel(chapter.id)}
                onPointerCancel={() => setPeekingId(null)}
                onPointerLeave={() => {
                  const heldMs = performance.now() - pointerDownAtRef.current;
                  if (heldMs > 220) setPeekingId(null);
                }}
                onClick={() => handleClick(chapter.id)}
                whileTap={{ scale: 0.99 }}
                className="relative h-[132px] w-full cursor-pointer overflow-hidden rounded-[22px] border border-white/12 bg-[#221E1B] select-none sm:h-[140px]"
              >
                {/* Blurred backdrop: real photo if provided, dreamy gradient + silhouette otherwise */}
                <div
                  className="absolute inset-0 transition-all duration-700"
                  style={{
                    filter: isPeeking ? 'blur(4px)' : 'blur(11px)',
                    transform: isPeeking ? 'scale(1.03)' : 'scale(1.08)',
                  }}
                >
                  {chapter.photo ? (
                    <OptimizedPhoto
                      filename={chapter.photo}
                      alt={chapter.title}
                      className="h-full w-full"
                      priority
                    />
                  ) : (
                    <div
                      className="relative h-full w-full"
                      style={{
                        background: `radial-gradient(circle at 30% 30%, ${chapter.palette[0]}, ${chapter.palette[1]} 55%, ${chapter.palette[2]})`,
                      }}
                    >
                      <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-3 opacity-65">
                        <div className="h-24 w-14 rounded-t-full bg-[#171412]/45" />
                        <div className="h-28 w-14 rounded-t-full bg-[#171412]/55" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Frosted scrim + text */}
                <div className="relative z-10 flex h-full flex-col justify-between bg-gradient-to-t from-black/60 via-black/18 to-black/22 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[10px] text-white/90">
                      <Lock className="h-2.5 w-2.5" />
                      {chapter.yearLabel}
                    </span>
                    <Sparkles className="h-3.5 w-3.5 text-[#C79A5B]" />
                  </div>

                  <div>
                    <h3 className="font-serif text-lg font-medium text-white">
                      {chapter.title}
                    </h3>
                    <p
                      className={`mt-0.5 text-xs leading-snug transition-opacity duration-300 ${
                        isPeeking ? 'text-white/95 opacity-100' : 'text-white/75 opacity-85'
                      }`}
                    >
                      {isPeeking
                        ? chapter.whisperedNote
                        : 'Toque ou segure para espiar...'}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
