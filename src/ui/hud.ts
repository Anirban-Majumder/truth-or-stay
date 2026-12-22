import { sfx } from '../audio.ts';
import type { Item, PlayerInfo, StoryId } from '../shared/protocol.ts';
import { Thumbs, type Drive } from '../thumbs.ts';
import { how, input, onInputChange, type Cap } from '../touch.ts';
import type { Pointed } from '../world/world.ts';
import { capOf } from './caps.ts';
import { Captions } from './captions.ts';
import { Chat, type Line } from './chat.ts';
import { words, type Tip } from './coach.ts';
import { dot, h } from './dom.ts';

/** What the buttons of a controller do in each kind of panel. */
type Legend = 'intro' | 'read' | 'talk' | 'lock' | 'notebook' | 'menu';
const LEGENDS: Record<Legend, [Cap, string][]> = {
  intro: [],
  read: [],
  talk: [['use', 'Choose'], ['escape', 'Goodbye']],
  lock: [['use', 'Try or press'], ['notebook', 'Board'], ['escape', 'Step back']],
  notebook: [['use', 'Read'], ['tie', 'Tie string'], ['next', 'Next card'], ['carry', 'Hold to move'], ['escape', 'Back']],
  menu: [['use', 'Choose'], ['escape', 'Back']],
};
const TOO_LOW = 'Too high from here. Climb on something.';

/** What stays on screen while you play. */
export class Hud {
  private timer = h('div', { className: 'timer', role: 'timer', 'aria-label': 'Time left' });
  private roster = h('ul', { className: 'hud-roster', 'aria-label': 'The team' });
  private pockets = h('ul', { className: 'pockets', 'aria-label': 'What the team is carrying' });
  private prompt = h('div', { className: 'prompt' });
  private captionLine = h('p', { className: 'caption', role: 'status' });
  private subtitle = h('p', { className: 'subtitle', role: 'status' });
  private toasts = h('div', { className: 'toasts', role: 'log' });
  private badge = h('span', { className: 'badge' });
  private crosshair = h('div', { className: 'crosshair' });
  private offline = h('p', { className: 'offline', role: 'alert', hidden: true }, 'Connection lost. Finding the way back.');
  private freeNote = h('div', { className: 'free-note', hidden: true }, h('strong', {}, 'Click to look around'), h('span', {}, 'The clock is still running'));
  private patrolNote = h('div', { className: 'patrol', role: 'alert', hidden: true });
  private hintLine = h('p', { className: 'hint' });
  private blackout = h('div', { className: 'blackout', role: 'alert', hidden: true });
  private legend = h('p', { className: 'legend', 'aria-hidden': 'true' });
  private tipShown: Tip | null = null;
  private guide: string;
  private noTips: () => void;
  private crouched = false;
  private covered = false;
  private round: 'bell' | 'walk' | 'gone' = 'gone';
  private spoken: { who?: string; text: string }[] = [];
  private speakTimer = 0;
  private captionTimer = 0;
  private blackoutTimer = 0;
  private ticking = 0;
  private deadline = 0;
  private lastSecond = -1;
  private target: Pointed | null = null;
  private stopListening: () => void;
  readonly thumbs: Thumbs;
  readonly chat: Chat;
  readonly captions: Captions;
  readonly root: HTMLElement;

