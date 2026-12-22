import { beforeAll, describe, expect, test } from 'bun:test';
import { STORIES } from '../server/story/index.ts';
import type { Cond, Effect } from '../server/story/types.ts';
import { initPhysics, Walker } from '../src/physics.ts';
import { PLAYER } from '../src/shared/constants.ts';
import type { Vec3 } from '../src/shared/layout.ts';
import { LAYOUTS } from '../src/shared/layouts/index.ts';
import { catches } from '../src/shared/patrol.ts';
import type { LockAnswer } from '../src/shared/protocol.ts';
import { present, reachOf } from '../src/shared/reach.ts';
import { play } from './play.ts';
import { SPOTS } from './spots.ts';

const story = STORIES.ward;
const layout = LAYOUTS.ward;
const spots = SPOTS.ward;

type Game = ReturnType<typeof play>;

const BREAKERS = [false, true, true, true, false, true];
const PROOF: [number, string][] = [[1, 'framed'], [3, 'never-left'], [0, 'the-trial'], [2, 'held-back'], [1, 'the-hand'], [0, 'register']];

/** The first act: the dark ward, both keys, power. */
function darkWard(g: Game): void {
  for (const n of [1, 3, 4, 6]) g.use(`chart-${n}`);
  g.talk('thomas', 'night');
  g.use('desk-drawer');
  g.use('logbook');
  expect(g.link('invitation', 'logbook').ok).toBe(true);
  expect(g.answer('cupboard', 'cupboard', '1511').ok).toBe(true);
  for (let n = 1; n <= 9; n++) g.use(`morgue-${n}`);
  expect(g.flags()).toContain('rounds');
  expect(g.clues()).toContain('morgue');
  g.use('wardrobe-top');
  expect(g.answer('clock', 'clock', '2:25').ok).toBe(true);
  g.use('porter-card');
  g.use('fusebox');
  expect(g.items()).not.toContain('fuse');
  expect(g.answer('fusebox', 'breakers', BREAKERS).ok).toBe(true);
}

/** The second act: the telephone, the three beds, the office. */
function withPower(g: Game): void {
  g.use('telephone');
  g.use('lightbox');
  g.use('card-index');
  g.use('belongings');
  expect(g.answer('bed-3', 'bed-3', 0).ok).toBe(true);
  expect(g.answer('bed-6', 'bed-6', 1).ok).toBe(true);
  expect(g.items()).toContain('belongings');
  expect(g.answer('bed-1', 'bed-1', 2).ok).toBe(true);
  expect(g.items()).not.toContain('belongings');
  for (const who of ['edith', 'walter', 'june']) expect(g.talk(who, 'end')).toBeDefined();
  g.use('under-1');
  g.use('vent');
  g.use('phonograph');
  g.use('office-drawer');
  g.use('office-door');
  expect(g.flags()).toContain('open:office');
  expect(g.answer('safe', 'safe', '361').ok).toBe(true);
}

/** The third act, up to the typewriter. */
function lastNight(g: Game): void {
  g.use('linen-door');
  g.use('register');
  expect(g.flags()).toEqual(expect.arrayContaining(['night', 'open:records']));
  g.use('handle');
  for (const [a, b] of [
    ['morgue', 'chart-marsh'], ['somnal', 'agreement'], ['porter-call', 'fire-report'],
    ['matchbox', 'chart-bell'], ['register', 'telegram'], ['handle', 'thomas'],
  ] as const) expect(g.link(a, b).ok, `${a} + ${b}`).toBe(true);
}

function solved(random = () => 0.5): Game {
  const g = play('ward', { random });
  darkWard(g);
  withPower(g);
  lastNight(g);
  return g;
}

