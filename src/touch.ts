import { buttonName, padFamily, type PadButton, type Pads } from './feel.ts';
import { keyName, onPref, prefs, type Action } from './preferences.ts';

/**
 * Which hands are on the game right now: fingers, a mouse and keys, or a controller. Decided by what is really used, so
 * a tablet with a keyboard and a laptop with a touch screen both work, and it can change in the middle of a game.
 *
 *   input()               'keys', 'touch' or 'pad'
 *   usingTouch()          true where the interface is laid out for fingers: also while a controller plays on a phone
 *   usingPad()            true while a controller plays. Ask this first where the words differ
 *   onInputChange(fn)     called each time the hands or the keys change; returns a function that stops it
 *   controls(ward)        the list of controls for the intro and the menu: [names of keys or buttons, what it does]
 *   how('crouch')         a short instruction for a sentence: "Hold C", "Tap Crouch" or "Press B"
 *   cap('use')            what to press for something, as text. As a <kbd> that follows every change: ui/caps.ts
 *
 * CSS: <html data-input="touch"> or "keys", and data-pad while a controller plays. On touch and with a controller every
 * plain <kbd> is hidden (css/touch.css, css/pad.css), so a button that holds <kbd>N</kbd> and a label needs no change.
 * Give a <kbd> the class "keep" to show it anyway.
 */

type Row = [how: string[], what: string];
export type Input = 'keys' | 'touch' | 'pad';
/** What a hint can name: everything that can be bound to a key, and a few things that cannot. */
export type Cap = Action | 'escape' | 'quiet' | 'turn' | 'next' | 'before' | 'tie' | 'carry' | 'undo';

// A phone with a pen has a fine pointer as well, and is still held in the hands.
const handheld = /Android|iPhone|iPad/.test(navigator.userAgent);
const coarse = matchMedia('(pointer: coarse)').matches && (handheld || !matchMedia('(any-pointer: fine)').matches);
// Until something is used, go by the kind of device.
const usual: Input = coarse ? 'touch' : 'keys';
let kind: Input = usual;
let pads: Pads = 'xbox';
const listeners = new Set<(touch: boolean) => void>();
/** Fingers on the glass. */
const down = new Set<number>();

export const input = (): Input => kind;
export const usingPad = (): boolean => kind === 'pad';
/** A phone keeps its large layout when a controller is connected to it. */
export const usingTouch = (): boolean => kind === 'touch' || (kind === 'pad' && coarse);

const mark = () => {
  const { dataset } = document.documentElement;
  dataset.input = usingTouch() ? 'touch' : 'keys';
  if (kind === 'pad') dataset.pad = pads;
  else delete dataset.pad;
};
mark();

function tell(): void {
  mark();
  for (const listener of [...listeners]) listener(usingTouch());
}

function set(now: Input): void {
  if (now === kind) return;
  kind = now;
  tell();
}

