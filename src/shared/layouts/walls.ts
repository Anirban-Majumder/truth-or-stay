import type { Box } from '../layout.ts';

export type Gap = { from: number; to: number; top?: number };

/**
 * A straight wall along x (`axis` = 'x', at z = `line`) or along z (at x = `line`), with openings.
 * A gap with a `top` below the wall height gets a lintel above it.
 */
export function wall(
  axis: 'x' | 'z',
  line: number,
  from: number,
  to: number,
  height: number,
  mat: string,
  gaps: Gap[] = [],
  thickness = 0.2,
): Box[] {
  const piece = (a: number, b: number, y0: number, y1: number): Box => ({
    at: axis === 'x' ? [(a + b) / 2, (y0 + y1) / 2, line] : [line, (y0 + y1) / 2, (a + b) / 2],
    size: axis === 'x' ? [b - a, y1 - y0, thickness] : [thickness, y1 - y0, b - a],
    mat,
  });
  const out: Box[] = [];
  let cursor = from;
  for (const gap of [...gaps].sort((a, b) => a.from - b.from)) {
    if (gap.from > cursor) out.push(piece(cursor, gap.from, 0, height));
    if (gap.top !== undefined && gap.top < height) out.push(piece(gap.from, gap.to, gap.top, height));
    cursor = gap.to;
  }
  if (cursor < to) out.push(piece(cursor, to, 0, height));
  return out;
}

/** A floor whose top surface is at y = 0. */
export function floor(x0: number, x1: number, z0: number, z1: number, mat: string): Box {
  return { at: [(x0 + x1) / 2, -0.1, (z0 + z1) / 2], size: [x1 - x0, 0.2, z1 - z0], mat };
}

/** An invisible solid block, for furniture that is drawn by a model. */
export function block(x: number, z: number, w: number, d: number, h: number, y = 0, hideIf?: string): Box {
  return { at: [x, y + h / 2, z], size: [w, h, d], ...(hideIf && { hideIf }) };
}

/**
 * Invisible blocks along part of a circle, for a round curb. Angles are degrees from +z toward +x, like a prop's `rot`.
 * Colliders are axis aligned, so the arc is a string of short ones.
 */
export function arc(x: number, z: number, radius: number, from: number, to: number, height: number, thickness: number): Box[] {
  const count = Math.max(1, Math.round((to - from) / 9));
  const step = (to - from) / count;
  const chord = 2 * radius * Math.sin((step * Math.PI) / 360);
  return Array.from({ length: count }, (_, i) => {
    const a = ((from + (i + 0.5) * step) * Math.PI) / 180;
    const [s, c] = [Math.abs(Math.sin(a)), Math.abs(Math.cos(a))];
    return block(x + Math.sin(a) * radius, z + Math.cos(a) * radius, c * chord + s * thickness, s * chord + c * thickness, height);
  });
}

/** Collision for rising rows (bleachers, steps), each `depth` deep. `up` is the direction they climb. */
export function rows(
  [x, z]: [number, number],
  up: '+x' | '-x' | '+z' | '-z',
  width: number,
  depth: number,
  heights: number[],
  showIf?: string,
): Box[] {
  const sign = up[0] === '+' ? 1 : -1;
  return heights.map((h, i) => {
    const along = (i + 0.5 - heights.length / 2) * depth * sign;
    const box = up[1] === 'x' ? block(x + along, z, depth, width, h) : block(x, z + along, width, depth, h);
    return showIf ? { ...box, showIf } : box;
  });
}
