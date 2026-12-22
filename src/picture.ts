/** Losing the picture this often in this time is no accident: the device is short of graphics memory. */
const OFTEN = 3;
const WINDOW_MS = 4 * 60_000;

/** Notes down one more loss. `kept` is what this returned last time. */
export function another(kept: string | null, now: number): { kept: string; often: boolean } {
  const before = (kept ?? '').split(',').map(Number).filter((at) => at && now - at < WINDOW_MS && at <= now);
  const all = [...before, now];
  return { kept: all.join(), often: all.length >= OFTEN };
}

/** Calls once the page is on the screen: at once, or when the player comes back to it. */
export function whenSeen(run: () => void): void {
  if (!document.hidden) return run();
  const seen = () => {
    if (document.hidden) return;
    document.removeEventListener('visibilitychange', seen);
    run();
  };
  document.addEventListener('visibilitychange', seen);
}
