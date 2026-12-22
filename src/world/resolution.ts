/** Slower than this on average (ms) and the picture gets coarser; it must be quicker than `EASY` to get finer. */
const SLOW = 20.5;
const EASY = 17.4;

/**
 * Chooses how fine to draw so that the frame rate holds. A screen that waits for its refresh hides how much time is
 * left over, so going finer is a trial: if that turns out too slow, it goes back and waits longer before the next one.
 */
export class Resolution {
  scale: number;
  /** May change with the size of the window. */
  min: number;
  private max: number;
  private sum = 0;
  private frames = 0;
  private easy = 0;
  private patience = 4;
  private trial = false;
  /** Where the last descent began, to see whether it helped at all. */
  private from: { scale: number; ms: number } | null = null;
  private resting = 0;

  constructor(min: number, max: number, start: number) {
    this.min = min;
    this.max = max;
    this.scale = start;
  }

  /** Takes one frame's time. Returns true when the scale has changed. */
  sample(ms: number): boolean {
    // A hidden tab or a long hitch says nothing about drawing.
    if (ms > 250) return false;
    this.sum += ms;
    this.frames++;
    if (this.sum < 1000) return false;
    const mean = this.sum / this.frames;
    this.sum = this.frames = 0;
    if (this.resting > 0) {
      this.resting--;
      return false;
    }
    const old = this.scale;
    if (mean > SLOW) this.coarser(mean);
    else if (mean < EASY) this.finer();
    else {
      this.easy = 0;
      this.trial = false;
    }
    return this.scale !== old;
  }

  private coarser(mean: number): void {
    this.easy = 0;
    if (this.trial) {
      this.trial = false;
      this.patience = Math.min(120, this.patience * 3);
    }
    this.from ??= { scale: this.scale, ms: mean };
    if (this.scale <= this.min) {
      // All the way down and hardly faster: the time goes elsewhere, so have the sharper picture back.
      if (mean > this.from.ms * 0.9) this.scale = this.from.scale;
      this.from = null;
      this.resting = 60;
      return;
    }
    const step = Math.max(0.82, Math.min(0.95, Math.sqrt(18 / mean)));
    this.scale = Math.max(this.min, Math.round(this.scale * step * 100) / 100);
  }

  private finer(): void {
    this.from = null;
    if (this.trial) {
      this.trial = false;
      this.patience = Math.max(4, this.patience / 2);
    }
    if (this.scale >= this.max || ++this.easy < this.patience) return;
    this.easy = 0;
    this.trial = true;
    this.scale = Math.min(this.max, Math.round((this.scale + 0.05) * 100) / 100);
  }
}
