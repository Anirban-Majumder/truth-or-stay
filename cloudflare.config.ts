import { bindings, defineConfig, exports } from 'cf/config';

/** The game on Cloudflare, within its free plan: bun run deploy. See docs/hosting.md. */
export default defineConfig({
  worker: {
    name: 'truth-or-stay',
    entrypoint: './cloud/worker.ts',
    compatibilityDate: '2026-12-01',
    workersDev: true,
    assets: { notFoundHandling: 'none' },
    env: {
      ASSETS: bindings.assets(),
      OPENS: bindings.rateLimit({ namespace: '1001', simple: { limit: 6, period: 60 } }),
      KNOCKS: bindings.rateLimit({ namespace: '1002', simple: { limit: 60, period: 60 } }),
      ROOMS: bindings.durableObject({ worker: 'truth-or-stay', exportName: 'GameRoom' }),
    },
    exports: { GameRoom: exports.durableObject({ storage: 'sqlite' }) },
    // Errors only: a line in the log for every step of every player would use up the day's allowance in one game.
    observability: { logs: { enabled: true, invocationLogs: false } },
  },
});
