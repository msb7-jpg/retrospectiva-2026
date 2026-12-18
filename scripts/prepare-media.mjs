import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.ogg', '.wav', '.aac']);

async function exists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

function toWebpFilename(originalName) {
  const parsed = path.parse(originalName);
  return `${parsed.name}.webp`;
}

export async function prepareMedia(options = {}) {
  const { quiet = false } = options;
  const rootDir = process.cwd();
  const contentDir = path.join(rootDir, 'content');
  const photosSrcDir = path.join(contentDir, 'photos');
  const audioSrcDir = path.join(contentDir, 'audio');
  const photosOutDir = path.join(rootDir, 'public', 'media', 'photos');
  const audioOutDir = path.join(rootDir, 'public', 'media', 'audio');
  const generatedDir = path.join(rootDir, 'src', 'generated');

  await Promise.all([
    fs.mkdir(photosSrcDir, { recursive: true }),
    fs.mkdir(audioSrcDir, { recursive: true }),
    fs.mkdir(photosOutDir, { recursive: true }),
    fs.mkdir(audioOutDir, { recursive: true }),
    fs.mkdir(generatedDir, { recursive: true }),
  ]);

  const photoFiles = (await fs.readdir(photosSrcDir))
    .filter((f) => IMAGE_EXTS.has(path.extname(f).toLowerCase()))
    .sort();

  const expectedOutPhotos = new Set();
  const photosManifest = {};
  let totalSourceBytes = 0;
  let totalOutputBytes = 0;
  let convertedCount = 0;

  for (const fileName of photoFiles) {
    const srcPath = path.join(photosSrcDir, fileName);
    const outFileName = toWebpFilename(fileName);
    const outPath = path.join(photosOutDir, outFileName);
    expectedOutPhotos.add(outFileName);

    const srcStat = await fs.stat(srcPath);
    totalSourceBytes += srcStat.size;

    let needsConvert = true;
    if (await exists(outPath)) {
      const outStat = await fs.stat(outPath);
      if (outStat.mtimeMs >= srcStat.mtimeMs) {
        needsConvert = false;
      }
    }

    if (needsConvert) {
      await sharp(srcPath)
        .rotate()
        .resize({ width: 1080, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(outPath);
      convertedCount += 1;
    }

    const outStat = await fs.stat(outPath);
    totalOutputBytes += outStat.size;

    const meta = await sharp(outPath).metadata();
    const lqipBuffer = await sharp(outPath)
      .resize({ width: 24 })
      .webp({ quality: 35 })
      .toBuffer();

    photosManifest[fileName] = {
      url: `media/photos/${encodeURIComponent(outFileName)}`,
      width: meta.width ?? 1080,
      height: meta.height ?? 1440,
      lqip: `data:image/webp;base64,${lqipBuffer.toString('base64')}`,
    };
  }

  // Remove stale optimized photos
  const existingOutPhotos = await fs.readdir(photosOutDir);
  for (const existing of existingOutPhotos) {
    if (!expectedOutPhotos.has(existing)) {
      await fs.unlink(path.join(photosOutDir, existing));
    }
  }

  // Copy audio files
  const audioFiles = (await fs.readdir(audioSrcDir))
    .filter((f) => AUDIO_EXTS.has(path.extname(f).toLowerCase()))
    .sort();

  const expectedAudio = new Set(audioFiles);
  const audioManifest = {};

  for (const fileName of audioFiles) {
    const srcPath = path.join(audioSrcDir, fileName);
    const outPath = path.join(audioOutDir, fileName);
    const srcStat = await fs.stat(srcPath);

    let needsCopy = true;
    if (await exists(outPath)) {
      const outStat = await fs.stat(outPath);
      if (outStat.mtimeMs >= srcStat.mtimeMs && outStat.size === srcStat.size) {
        needsCopy = false;
      }
    }
    if (needsCopy) {
      await fs.copyFile(srcPath, outPath);
    }

    audioManifest[fileName] = {
      url: `media/audio/${encodeURIComponent(fileName)}`,
      bytes: srcStat.size,
    };
  }

  const existingOutAudio = await fs.readdir(audioOutDir);
  for (const existing of existingOutAudio) {
    if (!expectedAudio.has(existing)) {
      await fs.unlink(path.join(audioOutDir, existing));
    }
  }

  const manifestPath = path.join(generatedDir, 'media-manifest.json');
  await fs.writeFile(
    manifestPath,
    JSON.stringify({ photos: photosManifest, audio: audioManifest }, null, 2) + '\n',
    'utf8'
  );

  // Validate references inside content/*.json
  const warnings = [];
  const [config, music, timeline, quiz, future, cinema] = await Promise.all([
    readJson(path.join(contentDir, 'config.json')),
    readJson(path.join(contentDir, 'music.json')),
    readJson(path.join(contentDir, 'timeline.json')),
    readJson(path.join(contentDir, 'quiz.json')),
    readJson(path.join(contentDir, 'future.json')),
    readJson(path.join(contentDir, 'cinema.json')),
  ]);

  const trackIds = new Set(music.map((t) => t.id));

  for (const track of music) {
    if (track.file && !audioManifest[track.file]) {
      warnings.push(`music.json: arquivo de áudio "${track.file}" (faixa "${track.id}") não encontrado em content/audio/`);
    }
  }

  if (config.origin?.familyPhoto && !photosManifest[config.origin.familyPhoto]) {
    warnings.push(`config.json: foto "${config.origin.familyPhoto}" não encontrada em content/photos/`);
  }
  if (config.origin?.musicId && !trackIds.has(config.origin.musicId)) {
    warnings.push(`config.json: musicId "${config.origin.musicId}" não encontrado em content/music.json`);
  }
  if (config.closing?.musicId && !trackIds.has(config.closing.musicId)) {
    warnings.push(`config.json: musicId "${config.closing.musicId}" não encontrado em content/music.json`);
  }

  for (const item of timeline) {
    if (!photosManifest[item.photo]) {
      warnings.push(`timeline.json ("${item.id}"): foto "${item.photo}" não encontrada em content/photos/`);
    }
    if (item.musicId && !trackIds.has(item.musicId)) {
      warnings.push(`timeline.json ("${item.id}"): musicId "${item.musicId}" não encontrado em content/music.json`);
    }
  }

  for (const q of quiz) {
    if (q.photo && !photosManifest[q.photo]) {
      warnings.push(`quiz.json ("${q.id}"): foto "${q.photo}" não encontrada em content/photos/`);
    }
  }

  for (const ch of future.chapters ?? []) {
    if (ch.photo && !photosManifest[ch.photo]) {
      warnings.push(`future.json ("${ch.id}"): foto "${ch.photo}" não encontrada em content/photos/`);
    }
  }

  if (cinema.musicId && !trackIds.has(cinema.musicId)) {
    warnings.push(`cinema.json: musicId "${cinema.musicId}" não encontrado em content/music.json`);
  }
  for (const movie of cinema.movies ?? []) {
    if (!photosManifest[movie.poster]) {
      warnings.push(`cinema.json ("${movie.id}"): pôster "${movie.poster}" não encontrado em content/photos/`);
    }
  }

  if (!quiet) {
    const srcMb = (totalSourceBytes / (1024 * 1024)).toFixed(2);
    const outMb = (totalOutputBytes / (1024 * 1024)).toFixed(2);
    console.log(
      `[prepare-media] ${photoFiles.length} fotos (${convertedCount} convertidas): ${srcMb} MB -> ${outMb} MB WebP | ${audioFiles.length} faixas de áudio`
    );
    if (warnings.length > 0) {
      for (const w of warnings) {
        console.warn(`[prepare-media] AVISO: ${w}`);
      }
    } else {
      console.log('[prepare-media] Todas as referências dos JSONs validadas com sucesso.');
    }
  }

  return { photoCount: photoFiles.length, audioCount: audioFiles.length, warnings };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  prepareMedia().catch((err) => {
    console.error('[prepare-media] Falha:', err);
    process.exit(1);
  });
}
