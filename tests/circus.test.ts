import { beforeAll, describe, expect, test } from 'bun:test';
import { circus as story } from '../server/story/circus.ts';
import type { Cond, Effect } from '../server/story/types.ts';
import { initPhysics, Walker } from '../src/physics.ts';
import { PLAYER } from '../src/shared/constants.ts';
import type { Vec3 } from '../src/shared/layout.ts';
import { circus as layout } from '../src/shared/layouts/circus.ts';
import type { LockAnswer } from '../src/shared/protocol.ts';
import { reachOf } from '../src/shared/reach.ts';
import { play } from './play.ts';
import { SPOTS } from './spots.ts';

type Game = ReturnType<typeof play>;

const PATTERN = [false, true, false, true, true, false];
const TUNE = [0, 7, 2, 7, 3];

function tie(g: Game, a: string, b: string, insight: string): void {
  expect(g.link(a, b).ok, `${a} + ${b}`).toBe(true);
  expect(g.clues()).toContain(insight);
}

function opens(g: Game, at: string, value: LockAnswer): void {
  const result = g.answer(at, at, value);
  expect(result.ok, `${at}: ${result.message}`).toBe(true);
}

function actOne(g: Game): void {
  for (const id of ['mirror', 'vanity-drawer', 'poster', 'coat', 'blotter', 'desk-top', 'perch']) g.use(id);
  opens(g, 'clock', '9:17');
  g.use('desk-bottom');
  tie(g, 'clipping', 'ledger', 'no-net');
  g.use('wagon-letter');
  opens(g, 'trunk', ['blue', 'yellow', 'red', 'green']);
  g.use('winch');
  expect(g.flags()).toContain('open:ring');
}

function caravan(g: Game): void {
  opens(g, 'hatch', 'SWALLOW');
  for (const id of ['parrot', 'suitcase', 'pigeonholes']) g.use(id);
  tie(g, 'patsies', 'contract', 'scapegoats');
}

function ring(g: Game): void {
  g.use('cue-sheet');
  opens(g, 'dimmers', PATTERN);
  opens(g, 'calliope', TUNE);
  g.use('net-hooks');
  g.use('sausage-cart');
  g.talk('biscuit', 'sausage');
  g.talk('goliath', 'letter');
  tie(g, 'cue-sheet', 'goliath-letter', 'he-knew');
  g.use('cannon');
  g.use('strongbox');
  tie(g, 'policy', 'ledger', 'for-money');
}

function faces(g: Game): void {
  g.use('under-table');
  tie(g, 'wheels', 'photo', 'zora-is-elsa');
  g.talk('zora', 'unveil');
  g.use('cabinet');
  g.talk('vane', 'confess');
  g.talk('pip', 'admit');
  tie(g, 'pip-admits', 'zora-truth', 'the-trap');
}

function everything(g: Game): void {
  actOne(g);
  caravan(g);
  ring(g);
  faces(g);
}

const LINES: [number, string][] = [[3, 'cashbox'], [2, 'no-net'], [1, 'he-knew'], [2, 'for-money'], [2, 'scapegoats']];

