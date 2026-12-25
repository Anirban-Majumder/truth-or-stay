import type { ServerMessage, StoryId } from '../src/shared/protocol.ts';
import { PING, PONG } from '../src/shared/line.ts';
import { parse } from './parse.ts';
import { Room, type SavedRoom } from './room.ts';
import { STORIES } from './story/index.ts';
import type { Story } from './story/types.ts';
import { Visitors } from './visitors.ts';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS = 200;
/** An abandoned room is thrown away after this long. */
export const IDLE_MS = 30 * 60_000;
export const SAVE_MS = 10_000;
/** Several times a second, for everybody's positions. */
export const TICK_MS = 66;
/** When the house is full, a game nobody has been in for this long makes way for a new one. */
const DESERTED_MS = 10 * 60_000;
/** Messages a second, and how many may arrive at once after the connection stalled. */
const RATE = { steady: 60, burst: 300 } as const;
/** A board full of notes in Hindi or emoji is well over 32 KB, and a message over the limit cuts the connection. */
export const MAX_MESSAGE = 128 * 1024;

/** The address of a game holds the code of the room, and a rejoin link the key to a seat, so neither is passed on to other sites. */
export const SAFE = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob: ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
} as const;

export type Seat = {
  code?: string;
  player?: string;
  /** The only room this line leads to, on hosts where every room is a server of its own. */
  door?: string;
  address: string | undefined;
  misses: number;
  budget: number;
  at: number;
};
/** One browser, however it is connected. */
export type Line = { readonly data: Seat; send(text: string): unknown; close(code?: number, reason?: string): void };

export const newSeat = (address?: string, door?: string): Seat => ({ address, misses: 0, budget: RATE.burst, at: Date.now(), ...(door && { door }) });

/** 32 letters and digits, so that every byte gives one of them with the same chance. */
export const newCode = (): string => Array.from(crypto.getRandomValues(new Uint8Array(5)), (byte) => ALPHABET[byte % ALPHABET.length]).join('');

const key = (code: string, player: string): string => `${code}/${player}`;

/** All rooms of one server, and who sits where. Knows nothing of networks and files: see app.ts and cloud/worker.ts for those. */
export class House {
  readonly rooms = new Map<string, Room>();
  private lines = new Map<string, Line>();
  private stories: Record<StoryId, Story>;
  private visitors: Visitors;
  // The whole team gets the same object, one after the other, so it is written out once.
  private latest: ServerMessage | undefined;
  private text = '';

  constructor(stories: Record<StoryId, Story> = STORIES, visitors = new Visitors()) {
    this.stories = stories;
    this.visitors = visitors;
  }

  /** Opens a room, or one that was saved. `lost` is how long it was away through no fault of its players. */
  open(code: string, story: StoryId, saved?: SavedRoom, lost?: number): Room {
    const room = new Room(code, this.stories[story], (player, message) => {
      const line = this.lines.get(key(code, player));
      if (line) this.reply(line, message);
    });
    if (saved) room.restore(saved, lost);
    this.rooms.set(code, room);
    return room;
  }

  /** Whether a save can still be played. */
  knows(saved: SavedRoom): saved is SavedRoom & { story: StoryId } {
    return saved.version === 1 && Object.hasOwn(this.stories, saved.story);
  }

  /** A line that stayed open while its room was put away: whoever is on it never left. */
  keep(line: Line): void {
    const { code, player } = line.data;
    if (!code || !player || !this.rooms.get(code)?.keep(player)) return;
    this.lines.set(key(code, player), line);
  }

  /** Something arrived. */
  hear(line: Line, raw: string): void {
    const now = Date.now();
    const { data } = line;
    data.budget = Math.min(RATE.burst, data.budget + ((now - data.at) / 1000) * RATE.steady);
    data.at = now;
    if (data.budget < 1) return;
    data.budget--;
    try {
      if (raw === PING) line.send(PONG);
      else this.receive(line, raw);
    } catch (error) {
      console.error(`Room ${data.code} could not take a message:`, error);
    }
  }

  /** The line is gone. The seat is kept. */
  release(line: Line): void {
    const { code, player } = line.data;
    if (!code || !player) return;
    delete line.data.code;
    delete line.data.player;
    if (this.lines.get(key(code, player)) !== line) return;
    this.lines.delete(key(code, player));
    this.rooms.get(code)?.disconnect(player);
  }

  /** Called every TICK_MS. */
  tick(): void {
    for (const [code, room] of this.rooms) {
      try {
        room.tick();
      } catch (error) {
        // One broken room must not take the others down, now or after a restart.
        console.error(`Room ${code} failed and was closed:`, error);
        this.rooms.delete(code);
        // Their browsers come back, find no room, and say so.
        for (const line of [...this.lines.values()]) if (line.data.code === code) line.close(1011, 'room failed');
        continue;
      }
      // The last screen can stay open for days. It needs nothing more from here.
      const abandoned = room.isOver || (!room.anyoneOnline && room.phase !== 'playing');
      if (abandoned && Date.now() - room.touched > IDLE_MS) this.rooms.delete(code);
    }
  }

