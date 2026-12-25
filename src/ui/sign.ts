/**
 * The name of the game as a sign: circus bulbs spell "Truth", red string carries the "or", and a typewriter has hammered in
 * "Stay". Drawn on a canvas for the front page and, at the same size as here, for the trailer.
 */
export const SIGN = { width: 1280, height: 720, left: 34, top: 96, right: 1246, bottom: 644 } as const;

/** When things happen, in seconds. After `snap` the string is torn, the bulbs are dead, and only "Stay" is left. */
export type Moments = {
  letters: readonly number[];
  string: number;
  keys: readonly number[];
  snap: number;
  /** Steps a second in which the light runs through the bulbs. */
  chase?: number;
  /** How much of the dead bulbs can still be seen, 0 to 1. */
  remains?: number;
};
export type Sign = {
  /** `scale` is how much larger or smaller than SIGN the canvas has been set to draw. */
  draw(ctx: Pen, t: number, moments: Moments, scale?: number): void;
  /** How brightly the bulbs burn together, about 1 when all do. */
  level(t: number, moments: Moments): number;
};

type Pen = CanvasRenderingContext2D;
type Bulb = { x: number; y: number; letter: number; dies: number; phase: number };
type Letter = { char: string; x: number; width: number };

export const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));
export const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
/** The same "chance" every time. */
export const chance = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

export const canvasOf = (width: number, height: number) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })!] as const;
};

const TRUTH = { size: 262, left: 62, base: 335 };
const STAY = { size: 252, right: 1216, base: 565 };

