import { MAX_PLAYERS, PLAYER } from '../src/shared/constants.ts';
import type { Box, Layout, NpcSpot, Vec3 } from '../src/shared/layout.ts';
import { LAYOUTS } from '../src/shared/layouts/index.ts';
import { catches, crosses, patrolAt } from '../src/shared/patrol.ts';
import type {
  Board,
  Clue,
  ClientMessage,
  Ending,
  LockAnswer,
  Phase,
  PlayerInfo,
  ServerMessage,
  Stance,
  StoryCard,
  TeamState,
  Thread,
} from '../src/shared/protocol.ts';
import { present, reachOf, type Target } from '../src/shared/reach.ts';
import { claims, holdsUp, matches, view } from './locks.ts';
import { clean } from './parse.ts';
import type { Cond, Effect, Rule, Story } from './story/types.ts';

/** Latency allowance on reach checks, in metres. */
const SLACK = 0.6;
/** A wrong answer jams the lock for this long, doubling each time, and costs the team this much clock. */
export const JAM_MS = 15_000;
export const JAM_MAX_MS = 120_000;
export const PENALTY_MS = 30_000;
/** Fiddly locks only pause for a moment, and so does a right answer without its reason. */
export const GENTLE_JAM_MS = 6_000;
export const HUNCH_JAM_MS = 3_000;
/** This many meaningless strings inside the window, and the board stops answering that player for a while. */
export const TIES = { max: 6, windowMs: 60_000, blockMs: 45_000 } as const;
export const NUDGE_COOLDOWN_MS = 40_000;
/** How long the clock waits for somebody whose room is still being built. */
export const WAIT_MS = 60_000;
/** How long the others have once the first player is out. */
export const EXIT_MS = 90_000;
/** At the start of a walk nobody is caught yet. */
export const GRACE_MS = 2_000;
export const CAUGHT_MS = 45_000;
const CHAT_MS = 700;
const PING_MS = 800;
const PING_RANGE = 25;
const LEAD_MS = 20_000;
/** The time is sent this often. It corrects a clock that drifted, and tells a browser that the line is not dead. */
export const BEAT_MS = 5_000;
/** Metres a player can have saved up: about a second and a half of a stalled connection. */
const STRIDE = 4.5;
/** Every body, crouched or not, fills this height above its feet. Nobody has it inside something solid. */
const WAIST = 0.45;
/** A teammate's subtitle of something said stops at the sentence that passes this length. */
const EXCERPT = 70;

type Player = {
  id: string;
  token: string;
  name: string;
  color: number;
  online: boolean;
  stance: Stance;
  /** Metres this player may still travel. Refills with time, so nobody can outrun the game. */
  stride: number;
  movedAt: number;
  board: Board;
  chatAt: number;
  pingAt: number;
  ties: Ties;
};

/** Strings that meant nothing: every pair tried, when the recent ones were, and until when the board is silent. */
type Ties = { known: string[]; recent: number[]; until: number };

/** Who found or tied something. The id is missing when nobody in particular did. */
type Credit = { name: string; id?: string };

type Round = {
  phase: 'idle' | 'bell' | 'walk';
  /** When this phase began. */
  since: number;
  /** When the next bell rings. */
  next: number;
  caught: string[];
};

/** Events have no acting player. */
type Context = { player?: Player; lines: string[] };

/** Everything needed to carry on after a restart, as plain JSON. */
export type SavedRoom = {
  version: 1;
  /** When this was written down. Missing in saves from older versions. */
  savedAt?: number;
  code: string;
  story: string;
  phase: Phase;
  touched: number;
  startedAt: number;
  endsAt: number;
  wrong: number;
  exitAt: number;
  players: Player[];
  flags: [string, number][];
  found: [string, Credit][];
  items: string[];
  threads: (Thread & { player: string })[];
  jams: [string, { fails: number; until: number }][];
  solved: string[];
  derived: number[];
  events: [number, number][];
  hinted: number[];
  nudgeAt: number;
  round: Round | null;
  ending: Ending | null;
};

export type Send = (playerId: string, message: ServerMessage) => void;

export class Room {
  readonly code: string;
  readonly story: Story;
  readonly layout: Layout;
  phase: Phase = 'lobby';
  /** When anything last happened, for throwing away abandoned rooms. */
  touched: number;

