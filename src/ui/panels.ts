import { sfx } from '../audio.ts';
import { prefs } from '../preferences.ts';
import type { Clue, LockAnswer, LockView, ServerMessage } from '../shared/protocol.ts';
import { capOf } from './caps.ts';
import { h } from './dom.ts';
import { clock, colors, digits, pick, switches, tune, word, type Body } from './locks.ts';
import { statement } from './statement.ts';

export type Panel = {
  root: HTMLElement;
  /** True when the key was used up. The app then does nothing else with it. */
  key?(e: KeyboardEvent): boolean;
  dispose?(): void;
};

type Talk = Extract<ServerMessage, { t: 'talk' }>;

const asked = new Set<string>();

/** A conversation, kept at the bottom so the person you are talking to stays in view. */
export function dialogue(talk: Talk, ask: (topic: string) => void, close: () => void): Panel {
  const reply = talk.lines.join('\n\n');
  const lines = h('p', { className: 'speech', 'aria-hidden': 'true' });
  // The words not said yet hold their place, so the box does not grow while someone talks.
  const said = h('span');
  const unsaid = h('span', { className: 'unsaid' });
  lines.append(said, unsaid);
  let shown = 0;
  const show = (to: number) => {
    shown = to;
    said.textContent = reply.slice(0, shown);
    unsaid.textContent = reply.slice(shown);
    if (shown >= reply.length) clearInterval(timer);
  };
  const timer = window.setInterval(() => show(shown + 2), 24);
  if (prefs.calm) show(reply.length);
  else show(0);
  if (reply) sfx('voice');
  const choose = (id: string) => {
    if (id !== 'nudge') asked.add(`${talk.npc} ${id}`);
    ask(id);
  };
  const root = h(
    'section',
    { className: 'dialogue', role: 'dialog', 'aria-label': talk.name, tabIndex: -1, onclick: () => show(reply.length) },
    h('h2', {}, talk.name),
    lines,
    h('p', { className: 'hush', role: 'status' }, reply),
    h(
      'div',
      { className: `topics${talk.topics.length > 4 ? ' many' : ''}` },
      ...talk.topics.map((t, i) =>
        h(
          'button',
          { type: 'button', className: asked.has(`${talk.npc} ${t.id}`) ? 'asked' : '', onclick: () => choose(t.id) },
          i < 9 && h('kbd', {}, String(i + 1)),
          h('span', {}, t.label),
        ),
      ),
      h('button', { type: 'button', onclick: close }, capOf('escape'), h('span', {}, 'Goodbye')),
    ),
  );
  return {
    root,
    key(e) {
      if (e.key === ' ' && shown < reply.length) {
        show(reply.length);
        return true;
      }
      const topic = /^[1-9]$/.test(e.key) && talk.topics[Number(e.key) - 1];
      if (!topic) return false;
      if (!e.repeat) choose(topic.id);
      return true;
    },
    dispose: () => clearInterval(timer),
  };
}

type Result = Pick<Extract<ServerMessage, { t: 'result' }>, 'ok' | 'hunch' | 'message'>;
export type LockPanel = Panel & { id: string; result(result: Result, jammedFor: number): void };

export function lockPanel(
  lock: LockView,
  jammedFor: number,
  actions: { submit(value: LockAnswer): void; close(): void; board(): void; cards(): Clue[]; draftKey: string },
): LockPanel & { body: Body } {
  const note = h('p', { className: 'verdict', role: 'status' });
  const go = h('button', { type: 'submit' });
  let jammedTo = performance.now() + jammedFor;
  let solved = false;
  const tick = () => {
    const left = Math.ceil((jammedTo - performance.now()) / 1000);
    const missing = body.missing?.() ?? '';
    go.disabled = left > 0 || missing !== '';
    go.textContent = left > 0 ? `Jammed for ${left} s` : missing || body.action;
  };
  const make = (): Body => {
    const changed = () => queueMicrotask(tick);
    switch (lock.kind) {
      case 'digits':
        return digits(lock, changed);
      case 'word':
        return word(lock, changed);
      case 'colors':
        return colors(lock, changed);
      case 'clock':
        return clock(changed);
      case 'switches':
        return switches(lock, changed);
      case 'tune':
        return tune(lock, changed);
      case 'pick':
        return pick(lock, changed);
      case 'statement':
        return statement(lock, actions.cards, actions.draftKey, changed);
    }
  };
  const body = make();
  const timer = window.setInterval(tick, 250);
  tick();

  const form = h(
    'form',
    {
      onsubmit: (e: Event) => {
        e.preventDefault();
        if (solved || go.disabled) return;
        note.textContent = '';
        actions.submit(body.read());
      },
    },
    body.root,
    note,
    h(
      'div',
      { className: 'actions' },
      h('button', { type: 'button', className: 'quiet', onclick: actions.board }, 'Evidence board'),
      h('button', { type: 'button', className: 'quiet', onclick: actions.close }, 'Step back'),
      go,
    ),
  );
  const root = h(
    'section',
    { className: `lock ${lock.kind}`, role: 'dialog', 'aria-label': lock.title, tabIndex: -1 },
    h('h2', {}, lock.title),
    h('p', { className: 'lock-prompt' }, lock.prompt),
    form,
  );

  return {
    id: lock.id,
    root,
    body,
    key(e) {
      if (e.key === 'Enter' && body.enter && !(e.target as HTMLElement).closest?.('.actions')) {
        form.requestSubmit();
        return true;
      }
      return body.key?.(e) ?? false;
    },
    dispose: () => clearInterval(timer),
    result({ ok, hunch, message }, jammedLeft) {
      note.textContent = message;
      note.className = `verdict ${ok ? 'good' : hunch ? 'hunch' : 'wrong'}`;
      if (ok) {
        solved = true;
        sfx('unlock');
        go.hidden = true;
        body.root.inert = true;
        setTimeout(actions.close, 2600);
        return;
      }
      sfx(hunch ? 'page' : 'refused');
      jammedTo = performance.now() + jammedLeft;
      tick();
      if (hunch) return;
      root.classList.remove('shake');
      void root.offsetWidth;
      root.classList.add('shake');
    },
  };
}
