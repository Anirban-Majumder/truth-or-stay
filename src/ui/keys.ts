import type { Action, Keys } from '../preferences.ts';

/** Every key that stands for more than one action, with those actions. */
export function clashes(keys: Keys): Map<string, Action[]> {
  const uses = new Map<string, Action[]>();
  for (const [action, codes] of Object.entries(keys) as [Action, string[]][]) for (const code of codes) uses.set(code, [...(uses.get(code) ?? []), action]);
  return new Map([...uses].filter(([, actions]) => actions.length > 1));
}

/** Why a key cannot be used, or nothing when it can. */
export function refusal(code: string): string {
  if (!code || code === 'Unidentified') return 'This key has no name the browser knows. Take another one.';
  if (/^(Control|Alt|Meta|F\d|ContextMenu|OS)/.test(code)) return 'The browser keeps this key for itself. Take another one.';
  return '';
}
