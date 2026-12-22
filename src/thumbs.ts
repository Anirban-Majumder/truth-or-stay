import type { StoryId } from './shared/protocol.ts';
import { isFinger, onInputChange, usingTouch } from './touch.ts';
import { drawing, h } from './ui/dom.ts';
import type { Pointed } from './world/world.ts';

/** What the thumbs steer. The Game is one. */
export type Drive = {
  readonly canvas: HTMLElement;
  /** False while a panel is open. */
  readonly awake: boolean;
  readonly crouching: boolean;
  push(x: number, y: number): void;
  turn(dx: number, dy: number): void;
  jump(held: boolean): void;
  setLow(on: boolean): void;
  use(): void;
  useAt(x: number, y: number): void;
  toggleTorch(): void;
};
type Actions = { notebook(): void; menu(): void; chat(): void; point(): void };

/** Everything in CSS pixels. */
const RADIUS = 56;
const DEAD = 7;
/** A thumb that wanders further than this pulls the stick along, so that turning back works at once. */
const LEASH = 84;
/** The slowest walk. Any slower and the feet make no sound. */
const CREEP = 0.24;
/** A finger that moves no further than this, for no longer than TAP_MS, taps. */
const SLOP = 9;
/** A thumb rolls on a button. */
const BUTTON_SLOP = 18;
const TAP_MS = 350;

type Finger = {
  kind: 'stick' | 'look' | 'idle';
  button: HTMLElement | null;
  /** Where it landed; for the stick, its middle. */
  from: [number, number];
  last: [number, number];
  at: number;
  began: number;
  /** It has moved too far to be a tap. */
  moved: boolean;
};

const ICONS = {
  jump: '<path d="M12 4l7 8h-4v5H9v-5H5zM6 19h12v2H6z"/>',
  crouch: '<path d="M12 17l-7-8h4V4h6v5h4zM6 19h12v2H6z"/>',
  board: '<path d="M3 4h18v16H3zm2 2v12h14V6zm2 2h5v4H7zm7 3h4v5h-4zm-6 3h4v2H8z" fill-rule="evenodd"/>',
  chat: '<path d="M3 4h18v12H11l-5 5v-5H3z"/>',
  point: '<path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/>',
  torch: '<path d="M2 9h9l4-3h2v12h-2l-4-3H2zM19 11h3v2h-3zM18.500 7l2.500-2 1 1.200-2.500 2zM18.500 17l1-1.200 2.500 2-1 1.200z"/>',
  menu: '<path d="M3 5h18v2.500H3zM3 10.800h18v2.500H3zM3 16.500h18V19H3z"/>',
} as const;

/** The controls on a touch screen: a stick under the left thumb, looking under the right one, and buttons. */
export class Thumbs {
  private knob = h('i', {});
  private stick = h('div', { className: 'stick', 'aria-hidden': 'true' }, this.knob);
  private useName = h('span', {}, 'Use');
  private badge = h('span', { className: 'badge' });
  private useButton: HTMLElement;
  private crouchButton: HTMLElement;
  private fingers = new Map<number, Finger>();
  private press = new Map<Element, { down?(): void; up?(): void; tap?(): void }>();
  private drive: Drive | undefined;
  private cleanup = new AbortController();
  readonly root: HTMLElement;

  /** Without a drive it is only a picture, for ?gallery. */
  constructor(story: StoryId, actions: Actions, drive?: Drive) {
    this.drive = drive;
    const button = (name: keyof typeof ICONS, label: string, does: { down?(): void; up?(): void; tap?(): void }, extra?: HTMLElement) => {
      const made = h('button', { type: 'button', tabIndex: -1, className: `thumb ${name}` }, drawing('0 0 24 24', ICONS[name]), h('span', {}, label), extra);
      this.press.set(made, does);
      return made;
    };
    this.useButton = h('button', { type: 'button', tabIndex: -1, className: 'thumb use' }, this.useName);
    this.press.set(this.useButton, { tap: () => drive?.use() });
    this.crouchButton = button('crouch', 'Crouch', { down: () => drive?.setLow(!drive.crouching) });
    this.crouchButton.setAttribute('aria-pressed', 'false');
    this.root = h(
      'div',
      { className: 'thumbs' },
      this.stick,
      h(
        'div',
        { className: 'small' },
        story === 'ward' && button('torch', 'Torch', { tap: () => drive?.toggleTorch() }),
        button('point', 'Point', { tap: actions.point }),
        button('chat', 'Chat', { tap: actions.chat }),
        button('board', 'Board', { tap: actions.notebook }, this.badge),
        button('menu', 'Menu', { tap: actions.menu }),
      ),
      h('div', { className: 'main' }, this.crouchButton, button('jump', 'Jump', { down: () => drive?.jump(true), up: () => drive?.jump(false) }), this.useButton),
    );
    if (drive) this.listen(drive);
  }

  dispose(): void {
    this.release();
    this.cleanup.abort();
  }

  /** The button says what it would do. */
  point(target: Pointed | null): void {
    const ready = target?.reach === 'ok';
    this.useButton.classList.toggle('on', ready);
    this.useName.textContent = ready ? target.label : 'Use';
    this.useName.classList.toggle('long', ready);
  }

  unread(count: number): void {
    this.badge.textContent = count ? String(count) : '';
  }

  setLow(on: boolean): void {
    this.crouchButton.setAttribute('aria-pressed', String(on));
  }

  /** Lets go of everything, as if all fingers had left the glass. Crouching stays. */
  release(): void {
    for (const id of [...this.fingers.keys()]) this.lift(id, false);
  }