  private players = new Map<string, Player>();
  /** Each flag with the moment it was raised. */
  private flags = new Map<string, number>();
  private found = new Map<string, Credit>();
  private items = new Set<string>();
  private threads: (Thread & { player: string })[] = [];
  private solved = new Set<string>();
  private jams = new Map<string, { fails: number; until: number }>();
  private led = new Map<string, { to: string; at: Vec3; until: number }>();
  private derived = new Set<number>();
  /** By event index: when a repeating one is due next, or Infinity once a single one has had its moment. */
  private events = new Map<number, number>();
  /** Steps whose vague hint has been given. */
  private hinted = new Set<number>();
  private nudgeAt = 0;
  private round: Round | undefined;
  /** When the first player got out, 0 while nobody has. */
  private exitAt = 0;
  private ending: Ending | undefined;
  private startedAt = 0;
  private endsAt = 0;
  private wrong = 0;
  private dirty = false;
  private moved = false;
  /** Back in their seats, but their browser is still building the room: they cannot hide yet, so nobody catches them. */
  private returning = new Set<string>();
  /** Whose room is built. A slow phone needs half a minute for that, and it should not come off the clock. */
  private built = new Set<string>();
  private waiting = false;
  /** When the time was last sent. */
  private beatAt = 0;
  private send: Send;
  private now: () => number;
  private random: () => number;

  constructor(
    code: string,
    story: Story,
    send: Send,
    now: () => number = Date.now,
    layout: Layout = LAYOUTS[story.id],
    random: () => number = Math.random,
  ) {
    this.code = code;
    this.story = story;
    this.layout = layout;
    this.send = send;
    this.now = now;
    this.random = random;
    this.touched = now();
  }

  save(): SavedRoom {
    return {
      version: 1,
      code: this.code,
      story: this.story.id,
      phase: this.phase,
      touched: this.touched,
      startedAt: this.startedAt,
      endsAt: this.endsAt,
      wrong: this.wrong,
      exitAt: this.exitAt,
      players: [...this.players.values()],
      flags: [...this.flags],
      found: [...this.found],
      items: [...this.items],
      threads: this.threads,
      jams: [...this.jams],
      solved: [...this.solved],
      derived: [...this.derived],
      // JSON has no Infinity: -1 stands for an event that is over.
      events: [...this.events].map(([i, due]) => [i, Number.isFinite(due) ? due : -1]),
      hinted: [...this.hinted],
      nudgeAt: this.nudgeAt,
      round: this.round ?? null,
      ending: this.ending ?? null,
    };
  }

  /**
   * Fills a fresh room from a save. Everybody starts out disconnected and comes back with their token. The time the
   * server was away is nobody's fault, so the clock and everything that waits for a moment move on by it.
   */
  restore(saved: SavedRoom, lost = Math.max(0, this.now() - (saved.savedAt ?? this.now()))): void {
    // 0 stands for "never".
    const later = (at: number): number => (at ? at + lost : at);
    this.phase = saved.phase;
    this.touched = saved.touched;
    this.startedAt = later(saved.startedAt);
    this.endsAt = later(saved.endsAt);
    this.wrong = saved.wrong;
    this.exitAt = later(saved.exitAt);
    this.players = new Map(
      saved.players.map((p) => [
        p.id,
        { ...p, online: false, movedAt: later(p.movedAt), chatAt: later(p.chatAt), pingAt: later(p.pingAt), ties: { ...p.ties, recent: p.ties.recent.map(later), until: later(p.ties.until) } },
      ]),
    );
    this.flags = new Map(saved.flags.map(([flag, raised]) => [flag, later(raised)]));
    // The story may have been edited between the two runs.
    this.found = new Map(saved.found.filter(([id]) => Object.hasOwn(this.story.clues, id)));
    this.items = new Set(saved.items.filter((id) => Object.hasOwn(this.story.items, id)));
    this.threads = saved.threads;
    this.jams = new Map(saved.jams.map(([id, { fails, until }]) => [id, { fails, until: later(until) }]));
    this.solved = new Set(saved.solved);
    this.derived = new Set(saved.derived);
    this.events = new Map(saved.events.map(([i, due]) => [i, due < 0 ? Infinity : later(due)]));
    this.hinted = new Set(saved.hinted);
    this.nudgeAt = later(saved.nudgeAt);
    this.round = saved.round ? { ...saved.round, since: later(saved.round.since), next: later(saved.round.next) } : undefined;
    this.ending = saved.ending ?? undefined;
  }

  get card(): StoryCard {
    const { id, title, synopsis, minutes } = this.story;
    return { id, title, synopsis, minutes };
  }

  get isEmpty(): boolean {
    return this.players.size === 0;
  }

  get anyoneOnline(): boolean {
    return [...this.players.values()].some((p) => p.online);
  }

  get isOver(): boolean {
    return this.phase === 'won' || this.phase === 'lost';
  }

