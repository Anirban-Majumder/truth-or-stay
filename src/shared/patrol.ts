import { PLAYER } from './constants.ts';
import type { Box, Patrol, Vec3 } from './layout.ts';
import type { Stance } from './reach.ts';

/** Where the walker is `ms` after the round began, and which way he faces (radians about +y, 0 = +z). Null once done. */
export function patrolAt(patrol: Patrol, ms: number): { at: Vec3; facing: number } | null {
  let left = Math.max(0, (ms / 1000) * patrol.speed);
  for (let i = 1; i < patrol.path.length; i++) {
    const [ax, ay, az] = patrol.path[i - 1]!;
    const [bx, by, bz] = patrol.path[i]!;
    const length = Math.hypot(bx - ax, bz - az);
    if (left <= length) {
      const t = length ? left / length : 0;
      return { at: [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t], facing: Math.atan2(bx - ax, bz - az) };
    }
    left -= length;
  }
  return null;
}

/** Whether the straight line from `a` to `b` passes through the box. */
export function crosses(a: Vec3, b: Vec3, box: Pick<Box, 'at' | 'size'>): boolean {
  let enter = 0;
  let exit = 1;
  for (let i = 0; i < 3; i++) {
    const low = box.at[i]! - box.size[i]! / 2;
    const high = box.at[i]! + box.size[i]! / 2;
    const d = b[i]! - a[i]!;
    if (Math.abs(d) < 1e-9) {
      if (a[i]! <= low || a[i]! >= high) return false;
      continue;
    }
    const t0 = (low - a[i]!) / d;
    const t1 = (high - a[i]!) / d;
    enter = Math.max(enter, Math.min(t0, t1));
    exit = Math.min(exit, Math.max(t0, t1));
  }
  return enter < exit;
}

/**
 * Whether the walker, standing at `from`, catches a player. `boxes` are the ones in place right now. The line runs
 * from his eyes to the player's, so walls and tall furniture hide a player and a bed does not.
 */
export function catches(patrol: Patrol, from: Vec3, stance: Stance, boxes: Box[]): boolean {
  const { p, crouch } = stance;
  const room = patrol.within;
  if (room && (Math.abs(p[0] - room.at[0]) > room.size[0] / 2 || Math.abs(p[2] - room.at[2]) > room.size[2] / 2)) return false;
  if (Math.hypot(p[0] - from[0], p[2] - from[2]) > (crouch ? patrol.near : patrol.sight)) return false;
  const eyes: Vec3 = [from[0], from[1] + PLAYER.eye, from[2]];
  const head: Vec3 = [p[0], p[1] + (crouch ? PLAYER.crouchEye : PLAYER.eye), p[2]];
  return !boxes.some((box) => box.solid !== false && crosses(eyes, head, box));
}
