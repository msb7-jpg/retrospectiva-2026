import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { getPhotoAsset } from '../lib/media';

export interface LightboxPhoto {
  filename: string;
  title: string;
  subtitle?: string;
}

interface PhotoLightboxProps {
  photo: LightboxPhoto | null;
  onClose: () => void;
}

export function PhotoLightbox({ photo, onClose }: PhotoLightboxProps) {
  useEffect(() => {
    if (!photo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, onClose]);

  const asset = photo ? getPhotoAsset(photo.filename) : null;

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 500) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {photo && (
        <motion.div
          key={photo.filename}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#171412]/95 px-4 py-6 backdrop-blur-md"
        >
          <button
            type="button"
            aria-label="Fechar foto em tela cheia"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="absolute top-[max(16px,env(safe-area-inset-top))] right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-[#FAF6F0] backdrop-blur-md transition hover:bg-white/20 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>

          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.4}
            onDragEnd={handleDragEnd}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82dvh] max-w-[94vw] flex-col items-center justify-center touch-pan-x"
          >
            {asset ? (
              <img
                src={asset.url}
                alt={photo.title}
                className="max-h-[76dvh] max-w-[92vw] rounded-2xl object-contain shadow-2xl select-none"
              />
            ) : (
              <div className="rounded-2xl bg-[#221E1B] px-6 py-10 text-sm text-white/70">
                Foto não encontrada ({photo.filename})
              </div>
            )}
          </motion.div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-4 max-w-[90vw] text-center text-[#FAF6F0]"
          >
            {photo.subtitle && (
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C79A5B]">
                {photo.subtitle}
              </p>
            )}
            <p className="mt-0.5 font-serif text-base text-white/95">{photo.title}</p>
            <p className="mt-1 font-mono text-[10px] text-white/45">
              Arraste para baixo ou toque fora para fechar
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
