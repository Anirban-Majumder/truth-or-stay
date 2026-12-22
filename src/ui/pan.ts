import { isFinger } from '../touch.ts';

export type Point = [number, number];

/** How far a finger may slide and still count as a tap, in pixels. */
const SLOP = 9;
const MOST = 1.5;
/** Close to an edge a held card or string pulls the board along. */
const EDGE = 44;

/**
 * A board larger than the screen: one finger moves it, two fingers zoom it, a flick lets it glide. Works on `world`
 * inside `view`. A card or a string being dragged calls hold(), and then the board stays where it is.
 */
export class PanZoom {
  scale = 1;
  /** True after a finger moved the board, so the click that follows is not a tap. */
  moved = false;
  private x = 0;
  private y = 0;
  /** The scale at which the whole board shows. */
  private least = 1;
  private held = false;
  /** Set while a finger rests on a pin and has not pulled yet: a second finger still makes it a pinch. */
  private resting: { finger: number; at: Point; yield(): void } | null = null;
  private fingers = new Map<number, Point>();
  private start: Point = [0, 0];
  private speed: Point = [0, 0];
  private stamp = 0;
  private frame = 0;
  private lastTap = 0;
  private done = new AbortController();
  private view: HTMLElement;
  private world: HTMLElement;

  constructor(view: HTMLElement, world: HTMLElement) {
    this.view = view;
    this.world = world;
    const { signal } = this.done;
    // Before the cards hear of it, so that they know whether this finger is the first.
    view.addEventListener('pointerdown', (e) => this.down(e), { signal, capture: true });
    window.addEventListener('pointermove', (e) => this.move(e), { signal });
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, (e) => this.up(e), { signal });
    const stopClick = (e: Event) => {
      if (!this.moved) return;
      e.stopPropagation();
      e.preventDefault();
    };
    world.addEventListener('click', stopClick, { signal, capture: true });
    // A long press picks a card up. It must not open the browser's own menu.
    view.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  }

  dispose(): void {
    this.done.abort();
    cancelAnimationFrame(this.frame);
    this.world.removeAttribute('style');
    this.world.classList.remove('moving', 'gliding');
    delete this.world.dataset.zoom;
    this.view.classList.remove('zoomed');
  }

  /** The board is as large as the view would be at `least`. Whoever has zoomed in stays where they are. */
  layout(least: number): void {
    const whole = !this.zoomed;
    const [w, h] = [this.world.clientWidth, this.world.clientHeight];
    const middle: Point = [(this.view.clientWidth / 2 - this.x) / this.scale / w, (this.view.clientHeight / 2 - this.y) / this.scale / h];
    this.least = least;
    this.world.style.width = `${this.view.clientWidth / least}px`;
    this.world.style.height = `${this.view.clientHeight / least}px`;
    if (whole) return this.whole();
    this.scale = Math.max(least, this.scale);
    this.x = this.view.clientWidth / 2 - middle[0] * this.world.clientWidth * this.scale;
    this.y = this.view.clientHeight / 2 - middle[1] * this.world.clientHeight * this.scale;
    this.settle();
  }

  get zoomed(): boolean {
    return this.scale > this.least * 1.04;
  }

  whole(): void {
    this.scale = this.least;
    this.settle();
  }

  /** Between the whole board and a readable size. */
  toggle(clientX?: number, clientY?: number): void {
    cancelAnimationFrame(this.frame);
    this.world.classList.add('gliding');
    setTimeout(() => this.world.classList.remove('gliding'), 280);
    if (this.zoomed) return this.whole();
    const box = this.view.getBoundingClientRect();
    this.zoomTo(Math.max(1, this.least * 1.3), clientX === undefined ? box.width / 2 : clientX - box.left, clientY === undefined ? box.height / 2 : clientY - box.top);
    this.settle();
  }

  /** From now on this finger drags something else. False when it is already zooming. */
  hold(): boolean {
    if (this.fingers.size > 1 || this.moved) return false;
    this.held = true;
    this.resting = null;
    this.fingers.clear();
    return true;
  }

  /** As hold(), but until the finger pulls and calls hold(), a second one may still take over to zoom. */
  rest(e: PointerEvent, giveUp: () => void): boolean {
    if (!this.hold()) return false;
    this.resting = { finger: e.pointerId, at: [e.clientX, e.clientY], yield: giveUp };
    return true;
  }

  release(): void {
    this.held = false;
    this.resting = null;
    this.settle();
  }

  /** Moves the board when something is dragged to its edge. True when it moved. */
  nudge(clientX: number, clientY: number): boolean {
    const box = this.view.getBoundingClientRect();
    const pull = (at: number, from: number, to: number) => (at < from + EDGE ? Math.min(1, (from + EDGE - at) / EDGE) : at > to - EDGE ? -Math.min(1, (at - to + EDGE) / EDGE) : 0) * 9;
    const [x, y] = [this.x, this.y];
    this.x += pull(clientX, box.left, box.right);
    this.y += pull(clientY, box.top, box.bottom);
    this.apply();
    return x !== this.x || y !== this.y;
  }

  private zoomTo(scale: number, cx: number, cy: number): void {
    const to = Math.min(Math.max(MOST, this.least), Math.max(this.least, scale));
    this.x = cx - ((cx - this.x) * to) / this.scale;
    this.y = cy - ((cy - this.y) * to) / this.scale;
    this.scale = to;
  }

  private apply(): void {
    // There is board everywhere, up to the last pixel.
    const within = (at: number, view: number, world: number) => Math.min(0, Math.max(view - world * this.scale, at));
    this.x = within(this.x, this.view.clientWidth, this.world.clientWidth);
    this.y = within(this.y, this.view.clientHeight, this.world.clientHeight);
    this.world.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.scale})`;
  }

  /** Lettering and pins follow the zoom only once the fingers rest, because that lays every card out again. */
  private settle(): void {
    this.apply();
    this.world.classList.remove('moving');
    this.world.style.setProperty('--z', this.scale.toFixed(3));
    this.world.dataset.zoom = this.scale < 0.72 ? 'far' : 'near';
    this.view.classList.toggle('zoomed', this.zoomed);
  }

  private get middle(): Point {
    const all = [...this.fingers.values()];
    return [all.reduce((sum, p) => sum + p[0], 0) / all.length, all.reduce((sum, p) => sum + p[1], 0) / all.length];
  }

  private get spread(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  }

  private down(e: PointerEvent): void {
    if (!isFinger(e)) return;
    if (this.resting) {
      const { finger, at, yield: giveUp } = this.resting;
      giveUp();
      this.release();
      this.fingers.set(finger, at);
    }
    if (this.held || this.fingers.size > 1) return;
    cancelAnimationFrame(this.frame);
    if (!this.fingers.size) {
      this.moved = false;
      this.start = [e.clientX, e.clientY];
    } else this.moved = true;
    this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
    this.speed = [0, 0];
  }

  private move(e: PointerEvent): void {
    if (!this.fingers.has(e.pointerId)) return;
    const now: Point = [e.clientX, e.clientY];
    if (!this.moved) {
      if (Math.hypot(now[0] - this.start[0], now[1] - this.start[1]) < SLOP) return;
      this.moved = true;
      this.fingers.set(e.pointerId, now);
      this.stamp = e.timeStamp;
    }
    this.world.classList.add('moving');
    const [from, wide] = [this.middle, this.spread];
    this.fingers.set(e.pointerId, now);
    const to = this.middle;
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    this.x += dx;
    this.y += dy;
    if (wide) {
      const box = this.view.getBoundingClientRect();
      this.zoomTo((this.scale * this.spread) / wide, to[0] - box.left, to[1] - box.top);
    } else {
      const time = Math.max(1, e.timeStamp - this.stamp);
      this.speed = [this.speed[0] * 0.6 + (dx / time) * 0.4, this.speed[1] * 0.6 + (dy / time) * 0.4];
    }
    this.stamp = e.timeStamp;
    this.apply();
  }

  private up(e: PointerEvent): void {
    if (!this.fingers.delete(e.pointerId) || this.fingers.size) return;
    if (!this.moved) {
      const empty = e.target === this.world || e.target === this.view;
      if (empty && e.timeStamp - this.lastTap < 320) this.toggle(e.clientX, e.clientY);
      this.lastTap = empty ? e.timeStamp : 0;
      return;
    }
    // A finger that rested before it left does not throw the board.
    if (e.timeStamp - this.stamp > 60) this.speed = [0, 0];
    let last = performance.now();
    const glide = (now: number) => {
      const time = Math.min(40, now - last);
      last = now;
      this.x += this.speed[0] * time;
      this.y += this.speed[1] * time;
      const slower = 0.995 ** time;
      this.speed = [this.speed[0] * slower, this.speed[1] * slower];
      this.apply();
      if (Math.hypot(...this.speed) > 0.03) this.frame = requestAnimationFrame(glide);
      else this.settle();
    };
    this.frame = requestAnimationFrame(glide);
  }
}
