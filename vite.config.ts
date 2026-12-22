import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Tailscale Serve forwards its own hostname, which Vite rejects by default.
    allowedHosts: ['.ts.net'],
    // The game server runs beside Vite: see the dev script.
    proxy: { '/ws': { target: 'ws://127.0.0.1:5180', ws: true } },
  },
  // Three.js and the embedded Rapier WASM are one large chunk by nature.
  build: { target: 'esnext', chunkSizeWarningLimit: 6000 },
});