  /** Takes a new seat. Only possible before the clock starts. */
  join(name: string): { id: string; token: string } | 'started' | 'full' {
    if (this.phase !== 'lobby') return 'started';
    if (this.players.size >= MAX_PLAYERS) {
      const idle = [...this.players.values()].find((p) => !p.online);
      if (!idle) return 'full';
      this.players.delete(idle.id);
    }
    const color = [0, 1, 2, 3, 4, 5].find((c) => ![...this.players.values()].some((p) => p.color === c)) ?? 0;
    const player: Player = {
      id: crypto.randomUUID().slice(0, 8),
      token: crypto.randomUUID(),
      name: cleanName(name),
      color,
      online: true,
      stance: this.spawn(color),
      stride: 2,
      movedAt: this.now(),
      board: { notes: [], spots: {}, links: [] },
      chatAt: -Number.MAX_SAFE_INTEGER,
      pingAt: -Number.MAX_SAFE_INTEGER,
      ties: { known: [], recent: [], until: 0 },
    };
    this.players.set(player.id, player);
    this.touched = this.now();
    this.broadcastPlayers();
    return { id: player.id, token: player.token };
  }

  /** Returns to a seat. `takeover` replaces a connection that still looks alive. */
  resume(token: string, takeover: boolean): { id: string; token: string } | 'missing' | 'seat' {
    const player = [...this.players.values()].find((p) => p.token === token);
    if (!player) return 'missing';
    if (player.online && !takeover) return 'seat';
    player.online = true;
    player.movedAt = this.now();
    player.stride = 2;
    this.returning.add(player.id);
    this.touched = this.now();
    this.broadcastPlayers();
    this.moved = true;
    return { id: player.id, token: player.token };
  }

  /** For somebody whose line stayed open while the room was put away. Says whether there is such a player. */
  keep(id: string): boolean {
    const player = this.players.get(id);
    if (player) player.online = true;
    return !!player;
  }

  welcome(id: string): ServerMessage {
    const player = this.players.get(id)!;
    return {
      t: 'welcome',
      code: this.code,
      story: this.card,
      you: { id: player.id, token: player.token },
      phase: this.phase,
      players: this.playerList(),
      team: this.team(),
      board: player.board,
      stance: player.stance,
      endsAt: this.endsAt,
      now: this.now(),
      ...(this.ending && { ending: this.ending }),
    };
  }

  /** Everything a player needs on sitting down: the welcome, then whatever is going on this very moment. */
  arrival(id: string): ServerMessage[] {
    const messages = [this.welcome(id)];
    if (this.phase !== 'playing') return messages;
    const now = this.now();
    if (this.round && this.round.phase !== 'idle') {
      messages.push({ t: 'patrol', phase: this.round.phase, since: this.round.since, now });
    }
    for (const [npc, { to, until }] of this.led) if (until > now) messages.push({ t: 'fx', name: 'lead', npc, to });
    if (this.exitAt) messages.push(this.exitCall());
    return messages;
  }

  disconnect(id: string): void {
    const player = this.players.get(id);
    if (!player?.online) return;
    player.online = false;
    this.touched = this.now();
    this.broadcastPlayers();
    this.moved = true;
  }

  receive(id: string, message: ClientMessage): void {
    const player = this.players.get(id);
    if (!player) return;
    this.tickClock();
    if (message.t === 'board') {
      player.board = message.board;
      return;
    }
    if (message.t === 'leave') {
      if (this.phase === 'lobby') this.players.delete(id);
      else player.online = false;
      this.touched = this.now();
      this.moved = true;
      this.broadcastPlayers();
      return;
    }
    if (message.t === 'start') return this.start(player);
    if (message.t === 'ready') {
      this.built.add(player.id);
      if (this.waiting) this.tickWaiting();
      return;
    }
    if (message.t === 'chat') return this.chat(player, message.text);
    if (this.phase !== 'playing') return;
    if (message.t === 'move') return this.move(player, message);
    if (message.t === 'ping') return this.ping(player, message.at);
    this.touched = this.now();
    if (message.t === 'use') this.use(player, message.id);
    else if (message.t === 'talk') this.talk(player, message.npc, message.topic);
    else if (message.t === 'answer') this.answer(player, message.lock, message.value);
    else if (message.t === 'link') this.link(player, message.a, message.b);
  }

  /** Called several times a second: everything that happens by itself, and everybody's positions. */
  tick(): void {
    if (this.phase === 'playing') this.tickExit();
    this.tickClock();
    this.tickBeat();
    if (this.phase === 'playing') {
      this.tickEvents();
      this.tickRound();
    }
    if (!this.moved || this.phase !== 'playing') return;
    this.moved = false;
    const players = [...this.players.values()]
      .filter((p) => p.online)
      .map((p): [string, number, number, number, number, number] => [
        p.id,
        round(p.stance.p[0]),
        round(p.stance.p[1]),
        round(p.stance.p[2]),
        round(p.stance.yaw),
        p.stance.crouch ? 1 : 0,
      ]);
    this.broadcast({ t: 'snap', players });
  }

