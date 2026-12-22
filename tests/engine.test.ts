import { beforeAll, describe, expect, test } from 'bun:test';
import { parse } from '../server/parse.ts';
import {
  CAUGHT_MS, EXIT_MS, GENTLE_JAM_MS, GRACE_MS, HUNCH_JAM_MS, JAM_MS, NUDGE_COOLDOWN_MS, PENALTY_MS, Room, shutBetween, TIES, BEAT_MS, excerpt, WAIT_MS,
} from '../server/room.ts';
import type { Story } from '../server/story/types.ts';
import { initPhysics, Walker } from '../src/physics.ts';
import type { Interactable, Layout, Vec3 } from '../src/shared/layout.ts';
import { LAYOUTS } from '../src/shared/layouts/index.ts';
import { catches, crosses, patrolAt } from '../src/shared/patrol.ts';
import type { Board, LockAnswer, ServerMessage } from '../src/shared/protocol.ts';
import { play, type PlayOptions } from './play.ts';
import type { Spot } from './spots.ts';

// A small room with one of everything: things in a row along x, and a watchman who walks past a wall.
const things = [
  'paper', 'tape', 'photo', 'junk', 'digits', 'word', 'switches', 'tune', 'pick', 'form', 'bell', 'stash', 'hidden', 'box', 'start-round',
];
const spots: Record<string, Spot> = Object.fromEntries(things.map((id, i) => [id, [i * 3, 0, 0]]));
spots.guide = [0, 0, 10];
spots.watchman = [0, 0, -20];

const layout: Layout = {
  id: 'circus',
  spawn: { at: [0, 0, 3], yaw: 0 },
  boxes: [
    { at: [10, 1.5, -18], size: [4, 3, 0.2] },
    { at: [20, 0.4, -18], size: [4, 0.8, 0.2] },
    { at: [30, 1.5, -15.5], size: [4, 3, 0.2], showIf: 'screen' },
  ],
  props: [],
  motions: [],
  interactables: things.map((id, i): Interactable => ({
    id,
    label: id,
    at: [i * 3, 1, -1],
    size: [0.4, 0.4, 0.4],
    ...(id === 'hidden' && { showIf: 'reveal' }),
  })),
  npcs: [
    { id: 'guide', name: 'Guide', model: 'x', at: [0, 0, 11], rot: 0, look: 'clown', hideIf: 'guide-gone' },
    { id: 'watchman', name: 'Watchman', model: 'x', at: [0, 0, -21], rot: 0, look: 'ghost-doctor' },
  ],
  lamps: [],
  exit: { at: [0, 0, 20], size: [4, 0, 4] },
  patrol: {
    npc: 'watchman', from: 'rounds', until: 'open:exit', first: 45, every: 200, warning: 9, speed: 1,
    path: [[0, 0, -20], [40, 0, -20]], sight: 9, near: 1.5, caughtAt: { at: [0, 0, 3], yaw: 1 },
  },
};

const lockBase = { title: 'T', prompt: 'P', solved: 'Open.', refused: 'No.' };

