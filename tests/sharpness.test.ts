import { expect, test } from 'bun:test';
import { SETTINGS, sharpness } from '../src/world/quality.ts';

const { medium, high } = SETTINGS;

test('a phone is drawn at the pixels its screen really has', () => {
  // 800 x 360 CSS pixels on a 2000 x 900 screen.
  expect(sharpness(medium, 800, 360, 2.5)).toBe(2.5);
  // The sharpest phones stop at the budget, still far above one for one.
  const best = sharpness(medium, 932, 430, 3);
  expect(best).toBeGreaterThan(2.4);
  expect(932 * 430 * best * best).toBeLessThanOrEqual(2.6e6 + 1);
});

test('no screen gets less than it had before', () => {
  for (const [width, height, native] of [[1920, 1080, 1], [2560, 1440, 1], [3840, 2160, 1], [1440, 900, 2], [1280, 720, 1.5], [360, 800, 3]] as const) {
    expect(sharpness(medium, width, height, native)).toBeGreaterThanOrEqual(1);
    expect(sharpness(high, width, height, native)).toBeGreaterThanOrEqual(Math.min(native, 1.5));
    expect(sharpness(high, width, height, native)).toBeLessThanOrEqual(native);
  }
});