  private tickBeat(): void {
    const now = this.now();
    if (this.isOver || now - this.beatAt < BEAT_MS) return;
    this.beatAt = now;
    if (this.phase === 'playing') this.broadcast({ t: 'clock', endsAt: this.endsAt, now });
    else this.broadcastPlayers();
  }

  private tickClock(): void {
    if (this.waiting) this.tickWaiting();
    if (this.phase === 'playing' && this.now() >= this.endsAt) this.finish(false);
  }

  /** Gives the time back in which somebody was still building the room, up to a minute. */
  private tickWaiting(): void {
    const late = [...this.players.values()].some((p) => p.online && !this.built.has(p.id));
    const waited = this.now() - this.startedAt;
    if (late && waited < WAIT_MS) return;
    this.waiting = false;
    const given = Math.min(waited, WAIT_MS);
    this.startedAt += given;
    this.endsAt += given;
    this.broadcast({ t: 'clock', endsAt: this.endsAt, now: this.now() });
  }

  /** Once the way out is open, everybody online has to be in the exit, or the first one out has waited long enough. */
  private tickExit(): void {
    if (!this.flags.has('open:exit')) return;
    const { at, size } = this.layout.exit;
    const online = [...this.players.values()].filter((p) => p.online);
    const out = online.filter(({ stance: { p } }) => Math.abs(p[0] - at[0]) <= size[0] / 2 && Math.abs(p[2] - at[2]) <= size[2] / 2);
    if (!out.length) {
      this.exitAt = 0;
      return;
    }
    if (out.length === online.length) return this.finish(true);
    if (!this.exitAt) {
      this.exitAt = this.now();
      this.broadcast(this.exitCall());
    } else if (this.now() - this.exitAt >= EXIT_MS) this.finish(true);
  }

  private exitCall(): ServerMessage {
    const seconds = Math.max(1, Math.ceil((this.exitAt + EXIT_MS - this.now()) / 1000));
    return { t: 'announce', text: `Somebody is out. The rest of you have ${seconds} seconds to reach the exit.` };
  }

  private tickEvents(): void {
    const now = this.now();
    this.story.events.forEach((event, i) => {
      if (this.phase !== 'playing') return;
      const due = this.events.get(i);
      if (event.every !== undefined) {
        if (!this.holds(event.if)) return void this.events.delete(i);
        if (due === undefined || now >= due) this.events.set(i, now + event.every * 1000 * (2 / 3 + this.random() * (2 / 3)));
        if (due === undefined || now < due) return;
      } else {
        if (due !== undefined) return;
        const raised = event.after && this.flags.get(event.after.flag);
        const ready =
          (event.at !== undefined && now >= this.startedAt + event.at * 1000) ||
          (event.left !== undefined && now >= this.endsAt - event.left * 1000) ||
          (event.after !== undefined && raised !== undefined && now >= raised + event.after.seconds * 1000);
        if (!ready) return;
        this.events.set(i, Infinity);
        if (!this.holds(event.if)) return;
      }
      this.act(undefined, event.do[Math.floor(this.random() * event.do.length)] ?? []);
    });
  }

  private tickRound(): void {
    const patrol = this.layout.patrol;
    const from = patrol && this.flags.get(patrol.from);
    if (!patrol || from === undefined) return;
    const now = this.now();
    if (this.flags.has(patrol.until)) {
      if (this.round && this.round.phase !== 'idle') this.setRound('gone');
      this.round = undefined;
      return;
    }
    this.round ??= { phase: 'idle', since: from, next: from + patrol.first * 1000, caught: [] };
    const round = this.round;
    if (round.phase === 'idle' && now >= round.next) {
      round.next = now + patrol.every * 1000;
      round.caught = [];
      this.setRound('bell');
    } else if (round.phase === 'bell' && now >= round.since + patrol.warning * 1000) {
      this.led.delete(patrol.npc);
      this.setRound('walk');
    }
    if (round.phase !== 'walk') return;
    const walker = patrolAt(patrol, now - round.since);
    if (!walker) return this.setRound('gone');
    if (now - round.since < GRACE_MS) return;
    const boxes = this.layout.boxes.filter((box) => present(box, this.flags));
    for (const player of this.players.values()) {
      if (this.phase !== 'playing') return;
      if (player.online && !this.returning.has(player.id) && !round.caught.includes(player.id) && catches(patrol, walker.at, player.stance, boxes)) {
        round.caught.push(player.id);
        this.seize(player, patrol.caughtAt);
      }
    }
  }

  private setRound(phase: 'bell' | 'walk' | 'gone'): void {
    const now = this.now();
    this.round!.phase = phase === 'gone' ? 'idle' : phase;
    this.round!.since = now;
    this.broadcast({ t: 'patrol', phase, since: now, now });
  }

