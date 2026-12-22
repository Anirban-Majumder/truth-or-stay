import { sfx } from '../audio.ts';
import { ACTIONS, defaultKeys, keyName, onPref, prefs, RANGES, setPref, type Action, type Preferences } from '../preferences.ts';
import type { StoryCard } from '../shared/protocol.ts';
import { onInputChange, usingPad, usingTouch } from '../touch.ts';
import { copy, h } from './dom.ts';
import { howto } from './howto.ts';
import { clashes, refusal } from './keys.ts';
import type { Panel } from './panels.ts';
import { controlRows } from './screens.ts';
import { sheet } from './sheet.ts';

export type Quality = 'low' | 'medium' | 'high';
const QUALITIES: Record<Quality, string> = {
  low: 'No shadows or glow. For old or hot machines.',
  medium: 'Shadows and a soft glow. Suits most laptops.',
  high: 'Everything, sharper. Needs a real graphics card.',
};
const SIZES: [value: number, label: string][] = [[1, 'Normal'], [1.2, 'Large'], [1.4, 'Largest']];

type Names<T> = { [K in keyof Preferences]: Preferences[K] extends T ? K : never }[keyof Preferences];
type Tab = 'room' | 'sound' | 'controls' | 'picture' | 'comfort';
const TITLES: Record<Tab, string> = { room: 'Room', sound: 'Sound', controls: 'Controls', picture: 'Picture', comfort: 'Comfort' };

const percent = (v: number) => `${Math.round(v * 100)}%`;
const speed = (v: number) => v.toFixed(1);

function slider(label: string, name: keyof typeof RANGES, step: number, says: (v: number) => string, end?: () => void): HTMLElement {
  const [min, max] = RANGES[name];
  const shown = h('output', {}, says(prefs[name]));
  const input = h('input', {
    type: 'range',
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(prefs[name]),
    'aria-valuetext': says(prefs[name]),
    oninput: () => {
      const text = says(Number(input.value));
      shown.textContent = text;
      input.setAttribute('aria-valuetext', text);
      setPref(name, Number(input.value));
    },
    ...(end && { onchange: end }),
  });
  return h('label', { className: 'slider' }, h('span', {}, label), input, shown);
}

function check(label: string, name: Names<boolean>, about = ''): HTMLElement {
  const input = h('input', { type: 'checkbox', checked: prefs[name], onchange: () => setPref(name, input.checked) });
  return h('label', { className: 'check' }, input, h('span', {}, label, about && h('small', {}, about)));
}

function choice<T>(title: string, name: string, options: [value: T, label: string][], now: T, change: (value: T) => void): HTMLElement {
  return h(
    'fieldset',
    { className: 'choice' },
    h('legend', {}, title),
    h('div', {}, ...options.map(([value, label]) => h('label', {}, h('input', { type: 'radio', name, checked: value === now, onchange: () => change(value) }), h('span', {}, label)))),
  );
}