function makeStory(change: Partial<Story> = {}): Story {
  const clue = (title: string, style: Story['clues'][string]['style'] = 'note') => ({ title, text: `text of ${title}`, style });
  return {
    id: 'circus',
    title: 'Fake',
    synopsis: '',
    minutes: 30,
    start: ['contract'],
    clues: {
      contract: clue('Contract'), paper: clue('Paper'), photo: clue('Photo'), tape: clue('Tape', 'voice'),
      ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`junk-${n}`, clue(`Junk ${n}`)])),
      thief: clue('The thief', 'insight'),
    },
    insights: [{ clue: 'thief', pairs: [['paper', 'photo'], ['paper', 'contract']], do: [{ flag: 'thief-known' }, { say: 'Of course.' }] }],
    items: { key: { name: 'Small key', text: 'Cold.' } },
    events: [],
    use: {
      paper: [{ do: [{ clue: 'paper' }, { say: 'A paper.' }] }],
      photo: [{ do: [{ clue: 'photo' }] }],
      tape: [{ do: [{ clue: 'tape' }] }],
      junk: [{ do: [1, 2, 3, 4, 5].map((n) => ({ clue: `junk-${n}` })) }],
      digits: [{ do: [{ lock: 'digits' }] }],
      word: [{ do: [{ lock: 'word' }] }],
      switches: [{ do: [{ lock: 'switches' }] }],
      tune: [{ do: [{ lock: 'tune' }] }],
      pick: [{ if: { items: ['key'] }, do: [{ lock: 'pick' }] }, { do: [{ say: 'Nothing to give.' }] }],
      form: [{ do: [{ lock: 'form' }] }],
      bell: [{ do: [{ fx: 'ding', at: 'form' }, { fx: 'hum' }, { tune: [1, 0] }, { announce: 'Listen!', who: 'Voice' }] }],
      stash: [{ do: [{ give: 'key' }] }],
      hidden: [{ do: [{ lock: 'secret' }] }],
      box: [{ do: [{ flag: 'screen' }, { flag: 'reveal' }] }],
      'start-round': [{ do: [{ flag: 'rounds' }] }],
    },
    npcs: {
      guide: { greeting: [{ do: [{ say: 'Hello.' }] }], topics: [], nudge: 'Help' },
      watchman: { greeting: [{ do: [{ say: 'Evening.' }] }], topics: [] },
    },
    nudges: [
      { if: { flags: ['reveal'] }, done: { flags: ['never'] }, hint: 'later hint', say: 'later say' },
      { done: { clues: ['paper'] }, hint: 'vague', say: 'plain', lead: 'paper' },
      { done: { clues: ['photo'] }, hint: 'vague 2', say: 'plain 2', lead: 'photo' },
    ],
    locks: {
      digits: { ...lockBase, kind: 'digits', answer: '361', knows: ['paper'], hunch: 'Right, but why?', onSolve: [{ flag: 'open:digits' }, { say: 'Creak.' }] },
      word: { ...lockBase, kind: 'word', answer: 'SWALLOW', knows: [], onSolve: [{ flag: 'open:word' }] },
      switches: { ...lockBase, kind: 'switches', labels: ['a', 'b'], answer: [true, false], knows: [], gentle: true, onSolve: [{ flag: 'lit' }] },
      tune: { ...lockBase, kind: 'tune', keys: ['a', 'b', 'c'], answer: [2, 0], knows: [], gentle: true, onSolve: [{ flag: 'played' }] },
      pick: { ...lockBase, kind: 'pick', options: ['a', 'b', 'c'], answer: 1, knows: [], onSolve: [{ take: 'key' }, { flag: 'laid' }] },
      secret: { ...lockBase, kind: 'digits', answer: '1', knows: [], onSolve: [{ flag: 'secret' }] },
      form: {
        ...lockBase,
        kind: 'statement',
        knows: [],
        questions: [
          { q: 'Who?', options: ['A', 'B'], accept: { 1: ['paper', 'photo'] } },
          { q: 'What now?', options: ['tell', 'keep', 'x'], accept: { 0: ['thief'], 1: ['paper'] }, raises: { 0: 'told', 1: 'kept' } },
        ],
        onSolve: [{ flag: 'open:exit' }],
      },
    },
    won: [
      { if: { flags: ['told'] }, title: 'Told', paragraphs: [] },
      { if: { flags: ['kept'] }, title: 'Kept', paragraphs: [] },
      { title: 'Plain', paragraphs: [] },
    ],
    lost: [{ if: { flags: ['reveal'] }, title: 'Lost, nearly', paragraphs: [] }, { title: 'Lost', paragraphs: [] }],
    ...change,
  };
}

const game = (change?: Partial<Story>, options?: PlayOptions) => play({ story: makeStory(change), layout, spots }, options);
type Game = ReturnType<typeof game>;
const of = <T extends ServerMessage['t']>(g: Game, t: T, as?: string) =>
  (as ? g.inboxOf(as) : g.inbox).filter((m): m is Extract<ServerMessage, { t: T }> => m.t === t);

function openExit(g: Game) {
  g.use('paper');
  expect(g.statement('form', 'form', [[1, 'paper'], [1, 'paper']]).ok).toBe(true);
}

describe('locks', () => {
  test('a wrong answer jams for longer each time and costs clock, and a jammed lock costs nothing', () => {
    const g = game();
    const { endsAt } = g.state();
    expect(g.answer('digits', 'digits', '000').jammedUntil - g.now()).toBe(JAM_MS);
    expect(g.answer('digits', 'digits', '001').message).toContain('jammed');
    expect(g.state().endsAt).toBe(endsAt - PENALTY_MS);
    g.wait(JAM_MS);
    expect(g.answer('digits', 'digits', '001').jammedUntil - g.now()).toBe(JAM_MS * 2);
    for (let i = 0; i < 5; i++) {
      g.wait(120_000);
      expect(g.answer('digits', 'digits', '002').jammedUntil - g.now()).toBeLessThanOrEqual(120_000);
    }
  });

  test('the right answer without its reason is a hunch: free, a short jam, still shut', () => {
    const g = game();
    const { endsAt } = g.state();
    const result = g.answer('digits', 'digits', '361');
    expect(result).toMatchObject({ ok: false, hunch: true, message: 'Right, but why?' });
    expect(result.jammedUntil - g.now()).toBe(HUNCH_JAM_MS);
    expect(g.state().endsAt).toBe(endsAt);
    expect(g.flags()).not.toContain('open:digits');
    g.use('paper');
    expect(g.answer('digits', 'digits', '361').ok).toBe(true);
    expect(g.last('caption')!.text).toBe('Creak.');
  });

  test('words ignore case; switches, tunes and picks need exactly the answer', () => {
    const g = game();
    expect(g.answer('word', 'word', ' swallow ').ok).toBe(true);
    expect(g.answer('switches', 'switches', [true, true]).ok).toBe(false);
    g.wait(GENTLE_JAM_MS);
    expect(g.answer('switches', 'switches', [true, false]).ok).toBe(true);
    expect(g.answer('tune', 'tune', [2]).ok).toBe(false);
    g.wait(GENTLE_JAM_MS);
    expect(g.answer('tune', 'tune', [2, 0]).ok).toBe(true);
  });

  test('gentle locks pause for six seconds, cost no clock and are not counted as wrong', () => {
    const g = game();
    const { endsAt } = g.state();
    for (let i = 0; i < 3; i++) {
      expect(g.answer('tune', 'tune', [0, 0]).jammedUntil - g.now()).toBe(GENTLE_JAM_MS);
      g.wait(GENTLE_JAM_MS);
    }
    expect(g.state().endsAt).toBe(endsAt);
    g.wait(31 * 60_000);
    expect(g.last('end')!.ending.stats.wrong).toBe(0);
  });

  test('a lock only answers where and when it is offered', () => {
    const g = game();
    const silent = (lock: string, value: string | number) => expect(g.ask({ t: 'answer', lock, value })).toEqual([]);
    g.goTo('paper');
    silent('word', 'SWALLOW');
    g.goTo('pick');
    silent('pick', 1);
    g.use('stash');
    expect(g.answer('pick', 'pick', 1).ok).toBe(true);
    expect(g.items()).toEqual([]);
    // Solved already: a second open panel closes kindly.
    expect(g.answer('pick', 'pick', 0).ok).toBe(true);
    g.goTo('hidden');
    silent('secret', '1');
    g.send({ t: 'use', id: 'hidden' });
    expect(g.last('lock')).toBeUndefined();
    g.use('box');
    expect(g.answer('hidden', 'secret', '1').ok).toBe(true);
    silent('constructor', '1');
  });

  test('panels never carry the answer', () => {
    const g = game();
    g.use('stash');
    for (const id of ['digits', 'word', 'switches', 'tune', 'pick', 'form']) g.use(id);
    const sent = JSON.stringify(of(g, 'lock'));
    for (const secret of ['answer', 'accept', 'raises', 'SWALLOW', 'knows']) expect(sent).not.toContain(secret);
  });
});

