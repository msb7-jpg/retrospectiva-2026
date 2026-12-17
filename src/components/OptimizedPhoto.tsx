import { useEffect, useRef, useState } from 'react';
import { getPhotoAsset } from '../lib/media';

interface OptimizedPhotoProps {
  filename: string;
  alt: string;
  className?: string;
  focalPoint?: 'center' | 'top' | 'bottom';
  grayscale?: boolean;
  priority?: boolean;
}

const OBJECT_POS: Record<'center' | 'top' | 'bottom', string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
};

export function OptimizedPhoto({
  filename,
  alt,
  className = '',
  focalPoint = 'center',
  grayscale = false,
  priority = false,
}: OptimizedPhotoProps) {
  const asset = getPhotoAsset(filename);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [asset?.url]);

  if (!asset) {
    return (
      <div
        className={`flex items-center justify-center bg-[#E7DED3] text-xs text-[#70645D] ${className}`}
      >
        Foto não encontrada ({filename})
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#E7DED3] ${className}`}
      style={{
        backgroundImage: `url("${asset.lqip}")`,
        backgroundSize: 'cover',
        backgroundPosition: focalPoint,
      }}
    >
      <img
        ref={imgRef}
        src={asset.url}
        alt={alt}
        width={asset.width}
        height={asset.height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        style={{
          filter: grayscale ? 'grayscale(100%) contrast(1.08)' : 'grayscale(0%) contrast(1)',
          transition: 'filter 1.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.4s ease',
        }}
        className={`h-full w-full object-cover ${OBJECT_POS[focalPoint]} ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
