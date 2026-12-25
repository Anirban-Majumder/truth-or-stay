import { expect, test } from 'bun:test';
import { House, IDLE_MS, type Line, newCode, newSeat } from '../server/house.ts';
import type { SavedRoom } from '../server/room.ts';
import { PING, PONG, tidyCode } from '../src/shared/line.ts';
import type { ClientMessage, ServerMessage } from '../src/shared/protocol.ts';

/** A browser at the only room its line leads to, as on Cloudflare: see cloud/worker.ts. */
function visit(house: House, door: string) {
  const got: (ServerMessage | string)[] = [];
  const line: Line & { closed?: number } = {
    data: newSeat(undefined, door),
    send: (text) => got.push(text === PONG ? text : (JSON.parse(text) as ServerMessage)),
    close: (code) => (line.closed = code!),
  };
  const last = <T extends ServerMessage['t']>(t: T) => got.findLast((m) => typeof m !== 'string' && m.t === t) as Extract<ServerMessage, { t: T }>;
  return { line, got, last, say: (message: ClientMessage) => house.hear(line, JSON.stringify(message)) };
}

const create = { t: 'create', story: 'circus', name: 'Asha' } as const;
const saved = (house: House, savedAt = Date.now()): SavedRoom => ({ ...(JSON.parse(JSON.stringify(house.rooms.get('AAAAA')!.save())) as SavedRoom), savedAt });

test('a line with a door opens that room, once', () => {
  const house = new House();
  const host = visit(house, 'AAAAA');
  host.say(create);
  const { you, code } = host.last('welcome');
  expect(code).toBe('AAAAA');
  host.say(create);
  expect(host.last('welcome')).toMatchObject({ you, players: [{ name: 'Asha' }] });
  expect(house.rooms.size).toBe(1);

  const stranger = visit(house, 'AAAAA');
  stranger.say(create);
  expect(stranger.last('error').reason).toBe('busy');
  expect(house.rooms.get('AAAAA')!.anyoneOnline).toBe(true);
});

test('a lobby that is put away and taken out again has not lost anybody whose line is open', () => {
  const before = new House();
  const [host, guest] = [visit(before, 'AAAAA'), visit(before, 'AAAAA')];
  host.say(create);
  guest.say({ t: 'join', code: 'AAAAA', name: 'Ravi' });
  const save = saved(before);

  const after = new House();
  after.open('AAAAA', 'circus', save, 0);
  after.keep(host.line);
  after.tick();
  host.say({ t: 'chat', text: 'x' });
  expect(after.rooms.get('AAAAA')!.anyoneOnline).toBe(true);
  // Ravi's line did not last.
  after.tick();
  expect(host.last('players').players.map((p) => [p.name, p.online])).toEqual([['Asha', true], ['Ravi', false]]);
  host.say({ t: 'start' });
  expect(host.last('started')).toBeDefined();
});

test('the clock of a game runs on while everybody is away, and only a server that was cut off gives time back', () => {
  const before = new House();
  const host = visit(before, 'AAAAA');
  host.say(create);
  host.say({ t: 'start' });
  const { endsAt } = host.last('started');
  const save = saved(before, Date.now() - 60_000);
  const [left, cut] = [new House(), new House()];
  const ends = (house: House, lost?: number) => house.open('AAAAA', 'circus', save, lost).save().endsAt;
  expect(ends(left, 0)).toBe(endsAt);
  expect(ends(cut) - endsAt).toBeGreaterThanOrEqual(60_000);

  // Everybody stayed away for good: the game ends by itself, and later the room goes.
  const late = new House();
  late.open('AAAAA', 'circus', { ...save, endsAt: Date.now() - 1 }, 0);
  late.tick();
  expect(late.rooms.get('AAAAA')!.phase).toBe('lost');
  late.rooms.get('AAAAA')!.touched -= IDLE_MS + 1;
  late.tick();
  expect(late.rooms.size).toBe(0);
});

test('a ping is answered, codes are tidied, and new ones have five signs', () => {
  const house = new House();
  const { line, got } = visit(house, 'AAAAA');
  house.hear(line, PING);
  expect(got).toEqual([PONG]);
  expect(tidyCode(' ab-c 2e ')).toBe('ABC2E');
  for (let i = 0; i < 200; i++) expect(newCode()).toMatch(/^[A-HJ-NP-Z2-9]{5}$/);
});
