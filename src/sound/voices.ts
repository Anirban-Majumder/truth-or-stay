import type { Vec3 } from '../shared/layout.ts';

export type Voice = {
  /** Without a place it is in the player's own ears, and nearer than anything. */
  at?: Vec3;
  stop: () => void;
};

/** Keeps the number of sounds at one time within what a phone can mix. The farthest gives way. */
export class Voices {
  private playing: Voice[] = [];
  private most: number;

  constructor(most: number) {
    this.most = most;
  }

  get count(): number {
    return this.playing.length;
  }

  /** False when the new one is the farthest of all, and should not start. */
  add(voice: Voice, ears: Vec3): boolean {
    if (this.playing.length >= this.most) {
      const far = ({ at }: Voice) => (at ? Math.hypot(at[0] - ears[0], at[1] - ears[1], at[2] - ears[2]) : 0);
      // Of two as far away, the older one goes.
      const farthest = this.playing.reduce((most, one) => (far(one) > far(most) ? one : most));
      if (far(voice) > far(farthest)) return false;
      this.remove(farthest);
      farthest.stop();
    }
    this.playing.push(voice);
    return true;
  }

  remove(voice: Voice): void {
    const index = this.playing.indexOf(voice);
    if (index >= 0) this.playing.splice(index, 1);
  }
}
