import { describe, expect, test } from 'bun:test';
import { bearing, curve, edge, nearest, pace, padFamily, steady, viewAngle, whence, type Box } from '../src/feel.ts';
import { means, setPref, defaultKeys } from '../src/preferences.ts';

describe('sticks', () => {
  test('a resting stick does nothing, a full one goes all the way', () => {
    expect(steady(0.1, -0.1).size).toBe(0);
    expect(steady(1, 0)).toEqual({ x: 1, y: 0, size: 1 });
    // Corners of a square stick are not faster than its sides.
    const corner = steady(1, 1);
    expect(Math.hypot(corner.x, corner.y)).toBeCloseTo(1);
    expect(steady(Number.NaN, 0).size).toBe(0);
  });

  test('starts from zero at the rim of the dead zone and keeps the direction', () => {
    expect(steady(0.16, 0).size).toBeLessThan(0.02);
    const { x, y } = steady(0.3, -0.4);
    expect(x / y).toBeCloseTo(-0.75);
  });

  test('walking is never slower than a creep and never faster than a walk', () => {
    expect(pace(0)).toBe(0);
    expect(pace(0.01)).toBeGreaterThan(0.2);
    expect(pace(1)).toBe(1);
  });

  test('looking is fine in the middle and quick at the edge', () => {
    expect(curve(0.3)).toBeLessThan(0.15);
    expect(curve(1)).toBeCloseTo(1);
    for (let i = 1; i <= 10; i++) expect(curve(i / 10)).toBeGreaterThan(curve((i - 1) / 10));
    expect(edge(0)).toBe(1);
    expect(edge(5)).toBeCloseTo(1.7);
  });
});

describe('the nearest control in a direction', () => {
  const box = (left: number, top: number, width = 40, height = 20): Box => ({ left, top, right: left + width, bottom: top + height });
  const me = box(100, 100);

  test('goes straight ahead before it goes aslant', () => {
    const boxes = [box(160, 160), box(220, 100), box(40, 100), box(100, 40)];
    expect(nearest(me, boxes, 'right')).toBe(1);
    expect(nearest(me, boxes, 'left')).toBe(2);
    expect(nearest(me, boxes, 'up')).toBe(3);
    expect(nearest(me, boxes, 'down')).toBe(0);
  });

  test('stays when nothing lies that way', () => {
    expect(nearest(me, [box(10, 100)], 'right')).toBe(-1);
    expect(nearest(me, [], 'up')).toBe(-1);
  });

  test('finds cards that overlap', () => {
    expect(nearest(me, [box(120, 105)], 'right')).toBe(0);
  });
});

describe('directions', () => {
  test('the arrow points to the sound, whichever way the player looks', () => {
    expect(bearing([0, 0, 0], 0, [0, 0, -5])).toBeCloseTo(0);
    expect(bearing([0, 0, 0], 0, [5, 0, 0])).toBeCloseTo(Math.PI / 2);
    // Turned left, to the west: what was ahead is now on the right.
    expect(bearing([0, 0, 0], Math.PI / 2, [0, 0, -5])).toBeCloseTo(Math.PI / 2);
    expect(Math.abs(bearing([0, 0, 0], 0, [0, 0, 5]))).toBeCloseTo(Math.PI);
  });

  test('and the words name the wind', () => {
    expect(whence([0, 0, 0], [0, 0, -5])).toBe('from the north');
    expect(whence([0, 0, 0], [5, 0, 1])).toBe('from the east');
    expect(whence([0, 0, 0], [-5, 0, 1])).toBe('from the west');
    expect(whence([0, 0, 0], [0.1, 0, 5])).toBe('from the south');
    expect(whence([0, 0, 0], [-0.1, 0, 5])).toBe('from the south');
    expect(whence([0, 0, 0], [1, 1, 0])).toBe('close by');
  });
});

test('a wide phone sees no wider than a wide screen', () => {
  expect(viewAngle(72, 16 / 9)).toBe(72);
  const across = (fov: number, aspect: number) => Math.atan(Math.tan((fov * Math.PI) / 360) * aspect);
  expect(across(viewAngle(72, 2.3), 2.3)).toBeCloseTo(across(72, 1.9));
});

test('keys mean what the player chose, at once', () => {
  expect(means('KeyE', 'use')).toBe(true);
  setPref('keys', { ...defaultKeys(), use: ['KeyR'] });
  expect(means('KeyE', 'use')).toBe(false);
  expect(means('KeyR', 'use')).toBe(true);
  setPref('keys', defaultKeys());
});

test('knows whose buttons it is naming', () => {
  expect(padFamily('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('playstation');
  expect(padFamily('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('nintendo');
  expect(padFamily('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe('xbox');
});
