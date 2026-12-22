import { getVolume, isMuted, setVolume, sfx, toggleMute } from '../audio.ts';
import type { Ending, StoryCard } from '../shared/protocol.ts';
import { controls as rows, onInputChange, usingTouch } from '../touch.ts';
import { copy, dot, h, plural } from './dom.ts';
import type { Panel } from './panels.ts';

/** The keys, or the buttons and gestures. Follows the player who changes from one to the other. */
function controls(story: StoryCard): HTMLElement {
  const list = h('dl', { className: 'controls' });
  const fill = () =>
    list.replaceChildren(...rows(story.id === 'ward').flatMap(([names, does]) => [h('dt', {}, ...names.map((k) => h('kbd', { className: 'keep' }, k))), h('dd', {}, does)]));
  fill();
  const stop = onInputChange(() => (list.isConnected ? fill() : stop()));
  return list;
}

/** While the room is being built. */
export function loading(title: string, step: string): { root: HTMLElement; step(text: string): void } {
  const line = h('p', { role: 'status' }, step);
  return {
    root: h('main', { className: 'screen wait' }, title && h('h1', {}, title), h('div', { className: 'bulbs', 'aria-hidden': 'true' }, ...Array.from({ length: 7 }, () => h('i'))), line),
    step: (text) => void (line.textContent = text),
  };
}

/** The first thing seen inside a room: the synopsis and nothing more. */
export function intro(story: StoryCard, begin: () => void): Panel {
  return {
    root: h(
      'section',
      { className: 'card intro', role: 'dialog', 'aria-label': story.title, tabIndex: -1 },
      h('div', {}, h('h2', {}, story.title), h('p', { className: 'synopsis' }, story.synopsis)),
      h('div', {}, controls(story)),
      h('div', { className: 'actions' }, h('button', { type: 'button', className: 'big', onclick: begin }, 'Look around'), h('p', {}, `The clock is running. You have ${story.minutes} minutes.`)),
    ),
    key(e) {
      if (e.key !== 'Enter') return false;
      begin();
      return true;
    },
  };
}

export type Quality = 'low' | 'medium' | 'high';
const QUALITIES: Record<Quality, string> = {
  low: 'No shadows or glow. For old or hot machines.',
  medium: 'Shadows and a soft glow. Suits most laptops.',
  high: 'Everything, sharper. Needs a real graphics card.',
};