  constructor(code: string, story: StoryId, history: Line[], actions: { notebook(): void; menu(): void; chat(): void; say(text: string): void; point?(): void; noTips?(): void }, drive?: Drive & { stance(): { p: [number, number, number]; yaw: number } }) {
    this.chat = new Chat(actions.say, history, true);
    const { notebook, menu, chat, point = () => {}, noTips = () => {} } = actions;
    this.noTips = noTips;
    this.guide = story === 'ward' ? 'Agnes' : 'Pip';
    this.captions = new Captions(() => drive?.stance() ?? null);
    this.thumbs = new Thumbs(story, { notebook, menu, chat, point }, drive);
    const key = (letter: Cap, label: string, onclick: () => void, extra?: HTMLElement) =>
      h('button', { type: 'button', tabIndex: -1, onclick }, capOf(letter), label, extra);
    this.root = h(
      'div',
      { className: 'hud' },
      h('div', { className: 'danger', 'aria-hidden': 'true' }),
      h('div', { className: 'top' }, this.timer, this.patrolNote, this.offline),
      h('div', { className: 'who' }, this.roster, h('p', {}, `Room ${code}`)),
      h('div', { className: 'low-left' }, this.chat.root, this.pockets),
      this.crosshair,
      this.prompt,
      this.freeNote,
      h('div', { className: 'middle' }, this.captions.root, this.subtitle, this.captionLine, this.hintLine),
      this.toasts,
      this.legend,
      h(
        'div',
        { className: 'keys' },
        story === 'ward' && h('span', {}, capOf('torch'), 'Torch'),
        key('chat', 'Chat', actions.chat),
        key('menu', 'Menu', actions.menu),
        key('notebook', 'Board', actions.notebook, this.badge),
      ),
      this.thumbs.root,
      this.blackout,
      h(
        'div',
        { className: 'turn', role: 'alert' },
        h('i', { 'aria-hidden': 'true' }),
        h('strong', {}, `Turn your ${Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet'}`),
        h('p', {}, 'This room only fits sideways. Your seat is safe, but the clock is still running.'),
      ),
    );
    this.stopListening = onInputChange(() => {
      this.point(this.target);
      this.tip(this.tipShown, true);
      this.drawPatrol();
    });
    this.ticking = window.setInterval(() => this.tick(), 200);
  }

  dispose(): void {
    this.stopListening();
    this.thumbs.dispose();
    this.captions.dispose();
    clearInterval(this.ticking);
    clearTimeout(this.speakTimer);
    clearTimeout(this.captionTimer);
    clearTimeout(this.blackoutTimer);
    this.root.remove();
  }

  // The clock

  get secondsLeft(): number {
    return Math.max(0, Math.ceil((this.deadline - performance.now()) / 1000));
  }

  /** `deadline` is on this machine's clock (performance.now). */
  setClock(deadline: number): void {
    // A penalty takes a visible bite out of the clock.
    if (this.deadline - deadline > 5000) {
      this.timer.classList.remove('bitten');
      void this.timer.offsetWidth;
      this.timer.classList.add('bitten');
    }
    this.deadline = deadline;
    this.tick();
  }

  private tick(): void {
    const seconds = this.secondsLeft;
    if (seconds === this.lastSecond) return;
    this.lastSecond = seconds;
    const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    // One box per figure, because none of the display faces has figures of equal width.
    this.timer.replaceChildren(...[...text].map((c) => h('span', { className: c === ':' ? 'colon' : '' }, c)));
    this.timer.classList.toggle('urgent', seconds <= 120);
    if (seconds <= 60 && seconds > 0) sfx(seconds <= 15 || seconds % 2 === 0 ? 'heartbeat' : 'tick');
  }

  // The team

  setPlayers(players: PlayerInfo[], self: string): void {
    this.roster.replaceChildren(
      ...players.map((p) => h('li', { className: p.online ? '' : 'away' }, dot(p.color), p.name, p.id === self && h('small', {}, 'you'), !p.online && h('small', {}, 'away'))),
    );
  }

  setItems(items: Item[]): void {
    this.pockets.replaceChildren(...items.map((item) => h('li', {}, item.name)));
  }

  // Under the crosshair

  point(target: Pointed | null): void {
    this.target = target;
    this.thumbs.point(target);
    this.crosshair.className = `crosshair ${target ? (target.reach === 'ok' ? 'on' : 'off') : ''}`;
    if (!target) return this.prompt.replaceChildren();
    const name = h('strong', {}, target.label);
    const touch = input() === 'touch';
    // On touch the Use button says it.
    if (target.reach === 'ok' && touch) this.prompt.replaceChildren();
    else if (target.reach === 'ok') this.prompt.replaceChildren(capOf('use'), name);
    else if (target.reach === 'stand') this.prompt.replaceChildren(name, h('span', {}, ...(touch ? [how('crouch')] : [capOf('crouch'), input() === 'pad' ? 'Crouch' : 'Hold to crouch'])));
    else if (target.reach === 'low') this.prompt.replaceChildren(name, h('span', {}, TOO_LOW));
    else this.prompt.replaceChildren(name, h('span', {}, 'Step closer'));
  }

  /** The crosshair closes for a moment, as a sign that the press was heard. */
  pressed(): void {
    this.crosshair.animate?.([{ scale: 1 }, { scale: 0.55 }, { scale: 1 }], { duration: 170, easing: 'ease-out' });
  }