describe('the last act, played through', () => {
  for (const [name, last, title] of [
    ['telling all of it', [1, 'the-trap'], 'All of it'],
    ['keeping the secret', [2, 'vane-found'], 'A kindness'],
  ] as [string, [number, string], string][]) {
    test(`${name}, with every clue found`, () => {
      const g = play('circus', { players: ['Asha', 'Ravi'] });
      everything(g);
      expect(g.items()).toEqual([]);
      const result = g.statement('exit', 'statement', [...LINES, last]);
      expect(result.ok, result.message).toBe(true);
      expect(g.last('end')).toBeUndefined();
      g.leave();
      const { ending } = g.last('end')!;
      expect(ending.won).toBe(true);
      expect(ending.title).toBe(title);
      expect(ending.stats.clues).toBe(ending.stats.of);
      expect(ending.stats.wrong).toBe(0);
    });
  }

  test('any fitting pair of cards earns its insight', () => {
    for (const { clue, pairs } of story.insights) {
      for (const [a, b] of pairs) {
        const g = play('circus');
        everything(g);
        expect(g.link(b, a).ok, `${clue}: ${a} + ${b}`).toBe(true);
      }
    }
  });

  test('any proof listed is good enough, and nothing else is', () => {
    const { statement } = story.locks;
    if (statement?.kind !== 'statement') throw new Error('no statement');
    const lines: [number, string][] = [...LINES, [1, 'pip-admits']];
    statement.questions.forEach((q, i) => {
      for (const [pick, proofs] of Object.entries(q.accept)) {
        for (const proof of proofs) {
          const g = play('circus');
          everything(g);
          expect(g.statement('exit', 'statement', lines.map((l, j) => (j === i ? [Number(pick), proof] : l))).ok, `${q.q} ${proof}`).toBe(true);
        }
      }
      const g = play('circus');
      everything(g);
      expect(g.statement('exit', 'statement', lines.map((l, j) => (j === i ? [l[0], 'iou'] : l))).ok).toBe(false);
      g.wait(20_000);
      const wrong = q.options.findIndex((_, k) => !(k in q.accept));
      expect(g.statement('exit', 'statement', lines.map((l, j) => (j === i ? [wrong, l[1]] : l))).ok).toBe(false);
    });
  });

  test('nobody is stranded: the guides always name a step until the statement is given', () => {
    const g = play('circus');
    const asked = () => {
      g.wait(45_000);
      const vague = g.talk('pip', 'nudge')!.join(' ');
      g.wait(45_000);
      return [vague, g.talk('pip', 'nudge')!.join(' ')];
    };
    expect(asked()).toEqual([story.nudges[0]!.hint, story.nudges[0]!.say]);
    actOne(g);
    caravan(g);
    const ringStep = story.nudges.find((n) => n.lead === 'cue-sheet')!;
    expect(asked()).toEqual([ringStep.hint, ringStep.say]);
    ring(g);
    faces(g);
    expect(asked()).toEqual([story.nudges.at(-1)!.hint, story.nudges.at(-1)!.say]);
  });
});

describe('no guessing', () => {
  const answers: Record<string, LockAnswer> = {
    clock: '9:17', trunk: ['blue', 'yellow', 'red', 'green'], hatch: 'SWALLOW', dimmers: PATTERN,
  };

  test('the right answer is only a hunch until its clues are found, and costs nothing', () => {
    const g = play('circus');
    const { endsAt } = g.state();
    for (const [lock, value] of Object.entries(answers)) {
      const result = g.answer(lock, lock, value);
      expect(result).toMatchObject({ ok: false, hunch: true, message: story.locks[lock]!.hunch! });
    }
    expect(g.state().endsAt).toBe(endsAt);
    expect(g.flags()).toEqual([]);
  });

  test('the organ has no breath without the lamps, and no steps without her tune', () => {
    const g = play('circus');
    expect(() => g.answer('calliope', 'calliope', TUNE)).toThrow();
    g.use('cue-sheet');
    opens(g, 'dimmers', PATTERN);
    expect(g.answer('calliope', 'calliope', TUNE).hunch).toBe(true);
    g.use('vanity-drawer');
    g.wait(10_000);
    opens(g, 'calliope', TUNE);
    expect(g.last('fx')).toBeDefined();
  });

  test('goliath takes no statement before vane is found, nor without cards', () => {
    const g = play('circus');
    const full: [number, string][] = [...LINES, [2, 'vane-found']];
    expect(() => g.statement('exit', 'statement', full)).toThrow();
    actOne(g);
    faces2(g);
    const result = g.statement('exit', 'statement', full);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('of 6');
    expect(g.flags()).not.toContain('open:exit');
  });

  /** The quickest way to Vane, with most of the evidence still lying about. */
  function faces2(g: Game): void {
    g.use('under-table');
    g.link('wheels', 'photo');
    g.talk('zora', 'unveil');
    g.use('cabinet');
  }

  test('zora keeps her veil until the team knows both things', () => {
    const g = play('circus');
    g.use('mirror');
    g.use('under-table');
    g.link('wheels', 'photo');
    g.talk('zora', 'unveil');
    expect(g.clues()).not.toContain('zora-truth');
    expect(g.items()).toEqual([]);
  });

  test('keys, handles and sausages are needed', () => {
    const g = play('circus');
    for (const id of ['desk-bottom', 'winch', 'strongbox', 'cabinet']) g.use(id);
    g.talk('biscuit', 'sausage');
    expect(g.clues()).toEqual(['contract']);
    expect(g.flags().filter((f) => f.startsWith('open:'))).toEqual([]);
  });
});

