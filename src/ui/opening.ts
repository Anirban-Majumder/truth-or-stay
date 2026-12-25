import { onPref, prefs } from '../preferences.ts';
import { usingTouch } from '../touch.ts';
import { h } from './dom.ts';
import { clamp, makeSign, SIGN, type Moments, type Sign } from './sign.ts';

/**
 * The name of the game on the front page. The first time in a visit it is built up over the whole window and then flies to
 * its place; after that it hangs there, and its lights run.
 */
const SEEN = 'mr:opened';
const WIDE = SIGN.right - SIGN.left;
const TALL = SIGN.bottom - SIGN.top;
/** Longest wait for the letters. Nobody should sit in front of a black window. */
const PATIENCE_MS = 1500;
/** What a canvas may cost: a large screen gets a slightly coarser picture for the few seconds of the opening. */
const MOST_PIXELS = 1.8e6;

const AGO = -99;
const LIT: Moments = { letters: Array(5).fill(AGO), string: AGO, keys: Array(4).fill(AGO), snap: Infinity, chase: 4, remains: 0.55 };
const BUILD: Moments = { letters: [0.2, 0.33, 0.46, 0.59, 0.72], string: 1, keys: [1.35, 1.55, 1.75, 1.95], snap: Infinity };
const LINE_AT = 2.25;
const FLY_AT = 3.5;
const FLIGHT = 0.7;
/** Whatever happens, the front page can be used after this long. */
const LIMIT_MS = 8000;

let sign: Promise<Sign> | undefined;
const theSign = (): Promise<Sign> => (sign ??= makeSign());
const seconds = (): number => performance.now() / 1000;

/** Sets a canvas up to draw the sign with its frame at this place, in pixels of the canvas. */
function place(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.setTransform(scale, 0, 0, scale, x - SIGN.left * scale, y - SIGN.top * scale);
}

export type Logo = { root: HTMLElement; canvas: HTMLCanvasElement; /** The lights fail, and come back. */ fail(on: boolean): void };

/** The heading of the front page. The words are there for screen readers, and for everybody if the sign cannot be drawn. */
export function logo(): Logo {
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const root = h('h1', { className: 'sign' }, h('span', {}, 'Truth or Stay'), canvas);
  const ctx = canvas.getContext('2d')!;
  let moments = LIT;
  let changed = AGO;
  let shown = '';
  let timer = 0;
  let hung = false;

  theSign().then(
    (sign) => {
      const paint = () => {
        clearTimeout(timer);
        if (canvas.isConnected) hung = true;
        // The page has moved on.
        else if (hung) return forget();
        const now = seconds();
        const moving = !prefs.calm && now - changed < 1.6;
        const width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 3));
        const state = `${width} ${moments.snap < now} ${prefs.calm ? 0 : Math.floor(now * LIT.chase!) % 3}`;
        if (width && (moving || state !== shown)) {
          shown = state;
          canvas.width = width;
          canvas.height = Math.round((width * TALL) / WIDE);
          place(ctx, 0, 0, width / WIDE);
          // Without movement the bulbs hold still in one step of their run, and failed lights have been out for a while.
          const t = !prefs.calm ? now : moments.snap < now ? moments.snap + 9 : 0;
          sign.draw(ctx, t, moments, width / WIDE);
        }
        if (moving) requestAnimationFrame(paint);
        else timer = window.setTimeout(paint, prefs.calm ? 500 : 1000 / LIT.chase! / 2);
      };
      const forget = onPref((name) => name === 'calm' && paint());
      paint();
    },
    () => root.classList.add('plain'),
  );
  return {
    root,
    canvas,
    fail(on) {
      const now = seconds();
      if (on === moments.snap < Infinity) return;
      changed = now;
      moments = on ? { ...LIT, snap: now } : { ...LIT, letters: [0, 0.07, 0.14, 0.21, 0.28].map((d) => now + d), string: now + 0.45 };
    },
  };
}