describe('the story', () => {
  for (const [name, last, title, flag] of [
    ['his name on the record', [0, 'the-motive'], 'Discharged', 'named'],
    ['the strap on bed four', [1, 'chart-bell'], 'Bed four', 'strapped'],
  ] as const) {
    test(`solves from start to finish, with every clue: ${name}`, () => {
      const g = solved();
      expect(g.statement('amendment', 'amendment', [...PROOF.slice(0, 5), [...last]]).ok).toBe(true);
      expect(g.flags()).toContain(flag);
      expect(g.room.isOver).toBe(false);
      g.leave();
      const { ending } = g.last('end')!;
      expect(ending).toMatchObject({ won: true, title });
      expect(ending.stats).toMatchObject({ clues: Object.keys(story.clues).length, of: Object.keys(story.clues).length, wrong: 0 });
    });
  }

  test('every pair that should mean something does', () => {
    for (const { clue, pairs } of story.insights) {
      for (const [a, b] of pairs) {
        const g = play({ story: { ...story, start: [a, b] }, layout, spots });
        expect(g.link(a, b).ok).toBe(true);
        expect(g.clues(), `${a} + ${b}`).toContain(clue);
      }
    }
  });

  test('the dead can be left unsettled, and the ending says so', () => {
    const g = play('ward');
    darkWard(g);
    g.use('telephone');
    g.use('under-1');
    g.use('vent');
    g.use('phonograph');
    g.use('office-drawer');
    expect(g.answer('safe', 'safe', '361').ok).toBe(true);
    lastNight(g);
    expect(g.statement('amendment', 'amendment', PROOF).ok).toBe(true);
    g.leave();
    expect(g.last('end')!.ending.paragraphs.join(' ')).toContain('Three beds still to be settled');
  });

  test('a round comes after the third tag, Agnes explains it first, and it can be survived by crouching', () => {
    const g = play('ward', { random: () => 0.5 });
    darkWard(g);
    const start = g.inbox.length;
    g.goTo([-3.6, 0, -2.9, true]);
    g.wait(240_000);
    const news = g.inbox.slice(start);
    expect(news.some((m) => m.t === 'patrol' && m.phase === 'walk')).toBe(true);
    expect(news.some((m) => m.t === 'caught')).toBe(false);
    const explained = g.inbox.findIndex((m) => m.t === 'announce' && m.who === 'Nurse Agnes' && m.text.includes('handbell'));
    const bell = g.inbox.findIndex((m) => m.t === 'patrol' && m.phase === 'bell');
    expect(explained).toBeGreaterThan(-1);
    expect(explained).toBeLessThan(bell);

    g.goTo([0, 0, 0]);
    g.wait(220_000);
    expect(g.last('caught')?.stance.p).toEqual(layout.patrol!.caughtAt.at);
  });

  test('the telephone rings until it is answered', () => {
    const g = play('ward', { random: () => 0.5 });
    darkWard(g);
    g.goTo('telephone');
    g.wait(40_000);
    const rings = () => g.inbox.filter((m) => m.t === 'fx' && m.name === 'ring').length;
    expect(rings()).toBeGreaterThan(2);
    g.use('telephone');
    const before = rings();
    g.wait(60_000);
    expect(rings()).toBe(before);
  });
});

