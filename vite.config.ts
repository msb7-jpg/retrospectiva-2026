import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { prepareMedia } from './scripts/prepare-media.mjs';

function watchContentPlugin(): Plugin {
  return {
    name: 'watch-content-plugin',
    configureServer(server) {
      const contentDir = path.resolve(process.cwd(), 'content');
      server.watcher.add(contentDir);

      let timer: ReturnType<typeof setTimeout> | null = null;
      const onChange = (filePath: string) => {
        if (!filePath.startsWith(contentDir)) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(async () => {
          try {
            await prepareMedia({ quiet: true });
            server.ws.send({ type: 'full-reload' });
          } catch (err) {
            console.error('[watch-content] Erro ao atualizar mídia:', err);
          }
        }, 250);
      };

      server.watcher.on('add', onChange);
      server.watcher.on('change', onChange);
      server.watcher.on('unlink', onChange);
    },
  };
}

const allowedTunnelHosts = [
  '.trycloudflare.com',
  '.ngrok-free.app',
  '.ngrok-free.dev',
  '.ngrok.app',
  '.ngrok.dev',
  '.ngrok.io',
];

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), watchContentPlugin()],
  server: {
    allowedHosts: allowedTunnelHosts,
  },
  preview: {
    allowedHosts: allowedTunnelHosts,
  },
});