describe('statement', () => {
  test('needs proof the team has, and says only how many lines hold up', () => {
    const g = game();
    // Right options, but the proof was never found.
    expect(g.statement('form', 'form', [[1, 'paper'], [0, 'thief']])).toMatchObject({ ok: false, message: 'No. 0 of 2 lines hold up.' });
    expect(g.last('result')!.hunch).toBeUndefined();
    g.use('paper');
    g.wait(JAM_MS);
    expect(g.statement('form', 'form', [[1, 'paper'], [2, 'paper']]).message).toBe('No. 1 of 2 lines hold up.');
    g.wait(JAM_MS * 2);
    expect(g.statement('form', 'form', [[1, 'contract'], [0, 'contract']]).message).toContain('0 of 2');
    g.wait(JAM_MS * 4);
    expect(g.statement('form', 'form', [[1, 'paper']]).ok).toBe(false);
    g.wait(JAM_MS * 8);
    expect(g.statement('form', 'form', [[1, 'paper'], [1, 'paper']]).ok).toBe(true);
    expect(g.flags()).toEqual(expect.arrayContaining(['kept', 'open:exit']));
    expect(g.flags()).not.toContain('told');
  });

  test('the choice decides the ending', () => {
    const g = game();
    g.use('paper');
    g.link('contract', 'paper');
    g.statement('form', 'form', [[1, 'paper'], [0, 'thief']]);
    g.leave();
    expect(g.last('end')!.ending.title).toBe('Told');
  });
});

describe('string', () => {
  test('either way round earns the insight, once, and shares the thread', () => {
    const g = game();
    expect(g.link('paper', 'photo')).toMatchObject({ ok: false, message: 'Both cards have to be on the board.' });
    g.use('paper');
    g.use('photo');
    expect(g.link('photo', 'paper').ok).toBe(true);
    expect(g.clues()).toContain('thief');
    expect(g.flags()).toContain('thief-known');
    expect(g.last('caption')!.text).toBe('Of course.');
    expect(g.last('team')!.team.threads).toEqual([{ a: 'photo', b: 'paper', insight: 'thief', by: 'Asha' }]);
    const other = g.link('paper', 'contract');
    expect(other.ok).toBe(true);
    expect(other.message).toContain('already');
    g.link('contract', 'paper');
    expect(g.state().team.threads).toHaveLength(2);
    expect(g.read()).not.toContain('thief');
  });

  test('six meaningless strings in a minute silence the board, even for a good one', () => {
    const g = game({}, { players: ['Asha', 'Ravi'] });
    for (const id of ['junk', 'paper', 'photo']) g.use(id);
    // The same pair again and again counts once.
    for (let i = 0; i < 10; i++) expect(g.link(i % 2 ? 'junk-1' : 'paper', i % 2 ? 'paper' : 'junk-1').message).not.toContain('seconds');
    for (const n of [2, 3, 4, 5]) expect(g.link('paper', `junk-${n}`).message).not.toContain('seconds');
    expect(g.link('photo', 'junk-1').message).toContain('45 seconds');
    expect(g.link('paper', 'photo').ok).toBe(false);
    expect(g.clues()).not.toContain('thief');
    g.wait(TIES.blockMs - 1);
    expect(g.link('paper', 'photo').ok).toBe(false);
    // Only the one who guessed has to wait.
    expect(g.link('paper', 'photo', g.ids[1]).ok).toBe(true);
    g.wait(1);
    expect(g.link('paper', 'photo').ok).toBe(true);
  });

  test('slow tying is never silenced', () => {
    const g = game();
    g.use('junk');
    for (let a = 1; a <= 5; a++)
      for (let b = a + 1; b <= 5; b++) {
        expect(g.link(`junk-${a}`, `junk-${b}`).message).not.toContain('seconds');
        g.wait(13_000);
      }
  });
});

