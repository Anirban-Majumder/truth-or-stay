import { DEFAULT_REACH, PLAYER } from './constants.ts';
import type { Vec3 } from './layout.ts';

export type Target = { at: Vec3; size?: Vec3; reach?: number; crouch?: boolean; minY?: number };
export type Stance = { p: Vec3; crouch: boolean };
export type Reach = 'ok' | 'far' | 'stand' | 'low';

/** Whether a player whose feet are at `stance.p` can touch the target. `slack` absorbs network lag. */
export function reachOf(target: Target, stance: Stance, slack = 0): Reach {
  const eye = [stance.p[0], stance.p[1] + (stance.crouch ? PLAYER.crouchEye : PLAYER.eye), stance.p[2]];
  let squared = 0;
  for (let i = 0; i < 3; i++) {
    const half = (target.size?.[i] ?? 0) / 2;
    const d = Math.max(Math.abs(eye[i]! - target.at[i]!) - half, 0);
    squared += d * d;
  }
  if (Math.sqrt(squared) > (target.reach ?? DEFAULT_REACH) + slack) return 'far';
  if (target.crouch && !stance.crouch) return 'stand';
  if (target.minY !== undefined && stance.p[1] < target.minY - 0.05) return 'low';
  return 'ok';
}

/** Whether something conditional (a box, a thing, a person) is there at all with these flags set. */
export function present(thing: { showIf?: string; hideIf?: string }, flags: { has(flag: string): boolean }): boolean {
  return (!thing.showIf || flags.has(thing.showIf)) && !(thing.hideIf && flags.has(thing.hideIf));
}
