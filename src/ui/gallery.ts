import { STORIES } from '../../server/story/index.ts';
import type { Lock } from '../../server/story/types.ts';
import type { Board, Clue, ClueStyle, Ending, Item, LockView, PlayerInfo, StoryCard, StoryId, TeamState, Thread } from '../shared/protocol.ts';
import { padUsed } from '../touch.ts';
import { h } from './dom.ts';
import { Hud } from './hud.ts';
import { howto } from './howto.ts';
import { credits } from './credits.ts';
import { loading } from './loading.ts';
import { lobby, menu, ROOMS } from './menu.ts';
import { Notebook } from './notebook.ts';
import { contentNote, notice, trouble } from './notice.ts';
import { dialogue, lockPanel } from './panels.ts';
import { reader } from './reading.ts';
import { keep } from './record.ts';
import { ending, intro } from './screens.ts';
import { settings } from './settings.ts';
import { sheet } from './sheet.ts';

/**
 * Development only: ?gallery=<name>[&story=ward]. Shows one screen with real story texts, without a server.
 *
 * menu, menu-invited, menu-error, menu-record, lobby, loading, loading-slow, intro, dialogue, ending-won, ending-lost,
 * settings-<sound|controls|picture|comfort>, pause[-<the same>] (the menu in a room), howto, credits,
 * note (before Ward Nine), lost, updated, trouble, hud-circus, hud-tip, hud-free,
 * hud-ward-patrol, hud-ward-low, hud-caught, read-<clue style or id>, board-empty|few|full|note|linked|unlinked,
 * &notch adds the safe areas of an iPhone, &text=1.4 the larger letters,
 * &pad shows the hints of a controller (&pad=dualsense: of another make). board-full&plain leaves the board without an open card
 * (&strings: with all the string there is),
 * board-pockets shows what the team carries.
 *
 * lock-<lock id>[&result=wrong|hunch|good|jam], statement, statement-picker, statement-paper
 */
const PLAYERS: PlayerInfo[] = ['Asha', 'Benedikt the Bold', 'Chidi', 'Mara'].map((name, i) => ({ id: `p${i}`, name, color: i, online: i !== 2, host: i === 0 }));

const nothing = () => {};

function lockView(id: string, lock: Lock): LockView {
  const base = { id, title: lock.title, prompt: lock.prompt };
  switch (lock.kind) {
    case 'digits':
    case 'word':
      return { ...base, kind: lock.kind, length: lock.answer.length };
    case 'clock':
      return { ...base, kind: 'clock' };
    case 'colors':
      return { ...base, kind: 'colors', choices: lock.choices, length: lock.answer.length };
    case 'switches':
      return { ...base, kind: 'switches', labels: lock.labels };
    case 'tune':
      return { ...base, kind: 'tune', keys: lock.keys, length: lock.answer.length };
    case 'pick':
      return { ...base, kind: 'pick', options: lock.options };
    case 'statement':
      return { ...base, kind: 'statement', questions: lock.questions.map(({ q, options }) => ({ q, options })) };
  }
}