describe('finding', () => {
  test('start clues are there, a find opens for the finder only, voices and insights do not', () => {
    const g = game({}, { players: ['Asha', 'Ravi'] });
    expect(g.last('team')!.team.clues.map((c) => c.id)).toEqual(['contract']);
    g.use('paper');
    g.use('paper');
    g.use('tape');
    expect(g.read()).toEqual(['paper']);
    expect(g.last('read')!.clue).toMatchObject({ text: 'text of Paper', by: 'Asha' });
    expect(g.read(g.ids[1])).toEqual([]);
    expect(g.last('team', g.ids[1])!.team.clues.map((c) => c.id)).toContain('tape');
  });

  test('items have a text; sounds are placed; tunes and announcements reach everybody', () => {
    const g = game({}, { players: ['Asha', 'Ravi'] });
    g.use('stash');
    expect(g.state().team.items).toEqual([{ id: 'key', name: 'Small key', text: 'Cold.' }]);
    g.use('bell');
    const fx = of(g, 'fx', g.ids[1]);
    expect(fx).toContainEqual({ t: 'fx', name: 'ding', at: layout.interactables.find((i) => i.id === 'form')!.at });
    expect(fx).toContainEqual({ t: 'fx', name: 'hum' });
    expect(fx).toContainEqual({ t: 'fx', name: 'tune', notes: [1, 0] });
    expect(g.last('announce', g.ids[1])).toEqual({ t: 'announce', who: 'Voice', text: 'Listen!' });
  });

  test('a conclusion can wait for another, in any order', () => {
    const g = game({ derived: [{ if: { flags: ['first'] }, do: [{ flag: 'second' }] }, { if: { clues: ['paper'] }, do: [{ flag: 'first' }] }] });
    g.use('paper');
    expect(g.last('team')!.team.flags).toEqual(expect.arrayContaining(['first', 'second']));
  });
});

describe('events', () => {
  const said = (g: Game) => of(g, 'announce').map((m) => m.text);

  test('at, left and after happen once, at their moment, if their condition holds', () => {
    const g = game({
      events: [
        { at: 60, do: [[{ announce: 'at' }]] },
        { at: 60, if: { flags: ['reveal'] }, do: [[{ announce: 'missed' }]] },
        { left: 600, do: [[{ announce: 'left' }]] },
        { after: { flag: 'reveal', seconds: 30 }, do: [[{ announce: 'after' }]] },
      ],
    });
    g.wait(59_000);
    expect(said(g)).toEqual([]);
    g.wait(2000);
    expect(said(g)).toEqual(['at']);
    g.use('box');
    g.wait(29_000);
    expect(said(g)).toEqual(['at']);
    g.wait(2000);
    expect(said(g)).toEqual(['at', 'after']);
    g.wait(g.state().endsAt - g.now() - 601_000);
    expect(said(g)).toHaveLength(2);
    g.wait(2000);
    expect(said(g)).toEqual(['at', 'after', 'left']);
    g.wait(120_000);
    expect(said(g)).toHaveLength(3);
  });

  test('every repeats, give or take a third, only while its condition holds', () => {
    let roll = 0;
    const g = game({ events: [{ every: 60, if: { not: ['reveal'] }, do: [[{ announce: 'a' }], [{ announce: 'b' }]] }] }, { random: () => roll });
    g.wait(39_000);
    expect(said(g)).toEqual([]);
    g.wait(2000);
    expect(said(g)).toEqual(['a']);
    roll = 0.999;
    g.wait(40_000);
    expect(said(g)).toEqual(['a', 'b']);
    g.wait(78_000);
    expect(said(g)).toHaveLength(2);
    g.wait(3000);
    expect(said(g)).toHaveLength(3);
    g.use('box');
    g.wait(300_000);
    expect(said(g)).toHaveLength(3);
  });

  test('nobody acts in an event: say is dropped and clues belong to the room', () => {
    const g = game({ events: [{ at: 1, do: [[{ say: 'psst' }, { clue: 'paper' }, { lock: 'word' }, { give: 'key' }]] }] });
    g.wait(1500);
    expect(g.last('caption')).toBeUndefined();
    expect(g.last('lock')).toBeUndefined();
    expect(g.read()).toEqual([]);
    expect(g.last('team')!.team.clues.find((c) => c.id === 'paper')!.by).toBe('the room');
    expect(g.items()).toEqual(['key']);
  });
});

test('guides hint first, then speak plainly and point, and need time in between', () => {
  const g = game({}, { players: ['Asha', 'Ravi'] });
  const ask = (as?: string) => g.talk('guide', 'nudge', as)!.join(' ');
  expect(ask()).toBe('vague');
  expect(g.last('fx')).toBeUndefined();
  expect(ask(g.ids[1])).toContain('Patience');
  g.wait(NUDGE_COOLDOWN_MS);
  expect(ask(g.ids[1])).toBe('plain');
  expect(g.last('fx')).toEqual({ t: 'fx', name: 'lead', npc: 'guide', to: 'paper' });
  g.use('paper');
  g.wait(NUDGE_COOLDOWN_MS);
  expect(ask()).toBe('vague 2');
  // A step whose condition now holds comes first.
  g.use('box');
  g.wait(NUDGE_COOLDOWN_MS);
  expect(ask()).toBe('later hint');
});

