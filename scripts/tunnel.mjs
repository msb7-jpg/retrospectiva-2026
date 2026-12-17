import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const PORT = Number(process.env.TUNNEL_PORT || 4173);
const STATE_DIR = path.resolve(process.cwd(), '.tunnel');
const STATE_FILE = path.join(STATE_DIR, 'state.json');
const URL_FILE = path.join(STATE_DIR, 'url.txt');

const args = new Set(process.argv.slice(2));
const isStop = args.has('--stop');
const isDev = args.has('--dev');
const forceBuild = args.has('--build');
const forceNgrok = args.has('--ngrok');
const forceCloudflared = args.has('--cloudflared');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function commandExists(cmd) {
  return spawnSync('which', [cmd], { stdio: 'ignore' }).status === 0;
}

function resolveProviders() {
  if (forceNgrok && forceCloudflared) {
    throw new Error('Use apenas uma flag de provedor por vez (--ngrok ou --cloudflared).');
  }
  if (forceNgrok) return ['ngrok'];
  if (forceCloudflared) return ['cloudflared'];

  const envProvider = (process.env.TUNNEL_PROVIDER || 'auto').trim().toLowerCase();
  if (envProvider === 'ngrok') return ['ngrok'];
  if (envProvider === 'cloudflared') return ['cloudflared'];
  if (envProvider === 'auto' || envProvider === '') return ['cloudflared', 'ngrok'];

  throw new Error(
    `TUNNEL_PROVIDER inválido: "${process.env.TUNNEL_PROVIDER}". Use "auto", "cloudflared" ou "ngrok".`
  );
}

function isPidAlive(pid) {
  if (!pid || typeof pid !== 'number' || pid === process.pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function terminatePid(pid, label) {
  if (!isPidAlive(pid)) return;
  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    return;
  }

  const deadline = Date.now() + 1500;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) return;
    await sleep(100);
  }

  if (isPidAlive(pid)) {
    try {
      process.kill(pid, 'SIGKILL');
      console.log(`[tunnel] Processo antigo (${label}, PID ${pid}) finalizado.`);
    } catch {
      // Ignore already exited
    }
  }
}

async function readState() {
  try {
    const raw = await fsp.readFile(STATE_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function cleanupPrevious() {
  const prev = await readState();
  if (prev) {
    await Promise.all([
      terminatePid(prev.tunnelPid, prev.provider || 'tunnel'),
      terminatePid(prev.serverPid, 'vite'),
      terminatePid(prev.ownerPid, 'tunnel-owner'),
    ]);
  }

  // Sweep any orphaned tunnel or port listener left by hard-killed terminals
  // Anchored with ^ so parent shell wrappers containing the command string are never matched
  spawnSync(
    'pkill',
    ['-f', `^cloudflared tunnel --no-autoupdate --url http://127\\.0\\.0\\.1:${PORT}`],
    { stdio: 'ignore' }
  );
  spawnSync(
    'pkill',
    ['-f', `^ngrok http http://127\\.0\\.0\\.1:${PORT}`],
    { stdio: 'ignore' }
  );

  // Release port if an orphaned server is still bound
  spawnSync('fuser', ['-k', `${PORT}/tcp`], { stdio: 'ignore' });
  await sleep(250);
}

async function removeStateIfOwned() {
  const current = await readState();
  if (!current || current.ownerPid === process.pid) {
    await fsp.rm(STATE_FILE, { force: true }).catch(() => {});
    await fsp.rm(URL_FILE, { force: true }).catch(() => {});
  }
}

async function waitForLocalServer(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not ready yet
    }
    await sleep(250);
  }
  throw new Error(`Servidor local não respondeu em ${url} dentro de ${timeoutMs}ms.`);
}

async function startCloudflared(localUrl, timeoutMs = 30000) {
  const proc = spawn(
    'cloudflared',
    ['tunnel', '--no-autoupdate', '--url', localUrl],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const urlRegex = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
  const readyRegex = /Registered tunnel connection/i;
  let tunnelLogs = '';
  let foundUrl = null;
  let isRegistered = false;
  let settled = false;

  try {
    const url = await new Promise((resolve, reject) => {
      const fail = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanupListeners();
        reject(err);
      };

      const succeed = (tunnelUrl) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanupListeners();
        resolve(tunnelUrl);
      };

      const timer = setTimeout(() => {
        const err = new Error(
          `Tempo esgotado aguardando a URL do Cloudflare Tunnel.\n${tunnelLogs.trim()}`
        );
        err.shortMessage = 'tempo esgotado aguardando URL';
        fail(err);
      }, timeoutMs);

      const onOutput = (chunk) => {
        const text = chunk.toString();
        tunnelLogs += text;
        if (!foundUrl) {
          const match = text.match(urlRegex);
          if (match) foundUrl = match[0];
        }
        if (!isRegistered && readyRegex.test(text)) {
          isRegistered = true;
        }
        if (foundUrl && isRegistered) {
          succeed(foundUrl);
        }
      };

      const onError = (spawnErr) => {
        const err = new Error(`Falha ao iniciar cloudflared: ${spawnErr.message}`);
        err.shortMessage = spawnErr.message;
        fail(err);
      };

      const onExit = (code) => {
        const logs = tunnelLogs.trim();
        const isRateLimited = /status 429|10000/i.test(logs);
        const err = new Error(
          `cloudflared encerrou (código ${code}).${logs ? ` Logs:\n${logs}` : ''}`
        );
        err.isRateLimited = isRateLimited;
        err.shortMessage = isRateLimited ? 'HTTP 429 (rate limit)' : `código ${code}`;
        fail(err);
      };

      const cleanupListeners = () => {
        proc.stdout.off('data', onOutput);
        proc.stderr.off('data', onOutput);
        proc.off('error', onError);
        proc.off('exit', onExit);
      };

      proc.stdout.on('data', onOutput);
      proc.stderr.on('data', onOutput);
      proc.once('error', onError);
      proc.once('exit', onExit);
    });

    return { proc, url, provider: 'cloudflared' };
  } catch (err) {
    await terminatePid(proc.pid, 'cloudflared');
    throw err;
  }
}

