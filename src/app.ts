import { duck, rest, setTension, sfx, startAmbience, stopAmbience, unlockAudio } from './audio.ts';
import { updated } from './build.ts';
import { guardBack } from './back.ts';
import { ServerClock } from './clock.ts';
import type { Game } from './game.ts';
import { Net } from './net.ts';
import { fillScreen, homeScreenTip, stayAwake } from './phone.ts';
import { another, whenSeen } from './picture.ts';
import { LAYOUTS } from './shared/layouts/index.ts';
import type { Vec3 } from './shared/layout.ts';
import type { Clue, Ending, ServerMessage, Stance, StoryCard, StoryId, TeamState } from './shared/protocol.ts';
import { Pad } from './pad.ts';
import { means, onPref, prefs, type Action } from './preferences.ts';
import { patrolAt } from './shared/patrol.ts';
import { input, onInputChange, usingTouch } from './touch.ts';
import type { Line } from './ui/chat.ts';
import { Coach, type Tip } from './ui/coach.ts';
import { past } from './ui/record.ts';
import { Hud } from './ui/hud.ts';
import { loading, type Loading, type Progress } from './ui/loading.ts';
import { lobby, menu, ROOMS, type Lobby } from './ui/menu.ts';
import { Notebook } from './ui/notebook.ts';
import { contentNote, notice, trouble, warned } from './ui/notice.ts';
import { dialogue, lockPanel, type LockPanel, type Panel } from './ui/panels.ts';
import { reader } from './ui/reading.ts';
import { keep } from './ui/record.ts';
import { ending, intro } from './ui/screens.ts';
import { settings } from './ui/settings.ts';
import { sheet } from './ui/sheet.ts';

type Message<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;
type Welcome = Message<'welcome'>;
type Kind = 'intro' | 'read' | 'talk' | 'lock' | 'notebook' | 'menu';
type Open = { kind: Kind; panel: Panel; clue?: Clue };

const seatKey = (code: string) => `mr:seat:${code}`;
/** A phone that was away this long comes back on a fresh line. */
const AWAY_MS = 8000;
/** When this tab lost its picture lately: see picture.ts. */
const LOST = 'mr:lost';
/** Seconds left at which the music starts to press. */
const NERVOUS = 600;
/** Without a connection for this long, the player is told what else can be done. */
const LOST_MS = 45_000;

/** Whether this browser can draw at all. */
async function canDraw(): Promise<boolean> {
  const context = document.createElement('canvas').getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  if (context) return true;
  const { gpu } = navigator as { gpu?: { requestAdapter(): Promise<unknown> } };
  return !!(await gpu?.requestAdapter().catch(() => null));
}
const NO_DRAWING = 'It needs WebGPU or WebGL 2. Try a current Chrome, Edge, Firefox or Safari, and switch on hardware acceleration in its settings.';

const typing = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && !['radio', 'checkbox', 'range'].includes(target.type));

const TAUGHT = 'mr:taught';
/** Tips are for whoever has never finished a room, and has not waved them away. */
const taught = (): boolean => !!(localStorage.getItem(TAUGHT) || past('circus') || past('ward'));

/** What decides how the room looks: the team's flags, and `clue:<id>` for papers that leave their place once found. */
const sights = (team: TeamState): string[] => [...team.flags, ...team.clues.map((clue) => `clue:${clue.id}`)];

/** Everything between the front page and the ending. */
export class App {
  private stage: HTMLElement;
  private ui: HTMLElement;
  private net: Net;
  /** The latest of everything the server has said about the room we are in. */
  private room: Welcome | null = null;
  private clock = new ServerClock();
  private round: { phase: Message<'patrol'>['phase']; since: number } = { phase: 'gone', since: 0 };
  private chat: Line[] = [];
  private lobby: Lobby | null = null;
  private game: Game | null = null;
  private building: Promise<void> | null = null;
  private progress: Progress = { step: 'Fetching the room', done: 0 };
  private wait: Loading | null = null;
  /** Runs while the connection is gone. */
  private lost = 0;
  /** What is said about a lost connection or a new version, while it is open. */
  private told: Panel | null = null;
  private hud: Hud | null = null;
  private screen: HTMLElement | null = null;
  /** Panels on screen. Only the last one shows; the board and the menu open over a lock without losing it. */
  private panels: Open[] = [];
  private finds: Clue[] = [];
  private notebook: Notebook;
  private looking = false;
  private introduced = false;
  private ended = false;
  private pulse = 0;
  private coach: Coach | null = null;
  private coaching = 0;
  /** When his footsteps were last written on the screen. */
  private stepped = 0;
  readonly pad: Pad;
  private invited = new URLSearchParams(location.search).get('room')?.toUpperCase().slice(0, 5) ?? '';

