/** What one address may do, so that a stranger cannot fill the house or try codes by the thousand. */
export const LIMITS = {
  /** Open connections. A whole family or office can share one address. */
  sockets: 40,
  /** Rooms opened, and wrong codes tried, in one window. */
  rooms: 12,
  misses: 40,
  windowMs: 10 * 60_000,
} as const;

type Visitor = { sockets: number; rooms: number; misses: number; since: number };

/** Counts per address. Without an address (no proxy in front, as in development) nothing is limited. */
export class Visitors {
  private seen = new Map<string, Visitor>();
  private now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  private of(address: string): Visitor {
    let visitor = this.seen.get(address);
    if (!visitor) this.seen.set(address, (visitor = { sockets: 0, rooms: 0, misses: 0, since: this.now() }));
    if (this.now() - visitor.since > LIMITS.windowMs) Object.assign(visitor, { rooms: 0, misses: 0, since: this.now() });
    return visitor;
  }

  /** Takes one from the allowance, or says no. */
  take(address: string | undefined, what: 'sockets' | 'rooms' | 'misses'): boolean {
    if (!address) return true;
    const visitor = this.of(address);
    if (visitor[what] >= LIMITS[what]) return false;
    visitor[what]++;
    return true;
  }

  /** Whether the allowance is used up, without taking from it. */
  spent(address: string | undefined, what: 'sockets' | 'rooms' | 'misses'): boolean {
    return !!address && this.of(address)[what] >= LIMITS[what];
  }

  left(address: string | undefined): void {
    const visitor = address && this.seen.get(address);
    if (visitor) visitor.sockets = Math.max(0, visitor.sockets - 1);
  }

  /** Forgets addresses that are gone and have nothing left to answer for. */
  tidy(): void {
    for (const [address, { sockets, since }] of this.seen) {
      if (!sockets && this.now() - since > LIMITS.windowMs) this.seen.delete(address);
    }
  }
}

/** The address the proxy in front reports. The last one is the proxy's own word; earlier ones can be made up. */
export const addressOf = (headers: Headers): string | undefined => headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || undefined;
