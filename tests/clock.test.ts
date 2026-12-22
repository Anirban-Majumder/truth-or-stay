import { expect, test } from 'bun:test';
import { ServerClock } from '../src/clock.ts';

test('a message that waited in a busy phone does not move the clock', () => {
  const clock = new ServerClock();
  // This machine's clock is 1000 behind the server's, and the line takes 40.
  clock.hear(5000, 4040);
  expect(clock.here(9000)).toBe(8040);
  clock.hear(10_000, 29_000);
  expect(clock.here(9000)).toBe(8040);
  clock.hear(15_000, 14_020);
  expect(clock.here(9000)).toBe(8020);
});

test('a machine whose clock stood still while it slept catches up at once, and one that was wrong after a few messages', () => {
  const clock = new ServerClock();
  clock.hear(5000, 4000);
  clock.hear(65_000, 4500);
  expect(clock.here(65_000)).toBe(4500);
  for (let i = 0; i < 5; i++) clock.hear(100_000 + i, 200_000 + i);
  expect(clock.here(100_000)).toBe(200_000);
  clock.forget();
  clock.hear(1, 1);
  expect(clock.here(7)).toBe(7);
});