  constructor(stage: HTMLElement, ui: HTMLElement) {
    this.stage = stage;
    this.ui = ui;
    this.net = new Net({
      message: (m) => this.receive(m),
      rejoin: () => (this.room && !this.ended ? { t: 'resume', code: this.room.code, token: this.room.you.token, takeover: true } : null),
      status: (connected) => {
        this.hud?.setOffline(!connected);
        this.lobby?.setOffline(!connected);
        if (!connected && !this.lost) this.lost = window.setTimeout(() => this.stranded(), LOST_MS);
      },
      failed: () => this.front('The game server does not answer. Wait a moment and try again.'),
    });
    this.notebook = new Notebook({
      save: (board) => {
        if (!this.room) return;
        this.room.board = board;
        this.net.send({ t: 'board', board });
      },
      link: (a, b) => this.net.send({ t: 'link', a, b }),
      unread: (count) => this.hud?.unread(count),
    });
    this.pad = new Pad({
      drive: () => (this.hud && !this.ended ? this.game : null),
      scope: () => this.top?.panel.root ?? this.screen,
      act: (action) => void this.act(action),
      quiet: () => this.noTips(),
      carry: (card, dx, dy) => this.notebook.carry(card, dx, dy),
    });
    // Registered before the game's own listeners, so that a key which closes a panel is not also used in the room.
    window.addEventListener('keydown', (e) => {
      if (!this.key(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    });
    window.addEventListener('pointerdown', (e) => {
      unlockAudio();
      if (e.button === 1 && this.hud && !this.panels.length) this.point();
    });
    // An iPhone only allows sound once the finger has left the glass, and takes it back after a call or a lock.
    for (const type of ['pointerup', 'touchend'] as const) window.addEventListener(type, () => usingTouch() && unlockAudio());
    onPref((name) => name === 'stats' && this.game?.showStats(prefs.stats));
    onInputChange(() => {
      // Nobody holds a crouch key yet, so standing up here could get somebody caught.
      if (input() === 'keys' && this.round.phase === 'gone') this.game?.setLow(false);
      this.showFree();
    });
    let left = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) left = Date.now();
      else if (usingTouch()) this.net.wake(Date.now() - left > AWAY_MS);
      // On a computer the bell should be heard from behind another window. A phone that goes on playing is a nuisance.
      if (usingTouch()) rest(document.hidden);
      if (!document.hidden && !this.room) void this.checkVersion();
    });
    // Nothing is drawn in a hidden tab, so the walker stood still there while his round went on.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.round.phase === 'walk') this.game?.patrol('walk', performance.now() - this.round.since);
    });
    window.addEventListener('pagehide', () => this.room?.phase === 'playing' && this.notebook.flush());
  }

  start(): void {
    // A rejoin link or a reload of this tab takes the seat back outright.
    const linked = new URLSearchParams(location.search).get('seat');
    const tab = this.invited && sessionStorage.getItem(seatKey(this.invited));
    const kept = this.invited && localStorage.getItem(seatKey(this.invited));
    const token = linked || tab || kept;
    if (this.invited && token) {
      this.showScreen(loading('', { step: 'Finding your seat', done: 0 }).root);
      this.net.send({ t: 'resume', code: this.invited, token, takeover: !!(linked || tab) });
    } else {
      // From the last screen of another game.
      const next = new URLSearchParams(location.search).get('play');
      const name = localStorage.getItem('mr:name');
      if (next) history.replaceState(null, '', location.pathname + (location.search.includes('webgl') ? '?webgl' : ''));
      this.front('');
      if (name && (next === 'circus' || next === 'ward')) this.create(next, name);
    }
  }

  /** Opens a room, after a word about Ward Nine to those who have not seen it. */
  private create(story: StoryId, name: string): void {
    const go = () => void this.net.send({ t: 'create', story, name });
    if (story !== 'ward' || warned()) return go();
    sheet((close) =>
      contentNote(() => {
        close();
        go();
      }, close),
    );
  }

  // Screens

  private front(error: string, remedy?: { label: string; run(): void }): void {
    this.showScreen(
      menu({
        code: this.invited,
        error,
        remedy,
        create: (story, name) => this.create(story, name),
        join: (code, name) => this.net.send({ t: 'join', code, name }),
      }),
    );
    // Fetched while people read, so the room builds sooner.
    void Promise.all([import('./game.ts'), import('./physics.ts').then(({ initPhysics }) => initPhysics())]).catch(() => {});
    const { screen } = this;
    void canDraw().then((can) => !can && !error && this.screen === screen && this.front(`This browser cannot draw the rooms. ${NO_DRAWING}`));
  }

  /** A tab that stayed open keeps the old game, which may not get on with a new server. */
  private async checkVersion(): Promise<void> {
    if (this.told || this.ended || !(await updated())) return;
    if (!this.room) return this.front('The game has been updated since you opened this page.', { label: 'Reload', run: () => location.reload() });
    this.tell('The game has been updated', 'Reload to go on with the new version. Your seat, your notes and your place are kept, but the clock runs on.', 'Not now');
  }

  /** The connection has been gone for a while. */
  private stranded(): void {
    this.tell('No way back yet', 'The connection has been gone for a while, and the game keeps trying. Your seat is kept. Look at your network, or reload the page.', 'Keep trying');
  }

  /** Says something over the room. In the lobby the page itself already says what is wrong. */
  private tell(title: string, text: string, stay: string): void {
    if (!this.hud || this.ended) return;
    if (this.told) this.close(this.told);
    const reload: [string, () => void] = ['Reload', () => location.reload()];
    const go: [string, () => void] = [stay, () => this.close(panel)];
    const panel: Panel = { ...notice(title, text, stay === 'Not now' ? [reload, go] : [go, reload]), dispose: () => void (this.told = null) };
    this.open({ kind: 'menu', panel });
    this.told = panel;
  }

  private showScreen(screen: HTMLElement | null): void {
    this.screen?.remove();
    this.screen = screen;
    if (screen) this.ui.append(screen);
  }

  private showLobby(room: Welcome): void {
    this.lobby = lobby({
      code: room.code,
      story: room.story,
      self: room.you.id,
      history: this.chat,
      start: () => {
        void fillScreen();
        this.net.send({ t: 'start' });
      },
      leave: () => this.leave(),
      say: (text) => this.net.send({ t: 'chat', text }),
    });
    this.lobby.setPlayers(room.players);
    this.showScreen(this.lobby.root);
  }

  private forget(code: string): void {
    sessionStorage.removeItem(seatKey(code));
    localStorage.removeItem(seatKey(code));
  }

  /** Gives the seat up, and opens another room at once when asked to. */
  private leave(play?: StoryId): void {
    const room = this.room;
    if (room) {
      this.room = null;
      this.net.send({ t: 'leave' });
      this.forget(room.code);
    }
    const query = [play && `play=${play}`, location.search.includes('webgl') && 'webgl'].filter(Boolean).join('&');
    location.href = location.pathname + (query && `?${query}`);
  }

  // What the server says

  /** A moment on the server's clock, on this machine's. */
  private here(serverTime: number): number {
    return this.clock.here(serverTime);
  }

  private receive(message: ServerMessage): void {
    if (message.t === 'error') return this.refused(message);
    if (message.t === 'welcome') return this.welcome(message);
    const { room, hud, game } = this;
    if (!room) return;
    switch (message.t) {
      case 'players':
        room.players = message.players;
        this.lobby?.setPlayers(message.players);
        hud?.setPlayers(message.players, room.you.id);
        game?.setPlayers(message.players, room.you.id);
        break;
      case 'started':
        this.clock.hear(message.now);
        room.phase = 'playing';
        room.endsAt = message.endsAt;
        room.stance = message.stance;
        void this.enter();
        break;
      case 'clock':
        this.clock.hear(message.now);
        room.endsAt = message.endsAt;
        hud?.setClock(this.here(message.endsAt));
        break;
      case 'team':
        this.updateTeam(room, message.team);
        break;
      case 'snap':
        game?.snapshot(message.players);
        break;
      case 'correct':
        room.stance = message.stance;
        game?.place(message.stance);
        break;
      case 'caption':
        hud?.caption(message.text);
        break;
      case 'toast':
        hud?.toast(message.text);
        if (message.text.startsWith('New on the board')) sfx('clue');
        break;
      case 'announce':
        hud?.announce(message);
        break;
      case 'chat':
        this.chat.push(message);
        if (this.chat.length > 40) this.chat.shift();
        this.lobby?.chat.add(message);
        hud?.chat.add(message);
        sfx('tick');
        break;
      case 'ping':
        game?.ping(message.at, message.color, message.from);
        sfx('ping', { at: message.at });
        if (message.from === room.players.find((p) => p.id === room.you.id)?.name) this.learned('point');
        break;
      case 'talk':
        this.talk(message);
        break;
      case 'lock':
        this.openLock(message);
        break;
      case 'result': {
        const lock = this.panels.map((p) => p.panel).find((p): p is LockPanel => 'result' in p && (p as LockPanel).id === message.lock);
        lock?.result(message, this.here(message.jammedUntil) - performance.now());
        if (message.ok || !message.hunch) hud?.captions.hear(message.ok ? 'unlock' : 'refused');
        break;
      }
      case 'read':
        this.finds.push(message.clue);
        this.showFind();
        break;
      case 'linked':
        this.notebook.linked(message);
        this.learned('tie');
        sfx(message.ok ? 'reveal' : 'page');
        break;
      case 'patrol':
        this.clock.hear(message.now);
        this.setRound(message.phase, this.here(message.since));
        break;
      case 'caught':
        room.stance = message.stance;
        this.closeAll();
        game?.caught(message.stance);
        this.pad.rumble(1, 500);
        hud?.caught(message.seconds);
        break;
      case 'fx':
        game?.fx(message);
        hud?.captions.hear(message.name, message.at);
        if (message.name === 'boom') this.pad.rumble(1, 700);
        else if (message.name === 'thump') this.pad.rumble(0.6, 160);
        break;
      case 'end':
        this.finish(message.ending);
        break;
    }
  }

  private updateTeam(room: Welcome, team: Welcome['team']): void {
    const opened = team.flags.some((f) => f.startsWith('open:') && !room.team.flags.includes(f));
    if (opened) {
      sfx('drawer');
      this.hud?.captions.hear('unlock');
    }
    if (opened || team.clues.length > room.team.clues.length || team.items.length > room.team.items.length) this.coach?.progress(performance.now() / 1000);
    room.team = team;
    this.game?.setFlags(sights(team));
    this.hud?.setItems(team.items);
    this.notebook.setTeam(team);
  }

  private setRound(phase: Message<'patrol'>['phase'], since: number): void {
    this.round = { phase, since };
    if (phase === 'gone' && input() === 'keys') this.game?.setLow(false);
    this.game?.patrol(phase, performance.now() - since);
    this.hud?.patrol(phase);
    const from = this.game?.world.layout.patrol?.path[0];
    if (phase === 'bell' && from && performance.now() - since < 3000) this.hud?.captions.hear('handbell', from);
    this.feelTheClock();
  }

  /** The nearer the end, or the doctor, the tighter the music. */
  private feelTheClock(): void {
    if (!this.hud) return;
    const late = Math.max(0, 1 - this.hud.secondsLeft / NERVOUS);
    setTension(Math.min(1, Math.max(late, { gone: 0, bell: 0.7, walk: 1 }[this.round.phase])));
  }

  private refused(error: Message<'error'>): void {
    // The story is told. The last screen stays, whatever becomes of the room.
    if (this.ended) return;
    const code = this.room?.code ?? this.invited;
    if (code && (error.reason === 'bad' || error.reason === 'missing')) this.forget(code);
    // The seat this browser remembers is taken: by another tab, or by the one that crashed a moment ago.
    const kept = error.reason === 'seat' && !this.room && code ? localStorage.getItem(seatKey(code)) : null;
    const had = this.room;
    if (had || error.reason === 'missing') {
      this.teardown();
      this.chat = [];
      this.introduced = false;
      this.invited = '';
      history.replaceState(null, '', location.pathname);
    }
    this.room = null;
    if (kept) {
      this.front('You have a seat in this room, but it is in use. Is it open in another tab? You can take it over, or join as somebody new.', {
        label: 'Take my seat here',
        run: () => this.net.send({ t: 'resume', code, token: kept, takeover: true }),
      });
    } else if (error.reason === 'missing') {
      this.front(
        had
          ? 'The server has closed this room, so there is no way back into it. You can open a new one below.'
          : `${error.message} Look at it again, or ask for a new one: a room closes half an hour after its game.`,
      );
    } else this.front(error.message);
  }

  private welcome(message: Welcome): void {
    const back = !!this.room;
    this.room = message;
    clearTimeout(this.lost);
    this.lost = 0;
    if (this.told) this.close(this.told);
    this.clock.forget();
    this.clock.hear(message.now);
    this.round = { phase: 'gone', since: 0 };
    this.invited = message.code;
    sessionStorage.setItem(seatKey(message.code), message.you.token);
    localStorage.setItem(seatKey(message.code), message.you.token);
    history.replaceState(null, '', `?room=${message.code}${location.search.includes('webgl') ? '&webgl' : ''}`);
    document.body.dataset.story = message.story.id;
    this.hud?.setOffline(false);
    this.lobby?.setOffline(false);
    if (message.phase === 'lobby') {
      this.showLobby(message);
      void this.build(message.story).catch(() => {});
    } else if (message.phase === 'playing') void this.enter();
    else if (!this.ended) this.finish(message.ending!);
    // The server went away and came back, perhaps with a new version.
    if (back) return void this.checkVersion();
    if (message.story.id === 'ward' && !message.ending && !warned()) {
      const leave = () => this.leave();
      sheet((close) => contentNote(close, leave, 'Leave'), leave);
    }
  }

  // The room

  private report(step: string, done: number, creep = false): void {
    // Never backwards, and once the long last step has begun it stays.
    if (this.progress.creep) return;
    this.progress = { step, done: Math.max(done, this.progress.done), creep };
    this.wait?.show(this.progress);
  }

  /** Builds the room behind the lobby, so starting is instant. */
  private build(story: StoryCard): Promise<void> {
    if (this.building) return this.building;
    let building: Promise<void> | null = null;
    this.progress = { step: 'Fetching the room', done: 0.03 };
    building = (async () => {
      const [{ Game }, { initPhysics }] = await Promise.all([import('./game.ts'), import('./physics.ts')]);
      this.report('Fetching the room', 0.14);
      await initPhysics();
      await Promise.all(['Rye', 'Special Elite', 'Caveat'].map((font) => document.fonts.load(`32px "${font}"`)));
      this.report('Moving the furniture in', 0.22);
      const { followFiles } = await import('./ui/files.ts');
      let quiet = 0;
      const unfollow = followFiles(
        (done, all) => {
          clearTimeout(quiet);
          if (this.building === building) this.report('Moving the furniture in', 0.22 + 0.48 * (done / Math.max(all, 12)));
        },
        // More files may follow at once. After the last one the graphics card gets everything ready, which cannot be measured.
        () => {
          clearTimeout(quiet);
          quiet = window.setTimeout(() => this.building === building && this.report('Lighting the lamps. This is the longest part.', 0.7, true), 250);
        },
      );
      const game = await Game.create(this.stage, LAYOUTS[story.id], {
        point: (target) => this.hud?.point(target),
        use: (target) => {
          if (target.reach !== 'ok' && target.reach !== 'low') return;
          this.learned('use');
          if (target.id === 'pip' || target.id === 'agnes') this.learned('ask');
          this.hud?.pressed();
          this.net.send(target.kind === 'npc' ? { t: 'talk', npc: target.id } : { t: 'use', id: target.id });
        },
        move: (stance) => this.moved(stance),
        lockChanged: (locked) => {
          this.looking = locked;
          this.showFree();
        },
        missed: (target) => this.hud?.missed(target),
        low: (on) => this.hud?.thumbs.setLow(on),
        lost: () => this.building === building && this.pictureLost(),
      }).finally(() => {
        clearTimeout(quiet);
        unfollow();
      });
      // The player may have left while this was going on, and may even be building another room by now.
      if (this.building !== building) return game.dispose();
      // Never switched off here, so that ?stats keeps working.
      if (prefs.stats) game.showStats(true);
      this.game = game;
    })().catch((error: unknown) => {
      if (this.building !== building) throw error;
      this.building = null;
      if (this.room?.phase === 'playing') void this.unbuilt();
      throw error;
    });
    this.building = building;
    return building;
  }

  /** Says why there is no room to be seen, as far as that can be told. */
  private async unbuilt(): Promise<void> {
    const [title, text] = (await updated())
      ? ['The game has been updated', 'This page is still the old version. Reload to go on: your seat is kept.']
      : (await canDraw())
        ? ['The room did not arrive', 'Part of it was lost on the way. Look at your connection and try again: your seat is kept.']
        : ['This browser cannot draw the room', `${NO_DRAWING} Your seat is kept meanwhile.`];
    if (this.room?.phase !== 'playing') return;
    this.showScreen(
      trouble(title!, text!, [
        ['Try again', () => location.reload()],
        ['Leave the room', () => this.leave()],
      ]),
    );
  }

  /** Drawing starts afresh with the page, and the seat is kept. Whoever is in another app sees it on coming back. */
  private pictureLost(): void {
    whenSeen(() => {
      if (this.room?.phase !== 'playing' || this.ended) return;
      const { kept, often } = another(sessionStorage.getItem(LOST), Date.now());
      sessionStorage.setItem(LOST, kept);
      if (!often) return location.reload();
      this.showScreen(
        trouble('The picture keeps getting lost', 'Your device is short of graphics memory. Close other apps, or play with lighter graphics. Your seat is kept.', [
          ['Try again', () => location.reload()],
          [
            'Lighter graphics',
            () => {
              localStorage.setItem('mr:quality', 'low');
              location.reload();
            },
          ],
        ]),
      );
    });
  }

  private moved(stance: Stance): void {
    if (this.room?.phase !== 'playing') return;
    this.room.stance = stance;
    this.hud?.setCrouched(stance.crouch);
    this.watch(stance);
    this.net.send({ t: 'move', ...stance });
  }

  /** Into the room: at the start, or back to it after dropping out. */
  private async enter(): Promise<void> {
    if (!this.game) {
      this.wait = loading(this.room!.story.title, this.progress, this.room!.story.id);
      this.showScreen(this.wait.root);
    }
    try {
      await this.build(this.room!.story);
    } catch {
      return;
    } finally {
      this.wait = null;
    }
    const { room, game } = this;
    if (!room || !game || room.phase !== 'playing') return;
    this.lobby = null;
    this.showScreen(null);
    const first = !this.hud;
    if (!this.hud) {
      const actions = {
        notebook: () => this.toggleNotebook(),
        menu: () => this.toggleMenu(),
        chat: () => this.hud?.chat.open(),
        point: () => this.point(),
        noTips: () => this.noTips(),
        say: (text: string) => {
          if (!this.net.send({ t: 'chat', text })) this.hud?.toast('Not sent. The connection is down.');
        },
      };
      this.hud = new Hud(room.code, room.story.id, this.chat, actions, game);
      this.ui.prepend(this.hud.root);
      this.unguard = guardBack(() => this.back());
      stayAwake(true);
      // Back after a reload in the middle of a round: stay down.
      if (input() !== 'keys') game.setLow(room.stance.crouch);
      startAmbience(room.story.id);
      game.start();
      this.net.send({ t: 'ready' });
      this.pulse = window.setInterval(() => this.feelTheClock(), 5000);
      this.coaching = window.setInterval(() => this.prompt(), 250);
      if (!taught()) this.coach = new Coach(performance.now() / 1000);
    }
    const { hud } = this;
    game.place(room.stance);
    game.setFlags(sights(room.team), true);
    game.setPlayers(room.players, room.you.id);
    hud.setPlayers(room.players, room.you.id);
    hud.setItems(room.team.items);
    hud.setClock(this.here(room.endsAt));
    hud.setCrouched(room.stance.crouch);
    this.notebook.restore(room.you.token, room.board, room.team);
    hud.unread(this.notebook.unread);
    // The round is announced right after the welcome, perhaps while the room was still being built.
    this.setRound(this.round.phase, this.round.since);
    if (!first) return;
    const fresh = !this.introduced && room.story.minutes * 60 - hud.secondsLeft < 60;
    this.introduced = true;
    if (fresh) {
      this.open({
        kind: 'intro',
        panel: intro(room.story, () => {
          this.close();
          void fillScreen();
          const tip = homeScreenTip();
          if (tip) hud.toast(tip);
        }),
      });
    } else this.showFree();
  }

  // Panels

  private get top(): Open | undefined {
    return this.panels.at(-1);
  }

  private open(next: Open): void {
    const overlay = (panel?: Open) => panel?.kind === 'notebook' || panel?.kind === 'menu';
    if (!overlay(next)) this.drop();
    else if (overlay(this.top)) this.drop(this.panels.length - 1);
    if (this.top) this.top.panel.root.hidden = true;
    this.panels.push(next);
    this.ui.append(next.panel.root);
    this.hud?.chat.close();
    this.hud?.thumbs.release();
    this.game?.setControlling(false);
    this.showFree();
    next.panel.root.focus({ preventScroll: true });
  }

  /** Takes panels down without giving control back. A find that had to make way is shown again later. */
  private drop(keep = 0): void {
    while (this.panels.length > keep) {
      const { panel, kind, clue } = this.panels.pop()!;
      if (kind === 'read' && clue) this.finds.unshift(clue);
      panel.dispose?.();
      panel.root.remove();
    }
  }

  /** Closes the panel on top, or the given one wherever it is. */
  private close(panel = this.top?.panel): void {
    const index = this.panels.findIndex((p) => p.panel === panel);
    if (index < 0) return;
    const [gone] = this.panels.splice(index, 1);
    gone!.panel.dispose?.();
    gone!.panel.root.remove();
    const below = this.top;
    if (below) {
      if (index < this.panels.length) return;
      below.panel.root.hidden = false;
      below.panel.root.focus({ preventScroll: true });
      return;
    }
    if (this.showFind()) return;
    this.game?.setControlling(true);
    this.showFree();
    void this.game?.capture();
  }

  private closeAll(): void {
    this.drop(0);
    this.game?.setControlling(true);
    this.showFree();
    void this.game?.capture();
  }

  /** Without a panel the mouse should be looking around. When the browser let go of it, say how to go on. */
  private showFree(): void {
    duck(this.top?.kind === 'talk' || this.top?.kind === 'read');
    this.hud?.setFree(!this.looking && input() === 'keys' && !this.panels.length && this.room?.phase === 'playing', this.panels.length > 0, this.top?.kind);
  }

  /** Opens the next find, unless something else is open. */
  private showFind(): boolean {
    if (this.panels.length || !this.hud) return false;
    const clue = this.finds.shift();
    if (!clue) return false;
    sfx('page');
    const panel = reader(clue, this.finds.length, () => {
      const at = this.panels.find((p) => p.panel === panel);
      if (at) delete at.clue;
      this.notebook.read(clue.id);
      this.close(panel);
    });
    this.open({ kind: 'read', panel, clue });
    return true;
  }

  private talk(message: Message<'talk'>): void {
    const panel: Panel = dialogue(
      message,
      (topic) => this.net.send({ t: 'talk', npc: message.npc, topic }),
      () => this.close(panel),
    );
    this.open({ kind: 'talk', panel });
  }

  private openLock({ lock, jammedUntil }: Message<'lock'>): void {
    const room = this.room!;
    const panel: LockPanel = lockPanel(lock, this.here(jammedUntil) - performance.now(), {
      submit: (value) => {
        if (!this.net.send({ t: 'answer', lock: lock.id, value })) this.hud?.toast('No connection. Try again in a moment.');
      },
      close: () => this.close(panel),
      board: () => this.toggleNotebook(),
      cards: () => this.room?.team.clues ?? [],
      draftKey: `mr:draft:${room.code}:${lock.id}`,
    });
    this.open({ kind: 'lock', panel });
  }

  private toggleNotebook(): void {
    if (this.top?.kind === 'notebook') return this.close();
    sfx('page');
    this.learned('board');
    this.open({ kind: 'notebook', panel: this.notebook.open(() => this.close()) });
  }

  private toggleMenu(): void {
    if (this.top?.kind === 'menu') return this.close();
    const room = this.room!;
    this.open({
      kind: 'menu',
      panel: settings({
        room: { story: room.story, link: `${location.origin}${location.pathname}?room=${room.code}&seat=${room.you.token}`, leave: () => this.leave() },
        close: () => {
          this.close();
          // The back gesture leaves the full screen before it gets here.
          void fillScreen();
        },
      }),
    });
  }

  private point(): void {
    const at = this.game?.aimPoint();
    if (at) this.net.send({ t: 'ping', at });
  }

  /** True when the key was used here and the room must not see it. */
  private key(e: KeyboardEvent): boolean {
    if (!this.hud || this.ended || document.querySelector('dialog[open]') || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
    const { top } = this;
    if (typing(e.target)) {
      if (e.key !== 'Escape') return false;
      // The first Esc leaves the field, the next one closes the panel.
      e.target.blur();
      top?.panel.root.focus({ preventScroll: true });
      return true;
    }
    if (top) {
      if (top.panel.key?.(e)) return true;
      if (e.key === 'Escape') {
        if (top.kind === 'read' || top.kind === 'intro') return !!top.panel.key?.(new KeyboardEvent('keydown', { key: 'Enter' }));
        this.close();
        return true;
      }
      if (e.key === 'Tab') return this.wrapFocus(top.panel.root, e.shiftKey);
      if (top.kind === 'intro' || top.kind === 'read' || e.repeat) return false;
      return (['notebook', 'menu'] as const).some((action) => e.code !== 'Enter' && means(e.code, action) && this.act(action));
    }
    // Tab must not wander off to whatever can have the focus, even when it is not bound to anything.
    if (e.repeat) return e.code === 'Tab';
    if (e.key === 'Backspace' && this.coach) this.noTips();
    else if (!(['notebook', 'menu', 'chat', 'point', 'torch'] as const).some((action) => means(e.code, action) && this.act(action))) return e.code === 'Tab';
    return true;
  }

  /** The back gesture of a phone: out of a field, then out of the panel, and from the room into the menu. */
  private back(): void {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialog) return dialog.close();
    const { activeElement } = document;
    if (typing(activeElement)) return activeElement.blur();
    if (this.top) this.key(new KeyboardEvent('keydown', { key: 'Escape' }));
    else if (!this.ended) this.toggleMenu();
  }
  private unguard: (() => void) | null = null;

  /** What a key or a button of the controller asks for. False when it means nothing here. */
  private act(action: Action): boolean {
    const { top, hud } = this;
    if (!hud || this.ended || top?.kind === 'intro' || top?.kind === 'read') return false;
    if (action === 'notebook') this.toggleNotebook();
    else if (action === 'menu') this.toggleMenu();
    else if (top) return false;
    else if (action === 'chat') hud.chat.open();
    else if (action === 'point') this.point();
    else if (action === 'torch' && this.room?.story.id === 'ward') this.game?.toggleTorch();
    else return false;
    return true;
  }

  // Tips: see ui/coach.ts

  private learned(tip: Tip): void {
    this.coach?.learned(tip, performance.now() / 1000);
  }

  private noTips(): void {
    if (!this.coach) return;
    localStorage.setItem(TAUGHT, '1');
    this.coach = null;
    this.hud?.tip(null);
  }

  /** Learns from every move what needs no more words. */
  private watch({ p, yaw, crouch }: Stance): void {
    if (this.last && p[1] - this.last[1] > 0.12) this.learned('jump');
    this.last = p;
    this.coach?.moved(p, yaw, crouch, performance.now() / 1000);
  }
  private last: Vec3 | null = null;

  /** Four times a second: the tip that fits this moment, and his footsteps for those who cannot hear them. */
  private prompt(): void {
    const { hud, game, room } = this;
    if (!hud || !game || !room || this.ended) return;
    if (this.coach && !this.panels.length) {
      const { clues } = room.team;
      hud.tip(
        this.coach.tick(performance.now() / 1000, {
          finds: clues.filter((c) => c.style !== 'insight').length,
          friends: room.players.filter((p) => p.online && p.id !== room.you.id).length,
          ahead: game.ahead,
        }),
      );
    }
    const { patrol } = game.world.layout;
    if (this.round.phase !== 'walk' || !patrol || performance.now() - this.stepped < 3500) return;
    this.stepped = performance.now();
    const place = patrolAt(patrol, performance.now() - this.round.since);
    if (place) hud.captions.hear('steps', place.at);
  }

  /** Keeps Tab inside the open panel. */
  private wrapFocus(root: HTMLElement, back: boolean): boolean {
    const stops = [...root.querySelectorAll<HTMLElement>('button, input, textarea, [tabindex="0"]')].filter((x) => x.tabIndex >= 0 && !x.matches(':disabled') && x.getClientRects().length);
    const edge = back ? stops[0] : stops.at(-1);
    if (!edge || (document.activeElement !== edge && !(back && document.activeElement === root))) return false;
    (back ? stops.at(-1) : stops[0])!.focus();
    return true;
  }

  private teardown(): void {
    clearTimeout(this.lost);
    this.lost = 0;
    this.unguard?.();
    this.unguard = null;
    stopAmbience();
    stayAwake(false);
    clearInterval(this.pulse);
    clearInterval(this.coaching);
    this.coach = null;
    this.drop(0);
    this.finds = [];
    this.lobby = null;
    this.hud?.dispose();
    this.hud = null;
    this.game?.dispose();
    this.game = null;
    this.building = null;
  }

  private finish(end: Ending): void {
    const room = this.room!;
    room.phase = end.won ? 'won' : 'lost';
    this.ended = true;
    localStorage.setItem(TAUGHT, '1');
    // Read off now: the clock on the screen runs on while the last moment is shown.
    const left = this.hud && end.won ? Math.max(0, this.hud.secondsLeft) : undefined;
    const { id, title } = room.story;
    const other = id === 'ward' ? 'circus' : 'ward';
    keep(id, room.code, end);
    const reveal = () => {
      this.teardown();
      sfx(end.won ? 'win' : 'lose');
      this.showScreen(
        ending(
          end,
          { story: id, title, insights: room.team.threads.length, other: { id: other, title: ROOMS[other].title }, ...(left !== undefined && { left }) },
          { play: (story) => this.leave(story), leave: () => this.leave() },
        ),
      );
    };
    if (!this.hud) return reveal();
    // Give the moment itself time to be seen.
    this.drop(0);
    this.hud.thumbs.release();
    this.game?.setControlling(false);
    this.showFree();
    setTimeout(reveal, end.won ? 2200 : 800);
  }
}
