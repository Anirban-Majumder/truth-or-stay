import { expect, test } from 'bun:test';
import { startServer } from '../server/app.ts';
import { addressOf, LIMITS, Visitors } from '../server/visitors.ts';
import type { ServerMessage } from '../src/shared/protocol.ts';

test('an address gets its allowance, and a new one when the window is over', () => {
  let now = 0;
  const visitors = new Visitors(() => now);
  for (let i = 0; i < LIMITS.rooms; i++) expect(visitors.take('a', 'rooms')).toBe(true);
  expect(visitors.take('a', 'rooms')).toBe(false);
  expect(visitors.take('b', 'rooms')).toBe(true);
  expect(visitors.take(undefined, 'rooms')).toBe(true);
  now += LIMITS.windowMs + 1;
  expect(visitors.take('a', 'rooms')).toBe(true);
});

test('open connections are counted for as long as they last', () => {
  let now = 0;
  const visitors = new Visitors(() => now);
  for (let i = 0; i < LIMITS.sockets; i++) visitors.take('a', 'sockets');
  now += LIMITS.windowMs + 1;
  visitors.tidy();
  expect(visitors.spent('a', 'sockets')).toBe(true);
  visitors.left('a');
  expect(visitors.take('a', 'sockets')).toBe(true);
});

test('only the last hop of the forwarded address is believed', () => {
  expect(addressOf(new Headers({ 'x-forwarded-for': 'made-up, 203.0.113.9' }))).toBe('203.0.113.9');
  expect(addressOf(new Headers())).toBeUndefined();
});

test('a stranger cannot fill the house, and does not get in the way of others', async () => {
  const { port, stop } = startServer(0);
  const ask = (address: string, message: object) =>
    new Promise<ServerMessage>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'x-forwarded-for': address } } as never);
      ws.onopen = () => ws.send(JSON.stringify(message));
      ws.onerror = () => reject(new Error('refused'));
      ws.onmessage = (event) => {
        resolve(JSON.parse(String(event.data)) as ServerMessage);
        ws.close();
      };
    });
  const create = { t: 'create', story: 'circus', name: 'A' };
  for (let i = 0; i < LIMITS.rooms; i++) expect((await ask('198.51.100.1', create)).t).toBe('welcome');
  expect(await ask('198.51.100.1', create)).toMatchObject({ t: 'error', reason: 'busy' });
  expect((await ask('198.51.100.2', create)).t).toBe('welcome');
  const guess = { t: 'join', code: 'AAAAA', name: 'A' };
  for (let i = 0; i < LIMITS.misses; i++) expect(await ask('198.51.100.3', guess)).toMatchObject({ reason: 'missing' });
  expect(await ask('198.51.100.3', guess)).toMatchObject({ reason: 'busy' });
  stop();
});
