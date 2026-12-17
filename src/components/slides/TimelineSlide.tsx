import { Maximize2, Sparkles } from 'lucide-react';
import type { TimelineItem } from '../../types/content';
import { OptimizedPhoto } from '../OptimizedPhoto';
import type { LightboxPhoto } from '../PhotoLightbox';

interface TimelineSlideProps {
  item: TimelineItem;
  index: number;
  total: number;
  isNearActive: boolean;
  onOpenPhoto?: (photo: LightboxPhoto) => void;
}

export function TimelineSlide({
  item,
  index,
  total,
  isNearActive,
  onOpenPhoto,
}: TimelineSlideProps) {
  const isDark = item.theme === 'dark';

  const openFullPhoto = () => {
    onOpenPhoto?.({
      filename: item.photo,
      title: item.title,
      subtitle: item.dateLabel,
    });
  };

  return (
    <section
      className={`story-slide flex flex-col justify-between px-5 pt-15 pb-18 ${
        isDark
          ? 'paper-grain-dark bg-[#171412] text-[#FAF6F0]'
          : 'paper-grain bg-[#FAF6F0] text-[#221D1A]'
      }`}
    >
      <div className="flex flex-1 flex-col justify-center">
        {/* Top meta row */}
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span
            className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
              isDark ? 'text-[#E68378]' : 'text-[#D1655B]'
            }`}
          >
            {item.monthTag}
          </span>
          <span
            className={`font-mono text-[10px] ${
              isDark ? 'text-white/45' : 'text-[#70645D]'
            }`}
          >
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
        </div>

        {item.monthStat && (
          <div
            className={`mb-2.5 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
              isDark
                ? 'bg-white/10 text-[#C79A5B]'
                : 'bg-[#F3E8D4] text-[#8E6530]'
            }`}
          >
            <Sparkles className="h-2.5 w-2.5" />
            <span>{item.monthStat}</span>
          </div>
        )}

        {/* Photo Card */}
        <div
          role="button"
          tabIndex={0}
          aria-label={`Abrir foto ${item.title} em tela cheia`}
          onClick={openFullPhoto}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openFullPhoto();
            }
          }}
          className={`group relative aspect-[4/4.4] max-h-[48dvh] w-full cursor-zoom-in overflow-hidden rounded-[26px] border shadow-sm select-none ${
            isDark
              ? 'border-white/12 bg-[#221E1B]'
              : 'border-[#221D1A]/8 bg-white'
          }`}
        >
          <OptimizedPhoto
            filename={item.photo}
            alt={item.title}
            focalPoint={item.focalPoint ?? 'center'}
            className="h-full w-full transition-transform duration-500 group-hover:scale-[1.01]"
            priority={isNearActive}
          />

          {/* Date pill */}
          <div className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] text-white backdrop-blur-md">
            {item.dateLabel}
          </div>

          {/* Fullscreen indicator */}
          <div className="pointer-events-none absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-md transition group-hover:bg-black/65">
            <Maximize2 className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* Title & Caption */}
        <div className="mt-3.5 px-1">
          <h3 className="font-serif text-[1.45rem] font-medium leading-snug">
            {item.title}
          </h3>
          <p
            className={`mt-1 text-[13.5px] leading-relaxed ${
              isDark ? 'text-white/75' : 'text-[#70645D]'
            }`}
          >
            {item.caption}
          </p>
        </div>
      </div>
    </section>
  );
}
