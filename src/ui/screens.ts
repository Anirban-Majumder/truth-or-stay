import type { Ending, StoryCard, StoryId } from '../shared/protocol.ts';
import { controls as rows, onInputChange, usingTouch } from '../touch.ts';
import { copy, dot, h, plural } from './dom.ts';
import type { Panel } from './panels.ts';
import { minutes } from './record.ts';

/** The rows of a list of controls, for the hands that play right now. */
export const controlRows = (ward: boolean): HTMLElement[] =>
  rows(ward).flatMap(([names, does]) => [h('dt', {}, ...names.map((k) => h('kbd', { className: 'keep' }, k))), h('dd', {}, does)]);

/** The keys, or the buttons and gestures. Follows the player who changes from one to the other. */
function controls(story: StoryCard): HTMLElement {
  const list = h('dl', { className: 'controls' });
  const fill = () => list.replaceChildren(...controlRows(story.id === 'ward'));
  fill();
  const stop = onInputChange(() => (list.isConnected ? fill() : stop()));
  return list;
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

export type Outcome = {
  story: StoryId;
  title: string;
  /** Seconds left on the clock. Unknown after a reload of the last screen. */
  left?: number;
  insights: number;
  other: { id: StoryId; title: string };
};

/** The last screen. The paragraphs come one at a time; a click or a key brings them all. */
export function ending(end: Ending, outcome: Outcome, actions: { play(story: StoryId): void; leave(): void }): HTMLElement {
  const { seconds, clues, of, wrong } = end.stats;
  const { story, title, left, insights, other } = outcome;
  const facts: [string, string][] = [
    [end.won ? 'Out in' : 'Shut in for', minutes(seconds)],
    ...(end.won && left !== undefined ? [['Time left', minutes(left)] as [string, string]] : []),
    ['Clues found', `${clues} of ${of}`],
    ['Strings that held', String(insights)],
    ['Wrong answers', wrong ? String(wrong) : 'None'],
  ];
  // Counts only: friends who have not played yet may read this.
  const result = [
    `Truth or Stay: ${title}`,
    end.won ? `Escaped in ${minutes(seconds)}${left === undefined ? '' : `, with ${minutes(left)} left`}.` : 'The clock ran out.',
    `${clues} of ${of} clues, ${plural(insights, 'string')} that held, ${wrong ? plural(wrong, 'wrong answer') : 'no wrong answers'}.`,
  ].join('\n');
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
        h('dl', { className: 'facts' }, ...facts.map(([what, how]) => h('div', {}, h('dt', {}, what), h('dd', {}, how)))),
        h('ul', { className: 'deeds' }, ...end.deeds.map((d) => h('li', {}, dot(d.color), h('span', {}, h('b', {}, d.name), ` ${didWhat(d)}`)))),
        h(
          'div',
          { className: 'actions' },
          !end.won && h('button', { type: 'button', className: 'big', onclick: () => actions.play(story) }, 'Try again'),
          h('button', { type: 'button', className: end.won ? 'big' : 'quiet', onclick: () => actions.play(other.id) }, `Play ${other.title}`),
          h('button', { type: 'button', className: 'quiet', onclick: (e: Event) => copy(result, e.currentTarget as HTMLButtonElement, 'text') }, 'Copy result'),
          h('button', { type: 'button', className: 'quiet', onclick: actions.leave }, 'Front page'),
        ),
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