test('somebody hidden cannot be talked to', () => {
  const g = game({ derived: [{ if: { clues: ['paper'] }, do: [{ flag: 'guide-gone' }] }] });
  expect(g.talk('guide')).toEqual(['Hello.']);
  g.use('paper');
  expect(g.talk('guide')).toBeUndefined();
});

describe('the round', () => {
  test('a line is stopped by what is taller than it', () => {
    expect(crosses([0, 1, 0], [10, 1, 0], { at: [5, 1, 0], size: [1, 2, 1] })).toBe(true);
    expect(crosses([0, 1, 0], [10, 1, 0], { at: [5, 0.4, 0], size: [1, 0.8, 1] })).toBe(false);
    expect(crosses([0, 1, 0], [4, 1, 0], { at: [5, 1, 0], size: [1, 2, 1] })).toBe(false);
    const patrol = layout.patrol!;
    const see = (x: number, z: number, crouch = false, boxes = layout.boxes) => catches(patrol, [x, 0, -20], { p: [x, 0, z], crouch }, boxes);
    expect(see(10, -16)).toBe(false);
    expect(see(10, -16, false, [{ ...layout.boxes[0]!, solid: false }])).toBe(true);
    expect(see(20, -16)).toBe(true);
    expect(see(20, -16, true)).toBe(false);
    expect(see(20, -18.6, true)).toBe(true);
    expect(see(0, -10.5)).toBe(false);
    // Somebody in a side room is not looked for, even with the door open between them.
    const kept = { ...patrol, within: { at: [0, 0, -16] as [number, number, number], size: [60, 3, 10] as [number, number, number] } };
    const inside = (x: number, z: number) => catches(kept, [x, 0, -20], { p: [x, 0, z], crouch: false }, []);
    expect(inside(20, -16)).toBe(true);
    expect(inside(20, -22)).toBe(false);
    expect(patrolAt(patrol, 5000)!.at).toEqual([5, 0, -20]);
    expect(patrolAt(patrol, 41_000)).toBeNull();
  });

  test('bell, walk, gone; a caught player is moved once a round and the team pays', () => {
    const g = game({}, { players: ['Asha', 'Ravi'] });
    const [asha, ravi] = g.ids as [string, string];
    g.use('start-round');
    g.goTo('watchman');
    g.goTo([1, 0, -16, true], ravi);
    const { endsAt } = g.state();
    while (!of(g, 'patrol').length) g.wait(250);
    expect(g.last('patrol')!.phase).toBe('bell');
    expect(g.talk('watchman')).toEqual(['Evening.']);
    while (g.last('patrol')!.phase === 'bell') g.wait(250);
    expect(g.last('patrol')).toMatchObject({ phase: 'walk', since: g.now() });
    // He is not at his post, and for a moment he sees nobody.
    expect(g.ask({ t: 'talk', npc: 'watchman' })).toEqual([]);
    g.wait(GRACE_MS - 250);
    expect(g.last('caught')).toBeUndefined();
    g.wait(500);
    expect(g.last('caught')).toEqual({ t: 'caught', stance: { p: [0, 0, 3], yaw: 1, crouch: false }, seconds: 45 });
    expect(g.last('caught', ravi)).toBeUndefined();
    expect(g.state().endsAt).toBe(endsAt - CAUGHT_MS);
    expect(g.last('clock')!.endsAt).toBe(endsAt - CAUGHT_MS);
    // Walking back into his sight in the same round costs nothing more.
    g.goTo([5, 0, -19], asha);
    g.wait(3000);
    expect(of(g, 'caught')).toHaveLength(1);
    while (g.last('patrol')!.phase === 'walk') g.wait(250);
    expect(g.last('patrol')!.phase).toBe('gone');
    expect(g.talk('watchman')).toEqual(['Evening.']);
    // The next round, bell to bell, catches again.
    const bell = of(g, 'patrol')[0]!.since;
    while (g.last('patrol')!.phase === 'gone') g.wait(250);
    expect(g.last('patrol')!.since - bell).toBeWithin(200_000, 201_000);
    g.wait(12_000);
    expect(of(g, 'caught')).toHaveLength(2);
  });

  test('nobody is caught while their browser is still building the room, but as soon as they move', () => {
    const g = game();
    g.use('start-round');
    g.goTo('watchman');
    const [asha] = g.ids as [string];
    const { token } = g.room.save().players[0]!;
    g.room.disconnect(asha);
    g.room.resume(token, true);
    while (g.last('patrol')?.phase !== 'walk') g.wait(250);
    g.wait(GRACE_MS + 1000);
    expect(g.last('caught')).toBeUndefined();
    g.send({ t: 'move', ...g.state().stance });
    g.wait(250);
    expect(g.last('caught')).toBeDefined();
  });

  test('a conditional wall hides only when it is there', () => {
    for (const screen of [false, true]) {
      const g = game({ start: [], derived: screen ? [{ do: [{ flag: 'screen' }] }] : [] });
      g.use('start-round');
      g.goTo([30, 0, -15]);
      g.wait(45_000 + 9000 + 30_000);
      expect(!!g.last('caught')).toBe(!screen);
    }
  });

  test('somebody returning in the middle of a round is told, and the exit ends the rounds', () => {
    const g = game();
    g.use('start-round');
    g.wait(56_000);
    expect(g.room.arrival(g.ids[0]!)).toContainEqual(expect.objectContaining({ t: 'patrol', phase: 'walk' }));
    openExit(g);
    g.wait(250);
    expect(g.last('patrol')!.phase).toBe('gone');
    const count = of(g, 'patrol').length;
    g.wait(400_000);
    expect(of(g, 'patrol')).toHaveLength(count);
  });
});

