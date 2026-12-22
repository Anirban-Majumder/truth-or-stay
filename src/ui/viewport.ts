import { usingTouch } from '../touch.ts';

/**
 * Keeps the interface inside the part of the window that the on-screen keyboard leaves free. While someone types,
 * <html> has data-keyboard, and --view-h and --view-top say where the free part is (used by #ui in css/phone.css).
 */
const root = document.documentElement;
/** The most height seen at each width. Some browsers shrink the window itself for the keyboard, others only the view. */
const tallest = new Map<number, number>();
/** Less than this is a browser bar coming or going. */
const KEYBOARD = 110;

const field = (): HTMLElement | null => {
  const active = document.activeElement;
  return active instanceof HTMLTextAreaElement || (active instanceof HTMLInputElement && !['radio', 'checkbox', 'range'].includes(active.type)) ? active : null;
};

export const keyboardUp = (): boolean => 'keyboard' in root.dataset;

function fit(): void {
  const view = window.visualViewport;
  if (!view) return;
  const most = Math.max(tallest.get(innerWidth) ?? 0, innerHeight, view.height);
  tallest.set(innerWidth, most);
  const typing = field();
  if (usingTouch() && typing && view.scale < 1.05 && most - view.height > KEYBOARD) {
    root.dataset.keyboard = '';
    root.style.setProperty('--view-h', `${view.height}px`);
    root.style.setProperty('--view-top', `${view.offsetTop}px`);
    typing.scrollIntoView({ block: 'nearest' });
  } else if (keyboardUp()) {
    delete root.dataset.keyboard;
    root.style.removeProperty('--view-h');
    root.style.removeProperty('--view-top');
  }
}

window.visualViewport?.addEventListener('resize', fit);
window.visualViewport?.addEventListener('scroll', fit);
document.addEventListener('focusin', fit);
// The keyboard may stay for the next field.
document.addEventListener('focusout', () => setTimeout(fit, 60));
