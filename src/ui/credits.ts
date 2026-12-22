import { CREDITS } from './credits-data.ts';
import { h } from './dom.ts';
import type { Panel } from './panels.ts';

const out = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

export function credits(close: () => void): Panel {
  return {
    root: h(
      'section',
      { className: 'card programme credits', role: 'dialog', 'aria-label': 'Credits', tabIndex: -1 },
      h(
        'div',
        { className: 'body', tabIndex: 0, role: 'group', 'aria-label': 'Credits and privacy' },
        h('h2', {}, 'Credits'),
        h('p', {}, 'The stories, puzzles and rooms were made for this game. It also stands on the generous work of others:'),
        h(
          'div',
          { className: 'cast' },
          ...CREDITS.map(({ title, items }) =>
            h('section', {}, h('h3', {}, title), h('ul', {}, ...items.map(({ what, who, licence, link }) => h('li', {}, out(link, what), h('span', {}, who), h('small', {}, licence))))),
          ),
        ),
        h('p', {}, out('/licences.txt', 'Read the licences in full')),
        h('h2', {}, 'Your privacy'),
        h('p', {}, 'No accounts, no tracking, no advertising.'),
        h(
          'ul',
          { className: 'plain' },
          h('li', {}, 'The name you type, the chat and your notes go to the server that runs the game, because your team plays there. It deletes a room half an hour after the game has ended, or after the last player has left a room that never started.'),
          h('li', {}, 'When the game itself is updated, a safety copy of the rooms open at that moment stays on the server until the next update.'),
          h('li', {}, 'To keep out troublemakers, the server remembers the internet address you come from for a short while. It is not written down with your game.'),
          h('li', {}, 'Your settings, your seat and your record are kept in this browser. Clearing its data for this site removes them.'),
        ),
      ),
      h('div', { className: 'actions' }, h('button', { type: 'button', onclick: close }, 'Close')),
    ),
  };
}
