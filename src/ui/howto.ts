import { drawing, h } from './dom.ts';
import type { Panel } from './panels.ts';

// Drawn like the poster on the front page: flat colours, no outlines.
const RED = '#a0221d';
const DARK = '#7d1713';
const INK = '#221b14';
const GOLD = '#eea51f';
const SAND = '#f3d27a';
const CARD = '#fff6de';
const WOOD = '#4d3a26';

const lines = (x: number, y: number, width: number, n = 3) => Array.from({ length: n }, (_, i) => `<path d="M${x} ${y + i * 6}h${i === n - 1 ? width * 0.6 : width}" stroke="#b9a77d" stroke-width="2"/>`).join('');
const card = (x: number, y: number, turn = 0, w = 34, height = 40) =>
  `<g transform="rotate(${turn} ${x + w / 2} ${y})"><path d="M${x} ${y}h${w}v${height}h-${w}z" fill="${CARD}"/>${lines(x + 6, y + 14, w - 12)}<circle cx="${x + w / 2}" cy="${y + 4}" r="3.500" fill="${RED}"/></g>`;
const person = (x: number, floor: number, colour: string, size = 1) =>
  `<g transform="translate(${x} ${floor}) scale(${size})" fill="${colour}"><circle cx="0" cy="-37" r="7.500"/><path d="M-11 0l2-22q9-10 18 0l2 22z"/></g>`;
const back = (colour: string) => `<path d="M0 0h200v100H0z" fill="${colour}"/>`;

const STEPS: [title: string, text: string, art: string][] = [
  [
    'Look closely',
    'Open things, crawl under them, climb on top. What matters is not always at eye level.',
    `${back(INK)}<path d="M0 82h200v18H0z" fill="#3b2a1c"/><path d="M14 58 150 34v52H60z" fill="${SAND}" opacity=".9"/><path d="M8 52l18-3v15l-18-3z" fill="${GOLD}"/>
<path d="M66 26h112v8H66z" fill="${RED}"/><path d="M66 34h112l-5 12q-6 6-12 0-6 6-12 0-6 6-12 0-6 6-12 0-6 6-12 0-6 6-12 0-6 6-12 0-6 6-12 0z" fill="${DARK}"/><path d="M72 40h6v46h-6zM166 40h6v46h-6z" fill="${WOOD}"/>
<path d="M112 74l28-3 4 12-30 3z" fill="${CARD}"/><path d="M117 78l20-2M118 82l13-1" stroke="#b9a77d" stroke-width="2"/>`,
  ],
  [
    'Share what you find',
    'A clue that one of you finds is there for all, on the evidence board. So is everything you carry.',
    `${back('#b98a54')}<path d="M0 0h200v100H0z" fill="none" stroke="${WOOD}" stroke-width="10"/>${card(24, 22, -5)}${card(66, 30, 3)}${card(108, 20, -2)}<g transform="translate(8 6)">${card(144, 38, 9)}</g>
<path d="M186 108q-22-8-22-28 0-8 6-9 5 0 6 8l2 6 26-2v25z" fill="${RED}"/>`,
  ],
  [
    'Tie strings',
    'Two clues that explain each other can be tied together. If the string holds, you have learned something new.',
    `${back('#b98a54')}<path d="M0 0h200v100H0z" fill="none" stroke="${WOOD}" stroke-width="10"/>${card(22, 24, -6, 38, 46)}${card(140, 24, 6, 38, 46)}<path d="M41 28q59 34 118 0" fill="none" stroke="${RED}" stroke-width="3"/>
<g transform="rotate(-2 100 45)"><path d="M78 48h44v36H78z" fill="${CARD}"/><path d="M85 60h30M85 67h30M85 74h18" stroke="${RED}" stroke-width="2.500"/></g><circle cx="100" cy="45" r="4" fill="${RED}"/>`,
  ],
  [
    'Prove it',
    'A lock wants the answer and the clues behind it. Right without a reason costs nothing. Wrong jams the lock and costs you all 30 seconds.',
    `${back(DARK)}<path d="M0 0h200v100H0z" fill="${RED}" opacity=".5"/><path d="M56 44V32q0-20 20-20t20 20v12" fill="none" stroke="#d9d2bf" stroke-width="8"/><path d="M44 42h64v46H44z" fill="${GOLD}"/><circle cx="76" cy="60" r="6" fill="${INK}"/><path d="M73 62h6l3 15H70z" fill="${INK}"/>
${card(130, 30, 7, 40, 50)}<path d="M126 60h-12m5-6-6 6 6 6" fill="none" stroke="${CARD}" stroke-width="3.500"/>`,
  ],
  [
    'Stuck? Ask',
    'Somebody in every room knows more than they say. Talk to them again when you have found something, or ask what to do now.',
    `${back(INK)}<path d="M20 100 52 0h52l32 100z" fill="${SAND}" opacity=".28"/>${person(60, 94, GOLD, 1.35)}${person(156, 94, '#3fa7d6', 1.1)}
<path d="M84 14h58q6 0 6 6v20q0 6-6 6h-48l-12 10 3-10q-7 0-7-6V20q0-6 6-6z" fill="${CARD}"/><path d="M90 24h46M90 31h46M90 38h26" stroke="#b9a77d" stroke-width="2.500"/>`,
  ],
  [
    'Get out together',
    'One clock runs for everybody. Dropped out? Open the same link again: your seat, your notes and your place are kept.',
    `${back(DARK)}<path d="M74 10h52v78H74z" fill="#fbe9b4"/><path d="M74 88h52l34 12H40z" fill="${SAND}"/><path d="M126 10l22 9v77l-22-8z" fill="${WOOD}"/><circle cx="143" cy="56" r="2.500" fill="${GOLD}"/>
${person(84, 92, '#d1495b', 0.9)}${person(101, 88, GOLD, 0.8)}${person(117, 93, '#3fa7d6', 0.9)}
<circle cx="32" cy="32" r="17" fill="${CARD}"/><circle cx="32" cy="32" r="17" fill="none" stroke="${GOLD}" stroke-width="4"/><path d="M32 21v11l7 5" fill="none" stroke="${INK}" stroke-width="3"/>`,
  ],
];

/** The rules in six pictures. Nothing here comes from a particular room. */
export function howto(close: () => void): Panel {
  return {
    root: h(
      'section',
      { className: 'card programme howto', role: 'dialog', 'aria-label': 'How to play', tabIndex: -1 },
      h(
        'div',
        { className: 'body', tabIndex: 0, role: 'group', 'aria-label': 'The rules' },
        h('h2', {}, 'How to play'),
        h('ol', {}, ...STEPS.map(([title, text, art]) => h('li', {}, drawing('0 0 200 100', art), h('h3', {}, title), h('p', {}, text)))),
      ),
      h('div', { className: 'actions' }, h('button', { type: 'button', onclick: close }, 'Got it')),
    ),
  };
}
