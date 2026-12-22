/**
 * The back gesture of a phone, and the back button of a browser, would throw a player out of a running game. While the
 * guard stands they do what Esc does instead. Returns the way to lift it.
 */
export function guardBack(back: () => void): () => void {
  // One entry to go back from, so that going back stays on this page.
  const stand = () => history.pushState(null, '');
  const popped = () => {
    stand();
    back();
  };
  stand();
  addEventListener('popstate', popped);
  return () => removeEventListener('popstate', popped);
}
