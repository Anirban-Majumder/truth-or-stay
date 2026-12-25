import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig, type Plugin } from 'vite';
import { assets, forCloudflare } from './scripts/assets.ts';

/** Tells one version of the game from the next. src/build.ts compares it with the build.txt of the server. */
const build = Date.now().toString(36);
const buildId: Plugin = {
  name: 'build-id',
  applyToEnvironment: ({ name }) => name === 'client',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'build.txt', source: build });
  },
};

export default defineConfig(({ mode }) => ({
  define: { __BUILD__: JSON.stringify(build) },
  // `cf` builds with --mode cloudflare. Everything else runs on Bun: see server/app.ts.
  plugins: [buildId, assets(), mode === 'cloudflare' && [cloudflare({ persistState: process.env.CLOUD_STATE ? { path: process.env.CLOUD_STATE } : true }), forCloudflare()]],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Tailscale Serve forwards its own hostname, which Vite rejects by default.
    allowedHosts: ['.ts.net'],
    // The game server runs beside Vite: see the dev script.
    proxy: mode === 'cloudflare' ? undefined : { '/ws': { target: 'ws://127.0.0.1:5180', ws: true } },
  },
  // Three.js is one large chunk by nature.
  build: { target: 'esnext', chunkSizeWarningLimit: 1500 },
}));
