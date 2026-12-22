import { beforeAll, describe, expect, test } from 'bun:test';
import { initPhysics, Walker } from '../src/physics.ts';
import { PLAYER } from '../src/shared/constants.ts';
import { LAYOUTS } from '../src/shared/layouts/index.ts';
import type { Box, Layout, Vec3 } from '../src/shared/layout.ts';
import { isStatic } from '../src/shared/static.ts';
import { Resolution } from '../src/world/resolution.ts';

beforeAll(initPhysics);

type Move = { jump?: boolean; crouch?: boolean };

/** Holds "forward" toward a point until the body gets there, or gives up after a few seconds. */
function walk(body: Walker, [x, z]: [number, number], move: Move = {}, seconds = 8): boolean {
  for (let i = 0; i < seconds * 60; i++) {
    const dx = x - body.feet[0];
    const dz = z - body.feet[2];
    const distance = Math.hypot(dx, dz);
    if (distance < 0.08 && body.grounded) return true;
    const k = distance < 0.08 ? 0 : Math.min(1, distance * 8) / distance;
    body.step({ x: dx * k, z: dz * k, jump: (move.jump ?? false) && distance > 0.45, crouch: move.crouch ?? false });
  }
  return false;
}

/** A bare room with a floor and whatever else a test needs. */
function hall(boxes: Box[], at: Vec3 = [0, 0, 0]): Walker {
  const layout: Layout = {
    id: 'circus', spawn: { at, yaw: 0 }, props: [], motions: [], interactables: [], npcs: [], lamps: [], exit: { at: [0, 0, 0], size: [1, 1, 1] },
    boxes: [{ at: [0, -0.1, 0], size: [40, 0.2, 40], mat: 'planks' }, ...boxes],
  };
  return new Walker(layout);
}

const still = { x: 0, z: 0, jump: false, crouch: false };
const settle = (body: Walker, steps = 20, input = still) => {
  for (let i = 0; i < steps; i++) body.step(input);
};

describe('the body', () => {
  test('gets up to speed and stops softly but soon', () => {
    const body = hall([]);
    settle(body);
    body.step({ ...still, x: 1 });
    expect(body.feet[0]).toBeLessThan(0.02);
    settle(body, 20, { ...still, x: 1 });
    const from = body.feet[0];
    settle(body, 60, { ...still, x: 1 });
    expect(body.feet[0] - from).toBeCloseTo(PLAYER.speed, 1);
    const stopping = body.feet[0];
    settle(body, 30);
    expect(body.feet[0] - stopping).toBeLessThan(0.25);
  });

  test('never stutters on a flat floor or along a wall', () => {
    const body = hall([{ at: [0, 1.5, 1], size: [38, 3, 0.2] }]);
    settle(body, 60, { ...still, x: 0.8, z: 0.6 });
    for (let i = 0; i < 240; i++) {
      body.step({ ...still, x: 0.8, z: 0.6 });
      expect(body.feet[0] - body.before[0]).toBeCloseTo((0.8 * PLAYER.speed) / 60, 2.5);
    }
  });

  test('steps onto a low ledge by itself, but not onto a high one', () => {
    const low = hall([{ at: [2, 0.09, 0], size: [1, 0.18, 2] }]);
    expect(walk(low, [2, 0])).toBe(true);
    expect(low.feet[1]).toBeCloseTo(0.18, 1);
    expect(walk(hall([{ at: [2, 0.2, 0], size: [1, 0.4, 2] }]), [2, 0], {}, 3)).toBe(false);
  });

  test('climbs five steps of 0.55 m by jumping', () => {
    const steps: Box[] = [1, 2, 3, 4, 5].map((n) => ({ at: [1 + n * 0.9, (n * 0.55) / 2, 0], size: [0.9, n * 0.55, 1.4] }));
    const body = hall(steps);
    for (const n of [1, 2, 3, 4, 5]) expect(walk(body, [1 + n * 0.9, 0], { jump: true }, 4), `step ${n} at ${body.feet}`).toBe(true);
    expect(body.feet[1]).toBeCloseTo(2.75, 1);
    expect(walk(hall(steps), [1.9, 0], {}, 3)).toBe(false);
  });

  test('a jump pressed just too early or just too late still counts', () => {
    const early = hall([], [0, 0.35, 0]);
    let pressed = false;
    let top = 0;
    for (let i = 0; i < 90; i++) {
      const jump: boolean = !pressed && early.feet[1] < 0.12;
      pressed ||= jump;
      early.step({ ...still, jump });
      if (pressed && i > 40) top = Math.max(top, early.feet[1]);
    }
    expect(top).toBeGreaterThan(0.4);

    const late = hall([{ at: [0, 0.5, 0], size: [2, 1, 2] }], [0, 1, 0]);
    settle(late);
    while (late.grounded) late.step({ ...still, x: 1 });
    settle(late, 3, { ...still, x: 1 });
    const height = late.feet[1];
    late.step({ ...still, x: 1, jump: true });
    settle(late, 8, { ...still, x: 1 });
    expect(late.feet[1]).toBeGreaterThan(height + 0.2);
  });

  test('stays down under a low ceiling and stands up when out', () => {
    const body = hall([{ at: [2, 1.3, 0], size: [2, 0.4, 2] }]);
    settle(body);
    expect(walk(body, [2, 0], {}, 3)).toBe(false);
    expect(walk(body, [2, 0], { crouch: true })).toBe(true);
    settle(body, 30);
    expect(body.crouched).toBe(true);
    expect(body.cramped()).toBe(true);
    walk(body, [4.5, 0]);
    expect(body.crouched).toBe(false);
  });

  test('knows what it walks on', () => {
    const body = hall([{ at: [3, 0.02, 0], size: [2, 0.04, 2], mat: 'duct' }]);
    settle(body);
    expect(body.underfoot()).toBe('planks');
    walk(body, [3, 0]);
    expect(body.underfoot()).toBe('duct');
  });
});