async function startNgrok(localUrl, timeoutMs = 30000) {
  const proc = spawn(
    'ngrok',
    ['http', localUrl, '--log', 'stdout', '--log-format', 'json', '--log-level', 'info'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const fallbackUrlRegex = /https:\/\/[a-z0-9.-]+\.ngrok(?:-free)?\.(?:app|dev|io)/i;
  let tunnelLogs = '';
  let settled = false;

  try {
    const url = await new Promise((resolve, reject) => {
      const fail = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanupListeners();
        reject(err);
      };

      const succeed = (tunnelUrl) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanupListeners();
        resolve(tunnelUrl);
      };

      const timer = setTimeout(() => {
        const err = new Error(
          `Tempo esgotado aguardando a URL do ngrok.\n${tunnelLogs.trim()}`
        );
        err.shortMessage = 'tempo esgotado aguardando URL';
        fail(err);
      }, timeoutMs);

      const processLine = (rawLine) => {
        const line = rawLine.trim();
        if (!line) return;
        tunnelLogs += `${line}\n`;

        try {
          const entry = JSON.parse(line);
          if (
            entry?.msg === 'started tunnel' &&
            typeof entry.url === 'string' &&
            entry.url.startsWith('https://')
          ) {
            succeed(entry.url);
            return;
          }
        } catch {
          // Non-JSON log line; check fallback pattern below
        }

        if (/started tunnel/i.test(line)) {
          const match = line.match(fallbackUrlRegex);
          if (match) {
            succeed(match[0]);
          }
        }
      };

      const createLineHandler = () => {
        let buffer = '';
        return (chunk) => {
          buffer += chunk.toString();
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            processLine(line);
            if (settled) return;
          }
        };
      };

      const onStdout = createLineHandler();
      const onStderr = createLineHandler();

      const onError = (spawnErr) => {
        const err = new Error(`Falha ao iniciar ngrok: ${spawnErr.message}`);
        err.shortMessage = spawnErr.message;
        fail(err);
      };

      const onExit = (code) => {
        const logs = tunnelLogs.trim();
        const err = new Error(
          `ngrok encerrou (código ${code}).${logs ? ` Logs:\n${logs}` : ''}`
        );
        err.shortMessage = `código ${code}`;
        fail(err);
      };

      const cleanupListeners = () => {
        proc.stdout.off('data', onStdout);
        proc.stderr.off('data', onStderr);
        proc.off('error', onError);
        proc.off('exit', onExit);
      };

      proc.stdout.on('data', onStdout);
      proc.stderr.on('data', onStderr);
      proc.once('error', onError);
      proc.once('exit', onExit);
    });

    return { proc, url, provider: 'ngrok' };
  } catch (err) {
    await terminatePid(proc.pid, 'ngrok');
    throw err;
  }
}

