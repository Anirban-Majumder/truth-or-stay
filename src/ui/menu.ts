import type { PlayerInfo, StoryCard, StoryId } from '../shared/protocol.ts';
import { Chat, type Line } from './chat.ts';
import { credits } from './credits.ts';
import { copy, dot, drawing, h } from './dom.ts';
import { howto } from './howto.ts';
import { logo, opening } from './opening.ts';
import { past, tell } from './record.ts';
import { settings } from './settings.ts';
import { sheet } from './sheet.ts';
import './viewport.ts';

/** What the front page says about each room. The full synopsis comes from the server in the lobby. */
export const ROOMS = {
  circus: { title: 'The Last Act', pitch: 'Closing night at the circus.', more: 'The ringmaster has vanished, and so have the takings. You are the suspects.', minutes: 45 },
  ward: { title: 'Ward Nine', pitch: 'The sanatorium burned down in 1962.', more: 'One ward did not. The beds are made, and the night nurse is still on duty.', minutes: 50 },
} as const;

// An empty ring, a spotlight, and the hat of the man who should be in it.
const posterArt = `<path d="M0 0h420v190H0z" fill="#7d1713"/>
<g fill="#a0221d">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M210 -60 ${i * 70 - 35} 190h35z"/>`).join('')}</g>
<path d="M210 -6 96 168h228z" fill="#f3d27a" opacity=".9"/><path d="M210 -6 138 168h144z" fill="#fbe9b4"/>
<ellipse cx="210" cy="166" rx="150" ry="20" fill="#f3d27a"/><path d="M0 176q210-26 420 0v30H0z" fill="#3b1210"/>
<path d="M0 176q210-26 420 0" fill="none" stroke="#eea51f" stroke-width="5"/>
<g fill="#221b14"><ellipse cx="210" cy="158" rx="40" ry="7"/><path d="M186 156l-5-46q29-9 58 0l-5 46q-24 6-48 0z"/></g><path d="M185 143q25 7 50 0l1-9q-26 6-52 0z" fill="#a0221d"/>
<path d="M262 160l58-9" stroke="#221b14" stroke-width="4" stroke-linecap="round"/><path d="M262 160l9-1.500" stroke="#fff3cf" stroke-width="4" stroke-linecap="round"/>`;

/** Only shown on a phone held upright. */
const turnNote = () => h('p', { className: 'turn-note' }, h('i', { 'aria-hidden': 'true' }), 'The rooms are wide. Turn your phone on its side to play.');

export function menu(options: {
  code: string;
  error: string;
  /** A way on from the error. */
  remedy?: { label: string; run(): void } | undefined;
  create(story: StoryId, name: string): void;
  join(code: string, name: string): void;
}): HTMLElement {
  const invited = !!options.code;
  const name = h('input', { id: 'name', type: 'text', maxLength: 18, placeholder: 'Your name', autocomplete: 'nickname', enterKeyHint: invited ? 'go' : 'next', value: localStorage.getItem('mr:name') ?? '' });
  const code = h('input', { id: 'code', type: 'text', maxLength: 5, placeholder: 'ABCDE', value: options.code, autocomplete: 'off', autocapitalize: 'characters', enterKeyHint: 'go', spellcheck: false });
  /** The name, or null after pointing out that there is none. */
  const named = (): string | null => {
    const value = name.value.trim();
    if (!value) {
      name.setAttribute('aria-invalid', 'true');
      nameLabel.textContent = 'First, what are you called?';
      name.focus();
      return null;
    }
    localStorage.setItem('mr:name', value);
    return value;
  };
  const open = (story: StoryId) => () => {
    const who = named();
    if (who) options.create(story, who);
  };
  const nameLabel = h('span', {}, 'You are');
  const history = { circus: tell(past('circus')), ward: tell(past('ward')) };
  const link = (text: string, run: () => void) => h('button', { type: 'button', className: 'link', onclick: run }, text);

  const poster = h(
    'article',
    { className: 'poster' },
    h('p', { className: 'house' }, 'Marigold Circus'),
    h('h2', {}, ROOMS.circus.title),
    drawing('0 0 420 190', posterArt),
    h('p', { className: 'pitch' }, ROOMS.circus.pitch, h('span', { className: 'rest' }, ` ${ROOMS.circus.more}`)),
    h('p', { className: 'terms' }, h('b', {}, `${ROOMS.circus.minutes} minutes`), h('span', {}, '1 to 6 players'), h('span', {}, history.circus ? 'A fair puzzle.' : 'A fair puzzle. Start here.'), h('span', {}, 'Best played with sound.')),
    history.circus && h('p', { className: 'history' }, history.circus),
    h('button', { type: 'button', 'aria-label': `Open this room: ${ROOMS.circus.title}`, onclick: open('circus') }, 'Open this room'),
  );
  const chart = h(
    'article',
    { className: 'chart' },
    h('p', { className: 'house' }, "St Orsola's Sanatorium"),
    h('h2', {}, ROOMS.ward.title),
    h('p', { className: 'pitch' }, ROOMS.ward.pitch, h('span', { className: 'rest' }, ` ${ROOMS.ward.more}`)),
    h(
      'dl',
      {},
      ...[
        ['Length of stay', `${ROOMS.ward.minutes} minutes`],
        ['Visitors', '1 to 6 players'],
        ['Condition', 'Harder, and frightening'],
        ['Advice', 'Best played with sound'],
        ...(history.ward ? [['History', history.ward]] : []),
      ].flatMap(([k, v]) => [h('dt', {}, k!), h('dd', {}, v!)]),
    ),
    h('button', { type: 'button', 'aria-label': `Open this room: ${ROOMS.ward.title}`, onclick: open('ward') }, 'Open this room'),
  );

  // Who reaches for the ward puts the lights out.
  const sign = logo();
  chart.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && sign.fail(true));
  chart.addEventListener('pointerleave', () => sign.fail(false));
  const front = h(
    'main',
    { className: `screen front${invited ? ' invited' : ''}` },
    turnNote(),
    h(
      'header',
      {},
      h('div', { className: 'brand' }, sign.root, h('p', { className: 'lede' }, 'Search a locked room with your friends and prove what really happened there. Or stay.')),
      h(
        'nav',
        { className: 'more', 'aria-label': 'About the game' },
        link('How to play', () => sheet(howto)),
        link('Settings', () => sheet((close) => settings({ close }))),
        link('Credits', () => sheet(credits)),
      ),
      h(
        'form',
        {
          className: 'join',
          onsubmit: (e: Event) => {
            e.preventDefault();
            const who = named();
            if (!who) return;
            if (code.value.trim()) options.join(code.value.trim().toUpperCase(), who);
            else code.focus();
          },
        },
        h('label', { className: 'field' }, nameLabel, name),
        h('label', { className: 'field short' }, h('span', {}, invited ? 'Invited to' : 'Room code'), code),
        h('button', { type: 'submit', className: invited ? '' : 'quiet' }, 'Join a friend'),
      ),
    ),
    options.error &&
      h(
        'p',
        { className: 'error', role: 'alert' },
        options.error,
        options.remedy && ' ',
        options.remedy && h('button', { type: 'button', onclick: options.remedy.run }, options.remedy.label),
      ),
    h('div', { className: 'rooms' }, poster, chart),
  );
  if (!options.error) opening(front, sign);
  return front;
}

export type Lobby = { root: HTMLElement; chat: Chat; setPlayers(players: PlayerInfo[]): void; setOffline(offline: boolean): void };

export function lobby(options: {
  code: string;
  story: StoryCard;
  self: string;
  history: Line[];
  start(): void;
  leave(): void;
  say(text: string): void;
}): Lobby {
  const { code, story, self } = options;
  const link = `${location.origin}${location.pathname}?room=${code}`;
  const roster = h('ul', { className: 'roster', 'aria-label': 'Players' });
  const actions = h('div', { className: 'actions' });
  const chat = new Chat(options.say, options.history, false);
  const start = h('button', { type: 'button', className: 'big', onclick: () => options.start() }, `Start the ${story.minutes} minutes`);
  const waiting = h('p', {});
  const lost = h('p', { role: 'alert', hidden: true }, 'Connection lost. Finding the way back.');
  actions.append(lost, start, waiting, h('button', { type: 'button', className: 'quiet', onclick: () => options.leave() }, 'Leave'));
  return {
    chat,
    setOffline(offline) {
      lost.hidden = !offline;
      start.disabled = offline;
    },
    root: h(
      'main',
      { className: 'screen lobby' },
      turnNote(),
      h('div', { className: 'about-room' }, h('h1', {}, story.title), h('p', { className: 'synopsis' }, story.synopsis), actions),
      h(
        'div',
        { className: 'gathering' },
        h(
          'section',
          { className: 'pass' },
          h('p', {}, 'Friends join with this code until the clock starts'),
          h('p', { className: 'code' }, code),
          h('button', { type: 'button', onclick: (e: Event) => copy(link, e.currentTarget as HTMLButtonElement) }, 'Copy invite link'),
        ),
        roster,
        chat.root,
      ),
    ),
    setPlayers(players) {
      const host = players.find((p) => p.host);
      start.hidden = host?.id !== self;
      waiting.hidden = !start.hidden;
      waiting.textContent = `Waiting for ${host?.name ?? 'the host'} to start.`;
      roster.replaceChildren(
        ...players.map((p) =>
          h('li', { className: p.online ? '' : 'away' }, dot(p.color), p.name, p.id === self && h('small', {}, 'you'), p.host && h('small', {}, 'starts the game'), !p.online && h('small', {}, 'away')),
        ),
      );
    },
  };
}
