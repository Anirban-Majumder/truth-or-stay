import { expect, test } from 'bun:test';
import { defaultKeys } from '../src/preferences.ts';
import { clashes, refusal } from '../src/ui/keys.ts';

test('a key given to two actions is found', () => {
  expect(clashes(defaultKeys()).size).toBe(0);
  expect([...clashes({ ...defaultKeys(), jump: ['KeyE'] })]).toEqual([['KeyE', ['jump', 'use']]]);
});

test('keys that belong to the browser are refused', () => {
  for (const code of ['ControlLeft', 'AltRight', 'F5', 'MetaLeft', '']) expect(refusal(code)).not.toBe('');
  for (const code of ['KeyF', 'Space', 'ShiftLeft', 'Tab', 'Numpad4']) expect(refusal(code)).toBe('');
});