describe('no guessing', () => {
  /** A game that starts with these flags and items, by way of a rule on the clock on the wall. */
  const holding = (effects: Effect[], start: string[] = []): Game => {
    const g = play({ story: { ...story, start, events: [], use: { ...story.use, writing: [{ do: effects }] } }, layout, spots });
    g.use('writing');
    return g;
  };
  const tries: Record<string, [at: string, answer: LockAnswer, needs: Effect[]]> = {
    cupboard: ['cupboard', '1511', []],
    clock: ['clock', '2:25', []],
    breakers: ['fusebox', BREAKERS, [{ flag: 'fuse-in' }]],
    'bed-3': ['bed-3', 0, [{ give: 'belongings' }]],
    'bed-6': ['bed-6', 1, [{ give: 'belongings' }]],
    'bed-1': ['bed-1', 2, [{ give: 'belongings' }]],
    safe: ['safe', '361', [{ flag: 'open:vent' }]],
  };

  test('every lock but the statement is tried here', () => {
    expect([...Object.keys(tries), 'amendment'].sort()).toEqual(Object.keys(story.locks).sort());
  });

  for (const [id, [at, answer, needs]] of Object.entries(tries)) {
    test(`${id} wants a reason for the right answer`, () => {
      const { knows } = story.locks[id]!;
      expect(knows.length).toBeGreaterThan(0);
      // All but one of the clues, for every one of them.
      for (const missing of knows) {
        const g = holding(needs, knows.filter((c) => c !== missing));
        const ends = g.state().endsAt;
        expect(g.answer(at, id, answer), `without ${missing}`).toMatchObject({ ok: false, hunch: true });
        expect(g.state().endsAt).toBe(ends);
      }
      expect(holding(needs, knows).answer(at, id, answer).ok).toBe(true);
    });
  }

  test('beds offer nothing without the belongings, and say that something is missing', () => {
    const g = play('ward');
    for (const n of [1, 3, 6]) {
      const [reply] = g.use(`bed-${n}`);
      expect(reply?.t === 'caption' && reply.text).toContain('Something ought to be');
    }
    expect(g.last('lock')).toBeUndefined();
  });

  test('the statement needs a proof on every line', () => {
    const g = solved();
    for (let i = 0; i < PROOF.length; i++) {
      const lines = PROOF.map((line): [number, string] => [...line]);
      lines[i]![1] = 'invitation';
      const result = g.statement('amendment', 'amendment', lines);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('5 of 6');
      g.wait(result.jammedUntil - g.now() + 250);
    }
    expect(g.flags()).not.toContain('open:exit');
  });

  test('the statement cannot be proved with cards the team has not earned', () => {
    const g = holding([{ flag: 'open:records' }]);
    const result = g.statement('amendment', 'amendment', PROOF);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('0 of 6');
  });

  test('nothing the browser downloads gives the story away', async () => {
    const code: string[] = [];
    for await (const file of new Bun.Glob('**/*.ts').scan('src')) code.push(await Bun.file(`src/${file}`).text());
    const secrets = [
      ...Object.values(story.clues).map((c) => c.text),
      ...Object.values(story.locks).flatMap((l) => [l.solved, l.hunch ?? l.solved]),
      ...story.won.flatMap((e) => e.paragraphs),
    ].map((text) => text.slice(0, 30));
    for (const secret of [...secrets, "'1511'", "'361'", '2:25']) expect(code.some((text) => text.includes(secret)), secret).toBe(false);
  });

  test('labels on the plan give nothing away', () => {
    const labels = [...layout.interactables.flatMap((i) => [i.label, i.tooLow ?? '']), ...layout.npcs.map((n) => n.name)].join('\n');
    for (const secret of ['1511', '361', '2:25', 'Somnal', 'Corvane', 'handle', 'matchbox', 'Moreau', 'comb', 'watch', 'novel', 'telegram', 'Pell'])
      expect(labels.toLowerCase()).not.toContain(secret.toLowerCase());
  });
});

