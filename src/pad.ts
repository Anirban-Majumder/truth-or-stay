import { curve, edge, nearest, pace, PAD_BUTTONS, steady, type PadButton, type Way } from './feel.ts';
import { prefs, type Action } from './preferences.ts';
import { input, padLost, padUsed, usingPad } from './touch.ts';

/** What the sticks move. The Game is one. */
type Drive = {
  /** False while a panel is open. */
  readonly awake: boolean;
  /** Something that can be used is under the crosshair. */
  readonly aimed: boolean;
  readonly crouching: boolean;
  push(x: number, y: number): void;
  /** Turns the view by radians: to the left and up. */
  lookBy(yaw: number, pitch: number): void;
  jump(held: boolean): void;
  setLow(on: boolean): void;
  use(): void;
  toggleTorch(): void;
};
type Host = {
  /** The room, once there is one. */
  drive(): Drive | null;
  /** The panel or screen on top, or null in the open room. */
  scope(): HTMLElement | null;
  /** Does what a key bound to this would do. */
  act(action: Action): void;
  /** No more tips. */
  quiet(): void;
  /** Moves a card on the board, as a share of its size. */
  carry(card: string, dx: number, dy: number): void;
};

/** Radians per second with the stick at its edge, before it speeds up. */
const LOOK = 2.5;
const PITCH = 0.62;
/** Over something usable the view turns slower, so that it is easy to stop there. */
const STICKY = 0.55;
/** How far a stick goes before it counts as a press in a direction. */
const PUSH = 0.55;
/** Seconds until a held direction repeats, and between repeats. */
const WAIT = 0.36;
const AGAIN = 0.12;
const SPIN = 0.075;
/** Pixels per second. */
const SCROLL = 1100;

const STOPS = 'button, input, select, textarea, a[href], summary, [tabindex="0"]';
const isText = (e: Element | null): e is HTMLInputElement | HTMLTextAreaElement =>
  e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && !['radio', 'checkbox', 'range', 'button', 'submit'].includes(e.type));
const press = (key: string, at: EventTarget = document.activeElement ?? document.body): boolean =>
  !at.dispatchEvent(new KeyboardEvent('keydown', { key, code: key === ' ' ? 'Space' : key, bubbles: true, cancelable: true }));

/** A label is what the player sees of a radio button. */
const boxOf = (e: HTMLElement): DOMRect => ((e instanceof HTMLInputElement && /radio|checkbox/.test(e.type) && e.closest('label')) || e).getBoundingClientRect();

/**
 * A controller in the standard layout. In the room the sticks walk and look. Over a panel they move the focus from one
 * control to the next, and the buttons press what has it, with the same events a keyboard makes. So whatever works with
 * keys works here, and new panels need nothing of their own.
 */
export class Pad {
  private host: Host;
  private frame = 0;
  private last = 0;
  private index = -1;
  private held = new Set<PadButton>();
  /** Seconds the right stick has been held at its edge. */
  private atEdge = 0;
  private way: Way | null = null;
  private repeat = 0;
  private walking = false;
  /** Where the focus was, for when a panel redraws itself and loses it. */
  private lastBox: DOMRect | null = null;
  private lastScope: HTMLElement | null = null;
  private slid: HTMLInputElement | null = null;

  constructor(host: Host) {
    this.host = host;
    window.addEventListener('gamepadconnected', () => this.run());
    window.addEventListener('gamepaddisconnected', () => {
      if (this.pads().length) return;
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.letGo();
      padLost();
    });
    window.addEventListener('blur', () => this.letGo());
    if (this.pads().length) this.run();
  }

