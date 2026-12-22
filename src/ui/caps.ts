import { cap, capButton, onInputChange, type Cap } from '../touch.ts';
import { h } from './dom.ts';

const paint = (key: HTMLElement) => {
  const name = key.dataset.cap as Cap;
  key.textContent = cap(name);
  key.dataset.button = capButton(name);
};

/** A key or controller button in a hint: capOf('use') is E, or a round A. It changes with the hands on the game. */
export function capOf(name: Cap, className = ''): HTMLElement {
  const key = h('kbd', { className, 'data-cap': name });
  paint(key);
  return key;
}

onInputChange(() => document.querySelectorAll<HTMLElement>('kbd[data-cap]').forEach(paint));