export function pause(options: {
  story: StoryCard;
  link: string;
  quality: Quality;
  sensitivity: number;
  setSensitivity(value: number): void;
  setQuality(value: Quality): void;
  /** Whether the performance numbers are on the screen. */
  stats: boolean;
  setStats(on: boolean): void;
  resume(): void;
  leave(): void;
}): Panel {
  const slider = (label: string, value: number, [min, max, step]: [number, number, number], says: (v: number) => string, change: (v: number) => void, end?: () => void) => {
    const shown = h('output', {}, says(value));
    const input = h('input', {
      type: 'range',
      min: String(min),
      max: String(max),
      step: String(step),
      value: String(value),
      oninput: () => {
        shown.textContent = says(Number(input.value));
        change(Number(input.value));
      },
      ...(end && { onchange: end }),
    });
    return h('label', { className: 'slider' }, h('span', {}, label), input, shown);
  };
  const apply = h('button', { type: 'button', hidden: true, onclick: () => options.setQuality(chosen) }, 'Apply and reload');
  const says = h('p', { className: 'aside' }, QUALITIES[options.quality]);
  let chosen = options.quality;
  let leaving = false;
  const leave = h(
    'button',
    {
      type: 'button',
      className: 'quiet',
      onclick: () => {
        if (leaving) return options.leave();
        leaving = true;
        leave.textContent = 'Give up my seat and leave';
        leave.classList.add('warn');
      },
    },
    'Leave the room',
  );
  return {
    root: h(
      'section',
      { className: 'card pause', role: 'dialog', 'aria-label': 'Menu', tabIndex: -1 },
      h('header', {}, h('h2', {}, 'Menu'), h('p', {}, 'The clock does not stop for this.')),
      h(
        'div',
        { className: 'settings' },
        slider('Volume', getVolume(), [0, 1, 0.05], (v) => `${Math.round(v * 100)}%`, setVolume, () => sfx('clue')),
        h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: isMuted(), onchange: () => toggleMute() }), 'No sound at all'),
        slider(usingTouch() ? 'Look speed' : 'Mouse speed', options.sensitivity, [0.3, 2.5, 0.1], (v) => v.toFixed(1), options.setSensitivity),
        h(
          'fieldset',
          { className: 'graphics' },
          h('legend', {}, 'Graphics'),
          h(
            'div',
            {},
            ...(Object.keys(QUALITIES) as Quality[]).map((q) =>
              h(
                'label',
                {},
                h('input', {
                  type: 'radio',
                  name: 'quality',
                  checked: q === options.quality,
                  onchange: () => {
                    chosen = q;
                    says.textContent = QUALITIES[q];
                    apply.hidden = q === options.quality;
                  },
                }),
                h('span', {}, `${q[0]!.toUpperCase()}${q.slice(1)}`),
              ),
            ),
          ),
          says,
          apply,
          h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: options.stats, onchange: (e: Event) => options.setStats((e.currentTarget as HTMLInputElement).checked) }), 'Show performance (FPS, frame time)'),
        ),
        h(
          'div',
          { className: 'seat' },
          h('button', { type: 'button', className: 'quiet', onclick: (e: Event) => copy(options.link, e.currentTarget as HTMLButtonElement) }, 'Copy my rejoin link'),
          h('p', { className: 'aside' }, `Opens your own seat on another ${usingTouch() ? 'device' : 'computer'}. Keep it to yourself.`),
        ),
      ),
      controls(options.story),
      h('div', { className: 'actions' }, h('button', { type: 'button', onclick: options.resume }, 'Back to the room'), leave),
    ),
  };
}

/** The last screen. The paragraphs come one at a time; a click or a key brings them all. */
export function ending(end: Ending, leave: () => void): HTMLElement {
  const { seconds, clues, of, wrong } = end.stats;
  const beat = 2.4;
  const late = (element: HTMLElement, i: number) => {
    element.style.animationDelay = `${0.9 + i * beat}s`;
    element.classList.add('late');
    return element;
  };
  const didWhat = ({ clues, threads }: Ending['deeds'][number]) => {
    const parts = [clues && `found ${plural(clues, 'clue')}`, threads && `tied ${plural(threads, 'string')} that held`].filter(Boolean);
    return parts.length ? parts.join(' and ') : 'kept a lookout';
  };
  const root = h(
    'main',
    { className: `screen ending ${end.won ? 'won' : 'lost'}` },
    h('h1', {}, end.title),
    h('div', { className: 'tale' }, ...end.paragraphs.map((text, i) => late(h('p', {}, text), i))),
    late(
      h(
        'footer',
        {},
        h('ul', { className: 'deeds' }, ...end.deeds.map((d) => h('li', {}, dot(d.color), h('span', {}, h('b', {}, d.name), ` ${didWhat(d)}`)))),
        h(
          'p',
          {},
          `${end.won ? 'Out in' : 'Shut in for'} ${Math.floor(seconds / 60)} min ${seconds % 60} s, with ${clues} of ${of} clues and ${wrong ? plural(wrong, 'wrong answer') : 'no wrong answers'}.`,
        ),
        h('button', { type: 'button', className: 'big', onclick: leave }, 'Play again'),
      ),
      end.paragraphs.length,
    ),
    h('p', { className: 'skip' }, usingTouch() ? 'Tap to read it all at once' : 'Click or press Space to read it all at once'),
  );
  const all = () => root.classList.add('all');
  setTimeout(all, (0.9 + end.paragraphs.length * beat + 1.4) * 1000);
  root.addEventListener('click', all);
  const key = (e: KeyboardEvent) => {
    if (!root.isConnected) return removeEventListener('keydown', key);
    if ((e.key !== ' ' && e.key !== 'Enter') || root.classList.contains('all')) return;
    e.preventDefault();
    all();
  };
  addEventListener('keydown', key);
  return root;
}
