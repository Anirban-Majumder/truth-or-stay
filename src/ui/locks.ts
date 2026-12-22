import { playNote, sfx } from '../audio.ts';
import type { LockAnswer, LockView } from '../shared/protocol.ts';
import { drawing, h } from './dom.ts';
import { emblem } from './emblems.ts';

/** The working part of a lock. The panel around it adds the title, the verdict and the buttons. */
export type Body = {
  root: HTMLElement;
  /** What the main button says when the answer can be tried. */
  action: string;
  read(): LockAnswer;
  /** What is still missing, shown on the main button. Empty when the answer can be tried. */
  missing?(): string;
  /** True when the key was used. */
  key?(e: KeyboardEvent): boolean;
  /** Enter tries the answer, wherever the focus is. */
  enter?: boolean;
};

type Of<K extends LockView['kind']> = Extract<LockView, { kind: K }>;

type Dial = { root: HTMLElement; value(): string; turn(by: number): void; set(value: string): boolean };

/** A wheel that steps through values, with its neighbours showing above and below. */
function dial(values: string[], label: string, paint: (face: HTMLElement, value: string) => void, changed: () => void, start = 0): Dial {
  let at = start;
  const faces = [-1, 0, 1].map((offset) => h('span', { className: offset ? 'beside' : 'face' }));
  const drum = h('div', { className: 'drum', role: 'spinbutton', tabIndex: 0, 'aria-label': label }, ...faces);
  const show = () => {
    faces.forEach((face, i) => paint(face, values[(at + i - 1 + values.length) % values.length]!));
    drum.setAttribute('aria-valuetext', values[at]!);
    drum.setAttribute('aria-valuenow', String(at));
  };
  const turn = (by: number) => {
    at = (at + by + values.length) % values.length;
    show();
    sfx('tick');
    changed();
  };
  show();
  const step = (by: number, says: string) =>
    h('button', { type: 'button', className: `step ${says}`, tabIndex: -1, 'aria-label': `${label}: ${says}`, onclick: () => turn(by) });
  return {
    root: h(
      'div',
      {
        className: 'dial',
        onwheel: (e: WheelEvent) => {
          e.preventDefault();
          if (e.deltaY) turn(Math.sign(e.deltaY));
        },
      },
      step(-1, 'up'),
      drum,
      step(1, 'down'),
    ),
    value: () => values[at]!,
    turn,
    set(value) {
      const index = values.indexOf(value);
      if (index < 0) return false;
      turn(index - at);
      return true;
    },
  };
}

/** Lets the arrow keys and typing work on a row of dials without reaching for the mouse. */
function wheelKeys(dials: Dial[], accept?: (key: string) => string): (e: KeyboardEvent) => boolean {
  let now = 0;
  const drum = (i: number) => dials[i]!.root.querySelector<HTMLElement>('.drum')!;
  const go = (to: number) => {
    now = (to + dials.length) % dials.length;
    drum(now).focus({ preventScroll: true });
  };
  dials.forEach((_, i) => drum(i).addEventListener('focus', () => (now = i)));
  return (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'Backspace') go(now - 1);
    else if (e.key === 'ArrowRight') go(now + 1);
    else if (e.key === 'ArrowUp') dials[now]!.turn(-1);
    else if (e.key === 'ArrowDown') dials[now]!.turn(1);
    else if (accept && e.key.length === 1 && e.key !== ' ' && dials[now]!.set(accept(e.key))) go(now + 1);
    // Letters that are not on the wheels must not open the board or the menu while typing a word.
    else return !!accept && /^[a-z0-9]$/i.test(e.key);
    return true;
  };
}

const range = (from: number, to: number, pad = 1) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i).padStart(pad, '0'));
const write = (face: HTMLElement, value: string) => void (face.textContent = value);
const wheels = (dials: Dial[], className = '') => h('div', { className: `wheels ${className}` }, ...dials.map((d) => d.root));

export function digits(lock: Of<'digits'>, changed: () => void): Body {
  const dials = Array.from({ length: lock.length }, (_, i) => dial(range(0, 9), `Wheel ${i + 1}`, write, changed));
  return { root: wheels(dials), action: 'Try it', enter: true, read: () => dials.map((d) => d.value()).join(''), key: wheelKeys(dials, (k) => k) };
}

export function word(lock: Of<'word'>, changed: () => void): Body {
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const dials = Array.from({ length: lock.length }, (_, i) => dial(letters, `Letter ${i + 1}`, write, changed));
  return {
    root: h('div', {}, wheels(dials, 'letters'), h('p', { className: 'aside' }, 'Type the word, or turn the wheels.')),
    action: 'Try it',
    enter: true,
    read: () => dials.map((d) => d.value()).join(''),
    key: wheelKeys(dials, (k) => k.toUpperCase()),
  };
}

export function colors(lock: Of<'colors'>, changed: () => void): Body {
  const paint = (face: HTMLElement, value: string) => {
    face.textContent = value;
    face.dataset.colour = value.toLowerCase();
  };
  const dials = Array.from({ length: lock.length }, (_, i) => dial(lock.choices, `Ring ${i + 1}`, paint, changed));
  return { root: wheels(dials, 'colours'), action: 'Try it', enter: true, read: () => dials.map((d) => d.value()), key: wheelKeys(dials) };
}

