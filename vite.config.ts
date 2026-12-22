import { defineConfig, type Plugin } from 'vite';
import { assets } from './scripts/assets.ts';

/** Tells one version of the game from the next. src/build.ts compares it with the build.txt of the server. */
const build = Date.now().toString(36);
const buildId: Plugin = {
  name: 'build-id',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'build.txt', source: build });
  },
};

export default defineConfig({
  define: { __BUILD__: JSON.stringify(build) },
  plugins: [buildId, assets()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Tailscale Serve forwards its own hostname, which Vite rejects by default.
    allowedHosts: ['.ts.net'],
    // The game server runs beside Vite: see the dev script.
    proxy: { '/ws': { target: 'ws://127.0.0.1:5180', ws: true } },
  },
  // Three.js is one large chunk by nature.
  build: { target: 'esnext', chunkSizeWarningLimit: 1500 },
});