/** Whether this visit begins with the sign being built. Never for test robots, which ask for WebGL 2 and are in a hurry. */
function wanted(): boolean {
  const asked = new URLSearchParams(location.search);
  if (asked.has('opening')) return true;
  return !prefs.calm && !asked.has('webgl') && !sessionStorage.getItem(SEEN);
}

/** Covers `front` until the sign has reached its place in it. */
export function opening(front: HTMLElement, { canvas: target }: Logo): void {
  if (!wanted()) return;
  sessionStorage.setItem(SEEN, '1');
  const canvas = h('canvas');
  const line = h('p', { className: 'oath' }, 'Prove what really happened, or never leave.');
  const skip = h('p', { className: 'skip-it' }, usingTouch() ? 'Tap to skip' : 'Click or press a key to skip');
  const root = h('div', { className: 'opening', 'aria-hidden': 'true' }, canvas, line, skip);
  const ctx = canvas.getContext('2d')!;
  front.dataset.opening = 'dark';
  document.body.append(root);

  let begun = 0;
  let fly = FLY_AT;
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(limit);
    root.remove();
    delete front.dataset.opening;
    window.removeEventListener('keydown', hurry, true);
  };
  /** Straight to the front page, from wherever the opening is. */
  const hurry = () => {
    if (!begun) return end();
    fly = Math.min(fly, seconds() - begun);
  };
  root.addEventListener('pointerdown', hurry);
  window.addEventListener('keydown', hurry, true);
  const late = window.setTimeout(end, PATIENCE_MS);
  const limit = window.setTimeout(end, LIMIT_MS);

  theSign().then((sign) => {
    if (over) return;
    clearTimeout(late);
    const frame = () => {
      if (over) return;
      // Something else has taken the place of the front page, or its sign has nowhere to go.
      if (!target.isConnected || !target.clientWidth) return end();
      begun ||= seconds();
      const t = seconds() - begun;
      const [width, height] = [root.clientWidth, root.clientHeight];
      const fine = Math.min(devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (width * height)));
      const size = [Math.round(width * fine), Math.round(height * fine)] as const;
      if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;

      const part = clamp((t - fly) / FLIGHT);
      if (part >= 1) return end();
      const flown = part * part * (3 - 2 * part);
      const moments = part ? LIT : BUILD;
      if (part && front.dataset.opening === 'dark') front.dataset.opening = 'light';
      root.classList.toggle('flying', part > 0);
      line.classList.toggle('show', t > LINE_AT && !part);

      const bulbs = Math.min(1, sign.level(t, moments));
      const torch = part ? 1 : clamp((t - BUILD.keys[0]!) * 4);
      const { width: w, height: hi } = canvas;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, hi);
      // The front page lies in the dark behind it, the tent on the left and the tiles on the right.
      const dark = (light: number) => `rgb(5 4 5 / ${(1 - light) * (1 - flown)})`;
      const shade = ctx.createLinearGradient(0, 0, w, hi * 0.35);
      shade.addColorStop(0, dark(bulbs * 0.62));
      shade.addColorStop(0.42, dark(bulbs * 0.3));
      shade.addColorStop(0.58, dark(torch * 0.35));
      shade.addColorStop(1, dark(torch * 0.7));
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, hi);

      const big = Math.min((w * 0.86) / WIDE, (hi * 0.66) / TALL);
      const [x, y] = [(w - WIDE * big) / 2, (hi - TALL * big) / 2 - hi * 0.04];
      const home = target.getBoundingClientRect();
      const small = (home.width * fine) / WIDE;
      const scale = mix(big, small, flown);
      const blow = part ? 0 : [...BUILD.keys, BUILD.string + 0.14].reduce((sum, at) => sum + (t >= at ? Math.exp(-(t - at) * 15) : 0), 0) * 8 * big;
      place(ctx, mix(x, home.left * fine, flown) + Math.sin(t * 91) * blow, mix(y, home.top * fine, flown) + Math.cos(t * 77) * blow, scale);
      sign.draw(ctx, part ? seconds() : t, moments, scale);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, end);
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
