import type { Box, Vec3 } from '../shared/layout.ts';

export type Aimable = { id: string; at: Vec3; size: Vec3 };

/** Distance along a ray to where it enters a box, or null. */
export function rayBox(origin: Vec3, direction: Vec3, at: Vec3, size: Vec3): number | null {
  let near = 0;
  let far = Infinity;
  for (let i = 0; i < 3; i++) {
    const low = at[i]! - size[i]! / 2;
    const high = at[i]! + size[i]! / 2;
    if (Math.abs(direction[i]!) < 1e-8) {
      if (origin[i]! < low || origin[i]! > high) return null;
      continue;
    }
    let a = (low - origin[i]!) / direction[i]!;
    let b = (high - origin[i]!) / direction[i]!;
    if (a > b) [a, b] = [b, a];
    near = Math.max(near, a);
    far = Math.min(far, b);
    if (near > far) return null;
  }
  return near;
}

const overlaps = (a: { at: Vec3; size: Vec3 }, b: { at: Vec3; size: Vec3 }): boolean =>
  [0, 1, 2].every((i) => Math.abs(a.at[i]! - b.at[i]!) < (a.size[i]! + b.size[i]!) / 2);

/** The nearest thing under the crosshair that no wall or piece of furniture stands in front of. */
export function aim<T extends Aimable>(origin: Vec3, direction: Vec3, targets: T[], solids: Box[], range = 3.5): T | null {
  let best: T | null = null;
  let nearest = range;
  for (const target of targets) {
    const distance = rayBox(origin, direction, target.at, target.size);
    if (distance === null || distance >= nearest) continue;
    const hidden = solids.some((solid) => {
      // Whatever the thing is part of does not hide it.
      if (overlaps(solid, target)) return false;
      const wall = rayBox(origin, direction, solid.at, solid.size);
      return wall !== null && wall < distance - 0.02;
    });
    if (hidden) continue;
    best = target;
    nearest = distance;
  }
  return best;
}
