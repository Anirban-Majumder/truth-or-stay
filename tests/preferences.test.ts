import { describe, expect, test } from 'bun:test';
import { defaultKeys, keyName, repair } from '../src/preferences.ts';

describe('preferences', () => {
  test('nothing saved gives the normal settings', () => {
    const fresh = repair(null);
    expect(fresh).toMatchObject({ volume: 0.7, music: 0.8, effects: 1, fov: 72, text: 1, muted: false, captions: false });
    expect(fresh.keys).toEqual(defaultKeys());
  });

  test('settings from before this file are carried over', () => {
    const old: Record<string, string> = { 'mr:volume': '0.35', 'mr:muted': '1', 'mr:sensitivity': '1.7', 'mr:stats': '1' };
    expect(repair(null, (key) => old[key] ?? null)).toMatchObject({ volume: 0.35, muted: true, lookMouse: 1.7, lookTouch: 1, stats: true });
  });

  test('a volume of zero is a choice, not a missing value', () => {
    expect(repair({ volume: 0 }).volume).toBe(0);
    expect(repair(null, (key) => (key === 'mr:volume' ? '0' : null)).volume).toBe(0);
  });

  test('nonsense is put right', () => {
    const odd = repair({ volume: 'loud', fov: 400, text: -3, muted: 'yes', keys: { jump: [], use: [4], menu: ['KeyP'] } });
    expect(odd).toMatchObject({ volume: 0.7, fov: 100, text: 1, muted: false });
    expect(odd.keys).toEqual({ ...defaultKeys(), menu: ['KeyP'] });
  });

  test('no key does two things to begin with', () => {
    const all = Object.values(defaultKeys()).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  test('keys have names people know', () => {
    expect(['KeyW', 'Space', 'ShiftLeft', 'ArrowUp', 'Digit4'].map(keyName)).toEqual(['W', 'Space', 'Left Shift', 'Up arrow', '4']);
  });
});