describe('the high wire', () => {
  const wire: Box[] = [
    { at: [-6.6, 3.1, 0], size: [1.4, 0.2, 1.4] },
    { at: [6.6, 3.1, 0], size: [1.4, 0.2, 1.4] },
    { at: [0, 3.17, 0], size: [11.8, 0.06, 0.34] },
  ];

  /** Walks east, looking `error` degrees off and correcting every `every` seconds, as a person does. */
  function cross(error: number, every: number): Walker {
    const body = hall(wire, [-6.3, 3.2, 0]);
    settle(body);
    let aim = 0;
    let sign = 1;
    for (let i = 0; i < 12 * 60 && body.feet[0] < 6.2 && body.feet[1] > 1; i++) {
      if (i % Math.round(every * 60) === 0) {
        // Aims back at a point on the wire three metres on, and misses by a little.
        aim = Math.atan2(-body.feet[2], 3) + (sign * error * Math.PI) / 180;
        sign = -sign;
      }
      body.step({ ...still, x: Math.cos(aim), z: Math.sin(aim) });
    }
    return body;
  }

  test('can be crossed with some care', () => {
    for (const [error, every] of [[2, 0.5], [4, 0.6], [5, 0.4]] as const) {
      const body = cross(error, every);
      expect(body.feet[0], `${error} degrees off every ${every} s: ${body.feet}`).toBeGreaterThan(6);
      expect(body.feet[1]).toBeCloseTo(3.2, 1);
    }
  });

  test('but not without looking', () => {
    const body = cross(5, 20);
    settle(body, 90);
    expect(body.feet[1]).toBeLessThan(0.1);
  });

  test('stepping off the side falls to the ground', () => {
    const body = hall(wire, [0, 3.2, 0]);
    settle(body);
    expect(body.feet[1]).toBeCloseTo(3.2, 1);
    settle(body, 90, { ...still, z: 1 });
    expect(body.feet[1]).toBeLessThan(0.1);
  });

  test('a string of lanterns half way takes a crouch', () => {
    const lanterns: Box = { at: [0, 4.6, 0], size: [0.3, 0.9, 1.2] };
    const go = (crouch: boolean) => {
      const body = hall([...wire, lanterns], [-2, 3.2, 0]);
      settle(body);
      walk(body, [2, 0], { crouch }, 5);
      return body.feet[0];
    };
    expect(go(false)).toBeLessThan(0);
    expect(go(true)).toBeGreaterThan(1.8);
  });
});

describe('things that come and go', () => {
  test('a box can appear and disappear again', () => {
    const body = hall([{ at: [2, 1, 0], size: [0.2, 2, 6], showIf: 'shut', hideIf: 'broken' }]);
    expect(walk(body, [4, 0])).toBe(true);
    body.teleport([0, 0, 0]);
    body.setFlags(new Set(['shut']));
    expect(walk(body, [4, 0], {}, 3)).toBe(false);
    body.setFlags(new Set(['shut', 'broken']));
    expect(walk(body, [4, 0])).toBe(true);
    body.setFlags(new Set(['shut']));
    expect(walk(body, [0, 0], {}, 3)).toBe(false);
  });

  test('what appears on top of somebody pushes them out, on their side of the wall', () => {
    const body = hall([
      { at: [0, 0.6, 0], size: [1.6, 1.2, 1.6], showIf: 'fall' },
      { at: [1, 1.5, 0], size: [0.2, 3, 8] },
    ]);
    settle(body);
    walk(body, [0.5, 0]);
    body.setFlags(new Set(['fall']));
    expect(body.fits(body.feet, PLAYER.height)).toBe(true);
    expect(body.feet[0]).toBeLessThan(1);
    settle(body, 60);
    expect(walk(body, [-3, 2])).toBe(true);
  });
});

test('only props that never change are baked', () => {
  const layout: Layout = { ...LAYOUTS.circus, motions: [{ flag: 'x', prop: 'desk', part: 'door' }] };
  const at: Vec3 = [0, 0, 0];
  expect(isStatic({ model: 'crate', at }, layout)).toBe(true);
  expect(isStatic({ id: 'shelf', model: 'crate', at }, layout)).toBe(true);
  expect(isStatic({ id: 'desk', model: 'desk', at }, layout)).toBe(false);
  expect(isStatic({ model: 'crate', at, showIf: 'x' }, layout)).toBe(false);
});

describe('the resolution', () => {
  /** Runs a machine whose frame time depends on the scale, and returns the scale over time. */
  function run(ms: (scale: number) => number, seconds: number): number[] {
    const resolution = new Resolution(0.6, 1, 1);
    const seen: number[] = [];
    for (let t = 0; t < seconds; ) {
      const frame = Math.max(16.7, ms(resolution.scale));
      resolution.sample(frame);
      seen.push(resolution.scale);
      t += frame / 1000;
    }
    return seen;
  }

  test('falls until 50 frames a second hold, then stays put', () => {
    const seen = run((s) => 6 + 24 * s * s, 60);
    expect(seen.at(-1)!).toBeLessThan(0.85);
    expect(6 + 24 * seen.at(-1)! ** 2).toBeLessThan(20.5);
    const late = seen.slice(Math.floor(seen.length / 2));
    expect(late.filter((s, i) => i > 0 && s !== late[i - 1]).length).toBeLessThan(5);
  });

  test('is left alone on a fast machine, and where it does not help', () => {
    expect(new Set(run(() => 8, 20))).toEqual(new Set([1]));
    expect(run(() => 30, 40).at(-1)).toBe(1);
  });
});