export function onInputChange(listener: (touch: boolean) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
onPref((name) => name === 'keys' && tell());

/** A button or stick of this controller was used. */
export function padUsed(id: string): void {
  const family = padFamily(id);
  if (kind === 'pad' && family === pads) return;
  pads = family;
  kind = 'pad';
  tell();
}
/** The controller is gone. */
export const padLost = (): void => void (kind === 'pad' && set(usual));

/** A stylus works like a finger. */
export const isFinger = (e: PointerEvent): boolean => e.pointerType === 'touch' || e.pointerType === 'pen';

const PAD: Partial<Record<Cap, PadButton>> = {
  use: 'a', jump: 'rb', crouch: 'b', point: 'x', notebook: 'y', torch: 'r3', chat: 'back', menu: 'start',
  escape: 'b', quiet: 'down', next: 'rb', before: 'lb', tie: 'x', carry: 'rt', undo: 'x',
};
const KEYS: Partial<Record<Cap, string>> = { escape: 'Esc', quiet: 'Backspace' };

const isAction = (name: Cap): name is Action => name in prefs.keys;
/** What to press for this, as it is printed on the key or button. Empty where it has no name. */
export function cap(name: Cap): string {
  if (kind === 'pad') return name === 'turn' ? '▲▼' : PAD[name] ? buttonName(PAD[name], pads) : '';
  return isAction(name) ? keyName(prefs.keys[name][0] ?? '') : (KEYS[name] ?? '');
}
/** The controller button behind a hint, for its colour. */
export const capButton = (name: Cap): PadButton | '' => (kind === 'pad' && PAD[name]) || '';

const TORCH = 'Torch on and off';
const keyRows = (): Row[] => [
  [[cap('forward'), cap('left'), cap('back'), cap('right')], 'Walk'],
  [['Mouse'], 'Look'],
  [[cap('use')], 'Touch, open or talk. So does a click'],
  [prefs.keys.crouch.slice(0, 2).map(keyName), 'Hold to crouch'],
  [[cap('jump')], 'Jump'],
  [[cap('notebook')], 'Evidence board'],
  [[cap('point')], 'Point something out to the others'],
  [[cap('chat')], 'Chat'],
  [[cap('menu')], 'Menu'],
];
const padRows = (): Row[] => [
  [['Left stick'], 'Walk. Push gently to go slowly'],
  [['Right stick'], 'Look around'],
  [[cap('use')], 'Touch, open or talk'],
  [[cap('crouch')], 'Get down, and stand up again'],
  [[cap('jump')], 'Jump'],
  [[cap('notebook')], 'Evidence board'],
  [[cap('point')], 'Point something out to the others'],
  [[cap('chat')], 'Chat'],
  [[cap('menu')], 'Menu'],
];
const FINGERS: Row[] = [
  [['Left thumb'], 'Walk. Push gently to go slowly'],
  [['Right thumb'], 'Look around'],
  [['Use'], 'Touch, open or talk. So does a tap on the thing itself'],
  [['Crouch'], 'Tap to get down, tap again to stand'],
  [['Jump'], 'Jump'],
  [['Board'], 'Evidence board'],
  [['Point'], 'Point something out to the others'],
  [['Chat'], 'Talk to the team'],
  [['Menu'], 'Sound, picture and leaving'],
];

export const controls = (ward: boolean): Row[] => [
  ...{ keys: keyRows, pad: padRows, touch: () => FINGERS }[kind](),
  ...(ward ? [[[kind === 'touch' ? 'Torch' : cap('torch')], TORCH] as Row] : []),
];

const TAPS = { crouch: 'Crouch', use: 'Use', notebook: 'Board', chat: 'Chat', menu: 'Menu' } as const;
export function how(what: keyof typeof TAPS | 'look'): string {
  if (what === 'look') return { keys: 'Move the mouse', touch: 'Drag with your right thumb', pad: 'Move the right stick' }[kind];
  if (kind === 'touch') return `Tap ${TAPS[what]}`;
  return `${what === 'crouch' && kind === 'keys' ? 'Hold' : 'Press'} ${cap(what)}`;
}

// Capturing, so that whoever handles the event afterwards already gets the right answer.
const early = { capture: true, passive: true } as const;
window.addEventListener(
  'pointerdown',
  (e) => {
    if (isFinger(e)) down.add(e.pointerId);
    set(isFinger(e) ? 'touch' : 'keys');
  },
  early,
);
for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, (e) => down.delete(e.pointerId), early);
window.addEventListener('blur', () => down.clear());
document.addEventListener('visibilitychange', () => down.clear());
window.addEventListener(
  'pointermove',
  (e) => {
    // Some browsers send a mouse move without any movement when the page changes under a resting mouse.
    if (e.pointerType === 'mouse' && !down.size && (e.movementX || e.movementY)) set('keys');
  },
  early,
);
window.addEventListener(
  'keydown',
  (e) => {
    // Keys that pad.ts presses, typing on the glass, volume and media buttons, and keys held on a tablet while a finger looks around do not count.
    const field = e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && !['radio', 'checkbox', 'range'].includes(e.target.type));
    if (!e.isTrusted || field || down.size || e.repeat || !/^(Key|Digit|Arrow|Space|Shift|Control|Alt|Tab|Enter|Escape|Numpad|F\d)/.test(e.code)) return;
    set('keys');
  },
  early,
);
