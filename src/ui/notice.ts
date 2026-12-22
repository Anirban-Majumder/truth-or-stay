import { prefs, setPref } from '../preferences.ts';
import { h } from './dom.ts';
import type { Panel } from './panels.ts';

export type Choice = [label: string, run: () => void];

const buttons = (choices: Choice[]) =>
  h('div', { className: 'actions' }, ...choices.map(([label, run], i) => h('button', { type: 'button', className: i ? 'quiet' : 'big', onclick: run }, label)));

/** Something to be told, and what can be done about it. The first choice is the one to take. */
export function notice(title: string, text: string, choices: Choice[], more?: HTMLElement): Panel {
  return {
    root: h('section', { className: 'card notice', role: 'dialog', 'aria-label': title, tabIndex: -1 }, h('div', { className: 'body' }, h('h2', {}, title), h('p', {}, text), more), buttons(choices)),
  };
}

/** The same as a whole screen, when there is no room to go back to. */
export function trouble(title: string, text: string, choices: Choice[]): HTMLElement {
  return h('main', { className: 'screen wait trouble', role: 'alert' }, h('h1', {}, title), h('p', {}, text), buttons(choices));
}

const SEEN = 'mr:warned';

/** Whether this player has agreed to what Ward Nine shows. */
export function warned(): boolean {
  try {
    return localStorage.getItem(SEEN) === '1';
  } catch {
    return false;
  }
}

/** Before Ward Nine is entered for the first time. */
export function contentNote(go: () => void, back: () => void, stay = 'Not tonight'): Panel {
  const calm = h('input', { type: 'checkbox', checked: prefs.calm, onchange: () => setPref('calm', calm.checked) });
  const accept = () => {
    try {
      localStorage.setItem(SEEN, '1');
    } catch {
      // Asked again next time.
    }
    go();
  };
  return notice(
    'Before you go in',
    'Ward Nine is a horror story. It has frightening scenes, death, patients abused in a hospital, and flashing light.',
    [
      ['Go in', accept],
      [stay, back],
    ],
    h('label', { className: 'check' }, calm, h('span', {}, 'Turn off flashing', h('small', {}, 'Also stops swaying and shaking. You can change this under Settings, Comfort.'))),
  );
}
