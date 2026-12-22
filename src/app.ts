import { setTension, sfx, startAmbience, stopAmbience, unlockAudio } from './audio.ts';
import type { Game } from './game.ts';
import { Net } from './net.ts';
import { fillScreen, homeScreenTip, stayAwake } from './phone.ts';
import { LAYOUTS } from './shared/layouts/index.ts';
import type { Vec3 } from './shared/layout.ts';
import type { Clue, Ending, ServerMessage, Stance, StoryCard, TeamState } from './shared/protocol.ts';
import { onInputChange, usingTouch } from './touch.ts';
import type { Line } from './ui/chat.ts';
import { Hud } from './ui/hud.ts';
import { lobby, menu, type Lobby } from './ui/menu.ts';
import { Notebook } from './ui/notebook.ts';
import { dialogue, lockPanel, type LockPanel, type Panel } from './ui/panels.ts';
import { reader } from './ui/reading.ts';
import { ending, intro, loading, pause } from './ui/screens.ts';

type Message<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;
type Welcome = Message<'welcome'>;
type Kind = 'intro' | 'read' | 'talk' | 'lock' | 'notebook' | 'menu';
type Open = { kind: Kind; panel: Panel; clue?: Clue };

const seatKey = (code: string) => `mr:seat:${code}`;
/** Thumbs and mice each keep their own speed. */
const speedKey = () => (usingTouch() ? 'mr:sensitivity-touch' : 'mr:sensitivity');
const speed = () => Number(localStorage.getItem(speedKey())) || 1;
/** A phone that was away this long comes back on a fresh line. */
const AWAY_MS = 8000;
/** Seconds left at which the music starts to press. */
const NERVOUS = 600;

const typing = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && !['radio', 'checkbox', 'range'].includes(target.type));

/** What decides how the room looks: the team's flags, and `clue:<id>` for papers that leave their place once found. */
const sights = (team: TeamState): string[] => [...team.flags, ...team.clues.map((clue) => `clue:${clue.id}`)];

