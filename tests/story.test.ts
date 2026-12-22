import { describe, expect, test } from 'bun:test';
import { Room } from '../server/room.ts';
import { STORIES } from '../server/story/index.ts';
import type { ClientMessage, ServerMessage, StoryId } from '../src/shared/protocol.ts';

/** A room with one seated player, a clock the test controls, and everything the player was sent. */
function play(story: StoryId) {
  let now = 1_000_000;
  const inbox: ServerMessage[] = [];
  let me = '';
  const room = new Room('TEST1', STORIES[story], (to, message) => {
    if (to === me || me === '') inbox.push(message);
  }, () => now);
  const seat = room.join('Asha');
  if (typeof seat === 'string') throw new Error(seat);
  me = seat.id;
  room.receive(me, { t: 'start' });
  room.receive(me, { t: 'ready' });

  const send = (message: ClientMessage) => room.receive(me, message);
  const last = <T extends ServerMessage['t']>(t: T) =>
    inbox.findLast((m) => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
  const state = () => room.welcome(me) as Extract<ServerMessage, { t: 'welcome' }>;

  const api = {
    room,
    inbox,
    send,
    last,
    state,
    wait: (ms: number) => void (now += ms),
  };
  return api;
}

describe('seats', () => {
  test('nobody new can join once the clock is running, and a dropped player gets their seat back', () => {
    let now = 0;
    const room = new Room('TEST2', STORIES.circus, () => {}, () => now);
    const host = room.join('Asha');
    const guest = room.join('Ravi');
    if (typeof host === 'string' || typeof guest === 'string') throw new Error('no seat');

    room.receive(guest.id, { t: 'start' });
    expect(room.phase).toBe('lobby');
    room.receive(host.id, { t: 'start' });
    expect(room.phase).toBe('playing');
    expect(room.join('Latecomer')).toBe('started');

    room.receive(guest.id, { t: 'board', board: { notes: [{ id: 'n1', text: 'check the clock' }], spots: {}, links: [] } });
    room.disconnect(guest.id);
    now += 90_000;
    expect(room.resume('not-a-token', true)).toBe('missing');
    expect(room.resume(guest.token, false)).toEqual(guest);
    const back = room.welcome(guest.id);
    expect(back).toMatchObject({ phase: 'playing', board: { notes: [{ text: 'check the clock' }] } });
  });

  test('a connected seat is only taken over on request', () => {
    const room = new Room('TEST3', STORIES.ward, () => {});
    const seat = room.join('Asha');
    if (typeof seat === 'string') throw new Error(seat);
    expect(room.resume(seat.token, false)).toBe('seat');
    expect(room.resume(seat.token, true)).toEqual(seat);
  });

  test('the game is lost when the clock runs out', () => {
    const g = play('ward');
    g.wait(STORIES.ward.minutes * 60_000);
    g.room.tick();
    expect(g.last('end')!.ending.won).toBe(false);
  });

  test('moving faster than a person can is put back', () => {
    const g = play('circus');
    const { p } = g.state().stance;
    g.send({ t: 'move', p: [p[0] + 6, 0, p[2]], yaw: 0, crouch: false });
    expect(g.last('correct')!.stance.p).toEqual(p);
  });
});
