import { describe, expect, test } from 'bun:test';
import { STORIES } from '../server/story/index.ts';
import { remember, tell, WAYS_OUT } from '../src/ui/record.ts';

const end = (won: boolean, title: string, seconds: number) => ({ won, title, stats: { clues: 1, of: 2, seconds, wrong: 0 } });

describe('the record of past games', () => {
  test('both stories have as many ways out as the front page says', () => {
    for (const story of Object.values(STORIES)) expect(new Set(story.won.map((e) => e.title)).size).toBe(WAYS_OUT);
  });

  test('what the cards say', () => {
    expect(tell(undefined)).toBe('');
    let past = remember(undefined, 'AAAAA', end(false, 'x', 2700));
    expect(tell(past)).toBe('Tried once. Nobody is out yet.');
    past = remember(past, 'BBBBB', end(true, 'one', 2291));
    expect(tell(past)).toBe('Escaped once, in 38:11. One ending still unseen.');
    past = remember(past, 'CCCCC', end(true, 'two', 2000));
    expect(tell(past)).toBe('Escaped twice, at best in 33:20. Both endings seen.');
  });

  test('a reload of the last screen does not count twice', () => {
    const once = remember(undefined, 'AAAAA', end(true, 'one', 100));
    expect(remember(once, 'AAAAA', end(true, 'one', 100))).toEqual(once);
  });
});
