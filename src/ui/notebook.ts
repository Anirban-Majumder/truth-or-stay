import { sfx } from '../audio.ts';
import { prefs } from '../preferences.ts';
import type { Board, Clue, Item, Note, ServerMessage, TeamState, Thread } from '../shared/protocol.ts';
import { cap, input, isFinger, onInputChange, usingPad, usingTouch } from '../touch.ts';
import { capOf } from './caps.ts';
import { h, plural } from './dom.ts';
import { PanZoom, type Point } from './pan.ts';
import type { Panel } from './panels.ts';
import { clueFace, KIND } from './reading.ts';
import { keyboardUp } from './viewport.ts';

const SVG = 'http://www.w3.org/2000/svg';
const GAP = 12;
/** What it costs to hang a card over another one. More than any distance across the board. */
const OVERLAP = 4000;
/** Card sizes, in pixels at a root font size of 16. The board uses the largest one at which everything still fits. */
const SIZES = [
  { name: 'large', w: 178, h: 128 },
  { name: 'medium', w: 142, h: 104 },
  { name: 'small', w: 112, h: 82 },
  { name: 'tiny', w: 100, h: 60 },
] as const;
type Size = { name: string; w: number; h: number };
/** The server takes no more than this, and refuses the whole board otherwise. */
const MAX_NOTES = 30;
const MAX_LINKS = 80;
const LESSON = 'Drag from the pin of one card to another to tie them with string. If the two explain each other, the team gets a conclusion.';
const PAD_LESSON = () => `${cap('use')} opens a card. ${cap('tie')} on one card and then on another ties them. If the two explain each other, the team gets a conclusion.`;
const TOUCH_LESSON = 'Tap a card to read it, hold it to move it. Tie two cards that explain each other, and the team gets a conclusion.';
/** How long a finger rests on a card before it comes off the board, in milliseconds. */
const PRESS = 260;

type Linked = Extract<ServerMessage, { t: 'linked' }>;
type Actions = {
  save(board: Board): void;
  /** Asks the server what two cards mean together. False when there is no connection. */
  link(a: string, b: string): boolean;
  /** The number of unread cards changed. */
  unread(count: number): void;
};

const joins = (l: readonly [string, string], a: string, b: string) => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a);

/**
 * The evidence board. What the team finds is pinned here for everyone, and so are the strings that turned
 * out to mean something. Where cards hang, notes and unproven strings belong to each player alone.
 */
export class Notebook {
  private team: TeamState = { flags: [], clues: [], items: [], threads: [] };
  private board: Board = { notes: [], spots: {}, links: [] };
  private seat = '';
  private actions: Actions;
  private fresh = new Set<string>();
  /** Conclusions that arrived and have not been seen landing yet. */
  private landing = new Set<string>();
  private saveTimer = 0;

  // Only while the board is open:
  private root: HTMLElement | null = null;
  private cork: HTMLElement | null = null;
  /** What the cork moves and zooms in under a finger. */
  private view: HTMLElement | null = null;
  private pan: PanZoom | null = null;
  private count = h('span', { className: 'badge' });
  private sayTimer = 0;
  private side = h('aside', { className: 'desk' });
  private status = h('p', { className: 'board-status', role: 'status' });
  private strings = document.createElementNS(SVG, 'svg');
  private slip = h('p', { className: 'slip', hidden: true });
  private tieButton: HTMLButtonElement | null = null;
  private cards = new Map<string, HTMLElement>();
  private size: Size = SIZES[0];
  private selected: string | null = null;
  private peeked: string | null = null;
  private peekTimer = 0;
  private slipTimer = 0;
  private words = '';
  private tying = false;
  private from: string | null = null;
  /** The loose end of a string being pulled from a pin. */
  private loose: Point | null = null;
  /** Every string on the board, so that a dragged card only pulls its own. */
  private drawn: { a: string; b: string; paths: SVGPathElement[] }[] = [];
  private looseLine = document.createElementNS(SVG, 'path');

  constructor(actions: Actions) {
    this.actions = actions;
    this.strings.classList.add('strings');
    this.looseLine.setAttribute('class', 'loose');
  }

  get unread(): number {
    return this.fresh.size;
  }

  // What the server says

