import { expect, test } from 'bun:test';
import { another } from '../src/picture.ts';

test('a picture lost now and then is drawn again; lost again and again, the player is asked', () => {
  const start = 1_000_000_000;
  let loss = another(null, start);
  expect(loss.often).toBe(false);
  loss = another(loss.kept, start + 20_000);
  expect(loss.often).toBe(false);
  expect(another(loss.kept, start + 40_000).often).toBe(true);
  // An hour later it is all forgotten.
  loss = another(loss.kept, start + 3_600_000);
  expect(loss).toEqual({ kept: String(start + 3_600_000), often: false });
  expect(another('nonsense,NaN,', start).often).toBe(false);
});
