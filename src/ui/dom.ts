import { usingTouch } from '../touch.ts';

type Child = Node | string | false | null | undefined;
type Props = Record<string, unknown>;

/** Builds an element. Text goes in as text nodes, so nothing a player types is ever read as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value as EventListener);
    else if (key.startsWith('data-') || key.startsWith('aria-') || key === 'role' || key === 'style') element.setAttribute(key, String(value));
    else (element as unknown as Props)[key] = value;
  }
  element.append(...children.filter((c): c is Node | string => c !== false && c !== null && c !== undefined));
  return element;
}

/** A drawing from our own source code. Never pass it anything a player or the server wrote. */
export function drawing(viewBox: string, markup: string, className = ''): SVGSVGElement {
  const box = document.createElement('div');
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" class="${className}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${markup}</svg>`;
  return box.firstElementChild as SVGSVGElement;
}

/** The same colours as PLAYER_COLOURS in world/avatar.ts, repeated so that the front page need not load three.js. */
const COLOURS = ['#e8a317', '#3fa7d6', '#d1495b', '#59cd90', '#b388eb', '#f4f1de'];
export const colourOf = (seat: number): string => COLOURS[seat % COLOURS.length]!;
export const dot = (seat: number): HTMLElement => h('i', { className: 'dot', style: `background:${colourOf(seat)}`, 'aria-hidden': 'true' });

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export function copy(text: string, button: HTMLButtonElement, what: 'url' | 'text' = 'url'): void {
  // A phone passes a link on to a chat, not to a clipboard.
  if (usingTouch() && navigator.share) return void navigator.share({ title: 'Mystery Rooms', [what]: text }).catch(() => {});
  const said = button.textContent;
  const byHand = () => void prompt(what === 'url' ? 'Copy this link' : 'Copy this text', text);
  // Without HTTPS there is no clipboard, so show the text to copy by hand.
  if (!navigator.clipboard) return byHand();
  navigator.clipboard.writeText(text).then(() => {
    button.textContent = 'Copied';
    button.disabled = true;
    setTimeout(() => {
      button.textContent = said;
      button.disabled = false;
    }, 1600);
  }, byHand);
}
