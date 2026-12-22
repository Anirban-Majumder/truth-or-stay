import type { ServerMessage } from '../shared/protocol.ts';
import { colourOf, h } from './dom.ts';

export type Line = Omit<Extract<ServerMessage, { t: 'chat' }>, 't'>;

const KEPT = 40;

/** What the team says to each other: always open in the lobby, folded away in the room. */
export class Chat {
  private log = h('div', { className: 'chat-log', role: 'log', 'aria-label': 'Chat' });
  private input = h('input', { type: 'text', maxLength: 200, 'aria-label': 'Message to the team', placeholder: 'Say something to the team', autocomplete: 'off', enterKeyHint: 'send' });
  private form: HTMLFormElement;
  readonly root: HTMLElement;

  constructor(say: (text: string) => void, history: Line[], folded: boolean) {
    this.form = h(
      'form',
      {
        hidden: folded,
        onsubmit: (e: Event) => {
          e.preventDefault();
          const text = this.input.value.trim();
          if (text) say(text);
          this.input.value = '';
          if (folded) this.close();
        },
      },
      this.input,
      // Pressing the button must not take the focus: that would fold the chat away before the message is sent.
      h('button', { type: 'submit', className: 'quiet', onmousedown: (e: Event) => e.preventDefault() }, 'Send'),
    );
    this.root = h('div', { className: `chat${folded ? ' folded' : ''}` }, this.log, this.form);
    if (folded) this.input.addEventListener('blur', () => this.close());
    for (const line of history) this.add(line, true);
  }

  add({ from, color, text }: Line, old = false): void {
    const line = h('p', { className: old ? 'old' : '' }, h('b', { style: `color:${colourOf(color)}` }, h('bdi', {}, from)), ' ', h('bdi', {}, text));
    this.log.append(line);
    while (this.log.childElementCount > KEPT) this.log.firstElementChild!.remove();
    this.log.scrollTop = this.log.scrollHeight;
    setTimeout(() => line.classList.add('old'), 9000);
  }

  open(): void {
    this.form.hidden = false;
    this.root.classList.add('open');
    this.input.focus();
    this.log.scrollTop = this.log.scrollHeight;
  }

  close(): void {
    if (this.form.hidden) return;
    this.form.hidden = true;
    this.root.classList.remove('open');
    this.input.blur();
  }
}
