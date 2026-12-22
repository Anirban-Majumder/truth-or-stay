import { randomInt } from 'node:crypto';
import { extname, resolve, sep } from 'node:path';
import type { ServerWebSocket } from 'bun';
import type { ServerMessage, StoryId } from '../src/shared/protocol.ts';
import { gzipped } from './pack.ts';
import { parse } from './parse.ts';
import { Room, type SavedRoom } from './room.ts';
import { loadRooms, setAside, writeRooms } from './store.ts';
import { STORIES } from './story/index.ts';
import type { Story } from './story/types.ts';
import { addressOf, Visitors } from './visitors.ts';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS = 200;
const IDLE_MS = 30 * 60_000;
const SAVE_MS = 10_000;
/** When the house is full, a game nobody has been in for this long makes way for a new one. */
const DESERTED_MS = 10 * 60_000;
/** Messages a second, and how many may arrive at once after the connection stalled. */
const RATE = { steady: 60, burst: 300 } as const;

/** The address of a game holds the code of the room, and a rejoin link the key to a seat, so neither is passed on to other sites. */
const SAFE = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob: ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
} as const;

type Seat = { code?: string; player?: string; address: string | undefined; misses: number; budget: number; at: number };
type Socket = ServerWebSocket<Seat>;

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
  const rooms = new Map<string, Room>();
  const sockets = new Map<string, Socket>();
  const visitors = new Visitors();

  const key = (code: string, player: string): string => `${code}/${player}`;
  // The whole team gets the same object, one after the other, so it is written out once.
  let latest: ServerMessage | undefined;
  let text = '';
  function reply(ws: Socket, message: ServerMessage): void {
    if (message !== latest) {
      text = JSON.stringify(message);
      latest = message;
    }
    ws.send(text);
  }

  function createRoom(story: StoryId): Room {
    let code: string;
    do code = Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    while (rooms.has(code));
    return openRoom(code, story);
  }

  function openRoom(code: string, story: StoryId, saved?: SavedRoom): Room {
    const room = new Room(code, stories[story], (player, message) => {
      const ws = sockets.get(key(code, player));
      if (ws) reply(ws, message);
    });
    if (saved) room.restore(saved);
    rooms.set(code, room);
    return room;
  }

  /** Makes room by closing the game that has been deserted longest. */
  function evict(): boolean {
    const waited = (room: Room) => Date.now() - room.touched;
    const [oldest] = [...rooms.values()]
      .filter((room) => !room.anyoneOnline && (room.phase !== 'playing' || waited(room) > DESERTED_MS))
      .sort((a, b) => Number(a.phase === 'playing') - Number(b.phase === 'playing') || a.touched - b.touched);
    return !!oldest && rooms.delete(oldest.code);
  }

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
        if (saved.version === 1 && Object.hasOwn(stories, saved.story)) openRoom(saved.code, saved.story as StoryId, saved);
      }
    } catch (error) {
      rooms.clear();
      setAside(saveTo, error);
    }
  }

  function release(ws: Socket): void {
    const { code, player } = ws.data;
    if (!code || !player) return;
    delete ws.data.code;
    delete ws.data.player;
    if (sockets.get(key(code, player)) !== ws) return;
    sockets.delete(key(code, player));
    rooms.get(code)?.disconnect(player);
  }

  /** Going to another room: a seat in a lobby is given up, a seat in a game is kept. */
  function vacate(ws: Socket): void {
    const { code, player } = ws.data;
    const room = code && rooms.get(code);
    if (room && player && room.phase === 'lobby') room.receive(player, { t: 'leave' });
    release(ws);
    if (room && room.isEmpty) rooms.delete(room.code);
  }

  function sit(ws: Socket, room: Room, player: string): void {
    const same = ws.data.code === room.code && ws.data.player === player;
    if (!same) vacate(ws);
    const old = sockets.get(key(room.code, player));
    if (old && old !== ws) {
      sockets.delete(key(room.code, player));
      delete old.data.code;
      delete old.data.player;
      reply(old, { t: 'error', reason: 'seat', message: 'You joined again from another window.' });
      old.close(4000, 'replaced');
    }
    ws.data.code = room.code;
    ws.data.player = player;
    sockets.set(key(room.code, player), ws);
    for (const message of room.arrival(player)) reply(ws, message);
  }

  function refuse(ws: Socket, reason: Extract<ServerMessage, { t: 'error' }>['reason'], message: string): void {
    reply(ws, { t: 'error', reason, message });
    // Slows down anyone trying codes at random.
    if (reason !== 'missing') return;
    visitors.take(ws.data.address, 'misses');
    if (++ws.data.misses >= 8) ws.close(4001, 'too many tries');
  }

  function receive(ws: Socket, raw: string): void {
    const message = parse(raw);
    if (!message) return;
    if (message.t === 'create') {
      if (!visitors.take(ws.data.address, 'rooms')) return refuse(ws, 'busy', 'You have opened many rooms just now. Try again in a few minutes.');
      if (rooms.size >= MAX_ROOMS && !evict()) return refuse(ws, 'busy', 'The house is full. Try again shortly.');
      const room = createRoom(message.story);
      const seat = room.join(message.name);
      if (typeof seat !== 'string') sit(ws, room, seat.id);
      return;
    }
    if (message.t === 'join' || message.t === 'resume') {
      if (visitors.spent(ws.data.address, 'misses')) return refuse(ws, 'busy', 'Too many wrong codes. Try again in a few minutes.');
      const room = rooms.get(message.code);
      if (!room) return refuse(ws, 'missing', `There is no room with the code ${message.code}.`);
      // A second click on Join must not take a second seat.
      if (message.t === 'join' && ws.data.code === room.code && ws.data.player) return sit(ws, room, ws.data.player);
      const seat = message.t === 'join' ? room.join(message.name) : room.resume(message.token, message.takeover);
      if (seat === 'started') return refuse(ws, 'started', 'That room has already started. Nobody new can join.');
      if (seat === 'full') return refuse(ws, 'full', 'That room is full.');
      if (seat === 'missing') return refuse(ws, 'bad', 'Your seat in that room is gone.');
      if (seat === 'seat') return refuse(ws, 'seat', 'That seat is in use.');
      sit(ws, room, seat.id);
      return;
    }
    const { code, player } = ws.data;
    if (!code || !player) return;
    if (message.t === 'leave' && rooms.get(code)?.phase === 'lobby') return vacate(ws);
    rooms.get(code)?.receive(player, message);
    if (message.t === 'leave') release(ws);
  }

  const server = Bun.serve<Seat>({
    port,
    hostname,
    async fetch(request, server) {
      const { pathname, searchParams } = new URL(request.url);
      if (pathname === '/ws') {
        const address = addressOf(request.headers);
        if (!visitors.take(address, 'sockets')) return new Response('Too many connections', { status: 429 });
        if (server.upgrade(request, { data: { address, misses: 0, budget: RATE.burst, at: Date.now() } })) return undefined;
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
      // A board full of notes in Hindi or emoji is well over 32 KB, and a message over the limit cuts the connection.
      maxPayloadLength: 128 * 1024,
      // Counts from the last sign of life. Bun pings, and browsers answer by themselves, so reading quietly is fine.
      idleTimeout: 30,
      // Somebody who does not take in what is sent is dropped, and gets everything afresh on return.
      backpressureLimit: 1024 * 1024,
      closeOnBackpressureLimit: true,
      message(ws, raw) {
        const now = Date.now();
        ws.data.budget = Math.min(RATE.burst, ws.data.budget + ((now - ws.data.at) / 1000) * RATE.steady);
        ws.data.at = now;
        if (ws.data.budget < 1) return;
        ws.data.budget--;
        try {
          receive(ws, String(raw));
        } catch (error) {
          console.error(`Room ${ws.data.code} could not take a message:`, error);
        }
      },
      close(ws) {
        visitors.left(ws.data.address);
        release(ws);
      },
    },
  });

  const ticker = setInterval(() => {
    for (const [code, room] of rooms) {
      try {
        room.tick();
      } catch (error) {
        // One broken room must not take the others down, now or after a restart.
        console.error(`Room ${code} failed and was closed:`, error);
        rooms.delete(code);
        // Their browsers come back, find no room, and say so.
        for (const ws of [...sockets.values()]) if (ws.data.code === code) ws.close(1011, 'room failed');
        continue;
      }
      // The last screen can stay open for days. It needs nothing more from here.
      const abandoned = room.isOver || (!room.anyoneOnline && room.phase !== 'playing');
      if (abandoned && Date.now() - room.touched > IDLE_MS) rooms.delete(code);
    }
  }, 66);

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