  /** Shakes the controller, or a phone in the hand. `force` is 0 to 1. */
  rumble(force: number, ms: number): void {
    if (prefs.calm) return;
    if (input() === 'touch') return void navigator.vibrate?.(Math.round(ms * force));
    if (!usingPad()) return;
    const { vibrationActuator } = this.pads().find((p) => p.index === this.index) ?? {};
    void vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: force, weakMagnitude: force * 0.6 }).catch(() => {});
  }

  private pads(): Gamepad[] {
    // Refused in some embedded pages.
    try {
      return [...navigator.getGamepads()].filter((p): p is Gamepad => !!p?.connected);
    } catch {
      return [];
    }
  }

  private run(): void {
    if (this.frame) return;
    this.last = performance.now();
    const loop = (now: number) => {
      this.frame = requestAnimationFrame(loop);
      this.poll(Math.min(0.1, Math.max(0, now - this.last) / 1000));
      this.last = now;
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** As if nothing were held. */
  private letGo(): void {
    this.way = null;
    this.slide();
    const drive = this.host.drive();
    if (this.walking) drive?.push(0, 0);
    this.walking = false;
    drive?.jump(false);
  }

  /** Reads the controller once. Tests call it with made-up time. */
  poll(seconds: number): void {
    if (document.hidden || !document.hasFocus()) return;
    const busy = (p: Gamepad) => p.buttons.some((b) => b.pressed) || p.axes.slice(0, 4).some((a) => Math.abs(a) > 0.4);
    const all = this.pads();
    // The one that was touched last plays.
    const pad = all.find((p) => p.index !== this.index && busy(p)) ?? all.find((p) => p.index === this.index);
    if (!pad) return;
    if (busy(pad)) {
      this.index = pad.index;
      padUsed(pad.id);
    }
    if (!usingPad()) return;

    const now = new Set(PAD_BUTTONS.filter((_, i) => pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.5));
    const fresh = [...now].filter((b) => !this.held.has(b));
    const gone = [...this.held].filter((b) => !now.has(b));
    this.held = now;
    const left = steady(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const right = steady(pad.axes[2] ?? 0, pad.axes[3] ?? 0);

    const scope = this.scope();
    const drive = this.host.drive();
    if (gone.includes('rb')) drive?.jump(false);
    if (scope) {
      this.walking = false;
      this.panel(scope, fresh, left, right, seconds);
    } else if (drive) {
      this.lastScope = null;
      this.room(drive, fresh, left, right, seconds);
    }
  }

  private scope(): HTMLElement | null {
    const top = [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1) ?? this.host.scope();
    // On a phone a chosen card lies over the board.
    return (top?.matches('.notebook[data-sheet]') && top.querySelector<HTMLElement>('.desk')) || top;
  }

  // The room

  private room(drive: Drive, fresh: PadButton[], left: Tilt, right: Tilt, seconds: number): void {
    const typing = document.activeElement;
    if (isText(typing)) return this.chat(typing, fresh);
    if (!drive.awake) return;
    const speed = left.size ? pace(left.size) / left.size : 0;
    if (left.size || this.walking) drive.push(left.x * speed, -left.y * speed);
    this.walking = left.size > 0;

    this.atEdge = right.size > 0.97 ? this.atEdge + seconds : 0;
    if (right.size) {
      const turn = (LOOK * prefs.lookPad * curve(right.size) * edge(this.atEdge) * (drive.aimed ? STICKY : 1) * seconds) / right.size;
      drive.lookBy(-right.x * turn, -right.y * turn * PITCH * (prefs.invertY ? -1 : 1));
    }
    for (const button of fresh) {
      switch (button) {
        case 'a':
        case 'rt':
          drive.use();
          break;
        case 'b':
        case 'lb':
        case 'l3':
          drive.setLow(!drive.crouching);
          break;
        case 'rb':
          // Nobody can jump from their knees, so this gets up first.
          drive.setLow(false);
          drive.jump(true);
          break;
        case 'r3':
          drive.toggleTorch();
          break;
        case 'x':
          this.host.act('point');
          break;
        case 'y':
          this.host.act('notebook');
          break;
        case 'start':
          this.host.act('menu');
          break;
        case 'back':
          this.host.act('chat');
          break;
        case 'down':
          this.host.quiet();
          break;
      }
      // Whatever has opened takes the next press.
      if (!drive.awake) return;
    }
  }

  /** While a line is being typed in the room. The system brings its own keyboard. */
  private chat(field: HTMLElement, fresh: PadButton[]): void {
    if (fresh.includes('a')) field.closest('form')?.requestSubmit();
    else if (fresh.some((b) => b === 'b' || b === 'back' || b === 'start')) press('Escape', field);
  }

  // Panels and screens

  private panel(scope: HTMLElement, fresh: PadButton[], left: Tilt, right: Tilt, seconds: number): void {
    // The cards go up a moment after the board opens, and one of them should have the focus.
    if (scope.matches('.notebook') && !scope.querySelector('.pin, .empty')) return;
    const found = this.settle(scope);
    const at = document.activeElement instanceof HTMLElement && scope.contains(document.activeElement) ? document.activeElement : null;
    const card = at?.closest<HTMLElement>('.pin');
    if (card?.dataset.id && this.held.has('rt')) {
      if (left.size) this.host.carry(card.dataset.id, left.x * seconds * 2.4, left.y * seconds * 2.4);
      this.lastBox = at!.getBoundingClientRect();
      return;
    }
    this.steer(scope, at, left, seconds, found);
    if (right.size) this.scroll(scope, at, right.y * right.size * SCROLL * seconds);
    for (const button of fresh) {
      if (button === 'a') this.confirm(scope);
      else if (button === 'b') this.back(scope);
      else if (button === 'x') this.extra(scope, card ?? null);
      else if (button === 'lb') this.turnPage(scope, at, -1);
      else if (button === 'rb') this.turnPage(scope, at, 1);
      else if (button === 'y' && !(scope instanceof HTMLDialogElement)) this.host.act('notebook');
      else if (button === 'start' && !(scope instanceof HTMLDialogElement)) this.host.act('menu');
      else continue;
      // The scene may have changed under the next button.
      if (this.scope() !== scope) break;
    }
    const now = document.activeElement;
    if (now instanceof HTMLElement && scope.contains(now) && now !== scope && now.tabIndex >= 0) this.lastBox = boxOf(now);
  }

  private stops(scope: HTMLElement): HTMLElement[] {
    return [...scope.querySelectorAll<HTMLElement>(STOPS)].filter(
      (e) => e.tabIndex >= 0 && !e.matches(':disabled, .tack') && !e.closest('[inert], [hidden]') && boxOf(e).width > 0 && getComputedStyle(e).visibility !== 'hidden',
    );
  }

  private focus(e: HTMLElement): void {
    e.focus({ preventScroll: true });
    (e.closest('label') ?? e).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.lastBox = boxOf(e);
  }

  /** Makes sure that something in the panel has the focus. True when it had to look for it. */
  private settle(scope: HTMLElement): boolean {
    const at = document.activeElement;
    const kept = this.lastScope === scope ? this.lastBox : null;
    this.lastScope = scope;
    if (at instanceof HTMLElement && at !== scope && scope.contains(at) && at.tabIndex >= 0 && boxOf(at).width) return false;
    const stops = this.stops(scope);
    // Never a text field by itself: that would bring up a keyboard over everything.
    const quiet = stops.filter((e) => !isText(e));
    const middle = (b: DOMRect) => [b.left + b.width / 2, b.top + b.height / 2] as const;
    const near = (box: DOMRect) => {
      const [x, y] = middle(box);
      const far = (e: HTMLElement) => Math.hypot(middle(boxOf(e))[0] - x, middle(boxOf(e))[1] - y);
      return quiet.reduce<HTMLElement | undefined>((best, e) => (!best || far(e) < far(best) ? e : best), undefined);
    };
    const first = kept ? near(kept) : (quiet.find((e) => e.matches('[role="tab"][aria-selected="true"], .big, .rooms button')) ?? quiet.find((e) => e.matches('.card-face')) ?? quiet[0]);
    if (first ?? stops[0]) this.focus((first ?? stops[0])!);
    return true;
  }

  private steer(scope: HTMLElement, at: HTMLElement | null, left: Tilt, seconds: number, found: boolean): void {
    const arrow = (['up', 'down', 'left', 'right'] as const).find((w) => this.held.has(w));
    const tilt: Way | null = left.size < PUSH ? null : Math.abs(left.x) > Math.abs(left.y) ? (left.x > 0 ? 'right' : 'left') : left.y > 0 ? 'down' : 'up';
    const way = arrow ?? tilt;
    const again = way !== null && way === this.way;
    this.way = way;
    if (!way) return this.slide();
    this.repeat -= seconds;
    if (again && this.repeat > 0) return;
    // The first push only shows where the focus is.
    if (found && !again) return void (this.repeat = WAIT);
    const spins = at?.matches('.drum') && (way === 'up' || way === 'down');
    this.repeat = !again ? WAIT : spins ? SPIN : AGAIN;
    if (spins) return void press(way === 'up' ? 'ArrowUp' : 'ArrowDown', at!);
    if (at instanceof HTMLInputElement && at.type === 'range' && (way === 'left' || way === 'right')) {
      if (way === 'left') at.stepDown();
      else at.stepUp();
      this.slid = at;
      return void at.dispatchEvent(new Event('input', { bubbles: true }));
    }
    this.slide();
    this.go(scope, at, way);
  }

  /** A slider was let go of. */
  private slide(): void {
    this.slid?.dispatchEvent(new Event('change', { bubbles: true }));
    this.slid = null;
  }

  private go(scope: HTMLElement, at: HTMLElement | null, way: Way): void {
    const others = this.stops(scope).filter((e) => e !== at);
    const from = at ? boxOf(at) : this.lastBox;
    const next = from ? others[nearest(from, others.map(boxOf), way)] : others[0];
    if (next) this.focus(next);
    // Nothing further to go to: the page itself may still be longer.
    else if (way === 'up' || way === 'down') this.scroll(scope, at, way === 'up' ? -90 : 90);
  }

  private scroll(scope: HTMLElement, at: HTMLElement | null, by: number): void {
    const long = (e: Element) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY);
    // On the board the text beside it is what scrolls.
    let box: Element | null = scope.querySelector('.desk-card');
    if (!box || !long(box)) for (box = at; box && !long(box); ) box = box === scope ? null : box.parentElement;
    box ??= [scope, ...scope.querySelectorAll('*')].find(long) ?? null;
    box?.scrollBy(0, by);
  }

  private confirm(scope: HTMLElement): void {
    const at = document.activeElement;
    if (!(at instanceof HTMLElement) || !scope.contains(at)) return;
    if (isText(at)) {
      // In the lobby this sends the line. Any other field waits for its keyboard.
      if (at.closest('.chat')) at.closest('form')?.requestSubmit();
      else (navigator as { virtualKeyboard?: { show(): void } }).virtualKeyboard?.show();
      return;
    }
    // Somebody is still talking: hear them out first.
    if (scope.matches('.dialogue') && press(' ', at)) return;
    // Enter first, so that a lock is tried and a paper put away wherever the focus is.
    if (press('Enter', at)) return;
    at.click();
  }

  private back(scope: HTMLElement): void {
    if (press('Escape') || !(scope instanceof HTMLDialogElement)) return;
    scope.dispatchEvent(new Event('cancel', { cancelable: true }));
  }

  /** The third button: string on the board, one step back on the organ. */
  private extra(scope: HTMLElement, card: HTMLElement | null): void {
    if (card) card.querySelector<HTMLElement>('.tack')?.click();
    else if (scope.matches('.lock.tune')) press('Backspace');
  }

  /** The bumpers: tabs, lines of a statement or cards where there are some, and otherwise simply the next control. */
  private turnPage(scope: HTMLElement, at: HTMLElement | null, by: 1 | -1): void {
    const tabs = [...scope.querySelectorAll<HTMLElement>('[role="tab"]')];
    if (tabs.length) {
      const now = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
      const next = tabs[(now + by + tabs.length) % tabs.length]!;
      next.click();
      return this.focus(next);
    }
    if (scope.matches('.lock.statement') && !scope.querySelector('.line.proving')) {
      const lines = [...scope.querySelectorAll<HTMLElement>('.sheet button')];
      return lines[lines.findIndex((l) => l.getAttribute('aria-current') === 'step') + by]?.click();
    }
    const stops = this.stops(scope);
    const cards = stops.filter((e) => e.matches('.card-face'));
    const ring = cards.length && !(at && scope.querySelector('.desk')?.contains(at)) ? cards : stops;
    if (!ring.length) return;
    const now = at ? ring.indexOf(at) : -1;
    this.focus(ring[now < 0 ? (by > 0 ? 0 : ring.length - 1) : (now + by + ring.length) % ring.length]!);
  }
}
type Tilt = ReturnType<typeof steady>;
