import { Room, shutBetween } from '../server/room.ts';
import { STORIES } from '../server/story/index.ts';
import type { Story } from '../server/story/types.ts';
import type { Layout, Vec3 } from '../src/shared/layout.ts';
import type { ClientMessage, LockAnswer, ServerMessage, StoryId } from '../src/shared/protocol.ts';
import { SPOTS, type Spot } from './spots.ts';

type Message<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;

export type PlayOptions = {
  /** Names of everybody at the table. The first one hosts and is the player the helpers drive. */
  players?: string[];
  /** Set false to stay in the lobby. */
  start?: boolean;
  /** Set false for players whose browsers never say that the room is built. */
  ready?: boolean;
  /** Replaces Math.random in the room. */
  random?: () => number;
};

/**
 * A room driven by a script: the first player walks, uses, talks and answers, on a clock the test controls.
 * The clock only moves in `wait` and `goTo`, and the room ticks along with it, so events and rounds happen.
 */
export function play(source: StoryId | { story: Story; layout: Layout; spots: Record<string, Spot> }, options: PlayOptions = {}) {
  const custom = typeof source === 'string' ? undefined : source;
  const story = custom?.story ?? STORIES[source as StoryId];
  const spots: Record<string, Spot> = custom?.spots ?? SPOTS[source as StoryId];

  let now = 1_000_000;
  const inboxes = new Map<string, ServerMessage[]>();
  const inboxOf = (id: string): ServerMessage[] => {
    let box = inboxes.get(id);
    if (!box) inboxes.set(id, (box = []));
    return box;
  };
  const room = new Room('TEST1', story, (to, message) => void inboxOf(to).push(message), () => now, custom?.layout, options.random);
  /** Player ids, in the order of `options.players`. */
  const ids = (options.players ?? ['Asha']).map((name) => {
    const seat = room.join(name);
    if (typeof seat === 'string') throw new Error(seat);
    return seat.id;
  });
  const me = ids[0]!;
  const inbox = inboxOf(me);
  if (options.start !== false) {
    room.receive(me, { t: 'start' });
    if (options.ready !== false) for (const id of ids) room.receive(id, { t: 'ready' });
  }

  const send = (message: ClientMessage, as = me): void => room.receive(as, message);
  const last = <T extends ServerMessage['t']>(t: T, as = me) => inboxOf(as).findLast((m) => m.t === t) as Message<T> | undefined;
  const state = (as = me) => room.welcome(as) as Message<'welcome'>;

  /** Sends and returns only what came back to the sender because of it. */
  const ask = (message: ClientMessage, as = me): ServerMessage[] => {
    const box = inboxOf(as);
    const before = box.length;
    send(message, as);
    return box.slice(before);
  };

  const wait = (ms: number): void => {
    for (let left = ms; left > 0; left -= 250) {
      now += Math.min(250, left);
      room.tick();
    }
  };

  /** A place to go by on the way, when a closed door stands right between. Walls are tested with real bodies elsewhere. */
  const around = (from: Vec3, to: Vec3): Vec3 | undefined => {
    const flags = new Set(state().team.flags);
    const { layout } = room;
    if (!shutBetween(layout, flags, from, to)) return;
    for (let r = 1; r < 12; r++) {
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const by: Vec3 = [(from[0] + to[0]) / 2 + Math.sin(a) * r, 0, (from[2] + to[2]) / 2 + Math.cos(a) * r];
        if (!shutBetween(layout, flags, from, by) && !shutBetween(layout, flags, by, to)) return by;
      }
    }
    throw new Error(`a closed door on every way from ${from} to ${to}`);
  };

  /** Walks in a straight line, through walls but round closed doors, at a pace the server accepts. Takes a spot's name or a place. */
  const goTo = (to: string | Spot, as = me): void => {
    const spot = typeof to === 'string' ? spots[to] : to;
    if (!spot) throw new Error(`no spot for ${String(to)}`);
    const [x, y, z, crouch = false] = spot;
    const by = around(state(as).stance.p, [x, 0, z]);
    if (by) goTo([...by], as);
    for (let step = 0; step < 1000; step++) {
      const [px, py, pz] = state(as).stance.p;
      const distance = Math.hypot(x - px, z - pz);
      const k = distance > 1 ? 1 / distance : 1;
      const ny = k < 1 ? 0 : Math.min(y, py + 1);
      now += 400;
      send({ t: 'move', p: [px + (x - px) * k, ny, pz + (z - pz) * k], yaw: 0, crouch }, as);
      room.tick();
      const { p } = state(as).stance;
      if (p[0] === x && p[1] === y && p[2] === z) return;
      if (room.isOver) return;
    }
    throw new Error(`could not get to ${String(to)}`);
  };

  return {
    room,
    ids,
    inbox,
    inboxOf,
    send,
    ask,
    last,
    state,
    goTo,
    wait,
    now: () => now,
    /** Walks to a thing and uses it. Returns what the server answered. */
    use(id: string, as = me): ServerMessage[] {
      goTo(id, as);
      return ask({ t: 'use', id }, as);
    },
    /** Walks to somebody and talks. Returns their lines, or undefined when they (or the topic) are not available. */
    talk(npc: string, topic?: string, as = me): string[] | undefined {
      goTo(npc, as);
      const replies = ask({ t: 'talk', npc, ...(topic && { topic }) }, as);
      return (replies.findLast((m) => m.t === 'talk') as Message<'talk'> | undefined)?.lines;
    },
    /** Walks to the thing that holds a lock and tries an answer. Throws when the server says nothing at all. */
    answer(at: string, lock: string, value: LockAnswer, as = me): Message<'result'> {
      goTo(at, as);
      const result = ask({ t: 'answer', lock, value }, as).findLast((m) => m.t === 'result');
      if (!result) throw new Error(`no answer from lock ${lock}: out of reach, not offered here yet, or already open`);
      return result as Message<'result'>;
    },
    /** Hands in a statement, one [option, proof clue] for each question. */
    statement(at: string, lock: string, lines: [pick: number, proof: string][], as = me): Message<'result'> {
      return this.answer(at, lock, lines.map(([pick, proof]) => ({ pick, proof })), as);
    },
    /** Ties two clues together on the board. */
    link(a: string, b: string, as = me): Message<'linked'> {
      const result = ask({ t: 'link', a, b }, as).findLast((m) => m.t === 'linked');
      if (!result) throw new Error(`no reply to tying ${a} and ${b}`);
      return result as Message<'linked'>;
    },
    /** Ids of the clues that opened in front of a player, in order. */
    read: (as = me): string[] => inboxOf(as).flatMap((m) => (m.t === 'read' ? [m.clue.id] : [])),
    /** Walks everybody (or the players given) into the exit zone. */
    leave(who: string[] = ids): void {
      const [x, , z] = room.layout.exit.at;
      for (const id of who) goTo([x, 0, z], id);
      room.tick();
    },
    clues: (): string[] => state().team.clues.map((c) => c.id),
    flags: (): string[] => state().team.flags,
    items: (): string[] => state().team.items.map((i) => i.id),
  };
}