  private listen(drive: Drive): void {
    const { signal } = this.cleanup;
    const { canvas } = drive;
    canvas.addEventListener('pointerdown', (e) => isFinger(e) && this.land(e, null), { signal });
    this.root.addEventListener(
      'pointerdown',
      (e) => {
        const button = (e.target as Element).closest('button');
        if (button) this.land(e, button);
      },
      { signal },
    );
    window.addEventListener('pointermove', (e) => this.move(e), { signal });
    window.addEventListener('pointerup', (e) => this.lift(e.pointerId, true, e.timeStamp), { signal });
    window.addEventListener('pointercancel', (e) => this.lift(e.pointerId, false), { signal });
    // After a normal lift this finds nothing left to do.
    for (const target of [canvas, this.root]) target.addEventListener('lostpointercapture', (e) => this.lift(e.pointerId, false), { signal });
    // Stops the browser's own ideas about a touch: scrolling, going back from the edge, and a click on whatever opens under the finger.
    for (const target of [canvas, this.root]) {
      for (const type of ['touchstart', 'touchend'] as const) target.addEventListener(type, (e) => e.cancelable && e.preventDefault(), { signal, passive: false });
    }
    // Some browsers lose the end of a touch now and then. No finger on the glass means nothing is held.
    const empty = (e: TouchEvent) => {
      if (e.touches.length) return;
      const left = [...this.fingers.entries()];
      setTimeout(() => left.forEach(([id, finger]) => this.fingers.get(id) === finger && this.lift(id, false)), 60);
    };
    window.addEventListener('touchend', empty, { signal });
    window.addEventListener('touchcancel', empty, { signal });

    const letGo = () => this.release();
    window.addEventListener('blur', letGo, { signal });
    window.addEventListener('pagehide', letGo, { signal });
    document.addEventListener('visibilitychange', letGo, { signal });
    matchMedia('(orientation: portrait)').addEventListener('change', letGo, { signal });
    signal.addEventListener('abort', onInputChange(letGo));
  }

  private land(e: PointerEvent, button: HTMLElement | null): void {
    const { drive } = this;
    // A second finger with a number that is still down means the first one's end got lost.
    this.lift(e.pointerId, false);
    if (!drive?.awake || !usingTouch()) return;
    // The chat closes when its field is left, and the browser is not asked to do that here.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    const taken = (kind: Finger['kind']) => [...this.fingers.values()].some((f) => f.kind === kind);
    const left = !button && e.clientX < innerWidth / 2;
    const wish = left ? 'stick' : 'look';
    const kind = taken(wish) ? 'idle' : wish;
    const at: [number, number] = [e.clientX, e.clientY];
    this.fingers.set(e.pointerId, { kind, button, from: at, last: at, at: e.timeStamp, began: e.timeStamp, moved: false });
    if (button) {
      button.classList.add('down');
      this.press.get(button)?.down?.();
    }
  }

  private move(e: PointerEvent): void {
    const finger = this.fingers.get(e.pointerId);
    if (!finger) return;
    const { clientX: x, clientY: y } = e;
    if (!finger.moved) {
      if (Math.hypot(x - finger.from[0], y - finger.from[1]) < (finger.button ? BUTTON_SLOP : SLOP)) return;
      finger.moved = true;
      // The view starts from here, so it does not jump by the distance that told a drag from a tap.
      finger.last = [x, y];
      finger.at = e.timeStamp;
      if (finger.kind === 'look') return;
    }
    if (finger.kind === 'stick') this.steer(finger, x, y);
    else if (finger.kind === 'look') this.turn(finger, x, y, e.timeStamp);
  }

  private steer(finger: Finger, x: number, y: number): void {
    let [dx, dy] = [x - finger.from[0], y - finger.from[1]];
    let length = Math.hypot(dx, dy);
    if (length > LEASH) {
      const pull = 1 - LEASH / length;
      finger.from = [finger.from[0] + dx * pull, finger.from[1] + dy * pull];
      [dx, dy, length] = [dx - dx * pull, dy - dy * pull, LEASH];
    }
    const reach = Math.min(1, Math.max(0, (length - DEAD) / (RADIUS - DEAD)));
    const pace = reach ? CREEP + (1 - CREEP) * reach : 0;
    const [ux, uy] = length ? [dx / length, dy / length] : [0, 0];
    this.drive?.push(ux * pace, -uy * pace);
    const shown = Math.min(length, RADIUS);
    this.stick.style.translate = `${finger.from[0]}px ${finger.from[1]}px`;
    this.knob.style.translate = `${ux * shown}px ${uy * shown}px`;
    this.stick.classList.add('on');
    this.stick.classList.toggle('full', pace >= 1);
  }

  /** Slow drags aim finely, quick ones turn around. */
  private turn(finger: Finger, x: number, y: number, now: number): void {
    const [dx, dy] = [x - finger.last[0], y - finger.last[1]];
    const speed = Math.hypot(dx, dy) / Math.max(4, now - finger.at);
    const boost = 0.8 + Math.min(0.9, speed * 0.55);
    finger.last = [x, y];
    finger.at = now;
    this.drive?.turn(dx * boost, dy * boost);
  }

  private lift(id: number, done: boolean, now = 0): void {
    const finger = this.fingers.get(id);
    if (!finger) return;
    this.fingers.delete(id);
    const { button, kind } = finger;
    if (kind === 'stick') {
      this.drive?.push(0, 0);
      this.stick.classList.remove('on', 'full');
    }
    const does = button && this.press.get(button);
    if (button && ![...this.fingers.values()].some((f) => f.button === button)) {
      button.classList.remove('down');
      does?.up?.();
    }
    if (!done || finger.moved) return;
    if (does) does.tap?.();
    else if (!button && now - finger.began < TAP_MS) this.drive?.useAt(...finger.from);
  }
}