  private seize(player: Player, { at, yaw }: { at: Vec3; yaw: number }): void {
    const seconds = CAUGHT_MS / 1000;
    player.stance = { p: [...at], yaw, crouch: false };
    // A short allowance, so that steps sent before the news arrived cannot walk on from the new place.
    player.stride = 0;
    player.movedAt = this.now();
    this.moved = true;
    this.send(player.id, { t: 'caught', stance: player.stance, seconds });
    this.broadcast({ t: 'toast', text: `${player.name} was caught. ${seconds} seconds lost.` });
    this.loseTime(CAUGHT_MS);
  }

  private loseTime(ms: number): void {
    this.endsAt -= ms;
    this.broadcast({ t: 'clock', endsAt: this.endsAt, now: this.now() });
    this.tickClock();
  }

  private chat(player: Player, text: string): void {
    const now = this.now();
    const line = clean(text, 200);
    if (!line || now - player.chatAt < CHAT_MS) return;
    player.chatAt = now;
    this.touched = now;
    this.broadcast({ t: 'chat', from: player.name, color: player.color, text: line });
  }

  private ping(player: Player, at: Vec3): void {
    const now = this.now();
    const [x, y, z] = player.stance.p;
    if (now - player.pingAt < PING_MS || Math.hypot(at[0] - x, at[1] - y, at[2] - z) > PING_RANGE) return;
    player.pingAt = now;
    this.broadcast({ t: 'ping', from: player.name, color: player.color, at });
  }

  private start(player: Player): void {
    if (this.phase !== 'lobby' || this.host()?.id !== player.id) return;
    this.phase = 'playing';
    this.startedAt = this.now();
    this.endsAt = this.startedAt + this.story.minutes * 60_000;
    this.touched = this.startedAt;
    this.waiting = true;
    for (const p of this.players.values()) {
      p.stance = this.spawn(p.color);
      p.movedAt = this.startedAt;
      this.send(p.id, { t: 'started', endsAt: this.endsAt, now: this.startedAt, stance: p.stance });
    }
    this.broadcastPlayers();
    this.moved = true;
    const context: Context = { lines: [] };
    for (const id of this.story.start) {
      this.found.set(id, { name: 'everyone' });
      this.apply(this.story.onClue?.[id] ?? [], context);
    }
    this.dirty = true;
    this.settle(context);
  }

  private spawn(seat: number): Stance {
    const { at, yaw } = this.layout.spawn;
    const offset = [0, -0.8, 0.8, -1.6, 1.6, 2.4][seat % 6]!;
    return { p: [at[0] + offset, at[1], at[2]], yaw, crouch: false };
  }

  private move(player: Player, { p, yaw, crouch }: Extract<ClientMessage, { t: 'move' }>): void {
    const now = this.now();
    this.returning.delete(player.id);
    player.stride = Math.min(STRIDE, player.stride + ((now - player.movedAt) / 1000) * PLAYER.speed * 1.4);
    player.movedAt = now;
    const [x, y, z] = player.stance.p;
    const distance = Math.hypot(p[0] - x, p[2] - z);
    // Falling is faster than walking, so only climbing is limited vertically.
    if (distance > player.stride || p[1] - y > 1.2 || p[1] < -0.5 || p[1] > 6 || shutBetween(this.layout, this.flags, player.stance.p, p)) {
      this.send(player.id, { t: 'correct', stance: player.stance });
      return;
    }
    player.stride -= distance;
    player.stance = { p, yaw, crouch };
    this.moved = true;
  }

  private holds(cond: Cond | undefined): boolean {
    if (!cond) return true;
    return (
      (cond.flags?.every((f) => this.flags.has(f)) ?? true) &&
      (cond.clues?.every((c) => this.found.has(c)) ?? true) &&
      (cond.items?.every((i) => this.items.has(i)) ?? true) &&
      !cond.not?.some((n) => this.flags.has(n) || this.found.has(n))
    );
  }

  private use(player: Player, id: string): void {
    const thing = this.layout.interactables.find((i) => i.id === id);
    const rules = this.story.use[id];
    if (!thing || !rules || !present(thing, this.flags)) return;
    const reach = reachOf(thing, player.stance, SLACK);
    if (reach === 'low') return this.send(player.id, { t: 'caption', text: thing.tooLow ?? "You can't reach it from here." });
    if (reach !== 'ok') return;
    const rule = rules.find((r) => this.holds(r.if));
    if (!rule) return;
    this.act(player, rule.do);
  }

  /** Runs effects outside a conversation: what they say appears as a caption. */
  private act(player: Player | undefined, effects: Effect[]): void {
    const context: Context = { player, lines: [] };
    this.apply(effects, context);
    this.settle(context);
    if (player && context.lines.length) this.send(player.id, { t: 'caption', text: context.lines.join(' ') });
  }

