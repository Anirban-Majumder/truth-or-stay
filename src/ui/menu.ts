import type { PlayerInfo, StoryCard, StoryId } from '../shared/protocol.ts';
import { Chat, type Line } from './chat.ts';
import { copy, dot, drawing, h } from './dom.ts';

/** What the front page says about each room. The full synopsis comes from the server in the lobby. */
const ROOMS = {
  circus: { title: 'The Last Act', pitch: 'Closing night at the circus. The ringmaster has vanished, and so have the takings. You are the suspects.', minutes: 45 },
  ward: { title: 'Ward Nine', pitch: 'The sanatorium burned down in 1962. One ward did not. The beds are made, and the night nurse is still on duty.', minutes: 50 },
} as const;

// An empty ring, a spotlight, and the hat of the man who should be in it.
const posterArt = `<path d="M0 0h420v190H0z" fill="#7d1713"/>
<g fill="#a0221d">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M210 -60 ${i * 70 - 35} 190h35z"/>`).join('')}</g>
<path d="M210 -6 96 168h228z" fill="#f3d27a" opacity=".9"/><path d="M210 -6 138 168h144z" fill="#fbe9b4"/>
<ellipse cx="210" cy="166" rx="150" ry="20" fill="#f3d27a"/><path d="M0 176q210-26 420 0v30H0z" fill="#3b1210"/>
<path d="M0 176q210-26 420 0" fill="none" stroke="#eea51f" stroke-width="5"/>
<g fill="#221b14"><ellipse cx="210" cy="158" rx="40" ry="7"/><path d="M186 156l-5-46q29-9 58 0l-5 46q-24 6-48 0z"/></g><path d="M185 143q25 7 50 0l1-9q-26 6-52 0z" fill="#a0221d"/>
<path d="M262 160l58-9" stroke="#221b14" stroke-width="4" stroke-linecap="round"/><path d="M262 160l9-1.500" stroke="#fff3cf" stroke-width="4" stroke-linecap="round"/>`;

/** Phones and tablets can look, but not walk. */
const touchOnly = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

export function menu(options: {
  code: string;
  error: string;
  /** Offered when this browser holds a seat that is open somewhere else. */
  reclaim?(): void;
  create(story: StoryId, name: string): void;
  join(code: string, name: string): void;
}): HTMLElement {
  const name = h('input', { id: 'name', type: 'text', maxLength: 18, placeholder: 'Your name', autocomplete: 'nickname', value: localStorage.getItem('mr:name') ?? '' });
  const code = h('input', { id: 'code', type: 'text', maxLength: 5, placeholder: 'ABCDE', value: options.code, autocomplete: 'off', spellcheck: false });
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
  const invited = !!options.code;

  const poster = h(
    'article',
    { className: 'poster' },
    h('p', { className: 'house' }, 'Marigold Circus'),
    h('h2', {}, ROOMS.circus.title),
    drawing('0 0 420 190', posterArt),
    h('p', { className: 'pitch' }, ROOMS.circus.pitch),
    h('p', { className: 'terms' }, h('b', {}, `${ROOMS.circus.minutes} minutes`), h('span', {}, '1 to 6 players'), h('span', {}, 'A fair puzzle. Start here.')),
    h('button', { type: 'button', onclick: open('circus') }, 'Open this room'),
  );
  const chart = h(
    'article',
    { className: 'chart' },
    h('p', { className: 'house' }, "St Orsola's Sanatorium"),
    h('h2', {}, ROOMS.ward.title),
    h('p', { className: 'pitch' }, ROOMS.ward.pitch),
    h(
      'dl',
      {},
      ...[
        ['Length of stay', `${ROOMS.ward.minutes} minutes`],
        ['Visitors', '1 to 6 players'],
        ['Condition', 'Harder, and frightening'],
      ].flatMap(([k, v]) => [h('dt', {}, k!), h('dd', {}, v!)]),
    ),
    h('button', { type: 'button', onclick: open('ward') }, 'Open this room'),
  );

  const small = h(
    'div',
    { className: 'desktop-note', role: 'dialog', 'aria-label': 'Needs a keyboard' },
    h('p', {}, 'Mystery Rooms needs a keyboard, a mouse and a larger screen. Open this page on a computer to play.'),
    h('button', { type: 'button', onclick: () => small.remove() }, 'Continue anyway'),
  );

  return h(
    'main',
    { className: `screen front${invited ? ' invited' : ''}` },
    h(
      'header',
      {},
      h('div', {}, h('h1', {}, h('span', {}, 'Mystery'), ' ', h('span', {}, 'Rooms')), h('p', { className: 'lede' }, 'Search a locked room with your friends, work out what happened there, and leave before the clock runs out.')),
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
        options.reclaim && ' ',
        options.reclaim && h('button', { type: 'button', onclick: options.reclaim }, 'Take my seat here'),
      ),
    h('div', { className: 'rooms' }, poster, chart),
    (touchOnly() || innerWidth < 760) && small,
  );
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
