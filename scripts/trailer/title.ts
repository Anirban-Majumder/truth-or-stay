/**
 * The end of the trailer, drawn in a browser one picture at a time. Circus bulbs spell "Truth", red string carries the "or",
 * and "Stay" is hammered in under a torch. Then the string snaps, the lights die, and only one of the two is left.
 */
const [W, H] = [1280, 720];

/** Seconds. The cut puts its sounds on the same moments. */
export const CUES = {
  letters: [0.25, 0.42, 0.59, 0.76, 0.93],
  string: 1.35,
  keys: [1.85, 2.1, 2.35, 2.6],
  line: 3.05,
  small: 3.9,
  snap: 5.7,
  eyes: 6.25,
  slam: 7.75,
  end: 8.5,
} as const;

type Bulb = { x: number; y: number; letter: number; dies: number; phase: number };
type Letter = { char: string; x: number; width: number };

const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
/** The same "chance" in every film. */
const chance = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

const canvasOf = (width = W, height = H) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })!] as const;
};
const load = (src: string) =>
  new Promise<HTMLImageElement>((done, failed) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => failed(new Error(`${src} is missing`));
    image.src = src;
  });
const series = (name: string, count: number) => Promise.all(Array.from({ length: count }, (_, i) => load(`/shots/trailer/back/${name}-${String(i + 1).padStart(3, '0')}.jpg`)));

const TRUTH = { size: 262, left: 62, base: 335 };
const STAY = { size: 252, right: 1216, base: 565 };

