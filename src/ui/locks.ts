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
  // The outer two only show while the wheel turns under a finger.
  const faces = [-2, -1, 0, 1, 2].map((offset) => h('span', { className: offset ? `beside${Math.abs(offset) > 1 ? ' beyond' : ''}` : 'face' }));
  const drum = h('div', { className: 'drum', role: 'spinbutton', tabIndex: 0, 'aria-label': label }, ...faces);
  const show = () => {
    faces.forEach((face, i) => paint(face, values[(at + i - 2 + values.length * 2) % values.length]!));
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
  swipe(drum, () => faces[3]!.offsetTop + faces[3]!.offsetHeight / 2 - faces[2]!.offsetTop - faces[2]!.offsetHeight / 2, turn);
  /** One step a click, and a run of them while the button is held. */
  const step = (by: number, says: string) => {
    let timer = 0;
    let ran = false;
    const stop = () => clearTimeout(timer);
    const run = () => {
      stop();
      if (!button.isConnected) return;
      ran = true;
      turn(by);
      timer = window.setTimeout(run, 75);
    };
    const button = h('button', {
      type: 'button',
      className: `step ${says}`,
      tabIndex: -1,
      'aria-label': `${label}: ${says}`,
      onclick: () => {
        if (!ran) turn(by);
        ran = false;
      },
      onpointerdown: () => {
        ran = false;
        stop();
        timer = window.setTimeout(run, 380);
      },
      onpointerup: stop,
      onpointerleave: stop,
      onpointercancel: stop,
    });
    return button;
  };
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

/** Turns a wheel with a finger or the mouse: it follows, runs on after a flick, and a tap above or below steps it. */
function swipe(drum: HTMLElement, pitch: () => number, turn: (by: number) => void): void {
  let off = 0;
  let speed = 0;
  let frame = 0;
  const shift = (by: number, cell: number) => {
    off += by;
    const steps = Math.round(off / cell);
    if (steps) turn(-steps);
    off -= steps * cell;
    drum.style.setProperty('--off', `${off}px`);
  };
  const rest = () => {
    off = speed = 0;
    drum.style.removeProperty('--off');
    drum.classList.remove('turning');
  };
  drum.addEventListener('pointerdown', (down) => {
    if (down.button) return;
    cancelAnimationFrame(frame);
    const cell = pitch();
    let [y, stamp, moved] = [down.clientY, down.timeStamp, false];
    speed = 0;
    const done = new AbortController();
    const { signal } = done;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId || (!moved && Math.abs(e.clientY - y) < 5)) return;
      if (!moved) {
        moved = true;
        y = e.clientY;
        drum.classList.add('turning');
      }
      const by = e.clientY - y;
      speed = speed * 0.5 + (by / Math.max(1, e.timeStamp - stamp)) * 0.5;
      [y, stamp] = [e.clientY, e.timeStamp];
      shift(by, cell);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      done.abort();
      if (!moved) {
        rest();
        const box = drum.getBoundingClientRect();
        const at = (e.clientY - box.top) / box.height;
        if (e.type === 'pointerup' && (at < 0.28 || at > 0.72)) turn(at < 0.5 ? -1 : 1);
        return;
      }
      if (e.timeStamp - stamp > 60) speed = 0;
      let last = performance.now();
      const run = (now: number) => {
        const time = Math.min(40, now - last);
        last = now;
        if (Math.abs(speed) < 0.12) return rest();
        shift(speed * time, cell);
        speed *= 0.9955 ** time;
        frame = requestAnimationFrame(run);
      };
      frame = requestAnimationFrame(run);
    };
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', up, { signal });
    window.addEventListener('pointercancel', up, { signal });
  });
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
    root: h('div', {}, wheels(dials, 'letters'), h('p', { className: 'aside mouse-only' }, 'Type the word, or turn the wheels.')),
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
  dragHands(face, hour, minute);
  return {
    root: h('div', { className: 'timeset' }, face, h('div', {}, h('div', { className: 'wheels' }, hour.root, h('span', {}, ':'), minute.root), h('p', { className: 'aside' }, 'Hour and minute'))),
    action: 'Leave the hands there',
    enter: true,
    read: () => `${hour.value()}:${minute.value()}`,
    key: wheelKeys([hour, minute]),
  };
}

/** The hands follow a finger. The minute hand takes the hour along when it passes twelve, as on a real clock. */
function dragHands(face: SVGSVGElement, hour: Dial, minute: Dial): void {
  const set = (dial: Dial, value: string) => void (dial.value() !== value && dial.set(value));
  const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
  const at = (e: PointerEvent): { angle: number; reach: number } => {
    const box = face.getBoundingClientRect();
    const [x, y] = [e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2];
    return { angle: (Math.atan2(x, -y) * 180) / Math.PI + 360, reach: (Math.hypot(x, y) / box.width) * 100 };
  };
  face.addEventListener('pointerdown', (down) => {
    if (down.button) return;
    down.preventDefault();
    const start = at(down);
    const minutes = Number(minute.value());
    const toHour = apart(start.angle, (Number(hour.value()) % 12) * 30 + minutes / 2);
    const toMinute = apart(start.angle, minutes * 6);
    // Where the hands lie together, the outer part of the face is the longer one's.
    const long = Math.abs(toHour - toMinute) < 14 ? start.reach > 25 : toMinute < toHour;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      const { angle, reach } = at(e);
      if (reach < 5) return;
      const was = Number(minute.value());
      if (!long) return set(hour, String(((Math.round((angle - was / 2) / 30) + 11) % 12) + 1));
      const now = Math.round(angle / 6) % 60;
      if (was > 44 && now < 16) hour.turn(1);
      else if (was < 16 && now > 44) hour.turn(-1);
      set(minute, String(now).padStart(2, '0'));
    };
    face.classList.add('dragging');
    move(down);
    const done = new AbortController();
    const { signal } = done;
    const up = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      done.abort();
      face.classList.remove('dragging');
    };
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', up, { signal });
    window.addEventListener('pointercancel', up, { signal });
  });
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
