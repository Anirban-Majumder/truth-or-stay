import { h } from './dom.ts';
import type { Panel } from './panels.ts';

/**
 * Shows a panel over everything else, on the front page and above the menu of a room alike. The browser's own dialog
 * keeps Tab inside, makes the rest unreachable and gives the focus back at the end.
 * `dismissed` runs when the player left with Esc instead of a button.
 */
export function sheet(make: (close: () => void) => Panel, dismissed?: () => void): () => void {
  const close = () => {
    if (!dialog.isConnected) return;
    dialog.close();
    dialog.remove();
    panel.dispose?.();
  };
  const panel = make(close);
  // The dialog takes the name and the role, so that they are not read out twice.
  const label = panel.root.getAttribute('aria-label') ?? '';
  for (const name of ['role', 'aria-label']) panel.root.removeAttribute(name);
  const dialog = h('dialog', { className: 'front-sheet', 'aria-label': label }, panel.root);
  dialog.addEventListener('keydown', (e) => {
    // The room underneath must not walk or open its board.
    e.stopPropagation();
    if (panel.key?.(e)) e.preventDefault();
  });
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
    dismissed?.();
  });
  document.body.append(dialog);
  dialog.showModal();
  panel.root.focus({ preventScroll: true });
  return close;
}