  private reply(line: Line, message: ServerMessage): void {
    if (message !== this.latest) {
      this.text = JSON.stringify(message);
      this.latest = message;
    }
    line.send(this.text);
  }

  /** Makes room by closing the game that has been deserted longest. */
  private evict(): boolean {
    const waited = (room: Room) => Date.now() - room.touched;
    const [oldest] = [...this.rooms.values()]
      .filter((room) => !room.anyoneOnline && (room.phase !== 'playing' || waited(room) > DESERTED_MS))
      .sort((a, b) => Number(a.phase === 'playing') - Number(b.phase === 'playing') || a.touched - b.touched);
    return !!oldest && this.rooms.delete(oldest.code);
  }

  /** Going to another room: a seat in a lobby is given up, a seat in a game is kept. */
  private vacate(line: Line): void {
    const { code, player } = line.data;
    const room = code && this.rooms.get(code);
    if (room && player && room.phase === 'lobby') room.receive(player, { t: 'leave' });
    this.release(line);
    if (room && room.isEmpty) this.rooms.delete(room.code);
  }

  private sit(line: Line, room: Room, player: string): void {
    const same = line.data.code === room.code && line.data.player === player;
    if (!same) this.vacate(line);
    const old = this.lines.get(key(room.code, player));
    if (old && old !== line) {
      this.lines.delete(key(room.code, player));
      delete old.data.code;
      delete old.data.player;
      this.reply(old, { t: 'error', reason: 'seat', message: 'You joined again from another window.' });
      old.close(4000, 'replaced');
    }
    line.data.code = room.code;
    line.data.player = player;
    this.lines.set(key(room.code, player), line);
    for (const message of room.arrival(player)) this.reply(line, message);
  }

  private refuse(line: Line, reason: Extract<ServerMessage, { t: 'error' }>['reason'], message: string): void {
    this.reply(line, { t: 'error', reason, message });
    // Slows down anyone trying codes at random.
    if (reason !== 'missing') return;
    this.visitors.take(line.data.address, 'misses');
    if (++line.data.misses >= 8) line.close(4001, 'too many tries');
  }

  private create(line: Line, story: StoryId, name: string): void {
    const { address, door, code: seated, player } = line.data;
    const own = door && this.rooms.get(door);
    // A second click, where the first one has already opened the room.
    if (own && seated === door && player) return this.sit(line, own, player);
    if (own) return this.refuse(line, 'busy', 'That did not work. Try again.');
    if (!this.visitors.take(address, 'rooms')) return this.refuse(line, 'busy', 'You have opened many rooms just now. Try again in a few minutes.');
    if (this.rooms.size >= MAX_ROOMS && !this.evict()) return this.refuse(line, 'busy', 'The house is full. Try again shortly.');
    let code = door ?? newCode();
    while (this.rooms.has(code)) code = newCode();
    const room = this.open(code, story);
    const seat = room.join(name);
    if (typeof seat !== 'string') this.sit(line, room, seat.id);
  }

  private receive(line: Line, raw: string): void {
    const message = parse(raw);
    if (!message) return;
    if (message.t === 'create') return this.create(line, message.story, message.name);
    if (message.t === 'join' || message.t === 'resume') {
      if (this.visitors.spent(line.data.address, 'misses')) return this.refuse(line, 'busy', 'Too many wrong codes. Try again in a few minutes.');
      const room = this.rooms.get(message.code);
      if (!room) return this.refuse(line, 'missing', `There is no room with the code ${message.code}.`);
      // A second click on Join must not take a second seat.
      if (message.t === 'join' && line.data.code === room.code && line.data.player) return this.sit(line, room, line.data.player);
      const seat = message.t === 'join' ? room.join(message.name) : room.resume(message.token, message.takeover);
      if (seat === 'started') return this.refuse(line, 'started', 'That room has already started. Nobody new can join.');
      if (seat === 'full') return this.refuse(line, 'full', 'That room is full.');
      if (seat === 'missing') return this.refuse(line, 'bad', 'Your seat in that room is gone.');
      if (seat === 'seat') return this.refuse(line, 'seat', 'That seat is in use.');
      this.sit(line, room, seat.id);
      return;
    }
    const { code, player } = line.data;
    if (!code || !player) return;
    if (message.t === 'leave' && this.rooms.get(code)?.phase === 'lobby') return this.vacate(line);
    this.rooms.get(code)?.receive(player, message);
    if (message.t === 'leave') this.release(line);
  }
}
