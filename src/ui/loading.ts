import type { StoryId } from '../shared/protocol.ts';
import { how, usingTouch } from '../touch.ts';
import { drawing, h } from './dom.ts';

/** How far a room is. `creep`: a long step that cannot say how far it is, so the bar moves on slowly by itself. */
export type Progress = { step: string; done: number; creep?: boolean };

const HINTS: (() => string)[] = [
  () => 'What one of you finds, all of you have. It is on the evidence board.',
  () => `Some things are only seen from below. ${how('crouch')} to get down.`,
  () => 'Read every paper twice. A name, a date or an hour can matter later.',
  () => 'Two clues that explain each other can be tied with a string.',
  () => 'A wrong answer costs time. A right one without a reason does not.',
  () => 'Say out loud what you see. Your friends may be holding the other half.',
  () => 'Stuck? Ask the people in the room again. They notice what you have found.',
  () => `${how('menu')} for sound, text size and ${usingTouch() ? 'look speed' : 'keys'}.`,
];

const ART: Record<StoryId, string> = {
  // The big top from outside, with its lamps on.
  circus: `<path d="M20 118 38 66q62-20 82-58 20 38 82 58l18 52z" fill="#7d1713"/><path d="M120 8q-8 40-30 54l-10 56h22l6-54q8-14 12-56zm0 0q8 40 30 54l10 56h-22l-6-54q-8-14-12-56zM38 66q18-5 28-10L50 118H20zm164 0q-18-5-28-10l16 62h30z" fill="#a0221d"/>
<path d="M104 118q2-30 16-38 14 8 16 38z" fill="#fbe9b4"/><path d="M120 8V0l16 4-16 5" fill="#eea51f"/><path d="M38 66q82 22 164 0" fill="none" stroke="#eea51f" stroke-width="3"/>
<g fill="#fff3cf">${[44, 63, 82, 101, 120, 139, 158, 177, 196].map((x) => `<circle cx="${x}" cy="${(77 - ((x - 120) / 82) ** 2 * 10).toFixed(1)}" r="3"/>`).join('')}</g><path d="M0 118h240v3H0z" fill="#eea51f"/>`,
  // A corridor with one lamp left on, and a bed at the end of it.
  ward: `<path d="M0 0h240v120H0z" fill="#0c1614"/><path d="M0 0h240L156 38H84zM0 120h240l-84-38H84z" fill="#14241f"/><path d="M0 0l84 38v44L0 120zM240 0l-84 38v44l84 38z" fill="#1b302a"/><path d="M84 38h72v44H84z" fill="#29473e"/>
<path d="M120 16 62 120h116z" fill="#9ccdb4" opacity=".2"/><path d="M120 0v12" stroke="#7d8886" stroke-width="2"/><path d="M110 18q10-12 20 0z" fill="#dfe6e4"/><path d="M114 18h12q-6 7-12 0z" fill="#f4fff6"/>
<path d="M22 22l24 9v72l-24 12zM218 22l-24 9v72l24 12z" fill="#0c1614"/><path d="M100 58h3v24h-3zM137 64h3v18h-3z" fill="#d3d8c8"/><path d="M100 68h40v7h-40z" fill="#d3d8c8"/><path d="M103 63h11v6h-11z" fill="#f4fff6"/>`,
};

export type Loading = { root: HTMLElement; show(progress: Progress): void };

/** While a room is being built. Without a story it is only a line, for the moment of finding out which room it is. */
export function loading(title: string, first: Progress, story?: StoryId): Loading {
  const line = h('p', { className: 'now', role: 'status' });
  if (!story) {
    line.textContent = first.step;
    return {
      root: h('main', { className: 'screen wait' }, title && h('h1', {}, title), h('div', { className: 'bulbs', 'aria-hidden': 'true' }, ...Array.from({ length: 7 }, () => h('i'))), line),
      show: ({ step }) => void (line.textContent = step),
    };
  }
  const fill = h('i');
  const bar = h('div', { className: 'progress', role: 'progressbar', 'aria-label': 'Loading', 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill);
  const hint = h('p', { className: 'hint-line' });
  let next = Math.floor(Math.random() * HINTS.length);
  const turn = () => {
    hint.textContent = HINTS[next++ % HINTS.length]!();
    hint.classList.remove('fresh');
    void hint.offsetWidth;
    hint.classList.add('fresh');
  };
  turn();
  const root = h('main', { className: 'screen wait build' }, h('h1', {}, title), drawing('0 0 240 121', ART[story], 'scene'), bar, line, hint);
  const timer = setInterval(() => (root.isConnected ? turn() : clearInterval(timer)), 7000);
  let slow = 0;
  const show = ({ step, done, creep }: Progress) => {
    if (creep) slow ||= window.setTimeout(() => (line.textContent = 'Still at it. A slower machine can need a minute for this.'), 25_000);
    if (line.textContent !== step) line.textContent = step;
    // The browser moves a transform by itself, also while the page is busy.
    fill.classList.toggle('creep', !!creep);
    fill.style.transform = `scaleX(${creep ? 0.97 : done})`;
    if (creep) bar.removeAttribute('aria-valuenow');
    else bar.setAttribute('aria-valuenow', String(Math.round(done * 100)));
  };
  // Starts where the work already is, instead of running up to it.
  fill.style.transform = `scaleX(${first.done})`;
  line.textContent = first.step;
  requestAnimationFrame(() => requestAnimationFrame(() => first.creep && show(first)));
  return { root, show };
}