export function clock(changed: () => void): Body {
  const marks = Array.from({ length: 60 }, (_, i) => `<line y1="${i % 5 ? -43 : i % 15 ? -40 : -37}" y2="-45" transform="rotate(${i * 6})"/>`).join('');
  const numerals = ['XII', 'III', 'VI', 'IX'].map((n, i) => `<text x="${[0, 30, 0, -30][i]}" y="${[-26, 3.5, 34, 3.5][i]}">${n}</text>`).join('');
  const face = drawing(
    '-50 -50 100 100',
    `<circle r="48"/><g class="marks">${marks}</g>${numerals}<line class="hour" y1="6" y2="-23"/><line class="minute" y1="8" y2="-38"/><circle class="boss" r="2.6"/>`,
    'clock',
  );
  const show = () => {
    const minutes = Number(minute.value());
    face.querySelector('.hour')!.setAttribute('transform', `rotate(${(Number(hour.value()) % 12) * 30 + minutes / 2})`);
    face.querySelector('.minute')!.setAttribute('transform', `rotate(${minutes * 6})`);
  };
  const turned = () => {
    show();
    changed();
  };
  const hour = dial(range(1, 12), 'Hour', write, turned, 11);
  const minute = dial(range(0, 59, 2), 'Minute', write, turned);
  show();
  return {
    root: h('div', { className: 'timeset' }, face, h('div', {}, h('div', { className: 'wheels' }, hour.root, h('span', {}, ':'), minute.root), h('p', { className: 'aside' }, 'Hour and minute'))),
    action: 'Leave the hands there',
    enter: true,
    read: () => `${hour.value()}:${minute.value()}`,
    key: wheelKeys([hour, minute]),
  };
}

export function switches(lock: Of<'switches'>, changed: () => void): Body {
  const on = lock.labels.map(() => false);
  const levers = lock.labels.map((label, i) => {
    const lever = h(
      'button',
      {
        type: 'button',
        className: 'knife',
        role: 'switch',
        'aria-checked': 'false',
        onclick: () => {
          on[i] = !on[i];
          lever.setAttribute('aria-checked', String(on[i]));
          sfx('lever');
          changed();
        },
      },
      h('span', { className: 'throw', 'aria-hidden': 'true' }, h('span', { className: 'blade' })),
      h('span', { className: 'plate' }, label),
    );
    return lever;
  });
  return {
    root: h('div', { className: 'switches' }, ...levers),
    action: 'Throw the main',
    read: () => [...on],
    key(e) {
      const lever = levers[Number(e.key) - 1];
      if (!lever || e.key === ' ') return false;
      lever.click();
      return true;
    },
  };
}

export function tune(lock: Of<'tune'>, changed: () => void): Body {
  let played: number[] = [];
  const row = h('ol', { className: 'played', 'aria-label': 'Pressed so far' });
  const undo = h('button', { type: 'button', className: 'quiet', onclick: () => edit(played.slice(0, -1)) }, 'Undo last');
  const clear = h('button', { type: 'button', className: 'quiet', onclick: () => edit([]) }, 'Clear');
  const edit = (to: number[]) => {
    played = to;
    row.replaceChildren(
      ...Array.from({ length: lock.length }, (_, i) => {
        const key = played[i];
        return key === undefined ? h('li', { className: 'blank' }) : h('li', {}, emblem(lock.keys[key]!), h('span', {}, lock.keys[key]!));
      }),
    );
    undo.disabled = clear.disabled = !played.length;
    changed();
  };
  const press = (i: number) => {
    playNote(i);
    const pipe = pipes[i]!;
    pipe.classList.remove('sounding');
    void pipe.offsetWidth;
    pipe.classList.add('sounding');
    if (played.length < lock.length) edit([...played, i]);
  };
  const pipes = lock.keys.map((key, i) =>
    h(
      'button',
      { type: 'button', className: 'pipe', style: `--tall:${1 - i / (lock.keys.length * 1.9)};--hue:${i % 4}`, 'aria-label': key, onclick: () => press(i) },
      h('span', { className: 'tube' }, h('span', { className: 'mouth' })),
      emblem(key),
      h('span', {}, key),
    ),
  );
  edit([]);
  return {
    root: h('div', { className: 'organ' }, h('div', { className: 'pipes' }, ...pipes), h('div', { className: 'played-row' }, row, undo, clear)),
    action: 'Play it through',
    missing: () => (played.length < lock.length ? `${lock.length - played.length} more to press` : ''),
    read: () => [...played],
    key(e) {
      if (e.key === 'Backspace') edit(played.slice(0, -1));
      else if (pipes[Number(e.key) - 1] && e.key !== ' ') press(Number(e.key) - 1);
      else return false;
      return true;
    },
  };
}

export function pick(lock: Of<'pick'>, changed: () => void): Body {
  let chosen = -1;
  const cards = lock.options.map((option, i) =>
    h('button', { type: 'button', className: 'tag', role: 'radio', 'aria-checked': 'false', onclick: () => choose(i) }, h('span', {}, option)),
  );
  const choose = (i: number) => {
    chosen = i;
    cards.forEach((card, n) => card.setAttribute('aria-checked', String(n === i)));
    sfx('tick');
    changed();
  };
  return {
    root: h('div', { className: 'tags', role: 'radiogroup' }, ...cards),
    action: 'Hand it over',
    missing: () => (chosen < 0 ? 'Choose one' : ''),
    read: () => chosen,
    key(e) {
      const i = Number(e.key) - 1;
      if (!cards[i] || e.key === ' ') return false;
      choose(i);
      return true;
    },
  };
}