describe('everything fits together', () => {
  const things = layout.interactables.map((i) => i.id);
  const rules = [
    ...Object.values(story.use).flat(),
    ...Object.values(story.npcs).flatMap((n) => [...n.greeting, ...n.topics]),
    ...(story.derived ?? []),
  ];
  const effects: Effect[] = [
    ...rules.flatMap((r) => r.do),
    ...Object.values(story.locks).flatMap((l) => l.onSolve),
    ...story.insights.flatMap((i) => i.do ?? []),
    ...story.events.flatMap((e) => e.do.flat()),
    ...Object.values(story.onClue ?? {}).flat(),
  ];
  const raised = new Set([
    ...effects.flatMap((e) => ('flag' in e ? [e.flag] : 'give' in e ? [`got:${e.give}`] : [])),
    ...Object.values(story.locks).flatMap((l) => (l.kind === 'statement' ? l.questions.flatMap((q) => Object.values(q.raises ?? {})) : [])),
  ]);
  const clues = Object.keys(story.clues);

  test('every thing does something, and every rule has a thing', () => {
    expect(Object.keys(story.use).sort()).toEqual([...things].sort());
    expect(Object.keys(story.npcs).sort()).toEqual(layout.npcs.map((n) => n.id).sort());
    expect(new Set(things).size).toBe(things.length);
    expect(Object.keys(SPOTS.circus).sort()).toEqual([...things, ...layout.npcs.map((n) => n.id)].sort());
  });

  test('every id that is mentioned exists', () => {
    const conds: (Cond | undefined)[] = [
      ...rules.map((r) => r.if), ...story.nudges.flatMap((n) => [n.if, n.done]), ...story.events.map((e) => e.if),
      ...story.won.map((e) => e.if), ...story.lost.map((e) => e.if),
    ];
    for (const cond of conds) {
      for (const f of cond?.flags ?? []) expect([...raised]).toContain(f);
      for (const c of cond?.clues ?? []) expect(clues).toContain(c);
      for (const i of cond?.items ?? []) expect(Object.keys(story.items)).toContain(i);
      for (const n of cond?.not ?? []) expect([...raised, ...clues]).toContain(n);
    }
    for (const e of story.events) if (e.after) expect([...raised]).toContain(e.after.flag);
    for (const e of effects) {
      if ('clue' in e) expect(clues).toContain(e.clue);
      if ('give' in e) expect(Object.keys(story.items)).toContain(e.give);
      if ('take' in e) expect(Object.keys(story.items)).toContain(e.take);
      if ('lock' in e) expect(Object.keys(story.locks)).toContain(e.lock);
      if ('lead' in e) expect(things).toContain(e.lead[1]);
      if ('fx' in e && e.at) expect(things).toContain(e.at);
    }
    for (const n of story.nudges) if (n.lead) expect(things).toContain(n.lead);
    for (const l of Object.values(story.locks)) for (const c of l.knows) expect(clues).toContain(c);
    for (const { clue, pairs } of story.insights) for (const c of [clue, ...pairs.flat()]) expect(clues).toContain(c);
    const flagged = [...layout.boxes, ...layout.props, ...layout.interactables, ...layout.npcs, ...layout.lamps];
    for (const { showIf, hideIf } of flagged) for (const f of [showIf, hideIf]) if (f) expect([...raised]).toContain(f);
    for (const m of layout.motions) {
      // Levers that stay down are named too, or the map would show which ones are right.
      if (!/^up:[1-6]$/.test(m.flag)) expect([...raised]).toContain(m.flag);
      expect(layout.props.map((p) => p.id)).toContain(m.prop);
    }
    const given = new Set([...story.start, ...story.insights.map((i) => i.clue), ...effects.flatMap((e) => ('clue' in e ? [e.clue] : []))]);
    expect([...given].sort()).toEqual([...clues].sort());
  });

  test('nothing the browser downloads gives the story away', async () => {
    const shown = [...layout.interactables.flatMap((i) => [i.label, i.tooLow ?? '']), story.synopsis].join('\n');
    expect(shown).not.toMatch(/swallow|smith|insur|\bnet\b|elsa|9:17|nine seventeen|14|sold/i);
    const files: [string, string][] = [];
    for await (const file of new Bun.Glob('**/*.ts').scan('src')) files.push([file, await Bun.file(`src/${file}`).text()]);
    const holding = (text: string) => files.filter(([, code]) => code.includes(text)).map(([file]) => file);
    const secrets = [...Object.values(story.clues).map((c) => c.text), ...Object.values(story.locks).flatMap((l) => [l.solved, l.hunch ?? l.solved]), ...story.won.flatMap((e) => e.paragraphs)];
    for (const text of secrets) expect(holding(text.slice(0, 30)), text).toEqual([]);
    for (const answer of ['SWALLOW', '9:17']) expect(holding(answer), answer).toEqual([]);
    // The keys of the organ have pictures, all eight of them.
    expect(holding('swallow').filter((file) => file !== 'ui/emblems.ts')).toEqual([]);
  });

  test('no dashes that a typewriter of the time would not have, and no empty lines', () => {
    const text = JSON.stringify(story);
    expect(text).not.toMatch(/[\u2013\u2014]/);
    expect(text).not.toMatch(/[:[,]""/);
  });
});

describe('the place itself', () => {
  beforeAll(initPhysics);

  const ALL = ['open:ring', 'open:hatch', 'open:steps', 'open:cabinet', 'open:exit', 'lights:wire'];
  const at = (flags: string[] = []): Walker => {
    const body = new Walker(layout);
    body.setFlags(new Set(flags));
    return body;
  };

  /** Holds "forward" toward each point in turn. Returns the point it could not get to, or null. */
  function walk(body: Walker, points: [number, number, ('jump' | 'crouch')?][], seconds = 9): string | null {
    for (const [x, z, how] of points) {
      let there = false;
      for (let i = 0; i < seconds * 60 && !there; i++) {
        const [dx, dz] = [x - body.feet[0], z - body.feet[2]];
        const distance = Math.hypot(dx, dz);
        there = distance < 0.1 && body.grounded;
        const k = distance < 0.1 ? 0 : Math.min(1, distance * 5) / distance;
        body.step({ x: dx * k, z: dz * k, jump: how === 'jump' && distance > 0.45, crouch: how === 'crouch' });
      }
      if (!there) return `stuck before ${x}, ${z} at ${body.feet.map((n) => n.toFixed(2))}`;
    }
    return null;
  }

  const CELL = 0.2;
  /**
   * Every place a body can get to: floor cells with a height, joined by steps, falls and jumps. Returns the places,
   * and which of them are dead ends (no way back to the start).
   */
  function explore(body: Walker): { places: Set<string>; traps: string[] } {
    const levels = new Map<string, number[]>();
    const at2 = (i: number, j: number): number[] => {
      const key = `${i},${j}`;
      let found = levels.get(key);
      if (!found) {
        const [x, z] = [i * CELL, j * CELL];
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
    const start = [Math.round(layout.spawn.at[0] / CELL), Math.round(layout.spawn.at[2] / CELL), 0] as const;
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
            if (![0, 1 / 3, 2 / 3, 1].every((t) => body.fits([(i + di * t) * CELL, high, (j + dj * t) * CELL], PLAYER.crouchHeight))) continue;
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

  const placesNear = (places: Set<string>, [x, y, z]: Vec3): boolean => {
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++)
        for (const h of [y, y - 0.02, y + 0.02]) if (places.has(`${Math.round(x / CELL) + di},${Math.round(z / CELL) + dj},${Math.round(h * 100) / 100}`)) return true;
    return false;
  };

  test('every thing can be used from a spot where a body can stand and get to', () => {
    const body = at(ALL);
    const { places } = explore(body);
    for (const [thing, [x, y, z, crouched]] of Object.entries(SPOTS.circus)) {
      expect(body.fits([x, y, z], crouched ? PLAYER.crouchHeight : PLAYER.height), `${thing} is inside something`).toBe(true);
      expect(placesNear(places, [x, y, z]), `${thing} cannot be got to`).toBe(true);
      const target = layout.interactables.find((i) => i.id === thing);
      if (target) expect(reachOf(target, { p: [x, y, z], crouch: !!crouched }), thing).toBe('ok');
      const npc = layout.npcs.find((n) => n.id === thing);
      if (npc) expect(reachOf({ at: [npc.at[0], 0.9, npc.at[2]], size: [0.6, 1.8, 0.6], reach: npc.reach ?? 2.2 }, { p: [x, y, z], crouch: false }), thing).toBe('ok');
    }
  });

  test('nobody can climb out or get stuck', () => {
    for (const flags of [[], ['open:ring', 'open:hatch'], ALL]) {
      const { places, traps } = explore(at(flags));
      expect(traps, `dead ends with ${flags}`).toEqual([]);
      const out = [...places].filter((p) => {
        const [x, z, y] = p.split(',').map(Number) as [number, number, number];
        const [px, pz] = [x * CELL, z * CELL];
        const tent = Math.abs(px) < 7 && Math.abs(pz) < 6.2;
        const van = px > -12 && px < -6.9 && Math.abs(pz) < 1.7;
        const top = Math.abs(px) < 9.1 && pz < -5.9 && pz > -24.1;
        const yard = Math.abs(px) < 3.1 && pz > 5.9 && pz < 10.2;
        return !(tent || van || top || yard) || y > 4;
      });
      expect(out).toEqual([]);
    }
  });

  test('the ring, the caravan and the yard are shut until they are opened', () => {
    const { places } = explore(at());
    for (const [x, , z] of [SPOTS.circus.dimmers!, SPOTS.circus.parrot!, [0, 0, 7.5]] as const) expect(placesNear(places, [x, 0, z])).toBe(false);
    const { places: ringOnly } = explore(at(['open:ring', 'open:hatch', 'open:exit']));
    for (const [x, , z] of [SPOTS.circus.dimmers!, SPOTS.circus.parrot!, [0, 0, 7.5]] as const) expect(placesNear(ringOnly, [x, 0, z])).toBe(true);
    expect(placesNear(ringOnly, [6.6, 3.2, -15])).toBe(false);
  });

  test('all six seats at the start are free', () => {
    const g = play('circus', { players: ['A', 'B', 'C', 'D', 'E', 'F'] });
    for (const id of g.ids) expect(at().fits(g.state(id).stance.p, PLAYER.height)).toBe(true);
  });

  test('from the start into the ring, once the curtain is up', () => {
    expect(walk(at(), [[0, -4], [0, -8]], 4)).not.toBeNull();
    expect(walk(at(['open:ring']), [[0, -4], [0, -9], [0, -21], [0, -22]])).toBeNull();
    // Over the curb takes a jump.
    expect(walk(at(['open:ring']), [[0, -8], [-6.3, -14], [-3.5, -14]], 5)).not.toBeNull();
    expect(walk(at(['open:ring']), [[0, -8], [-6.3, -14], [-3.5, -14, 'jump']])).toBeNull();
  });

  test('up the steps, across the wire and down the other side', () => {
    const up: [number, number, 'jump'?][] = [
      [0, -4], [0, -8], [6.6, -10], [6.6, -11.15, 'jump'], [6.6, -11.85, 'jump'], [6.6, -12.55, 'jump'], [6.6, -13.25, 'jump'], [6.6, -13.95, 'jump'], [6.6, -15, 'jump'],
    ];
    expect(walk(at(['open:ring']), up, 4)).not.toBeNull();
    const body = at(['open:ring', 'open:steps']);
    expect(walk(body, up)).toBeNull();
    expect(body.feet[1]).toBeCloseTo(3.2, 1);
    expect(walk(body, [[-1, -15]], 5)).not.toBeNull();
    expect(body.feet[0]).toBeGreaterThan(0);
    expect(walk(body, [[0.6, -15], [-0.8, -15, 'crouch'], [-6.5, -15]])).toBeNull();
    expect(body.feet[1]).toBeCloseTo(3.2, 1);
    expect(reachOf(layout.interactables.find((i) => i.id === 'net-hooks')!, { p: body.feet, crouch: false })).toBe('ok');
    // Off the edge: a fall, and then a free walk home.
    walk(body, [[-6.5, -13]], 3);
    expect(walk(body, [[-6.3, -9], [0, -8], [0, -3]])).toBeNull();
    expect(body.feet[1]).toBeLessThan(0.1);
  });

  test('under the wagon, through the hatch and back', () => {
    const way: [number, number, 'crouch'?][] = [[-3.6, 0], [-6, 0, 'crouch'], [-8.2, 0, 'crouch'], [-10.4, 0]];
    expect(walk(at(), way, 5)).not.toBeNull();
    expect(walk(at(['open:hatch']), way.map(([x, z]) => [x, z]), 4)).not.toBeNull();
    const body = at(['open:hatch']);
    expect(walk(body, way)).toBeNull();
    expect(body.crouched).toBe(false);
    expect(walk(body, [[-8.2, 0], [-3.6, 0, 'crouch'], [0, 0]])).toBeNull();
    expect(body.crouched).toBe(false);
  });

  test('up the crates to the rigging platform, only by jumping', () => {
    expect(walk(at(), [[4.6, -1.6], [6.3, -1.6]], 3)).not.toBeNull();
    const body = at();
    expect(walk(body, [[4.6, -1.6], [6.3, -1.6, 'jump'], [6.3, -0.55, 'jump'], [6.3, 0.55, 'jump'], [6.45, 2.3, 'jump']])).toBeNull();
    expect(body.feet[1]).toBeCloseTo(2, 1);
  });

  test('onto the drum by the cannon', () => {
    const body = at(['open:ring']);
    expect(walk(body, [[0, -4], [0, -9], [0, -17.6], [1.3, -17.6, 'jump']])).toBeNull();
    expect(body.feet[1]).toBeCloseTo(0.5, 1);
    expect(reachOf(layout.interactables.find((i) => i.id === 'cannon')!, { p: body.feet, crouch: false })).toBe('ok');
  });

  test('out through the flap into the exit, when goliath has opened it', () => {
    expect(walk(at(), [[0, 7.5]], 4)).not.toBeNull();
    const body = at(['open:exit']);
    expect(walk(body, [[0, 7.5], [1.5, 8.5]])).toBeNull();
    const { at: middle, size } = layout.exit;
    for (const axis of [0, 2] as const) expect(Math.abs(body.feet[axis] - middle[axis])).toBeLessThan(size[axis] / 2);
  });
});
