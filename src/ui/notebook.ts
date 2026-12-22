import { sfx } from '../audio.ts';
import type { Board, Clue, Item, Note, ServerMessage, TeamState, Thread } from '../shared/protocol.ts';
import { h, plural } from './dom.ts';
import type { Panel } from './panels.ts';
import { clueFace, KIND } from './reading.ts';

const SVG = 'http://www.w3.org/2000/svg';
const GAP = 12;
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

type Point = [number, number];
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
  private cork: HTMLElement | null = null;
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

  constructor(actions: Actions) {
    this.actions = actions;
    this.strings.classList.add('strings');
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
          if (on) this.say('Click two cards to tie them. Tie the same two again to cut the string.');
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
        h('button', { type: 'button', onclick: close }, h('kbd', {}, 'N'), 'Back to the room'),
      ),
      h('div', { className: 'board-body' }, h('div', { className: 'cork-frame' }, cork, this.status), this.side),
    );
    this.say(LESSON);
    // Sizes are only known once the board is on screen.
    const watcher = new ResizeObserver(() => this.sync());
    watcher.observe(cork);
    this.paint();
    return {
      root,
      key: (e) => {
        if (e.key !== 'Escape' || !(this.tying || this.from)) return false;
        this.letGo();
        this.mark();
        this.say(LESSON);
        return true;
      },
      dispose: () => {
        watcher.disconnect();
        clearTimeout(this.peekTimer);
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
    if (!cork?.clientWidth) return;
    const ids = this.ids;
    const [W, H] = [cork.clientWidth, cork.clientHeight];
    const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const sizes: Size[] = SIZES.map(({ name, w, h }) => ({ name, w: Math.round(w * scale), h: Math.round(h * scale) }));
    const room = (s: Size) => Math.floor((W - GAP) / (s.w + GAP)) * Math.floor((H - GAP) / (s.h + GAP));
    this.size = sizes.find((s) => room(s) >= ids.length + 2) ?? sizes.at(-1)!;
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
    face.addEventListener('click', () => {
      if (dragged) return;
      if (this.tying || this.from) this.tieTo(id);
      else this.select(id);
    });
    // Resting on a card reads it, moving on goes back to the chosen one. Never while a note is being written.
    const peek = () => {
      if (this.from || this.note(this.selected) || !this.clue(id)) return;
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

    face.addEventListener('pointerdown', (down) => {
      dragged = false;
      if (down.button || this.tying || this.from) return;
      const cork = this.cork!;
      const start = this.board.spots[id]!;
      const range: Point = [cork.clientWidth - this.size.w, cork.clientHeight - this.size.h];
      const move = (e: PointerEvent) => {
        const [dx, dy] = [e.clientX - down.clientX, e.clientY - down.clientY];
        if (!dragged && Math.hypot(dx, dy) < 5) return;
        dragged = true;
        card.classList.add('held');
        const at = (i: 0 | 1, d: number) => Math.min(100, Math.max(0, start[i] + (d / Math.max(1, range[i])) * 100));
        this.board.spots[id] = [at(0, dx), at(1, dy)];
        this.move(id);
        this.drawStrings();
      };
      this.track(move, () => {
        card.classList.remove('held');
        if (dragged) this.changed();
      });
    });

    let pulled = false;
    tack.addEventListener('pointerdown', (down) => {
      if (down.button) return;
      down.preventDefault();
      pulled = false;
      if (this.from) return;
      const cork = this.cork!;
      const move = (e: PointerEvent) => {
        if (!pulled && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 5) return;
        if (!pulled) {
          pulled = true;
          this.from = id;
          this.mark();
          this.say('Let go on the card it belongs with.');
        }
        const box = cork.getBoundingClientRect();
        this.loose = [e.clientX - box.left, e.clientY - box.top];
        const over = this.under(e);
        for (const [other, element] of this.cards) element.classList.toggle('target', other === over && other !== id);
        this.drawStrings();
      };
      this.track(move, (e) => {
        if (!pulled) return;
        const over = this.under(e);
        this.loose = null;
        if (over && over !== id) return this.tieTo(over);
        this.letGo();
        this.mark();
        this.say(LESSON);
        this.drawStrings();
      });
    });
    tack.addEventListener('click', () => {
      if (pulled) return void (pulled = false);
      this.tieTo(id);
    });
  }

  private track(move: (e: PointerEvent) => void, end: (e: PointerEvent) => void): void {
    const done = new AbortController();
    const { signal } = done;
    const finish = (e: PointerEvent) => {
      done.abort();
      if (this.cork) end(e);
    };
    window.addEventListener('pointermove', (e) => this.cork && move(e), { signal });
    window.addEventListener('pointerup', finish, { signal });
    window.addEventListener('pointercancel', finish, { signal });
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
    const step: Point = goal ? [14, 14] : [w + GAP, tall + GAP];
    for (let y = GAP; y <= H; y += step[1]) {
      for (let x = GAP; x <= W; x += step[0]) {
        let cost = goal ? Math.hypot(x - goal[0], y - goal[1]) : (y / tall) * 20 + x / w;
        for (const [ox, oy] of taken) {
          const across = Math.min(x, ox) + w + 4 - Math.max(x, ox);
          const down = Math.min(y, oy) + tall + 4 - Math.max(y, oy);
          if (across > 0 && down > 0) cost += 400 + across * down * 0.5;
        }
        if (cost < least) {
          least = cost;
          best = [x, y];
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
      this.say('Now click the card it belongs with, or press Esc.');
      return this.mark();
    }
    this.from = null;
    this.loose = null;
    if (from !== id) this.tie(from, id);
    else this.say(LESSON);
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

  private drawStrings(): void {
    if (!this.cork) return;
    const paths: SVGPathElement[] = [];
    const string = (from: Point, to: Point, kind: string) => {
      const sag = Math.min(34, Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.09);
      const d = `M${from} Q${(from[0] + to[0]) / 2},${(from[1] + to[1]) / 2 + sag} ${to}`;
      for (const part of kind.startsWith('proven') ? [kind, `${kind} twist`] : [kind]) {
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', d);
        path.setAttribute('class', part);
        paths.push(path);
      }
    };
    const has = (id: string) => this.cards.has(id);
    const lit = (...ids: string[]) => (this.selected && ids.includes(this.selected) ? ' lit' : '');
    for (const [a, b] of this.board.links) if (has(a) && has(b)) string(this.pin(a), this.pin(b), `own${lit(a, b)}`);
    for (const { a, b, insight } of this.team.threads) if (has(a) && has(b)) string(this.pin(a), this.pin(b), `proven${lit(a, b, insight)}`);
    if (this.from && this.loose) string(this.pin(this.from), this.loose, 'loose');
    this.strings.replaceChildren(...paths);
    this.strings.classList.toggle('choosing', paths.some((p) => p.classList.contains('lit')));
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
        h('p', {}, 'Rest on a card to read it here. Click it to keep it here.'),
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