describe('getting out', () => {
  test('won when everybody online is in the exit, and the last screen says who did what', () => {
    const g = game({}, { players: ['Asha', 'Ravi', 'Mina'] });
    g.room.disconnect(g.ids[2]!);
    g.use('paper');
    g.use('photo', g.ids[1]);
    g.link('paper', 'photo', g.ids[1]);
    g.leave();
    expect(g.last('end')).toBeUndefined();
    openExit(g);
    expect(g.last('end')).toBeUndefined();
    // Ravi is waiting in the exit already.
    g.wait(250);
    expect(g.last('announce')!.text).toContain(`${EXIT_MS / 1000} seconds`);
    g.leave([g.ids[0]!]);
    const { ending } = g.last('end')!;
    expect(ending).toMatchObject({ won: true, title: 'Kept' });
    expect(ending.deeds).toEqual([
      { name: 'Asha', color: 0, clues: 1, threads: 0 },
      { name: 'Ravi', color: 1, clues: 1, threads: 1 },
      { name: 'Mina', color: 2, clues: 0, threads: 0 },
    ]);
  });

  test('somebody who lags behind is waited for, but not for ever', () => {
    const g = game({}, { players: ['Asha', 'Ravi'] });
    openExit(g);
    g.wait(60_000);
    expect(g.last('announce')).toBeUndefined();
    g.leave([g.ids[1]!]);
    expect(of(g, 'announce')).toHaveLength(1);
    // He crossed the line up to a second before he stood still.
    g.wait(EXIT_MS - 1000);
    expect(g.last('end')).toBeUndefined();
    g.wait(1000);
    expect(g.last('end')!.ending.won).toBe(true);
  });

  test('the clock still runs after the door opens, and the first fitting ending is told', () => {
    const g = game();
    openExit(g);
    g.use('box');
    g.wait(31 * 60_000);
    expect(g.last('end')!.ending).toMatchObject({ won: false, title: 'Lost, nearly' });
  });
});

describe('talking to each other', () => {
  test('chat works in the lobby and in the game, one line per 700 ms, 200 characters', () => {
    const g = game({}, { players: ['Asha', 'Ravi'], start: false });
    const heard = () => of(g, 'chat', g.ids[1]).map((m) => m.text);
    g.send({ t: 'chat', text: '  hi\n there  ' });
    g.send({ t: 'chat', text: 'too soon' });
    expect(heard()).toEqual(['hi there']);
    g.send({ t: 'start' });
    g.wait(700);
    g.send({ t: 'chat', text: 'x'.repeat(300) });
    expect(heard()[1]).toHaveLength(200);
    g.wait(700);
    g.send({ t: 'chat', text: '   ' });
    expect(heard()).toHaveLength(2);
  });

  test('pings only in the game, one per 800 ms, within 25 m', () => {
    const g = game({}, { players: ['Asha', 'Ravi'], start: false });
    const ping = (x: number) => g.send({ t: 'ping', at: [x, 1, 3] });
    ping(1);
    expect(g.last('ping')).toBeUndefined();
    g.send({ t: 'start' });
    ping(40);
    ping(5);
    ping(6);
    expect(of(g, 'ping', g.ids[1])).toEqual([{ t: 'ping', from: 'Asha', color: 0, at: [5, 1, 3] }]);
    g.wait(800);
    ping(6);
    expect(of(g, 'ping')).toHaveLength(2);
  });
});

describe('seats', () => {
  test('when the host leaves the lobby the next player can start', () => {
    const g = game({}, { players: ['Asha', 'Ravi'], start: false });
    g.send({ t: 'leave' });
    expect(g.last('players', g.ids[1])!.players).toEqual([{ id: g.ids[1]!, name: 'Ravi', color: 1, online: true, host: true }]);
    g.send({ t: 'start' }, g.ids[1]);
    expect(g.room.phase).toBe('playing');
  });

  test('somebody offline at the start keeps the seat', () => {
    const g = game({}, { players: ['Asha', 'Ravi'], start: false });
    const { token } = g.state(g.ids[1]).you;
    g.room.disconnect(g.ids[1]!);
    g.send({ t: 'start' });
    g.use('paper');
    expect(g.room.join('Late')).toBe('started');
    expect(g.room.resume(token, false)).toMatchObject({ id: g.ids[1] });
    expect(g.state(g.ids[1])).toMatchObject({ phase: 'playing', stance: { p: [-0.8, 0, 3] } });
    expect(g.state(g.ids[1]).team.clues.map((c) => c.id)).toContain('paper');
  });

  test('nobody outruns the game', () => {
    const g = game();
    const { p } = g.state().stance;
    expect(g.ask({ t: 'move', p: [p[0] + 6, 0, p[2]], yaw: 0, crouch: false })).toEqual([{ t: 'correct', stance: g.state().stance }]);
  });
});