function graphics(reload: boolean): HTMLElement {
  const kept = localStorage.getItem('mr:quality');
  const now: Quality = kept === 'low' || kept === 'high' ? kept : 'medium';
  let chosen = now;
  const says = h('p', { className: 'aside', role: 'status' }, QUALITIES[now]);
  const keep = () => localStorage.setItem('mr:quality', chosen);
  const apply = h(
    'button',
    {
      type: 'button',
      hidden: true,
      onclick: () => {
        // Lights and shadows are set up once, so this reloads and takes the same seat.
        keep();
        location.reload();
      },
    },
    'Apply and reload',
  );
  const pick = (quality: Quality) => {
    chosen = quality;
    says.textContent = QUALITIES[quality];
    if (reload) apply.hidden = quality === now;
    else keep();
  };
  return h('div', { className: 'graphics' }, choice<Quality>('Graphics', 'quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], now, pick), says, apply);
}

/** The list of keys. While one is being changed, `key` takes whatever is pressed. */
function keyboard(): { root: HTMLElement; key(e: KeyboardEvent): boolean } {
  let waiting: { action: Action; at: number; chip: HTMLElement } | null = null;
  const say = h('p', { className: 'aside', role: 'status' });
  const list = h('dl', { className: 'bindings' });
  const usual = 'Choose a key, then press the one you want instead.';

  const stop = () => {
    waiting = null;
    fill();
  };
  const ask = (action: Action, at: number, chip: HTMLElement) => {
    if (waiting) stop();
    // The list may just have been drawn again.
    const button = chip.isConnected ? chip : list.querySelector<HTMLElement>(`[data-at="${action} ${at}"]`)!;
    waiting = { action, at, chip: button };
    button.textContent = 'Press a key';
    button.classList.add('asking');
    say.textContent = `${ACTIONS[action].label}: press a key. Esc keeps it as it was${prefs.keys[action].length > 1 && at < prefs.keys[action].length ? ', Delete takes it away' : ''}.`;
    button.focus();
  };
  const chip = (action: Action, at: number, code: string | undefined, clash: Action | undefined) => {
    const { label } = ACTIONS[action];
    const name = code === undefined ? `${label}: add a key` : `${label}: ${keyName(code)}${clash ? `, also used for ${ACTIONS[clash].label}` : ''}. Change`;
    const button: HTMLButtonElement = h(
      'button',
      {
        type: 'button',
        className: `chip${code === undefined ? ' add' : ''}${clash ? ' clash' : ''}`,
        'data-at': `${action} ${at}`,
        'aria-label': name,
        onclick: () => ask(action, at, button),
        onblur: () => waiting?.chip === button && button.isConnected && stop(),
      },
      code === undefined ? '+' : keyName(code),
    );
    return button;
  };
  function fill(): void {
    const twice = clashes(prefs.keys);
    say.textContent = usual;
    say.classList.toggle('bad', twice.size > 0);
    const [first] = twice;
    if (first) say.textContent = `${keyName(first[0])} does two things: ${first[1].map((a) => ACTIONS[a].label.toLowerCase()).join(' and ')}. Change one of them.`;
    list.replaceChildren(
      ...(Object.keys(ACTIONS) as Action[]).flatMap((action) => {
        const codes = prefs.keys[action];
        return [
          h('dt', {}, ACTIONS[action].label),
          h(
            'dd',
            {},
            ...codes.map((code, i) => chip(action, i, code, twice.get(code)?.find((a) => a !== action))),
            codes.length < 3 && chip(action, codes.length, undefined, undefined),
          ),
        ];
      }),
    );
  }
  fill();
  const reset = h(
    'button',
    {
      type: 'button',
      className: 'quiet',
      onclick: () => {
        setPref('keys', defaultKeys());
        fill();
      },
    },
    'Reset all keys',
  );
  return {
    root: h('section', { className: 'keyboard' }, h('h3', {}, 'Keys'), say, list, reset),
    key(e) {
      if (!waiting) return false;
      if (e.repeat) return true;
      const { action, at } = waiting;
      const codes = [...prefs.keys[action]];
      if (e.code === 'Delete' && codes.length > 1 && at < codes.length) codes.splice(at, 1);
      else if (e.code !== 'Escape') {
        const no = refusal(e.code);
        if (no) {
          say.textContent = no;
          return true;
        }
        codes[at] = e.code;
      }
      waiting = null;
      setPref('keys', { ...prefs.keys, [action]: [...new Set(codes)] });
      fill();
      (list.querySelector<HTMLElement>(`[data-at="${action} ${at}"]`) ?? list.querySelector<HTMLElement>(`[data-at="${action} 0"]`))?.focus();
      return true;
    },
  };
}

/** The page last looked at, for the next time. */
let last: Tab | null = null;

/** Settings on the front page. In a room the same thing is the menu, with a page about the room in front. */
export function settings(options: { room?: { story: StoryCard; link: string; leave(): void }; close(): void; tab?: Tab }): Panel {
  const { room, close } = options;
  const keys = keyboard();
  const look = h('div', { className: 'stack' });
  const list = h('dl', { className: 'controls' });
  const seatNote = h('p', { className: 'aside' });
  const follow = () => {
    look.replaceChildren(
      slider(usingTouch() && !usingPad() ? 'Look speed' : 'Mouse speed', usingTouch() && !usingPad() ? 'lookTouch' : 'lookMouse', 0.1, speed),
      slider('Controller speed', 'lookPad', 0.1, speed),
      check('Invert up and down', 'invertY', 'Pulling back looks up.'),
    );
    keys.root.hidden = usingTouch();
    if (room) list.replaceChildren(...controlRows(room.story.id === 'ward'));
    seatNote.textContent = `Opens your own seat on another ${usingTouch() ? 'device' : 'computer'}. Keep it to yourself.`;
  };
  follow();
  const stops = [onInputChange(follow), onPref((name) => name === 'muted' && mute.toggleAttribute('data-off', prefs.muted))];
  const mute = h('div', { className: 'stack' });

  const pages: Partial<Record<Tab, HTMLElement>> = {
    ...(room && {
      room: h(
        'div',
        { className: 'split' },
        list,
        h(
          'div',
          { className: 'seat' },
          h('button', { type: 'button', className: 'quiet', onclick: (e: Event) => copy(room.link, e.currentTarget as HTMLButtonElement) }, 'Copy my rejoin link'),
          seatNote,
          h('button', { type: 'button', className: 'quiet', onclick: () => sheet(howto) }, 'How to play'),
        ),
      ),
    }),
    sound: h(
      'div',
      { className: 'stack' },
      mute,
      check('Sound captions', 'captions', 'Writes sounds that matter on the screen: [a door creaks].'),
    ),
    controls: h('div', { className: 'stack' }, look, keys.root),
    picture: h(
      'div',
      { className: 'stack' },
      graphics(!!room),
      slider('Field of view', 'fov', 1, (v) => `${v}°`),
      check('Show performance', 'stats', 'Frame rate, frame time and other numbers.'),
    ),
    comfort: h(
      'div',
      { className: 'stack' },
      choice('Text size', 'text', SIZES, SIZES.reduce((a, b) => (Math.abs(b[0] - prefs.text) < Math.abs(a[0] - prefs.text) ? b : a))[0], (value) => setPref('text', value)),
      check('Less movement and flashing', 'calm', 'No swaying, shaking or flickering light.'),
    ),
  };
  mute.append(
    slider('Volume', 'volume', 0.05, percent, () => sfx('clue')),
    slider('Music', 'music', 0.05, percent),
    slider('Effects', 'effects', 0.05, percent, () => sfx('clue')),
    check('No sound at all', 'muted'),
  );
  mute.toggleAttribute('data-off', prefs.muted);

  const names = Object.keys(pages) as Tab[];
  let open: Tab = options.tab ?? (last && names.includes(last) ? last : names[0]!);
  const tabs = names.map((name) =>
    h('button', { type: 'button', role: 'tab', id: `tab-${name}`, 'aria-controls': `page-${name}`, onclick: () => show(name) }, TITLES[name]),
  );
  for (const name of names) {
    const page = pages[name]!;
    page.id = `page-${name}`;
    page.classList.add('page');
    for (const [key, value] of [['role', 'tabpanel'], ['aria-labelledby', `tab-${name}`]] as const) page.setAttribute(key, value);
  }
  function show(name: Tab): void {
    last = open = name;
    names.forEach((n, i) => {
      pages[n]!.hidden = n !== name;
      tabs[i]!.setAttribute('aria-selected', String(n === name));
      tabs[i]!.tabIndex = n === name ? 0 : -1;
    });
  }
  show(open);
  const turn = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const to = step ? (names.indexOf(open) + step + names.length) % names.length : { Home: 0, End: names.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    show(names[to]!);
    tabs[to]!.focus();
  };

  let leaving = false;
  const leave: HTMLButtonElement | undefined =
    room &&
    h(
      'button',
      {
        type: 'button',
        className: 'quiet',
        onclick: () => {
          if (leaving) return room.leave();
          leaving = true;
          leave!.textContent = 'Give up my seat and leave';
          leave!.classList.add('warn');
        },
        onblur: () => {
          leaving = false;
          leave!.textContent = 'Leave the room';
          leave!.classList.remove('warn');
        },
      },
      'Leave the room',
    );

  return {
    root: h(
      'section',
      { className: `card settings-card${room ? ' in-room' : ''}`, role: 'dialog', 'aria-label': room ? 'Menu' : 'Settings', tabIndex: -1 },
      h('header', {}, h('h2', {}, room ? 'Menu' : 'Settings'), room && h('p', {}, 'The clock does not stop for this.')),
      h('div', { className: 'tabs', role: 'tablist', 'aria-label': 'Settings', onkeydown: turn }, ...tabs),
      h('div', { className: 'pages' }, ...names.map((name) => pages[name]!)),
      h('div', { className: 'actions' }, h('button', { type: 'button', onclick: close }, room ? 'Back to the room' : 'Done'), leave),
    ),
    key: (e) => keys.key(e),
    dispose: () => stops.forEach((stop) => stop()),
  };
}
