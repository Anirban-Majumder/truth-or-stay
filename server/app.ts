import { extname, resolve, sep } from 'node:path';
import type { StoryId } from '../src/shared/protocol.ts';
import { House, MAX_MESSAGE, newSeat, SAFE, SAVE_MS, type Seat, TICK_MS } from './house.ts';
import { gzipped } from './pack.ts';
import { loadRooms, setAside, writeRooms } from './store.ts';
import { STORIES } from './story/index.ts';
import type { Story } from './story/types.ts';
import { addressOf, Visitors } from './visitors.ts';

export type ServerOptions = {
  hostname?: string;
  /** File that keeps the rooms over a restart. Without it nothing is written. */
  saveTo?: string;
  stories?: Record<StoryId, Story>;
  /** The built game. */
  dist?: string;
};

/** Serves the built game from dist/ and runs the rooms over /ws. */
export function startServer(port: number, { hostname = '127.0.0.1', saveTo, stories = STORIES, dist = resolve(import.meta.dirname, '..', 'dist') }: ServerOptions = {}) {
  const visitors = new Visitors();
  const house = new House(stories, visitors);
  const { rooms } = house;

  let written = '';
  function save(): void {
    if (!saveTo) return;
    const saved = [...rooms.values()].map((room) => room.save());
    const text = JSON.stringify(saved);
    // A running game is written down even if nobody moved: after a crash the clock goes on from the last save.
    if (text === written && !saved.some((room) => room.phase === 'playing')) return;
    try {
      const savedAt = Date.now();
      writeRooms(saveTo, JSON.stringify(saved.map((room) => ({ ...room, savedAt }))));
      written = text;
    } catch (error) {
      // A full disk must not stop the game.
      console.error(`Could not save the rooms: ${String(error)}`);
    }
  }

  if (saveTo) {
    try {
      for (const saved of loadRooms(saveTo)) {
        if (house.knows(saved)) house.open(saved.code, saved.story, saved);
      }
    } catch (error) {
      rooms.clear();
      setAside(saveTo, error);
    }
  }

  const server = Bun.serve<Seat>({
    port,
    hostname,
    async fetch(request, server) {
      const { pathname, searchParams } = new URL(request.url);
      if (pathname === '/ws') {
        const address = addressOf(request.headers);
        if (!visitors.take(address, 'sockets')) return new Response('Too many connections', { status: 429 });
        if (server.upgrade(request, { data: newSeat(address) })) return undefined;
        visitors.left(address);
        return new Response('Expected a WebSocket', { status: 400 });
      }
      let path: string;
      try {
        path = resolve(dist, `.${decodeURIComponent(pathname)}`);
      } catch {
        return new Response('Bad request', { status: 400 });
      }
      if (path.includes('\0')) return new Response('Bad request', { status: 400 });
      let file = Bun.file(path);
      if (!path.startsWith(dist + sep) || !(await file.exists())) {
        // The page in place of a missing script or model would be kept by browsers as if it were that file.
        if (extname(path)) return new Response('Not found', { status: 404, headers: SAFE });
        path = resolve(dist, 'index.html');
        file = Bun.file(path);
      }
      if (!(await file.exists())) return new Response('Run "bun run build" first.', { status: 404 });
      // These addresses change with the content of the file: see scripts/assets.ts.
      const cache = pathname.startsWith('/assets/') || searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache';
      const tag = `${file.size.toString(36)}-${file.lastModified.toString(36)}`;
      // Weak, because the same file goes out both plain and compressed.
      const headers = { ...SAFE, 'Cache-Control': cache, ETag: `W/"${tag}"`, Vary: 'Accept-Encoding' };
      if (request.headers.get('if-none-match')?.includes(`"${tag}"`)) return new Response(null, { status: 304, headers });
      const takes = request.headers.get('accept-encoding') ?? '';
      const type = file.type;
      if (/\bbr\b/.test(takes)) {
        const best = Bun.file(`${path}.br`);
        if (await best.exists()) return new Response(best, { headers: { ...headers, 'Content-Type': type, 'Content-Encoding': 'br' } });
      }
      const small = takes.includes('gzip') ? await gzipped(path, tag) : null;
      if (small) return new Response(small, { headers: { ...headers, 'Content-Type': type, 'Content-Encoding': 'gzip' } });
      return new Response(file, { headers });
    },
    websocket: {
      maxPayloadLength: MAX_MESSAGE,
      // Counts from the last sign of life. Bun pings, and browsers answer by themselves, so reading quietly is fine.
      idleTimeout: 30,
      // Somebody who does not take in what is sent is dropped, and gets everything afresh on return.
      backpressureLimit: 1024 * 1024,
      closeOnBackpressureLimit: true,
      message: (ws, raw) => house.hear(ws, String(raw)),
      close(ws) {
        visitors.left(ws.data.address);
        house.release(ws);
      },
    },
  });

  const ticker = setInterval(() => house.tick(), TICK_MS);
  const saver = setInterval(() => {
    save();
    visitors.tidy();
  }, SAVE_MS);

  return {
    port: server.port,
    stop() {
      clearInterval(ticker);
      clearInterval(saver);
      save();
      void server.stop(true);
    },
  };
}