/** Everything between the front page and the ending. */
export class App {
  private stage: HTMLElement;
  private ui: HTMLElement;
  private net: Net;
  /** The latest of everything the server has said about the room we are in. */
  private room: Welcome | null = null;
  /** Add this to a time on the server's clock to get performance.now(). */
  private offset = 0;
  private round: { phase: Message<'patrol'>['phase']; since: number } = { phase: 'gone', since: 0 };
  private chat: Line[] = [];
  private lobby: Lobby | null = null;
  private game: Game | null = null;
  private building: Promise<void> | null = null;
  private progress = 'Fetching the room';
  private wait: ReturnType<typeof loading> | null = null;
  private hud: Hud | null = null;
  private screen: HTMLElement | null = null;
  /** Panels on screen. Only the last one shows; the board and the menu open over a lock without losing it. */
  private panels: Open[] = [];
  private finds: Clue[] = [];
  private notebook: Notebook;
  private walkedFrom: Vec3 | null = null;
  private looking = false;
  private introduced = false;
  private ended = false;
  private pulse = 0;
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
    onInputChange((touch) => {
      this.game?.setSensitivity(speed());
      // Nobody holds a crouch key yet, so standing up here could get somebody caught.
      if (!touch && this.round.phase === 'gone') this.game?.setLow(false);
      this.showFree();
    });
    let left = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) left = Date.now();
      else if (usingTouch()) this.net.wake(Date.now() - left > AWAY_MS);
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
      this.showScreen(loading('', 'Finding your seat').root);
      this.net.send({ t: 'resume', code: this.invited, token, takeover: !!(linked || tab) });
    } else this.front('');
  }

  // Screens

  private front(error: string, reclaim?: () => void): void {
    this.showScreen(
      menu({
        code: this.invited,
        error,
        ...(reclaim && { reclaim }),
        create: (story, name) => this.net.send({ t: 'create', story, name }),
        join: (code, name) => this.net.send({ t: 'join', code, name }),
      }),
    );
    // Fetched while people read, so the room builds sooner.
    void import('./game.ts').catch(() => {});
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

  private leave(): void {
    const room = this.room;
    if (room) {
      this.room = null;
      this.net.send({ t: 'leave' });
      this.forget(room.code);
    }
    location.href = location.pathname + (location.search.includes('webgl') ? '?webgl' : '');
  }

  // What the server says

  /** A moment on the server's clock, on this machine's. */
  private here(serverTime: number): number {
    return serverTime + this.offset;
  }

  private hearClock(now: number): void {
    this.offset = performance.now() - now;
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
        this.hearClock(message.now);
        room.phase = 'playing';
        room.endsAt = message.endsAt;
        room.stance = message.stance;
        void this.enter();
        break;
      case 'clock':
        this.hearClock(message.now);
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
        break;
      }
      case 'read':
        this.finds.push(message.clue);
        this.showFind();
        break;
      case 'linked':
        this.notebook.linked(message);
        sfx(message.ok ? 'reveal' : 'page');
        break;
      case 'patrol':
        this.hearClock(message.now);
        this.setRound(message.phase, this.here(message.since));
        break;
      case 'caught':
        room.stance = message.stance;
        this.closeAll();
        game?.caught(message.stance);
        hud?.caught(message.seconds);
        break;
      case 'fx':
        game?.fx(message);
        break;
      case 'end':
        this.finish(message.ending);
        break;
    }
  }

  private updateTeam(room: Welcome, team: Welcome['team']): void {
    const opened = team.flags.some((f) => f.startsWith('open:') && !room.team.flags.includes(f));
    if (opened) sfx('drawer');
    room.team = team;
    this.game?.setFlags(sights(team));
    this.hud?.setItems(team.items);
    this.notebook.setTeam(team);
  }

  private setRound(phase: Message<'patrol'>['phase'], since: number): void {
    this.round = { phase, since };
    if (phase === 'gone' && !usingTouch()) this.game?.setLow(false);
    this.game?.patrol(phase, performance.now() - since);
    this.hud?.patrol(phase);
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
    if (this.room || error.reason === 'missing') {
      this.teardown();
      this.chat = [];
      this.introduced = false;
      this.invited = '';
      history.replaceState(null, '', location.pathname);
    }
    this.room = null;
    if (kept) {
      this.front('You have a seat in this room, but it is in use. Is it open in another tab? You can take it over, or join as somebody new.', () =>
        this.net.send({ t: 'resume', code, token: kept, takeover: true }),
      );
    } else this.front(error.message);
  }

  private welcome(message: Welcome): void {
    this.room = message;
    this.hearClock(message.now);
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
  }

  // The room

  private report(step: string): void {
    this.progress = step;
    this.wait?.step(step);
  }

  /** Builds the room behind the lobby, so starting is instant. */
  private build(story: StoryCard): Promise<void> {
    if (this.building) return this.building;
    let building: Promise<void> | null = null;
    building = (async () => {
      this.report('Fetching the room');
      const [{ Game }, { initPhysics }] = await Promise.all([import('./game.ts'), import('./physics.ts')]);
      await initPhysics();
      await Promise.all(['Rye', 'Special Elite', 'Caveat'].map((font) => document.fonts.load(`32px "${font}"`)));
      this.report('Moving the furniture in');
      const game = await Game.create(this.stage, LAYOUTS[story.id], {
        point: (target) => this.hud?.point(target),
        use: (target) => {
          if (target.reach !== 'ok' && target.reach !== 'low') return;
          this.hud?.learned('use');
          this.net.send(target.kind === 'npc' ? { t: 'talk', npc: target.id } : { t: 'use', id: target.id });
        },
        move: (stance) => this.moved(stance),
        lockChanged: (locked) => {
          this.looking = locked;
          this.showFree();
        },
        missed: (target) => this.hud?.missed(target),
        low: (on) => this.hud?.thumbs.setLow(on),
      });
      // The player may have left while this was going on, and may even be building another room by now.
      if (this.building !== building) return game.dispose();
      game.setSensitivity(speed());
      // Never switched off here, so that ?stats keeps working.
      if (localStorage.getItem('mr:stats') === '1') game.showStats(true);
      this.game = game;
    })().catch((error: unknown) => {
      if (this.building !== building) throw error;
      this.building = null;
      if (this.room?.phase === 'playing') this.showScreen(loading('This room could not be drawn', 'It needs a browser with WebGPU or WebGL 2. Try a current Chrome, Edge or Firefox, then reload to take your seat back.').root);
      throw error;
    });
    this.building = building;
    return building;
  }

  private moved(stance: Stance): void {
    if (this.room?.phase !== 'playing') return;
    this.room.stance = stance;
    this.hud?.setCrouched(stance.crouch);
    this.walkedFrom ??= stance.p;
    if (Math.hypot(stance.p[0] - this.walkedFrom[0], stance.p[2] - this.walkedFrom[2]) > 1.2) this.hud?.learned('move');
    this.net.send({ t: 'move', ...stance });
  }

  /** Into the room: at the start, or back to it after dropping out. */
  private async enter(): Promise<void> {
    if (!this.game) {
      this.wait = loading(this.room!.story.title, this.progress);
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
        say: (text: string) => {
          if (!this.net.send({ t: 'chat', text })) this.hud?.toast('Not sent. The connection is down.');
        },
      };
      this.hud = new Hud(room.code, room.story.id, this.chat, actions, game);
      this.ui.prepend(this.hud.root);
      stayAwake(true);
      // Back after a reload in the middle of a round: stay down.
      if (usingTouch()) game.setLow(room.stance.crouch);
      startAmbience(room.story.id);
      game.start();
      this.pulse = window.setInterval(() => this.feelTheClock(), 5000);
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
          hud.teach();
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
    this.hud?.setFree(!this.looking && !usingTouch() && !this.panels.length && this.room?.phase === 'playing', this.panels.length > 0);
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
    this.hud?.learned('board');
    this.open({ kind: 'notebook', panel: this.notebook.open(() => this.close()) });
  }

  private toggleMenu(): void {
    if (this.top?.kind === 'menu') return this.close();
    const room = this.room!;
    void import('./game.ts').then(({ quality }) => {
      if (!this.hud || this.ended) return;
      this.open({
        kind: 'menu',
        panel: pause({
          story: room.story,
          link: `${location.origin}${location.pathname}?room=${room.code}&seat=${room.you.token}`,
          quality: quality(),
          sensitivity: speed(),
          setSensitivity: (value) => {
            localStorage.setItem(speedKey(), String(value));
            this.game?.setSensitivity(value);
          },
          setQuality: (value) => {
            // Lights and shadows are set up once, so this reloads and takes the same seat.
            localStorage.setItem('mr:quality', value);
            location.reload();
          },
          stats: localStorage.getItem('mr:stats') === '1',
          setStats: (on) => {
            localStorage.setItem('mr:stats', on ? '1' : '0');
            this.game?.showStats(on);
          },
          resume: () => this.close(),
          leave: () => this.leave(),
        }),
      });
    });
  }

  private point(): void {
    const at = this.game?.aimPoint();
    if (at) this.net.send({ t: 'ping', at });
  }

  /** True when the key was used here and the room must not see it. */
  private key(e: KeyboardEvent): boolean {
    if (!this.hud || this.ended || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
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
      if (e.code === 'KeyN') this.toggleNotebook();
      else if (e.code === 'KeyM') this.toggleMenu();
      else return false;
      return true;
    }
    if (e.repeat) return e.code === 'Tab';
    if (e.code === 'KeyN' || e.code === 'Tab') this.toggleNotebook();
    else if (e.code === 'KeyM') this.toggleMenu();
    else if (e.code === 'KeyT' || e.key === 'Enter') this.hud.chat.open();
    else if (e.code === 'KeyQ') this.point();
    else if (e.code === 'KeyF' && this.room?.story.id === 'ward') this.game?.toggleTorch();
    else return false;
    return true;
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
    stopAmbience();
    stayAwake(false);
    clearInterval(this.pulse);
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
    const reveal = () => {
      this.teardown();
      sfx(end.won ? 'win' : 'lose');
      this.showScreen(ending(end, () => this.leave()));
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