describe('closed doors', () => {
  beforeAll(initPhysics);

  test('a crafted move through one is refused, and the same move is fine once it is open', () => {
    const g = play('ward');
    g.goTo([4.4, 0, 3.5]);
    const step = { t: 'move', p: [5.8, 0, 3.5], yaw: 0, crouch: false } as const;
    g.wait(2000);
    expect(g.ask({ ...step, p: [...step.p] })).toMatchObject([{ t: 'correct', stance: { p: [4.4, 0, 3.5] } }]);
    // The bolt is only drawn from the other side.
    const saved = g.room.save();
    saved.flags.push(['open:office', g.now()]);
    g.room.restore(saved);
    expect(g.ask({ ...step, p: [...step.p] })).toEqual([]);
    expect(g.state().stance.p).toEqual([5.8, 0, 3.5]);
  });

  test('no real body is ever refused: walking, jumping and crawling into everything, with news up to 0.3 s apart', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const id of ['circus', 'ward'] as const) {
      const place = LAYOUTS[id];
      const doors = place.boxes.filter((b) => b.hideIf && b.solid !== false);
      const all = [...new Set(doors.map((b) => b.hideIf!))];
      for (let run = 0; run < 24; run++) {
        const flags = new Set(run % 3 ? all.filter(() => random() < 0.5) : []);
        const body = new Walker(place);
        body.setFlags(flags);
        // Starts beside a door, on either side of it.
        const door = doors[run % doors.length]!;
        const flat = door.size[0] < door.size[2] ? 0 : 2;
        const at: Vec3 = [door.at[0], 0, door.at[2]];
        at[flat] += (run % 2 ? 1 : -1) * 0.7;
        if (!body.fits(at, 0.9)) continue;
        body.teleport(at, true);
        const gap = [4, 6, 18][run % 3]!;
        let last: Vec3 = [...body.feet];
        let angle = 0;
        let [jump, crouch] = [false, true];
        for (let i = 0; i < 1200; i++) {
          if (i % 40 === 0) {
            // Mostly leans on the door.
            angle = Math.atan2(door.at[0] - body.feet[0], door.at[2] - body.feet[2]) + (random() - 0.5) * 4;
            [jump, crouch] = [random() < 0.4, random() < 0.4];
          }
          body.step({ x: Math.sin(angle), z: Math.cos(angle), jump, crouch });
          if (i % gap) continue;
          const now: Vec3 = [...body.feet];
          expect(shutBetween(place, flags, last, now), `${id}, from ${last} to ${now}`).toBeUndefined();
          last = now;
        }
        body.dispose();
      }
    }
  }, 60_000);
});

describe('for the others', () => {
  test('a panel that somebody else solved says so', () => {
    const g = game({}, { players: ['Asha', 'Ravi'] });
    const [, ravi] = g.ids as [string, string];
    g.answer('word', 'word', 'swallow');
    const news = g.inboxOf(ravi).filter((m) => m.t === 'result');
    expect(news).toMatchObject([{ lock: 'word', ok: true, jammedUntil: 0 }]);
    expect(news[0]!.message).toStartWith('Asha got there first.');
    expect(g.inbox.filter((m) => m.t === 'result')).toHaveLength(1);
  });

  test('something said to one is a subtitle for the rest', () => {
    const g = game({}, { players: ['Asha', 'Ravi'] });
    g.use('tape');
    expect(of(g, 'announce', g.ids[1])).toEqual([{ t: 'announce', who: 'Asha hears', text: 'text of Tape' }]);
    expect(of(g, 'announce')).toEqual([]);
  });

  test('a long speech is cut after a whole sentence', () => {
    expect(excerpt('"Short."')).toBe('"Short."');
    const long = '"I saw there was no net. I saw her go up. I said nothing, and then there was nothing left to say. And tonight I went."';
    expect(excerpt(long)).toBe('"I saw there was no net. I saw her go up. I said nothing, and then there was nothing left to say." ...');
  });
});

test('the time is sent every few seconds, and the lobby hears something too', () => {
  const lobby = game({}, { start: false });
  const before = lobby.inbox.length;
  lobby.wait(BEAT_MS * 2);
  expect(lobby.inbox.length - before).toBeGreaterThanOrEqual(1);
  const g = game();
  g.wait(BEAT_MS * 4);
  expect(of(g, 'clock').length).toBeGreaterThanOrEqual(3);
  expect(of(g, 'clock').at(-1)!.endsAt).toBe(g.state().endsAt);
});

