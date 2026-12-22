const KEPT = 5;

/**
 * What time it is on the server. A message only ever arrives late, and very late on a phone that is busy building a
 * room, so of the last few the one that took the shortest is right.
 */
export class ServerClock {
  private seen: number[] = [];

  /** The server said it was `now` when it was `here` on this machine. */
  hear(now: number, here = performance.now()): void {
    this.seen.push(here - now);
    if (this.seen.length > KEPT) this.seen.shift();
  }

  /** A new room, or back after a break: what was heard before does not count. */
  forget(): void {
    this.seen = [];
  }

  /** A moment on the server's clock, on this machine's. */
  here(moment: number): number {
    return moment + (this.seen.length ? Math.min(...this.seen) : 0);
  }
}