export function gallery(ui: HTMLElement, name: string): void {
  const params = new URLSearchParams(location.search);
  const wardLocks = Object.keys(STORIES.ward.locks);
  const lockId = name.startsWith('lock-') ? name.slice(5) : '';
  const ward = params.get('story') === 'ward' || name.includes('ward') || wardLocks.includes(lockId) && params.get('story') !== 'circus';
  const id: StoryId = ward ? 'ward' : 'circus';
  const tale = STORIES[id];
  const card: StoryCard = { id, title: tale.title, synopsis: tale.synopsis, minutes: tale.minutes };
  document.body.dataset.story = id;
  if (params.has('notch')) for (const [side, size] of [['--left', 50], ['--right', 50], ['--bottom', 21]] as const) document.documentElement.style.setProperty(side, `${size}px`);
  if (params.has('pad')) padUsed(params.get('pad')!);
  if (params.has('text')) document.documentElement.style.setProperty('--text', params.get('text')!);
  document.body.style.background = `radial-gradient(60% 70% at 50% 40%, ${ward ? '#33443f, #0a1010' : '#7a4326, #1d0d0a'})`;

  const clues: Clue[] = Object.entries(tale.clues).map(([clue, c], i) => ({ id: clue, ...c, by: PLAYERS[i % 4]!.name }));
  const items: Item[] = Object.entries(tale.items).slice(0, 4).map(([item, i]) => ({ id: item, ...i }));
  const threads: Thread[] = tale.insights.map((i, n) => ({ a: i.pairs[0]![0], b: i.pairs[0]![1], insight: i.clue, by: PLAYERS[n % 4]!.name }));
  const full: TeamState = { flags: [], clues, items, threads };
  const some = new Set([...clues.filter((c) => c.style !== 'insight').slice(0, 7).map((c) => c.id)]);
  const few: TeamState = { flags: [], clues: clues.filter((c) => some.has(c.id)), items: items.slice(0, 1), threads: [] };
  const show = (root: HTMLElement) => ui.append(root);
  const front = () => {
    delete document.body.dataset.story;
    show(menu({ code: '', error: '', create: nothing, join: nothing }));
  };

  const makeHud = () => {
    const history = [
      { from: 'Asha', color: 0, text: 'there is something under the wagon' },
      { from: 'Mara', color: 3, text: 'you go, my knees are bad' },
    ];
    const hud = new Hud('KWXPT', id, [], { notebook: nothing, menu: nothing, chat: nothing, say: nothing });
    hud.setPlayers(PLAYERS, 'p0');
    hud.setItems(items);
    hud.setClock(performance.now() + 1_534_000);
    hud.unread(3);
    history.forEach((line) => hud.chat.add(line));
    show(hud.root);
    return hud;
  };

  if (name.startsWith('menu')) {
    delete document.body.dataset.story;
    if (name === 'menu-record') {
      const end = (won: boolean, title: string) => ({ won, title, paragraphs: [], stats: { clues: 1, of: 2, seconds: 2291, wrong: 0 }, deeds: [] });
      keep('circus', 'AAAAA', end(true, 'a'));
      keep('ward', 'BBBBB', end(false, 'b'));
    }
    show(menu({ code: name === 'menu-invited' ? 'KWXPT' : '', error: name === 'menu-error' ? 'That room has already started. Nobody new can join.' : '', create: nothing, join: nothing }));
  } else if (name === 'lobby') {
    const room = lobby({ code: 'KWXPT', story: card, self: 'p0', history: [], start: nothing, leave: nothing, say: nothing });
    room.setPlayers(PLAYERS);
    room.chat.add({ from: 'Asha', color: 0, text: 'is everyone here?' });
    room.chat.add({ from: 'Benedikt the Bold', color: 1, text: 'two minutes, getting tea' });
    show(room.root);
  } else if (name === 'loading') show(loading(tale.title, { step: 'Moving the furniture in', done: 0.46 }, id).root);
  else if (name === 'loading-slow') show(loading(tale.title, { step: 'Lighting the lamps. This is the longest part.', done: 0.7, creep: true }, id).root);
  else if (name === 'loading-seat') show(loading('', { step: 'Finding your seat', done: 0 }).root);
  else if (name === 'intro') show(intro(card, nothing).root);
  else if (name.startsWith('pause')) {
    makeHud();
    show(settings({ room: { story: card, link: '', leave: nothing }, close: nothing, tab: (name.split('-')[1] ?? 'room') as 'room' }).root);
  } else if (name.startsWith('settings')) {
    front();
    sheet((close) => settings({ close, tab: (name.split('-')[1] ?? 'sound') as 'sound' }));
  } else if (name === 'howto' || name === 'credits') {
    front();
    sheet(name === 'howto' ? howto : credits);
  } else if (name === 'note') {
    front();
    sheet((close) => contentNote(close, close));
  } else if (name === 'trouble') show(trouble('This browser cannot draw the room', 'It needs WebGPU or WebGL 2. Try a current Chrome, Edge, Firefox or Safari, and switch on hardware acceleration in its settings.', [['Try again', nothing], ['Leave the room', nothing]]));
  else if (name === 'lost' || name === 'updated') {
    makeHud();
    show(
      (name === 'lost'
        ? notice('No way back yet', 'The connection has been gone for a while, and the game keeps trying. Your seat is kept. Look at your network, or reload the page.', [['Keep trying', nothing], ['Reload', nothing]])
        : notice('The game has been updated', 'Reload to go on with the new version. Your seat, your notes and your place are kept, but the clock runs on.', [['Reload', nothing], ['Not now', nothing]])
      ).root,
    );
  } else if (name === 'dialogue') {
    const [npc, script] = Object.entries(tale.npcs)[0]!;
    const say = script.topics.flatMap((t) => t.do).flatMap((e) => ('say' in e ? [e.say] : []))[0]!;
    makeHud();
    const panel = dialogue({ t: 'talk', npc, name: ward ? 'Agnes' : 'Pip', lines: [say], topics: [...script.topics.slice(0, 6), { id: 'nudge', label: script.nudge ?? 'What now?' }] }, nothing, nothing);
    show(panel.root);
    panel.root.click();
  } else if (name.startsWith('ending')) {
    const won = name === 'ending-won';
    const { title, paragraphs } = (won ? tale.won : tale.lost)[0]!;
    const end: Ending = {
      won,
      title,
      paragraphs,
      stats: { clues: 21, of: 31, seconds: 2291, wrong: won ? 1 : 4 },
      deeds: PLAYERS.map((p, i) => ({ name: p.name, color: p.color, clues: [9, 7, 0, 5][i]!, threads: [3, 1, 0, 2][i]! })),
    };
    const root = ending(end, { story: id, title: tale.title, insights: 6, other: { id: ward ? 'circus' : 'ward', title: ROOMS[ward ? 'circus' : 'ward'].title }, ...(won && { left: 409 }) }, { play: nothing, leave: nothing });
    show(root);
    root.classList.add('all');
  } else if (name.startsWith('hud')) {
    const hud = makeHud();
    if (name === 'hud-circus') {
      hud.point({ kind: 'thing', id: 'x', label: 'Costume trunk', reach: 'ok' });
      hud.caption('Sequins, tights, and one very old sandwich. Nothing you would want to wear, or eat.');
      hud.announce({ who: 'The constable', text: 'Ten minutes! And I want every one of you where I can see you.' });
      hud.toast('Mara picked up: Winch handle');
      hud.toast('New on the board: The troupe, last summer');
      hud.tip('use');
    } else if (name === 'hud-tip') hud.tip('use');
    else if (name === 'hud-free') {
      hud.setFree(true, false);
      hud.setOffline(true);
      hud.setClock(performance.now() + 95_000);
    } else if (name === 'hud-caught') hud.caught(45);
    else {
      hud.point({ kind: 'thing', id: 'x', label: 'Spoon under the bed', reach: 'stand' });
      hud.setCrouched(name.includes('low'));
      hud.patrol(name.includes('low') ? 'walk' : 'bell');
    }
  } else if (name.startsWith('read-')) {
    const want = name.slice(5).replace('ward-', '');
    const clue = clues.find((c) => c.id === want) ?? clues.find((c) => c.style === (want as ClueStyle)) ?? clues[0]!;
    makeHud();
    show(reader(clue, 1, nothing).root);
  } else if (name.startsWith('board')) board(name);
  else if (name.startsWith('statement') || lockId) {
    const [key, lock] = Object.entries(tale.locks).find(([k, l]) => (lockId ? k === lockId : l.kind === 'statement'))!;
    makeHud();
    if (lock.kind === 'statement') {
      const draft = lock.questions.map((_, i) => (i < 3 ? { pick: 0, proof: clues.filter((c) => (i === 1 ? c.style === 'insight' : c.style !== 'insight'))[i + 2]!.id } : { pick: i === 3 ? 1 : -1, proof: '' }));
      sessionStorage.setItem('gallery', JSON.stringify(draft));
    }
    const result = params.get('result');
    const panel = lockPanel(lockView(key, lock), 0, { submit: nothing, close: nothing, board: nothing, cards: () => clues, draftKey: 'gallery' });
    show(panel.root);
    if (name === 'statement-paper') [...panel.root.querySelectorAll('button')].filter((b) => b.textContent === 'Read it over').forEach((b) => b.click());
    if (name === 'statement-picker') panel.root.querySelector<HTMLElement>('.slot')!.click();
    if (lock.kind === 'switches') panel.root.querySelectorAll<HTMLElement>('.knife').forEach((k, i) => i % 2 && k.click());
    if (lock.kind === 'tune') panel.root.querySelectorAll<HTMLElement>('.pipe').forEach((k, i) => i % 3 === 0 && k.click());
    if (lock.kind === 'pick') panel.root.querySelectorAll<HTMLElement>('.tag')[1]!.click();
    if (lock.kind === 'word') [...'SWALL'].forEach((k) => panel.key!(new KeyboardEvent('keydown', { key: k })));
    if (result === 'wrong') panel.result({ ok: false, message: lock.refused }, 30_000);
    if (result === 'hunch') panel.result({ ok: false, hunch: true, message: lock.hunch ?? 'You have the right idea, but not the reason yet.' }, 0);
    if (result === 'good') panel.result({ ok: true, message: lock.solved }, 0);
  }

  function board(which: string): void {
    const notebook = new Notebook({ save: nothing, link: () => true, unread: nothing });
    const mine: Board = { notes: [], spots: {}, links: [] };
    if (which === 'board-full') {
      mine.notes = ['Who had the key?', 'Ask Goliath about Leeds again', 'Pip is lying about nine o clock, look at the photo', '', 'Sky, sun, rose, grass'].map((text, i) => ({ id: `n${i}`, text }));
      mine.links = [['n0', clues[4]!.id], [clues[1]!.id, clues[9]!.id]];
      if (params.has('strings')) for (let i = 0; mine.links.length < 80; i++) mine.links.push([clues[i % 20]!.id, clues[20 + ((i * 7) % 9)]!.id]);
    }
    const start: TeamState = which === 'board-empty' ? { flags: [], clues: [], items: [], threads: [] } : which === 'board-full' ? full : few;
    notebook.restore('gallery', mine, which === 'board-full' ? { ...full, clues: clues.slice(0, -2) } : start);
    if (which === 'board-full') notebook.setTeam(full);
    const panel = notebook.open(nothing);
    show(panel.root);
    const button = (text: string) => [...panel.root.querySelectorAll('button')].find((b) => b.textContent!.startsWith(text))!;
    if (which === 'board-full') {
      button('Tidy up').click();
      if (!params.has('plain')) notebook.select(threads[0]!.insight);
    } else if (which === 'board-few') notebook.select(few.clues[1]!.id);
    else if (which === 'board-pockets') button('Carried').click();
    else if (which === 'board-note') button('Write a note').click();
    else if (which === 'board-linked' || which === 'board-unlinked') {
      // Tied by hand, the way a player would.
      const t = threads.find((x) => clues.some((c) => c.id === x.a)) ?? threads[0]!;
      const pair = clues.filter((c) => [t.a, t.b].includes(c.id));
      const insight = clues.find((c) => c.id === t.insight)!;
      const team = { ...few, clues: [...new Set([...few.clues, ...pair])] };
      notebook.setTeam(team);
      const [a, b] = which === 'board-linked' ? [t.a, t.b] : [few.clues[0]!.id, few.clues[5]!.id];
      setTimeout(() => {
        for (const end of [a, b]) panel.root.querySelector<HTMLElement>(`[data-id="${end}"] .tack`)!.click();
        const ok = which === 'board-linked';
        notebook.linked({ t: 'linked', a, b, ok, message: ok ? `It fits: ${insight.title}` : 'These two do not explain each other.' });
        if (ok) notebook.setTeam({ ...team, clues: [...team.clues, insight], threads: [t] });
      }, 60);
    }
  }

  void document.fonts.ready.then(() => setTimeout(() => (document.documentElement.dataset.ready = ''), 400));
  if (!ui.childElementCount) show(h('p', {}, `There is no gallery page called ${name}.`));
}
