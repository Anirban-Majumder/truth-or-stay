import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Tailscale Serve forwards its own hostname, which Vite rejects by default.
    allowedHosts: ['.ts.net'],
  },
  // Three.js and the embedded Rapier WASM are one large chunk by nature.
  build: { target: 'esnext', chunkSizeWarningLimit: 6000 },
});
