import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  MapPin,
  Maximize2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { CinemaData } from '../../types/content';
import { OptimizedPhoto } from '../OptimizedPhoto';
import type { LightboxPhoto } from '../PhotoLightbox';

interface CinemaSlideProps {
  cinema: CinemaData;
  isActive: boolean;
  isNearActive: boolean;
  lightboxOpen: boolean;
  onOpenPhoto?: (photo: LightboxPhoto) => void;
}

export function CinemaSlide({
  cinema,
  isActive,
  isNearActive,
  lightboxOpen,
  onOpenPhoto,
}: CinemaSlideProps) {
  const movies = cinema.movies;
  const [activeMovieIdx, setActiveMovieIdx] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);

  const scrollToMovie = useCallback(
    (index: number) => {
      if (movies.length === 0) return;
      const clamped = Math.max(0, Math.min(movies.length - 1, index));
      const scroller = carouselRef.current;
      const card = cardRefs.current[clamped];
      if (scroller && card) {
        const targetLeft =
          card.offsetLeft - (scroller.clientWidth - card.offsetWidth) / 2;
        scroller.scrollTo({ left: targetLeft, behavior: 'smooth' });
      }
      setActiveMovieIdx(clamped);
    },
    [movies.length]
  );

  const handleScroll = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const scroller = carouselRef.current;
      if (!scroller) return;

      const center = scroller.scrollLeft + scroller.clientWidth / 2;
      let closestIdx = 0;
      let closestDist = Number.POSITIVE_INFINITY;

      cardRefs.current.forEach((card, idx) => {
        if (!card) return;
        const cardCenter = card.offsetLeft + card.offsetWidth / 2;
        const dist = Math.abs(cardCenter - center);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });

      setActiveMovieIdx(closestIdx);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isActive || lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollToMovie(activeMovieIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scrollToMovie(activeMovieIdx - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, lightboxOpen, activeMovieIdx, scrollToMovie]);

  const activeMovie = movies[activeMovieIdx] ?? movies[0];

  if (!activeMovie) {
    return null;
  }

  const carouselVars = {
    '--poster-h': 'min(42dvh, 320px)',
    '--poster-w': 'min(62vw, calc(min(42dvh, 320px) * 2 / 3))',
  } as CSSProperties;

  return (
    <section
      style={carouselVars}
      className="story-slide paper-grain-dark flex flex-col justify-between bg-[#171412] pt-15 pb-18 text-[#FAF6F0]"
    >
      <div className="pointer-events-none absolute top-14 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[#C79A5B]/14 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 right-0 h-56 w-56 rounded-full bg-[#D1655B]/12 blur-3xl" />

      <div className="relative z-10 flex flex-1 flex-col justify-center">
        {/* Header */}
        <div className="px-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C79A5B]">
              <Clapperboard className="h-3 w-3" />
              <span>{cinema.eyebrow}</span>
            </span>
            <span className="font-mono text-[10px] text-white/55">
              {String(activeMovieIdx + 1).padStart(2, '0')} /{' '}
              {String(movies.length).padStart(2, '0')}
            </span>
          </div>

          <h2 className="mt-1 font-serif text-[1.5rem] font-medium leading-tight">
            {cinema.title}
          </h2>
          <p className="mt-0.5 text-xs text-white/60">{cinema.subtitle}</p>
        </div>

        {/* Horizontal Poster Carousel */}
        <div
          ref={carouselRef}
          onScroll={handleScroll}
          aria-label="Carrossel de filmes assistidos em 2026"
          style={{ paddingInline: 'calc(50% - var(--poster-w) / 2)' }}
          className="no-scrollbar mt-3 flex items-center gap-3.5 overflow-x-auto overscroll-x-contain py-2 snap-x snap-mandatory touch-pan-x"
        >
          {movies.map((movie, idx) => {
            const isFocused = idx === activeMovieIdx;
            const subtitle = [movie.dateLabel, movie.timeLabel, movie.venue]
              .filter(Boolean)
              .join(' · ');

            return (
              <button
                key={movie.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                type="button"
                aria-label={
                  isFocused
                    ? `Abrir cartaz de ${movie.title} em tela cheia`
                    : `Centralizar ${movie.title}`
                }
                onClick={() => {
                  if (isFocused) {
                    onOpenPhoto?.({
                      filename: movie.poster,
                      title: movie.title,
                      subtitle,
                    });
                  } else {
                    scrollToMovie(idx);
                  }
                }}
                style={{
                  width: 'var(--poster-w)',
                  height: 'calc(var(--poster-w) * 1.5)',
                }}
                className={`group relative shrink-0 snap-center overflow-hidden rounded-[22px] border bg-[#221E1B] text-left transition-all duration-300 select-none ${
                  isFocused
                    ? 'scale-100 cursor-zoom-in border-[#C79A5B]/45 opacity-100 shadow-[0_18px_40px_rgba(0,0,0,0.65)]'
                    : 'scale-[0.91] cursor-pointer border-white/10 opacity-55 hover:opacity-75'
                }`}
              >
                <OptimizedPhoto
                  filename={movie.poster}
                  alt={`Cartaz do filme ${movie.title}`}
                  className="h-full w-full"
                  priority={isNearActive}
                />

                {/* Top date pill */}
                <div className="pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-black/65 px-2.5 py-0.5 font-mono text-[10px] text-[#FAF6F0] backdrop-blur-md">
                  {movie.dateLabel}
                </div>

                {/* Zoom hint on focused poster */}
                {isFocused && (
                  <div className="pointer-events-none absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white/90 backdrop-blur-md transition group-hover:bg-black/70">
                    <Maximize2 className="h-3.5 w-3.5" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Movie Ticket Stub */}
        <div className="mt-2 px-5">
          <div className="rounded-2xl border border-white/10 bg-[#221E1B]/90 px-4 py-3">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeMovie.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="line-clamp-2 font-serif text-[1.06rem] font-medium leading-snug text-[#FAF6F0] sm:text-[1.15rem]">
                    {activeMovie.title}
                  </h3>
                  {activeMovie.format && (
                    <span className="mt-0.5 shrink-0 rounded-full bg-white/8 px-2 py-0.5 font-mono text-[10px] text-[#E68378]">
                      {activeMovie.format}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#C79A5B]">
                    <Calendar className="h-3 w-3" />
                    <span>
                      {activeMovie.dateLabel}
                      {activeMovie.timeLabel ? ` · ${activeMovie.timeLabel}` : ''}
                    </span>
                  </span>
                  {activeMovie.venue && (
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-white/70">
                      <MapPin className="h-3 w-3 shrink-0 text-white/45" />
                      <span className="truncate">{activeMovie.venue}</span>
                    </span>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Carousel Navigation Controls */}
        <div className="mt-3 flex items-center justify-between gap-3 px-5">
          <button
            type="button"
            aria-label="Filme anterior"
            disabled={activeMovieIdx === 0}
            onClick={() => scrollToMovie(activeMovieIdx - 1)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/6 text-[#FAF6F0] transition hover:bg-white/12 active:scale-95 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div
            className="flex items-center justify-center gap-1"
            role="tablist"
            aria-label="Selecionar filme"
          >
            {movies.map((movie, idx) => {
              const isSelected = idx === activeMovieIdx;
              return (
                <button
                  key={movie.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`${movie.title} (${movie.dateLabel})`}
                  onClick={() => scrollToMovie(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    isSelected
                      ? 'w-5 bg-[#C79A5B]'
                      : 'w-1.5 bg-white/20 hover:bg-white/40'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Próximo filme"
            disabled={activeMovieIdx === movies.length - 1}
            onClick={() => scrollToMovie(activeMovieIdx + 1)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/6 text-[#FAF6F0] transition hover:bg-white/12 active:scale-95 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
