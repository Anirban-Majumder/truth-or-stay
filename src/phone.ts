import { usingPad, usingTouch } from './touch.ts';

/** What a phone or tablet needs from the browser around the game: the whole screen, sideways, and awake. */

type Turnable = ScreenOrientation & { lock?(to: string): Promise<void> };

const standalone = (): boolean => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** A laptop with a touch screen keeps its window. */
const handheld = (): boolean => usingTouch() && matchMedia('(pointer: coarse)').matches;

/** Call from a tap. Browsers that cannot, such as Safari on an iPhone, do nothing. */
export async function fillScreen(): Promise<void> {
  if (!handheld()) return;
  try {
    if (!document.fullscreenElement && !standalone() && document.fullscreenEnabled) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as Turnable | undefined)?.lock?.('landscape');
  } catch {
    // Refused. The game works in a page too, and says so when the phone is upright.
  }
}

/** When the whole screen was last given up, and whether that was for another app. */
let leftAt = -Infinity;
let taken = false;
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) taken = false;
  else leftAt = performance.now();
});
document.addEventListener('visibilitychange', () => {
  // The two come in either order. Whoever leaves the whole screen while looking at the game means to.
  if (document.hidden) taken ||= !!document.fullscreenElement || performance.now() - leftAt < 2000;
});
addEventListener('pointerup', () => void (taken && !document.fullscreenElement && fillScreen()));

/** An iPhone only gives the whole screen to pages started from the home screen. Said once. */
export function homeScreenTip(): string | null {
  if (!handheld() || standalone() || document.fullscreenEnabled || localStorage.getItem('mr:tip')) return null;
  localStorage.setItem('mr:tip', '1');
  return 'For a full screen next time: Share, then Add to Home Screen.';
}

let wanted = false;
let lock: WakeLockSentinel | null = null;
let asking = false;

async function hold(): Promise<void> {
  if (!wanted || lock || asking || document.hidden || !(usingTouch() || usingPad()) || !('wakeLock' in navigator)) return;
  asking = true;
  try {
    const got = await navigator.wakeLock.request('screen');
    if (!wanted) return void got.release();
    lock = got;
    // The browser takes it back when the page is hidden.
    got.addEventListener('release', () => lock === got && (lock = null));
  } catch {
    // Low battery, or not before the first tap. The next tap asks again.
  } finally {
    asking = false;
  }
}

/** Keeps the screen from going dark while a room is being played. */
export function stayAwake(on: boolean): void {
  wanted = on;
  if (on) return void hold();
  void lock?.release();
  lock = null;
}
document.addEventListener('visibilitychange', () => void hold());
window.addEventListener('pointerup', () => void hold());

// Safari pinches and opens menus whatever the style sheet says.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => {
  if (usingTouch() && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) e.preventDefault();
});
