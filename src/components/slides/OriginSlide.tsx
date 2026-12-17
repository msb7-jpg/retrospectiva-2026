import { motion } from 'framer-motion';
import { CalendarHeart, ChevronDown, Maximize2 } from 'lucide-react';
import type { SiteConfig } from '../../types/content';
import { OptimizedPhoto } from '../OptimizedPhoto';
import type { LightboxPhoto } from '../PhotoLightbox';

interface OriginSlideProps {
  origin: SiteConfig['origin'];
  isActive: boolean;
  onNext: () => void;
  onOpenPhoto?: (photo: LightboxPhoto) => void;
}

export function OriginSlide({ origin, isActive, onNext, onOpenPhoto }: OriginSlideProps) {
  const openFullPhoto = () => {
    onOpenPhoto?.({
      filename: origin.familyPhoto,
      title: origin.familyCaption,
      subtitle: origin.dateBadge,
    });
  };

  return (
    <section className="story-slide paper-grain flex flex-col justify-between bg-[#FAF6F0] px-6 pt-16 pb-20 text-[#221D1A]">
      <motion.div
        initial={false}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0.4, y: 14 }}
        transition={{ duration: 0.55 }}
        className="flex flex-1 flex-col justify-center"
      >
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#F3DFDC] px-3 py-1 text-[11px] font-medium text-[#D1655B]">
          <CalendarHeart className="h-3.5 w-3.5" />
          <span>{origin.dateBadge}</span>
        </div>

        <h2 className="mt-3 font-serif text-3xl font-medium leading-tight">
          {origin.headline}
        </h2>

        <p className="mt-3 text-[14.5px] leading-relaxed text-[#70645D]">
          {origin.story}
        </p>

        {/* Polaroid style card */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Abrir foto da família em tela cheia"
          onClick={openFullPhoto}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openFullPhoto();
            }
          }}
          className="group mt-5 cursor-zoom-in rounded-[22px] border border-[#221D1A]/8 bg-white p-3 shadow-sm"
        >
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl">
            <OptimizedPhoto
              filename={origin.familyPhoto}
              alt={origin.familyCaption}
              className="h-full w-full"
              priority
            />
            <div className="pointer-events-none absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-md transition group-hover:bg-black/65">
              <Maximize2 className="h-3.5 w-3.5" />
            </div>
          </div>
          <p className="mt-2.5 text-center font-serif text-xs italic text-[#70645D]">
            {origin.familyCaption}
          </p>
        </div>
      </motion.div>

      <button
        type="button"
        onClick={onNext}
        className="mx-auto inline-flex items-center gap-1.5 text-xs font-medium text-[#70645D] transition hover:text-[#221D1A]"
      >
        <span>Deslize para continuar</span>
        <ChevronDown className="h-4 w-4 animate-bounce" />
      </button>
    </section>
  );
}
