import manifest from '../generated/media-manifest.json';

export interface PhotoAsset {
  url: string;
  width: number;
  height: number;
  lqip: string;
}

interface MediaManifest {
  photos: Record<string, PhotoAsset>;
  audio: Record<string, { url: string; bytes: number }>;
}

const typedManifest = manifest as MediaManifest;

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function resolveAssetUrl(assetPath: string): string {
  return `${BASE}${assetPath.replace(/^\/+/, '')}`;
}

export function getPhotoAsset(filename: string | null | undefined): PhotoAsset | null {
  if (!filename) return null;
  const asset = typedManifest.photos[filename];
  if (!asset) return null;
  return {
    ...asset,
    url: resolveAssetUrl(asset.url),
  };
}

export function getAudioUrl(filename: string | null | undefined): string | null {
  if (!filename) return null;
  const entry = typedManifest.audio[filename];
  if (!entry) return null;
  return resolveAssetUrl(entry.url);
}
