import type { Cap, Input } from '../touch.ts';

/**
 * The first minutes: one short line at a time for somebody who has never finished a room. A line shows when it matters
 * and goes as soon as the thing is done, or when it has been ignored for a while. It says how, never what.
 */
export type Tip = 'look' | 'walk' | 'use' | 'board' | 'tie' | 'crouch' | 'jump' | 'point' | 'ask';

export type Scene = {
  /** Finds on the board, conclusions not counted. */
  finds: number;
  /** Other players who are here. */
  friends: number;
  /** What stands in the way right now: a gap to crawl through, or an edge to climb. */
  ahead: 'low' | 'high' | null;
};

/** Seconds a line stays up for somebody who does something else. */
const PATIENCE: Record<Tip, number> = { look: 40, walk: 40, use: 90, board: 60, tie: 60, crouch: 9, jump: 9, point: 25, ask: 30 };
/** Seconds without anything new before the guide is brought up. */
const STUCK = 240;
/** Seconds between two lines, so that they do not chase each other. */
const BREATH = 1.2;
/** A radian and a bit of looking around shows that it works. */
const TURNED = 1.2;
const WALKED = 1.2;

export class Coach {
  private left = new Set<Tip>(['look', 'walk', 'use', 'board', 'tie', 'crouch', 'jump', 'point', 'ask']);
  private showing: Tip | null = null;
  private since = 0;
  private quietUntil = 0;
  private news: number;
  private began: number;
  private turned = 0;
  private walked = 0;
  private last: { x: number; y: number; z: number; yaw: number } | null = null;

  /** `now` is in seconds, here and below. */
  constructor(now: number) {
    this.began = this.news = now;
  }

  /** The player has done this, so it needs no more words. */
  learned(tip: Tip, now: number): void {
    if (!this.left.delete(tip) || this.showing !== tip) return;
    this.showing = null;
    this.quietUntil = now + BREATH;
  }

  /** The team found or opened something. */
  progress(now: number): void {
    this.news = now;
    if (this.showing === 'ask') this.showing = null;
  }

  /** Where the player is, whenever that changes. */
  moved(p: readonly [number, number, number], yaw: number, crouched: boolean, now: number): void {
    const { last } = this;
    this.last = { x: p[0], y: p[1], z: p[2], yaw };
    if (crouched) this.learned('crouch', now);
    if (!last) return;
    const far = Math.hypot(p[0] - last.x, p[2] - last.z);
    // Put somewhere else by the server.
    if (far > 1) return;
    this.walked += far;
    this.turned += Math.abs(Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw)));
    if (this.turned > TURNED) this.learned('look', now);
    if (this.walked > WALKED) this.learned('walk', now);
  }

  /** The line to show now, or null. */
  tick(now: number, scene: Scene): Tip | null {
    if (this.showing && now - this.since > PATIENCE[this.showing]) {
      // What stands in the way can stand there again. The rest has been said.
      if (this.showing === 'ask') this.news = now;
      else this.left.delete(this.showing);
      this.showing = null;
      this.quietUntil = now + BREATH;
    }
    const wish = this.wish(now, scene);
    if (wish !== this.showing) {
      if (wish && now < this.quietUntil) return null;
      this.showing = wish;
      this.since = now;
    }
    return this.showing;
  }

  private wish(now: number, { finds, friends, ahead }: Scene): Tip | null {
    const { left, showing } = this;
    // An obstacle is only in the way for as long as somebody pushes against it, too short to read a line.
    const lingers = (tip: Tip) => showing === tip && now - this.since < 4;
    if (left.has('crouch') && (ahead === 'low' || lingers('crouch'))) return 'crouch';
    if (left.has('jump') && (ahead === 'high' || lingers('jump'))) return 'jump';
    for (const tip of ['look', 'walk', 'use'] as const) if (left.has(tip)) return tip;
    if (left.has('board') && finds > 0) return 'board';
    if (left.has('tie') && finds > 2) return 'tie';
    if (left.has('ask') && now - this.news > STUCK) return 'ask';
    if (left.has('point') && friends > 0 && now - this.began > 60) return 'point';
    return null;
  }
}

type Part = string | { cap: Cap };
const key = (cap: Cap): Part => ({ cap });

/** The line itself, for the hands that are on the game. */
export function words(tip: Tip, input: Input, guide: string): Part[] {
  const touch = input === 'touch';
  const pad = input === 'pad';
  switch (tip) {
    case 'look':
      return [touch ? 'Drag with your right thumb to look around' : pad ? 'Move the right stick to look around' : 'Move the mouse to look around'];
    case 'walk':
      return touch ? ['Push your left thumb up to walk'] : pad ? ['Move the left stick to walk'] : [key('forward'), key('left'), key('back'), key('right'), 'to walk'];
    case 'use':
      return touch ? ['When a thing has a name, tap it to touch, open or talk'] : [key('use'), 'when a thing has a name, to touch, open or talk'];
    case 'board':
      return touch ? ['Tap Board to see what the team has found'] : [key('notebook'), 'to see what the team has found'];
    case 'tie':
      return touch
        ? ['On the board, tie two cards that explain each other']
        : pad
          ? ['On the board,', key('tie'), 'ties a card to another that explains it']
          : ['On the board, drag from the pin of one card to another that explains it'];
    case 'crouch':
      return touch ? ['It is low here. Tap Crouch to get down'] : pad ? ['It is low here.', key('crouch'), 'to get down'] : ['It is low here. Hold', key('crouch'), 'to get down'];
    case 'jump':
      return touch ? ['Tap Jump to get up there'] : [key('jump'), 'to jump up there'];
    case 'point':
      return touch ? ['Look at something and tap Point to show it to the others'] : [key('point'), 'shows the others what you are looking at'];
    case 'ask':
      return [`Stuck? Talk to ${guide} and ask what now`];
  }
}