  /** The board after joining, or after a dropped connection. Then this side is newer than the server's copy. */
  restore(seat: string, board: Board, team: TeamState): void {
    if (seat === this.seat) {
      this.setTeam(team);
      this.flush();
      return;
    }
    this.seat = seat;
    this.board = board;
    this.team = team;
    this.fresh.clear();
    this.sync();
  }

  setTeam(team: TeamState): void {
    const known = new Set(this.team.clues.map((c) => c.id));
    for (const clue of team.clues) {
      if (known.has(clue.id)) continue;
      this.fresh.add(clue.id);
      if (clue.style === 'insight') this.landing.add(clue.id);
    }
    this.team = team;
    // A string that proved itself is the team's now.
    this.board.links = this.board.links.filter(([a, b]) => !this.thread(a, b));
    this.sync();
    this.actions.unread(this.unread);
  }

  linked({ a, b, ok, message }: Linked): void {
    if (ok) this.board.links = this.board.links.filter((l) => !joins(l, a, b));
    const text = message || (ok ? 'These two belong together.' : 'These two do not explain each other.');
    this.say(text, ok ? 'good' : 'no');
    this.showSlip(a, b, text, ok);
    this.drawStrings();
  }

  read(id: string): void {
    if (!this.fresh.delete(id)) return;
    this.cards.get(id)?.classList.remove('fresh');
    this.actions.unread(this.unread);
  }

  isRead(id: string): boolean {
    return !this.fresh.has(id);
  }

  // The panel

  open(close: () => void): Panel {
    const cork = h('div', { className: 'cork' }, this.strings, this.slip);
    this.cork = cork;
    const zoom = h('button', { type: 'button', className: 'zoom touch-only', onclick: () => this.pan?.toggle() }, h('span', { className: 'in' }, 'Closer'), h('span', { className: 'out' }, 'Whole board'));
    const view = h('div', { className: 'cork-view' }, cork, zoom);
    this.view = view;
    this.cards.clear();
    this.letGo();
    const tie = h(
      'button',
      {
        type: 'button',
        className: 'quiet',
        'aria-pressed': 'false',
        onclick: () => {
          const on = !this.tying;
          this.letGo();
          this.tying = on;
          this.mark();
          if (on) this.say(usingPad() ? `Go to a card and press ${cap('use')}, then to the one it belongs with. Tying the same two again cuts the string.` : usingTouch() ? 'Tap the first card. Tying the same two again cuts the string.' : 'Click two cards to tie them. Tie the same two again to cut the string.');
        },
      },
      'Tie string',
    );
    this.tieButton = tie;
    const search = h('input', {
      type: 'search',
      className: 'find',
      placeholder: 'Find a card',
      'aria-label': 'Find a card',
      value: this.words,
      oninput: () => {
        this.words = search.value;
        this.mark();
      },
    });
    const stop = () => {
      this.letGo();
      this.mark();
      this.sayNothing();
    };
    const root = h(
      'section',
      { className: 'notebook', role: 'dialog', 'aria-label': 'Evidence board', tabIndex: -1 },
      h(
        'header',
        {},
        h('h2', {}, 'Evidence board'),
        search,
        h('button', { type: 'button', className: 'quiet', onclick: () => this.addNote() }, 'Write a note'),
        tie,
        h('button', { type: 'button', className: 'quiet', onclick: () => this.tidy() }, 'Tidy up'),
        h('button', { type: 'button', className: 'quiet carry touch-only', onclick: () => this.showSheet('pockets') }, 'Carried', this.count),
        h('button', { type: 'button', className: 'mouse-only', onclick: close }, capOf('notebook'), 'Back to the room'),
        h('button', { type: 'button', className: 'touch-only', onclick: close }, 'Close'),
        h('button', { type: 'button', className: 'quiet stop touch-only', onclick: stop }, 'Stop tying'),
      ),
      h('div', { className: 'board-body' }, h('div', { className: 'cork-frame' }, view, this.status), this.side),
    );
    this.root = root;
    this.say(this.lesson);
    // Sizes are only known once the board is on screen.
    const watcher = new ResizeObserver(() => this.sync());
    watcher.observe(cork);
    watcher.observe(view);
    const hands = () => {
      this.pan?.dispose();
      this.pan = usingTouch() ? new PanZoom(view, cork) : null;
      this.showSheet('');
      this.sync();
    };
    hands();
    const stopListening = onInputChange(hands);
    this.paint();
    return {
      root,
      key: (e) => {
        if (e.key !== 'Escape') return false;
        if (!(this.tying || this.from)) {
          // On a phone a card lies over the board: that goes first.
          if (!this.root?.dataset.sheet) return false;
          this.showSheet('');
          return true;
        }
        this.letGo();
        this.mark();
        this.say(this.lesson);
        return true;
      },
      dispose: () => {
        watcher.disconnect();
        stopListening();
        this.pan?.dispose();
        this.pan = null;
        clearTimeout(this.peekTimer);
        this.root = null;
        this.view = null;
        this.cork = null;
        this.peeked = null;
        this.cards.clear();
        this.slip.hidden = true;
        this.landing.clear();
        this.flush();
      },
    };
  }

