import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.ogg', '.wav', '.aac', '.flac']);

function hasFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function formatMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main() {
  const rootDir = process.cwd();
  const musicJsonPath = path.join(rootDir, 'content', 'music.json');
  const rawDir = path.join(rootDir, 'content', 'audio-raw');
  const outDir = path.join(rootDir, 'content', 'audio');

  await fs.mkdir(rawDir, { recursive: true });
  await fs.mkdir(outDir, { recursive: true });

  const tracks = JSON.parse(await fs.readFile(musicJsonPath, 'utf8'));
  const rawFiles = (await fs.readdir(rawDir))
    .filter((f) => AUDIO_EXTS.has(path.extname(f).toLowerCase()))
    .sort();

  const ffmpegReady = hasFfmpeg();

  if (rawFiles.length === 0 || !ffmpegReady) {
    if (!ffmpegReady) {
      console.log('[prepare-audio] ffmpeg não encontrado no PATH.');
    }
    if (rawFiles.length === 0) {
      console.log('[prepare-audio] Nenhum arquivo encontrado em content/audio-raw/.');
    }
    console.log('\nArquivos esperados em content/audio/ (ou content/audio-raw/ para normalizar):');
    for (const track of tracks) {
      console.log(`  - ${track.file}  (${track.title} — ${track.artist})`);
    }
    return;
  }

  let processed = 0;
  let totalRawBytes = 0;
  let totalOutBytes = 0;

  for (const track of tracks) {
    if (!track.file) continue;
    const prefix = track.file.slice(0, 2);
    const match = rawFiles.find(
      (f) =>
        f === track.file ||
        path.parse(f).name === path.parse(track.file).name ||
        f.startsWith(`${prefix}-`) ||
        f.startsWith(`${prefix}_`) ||
        f.startsWith(`${prefix} `)
    );

    if (!match) {
      console.log(`[prepare-audio] Pendente: ${track.file} (${track.title} — ${track.artist})`);
      continue;
    }

    const srcPath = path.join(rawDir, match);
    const destPath = path.join(outDir, track.file);
    const clipStart = Math.max(0, Number(track.clipStart ?? 0));
    const clipDuration = Math.max(15, Number(track.clipDuration ?? 75));

    const filters = [];
    if (clipStart === 0) {
      filters.push('silenceremove=start_periods=1:start_threshold=-38dB:start_silence=0.1');
    }
    filters.push(`atrim=0:${clipDuration}`);
    filters.push('asetpts=PTS-STARTPTS');
    filters.push('loudnorm=I=-16:TP=-1.5:LRA=11');
    filters.push(`afade=t=in:st=0:d=1.2`);
    filters.push(`afade=t=out:st=${(clipDuration - 2.5).toFixed(2)}:d=2.5`);

    const args = ['-y', '-loglevel', 'error'];
    if (clipStart > 0) {
      args.push('-ss', String(clipStart));
    }
    args.push(
      '-i',
      srcPath,
      '-map',
      '0:a',
      '-map_metadata',
      '-1',
      '-af',
      filters.join(','),
      '-c:a',
      'libmp3lame',
      '-b:a',
      '96k',
      '-ar',
      '44100',
      '-ac',
      '2',
      destPath
    );

    execFileSync('ffmpeg', args, { stdio: 'inherit' });

    const [srcStat, destStat] = await Promise.all([fs.stat(srcPath), fs.stat(destPath)]);
    totalRawBytes += srcStat.size;
    totalOutBytes += destStat.size;
    processed += 1;

    console.log(
      `[prepare-audio] ${track.file}: ${formatMb(srcStat.size)} -> ${formatMb(destStat.size)} (${clipDuration}s)`
    );
  }

  const expectedFiles = new Set(tracks.map((t) => t.file).filter(Boolean));
  const existingOut = await fs.readdir(outDir);
  for (const f of existingOut) {
    if (f.endsWith('.mp3') && !expectedFiles.has(f)) {
      await fs.unlink(path.join(outDir, f));
      console.log(`[prepare-audio] Removido arquivo antigo não utilizado: ${f}`);
    }
  }

  console.log(
    `\n[prepare-audio] Concluído: ${processed} faixas | Total: ${formatMb(totalRawBytes)} -> ${formatMb(totalOutBytes)}`
  );
}

main().catch((err) => {
  console.error('[prepare-audio] Erro:', err);
  process.exit(1);
});