async function startTunnelWithFallback(localUrl, providers) {
  const failures = [];

  for (let i = 0; i < providers.length; i++) {
    const provider = providers[i];
    const nextProvider = providers[i + 1];

    if (!commandExists(provider)) {
      const msg = `Binário "${provider}" não encontrado no PATH.`;
      failures.push(`${provider}: ${msg}`);
      if (nextProvider) {
        console.warn(`[tunnel] ${msg} Tentando fallback com ${nextProvider}...`);
      }
      continue;
    }

    try {
      return provider === 'cloudflared'
        ? await startCloudflared(localUrl)
        : await startNgrok(localUrl);
    } catch (err) {
      failures.push(`${provider}: ${err.message}`);
      if (nextProvider) {
        if (provider === 'cloudflared' && err.isRateLimited) {
          console.warn(
            `[tunnel] Cloudflare limitou a criação de túneis (HTTP 429). Tentando fallback com ${nextProvider}...`
          );
        } else {
          console.warn(
            `[tunnel] ${provider} falhou (${err.shortMessage || 'erro ao iniciar'}). Tentando fallback com ${nextProvider}...`
          );
        }
      }
    }
  }

  throw new Error(`Nenhum provedor de túnel conseguiu iniciar:\n- ${failures.join('\n- ')}`);
}

async function main() {
  const providers = resolveProviders();
  await fsp.mkdir(STATE_DIR, { recursive: true });
  await cleanupPrevious();

  if (isStop) {
    await fsp.rm(STATE_FILE, { force: true }).catch(() => {});
    await fsp.rm(URL_FILE, { force: true }).catch(() => {});
    console.log('[tunnel] Túnel e servidor encerrados.');
    process.exit(0);
  }

  const distIndex = path.resolve(process.cwd(), 'dist', 'index.html');
  if (!isDev && (forceBuild || !fs.existsSync(distIndex))) {
    console.log('[tunnel] Gerando build de produção (pnpm build)...');
    const buildRes = spawnSync('pnpm', ['build'], { stdio: 'inherit' });
    if (buildRes.status !== 0) {
      process.exit(buildRes.status ?? 1);
    }
  }

  const serverArgs = isDev
    ? ['exec', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort']
    : ['exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'];

  const serverProc = spawn('pnpm', serverArgs, {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let activeTunnelProc = null;
  let activeProvider = null;
  let shuttingDown = false;

  const shutdown = async (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    await Promise.all([
      terminatePid(activeTunnelProc?.pid, activeProvider || 'tunnel'),
      terminatePid(serverProc?.pid, 'vite'),
    ]);
    await removeStateIfOwned();
    process.exit(exitCode);
  };

  process.on('SIGINT', () => void shutdown(0));
  process.on('SIGTERM', () => void shutdown(0));

  serverProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[tunnel] Servidor Vite encerrou inesperadamente (código ${code}).`);
      void shutdown(code ?? 1);
    }
  });

  serverProc.stderr.on('data', (chunk) => {
    const text = chunk.toString().trim();
    if (text) console.error(`[vite] ${text}`);
  });

  const localUrl = `http://127.0.0.1:${PORT}`;
  try {
    await waitForLocalServer(localUrl);
    console.log(`[tunnel] Servidor local ativo em ${localUrl} (modo: ${isDev ? 'dev' : 'preview'}).`);

    const result = await startTunnelWithFallback(localUrl, providers);
    activeTunnelProc = result.proc;
    activeProvider = result.provider;

    activeTunnelProc.on('exit', (code) => {
      if (!shuttingDown) {
        console.error(`[tunnel] ${activeProvider} encerrou inesperadamente (código ${code}).`);
        void shutdown(code ?? 1);
      }
    });

    const state = {
      ownerPid: process.pid,
      serverPid: serverProc.pid,
      tunnelPid: activeTunnelProc.pid,
      provider: activeProvider,
      port: PORT,
      mode: isDev ? 'dev' : 'preview',
      url: result.url,
      startedAt: new Date().toISOString(),
    };

    await fsp.writeFile(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf8');
    await fsp.writeFile(URL_FILE, `${result.url}\n`, 'utf8');

    console.log(`[tunnel] Provedor ativo: ${activeProvider}`);
    console.log('');
    console.log(`TUNNEL_URL=${result.url}`);
    console.log(`Pressione Ctrl+C ou rode "pnpm tunnel:stop" para encerrar.`);
  } catch (err) {
    console.error('[tunnel] Erro:', err.message);
    await shutdown(1);
  }
}

main().catch(async (err) => {
  console.error('[tunnel] Erro:', err.message);
  await removeStateIfOwned();
  process.exit(1);
});