describe('everything fits together', () => {
  const ids = layout.interactables.map((i) => i.id);
  const people = layout.npcs.map((n) => n.id);

  test('every thing has a rule that always answers, and every rule a thing', () => {
    expect(Object.keys(story.use).sort()).toEqual([...ids].sort());
    expect(Object.keys(story.npcs).sort()).toEqual([...people].sort());
    for (const [id, rules] of Object.entries(story.use)) expect(rules.at(-1)?.if, `${id} can stay silent`).toBeUndefined();
    for (const [id, { greeting }] of Object.entries(story.npcs)) expect(greeting.at(-1)?.if, `${id} can stay silent`).toBeUndefined();
    expect(Object.keys(spots).sort()).toEqual([...ids, ...people].sort());
  });

  test('every id that is mentioned exists', () => {
    const effects: Effect[] = [
      ...Object.values(story.use).flatMap((rules) => rules.flatMap((r) => r.do)),
      ...Object.values(story.npcs).flatMap((n) => [...n.greeting, ...n.topics].flatMap((r) => r.do)),
      ...story.events.flatMap((e) => e.do.flat()),
      ...(story.derived ?? []).flatMap((r) => r.do),
      ...Object.values(story.onClue ?? {}).flat(),
      ...story.insights.flatMap((i) => i.do ?? []),
      ...Object.values(story.locks).flatMap((l) => l.onSolve),
    ];
    const conditions: Cond[] = [
      ...Object.values(story.use).flat(),
      ...Object.values(story.npcs).flatMap((n) => [...n.greeting, ...n.topics]),
      ...story.events,
      ...(story.derived ?? []),
      ...story.nudges,
      ...story.won,
      ...story.lost,
    ].flatMap((r) => (r.if ? [r.if] : []));
    conditions.push(...story.nudges.map((n) => n.done));

    // `outside` is never raised: it keeps the last nudge up until everybody is out.
    const raised = new Set(['outside']);
    for (const e of effects) {
      if ('flag' in e) raised.add(e.flag);
      if ('give' in e) raised.add(`got:${e.give}`);
    }
    for (const lock of Object.values(story.locks))
      if (lock.kind === 'statement') for (const q of lock.questions) for (const flag of Object.values(q.raises ?? {})) raised.add(flag);

    const clues = Object.keys(story.clues);
    const items = Object.keys(story.items);
    const given = new Set([...story.start, ...story.insights.map((i) => i.clue)]);
    for (const e of effects) {
      if ('clue' in e) {
        expect(clues).toContain(e.clue);
        given.add(e.clue);
      }
      if ('give' in e) expect(items).toContain(e.give);
      if ('take' in e) expect(items).toContain(e.take);
      if ('lock' in e) expect(Object.keys(story.locks)).toContain(e.lock);
      if ('lead' in e) expect(ids).toContain(e.lead[1]);
      if ('fx' in e && e.at) expect(ids).toContain(e.at);
    }
    expect([...given].sort()).toEqual([...clues].sort());
    for (const c of conditions) {
      for (const f of c.flags ?? []) expect([...raised]).toContain(f);
      for (const k of c.clues ?? []) expect(clues).toContain(k);
      for (const i of c.items ?? []) expect(items).toContain(i);
      for (const n of c.not ?? []) expect([...raised, ...clues]).toContain(n);
    }
    for (const { pairs } of story.insights) for (const id of pairs.flat()) expect(clues).toContain(id);
    for (const n of story.nudges) if (n.lead) expect(ids).toContain(n.lead);
    for (const e of story.events) if (e.after) expect([...raised]).toContain(e.after.flag);
    for (const id of Object.keys(story.onClue ?? {})) expect(clues).toContain(id);
    for (const lock of Object.values(story.locks)) {
      for (const id of lock.knows) expect(clues).toContain(id);
      if (lock.kind === 'statement') for (const q of lock.questions) for (const id of Object.values(q.accept).flat()) expect(clues).toContain(id);
    }
    const conditional = [...layout.boxes, ...layout.props, ...layout.interactables, ...layout.npcs, ...layout.lamps];
    for (const thing of conditional) for (const f of [thing.showIf, thing.hideIf]) if (f) expect([...raised]).toContain(f);
    for (const m of layout.motions) {
      // Levers that stay down are named too, or the map would show which ones are right.
      if (!/^up:[1-6]$/.test(m.flag)) expect([...raised]).toContain(m.flag);
      expect(layout.props.map((p) => p.id)).toContain(m.prop);
    }
  });

  test('no text a player reads has a long dash in it', () => {
    expect(JSON.stringify([story, layout])).not.toMatch(/[\u2013\u2014]/);
  });
});

