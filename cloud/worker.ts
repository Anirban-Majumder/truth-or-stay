import { DurableObject } from 'cloudflare:workers';
import { House, IDLE_MS, type Line, MAX_MESSAGE, newCode, newSeat, SAFE, SAVE_MS, TICK_MS } from '../server/house.ts';
import type { Room, SavedRoom } from '../server/room.ts';
import { PING, PONG, tidyCode } from '../src/shared/line.ts';

type Env = {
  ASSETS: Fetcher;
  /** How many rooms one address may open, and how many it may knock at. */
  OPENS: RateLimit;
  KNOCKS: RateLimit;
  ROOMS: DurableObjectNamespace<GameRoom>;
};

/** Connections to one room, seated or not. */
const MAX_LINES = 30;
/** A browser pings every 8 seconds, but only once a minute from a tab in the background. */
const SILENCE_MS = 75_000;
const LISTEN_MS = 5_000;
/** In a lobby nothing ticks, so it is looked into now and then: somebody who is gone must not keep the others from starting. */
const LOBBY_MS = 2 * 60_000;

/**
 * The game on Cloudflare: files come from its network, and every room is a small server of its own (a Durable Object),
 * named after the code of the room. The rules are the same as in server/app.ts, which runs all rooms in one process.
 */
export default {
  async fetch(request, env) {
    const { pathname, searchParams, origin } = new URL(request.url);
    if (pathname === '/ws') return knock(request, env, tidyCode(searchParams.get('room') ?? ''));
    // Only what is not a file arrives here. Models are stored compressed: see scripts/assets.ts.
    if (pathname.endsWith('.glb')) return model(env, `${origin}${pathname}.br`);
    if (/\.\w+$/.test(pathname)) return new Response('Not found', { status: 404, headers: SAFE });
    return env.ASSETS.fetch(`${origin}/`);
  },
} satisfies ExportedHandler<Env>;

async function model(env: Env, address: string): Promise<Response> {
  const packed = await env.ASSETS.fetch(address);
  if (!packed.ok) return new Response('Not found', { status: 404, headers: SAFE });
  // Its address changes with its content.
  const headers = { ...SAFE, 'Content-Type': 'model/gltf-binary', 'Content-Encoding': 'br', 'Cache-Control': 'public, max-age=31536000, immutable' };
  return new Response(packed.body, { headers, encodeBody: 'manual' });
}