  /** Somebody walking a round is not at his post. */
  private canReachNpc(player: Player, npc: NpcSpot): boolean {
    if (!present(npc, this.flags) || (this.round?.phase === 'walk' && this.layout.patrol?.npc === npc.id)) return false;
    const near = (at: Vec3): boolean => {
      const target: Target = { at: [at[0], 0.9, at[2]], size: [0.6, 1.8, 0.6], reach: npc.reach ?? 2.2, crouch: npc.crouch ?? false };
      return reachOf(target, player.stance, SLACK) === 'ok';
    };
    const led = this.led.get(npc.id);
    return near(npc.at) || (!!led && led.until > this.now() && near(led.at));
  }

  private talk(player: Player, id: string, topicId: string | undefined): void {
    const npc = this.layout.npcs.find((n) => n.id === id);
    const script = this.story.npcs[id];
    if (!npc || !script || !this.canReachNpc(player, npc)) return;
    const context: Context = { player, lines: [] };
    if (topicId === undefined) {
      this.apply(script.greeting.find((r) => this.holds(r.if))?.do ?? [], context);
    } else if (topicId === 'nudge' && script.nudge) {
      context.lines.push(this.nudge(npc.id));
    } else {
      const topic = script.topics.find((t) => t.id === topicId && this.holds(t.if));
      if (!topic) return;
      this.apply(topic.do, context);
    }
    this.settle(context);
    const topics = script.topics.filter((t) => this.holds(t.if)).map(({ id, label }) => ({ id, label }));
    if (script.nudge) topics.push({ id: 'nudge', label: script.nudge });
    this.send(player.id, { t: 'talk', npc: id, name: npc.name, lines: context.lines, topics });
  }

  /** Help for the step the team is on: vague the first time, plain and pointing the way after that. */
  private nudge(npc: string): string {
    const step = this.story.nudges.findIndex((n) => this.holds(n.if) && !this.holds(n.done));
    const nudge = this.story.nudges[step];
    if (!nudge) {
      this.lead(npc, 'exit');
      return 'You have everything you need. Now tell it as it happened.';
    }
    const now = this.now();
    if (now < this.nudgeAt) return 'Patience. Try what I told you first, then ask me again.';
    this.nudgeAt = now + NUDGE_COOLDOWN_MS;
    if (!this.hinted.has(step)) {
      this.hinted.add(step);
      return nudge.hint;
    }
    if (nudge.lead) this.lead(npc, nudge.lead);
    return nudge.say;
  }

  private lead(npc: string, to: string): void {
    const target = this.layout.interactables.find((i) => i.id === to);
    if (!target) return;
    this.led.set(npc, { to, at: target.at, until: this.now() + LEAD_MS });
    this.broadcast({ t: 'fx', name: 'lead', npc, to });
  }

  private apply(effects: Effect[], context: Context): void {
    const { player } = context;
    for (const effect of effects) {
      if ('say' in effect) context.lines.push(effect.say);
      else if ('clue' in effect) this.discover(effect.clue, context);
      else if ('flag' in effect) this.raise(effect.flag);
      else if ('give' in effect) {
        if (this.flags.has(`got:${effect.give}`)) continue;
        this.raise(`got:${effect.give}`);
        this.items.add(effect.give);
        this.broadcast({ t: 'toast', text: `${player ? `${player.name} picked up` : 'Now in your hands'}: ${this.story.items[effect.give]!.name}` });
      } else if ('take' in effect) {
        if (this.items.delete(effect.take)) this.dirty = true;
      } else if ('lock' in effect) {
        const lock = this.story.locks[effect.lock]!;
        if (player) this.send(player.id, { t: 'lock', lock: view(effect.lock, lock), jammedUntil: this.jams.get(effect.lock)?.until ?? 0 });
      } else if ('lead' in effect) this.lead(...effect.lead);
      else if ('tune' in effect) this.broadcast({ t: 'fx', name: 'tune', notes: effect.tune });
      else if ('announce' in effect) this.broadcast({ t: 'announce', ...(effect.who && { who: effect.who }), text: effect.announce });
      else {
        const at = this.layout.interactables.find((i) => i.id === effect.at)?.at;
        this.broadcast({ t: 'fx', name: effect.fx, ...(at && { at }) });
      }
    }
  }

  private raise(flag: string): void {
    if (this.flags.has(flag)) return;
    this.flags.set(flag, this.now());
    this.dirty = true;
  }

  private discover(id: string, context: Context): void {
    if (this.found.has(id)) return;
    const { player } = context;
    this.found.set(id, player ? { name: player.name, id: player.id } : { name: 'the room' });
    this.dirty = true;
    const clue = this.clue(id);
    this.broadcast({ t: 'toast', text: `New on the board: ${clue.title}` });
    // Spoken lines were just heard, and an insight arrives with the string that earned it.
    if (player && clue.style !== 'voice' && clue.style !== 'insight') this.send(player.id, { t: 'read', clue });
    // Whoever was not there gets the gist of it.
    if (player && clue.style === 'voice') {
      this.broadcast({ t: 'announce', who: `${player.name} hears`, text: excerpt(clue.text) }, player.id);
    }
    this.apply(this.story.onClue?.[id] ?? [], context);
  }