describe('the building', () => {
  beforeAll(initPhysics);

  const OPEN = ['open:vent', 'open:linen', 'power', 'open:office', 'open:records', 'night'];
  const at = (flags: string[] = [], feet?: Vec3): Walker => {
    const body = new Walker(layout);
    body.setFlags(new Set(flags));
    if (feet) body.teleport(feet);
    return body;
  };

  /** Holds "forward" toward each point in turn. Says where it got stuck, or null. */
  function walk(body: Walker, path: [x: number, z: number, move?: 'jump' | 'crouch'][], seconds = 8): string | null {
    for (const [x, z, move] of path) {
      let there = false;
      for (let i = 0; i < seconds * 60 && !there; i++) {
        const dx = x - body.feet[0];
        const dz = z - body.feet[2];
        const distance = Math.hypot(dx, dz);
        there = distance < 0.08 && body.grounded;
        const k = distance < 0.08 ? 0 : Math.min(1, distance * 8) / distance;
        body.step({ x: dx * k, z: dz * k, jump: move === 'jump' && distance > 0.45, crouch: move === 'crouch' });
      }
      if (!there) return `stuck before ${x},${z} at ${body.feet.map((v) => v.toFixed(2)).join(',')}`;
    }
    return null;
  }

  const cell = 0.2;
  /** Floor cells that a body of this height can get to from a place, without jumping. */
  function reachable(body: Walker, height: number, [sx, , sz]: Vec3 = layout.spawn.at) {
    const key = (i: number, j: number) => `${i},${j}`;
    const seen = new Set([key(Math.round(sx / cell), Math.round(sz / cell))]);
    const queue: [number, number][] = [[Math.round(sx / cell), Math.round(sz / cell)]];
    while (queue.length) {
      const [i, j] = queue.pop()!;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
        if (Math.abs(a) > 70 || Math.abs(b) > 70 || seen.has(key(a, b)) || !body.fits([a * cell, 0, b * cell], height)) continue;
        seen.add(key(a, b));
        queue.push([a, b]);
      }
    }
    const has = (x: number, z: number): boolean =>
      [-1, 0, 1].some((di) => [-1, 0, 1].some((dj) => seen.has(key(Math.round(x / cell) + di, Math.round(z / cell) + dj))));
    return { has, cells: [...seen].map((k) => k.split(',').map((n) => Number(n) * cell) as [number, number]) };
  }

  /** Every place somebody can get to by walking and jumping, and those they cannot get back from. */
  function explore(body: Walker): { places: Set<string>; traps: string[] } {
    const levels = new Map<string, number[]>();
    const at2 = (i: number, j: number): number[] => {
      const key = `${i},${j}`;
      let found = levels.get(key);
      if (!found) {
        const [x, z] = [i * cell, j * cell];
        const tops = new Set([0]);
        for (const b of layout.boxes) {
          if (b.solid === false || Math.abs(b.at[0] - x) > b.size[0] / 2 + 0.05 || Math.abs(b.at[2] - z) > b.size[2] / 2 + 0.05) continue;
          tops.add(Math.round((b.at[1] + b.size[1] / 2) * 100) / 100);
        }
        found = [...tops].filter((y) => {
          if (!body.fits([x, y, z], PLAYER.crouchHeight)) return false;
          const ground = body.ray([x, y + 0.2, z], [0, -1, 0], 0.25);
          return ground !== null;
        });
        levels.set(key, found);
      }
      return found;
    };
    const start = [Math.round(layout.spawn.at[0] / cell), Math.round(layout.spawn.at[2] / cell), 0] as const;
    const name = (i: number, j: number, y: number) => `${i},${j},${y}`;
    const back = new Map<string, string[]>();
    const seen = new Set([name(...start)]);
    const queue: (readonly [number, number, number])[] = [start];
    while (queue.length) {
      const [i, j, y] = queue.pop()!;
      for (let di = -3; di <= 3; di++) {
        for (let dj = -3; dj <= 3; dj++) {
          if (Math.abs(di) + Math.abs(dj) > 3 || (!di && !dj)) continue;
          for (const to of at2(i + di, j + dj)) {
            const near = Math.abs(di) + Math.abs(dj) === 1;
            if (to - y > 0.68 || (!near && Math.abs(to - y) < 0.2)) continue;
            // Something solid between the two, at the height of the higher one.
            const high = Math.max(to, y);
            if (![0, 1 / 3, 2 / 3, 1].every((t) => body.fits([(i + di * t) * cell, high, (j + dj * t) * cell], PLAYER.crouchHeight))) continue;
            const key = name(i + di, j + dj, to);
            back.set(key, [...(back.get(key) ?? []), name(i, j, y)]);
            if (seen.has(key)) continue;
            seen.add(key);
            queue.push([i + di, j + dj, to]);
          }
        }
      }
    }
    const home = new Set([name(...start)]);
    const stack = [name(...start)];
    while (stack.length) for (const from of back.get(stack.pop()!) ?? []) if (!home.has(from)) { home.add(from); stack.push(from); }
    return { places: seen, traps: [...seen].filter((k) => !home.has(k)) };
  }

  test('every spot is a place a body can be, walk to, and reach the thing from', () => {
    for (const moved of [[], ['chair-moved']]) {
      const body = at([...OPEN, ...moved]);
      const area = reachable(body, PLAYER.crouchHeight);
      for (const [id, [x, y, z, crouched]] of Object.entries(spots)) {
        expect(body.fits([x, y, z], crouched ? PLAYER.crouchHeight : PLAYER.height), `${id} is inside something`).toBe(true);
        if (y === 0) expect(area.has(x, z), `${id} cannot be walked to`).toBe(true);
        const thing = layout.interactables.find((i) => i.id === id);
        if (thing) expect(reachOf(thing, { p: [x, y, z], crouch: !!crouched }), `${id} is out of reach`).toBe('ok');
        const npc = layout.npcs.find((n) => n.id === id);
        if (npc) {
          const target = { at: [npc.at[0], 0.9, npc.at[2]] as Vec3, size: [0.6, 1.8, 0.6] as Vec3, reach: npc.reach ?? 2.2, crouch: npc.crouch ?? false };
          expect(reachOf(target, { p: [x, y, z], crouch: !!crouched }), `${id} is out of reach`).toBe('ok');
        }
      }
    }
  });

  test('everybody has room at the start', () => {
    const body = at();
    for (const dx of [0, -0.8, 0.8, -1.6, 1.6, 2.4]) expect(body.fits([dx, 0, 4.2], PLAYER.height)).toBe(true);
  });

  test('rooms are shut until they are opened', () => {
    const shut = reachable(at(), PLAYER.crouchHeight);
    const rooms: [name: string, x: number, z: number, flag: string][] = [
      ['office', 6.2, 2.6, 'open:vent'], ['linen room', -6.6, -5, 'open:linen'], ['treatment room', -7, 4, 'power'],
      ['records office', 2.6, -9.6, 'open:records'], ['porch', 0, 9.4, 'open:exit'],
    ];
    for (const [name, x, z, flag] of rooms) {
      expect(shut.has(x, z), name).toBe(false);
      expect(reachable(at([flag]), PLAYER.crouchHeight).has(x, z), name).toBe(true);
    }
  });

  test('the treatment room, once the power is on', () => {
    expect(walk(at(), [[-3.9, 3.65], [-6.2, 3.65]], 4)).not.toBeNull();
    expect(walk(at(['power']), [[-3.9, 3.65], [-6.4, 3.8], [-6.9, 4.4], [-9.2, 4.55], [-10.4, 4.6], [-10.4, 3.7], [-9.8, 5.2], [-9.8, 6.2], [-8.4, 6.7]])).toBeNull();
  });

  test('through the duct, crouched, and out of the office door', () => {
    const way: [number, number, 'crouch'?][] = [[0, -5.5], [5.8, -5.5], [5.8, -3.5], [7.5, -3.6], [7.5, 1.6, 'crouch']];
    expect(walk(at(), way)).not.toBeNull();
    expect(walk(at(['open:vent']), way.map(([x, z]) => [x, z]))).not.toBeNull();
    const body = at(['open:vent']);
    expect(walk(body, [...way, [5.9, 2.8]])).toBeNull();
    expect(walk(body, [[4.4, 3.5]], 3)).not.toBeNull();
    body.setFlags(new Set(['open:vent', 'open:office']));
    expect(walk(body, [[5.9, 3.5], [3, 3.5]])).toBeNull();
  });

  test('round the desk to the drawer and the safe', () => {
    expect(walk(at(['open:vent'], [7.5, 0, 1.6]), [[5.8, 2.8], [5.8, 4.9], [7.7, 5], [8.5, 4.6], [8.5, 2.6]])).toBeNull();
  });

  test('the linen room and the records office', () => {
    expect(walk(at(['open:linen']), [[-1.6, 2], [-1.6, -5.9], [-6, -5.9]])).toBeNull();
    expect(walk(at(OPEN, [-6, 0, -5.9]), [[-1.4, -5.9], [2.6, -6.6], [2.6, -9.4], [3.2, -10.6], [0.8, -11.4], [-2.9, -11.1], [-3.2, -9.6]])).toBeNull();
  });

  test('gurney, steel cupboard, then the paper is in reach', () => {
    const body = at();
    expect(walk(body, [[3, 4], [3.9, 3.95], [3.9, 5, 'jump'], [4.3, 6.45, 'jump']])).toBeNull();
    expect(body.feet[1]).toBeCloseTo(1.1, 1);
    const paper = layout.interactables.find((i) => i.id === 'wardrobe-top')!;
    expect(reachOf(paper, { p: body.feet, crouch: false })).toBe('ok');
    expect(reachOf(paper, { p: [3.4, 0, 7.2], crouch: false })).toBe('low');
  });

  test('the way out: under the beam, over the bed, and no other way', () => {
    const flags = [...OPEN, 'open:exit'];
    const start: Vec3 = [-2.9, 0, -11.1];
    const toBeam: [number, number][] = [[1.6, -11], [2.6, -9.4], [2.6, -7], [0, -5]];
    expect(walk(at(flags, start), [...toBeam, [0, -2]], 4)).not.toBeNull();
    expect(walk(at(flags, start), [...toBeam, [0, -2, 'crouch'], [0, 3.6]], 4)).not.toBeNull();
    const body = at(flags, start);
    expect(walk(body, [...toBeam, [0, -2.6, 'crouch'], [0, -0.2], [0, 1, 'jump'], [0, 2, 'jump'], [0, 3.8], [0, 7], [0, 9.4]])).toBeNull();
    const { exit } = layout;
    expect(Math.abs(body.feet[2] - exit.at[2])).toBeLessThan(exit.size[2] / 2);

    for (const from of [start, [0, 0, -1] as Vec3]) expect(reachable(at(flags), PLAYER.crouchHeight, from).has(0, 4)).toBe(false);
    // Whoever stayed behind in a side room or on the far side can still get out.
    expect(walk(at(flags, [7.5, 0, -3.8]), [[5.8, -3.6], [5.8, -5.5], [1.6, -5.4], [0, -5]])).toBeNull();
    expect(walk(at(flags, [6.2, 0, 2.6]), [[5.8, 3.5], [1.2, 3.8], [0, 7], [0, 9.4]])).toBeNull();
    expect(walk(at(flags, [-6.4, 0, 3.8]), [[-1.4, 3.9], [0, 7], [0, 9.4]])).toBeNull();
  });

  test('nobody can climb out or get stuck', () => {
    for (const flags of [[], OPEN, [...OPEN, 'chair-moved']]) {
      const { places, traps } = explore(at(flags));
      expect(traps, `dead ends with ${flags}`).toEqual([]);
      const out = [...places].filter((p) => {
        const [i, j, y] = p.split(',').map(Number) as [number, number, number];
        const [x, z] = [i * cell, j * cell];
        const hall = Math.abs(x) < 5.2 && Math.abs(z) < 8.2;
        const east = x > 5 && x < 9 && z > -8 && z < 6;
        const west = x < -5 && ((x > -8 && z > -7.6 && z < -4.2) || (x > -11 && z > 2.6 && z < 8));
        const north = Math.abs(x) < 4.5 && z < -8 && z > -13;
        return !(hall || east || west || north) || y > 2.3;
      });
      expect(out).toEqual([]);
    }
    const last = [...explore(at([...OPEN, 'open:exit'])).places].map((p) => p.split(',').map(Number) as [number, number, number]);
    expect(last.every(([i, j, y]) => y <= 2.3 && (j * cell < 8.1 || (Math.abs(i * cell) < 2.2 && j * cell < 10.7)))).toBe(true);
  });

  test('nobody is stuck when a beam comes down on top of them', () => {
    const flags = new Set([...OPEN, 'chair-moved', 'open:exit']);
    for (const box of layout.boxes.filter((b) => b.showIf && b.solid !== false)) {
      const [x, , z] = box.at;
      const before = at(OPEN);
      if (!before.fits([x, 0, z], PLAYER.crouchHeight)) continue;
      before.teleport([x, 0, z], true);
      before.setFlags(flags);
      const from = [...before.feet];
      let far = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const body = at(OPEN);
        body.teleport([x, 0, z], true);
        body.setFlags(flags);
        for (let i = 0; i < 120; i++) body.step({ x: dx, z: dz, jump: false, crouch: true });
        far = Math.max(far, Math.hypot(body.feet[0] - from[0]!, body.feet[2] - from[2]!));
      }
      expect(far, `shut in at ${box.at}`).toBeGreaterThan(0.5);
    }
  });

  test('crouching along the sides of the ward is out of his reach', () => {
    const patrol = layout.patrol!;
    const flags = new Set(['rounds']);
    const boxes = layout.boxes.filter((b) => present(b, flags));
    const { cells } = reachable(at(), PLAYER.crouchHeight);
    const safe = cells.filter(([x, z]) => Math.abs(x) >= 1.8 && Math.abs(x) < 5 && z > -5.5);
    expect(safe.length).toBeGreaterThan(300);
    for (let i = 1; i < patrol.path.length; i++) {
      const [ax, , az] = patrol.path[i - 1]!;
      const [bx, , bz] = patrol.path[i]!;
      for (let t = 0; t <= 1; t += 0.05) {
        const him: Vec3 = [ax + (bx - ax) * t, 0, az + (bz - az) * t];
        for (const [x, z] of safe) expect(catches(patrol, him, { p: [x, 0, z], crouch: true }, boxes), `${x},${z}`).toBe(false);
      }
    }
    expect(at().fits(patrol.caughtAt.at, PLAYER.height)).toBe(true);
  });
});
