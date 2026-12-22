import { resolve } from 'node:path';
import { startServer } from './app.ts';

const server = startServer(Number(process.env.PORT ?? 5180), {
  hostname: process.env.HOST ?? '127.0.0.1',
  saveTo: resolve(import.meta.dirname, '..', 'data', 'rooms.json'),
});
console.log(`Game server on http://127.0.0.1:${server.port}`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.stop();
    process.exit(0);
  });
}