  /** Draws conclusions and shares what changed. */
  private settle(context: Context): void {
    const rules = this.story.derived ?? [];
    // One conclusion can be what another one waits for.
    for (let i = 0; i < rules.length; i++) {
      if (this.derived.has(i) || !this.holds(rules[i]!.if)) continue;
      this.derived.add(i);
      this.apply(rules[i]!.do, context);
      i = -1;
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.broadcast({ t: 'team', team: this.team() });
  }

  /** Whether something within the player's reach would open this lock's panel right now. */
  private offered(player: Player, lock: string): boolean {
    const opens = (rule: Rule | undefined): boolean => !!rule?.do.some((e) => 'lock' in e && e.lock === lock);
    const current = (rules: Rule[] | undefined): Rule | undefined => rules?.find((r) => this.holds(r.if));
    return (
      this.layout.interactables.some(
        (thing) =>
          present(thing, this.flags) &&
          opens(current(this.story.use[thing.id])) &&
          reachOf(thing, player.stance, SLACK) === 'ok',
      ) ||
      this.layout.npcs.some((npc) => {
        const script = this.story.npcs[npc.id];
        const willing = opens(current(script?.greeting)) || script?.topics.some((t) => this.holds(t.if) && opens(t));
        return willing && this.canReachNpc(player, npc);
      })
    );
  }

  private answer(player: Player, id: string, value: LockAnswer): void {
    const lock = Object.hasOwn(this.story.locks, id) ? this.story.locks[id] : undefined;
    if (!lock) return;
    const reply = (ok: boolean, message: string, jammedUntil = 0, hunch = false): void =>
      this.send(player.id, { t: 'result', lock: id, ok, ...(hunch && { hunch }), message, jammedUntil });
    // Two players can have the same panel open.
    if (this.solved.has(id)) return reply(true, 'Somebody has already done it.');
    if (!this.offered(player, id)) return;

    const now = this.now();
    const jam = this.jams.get(id) ?? { fails: 0, until: 0 };
    if (now < jam.until) return reply(false, 'Give it a moment. It is still jammed.', jam.until);
    this.jams.set(id, jam);

    let refused = lock.refused;
    let right = false;
    const raised: Effect[] = [];
    if (lock.kind === 'statement') {
      const lines = claims(value);
      const good = lock.questions.filter((q, i) => holdsUp(q, lines[i], this.found)).length;
      if (good < lock.questions.length || lines.length !== lock.questions.length) {
        refused += ` ${good} of ${lock.questions.length} lines hold up.`;
      } else {
        right = true;
        lock.questions.forEach((q, i) => {
          const flag = q.raises?.[lines[i]!.pick];
          if (flag) raised.push({ flag });
        });
      }
    } else if (matches(lock, value)) {
      if (!lock.knows.every((c) => this.found.has(c))) {
        jam.until = now + HUNCH_JAM_MS;
        return reply(false, lock.hunch ?? 'You have the right idea, but not the reason. Find out why first.', jam.until, true);
      }
      right = true;
    }
    if (right) {
      this.solved.add(id);
      reply(true, lock.solved);
      // Anybody else at the same panel sees it open instead of working on.
      this.broadcast({ t: 'result', lock: id, ok: true, message: `${player.name} got there first. ${lock.solved}`, jammedUntil: 0 }, player.id);
      this.broadcast({ t: 'fx', name: 'unlock' });
      return this.act(player, [...raised, ...lock.onSolve]);
    }
    if (lock.gentle) {
      jam.until = now + GENTLE_JAM_MS;
      return reply(false, refused, jam.until);
    }
    jam.fails++;
    jam.until = now + Math.min(JAM_MS * 2 ** (jam.fails - 1), JAM_MAX_MS);
    this.wrong++;
    reply(false, refused, jam.until);
    this.broadcast({ t: 'toast', text: `Wrong answer. ${PENALTY_MS / 1000} seconds lost.` });
    this.loseTime(PENALTY_MS);
  }

  private link(player: Player, a: string, b: string): void {
    const reply = (ok: boolean, message: string): void => this.send(player.id, { t: 'linked', a, b, ok, message });
    const { ties } = player;
    const now = this.now();
    const wait = (): string => `Try again in ${Math.ceil((ties.until - now) / 1000)} seconds, and read the cards meanwhile.`;
    if (a === b || !this.found.has(a) || !this.found.has(b)) return reply(false, 'Both cards have to be on the board.');
    if (now < ties.until) return reply(false, `The strings are in a tangle. ${wait()}`);

    const same = (x: string, y: string): boolean => (x === a && y === b) || (x === b && y === a);
    const insight = this.story.insights.find((i) => i.pairs.some(([x, y]) => same(x, y)));
    if (insight) {
      const { title } = this.story.clues[insight.clue]!;
      if (this.threads.some((t) => same(t.a, t.b))) return reply(true, `That string is already there: ${title}`);
      const known = this.found.has(insight.clue);
      reply(true, known ? `Yes, that proves it too. You had already worked it out: ${title}` : `It fits: ${title}`);
      this.threads.push({ a, b, insight: insight.clue, by: player.name, player: player.id });
      this.dirty = true;
      return this.act(player, known ? [] : [{ clue: insight.clue }, ...(insight.do ?? [])]);
    }

    const nothing = 'You hold them side by side. Nothing.';
    const pair = JSON.stringify([a, b].sort());
    if (ties.known.includes(pair)) return reply(false, nothing);
    ties.known.push(pair);
    ties.recent = [...ties.recent.filter((at) => now - at < TIES.windowMs), now];
    if (ties.recent.length < TIES.max) return reply(false, nothing);
    ties.recent = [];
    ties.until = now + TIES.blockMs;
    reply(false, `${nothing} That is a lot of guessing, and now the strings are in a tangle. ${wait()}`);
  }

  private finish(won: boolean): void {
    if (this.phase !== 'playing') return;
    this.phase = won ? 'won' : 'lost';
    this.touched = this.now();
    const endings = won ? this.story.won : this.story.lost;
    const { title, paragraphs } = endings.find((e) => this.holds(e.if)) ?? endings.at(-1)!;
    this.ending = {
      won,
      title,
      paragraphs,
      stats: {
        clues: this.found.size,
        of: Object.keys(this.story.clues).length,
        seconds: Math.round((Math.min(this.now(), this.endsAt) - this.startedAt) / 1000),
        wrong: this.wrong,
      },
      deeds: [...this.players.values()].map(({ id, name, color }) => ({
        name,
        color,
        // Insights are counted as threads.
        clues: [...this.found].filter(([clue, by]) => by.id === id && this.story.clues[clue]!.style !== 'insight').length,
        threads: this.threads.filter((t) => t.player === id).length,
      })),
    };
    this.broadcast({ t: 'end', ending: this.ending });
  }

  private clue(id: string): Clue {
    return { id, by: this.found.get(id)!.name, ...this.story.clues[id]! };
  }

  private team(): TeamState {
    return {
      flags: [...this.flags.keys()],
      clues: [...this.found.keys()].map((id) => this.clue(id)),
      items: [...this.items].map((id) => ({ id, ...this.story.items[id]! })),
      threads: this.threads.map(({ a, b, insight, by }) => ({ a, b, insight, by })),
    };
  }

  private host(): Player | undefined {
    const all = [...this.players.values()];
    return all.find((p) => p.online) ?? all[0];
  }

  private playerList(): PlayerInfo[] {
    const host = this.host()?.id;
    return [...this.players.values()].map(({ id, name, color, online }) => ({ id, name, color, online, host: id === host }));
  }

  private broadcastPlayers(): void {
    this.broadcast({ t: 'players', players: this.playerList() });
  }

  private broadcast(message: ServerMessage, except?: string): void {
    for (const p of this.players.values()) if (p.online && p.id !== except) this.send(p.id, message);
  }
}

/**
 * Whether a closed door stands between two places a body reports one after the other. Browsers simulate the body, and
 * their news of an opened door is never older than ours, so an honest one cannot do this. Things that appear later
 * (`showIf`) can appear on top of somebody, so they do not count.
 */
export function shutBetween(layout: Layout, flags: { has(flag: string): boolean }, from: Vec3, to: Vec3): Box | undefined {
  const waist = ([x, y, z]: Vec3): Vec3 => [x, y + WAIST, z];
  return layout.boxes.find((box) => box.hideIf && !box.showIf && box.solid !== false && present(box, flags) && crosses(waist(from), waist(to), box));
}

/** The first sentences of something said, with its quotation marks closed again. */
export function excerpt(text: string): string {
  let short = '';
  for (const [sentence] of text.matchAll(/.+?(?:[.!?]+"?(?=\s|$)|$)/gs)) {
    short += sentence;
    if (short.length >= EXCERPT) break;
  }
  if (short.length >= text.length) return text;
  return `${short.trim()}${(short.split('"').length - 1) % 2 ? '"' : ''} ...`;
}

const round = (n: number): number => Math.round(n * 100) / 100;

export function cleanName(name: string): string {
  return clean(name, 18) || 'Stranger';
}