export async function title(): Promise<(t: number) => string> {
  await Promise.all(['Rye', 'Special Elite', 'Caveat', 'Alegreya Sans'].map((f) => document.fonts.load(`80px "${f}"`)));
  const [ring, ward, him] = await Promise.all([series('ring', 138), series('ward', 120), series('him', 27)]);
  const [canvas, ctx] = canvasOf();
  const [layer, on] = canvasOf();

  const lettersOf = (word: string, font: string, size: number): { letters: Letter[]; width: number } => {
    ctx.font = `${size}px "${font}"`;
    const letters = [...word].map((char, i) => ({ char, x: ctx.measureText(word.slice(0, i)).width, width: ctx.measureText(char).width }));
    return { letters, width: ctx.measureText(word).width };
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

  const [grain, speck] = canvasOf(256, 256);
  const noise = speck.createImageData(256, 256);
  for (let i = 0; i < noise.data.length; i += 4) noise.data.set([0, 0, 0, 0].map((_, k) => (k === 3 ? 26 : chance(i) * 255)), i);
  speck.putImageData(noise, 0, 0);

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
    return kept.map(([x, y], i) => ({ x: TRUTH.left + letter.x + x - 10, y: TRUTH.base + y - 240, letter: index, dies: CUES.snap + 0.04 + chance(index * 50 + i) * 0.42, phase: Math.round((x + y) / 23) }));
  }

  /** How bright a bulb burns. It stutters on, runs in a chase, and goes out with a last flash. */
  function burning(bulb: Bulb, t: number): number {
    const since = t - CUES.letters[bulb.letter]!;
    if (since < 0) return 0;
    if (since < 0.12) return chance(Math.floor(since * 30) + bulb.phase * 3) > 0.45 ? 1.25 : 0.15;
    if (t >= bulb.dies) return t < bulb.dies + 0.05 ? 1.9 : Math.max(0, 0.22 - (t - bulb.dies) * 0.5);
    const chase = (Math.floor(t * 9) + bulb.phase) % 3 === 0 ? 1.18 : 0.8;
    return t > CUES.snap ? chase * (0.4 + chance(Math.floor(t * 30) + bulb.phase) * 0.8) : chase;
  }

  /** One of the rooms behind its word, on its side of the slant. */
  function room(images: HTMLImageElement[], t: number, side: 1 | -1, level: number): void {
    if (level <= 0.01) return;
    const place = clamp(t * 14, 0, images.length - 1.001);
    on.globalCompositeOperation = 'source-over';
    on.clearRect(0, 0, W, H);
    on.filter = 'blur(2.5px)';
    const zoom = 1.12;
    for (const [i, alpha] of [[Math.floor(place), 1], [Math.floor(place) + 1, place % 1]] as const) {
      on.globalAlpha = alpha;
      on.drawImage(images[i]!, (W - W * zoom) / 2 - side * 120, (H - H * zoom) / 2, W * zoom, H * zoom);
    }
    on.filter = 'none';
    on.globalAlpha = 1;
    on.globalCompositeOperation = 'destination-in';
    const mask = on.createLinearGradient(W / 2 - 150, H / 2 - 260, W / 2 + 150, H / 2 + 260);
    mask.addColorStop(0, side === 1 ? '#000' : 'transparent');
    mask.addColorStop(0.4, side === 1 ? '#000' : 'transparent');
    mask.addColorStop(0.6, side === 1 ? 'transparent' : '#000');
    mask.addColorStop(1, side === 1 ? 'transparent' : '#000');
    on.fillStyle = mask;
    on.fillRect(0, 0, W, H);
    ctx.globalAlpha = level;
    ctx.drawImage(layer, 0, 0);
    ctx.globalAlpha = 1;
  }

  function drawTruth(t: number): void {
    ctx.font = `${TRUTH.size}px "Rye"`;
    ctx.lineJoin = 'round';
    truth.letters.forEach((letter, i) => {
      const own = bulbs.filter((b) => b.letter === i);
      const level = own.reduce((sum, b) => sum + burning(b, t), 0) / own.length;
      const x = TRUTH.left + letter.x;
      const seen = clamp(t * 3) * (t > CUES.snap ? clamp(1 - (t - CUES.snap - 0.35) * 2.4) : 1);
      if (!seen) return;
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
      const level = burning(b, t);
      const gone = t > CUES.snap ? clamp(1 - (t - CUES.snap - 0.35) * 2.4) : clamp(t * 3);
      ctx.globalAlpha = gone;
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

  function drawStay(t: number): void {
    ctx.font = `${STAY.size}px "Special Elite"`;
    const red = clamp((t - CUES.snap - 0.25) * 5);
    stay.letters.forEach((letter, i) => {
      const since = t - CUES.keys[i]!;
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
      ctx.shadowBlur = red ? 46 : 16 + 50 * (1 - clamp(since / 0.25));
      ctx.fillStyle = red ? `rgb(${(214 + 41 * (1 - red)) * flicker} ${(239 - 213 * red) * flicker} ${(226 - 212 * red) * flicker})` : '#dcf3e8';
      ctx.fillText(letter.char, -letter.width / 2, 80);
      if (red) ctx.fillText(letter.char, -letter.width / 2, 80);
      ctx.restore();
    });
  }

  /** The string flies from pin to pin, sings, and later tears in the middle. The tag hangs on it. */
  function drawString(t: number): void {
    const since = t - CUES.string;
    if (since < 0) return;
    const [a, b] = pins;
    const flight = ease(since / 0.16);
    const torn = t - CUES.snap;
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

  function drawLines(t: number): void {
    const [first, last] = ['Prove what really happened, ', 'or never leave.'];
    const dead = t - CUES.snap;
    ctx.font = '38px "Alegreya Sans"';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 12;
    const all = ctx.measureText(first + last).width;
    const left = (W - all) / 2;
    const typed = clamp((t - CUES.line) / 0.75) * (first + last).length;
    ctx.globalAlpha = dead > 0 ? clamp(1 - dead * 3.2) : 1;
    ctx.fillStyle = '#f4ecd9';
    ctx.fillText(first.slice(0, Math.floor(typed)), left, 640);
    ctx.globalAlpha = dead > 1.4 ? 0 : 1;
    ctx.fillStyle = dead > 0.3 ? '#e9493c' : '#f4ecd9';
    ctx.fillText(last.slice(0, Math.max(0, Math.floor(typed - first.length))), left + ctx.measureText(first).width, 640);
    ctx.globalAlpha = clamp((t - CUES.small) * 2.5) * (dead > 0 ? clamp(1 - dead * 3.2) : 0.78);
    ctx.font = '25px "Alegreya Sans"';
    ctx.fillStyle = '#efe8da';
    ctx.textAlign = 'center';
    ctx.fillText('Two rooms. One to six friends. Free and open source, in your browser.', W / 2, 682);
    ctx.textAlign = 'left';
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  /** What was behind the lights all along. */
  function drawHim(t: number): void {
    const since = t - CUES.eyes;
    if (since < 0) return;
    const place = clamp(since / (CUES.slam - CUES.eyes)) * (him.length - 1.001);
    ctx.save();
    ctx.globalAlpha = clamp(since * 1.6) * (0.86 + chance(Math.floor(t * 20)) * 0.14);
    ctx.globalCompositeOperation = 'lighter';
    ctx.filter = 'brightness(1.05) contrast(1.4) saturate(1.25)';
    const zoom = 1.18;
    for (const [i, alpha] of [[Math.floor(place), 1 - (place % 1)], [Math.floor(place) + 1, place % 1]] as const) {
      on.globalCompositeOperation = 'source-over';
      on.globalAlpha = i === Math.floor(place) ? 1 : alpha;
      on.drawImage(him[i]!, -330, 34, W * zoom, H * zoom);
    }
    on.globalAlpha = 1;
    // Only he comes out of the dark, not the ward around him.
    on.globalCompositeOperation = 'destination-in';
    const cone = on.createRadialGradient(420, 290, 70, 420, 350, 350);
    cone.addColorStop(0, '#000');
    cone.addColorStop(0.55, 'rgb(0 0 0 / 0.7)');
    cone.addColorStop(1, 'transparent');
    on.fillStyle = cone;
    on.fillRect(0, 0, W, H);
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  }

  return (t) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (t >= CUES.slam) return canvas.toDataURL('image/jpeg', 0.96);

    // Every blow of a key, and the string, shakes the picture.
    const blows: number[] = [...CUES.keys, CUES.string + 0.14, CUES.snap];
    const jolt = blows.reduce((sum, at) => sum + (t >= at ? Math.exp(-(t - at) * 15) : 0), 0);
    const push = 1 + t * 0.0045;
    ctx.translate(W / 2 + Math.sin(t * 91) * jolt * 7, H / 2 + Math.cos(t * 77) * jolt * 7);
    ctx.scale(push, push);
    ctx.translate(-W / 2, -H / 2);

    const lit = bulbs.reduce((sum, b) => sum + burning(b, t), 0) / bulbs.length;
    const dead = clamp((t - CUES.snap) * 3);
    room(ring, t, 1, clamp(lit) * 0.62);
    const torch = clamp((t - CUES.keys[0]) * 4) * (1 - dead);
    room(ward, t, -1, torch * 0.8 * (chance(Math.floor(t * 12)) > 0.93 ? 0.55 : 1));
    if (torch) {
      const [x, y] = [930 + Math.sin(t * 1.3) * 46, 470 + Math.cos(t * 1.7) * 18];
      const beam = ctx.createRadialGradient(x, y, 40, x, y, 400);
      beam.addColorStop(0, `rgb(196 240 222 / ${0.24 * torch})`);
      beam.addColorStop(0.6, `rgb(150 215 190 / ${0.1 * torch})`);
      beam.addColorStop(1, 'rgb(120 200 170 / 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    // Dark corners for the rooms, not for the words.
    const edge = ctx.createRadialGradient(W / 2, H / 2, 330, W / 2, H / 2, 800);
    edge.addColorStop(0, 'transparent');
    edge.addColorStop(1, 'rgb(0 0 0 / 0.82)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);
    drawHim(t);
    drawTruth(t);
    drawStay(t);
    drawString(t);
    drawLines(t);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Dust in the light.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) {
      const x = (chance(i) * W + t * (6 + chance(i + 200) * 16)) % W;
      const y = (chance(i + 400) * H - t * (4 + chance(i + 600) * 10) + H) % H;
      ctx.fillStyle = `rgb(255 225 180 / ${(0.08 + chance(i + 800) * 0.26) * clamp(lit * 0.7 + torch * 0.6)})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.7 + chance(i + 900) * 1.5, 0, 7);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalCompositeOperation = 'overlay';
    const frame = Math.round(t * 30);
    ctx.translate(-Math.floor(chance(frame) * 256), -Math.floor(chance(frame + 7) * 256));
    ctx.fillStyle = ctx.createPattern(grain, 'repeat')!;
    ctx.fillRect(0, 0, W + 256, H + 256);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    return canvas.toDataURL('image/jpeg', 0.96);
  };
}
