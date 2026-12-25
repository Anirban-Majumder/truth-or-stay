/**
 * The end of the trailer, drawn in a browser one picture at a time. Circus bulbs spell "Truth", red string carries the "or",
 * and "Stay" is hammered in under a torch. Then the string snaps, the lights die, and only one of the two is left.
 */
import { canvasOf, chance, clamp, makeSign, SIGN } from '../../src/ui/sign.ts';

const { width: W, height: H } = SIGN;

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

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, failed) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => failed(new Error(`${src} is missing`));
    image.src = src;
  });
const series = (name: string, count: number) => Promise.all(Array.from({ length: count }, (_, i) => load(`/shots/trailer/back/${name}-${String(i + 1).padStart(3, '0')}.jpg`)));

export async function title(): Promise<(t: number) => string> {
  await document.fonts.load('40px "Alegreya Sans"');
  const sign = await makeSign();
  const [ring, ward, him] = await Promise.all([series('ring', 138), series('ward', 120), series('him', 27)]);
  const [canvas, ctx] = canvasOf(W, H);
  const [layer, on] = canvasOf(W, H);

  const [grain, speck] = canvasOf(256, 256);
  const noise = speck.createImageData(256, 256);
  for (let i = 0; i < noise.data.length; i += 4) noise.data.set([0, 0, 0, 0].map((_, k) => (k === 3 ? 26 : chance(i) * 255)), i);
  speck.putImageData(noise, 0, 0);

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

    const lit = sign.level(t, CUES);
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
    sign.draw(ctx, t, CUES);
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
