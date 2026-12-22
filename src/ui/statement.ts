import { sfx } from '../audio.ts';
import type { Claim, Clue, LockView } from '../shared/protocol.ts';
import { usingPad, usingTouch } from '../touch.ts';
import { h, plural } from './dom.ts';
import type { Body } from './locks.ts';
import { clueFace } from './reading.ts';

type Draft = { pick: number; proof: string }[];

/**
 * The way out: every line needs an answer and a card that proves it. The paper on the left fills in as
 * the player works; the line being written is on the right. A phone shows one at a time: the lines, then the whole
 * paper to sign (data-step). The draft outlives the panel and a reload.
 */
export function statement(lock: Extract<LockView, { kind: 'statement' }>, cards: () => Clue[], draftKey: string, changed: () => void): Body & { proving(line: number): void } {
  const { questions } = lock;
  const lines = load();
  let at = Math.max(0, lines.findIndex((l) => !done(l)));
  let proving = false;
  /** On a phone: reading the whole paper over, instead of writing a line. */
  let paper = lines.every(done);

  function load(): Draft {
    const blank = questions.map(() => ({ pick: -1, proof: '' }));
    try {
      const kept = JSON.parse(sessionStorage.getItem(draftKey) ?? '[]') as Draft;
      return kept.length === questions.length ? kept : blank;
    } catch {
      return blank;
    }
  }
  function done(line: { pick: number; proof: string }): boolean {
    return line.pick >= 0 && line.proof !== '';
  }
  const cardOf = (id: string) => cards().find((c) => c.id === id);
  const unfinished = () => lines.filter((l) => !done(l) || !cardOf(l.proof)).length;
  const edited = () => {
    sessionStorage.setItem(draftKey, JSON.stringify(lines));
    draw();
    changed();
  };

  const sheet = h('ol', { className: 'sheet' });
  const desk = h('div', { className: 'line' });
  const root = h('div', { className: 'statement' }, sheet, desk);
  const read = (on: boolean) => {
    paper = on;
    draw();
  };
  const go = (to: number) => {
    at = to;
    proving = paper = false;
    draw();
    desk.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  };

  function sheetLine(i: number): HTMLElement {
    const line = lines[i]!;
    const proof = cardOf(line.proof);
    return h(
      'li',
      { className: done(line) ? 'done' : '' },
      h(
        'button',
        { type: 'button', 'aria-current': i === at ? 'step' : 'false', onclick: () => go(i) },
        h('span', { className: 'asked' }, questions[i]!.q),
        h('span', { className: 'answered' }, line.pick >= 0 ? questions[i]!.options[line.pick]! : ''),
        h('span', { className: 'proof' }, proof ? `Proof: ${proof.title}` : line.pick >= 0 ? 'No proof yet' : ''),
      ),
    );
  }

  function options(): HTMLElement[] {
    const line = lines[at]!;
    const proof = cardOf(line.proof);
    const last = at === questions.length - 1;
    return [
      h(
        'fieldset',
        {},
        h('legend', {}, questions[at]!.q),
        ...questions[at]!.options.map((option, n) =>
          h(
            'label',
            {},
            h('input', {
              type: 'radio',
              name: 'line',
              checked: n === line.pick,
              onchange: () => {
                line.pick = n;
                sfx('tick');
                edited();
                desk.querySelector<HTMLElement>('input:checked')?.focus({ preventScroll: true });
              },
            }),
            h('span', {}, option),
          ),
        ),
      ),
      h('h3', {}, 'What proves it?'),
      h(
        'button',
        { type: 'button', className: `slot${proof ? ` paper ${proof.style}` : ''}`, onclick: () => prove(true) },
        proof ? h('strong', {}, proof.title) : 'Choose a card from the board',
        proof && h('span', {}, proof.text),
      ),
      h(
        'div',
        { className: 'pager' },
        h('span', { className: 'touch-only' }, `${at + 1} of ${questions.length}`),
        h('button', { type: 'button', className: 'quiet', disabled: at === 0, onclick: () => go(at - 1) }, 'Line before'),
        h('button', { type: 'button', className: `next quiet${last ? ' last' : ''}`, disabled: last, onclick: () => go(at + 1) }, 'Next line'),
        h('button', { type: 'button', className: `over${last || !unfinished() ? '' : ' quiet'} phone-only`, onclick: () => read(true) }, 'Read it over'),
      ),
    ];
  }

  function picker(): HTMLElement[] {
    const all = cards();
    // Conclusions prove more than raw finds do, so they come first.
    const sorted = [...all.filter((c) => c.style === 'insight'), ...all.filter((c) => c.style !== 'insight')];
    const line = lines[at]!;
    const list = h(
      'div',
      { className: 'evidence', role: 'listbox', 'aria-label': 'Cards on the board' },
      ...sorted.map((clue) => {
        const card = clueFace(clue);
        card.querySelector('.picture')?.remove();
        return h(
          'button',
          {
            type: 'button',
            role: 'option',
            'aria-selected': String(clue.id === line.proof),
            onclick: () => {
              line.proof = clue.id;
              proving = false;
              sfx('page');
              edited();
              desk.querySelector<HTMLElement>('.slot')?.focus({ preventScroll: true });
            },
          },
          card,
        );
      }),
    );
    const search = h('input', {
      type: 'search',
      placeholder: 'Find a card',
      'aria-label': 'Find a card',
      oninput: () => {
        const words = search.value.toLowerCase();
        sorted.forEach((c, i) => ((list.children[i] as HTMLElement).hidden = !`${c.title} ${c.text}`.toLowerCase().includes(words)));
      },
    });
    return [
      h(
        'div',
        { className: 'picker-head' },
        h('p', {}, h('b', {}, questions[at]!.q), line.pick >= 0 && ` ${questions[at]!.options[line.pick]!}`),
        search,
        h('button', { type: 'button', className: 'quiet', onclick: () => prove(false) }, 'Back'),
      ),
      sorted.length ? h('div', { className: 'evidence-box' }, list) : h('p', {}, 'The board is empty. Go and find something first.'),
    ];
  }

  function prove(on: boolean): void {
    proving = on;
    draw();
    // Not the search field on touch: that would bring up the keyboard over the cards.
    if (on && usingPad()) desk.querySelector<HTMLElement>('.evidence button')?.focus({ preventScroll: true });
    else desk.querySelector<HTMLElement>(on ? (usingTouch() ? 'button' : 'input') : '.slot')?.focus({ preventScroll: true });
  }

  function draw(): void {
    sheet.replaceChildren(...questions.map((_, i) => sheetLine(i)));
    // The six lines are longer than the paper on a small screen.
    sheet.children[at]?.scrollIntoView({ block: 'nearest' });
    desk.replaceChildren(...(proving ? picker() : options()));
    desk.classList.toggle('proving', proving);
    root.dataset.step = paper ? 'paper' : proving ? 'proof' : 'line';
  }
  draw();

  return {
    root,
    action: 'Sign the statement',
    missing: () => (unfinished() ? `${plural(unfinished(), 'line')} to finish` : ''),
    read: (): Claim[] => lines.map((l) => ({ ...l })),
    key(e) {
      if (e.key !== 'Escape' || !proving) return false;
      prove(false);
      return true;
    },
    proving(line) {
      at = line;
      paper = false;
      prove(true);
    },
  };
}