/** Fails if the letters cannot be loaded. */
export async function makeSign(): Promise<Sign> {
  const faces = await Promise.all(['Rye', 'Special Elite', 'Caveat'].map((f) => document.fonts.load(`80px "${f}"`)));
  if (faces.some((f) => !f.length)) throw new Error('The letters of the sign are missing');
  const [, measure] = canvasOf(1, 1);
  const lettersOf = (word: string, font: string, size: number): { letters: Letter[]; width: number } => {
    measure.font = `${size}px "${font}"`;
    const letters = [...word].map((char, i) => ({ char, x: measure.measureText(word.slice(0, i)).width, width: measure.measureText(char).width }));
    return { letters, width: measure.measureText(word).width };
  };
  const truth = lettersOf('Truth', 'Rye', TRUTH.size);
  const stay = lettersOf('Stay', 'Special Elite', STAY.size);
  const stayLeft = STAY.right - stay.width;
  const pins = [
    { x: TRUTH.left + truth.width - 122, y: TRUTH.base - 197 },
    { x: STAY.right - 40, y: STAY.base - 158 },
  ] as const;
  const bulbs = truth.letters.flatMap((letter, i) => bulbsIn(letter, i));

  const [glow, shine] = canvasOf(128, 128);
  const light = shine.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, colour] of [[0, 'rgb(255 214 130 / 0.85)'], [0.12, 'rgb(255 176 74 / 0.42)'], [0.4, 'rgb(255 120 30 / 0.11)'], [1, 'rgb(255 90 10 / 0)']] as const) light.addColorStop(at, colour);
  shine.fillStyle = light;
  shine.fillRect(0, 0, 128, 128);

  /** Bulbs sit in the middle of the strokes: the points furthest from any edge first, and none too close to another. */
  function bulbsIn(letter: Letter, index: number): Bulb[] {
    const [, draw] = canvasOf(Math.ceil(letter.width) + 20, 300);
    const { width, height } = draw.canvas;
    draw.font = `${TRUTH.size}px "Rye"`;
    draw.fillText(letter.char, 10, 240);
    const alpha = draw.getImageData(0, 0, width, height).data;
    const deep = new Float32Array(width * height);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : deep[y * width + x]!);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (alpha[(y * width + x) * 4 + 3]! > 128) deep[y * width + x] = Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
    const spots: [number, number, number][] = [];
    for (let y = height - 1; y >= 0; y--)
      for (let x = width - 1; x >= 0; x--) {
        const here = at(x, y);
        if (!here) continue;
        const depth = Math.min(here, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
        deep[y * width + x] = depth;
        if (depth > 7) spots.push([depth, x, y]);
      }
    spots.sort((a, b) => b[0] - a[0]);
    const kept: [number, number][] = [];
    for (const [, x, y] of spots) if (kept.every(([a, b]) => Math.hypot(a - x, b - y) > 23)) kept.push([x, y]);
    return kept.map(([x, y], i) => ({ x: TRUTH.left + letter.x + x - 10, y: TRUTH.base + y - 240, letter: index, dies: 0.04 + chance(index * 50 + i) * 0.42, phase: Math.round((x + y) / 23) }));
  }

  /** How bright a bulb burns. It stutters on, runs in a chase, and goes out with a last flash. */
  function burning(bulb: Bulb, t: number, { letters, snap, chase: pace = 9 }: Moments): number {
    const since = t - letters[bulb.letter]!;
    if (since < 0) return 0;
    if (since < 0.12) return chance(Math.floor(since * 30) + bulb.phase * 3) > 0.45 ? 1.25 : 0.15;
    if (t >= snap + bulb.dies) return t < snap + bulb.dies + 0.05 ? 1.9 : Math.max(0, 0.22 - (t - snap - bulb.dies) * 0.5);
    const chase = (Math.floor(t * pace) + bulb.phase) % 3 === 0 ? 1.18 : 0.8;
    return t > snap ? chase * (0.4 + chance(Math.floor(t * 30) + bulb.phase) * 0.8) : chase;
  }

  function drawTruth(ctx: Pen, t: number, moments: Moments): void {
    const { snap, remains = 0 } = moments;
    /** The dead sign sinks into the dark, all of it or nearly. */
    const seen = t > snap ? Math.max(remains, clamp(1 - (t - snap - 0.35) * 2.4)) : clamp((t - moments.letters[0]! + 0.25) * 3);
    if (!seen) return;
    ctx.font = `${TRUTH.size}px "Rye"`;
    ctx.lineJoin = 'round';
    truth.letters.forEach((letter, i) => {
      const own = bulbs.filter((b) => b.letter === i);
      const level = own.reduce((sum, b) => sum + burning(b, t, moments), 0) / own.length;
      const x = TRUTH.left + letter.x;
      ctx.globalAlpha = seen;
      // The box of a fairground sign: its side, its rim, its red face.
      ctx.fillStyle = `rgb(${24 + level * 46} ${8 + level * 12} ${7 + level * 8})`;
      for (let d = 12; d > 0; d--) ctx.fillText(letter.char, x + d * 0.8, TRUTH.base + d);
      ctx.strokeStyle = `rgb(${60 + level * 185} ${46 + level * 145} ${30 + level * 78})`;
      ctx.lineWidth = 7;
      ctx.strokeText(letter.char, x, TRUTH.base);
      ctx.fillStyle = `rgb(${38 + level * 118} ${9 + level * 15} ${9 + level * 12})`;
      ctx.fillText(letter.char, x, TRUTH.base);
      ctx.globalAlpha = 1;
    });
    for (const b of bulbs) {
      const level = burning(b, t, moments);
      ctx.globalAlpha = seen;
      ctx.fillStyle = level > 0.3 ? '#fff4d2' : `rgb(${70 + level * 300} ${52 + level * 200} 40)`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5.4, 0, 7);
      ctx.fill();
      ctx.globalAlpha = clamp(level * 0.75);
      ctx.globalCompositeOperation = 'lighter';
      const size = 74 + level * 34;
      ctx.drawImage(glow, b.x - size / 2, b.y - size / 2, size, size);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }

  function drawStay(ctx: Pen, t: number, { keys, snap }: Moments, scale: number): void {
    ctx.font = `${STAY.size}px "Special Elite"`;
    const red = clamp((t - snap - 0.25) * 5);
    stay.letters.forEach((letter, i) => {
      const since = t - keys[i]!;
      if (since < 0) return;
      const size = 1 + 0.75 * (1 - ease(since / 0.1));
      const x = stayLeft + letter.x + letter.width / 2;
      // No two keys of an old machine strike at the same height.
      const y = STAY.base + [3, -5, 4, -2][i]!;
      ctx.save();
      ctx.translate(x, y - 80);
      ctx.rotate([-0.012, 0.016, -0.02, 0.014][i]!);
      ctx.scale(size, size);
      ctx.globalAlpha = clamp(since / 0.05);
      ctx.fillStyle = 'rgb(0 0 0 / 0.75)';
      ctx.fillText(letter.char, -letter.width / 2 + 5, 87);
      const flicker = red ? 0.82 + chance(Math.floor(t * 15)) * 0.18 : 1;
      ctx.shadowColor = red ? `rgb(255 20 8 / ${0.95 * red})` : 'rgb(170 235 210 / 0.45)';
      // Unlike everything else, a glow does not grow with the canvas.
      ctx.shadowBlur = scale * (red ? 46 : 16 + 50 * (1 - clamp(since / 0.25)));
      ctx.fillStyle = red ? `rgb(${(214 + 41 * (1 - red)) * flicker} ${(239 - 213 * red) * flicker} ${(226 - 212 * red) * flicker})` : '#dcf3e8';
      ctx.fillText(letter.char, -letter.width / 2, 80);
      if (red) ctx.fillText(letter.char, -letter.width / 2, 80);
      ctx.restore();
    });
  }

  /** The string flies from pin to pin, sings, and later tears in the middle. The tag hangs on it. */
  function drawString(ctx: Pen, t: number, { string, snap }: Moments): void {
    const since = t - string;
    if (since < 0) return;
    const [a, b] = pins;
    const flight = ease(since / 0.16);
    const torn = t - snap;
    const swing = Math.sin(since * 34) * 34 * Math.exp(-since * 4.2);
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 26 + swing };
    const pen = (path: () => void) => {
      ctx.lineCap = 'round';
      for (const [style, width, dash, dy] of [['rgb(0 0 0 / 0.5)', 7, [], 7], ['#8e0f12', 6.5, [], 0], ['#e2322f', 4, [7, 5], -0.8]] as const) {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.setLineDash([...dash]);
        ctx.save();
        ctx.translate(0, dy);
        ctx.beginPath();
        path();
        ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);
    };
    const fade = torn > 0 ? clamp(1 - (torn - 0.25) * 2.6) : 1;
    ctx.globalAlpha = fade;
    if (since > 0.14 || torn > 0) {
      const drop = Math.max(0, torn);
      const settle = Math.exp(-(since - 0.14) * 3.2);
      ctx.save();
      // Where the string is lowest between the pins, and under it, so that the string holds it.
      ctx.translate(middle.x, middle.y - 2 - swing / 2 + drop * drop * 1500);
      ctx.rotate(-0.07 + Math.sin(since * 9) * 0.32 * settle + drop * 3);
      ctx.fillStyle = 'rgb(0 0 0 / 0.45)';
      ctx.fillRect(-49, -3, 112, 98);
      ctx.fillStyle = '#efe3c4';
      ctx.fillRect(-56, -12, 112, 98);
      ctx.fillStyle = 'rgb(120 84 40 / 0.16)';
      ctx.fillRect(-56, 70, 112, 18);
      ctx.fillStyle = '#a3161a';
      ctx.font = '86px "Caveat"';
      ctx.textAlign = 'center';
      ctx.fillText('or', 0, 66);
      ctx.textAlign = 'left';
      ctx.restore();
    }
    if (torn < 0) {
      pen(() => {
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(a.x + (middle.x - a.x) * flight, a.y + (middle.y + 18 - a.y) * flight, a.x + (b.x - a.x) * flight, a.y + (b.y - a.y) * flight);
      });
    } else {
      // Each half whips back to its pin and drops.
      const back = ease(torn / 0.35);
      for (const [pin, way] of [[a, 1], [b, -1]] as const)
        pen(() => {
          ctx.moveTo(pin.x, pin.y);
          ctx.bezierCurveTo(pin.x + way * 90 * (1 - back), pin.y + 60, pin.x + way * (200 * (1 - back) - 60 * back), pin.y + 60 + 60 * back, pin.x + way * (230 * (1 - back) + 14), pin.y + 60 + 150 * back);
        });
    }
    for (const [i, pin] of pins.entries()) {
      if (i && flight < 1) continue;
      const head = ctx.createRadialGradient(pin.x - 4, pin.y - 5, 1, pin.x, pin.y, 13);
      head.addColorStop(0, '#ff9d8f');
      head.addColorStop(0.35, '#d5231f');
      head.addColorStop(1, '#5e0a0b');
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, 12, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return {
    draw(ctx, t, moments, scale = 1) {
      ctx.save();
      drawTruth(ctx, t, moments);
      drawStay(ctx, t, moments, scale);
      drawString(ctx, t, moments);
      ctx.restore();
    },
    level: (t, moments) => bulbs.reduce((sum, b) => sum + burning(b, t, moments), 0) / bulbs.length,
  };
}
