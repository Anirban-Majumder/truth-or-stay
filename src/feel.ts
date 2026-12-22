/** The sums behind sticks, focus and directions. Nothing in here touches the page, so tests can run it. */

export type Way = 'up' | 'down' | 'left' | 'right';
export type Box = { left: number; top: number; right: number; bottom: number };
type Vec3 = [number, number, number];

/** A stick at rest is never quite at zero. */
export const DEAD = 0.15;
/** The slowest walk. Any slower and the feet make no sound. */
const CREEP = 0.24;

/** Takes the dead zone out of a stick. The rest of the way runs from 0 to 1, in any direction. */
export function steady(x: number, y: number, dead = DEAD): { x: number; y: number; size: number } {
  const length = Math.hypot(x, y);
  if (!(length > dead)) return { x: 0, y: 0, size: 0 };
  const size = Math.min(1, (length - dead) / (1 - dead));
  return { x: (x / length) * size, y: (y / length) * size, size };
}

/** Walking speed for a stick tilted this far, 0 to 1. */
export const pace = (size: number): number => (size > 0 ? CREEP + (1 - CREEP) * Math.min(1, size) : 0);

/** Small tilts aim finely, large ones turn quickly. */
export const curve = (size: number): number => size * (0.3 + 0.7 * size * size);

/** Holding the stick at its edge turns faster and faster, up to `most` times. `held` is how long, in seconds. */
export const edge = (held: number, most = 1.7): number => 1 + (most - 1) * Math.min(1, Math.max(0, held - 0.12) / 0.55);

/** The box to go to from `from` in this direction: straight ahead and close by comes first. -1 when there is none. */
export function nearest(from: Box, boxes: readonly Box[], way: Way): number {
  const across = way === 'up' || way === 'down';
  // Turned so that every direction looks like "right".
  const turn = (b: Box) => {
    const [a, z, c, d] = across ? [b.top, b.bottom, b.left, b.right] : [b.left, b.right, b.top, b.bottom];
    return way === 'left' || way === 'up' ? { near: -z, far: -a, low: c, high: d } : { near: a, far: z, low: c, high: d };
  };
  const me = turn(from);
  const middle = (b: { near: number; far: number }) => (b.near + b.far) / 2;
  let best = -1;
  let least = Infinity;
  boxes.forEach((box, i) => {
    const it = turn(box);
    const ahead = middle(it) - middle(me);
    if (ahead < 2) return;
    const aside = Math.max(0, it.low - me.high, me.low - it.high);
    const gap = Math.max(0, it.near - me.far);
    // Something beside us that only just reaches further is not "ahead".
    if (aside > 0 && !gap && it.near < middle(me)) return;
    // Far off to the side is another direction.
    if (aside > gap * 2 + 60) return;
    const slant = Math.abs((it.low + it.high) / 2 - (me.low + me.high) / 2);
    const cost = gap + ahead * 0.2 + aside * 2.5 + slant * 0.15;
    if (cost < least) [best, least] = [i, cost];
  });
  return best;
}

/** The widest picture shape that still gets the full height of view. Beyond it, wide phones would bend the room. */
const WIDEST = 1.9;

/** Vertical field of view, in degrees, for a picture of this shape. */
export function viewAngle(fov: number, aspect: number): number {
  if (aspect <= WIDEST) return fov;
  const half = Math.tan((fov * Math.PI) / 360) * WIDEST;
  return (Math.atan(half / aspect) * 360) / Math.PI;
}

/** Which way a place lies from somebody looking along `yaw`: 0 ahead, positive to the right, in radians. */
export function bearing(from: Vec3, yaw: number, at: Vec3): number {
  const [dx, dz] = [at[0] - from[0], at[2] - from[2]];
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return Math.atan2(cos * dx - sin * dz, -sin * dx - cos * dz);
}

/** "from the north", or "close by". North is where yaw 0 looks. */
export function whence(from: Vec3, at: Vec3): string {
  const [dx, dz] = [at[0] - from[0], at[2] - from[2]];
  if (Math.hypot(dx, dz) < 1.6) return 'close by';
  const quarter = Math.round(Math.atan2(dx, -dz) / (Math.PI / 2));
  return `from the ${['south', 'west', 'north', 'east', 'south'][quarter + 2]}`;
}

/** The names on the buttons, by the number the browser gives them. */
export type Pads = 'xbox' | 'playstation' | 'nintendo';
export type PadButton = 'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'back' | 'start' | 'l3' | 'r3' | 'up' | 'down' | 'left' | 'right';
export const PAD_BUTTONS: readonly PadButton[] = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'];

const NAMES: Record<Pads, Partial<Record<PadButton, string>>> = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', back: 'View', start: 'Menu', l3: 'LS', r3: 'RS' },
  playstation: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', back: 'Create', start: 'Options', l3: 'L3', r3: 'R3' },
  // The browser goes by place, so the lower button is still the first one. Nintendo prints a B on it.
  nintendo: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', back: '−', start: '+', l3: 'LS', r3: 'RS' },
};
const CROSS: Partial<Record<PadButton, string>> = { up: '▲', down: '▼', left: '◀', right: '▶' };

export const padFamily = (id: string): Pads => (/054c|dualsense|dualshock|playstation/i.test(id) ? 'playstation' : /057e|nintendo|joy-?con|switch pro/i.test(id) ? 'nintendo' : 'xbox');
export const buttonName = (button: PadButton, pads: Pads = 'xbox'): string => NAMES[pads][button] ?? CROSS[button] ?? button;