/** Leads a browser to the room with that code, or to a new one. */
async function knock(request: Request, env: Env, code: string): Promise<Response> {
  if (request.headers.get('upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 400 });
  const address = request.headers.get('cf-connecting-ip') ?? '';
  // Whoever has an IPv6 address has billions of them, all with the same first half.
  const visitor = address.includes(':') ? address.split(':').slice(0, 4).join(':') : address;
  const { success } = await (code ? env.KNOCKS : env.OPENS).limit({ key: visitor });
  if (!success) return new Response('Too many connections', { status: 429 });
  const enter = (room: string, fresh = '') => env.ROOMS.getByName(room).fetch(new Request(`https://room/?code=${room}${fresh}`, request));
  if (code) return enter(code);
  for (let tries = 0; tries < 5; tries++) {
    const answer = await enter(newCode(), '&new');
    // That code is in use.
    if (answer.status !== 409) return answer;
  }
  return new Response('No free room', { status: 503 });
}

type SocketLine = Line & { heard: number };

/**
 * One room. While people play it stays in memory and its clock ticks. In the lobby, on the last screen and when everybody
 * is gone it is written down and may be put away by Cloudflare, with the lines still open, and then costs nothing.
 */
export class GameRoom extends DurableObject<Env> {
  private house = new House();
  private lines = new Map<WebSocket, SocketLine>();
  private ticker: number | null = null;
  private written = '';
  private writtenAt = 0;
  private listenedAt = 0;
  private alarmAt = Infinity;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    void ctx.blockConcurrencyWhile(async () => this.wake(await ctx.storage.get<string>('room')));
  }

  private get room(): Room | undefined {
    return this.house.rooms.values().next().value;
  }

  private wake(text: string | undefined): void {
    if (text) {
      this.written = text;
      try {
        const saved = JSON.parse(text) as SavedRoom;
        // With somebody at the table the room was cut off, and that time is given back. When all had left, the clock ran on.
        const cut = saved.phase === 'playing' && saved.players.some((p) => p.online);
        if (this.house.knows(saved)) this.house.open(saved.code, saved.story, saved, cut ? undefined : 0);
      } catch (error) {
        console.error('Could not use the saved room:', error);
      }
    }
    for (const ws of this.ctx.getWebSockets()) this.house.keep(this.line(ws, newSeatFrom(ws)));
    if (!text) return;
    this.house.tick();
    this.settle();
  }

  private line(ws: WebSocket, data: SocketLine['data']): SocketLine {
    const line: SocketLine = {
      data,
      heard: Date.now(),
      send(text) {
        // A line that is closing takes nothing more, and its player gets everything afresh on return.
        if (ws.readyState === WebSocket.OPEN) ws.send(text);
      },
      close(code, reason) {
        if (ws.readyState === WebSocket.OPEN) ws.close(code, reason);
      },
    };
    this.lines.set(ws, line);
    return line;
  }

  override fetch(request: Request): Response {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code')!;
    if (searchParams.has('new') && (this.room || this.lines.size)) return new Response('In use', { status: 409 });
    if (this.lines.size >= MAX_LINES) return new Response('Too many connections', { status: 503 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    remember(server, this.line(server, newSeat(undefined, code)));
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): void {
    const line = this.lines.get(ws);
    if (!line) return ws.close(1011, 'unknown line');
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return line.close(1009, 'too long');
    line.heard = Date.now();
    if (line.heard - this.listenedAt > LISTEN_MS) this.listen();
    const { code, player } = line.data;
    this.house.hear(line, raw);
    if (line.data.code !== code || line.data.player !== player) remember(ws, line);
    // Nobody waits here for a room that does not exist.
    if (!this.room) line.close(1000, 'no room');
    this.settle();
  }

  override webSocketClose(ws: WebSocket): void {
    this.gone(ws);
  }

  override webSocketError(ws: WebSocket): void {
    this.gone(ws);
  }

  /** Looks after a room in which nothing ticks: it goes half an hour after the last player. */
  override async alarm(): Promise<void> {
    this.alarmAt = Infinity;
    this.listen();
    this.house.tick();
    this.settle();
    await this.watch();
  }

  private gone(ws: WebSocket): void {
    const line = this.lines.get(ws);
    this.lines.delete(ws);
    if (line) this.house.release(line);
    this.settle();
  }

  /** A phone that lost its network says nothing, and its line stays open. */
  private listen(): void {
    const now = Date.now();
    this.listenedAt = now;
    for (const [ws, line] of [...this.lines]) {
      const heard = Math.max(line.heard, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
      if (now - heard < SILENCE_MS) continue;
      line.close(1001, 'silent');
      this.gone(ws);
    }
  }

  private tick(): void {
    const now = Date.now();
    this.house.tick();
    if (now - this.listenedAt > LISTEN_MS) this.listen();
    if (now - this.writtenAt > SAVE_MS) this.save();
    this.settle();
  }

  /** After everything that happens: the clock ticks while somebody plays, and what is not ticking is written down. */
  private settle(): void {
    const { room } = this;
    const busy = !!room && room.phase === 'playing' && room.anyoneOnline;
    if (busy && this.ticker !== null) return;
    if (busy) this.ticker = setInterval(() => this.tick(), TICK_MS);
    else {
      clearInterval(this.ticker);
      this.ticker = null;
    }
    if (room) return this.save();
    if (!this.written) return;
    // The room is over and done with.
    this.written = '';
    this.alarmAt = Infinity;
    for (const line of this.lines.values()) line.close(1000, 'no room');
    this.ctx.waitUntil(this.ctx.storage.deleteAlarm().then(() => this.ctx.storage.deleteAll()));
  }

  private save(): void {
    const { room } = this;
    if (!room) return;
    const saved = room.save();
    const text = JSON.stringify(saved);
    this.writtenAt = Date.now();
    if (text !== this.written || room.phase === 'playing') {
      this.written = text;
      // Nobody has to wait for the disk: at worst the last seconds are played again.
      void this.ctx.storage.put('room', JSON.stringify({ ...saved, savedAt: this.writtenAt }), { allowUnconfirmed: true });
    }
    this.ctx.waitUntil(this.watch());
  }

  private async watch(): Promise<void> {
    if (!this.room) return;
    const at = Date.now() + (this.room.phase === 'lobby' && this.lines.size > 1 ? LOBBY_MS : IDLE_MS);
    if (at >= this.alarmAt) return;
    this.alarmAt = at;
    await this.ctx.storage.setAlarm(at);
  }
}

/** Who is on this line, kept with it while the room is put away. */
const remember = (ws: WebSocket, { data: { door, code, player } }: Line): void => ws.serializeAttachment({ door, code, player });

function newSeatFrom(ws: WebSocket): Line['data'] {
  const { door, code, player } = (ws.deserializeAttachment() ?? {}) as Partial<Line['data']>;
  return { ...newSeat(undefined, door), ...(code && { code }), ...(player && { player }) };
}