  /** Opens a card in the reading column. */
  select(id: string | null): void {
    this.selected = id;
    this.peeked = null;
    if (id) this.read(id);
    this.mark();
    this.paint();
    if (usingTouch()) this.showSheet(id ? 'card' : '');
  }

  /** Sends the board now, for instance before the page goes away. */
  flush(): void {
    clearTimeout(this.saveTimer);
    this.actions.save(this.board);
  }

  private changed(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.flush(), 700);
  }

  private say(text: string, tone = ''): void {
    this.status.textContent = text;
    this.status.className = `board-status ${tone}`;
    // On a phone the line lies over the board, so it goes away again.
    this.root?.classList.add('said');
    clearTimeout(this.sayTimer);
    this.sayTimer = window.setTimeout(() => this.root?.classList.remove('said'), 2600 + text.length * 40);
  }

  private sayNothing(): void {
    this.say(this.lesson);
    this.root?.classList.remove('said');
  }

  private get lesson(): string {
    return { keys: LESSON, touch: TOUCH_LESSON, pad: PAD_LESSON() }[input()];
  }

  /** On a phone the reading column opens over the board, with one card or with what the team carries. */
  private showSheet(sheet: '' | 'card' | 'pockets'): void {
    if (!this.root) return;
    if (sheet) this.root.dataset.sheet = sheet;
    else delete this.root.dataset.sheet;
  }

  private showSlip(a: string, b: string, text: string, ok: boolean): void {
    if (!this.cork || !this.cards.has(a) || !this.cards.has(b)) return;
    const [p, q] = [this.pin(a), this.pin(b)];
    this.slip.textContent = text;
    this.slip.className = `slip${ok ? ' good' : ''}`;
    this.slip.style.left = `clamp(8rem, ${(p[0] + q[0]) / 2}px, calc(100% - 8rem))`;
    this.slip.style.top = `max(2.2rem, ${(p[1] + q[1]) / 2 + 14}px)`;
    this.slip.hidden = ok;
    clearTimeout(this.slipTimer);
    this.slipTimer = window.setTimeout(() => (this.slip.hidden = true), 4200);
  }

  private thread(a: string, b: string): Thread | undefined {
    return this.team.threads.find((t) => joins([t.a, t.b], a, b));
  }

  private clue(id: string | null): Clue | undefined {
    return this.team.clues.find((c) => c.id === id);
  }

  private note(id: string | null): Note | undefined {
    return this.board.notes.find((n) => n.id === id);
  }

  private get ids(): string[] {
    return [...this.team.clues.map((c) => c.id), ...this.board.notes.map((n) => n.id)];
  }

  // Cards. Elements are kept from one update to the next, so nothing a player is dragging or typing is lost.

  private sync(): void {
    const cork = this.cork;
    if (!cork || !(this.pan ? this.view : cork)?.clientWidth) return;
    const ids = this.ids;
    this.count.textContent = this.team.items.length ? String(this.team.items.length) : '';
    if (this.pan) this.spread(ids.length + 2);
    const [W, H] = [cork.clientWidth, cork.clientHeight];
    const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const sizes: Size[] = SIZES.map(({ name, w, h }) => ({ name, w: Math.round(w * scale), h: Math.round(h * scale) }));
    const room = (s: Size) => Math.floor((W - GAP) / (s.w + GAP)) * Math.floor((H - GAP) / (s.h + GAP));
    this.size = (this.pan ? sizes[0] : undefined) ?? sizes.find((s) => room(s) >= ids.length + 2) ?? sizes.at(-1)!;
    cork.dataset.size = this.size.name;
    cork.style.setProperty('--w', `${this.size.w}px`);
    cork.style.setProperty('--h', `${this.size.h}px`);

    for (const [id, card] of this.cards) {
      if (ids.includes(id)) continue;
      card.remove();
      this.cards.delete(id);
    }
    // Finds are hung first, so that a conclusion can go between its two.
    const order = [...ids].sort((a, b) => Number(this.clue(a)?.style === 'insight') - Number(this.clue(b)?.style === 'insight'));
    for (const id of order) if (!this.board.spots[id]) this.hang(id);
    for (const id of ids) {
      if (!this.cards.has(id)) {
        const card = this.card(id);
        this.cards.set(id, card);
        cork.append(card);
      }
      this.move(id);
    }
    cork.querySelector('.empty')?.remove();
    if (!ids.length) cork.append(h('p', { className: 'empty' }, 'Nothing pinned yet. What you find in the room appears here.'));
    this.mark();
    this.drawStrings();
    if (!this.note(this.selected)) this.paint();
  }

  /** Under a finger the board is as large as its cards need, and starts zoomed out to show all of it. */
  private spread(count: number): void {
    const { pan, view } = this;
    // The keyboard covers the board for a moment. The cards must not move for that.
    if (!pan || !view?.clientWidth || !view.clientHeight || keyboardUp()) return;
    const [{ w, h: tall }] = SIZES;
    const fits = (s: number) => Math.floor((view.clientWidth / s - GAP) / (w + GAP)) * Math.floor((view.clientHeight / s - GAP) / (tall + GAP)) >= count;
    let least = 0.9;
    while (least > 0.25 && !fits(least)) least -= 0.01;
    pan.layout(least);
  }

  private card(id: string): HTMLElement {
    const clue = this.clue(id);
    const note = this.note(id);
    const title = clue?.title ?? 'My note';
    const face = h(
      'button',
      { type: 'button', className: 'card-face', 'aria-label': clue ? `${KIND[clue.style]}: ${title}` : title },
      clue && h('strong', {}, title),
      h('span', {}, clue?.text ?? (note!.text || 'Empty note')),
    );
    const tack = h('button', { type: 'button', className: 'tack', 'aria-label': `Tie string from ${title}`, title: 'Drag to another card' });
    const card = h('div', { className: `pin ${clue?.style ?? 'mine'}${this.landing.has(id) ? ' landing' : ''}`, 'data-id': id }, face, tack);
    this.landing.delete(id);
    this.handle(card, face, tack, id);
    return card;
  }

  private handle(card: HTMLElement, face: HTMLElement, tack: HTMLElement, id: string): void {
    let dragged = false;
    const tap = () => {
      if (dragged) return;
      if (this.tying || this.from) this.tieTo(id);
      else this.select(id);
    };
    face.addEventListener('click', tap);
    // Resting on a card reads it, moving on goes back to the chosen one. Never while a note is being written.
    const peek = () => {
      if (usingTouch() || (this.from && !usingPad()) || this.note(this.selected) || !this.clue(id)) return;
      this.peeked = id;
      this.paint();
      clearTimeout(this.peekTimer);
      this.peekTimer = window.setTimeout(() => this.read(id), 900);
    };
    const leave = () => {
      if (this.peeked !== id) return;
      clearTimeout(this.peekTimer);
      this.peeked = null;
      this.paint();
    };
    card.addEventListener('pointerenter', peek);
    card.addEventListener('pointerleave', leave);
    face.addEventListener('focus', peek);
    face.addEventListener('blur', leave);

    const carry = (down: PointerEvent) => {
      const cork = this.cork!;
      const start = this.board.spots[id]!;
      const from = this.at(down);
      const range: Point = [cork.clientWidth - this.size.w, cork.clientHeight - this.size.h];
      const lift = () => {
        dragged = true;
        card.classList.add('held');
      };
      const move = (e: PointerEvent) => {
        if (!dragged && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 5) return;
        lift();
        const to = this.at(e);
        const at = (i: 0 | 1) => Math.min(100, Math.max(0, start[i] + ((to[i] - from[i]) / Math.max(1, range[i])) * 100));
        this.board.spots[id] = [at(0), at(1)];
        this.move(id);
        this.pull(id);
      };
      if (isFinger(down)) lift();
      this.track(down, move, () => {
        card.classList.remove('held');
        if (!dragged) return;
        // Without a pointer resting on it nothing else would bring it out from under its neighbours.
        for (const other of this.cards.values()) other.classList.toggle('last', isFinger(down) && other === card);
        this.changed();
      });
    };
    face.addEventListener('pointerdown', (down) => {
      dragged = false;
      if (down.button || this.tying || this.from) return;
      if (!isFinger(down)) return carry(down);
      // A finger that slides moves the board. One that rests takes the card down.
      const waiting = new AbortController();
      const press = window.setTimeout(() => {
        waiting.abort();
        if (!this.cork || !this.pan?.hold()) return;
        if (!prefs.calm) navigator.vibrate?.(12);
        carry(down);
      }, PRESS);
      const give = (e: PointerEvent) => {
        if (e.type === 'pointermove' && !this.pan?.moved) return;
        clearTimeout(press);
        waiting.abort();
      };
      for (const type of ['pointermove', 'pointerup', 'pointercancel'] as const) window.addEventListener(type, give, { signal: waiting.signal });
    });

    let pulled = false;
    let finger = false;
    tack.addEventListener('pointerdown', (down) => {
      if (down.button) return;
      pulled = dragged = false;
      finger = isFinger(down);
      if (!finger) down.preventDefault();
      let drop = () => {};
      if (this.from || (finger && !this.pan?.rest(down, () => drop()))) return;
      let over: string | null = null;
      const move = (e: PointerEvent) => {
        if (!pulled && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < (finger ? 9 : 5)) return;
        if (!pulled) {
          pulled = true;
          this.pan?.hold();
          this.from = id;
          if (finger) this.selected = null;
          this.mark();
          this.say('Let go on the card it belongs with.');
        }
        this.loose = this.at(e);
        this.pullLoose();
        const now = this.under(e);
        if (now === over) return;
        over = now;
        for (const [other, element] of this.cards) element.classList.toggle('target', other === over && other !== id);
      };
      drop = this.track(down, move, (e) => {
        if (!pulled) return;
        const onto = this.under(e);
        this.loose = null;
        if (onto && onto !== id) return this.tieTo(onto);
        this.letGo();
        this.mark();
        if (finger) this.sayNothing();
        else this.say(this.lesson);
        this.drawStrings();
      });
    });
    tack.addEventListener('click', () => {
      if (pulled) return void (pulled = false);
      // From afar the pin covers much of its card, so a tap there means the card.
      if (finger) tap();
      else this.tieTo(id);
    });
  }

  /** Moves a card without a pointer, by a share of the board's width. */
  carry(id: string, dx: number, dy: number): void {
    const spot = this.board.spots[id];
    if (!this.cork || !spot) return;
    const within = (at: number) => Math.min(100, Math.max(0, at));
    this.board.spots[id] = [within(spot[0] + dx * 30), within(spot[1] + dy * 45)];
    this.move(id);
    this.pull(id);
    this.changed();
  }

  /** Where the pointer is on the board, whatever the zoom. */
  private at(e: PointerEvent): Point {
    const box = this.cork!.getBoundingClientRect();
    const scale = this.pan?.scale ?? 1;
    return [(e.clientX - box.left) / scale, (e.clientY - box.top) / scale];
  }

  /** Follows one pointer until it lets go. Returns what stops that early. */
  private track(down: PointerEvent, move: (e: PointerEvent) => void, end: (e: PointerEvent) => void): () => void {
    const done = new AbortController();
    const { signal } = done;
    let last = down;
    let frame = 0;
    const mine = (e: PointerEvent) => e.pointerId === down.pointerId;
    const stop = () => {
      done.abort();
      cancelAnimationFrame(frame);
    };
    const finish = (e: PointerEvent) => {
      if (!mine(e)) return;
      stop();
      if (this.cork) end(e);
      this.pan?.release();
    };
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!this.cork || !mine(e)) return;
        last = e;
        move(e);
      },
      { signal },
    );
    window.addEventListener('pointerup', finish, { signal });
    window.addEventListener('pointercancel', finish, { signal });
    if (!isFinger(down)) return stop;
    const follow = () => {
      if (last !== down && this.pan?.nudge(last.clientX, last.clientY)) move(last);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return stop;
  }

  private under(e: PointerEvent): string | null {
    return document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.pin')?.dataset.id ?? null;
  }

  private addNote(): void {
    if (this.board.notes.length >= MAX_NOTES) return this.say('The board has no room for more notes. Throw one away first.');
    const id = `n${Date.now().toString(36)}`;
    this.board.notes.push({ id, text: '' });
    this.changed();
    this.sync();
    this.select(id);
    this.side.querySelector('textarea')?.focus();
  }

  private throwAway(id: string): void {
    this.board.notes = this.board.notes.filter((n) => n.id !== id);
    this.board.links = this.board.links.filter((l) => !l.includes(id));
    delete this.board.spots[id];
    this.changed();
    this.select(null);
    this.sync();
  }

  // Places. A spot is a percentage of the room a card has to move in, so it is on the board at any window size.

  private move(id: string): void {
    const [x, y] = this.board.spots[id]!;
    const { style } = this.cards.get(id)!;
    style.left = `calc((100% - var(--w)) * ${x / 100})`;
    style.top = `calc((100% - var(--h)) * ${y / 100})`;
  }

  private corner(id: string): Point {
    const [x, y] = this.board.spots[id]!;
    return [(x / 100) * (this.cork!.clientWidth - this.size.w), (y / 100) * (this.cork!.clientHeight - this.size.h)];
  }

  private pin(id: string): Point {
    const [x, y] = this.corner(id);
    return [x + this.size.w / 2, y + 7];
  }

  /** Finds a free place for a new card: a conclusion near the middle of its string, anything else in reading order. */
  private hang(id: string): void {
    const { w, h: tall } = this.size;
    const [W, H] = [this.cork!.clientWidth - w, this.cork!.clientHeight - tall];
    const thread = this.team.threads.find((t) => t.insight === id && this.board.spots[t.a] && this.board.spots[t.b]);
    const [a, b] = thread ? [this.corner(thread.a), this.corner(thread.b)] : [];
    const goal = a && b && ([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 20] as Point);
    const taken = Object.keys(this.board.spots).filter((other) => this.ids.includes(other)).map((other) => this.corner(other));
    let best: Point = [GAP, GAP];
    let least = Infinity;
    const neat: Point = [w + GAP, tall + GAP];
    // The neat rows first. Cards of another size, or moved by hand, may be in the way of every one of those places.
    for (const step of goal ? [[14, 14] as Point] : [neat, [14, 14] as Point]) {
      if (least < OVERLAP) break;
      for (let y = GAP; y <= H; y += step[1]) {
        for (let x = GAP; x <= W; x += step[0]) {
          let cost = goal ? Math.hypot(x - goal[0], y - goal[1]) : (y / tall) * 20 + x / w;
          for (const [ox, oy] of taken) {
            const across = Math.min(x, ox) + w + 4 - Math.max(x, ox);
            const down = Math.min(y, oy) + tall + 4 - Math.max(y, oy);
            if (across > 0 && down > 0) cost += OVERLAP + across * down * 0.5;
          }
          if (cost < least) {
            least = cost;
            best = [x, y];
          }
        }
      }
    }
    this.board.spots[id] = [(best[0] / Math.max(1, W)) * 100, (best[1] / Math.max(1, H)) * 100];
    this.changed();
  }

  /** Deals everything into rows, with each conclusion beside the cards it came from. */
  private tidy(): void {
    const cork = this.cork;
    if (!cork) return;
    this.sync();
    const order = new Set<string>();
    for (const t of this.team.threads) for (const id of [t.a, t.insight, t.b]) order.add(id);
    for (const [a, b] of this.board.links) order.add(a).add(b);
    for (const id of this.ids) order.add(id);
    const ids = [...order].filter((id) => this.ids.includes(id));
    const columns = Math.max(1, Math.floor((cork.clientWidth - GAP) / (this.size.w + GAP)));
    const rows = Math.max(1, Math.ceil(ids.length / columns));
    const spread = Math.min(100 / Math.max(1, rows - 1), ((this.size.h + 34) / Math.max(1, cork.clientHeight - this.size.h)) * 100);
    ids.forEach((id, i) => {
      const row = Math.floor(i / columns);
      // Every other row runs backwards, so neighbours in the order stay neighbours on the board.
      const column = row % 2 ? columns - 1 - (i % columns) : i % columns;
      this.board.spots[id] = [1 + (columns > 1 ? (column / (columns - 1)) * 98 : 0), Math.min(98, 2 + row * spread * (rows > 1 ? 0.96 : 1))];
      this.move(id);
    });
    sfx('page');
    this.changed();
    this.drawStrings();
  }

  // String

  private letGo(): void {
    this.tying = false;
    this.from = null;
    this.loose = null;
  }

  private tieTo(id: string): void {
    sfx('tick');
    const from = this.from;
    if (!from) {
      this.from = id;
      if (usingTouch()) this.selected = null;
      const name = this.clue(id)?.title;
      this.say(usingPad() ? `${name ? `"${name}"` : 'This'} goes with? Press ${cap('tie')} on the other card, or ${cap('escape')} to stop.` : usingTouch() ? (name ? `"${name}" goes with? Tap the other card.` : 'Now tap the card it belongs with.') : 'Now click the card it belongs with, or press Esc.');
      return this.mark();
    }
    this.from = null;
    this.loose = null;
    // One string at a time: on a phone the step by step line covers the other buttons.
    if (usingTouch()) this.tying = false;
    if (from !== id) this.tie(from, id);
    else if (usingTouch()) this.sayNothing();
    else this.say(this.lesson);
    this.mark();
    this.drawStrings();
  }

  private tie(a: string, b: string): void {
    const proven = this.thread(a, b);
    if (proven) {
      this.select(proven.insight);
      return this.say('That string is already proven.', 'good');
    }
    if (this.board.links.some((l) => joins(l, a, b))) {
      this.board.links = this.board.links.filter((l) => !joins(l, a, b));
      this.changed();
      return this.say('String cut.');
    }
    if (this.board.links.length >= MAX_LINKS) return this.say('That is all the string there is. Cut one first.', 'no');
    this.board.links.push([a, b]);
    this.changed();
    const finds = [this.clue(a), this.clue(b)];
    if (finds.some((c) => !c || c.style === 'insight')) return this.say('Tied, for your eyes only. Tie two finds together to learn something new.');
    if (this.actions.link(a, b)) this.say('Tied.');
    else this.say('Tied. You are offline, so cut it and tie it again once you are back.', 'no');
  }

  private hanging(from: Point, to: Point): string {
    const sag = Math.min(34, Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.09);
    return `M${from} Q${(from[0] + to[0]) / 2},${(from[1] + to[1]) / 2 + sag} ${to}`;
  }

  private drawStrings(): void {
    if (!this.cork) return;
    this.drawn = [];
    const has = (id: string) => this.cards.has(id);
    const lit = (...ids: string[]) => (this.selected && ids.includes(this.selected) ? ' lit' : '');
    const string = (a: string, b: string, kind: string) => {
      if (!has(a) || !has(b)) return;
      const d = this.hanging(this.pin(a), this.pin(b));
      const parts = kind.startsWith('proven') ? [...(usingTouch() ? ['shade'] : []), kind, `${kind} twist`] : [kind];
      const paths = parts.map((part) => {
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', d);
        path.setAttribute('class', part);
        return path;
      });
      this.drawn.push({ a, b, paths });
    };
    for (const [a, b] of this.board.links) string(a, b, `own${lit(a, b)}`);
    for (const { a, b, insight } of this.team.threads) string(a, b, `proven${lit(a, b, insight)}`);
    this.strings.replaceChildren(...this.drawn.flatMap((s) => s.paths));
    this.strings.classList.toggle('choosing', this.drawn.some((s) => s.paths.some((p) => p.classList.contains('lit'))));
    this.pullLoose();
  }

  /** Redraws only the strings of a card that is on the move. */
  private pull(id: string): void {
    for (const { a, b, paths } of this.drawn) {
      if (a !== id && b !== id) continue;
      const d = this.hanging(this.pin(a), this.pin(b));
      for (const path of paths) path.setAttribute('d', d);
    }
  }

  private pullLoose(): void {
    if (!this.from || !this.loose) return this.looseLine.remove();
    this.looseLine.setAttribute('d', this.hanging(this.pin(this.from), this.loose));
    if (!this.looseLine.isConnected) this.strings.append(this.looseLine);
  }

  /** Shows what is new, chosen, searched for, or waiting for the other end of a string. */
  private mark(): void {
    const words = this.words.trim().toLowerCase();
    for (const [id, card] of this.cards) {
      const clue = this.clue(id);
      const text = clue ? `${clue.title} ${clue.text} ${clue.by}` : (this.note(id)?.text ?? '');
      card.classList.toggle('fresh', this.fresh.has(id));
      card.classList.toggle('chosen', id === this.selected);
      card.classList.toggle('tied', id === this.from);
      card.classList.toggle('dim', !!words && !text.toLowerCase().includes(words));
      card.classList.remove('target');
    }
    this.cork?.classList.toggle('tying', this.tying || !!this.from);
    this.root?.classList.toggle('tying', this.tying || !!this.from);
    this.tieButton?.setAttribute('aria-pressed', String(this.tying));
    this.drawStrings();
  }

  // The reading column

  private paint(): void {
    if (!this.cork) return;
    const id = this.peeked ?? this.selected;
    const clue = this.clue(id);
    const note = this.note(id);
    this.side.replaceChildren(
      h('div', { className: 'desk-card' }, ...(clue ? this.clueView(clue) : note ? this.noteView(note) : this.blankView())),
      this.pockets(this.team.items),
      h('button', { type: 'button', className: 'desk-close touch-only', onclick: () => this.showSheet('') }, 'Back to the board'),
    );
  }

  private tieFrom(id: string): HTMLElement {
    return h(
      'button',
      {
        type: 'button',
        className: 'quiet',
        onclick: () => {
          this.letGo();
          this.showSheet('');
          this.tieTo(id);
        },
      },
      'Tie string from this',
    );
  }

  private clueView(clue: Clue): HTMLElement[] {
    const threads = this.team.threads.filter((t) => t.insight === clue.id);
    const part = (id: string) => h('button', { type: 'button', className: 'link', onclick: () => this.select(id) }, this.clue(id)?.title ?? 'a card');
    const origin = threads.map((t) => h('p', {}, `${t.by} tied `, part(t.a), ' to ', part(t.b)));
    return [h('div', { className: 'about' }, ...(origin.length ? origin : [h('p', {}, `Found by ${clue.by}`)]), clue.style !== 'insight' && this.tieFrom(clue.id)), clueFace(clue)];
  }

  private noteView(note: Note): HTMLElement[] {
    const text = h('textarea', {
      value: note.text,
      maxLength: 400,
      placeholder: 'What do you make of it?',
      'aria-label': 'Your note',
      oninput: () => {
        note.text = text.value;
        const span = this.cards.get(note.id)?.querySelector('span');
        if (span) span.textContent = note.text || 'Empty note';
        this.changed();
      },
    });
    return [
      h(
        'div',
        { className: 'about' },
        this.tieFrom(note.id),
        h('button', { type: 'button', className: 'quiet', onclick: () => this.throwAway(note.id) }, 'Throw away'),
      ),
      h('article', { className: 'paper mine' }, text),
      h('p', { className: 'aside' }, 'Only you can see your notes.'),
    ];
  }

  private blankView(): HTMLElement[] {
    const finds = this.team.clues.filter((c) => c.style !== 'insight').length;
    const found = this.team.clues.length - finds;
    return [
      h(
        'div',
        { className: 'blank' },
        h('p', { className: 'mouse-only' }, usingPad() ? `Go to a card to read it here. ${cap('use')} keeps it here.` : 'Rest on a card to read it here. Click it to keep it here.'),
        h('p', { className: 'touch-only' }, 'Tap a card to read it here. Hold it to move it.'),
        finds > 0 && h('p', {}, `${plural(finds, 'find')} and ${plural(found, 'conclusion')} so far.`),
      ),
    ];
  }

  private pockets(items: Item[]): HTMLElement {
    return h(
      'section',
      { className: 'carried' },
      h('h3', {}, 'The team carries'),
      items.length ? h('dl', {}, ...items.flatMap((i) => [h('dt', {}, i.name), h('dd', {}, i.text)])) : h('p', {}, 'Nothing yet.'),
    );
  }
}