test('a saved room carries on exactly where it was', () => {
  const g = game({ events: [{ at: 1, do: [[{ announce: 'once' }]] }, { at: 600, do: [[{ announce: 'later' }]] }] });
  g.use('paper');
  g.link('paper', 'contract');
  g.answer('word', 'word', 'WRONG');
  g.use('start-round');
  g.wait(50_000);
  g.talk('guide', 'nudge');
  let now = g.now();
  const sent: ServerMessage[] = [];
  const copy = new Room('TEST1', makeStory({ events: g.room.story.events }), (_, m) => void sent.push(m), () => now, layout);
  copy.restore(JSON.parse(JSON.stringify(g.room.save())));
  expect(copy.anyoneOnline).toBe(false);
  expect(copy.save()).toEqual({ ...g.room.save(), players: g.room.save().players.map((p) => ({ ...p, online: false })) });
  const { you } = g.state();
  expect(copy.resume(you.token, false)).toEqual(you);
  expect(copy.welcome(you.id)).toEqual(g.state());
  copy.tick();
  expect(sent.filter((m) => m.t === 'announce')).toEqual([]);
  now += 600_000;
  copy.tick();
  expect(sent.filter((m) => m.t === 'announce')).toHaveLength(1);
});

test('the clock waits until everybody can see the room, but not for ever', () => {
  const minutes = makeStory().minutes * 60_000;
  const quick = game();
  quick.wait(20_000);
  expect(quick.state().endsAt - quick.now()).toBeGreaterThan(minutes - 21_000);
  expect(quick.state().endsAt - quick.now()).toBeLessThanOrEqual(minutes - 19_000);

  const slow = game({}, { ready: false });
  slow.wait(20_000);
  slow.send({ t: 'ready' });
  slow.wait(1000);
  expect(slow.state().endsAt - slow.now()).toBeGreaterThan(minutes - 2000);
  // Saying it again gives nothing more.
  slow.wait(20_000);
  slow.send({ t: 'ready' });
  slow.wait(1000);
  expect(slow.state().endsAt - slow.now()).toBeLessThan(minutes - 20_000);

  const never = game({}, { ready: false });
  never.wait(100_000);
  const left = never.state().endsAt - never.now();
  expect(left).toBeGreaterThanOrEqual(minutes - 100_000 + WAIT_MS - 200);
  expect(left).toBeLessThan(minutes - 30_000);
});

test('time the server was away costs the team nothing', () => {
  const g = game({ events: [{ at: 100, do: [[{ announce: 'later' }]] }] });
  g.answer('word', 'word', 'WRONG');
  g.use('start-round');
  g.wait(50_000);
  const before = g.room.save();
  const away = 3 * 3_600_000;
  let now = g.now() + away;
  const sent: ServerMessage[] = [];
  const copy = new Room('TEST1', makeStory({ events: g.room.story.events }), (_, m) => void sent.push(m), () => now, layout);
  copy.restore({ ...before, savedAt: g.now() });
  const after = copy.save();
  expect(after.endsAt - now).toBe(before.endsAt - g.now());
  expect(after.endsAt - after.startedAt).toBe(before.endsAt - before.startedAt);
  expect(after.jams[0]![1].until - before.jams[0]![1].until).toBe(away);
  expect(after.round!.since - before.round!.since).toBe(away);
  expect(after.exitAt).toBe(0);
  copy.resume(g.state().you.token, false);
  copy.tick();
  expect(copy.phase).toBe('playing');
  expect(sent.filter((m) => m.t === 'announce')).toEqual([]);
  now += 100_000;
  copy.tick();
  expect(sent.filter((m) => m.t === 'announce')).toHaveLength(1);
});

test('parse lets nothing odd through', () => {
  const p = (m: unknown) => parse(JSON.stringify(m));
  expect(parse('{')).toBeNull();
  expect(p({ t: 'create', story: 'circus', name: `  A\u202e\n${'b'.repeat(50)}` })).toEqual({ t: 'create', story: 'circus', name: `A ${'b'.repeat(16)}` });
  expect(p({ t: 'create', story: 'toString', name: 'A' })).toBeNull();
  expect(p({ t: 'join', code: ' ab-c23 ', name: 'A' })).toEqual({ t: 'join', code: 'ABC23', name: 'A' });
  const answers: LockAnswer[] = ['9:17', 2, ['red'], [0, 3], [true, false], [{ pick: 1, proof: 'x' }]];
  for (const value of answers) expect(p({ t: 'answer', lock: 'l', value })).toEqual({ t: 'answer', lock: 'l', value });
  expect(p({ t: 'answer', lock: 'l', value: [{ pick: 1, proof: 'x', more: 1 }] })).toEqual({ t: 'answer', lock: 'l', value: [{ pick: 1, proof: 'x' }] });
  for (const value of [null, {}, 1.5, 'x'.repeat(25), Array(17).fill(1), ['a', 1], [{ pick: '1', proof: 'x' }], [null]]) {
    expect(p({ t: 'answer', lock: 'l', value })).toBeNull();
  }
  expect(p({ t: 'chat', text: '\u0000 \n' })).toBeNull();
  expect(p({ t: 'chat', text: 'y'.repeat(500) })).toEqual({ t: 'chat', text: 'y'.repeat(200) });
  expect(p({ t: 'link', a: 'a', b: 5 })).toBeNull();
  expect(p({ t: 'ping', at: [1, 2] })).toBeNull();
  expect(p({ t: 'move', p: [1e9, 0, 0], yaw: 0, crouch: false })).toBeNull();
  const board: Board = { notes: [{ id: 'n', text: 't' }], spots: { a: [1, 2] }, links: [['a', 'b']] };
  expect(p({ t: 'board', board: { ...board, notes: [{ id: 'n', text: 't', junk: 1 }], junk: 1 } })).toEqual({ t: 'board', board });
});
