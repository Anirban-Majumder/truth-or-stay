import { means } from '../preferences.ts';
import type { Clue, ClueStyle } from '../shared/protocol.ts';
import { capOf } from './caps.ts';
import { drawing, h } from './dom.ts';
import type { Panel } from './panels.ts';

/** What each kind of find is called, for screen readers and the reading view. */
export const KIND: Record<ClueStyle, string> = {
  note: 'A note',
  news: 'Printed paper',
  ledger: 'A ledger page',
  letter: 'A letter',
  photo: 'A picture',
  report: 'A typed record',
  voice: 'Something said',
  object: 'An object',
  insight: 'A conclusion',
};

// The only pictures in the stories are the circus troupe and the ward's X-ray films.
const troupe = `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#c9b48c"/><stop offset="1" stop-color="#7d6643"/></linearGradient>
<filter id="soft"><feGaussianBlur stdDeviation="0.9"/></filter></defs><rect width="240" height="120" fill="url(#sky)"/>
<g filter="url(#soft)"><path d="M10 74 120 12l110 62v46H10z" fill="#a58b5f"/><path d="M120 12 82 120H54zM120 12l-10 108h22zM120 12l66 108h-26z" fill="#6f5636"/>
<g fill="#2f2215"><circle cx="66" cy="66" r="7"/><path d="M54 120V84q12-12 24 0v36z"/><circle cx="93" cy="58" r="9"/><path d="M76 120V80q17-16 34 0v40z"/>
<circle cx="126" cy="70" r="6"/><path d="M116 120l4-36q6-8 12 0l6 36z"/><circle cx="151" cy="66" r="7"/><path d="M140 120V83q11-10 23 0v37zM142 59h18l-3-13h-12z"/><circle cx="179" cy="72" r="6"/><path d="M170 120V87q9-9 18 0v33z"/></g></g>
<rect width="240" height="120" fill="#3a2508" opacity=".16"/>`;
const film = `<rect width="240" height="120" fill="#0b1719"/><g fill="none" stroke="#b9dfe0" stroke-linecap="round" opacity=".75">
<path d="M120 4v112" stroke-width="11" stroke-dasharray="7 4" opacity=".7"/>${[0, 1, 2, 3, 4, 5]
  .map((i) => `<path d="M114 ${14 + i * 15}q${-46 - i * 3} ${-6} ${-52 - i * 3} 26M126 ${14 + i * 15}q${46 + i * 3} ${-6} ${52 + i * 3} 26" stroke-width="${5 - i * 0.35}" opacity="${0.85 - i * 0.07}"/>`)
  .join('')}</g><rect x="6" y="6" width="58" height="14" fill="#dfeeee" opacity=".7"/>`;

/** A clue as the thing it is, at reading size. */
export function clueFace(clue: Clue): HTMLElement {
  const picture = clue.style === 'photo' && drawing('0 0 240 120', document.body.dataset.story === 'ward' ? film : troupe, 'picture');
  return h('article', { className: `paper ${clue.style}` }, picture, h('h3', {}, clue.title), h('p', {}, clue.text));
}

/** A find, held up to the light. */
export function reader(clue: Clue, more: number, close: () => void): Panel {
  return {
    root: h(
      'section',
      { className: 'reader', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${KIND[clue.style]}: ${clue.title}`, tabIndex: -1 },
      clueFace(clue),
      h(
        'div',
        { className: 'reader-foot' },
        h('button', { type: 'button', onclick: close }, capOf('use'), 'Pin it to the board'),
        more > 0 && h('p', {}, `${more} more to read`),
      ),
    ),
    key(e) {
      if (!means(e.code, 'use') && e.key !== 'Enter' && e.key !== ' ') return false;
      if (!e.repeat) close();
      return true;
    },
  };
}