  /** Says why a thing that was tapped does nothing. */
  missed(target: Pointed): void {
    this.caption(`${target.label}: ${{ stand: 'crouch first', low: 'too high from here, climb on something', far: 'step closer', ok: '' }[target.reach]}.`);
  }

  /** `free`: the mouse is loose, so say how to get back to looking around. `covered`: a panel is open. */
  setFree(free: boolean, covered: boolean, kind?: Legend): void {
    this.legend.replaceChildren(...(kind ? LEGENDS[kind] : []).map(([name, does]) => h('span', {}, capOf(name), does)));
    this.covered = covered;
    this.drawPatrol();
    this.root.classList.toggle('free', free);
    this.freeNote.hidden = !free;
  }

  // Words on screen

  caption(text: string): void {
    this.captionLine.textContent = text;
    this.captionLine.classList.add('show');
    clearTimeout(this.captionTimer);
    this.captionTimer = window.setTimeout(() => this.captionLine.classList.remove('show'), 2500 + text.length * 50);
  }

  /** Things said to everybody wait for each other, so that none is missed. */
  announce(line: { who?: string; text: string }): void {
    // A line that has waited behind four others is no longer news.
    if (this.spoken.length > 4) this.spoken.splice(1, 1);
    this.spoken.push(line);
    if (this.spoken.length === 1) this.speak();
  }

  private speak(): void {
    const line = this.spoken[0];
    this.subtitle.classList.toggle('show', !!line);
    if (!line) return;
    this.subtitle.replaceChildren(...(line.who ? [h('b', {}, line.who), line.text] : [line.text]));
    this.speakTimer = window.setTimeout(() => {
      this.spoken.shift();
      this.speak();
    }, 2200 + line.text.length * 50);
  }

  toast(text: string): void {
    const toast = h('p', {}, text);
    this.toasts.append(toast);
    setTimeout(() => toast.remove(), 6000);
    while (this.toasts.childElementCount > 4) this.toasts.firstElementChild!.remove();
  }

  unread(count: number): void {
    this.thumbs.unread(count);
    this.badge.textContent = count ? String(count) : '';
    this.badge.setAttribute('aria-label', count ? `${count} unread` : '');
  }

  setOffline(offline: boolean): void {
    this.offline.hidden = !offline;
  }

  // The first minutes: see coach.ts

  tip(tip: Tip | null, again = false): void {
    if (tip === this.tipShown && !again) return;
    this.tipShown = tip;
    if (!tip) return this.hintLine.replaceChildren();
    const says = words(tip, input(), this.guide).map((part) => (typeof part === 'string' ? h('span', {}, part) : capOf(part.cap)));
    this.hintLine.replaceChildren(...says, h('button', { type: 'button', tabIndex: -1, className: 'no-tips', onclick: () => this.noTips() }, capOf('quiet'), 'No more tips'));
  }

  // The round

  setCrouched(crouched: boolean): void {
    if (crouched === this.crouched) return;
    this.crouched = crouched;
    this.drawPatrol();
  }

  patrol(phase: 'bell' | 'walk' | 'gone'): void {
    this.round = phase;
    this.drawPatrol();
  }

  private drawPatrol(): void {
    const out = this.round !== 'gone';
    this.root.dataset.round = out ? (this.crouched ? 'low' : 'seen') : '';
    this.patrolNote.hidden = !out;
    if (!out) return;
    const covered = this.covered ? 'Close this and ' : '';
    const verb = { keys: 'hold', touch: 'tap', pad: 'press' }[input()];
    const does = covered ? `${covered}${verb}` : `${verb[0]!.toUpperCase()}${verb.slice(1)}`;
    const ask = input() === 'touch' ? [`You are standing. ${does} Crouch.`] : [`You are standing. ${does} `, capOf('crouch'), ' to crouch.'];
    this.patrolNote.replaceChildren(
      h('strong', {}, this.round === 'bell' ? 'He is coming. Get down.' : 'He is walking the ward.'),
      this.crouched ? h('span', {}, 'You are crouched. Stay low until he is gone.') : h('span', {}, ...ask),
    );
  }

  caught(seconds: number): void {
    this.blackout.replaceChildren(h('strong', {}, 'He saw you.'), h('p', {}, `You wake on the floor by bed five. ${seconds} seconds are gone.`));
    this.blackout.hidden = false;
    clearTimeout(this.blackoutTimer);
    this.blackoutTimer = window.setTimeout(() => (this.blackout.hidden = true), 3600);
  }
}
