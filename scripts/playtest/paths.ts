import { Walker } from '../../src/physics.ts';
import { PLAYER } from '../../src/shared/constants.ts';
import type { Layout, Vec3 } from '../../src/shared/layout.ts';

export type Move = 'jump' | 'crouch';
export type Way = [x: number, z: number, move?: Move][];

const CELL = 0.2;
type Fit = 'stand' | 'tight' | 'crouch' | null;

/** Finds the way across a floor for somebody who can see it, with the doors that are open right now. */
export class Paths {
  private body: Walker;
  private key = '';
  private cells = new Map<string, Fit>();

  constructor(layout: Layout) {
    this.body = new Walker(layout);
  }

  setFlags(flags: string[]): void {
    const key = flags.join();
    if (key === this.key) return;
    this.key = key;
    this.cells.clear();
    this.body.setFlags(new Set(flags));
  }

  private fit(x: number, z: number): Fit {
    const { body } = this;
    if (body.fits([x, 0, z], PLAYER.height, -0.08)) return 'stand';
    if (body.fits([x, 0, z], PLAYER.height, -0.01)) return 'tight';
    return body.fits([x, 0, z], PLAYER.crouchHeight, -0.01) ? 'crouch' : null;
  }

  private cell(i: number, j: number): Fit {
    const key = `${i},${j}`;
    let fit = this.cells.get(key);
    if (fit === undefined) this.cells.set(key, (fit = this.fit(i * CELL, j * CELL)));
    return fit;
  }

  /** Whether a straight walk between two points never touches anything. */
  private clear([ax, az]: [number, number], [bx, bz]: [number, number], move?: Move): boolean {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08);
    for (let n = 1; n < steps; n++) {
      const fit = this.fit(ax + ((bx - ax) * n) / steps, az + ((bz - az) * n) / steps);
      if (move === 'crouch' ? !fit : fit !== 'stand') return false;
    }
    return true;
  }

  to(from: Vec3, [x, z]: [number, number], crouch = false): Way {
    const way = this.search(from, (i, j) => Math.hypot(i * CELL - x, j * CELL - z) < CELL * 0.75);
    if (!way) throw new Error(`no way from ${from.map((v) => v.toFixed(2))} to ${x}, ${z}`);
    way.pop();
    return this.pull([from[0], from[2]], [...way, crouch ? [x, z, 'crouch'] : [x, z]]);
  }

  /** The nearest place on the floor that `good` accepts. */
  nearest(from: Vec3, good: (x: number, z: number) => boolean): Way {
    const way = this.search(from, (i, j) => this.cell(i, j) === 'stand' && good(i * CELL, j * CELL));
    if (!way) throw new Error('nowhere to go');
    return this.pull([from[0], from[2]], way);
  }

  private search([x, , z]: Vec3, done: (i: number, j: number) => boolean): Way | null {
    type Node = { i: number; j: number; cost: number; from: Node | null };
    const start: Node = { i: Math.round(x / CELL), j: Math.round(z / CELL), cost: 0, from: null };
    const open: Node[] = [start];
    const best = new Map<string, number>();
    while (open.length) {
      let least = 0;
      for (let n = 1; n < open.length; n++) if (open[n]!.cost < open[least]!.cost) least = n;
      const node = open.splice(least, 1)[0]!;
      if (done(node.i, node.j)) {
        const way: Way = [];
        for (let at: Node | null = node; at; at = at.from) way.unshift(this.cell(at.i, at.j) === 'crouch' ? [at.i * CELL, at.j * CELL, 'crouch'] : [at.i * CELL, at.j * CELL]);
        return way;
      }
      const key = `${node.i},${node.j}`;
      if (best.has(key)) continue;
      best.set(key, node.cost);
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          if ((!di && !dj) || best.has(`${node.i + di},${node.j + dj}`)) continue;
          const fit = this.cell(node.i + di, node.j + dj);
          if (!fit || Math.abs(node.i + di) > 80 || Math.abs(node.j + dj) > 140) continue;
          if (di && dj && (!this.cell(node.i + di, node.j) || !this.cell(node.i, node.j + dj))) continue;
          open.push({ i: node.i + di, j: node.j + dj, cost: node.cost + Math.hypot(di, dj) * { stand: 1, tight: 1.6, crouch: 2.4 }[fit], from: node });
        }
      }
    }
    return null;
  }

  /** Straightens the way: skips every point that can be cut without touching anything. */
  private pull(from: [number, number], way: Way): Way {
    const out: Way = [];
    let at = from;
    for (let i = 0; i < way.length; ) {
      let next = i;
      for (let j = way.length - 1; j > i; j--) {
        if (way.slice(i, j).some(([, , move]) => move !== way[i]![2]) || (j < way.length - 1 && way[j]![2] !== way[i]![2])) continue;
        if (!this.clear(at, [way[j]![0], way[j]![1]], way[i]![2])) continue;
        next = j;
        break;
      }
      const point = way[next]!;
      out.push(point);
      at = [point[0], point[1]];
      i = next + 1;
    }
    return out;
  }
}
