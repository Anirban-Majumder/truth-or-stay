/**
 * Which hands are on the game right now: fingers, or a mouse and keys. Decided by what is really used, so a tablet
 * with a keyboard and a laptop with a touch screen both work, and it can change in the middle of a game.
 *
 *   usingTouch()          true while fingers play
 *   onInputChange(fn)     called with the new answer each time it changes; returns a function that stops it
 *   controls(ward)        the list of controls for the intro and the pause menu: [names of keys or buttons, what it does]
 *   how('crouch')         a short instruction for a sentence: "Hold C" or "Tap Crouch"
 *
 * CSS: <html data-input="touch"> or "keys". On touch every <kbd> is hidden (css/touch.css), so a button that holds
 * <kbd>N</kbd> and a label needs no change. Give a <kbd> the class "keep" to show it anyway.
 */

type Row = [how: string[], what: string];

// Until something is used, go by the kind of device.
let touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
const listeners = new Set<(touch: boolean) => void>();
/** Fingers on the glass. */
const down = new Set<number>();

const mark = () => void (document.documentElement.dataset.input = touch ? 'touch' : 'keys');
mark();

function set(now: boolean): void {
  if (now === touch) return;
  touch = now;
  mark();
  for (const listener of [...listeners]) listener(now);
}

export const usingTouch = (): boolean => touch;

export function onInputChange(listener: (touch: boolean) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** A stylus works like a finger. */
export const isFinger = (e: PointerEvent): boolean => e.pointerType === 'touch' || e.pointerType === 'pen';

const KEYS: Row[] = [
  [['W', 'A', 'S', 'D'], 'Walk'],
  [['Mouse'], 'Look'],
  [['E'], 'Touch, open or talk. So does a click'],
  [['C'], 'Hold to crouch. So does Shift'],
  [['Space'], 'Jump'],
  [['N'], 'Evidence board'],
  [['Q'], 'Point something out to the others'],
  [['T'], 'Chat'],
  [['M'], 'Menu'],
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
const TORCH = 'Torch on and off';

export const controls = (ward: boolean): Row[] => [...(touch ? FINGERS : KEYS), ...(ward ? [[[touch ? 'Torch' : 'F'], TORCH] as Row] : [])];

const HOW = {
  crouch: ['Hold C', 'Tap Crouch'],
  use: ['Press E', 'Tap Use'],
  board: ['Press N', 'Tap Board'],
  chat: ['Press T', 'Tap Chat'],
  menu: ['Press M', 'Tap Menu'],
  look: ['Move the mouse', 'Drag with your right thumb'],
} as const;
export const how = (what: keyof typeof HOW): string => HOW[what][touch ? 1 : 0];

// Capturing, so that whoever handles the event afterwards already gets the right answer.
const early = { capture: true, passive: true } as const;
window.addEventListener(
  'pointerdown',
  (e) => {
    if (isFinger(e)) down.add(e.pointerId);
    set(isFinger(e));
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
    if (e.pointerType === 'mouse' && !down.size && (e.movementX || e.movementY)) set(false);
  },
  early,
);
window.addEventListener(
  'keydown',
  (e) => {
    // Typing on the glass, volume and media buttons, and keys held on a tablet while a finger looks around do not count.
    const field = e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && !['radio', 'checkbox', 'range'].includes(e.target.type));
    if (field || down.size || e.repeat || !/^(Key|Digit|Arrow|Space|Shift|Control|Alt|Tab|Enter|Escape|Numpad|F\d)/.test(e.code)) return;
    set(false);
  },
  early,
);
