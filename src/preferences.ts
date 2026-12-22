/** Everything a player can set for themselves. Kept in this browser, in one place, and followed live. */

export const ACTIONS = {
  forward: { label: 'Walk forward', keys: ['KeyW', 'ArrowUp'] },
  back: { label: 'Walk back', keys: ['KeyS', 'ArrowDown'] },
  left: { label: 'Step left', keys: ['KeyA', 'ArrowLeft'] },
  right: { label: 'Step right', keys: ['KeyD', 'ArrowRight'] },
  jump: { label: 'Jump', keys: ['Space'] },
  crouch: { label: 'Crouch', keys: ['KeyC', 'ShiftLeft', 'ShiftRight'] },
  use: { label: 'Use', keys: ['KeyE'] },
  notebook: { label: 'Evidence board', keys: ['KeyN', 'Tab'] },
  point: { label: 'Point something out', keys: ['KeyQ'] },
  torch: { label: 'Torch on or off', keys: ['KeyF'] },
  chat: { label: 'Chat', keys: ['KeyT', 'Enter'] },
  menu: { label: 'Menu', keys: ['KeyM'] },
} as const;
export type Action = keyof typeof ACTIONS;
export type Keys = Record<Action, string[]>;

export const defaultKeys = (): Keys => Object.fromEntries(Object.entries(ACTIONS).map(([action, { keys }]) => [action, [...keys]])) as Keys;

export type Preferences = {
  /** Loudness, 0 to 1 each. Music and effects are multiplied by `volume`. */
  volume: number;
  music: number;
  effects: number;
  muted: boolean;
  /** How fast the view turns, 1 is normal. Mouse, thumb and controller each keep their own. */
  lookMouse: number;
  lookTouch: number;
  lookPad: number;
  invertY: boolean;
  /** Vertical field of view in degrees. */
  fov: number;
  /** How large the text is, 1 is normal. */
  text: number;
  /** Writes important sounds on the screen: "[a handbell rings]". */
  captions: boolean;
  /** No swaying, shaking or flashing. */
  calm: boolean;
  /** Frame rate and other numbers. */
  stats: boolean;
  /** `event.code` values. */
  keys: Keys;
};

/** Lowest, highest and normal. */
export const RANGES = {
  volume: [0, 1, 0.7],
  music: [0, 1, 0.8],
  effects: [0, 1, 1],
  lookMouse: [0.3, 2.5, 1],
  lookTouch: [0.3, 2.5, 1],
  lookPad: [0.3, 2.5, 1],
  fov: [60, 100, 72],
  text: [1, 1.4, 1],
} as const;

const STORE = 'mr:preferences';

const calmer = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Turns whatever was saved, by this version or an older one, into preferences that make sense. */
export function repair(saved: unknown, old: (key: string) => string | null = () => null): Preferences {
  const given = (saved && typeof saved === 'object' ? saved : {}) as Partial<Record<keyof Preferences, unknown>>;
  const number = (name: keyof typeof RANGES, before?: string): number => {
    const [low, high, normal] = RANGES[name];
    const kept = given[name] ?? (before && old(before));
    const value = kept === null || kept === undefined || kept === '' ? normal : Number(kept);
    return Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : normal;
  };
  const flag = (name: keyof Preferences, normal: boolean, before?: string): boolean => {
    if (typeof given[name] === 'boolean') return given[name];
    const kept = before && old(before);
    return kept ? kept === '1' : normal;
  };
  const keys = defaultKeys();
  const custom = (given.keys && typeof given.keys === 'object' ? given.keys : {}) as Record<string, unknown>;
  for (const action of Object.keys(keys) as Action[]) {
    const codes = custom[action];
    if (Array.isArray(codes) && codes.length && codes.every((c) => typeof c === 'string')) keys[action] = codes.slice(0, 3);
  }
  return {
    volume: number('volume', 'mr:volume'),
    music: number('music'),
    effects: number('effects'),
    muted: flag('muted', false, 'mr:muted'),
    lookMouse: number('lookMouse', 'mr:sensitivity'),
    lookTouch: number('lookTouch', 'mr:sensitivity-touch'),
    lookPad: number('lookPad'),
    invertY: flag('invertY', false),
    fov: number('fov'),
    text: number('text'),
    captions: flag('captions', false),
    calm: flag('calm', calmer()),
    stats: flag('stats', false, 'mr:stats'),
    keys,
  };
}

function load(): Preferences {
  // Private windows of some browsers refuse storage altogether.
  try {
    return repair(JSON.parse(localStorage.getItem(STORE) ?? 'null'), (key) => localStorage.getItem(key));
  } catch {
    return repair(null);
  }
}

const now = load();
type Listener = (name: keyof Preferences) => void;
const listeners = new Set<Listener>();

export const prefs: Readonly<Preferences> = now;

export function setPref<K extends keyof Preferences>(name: K, value: Preferences[K]): void {
  now[name] = value;
  try {
    localStorage.setItem(STORE, JSON.stringify(now));
  } catch {
    // Kept for this visit only.
  }
  for (const listener of listeners) listener(name);
}

/** Calls back after every change. Returns the way to stop. */
export function onPref(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Whether a pressed key stands for this action. */
export const means = (code: string, action: Action): boolean => now.keys[action].includes(code);

/** What a key is called on a keyboard: "W", "Space", "Left Shift". */
export function keyName(code: string): string {
  const side = /^(Shift|Control|Alt|Meta)(Left|Right)$/.exec(code);
  if (side) return `${side[2]} ${side[1] === 'Control' ? 'Ctrl' : side[1]}`;
  const arrow = /^Arrow(\w+)$/.exec(code);
  if (arrow) return `${arrow[1]} arrow`;
  return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}
