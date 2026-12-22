import { describe, expect, test } from 'bun:test';
import { Coach, words, type Scene, type Tip } from '../src/ui/coach.ts';

const calm: Scene = { finds: 0, friends: 0, ahead: null };
/** Lets time pass and returns what is shown at the end. */
const wait = (coach: Coach, from: number, to: number, scene = calm): Tip | null => {
  let tip: Tip | null = null;
  for (let t = from; t <= to; t += 0.25) tip = coach.tick(t, scene);
  return tip;
};

describe('the first minutes', () => {
  test('goes from looking to walking to using, each only until it is done', () => {
    const coach = new Coach(0);
    expect(coach.tick(0, calm)).toBe('look');
    for (let i = 0; i < 10; i++) coach.moved([0, 0, 0], i * 0.2, false, 1);
    expect(coach.tick(1, calm)).toBeNull();
    expect(wait(coach, 1, 3)).toBe('walk');
    for (let i = 0; i < 10; i++) coach.moved([i * 0.2, 0, 0], 2, false, 4);
    expect(wait(coach, 4, 6)).toBe('use');
    coach.learned('use', 7);
    expect(wait(coach, 7, 20)).toBeNull();
  });

  const settled = (now = 0): Coach => {
    const coach = new Coach(now);
    for (const tip of ['look', 'walk', 'use'] as const) coach.learned(tip, now);
    return coach;
  };

  test('the board comes up with the first find, string with the third', () => {
    const coach = settled();
    expect(wait(coach, 0, 5, { ...calm, finds: 1 })).toBe('board');
    coach.learned('board', 5);
    expect(wait(coach, 5, 9, { ...calm, finds: 2 })).toBeNull();
    expect(wait(coach, 9, 12, { ...calm, finds: 3 })).toBe('tie');
  });

  test('what is in the way comes first, and stays long enough to be read', () => {
    const coach = new Coach(0);
    coach.tick(0, calm);
    expect(coach.tick(1, { ...calm, ahead: 'low' })).toBe('crouch');
    expect(coach.tick(3, calm)).toBe('crouch');
    coach.moved([0, 0, 0], 0, true, 4);
    expect(wait(coach, 4, 8, { ...calm, ahead: 'low' })).toBe('look');
    expect(coach.tick(9, { ...calm, ahead: 'high' })).toBe('jump');
  });

  test('nobody is asked to point things out to an empty room', () => {
    expect(wait(settled(), 0, 100)).toBeNull();
    expect(wait(settled(), 0, 70, { ...calm, friends: 1 })).toBe('point');
  });

  test('the guide is mentioned after minutes without news, and news puts it off', () => {
    const coach = settled();
    expect(wait(coach, 0, 200)).toBeNull();
    coach.progress(200);
    expect(wait(coach, 200, 400)).toBeNull();
    expect(wait(coach, 400, 450)).toBe('ask');
    coach.progress(450);
    expect(coach.tick(450, calm)).toBeNull();
  });

  test('a line that is ignored gives up', () => {
    expect(wait(new Coach(0), 0, 45)).toBe('walk');
  });

  test('every tip has short words for every kind of hands', () => {
    for (const tip of ['look', 'walk', 'use', 'board', 'tie', 'crouch', 'jump', 'point', 'ask'] as const) {
      for (const input of ['keys', 'touch', 'pad'] as const) {
        const parts = words(tip, input, 'Pip');
        const text = parts.filter((p) => typeof p === 'string').join(' ');
        expect(text.length).toBeGreaterThan(5);
        expect(text.length).toBeLessThan(75);
        if (input === 'touch') expect(parts.every((p) => typeof p === 'string')).toBe(true);
      }
    }
  });
});
