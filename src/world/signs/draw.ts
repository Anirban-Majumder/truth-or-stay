import type { Vec3 } from '../../shared/layout.ts';
import { emblem } from '../../ui/emblems.ts';
import { dice, star } from '../decor/kit.ts';

export type Pen = CanvasRenderingContext2D;
export type Draw = (g: Pen, w: number, h: number) => void;

/** Which way a sign looks: north is -z, east is +x. */
export type Face = 'n' | 's' | 'e' | 'w' | 'up' | 'down';
export type Spot = {
  at: Vec3;
  face: Face;
  /** Radians, turned in its own plane and leaned back. */
  turn?: number;
  lean?: number;
  scale?: number;
  /** How far the corners of loose paper lift, in metres. */
  curl?: number;
};

export type Sign = {
  /** Width and height in metres. */
  size: [number, number];
  draw: Draw;
  /** The same picture may hang in many places. */
  spots: Spot[];
  /** Pixels in a metre. */
  sharp?: number;
  /** Shines by itself: windows and sky. */
  glow?: boolean;
  showIf?: string;
  hideIf?: string;
};

export const RYE = 'Rye';
export const TYPED = 'Special Elite';
export const HAND = 'Caveat';

/** Centred lines: the words, the middle of the line and its height, both as parts of the sign's height. */
export function say(g: Pen, w: number, h: number, colour: string, font: string, lines: [string, number, number][]): void {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = colour;
  for (const [words, y, size] of lines) {
    g.font = `${size * h}px "${font}", serif`;
    g.fillText(words, w / 2, y * h, w * 0.88);
  }
}

/** Old paper: yellowed at the edges, folded once or twice. */
export function sheet(g: Pen, w: number, h: number, colour = '#dccfa8', seed = 1): void {
  const roll = dice(seed);
  g.fillStyle = colour;
  g.fillRect(0, 0, w, h);
  const edge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55);
  edge.addColorStop(0, 'rgba(90,60,20,0)');
  edge.addColorStop(1, 'rgba(90,60,20,0.38)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(80,55,25,0.14)';
  for (let i = 0; i < 5; i++) blob(g, roll(0, w), roll(0, h), roll(0.04, 0.16) * w, roll);
  g.fillStyle = 'rgba(70,50,20,0.16)';
  g.fillRect(0, h * 0.5, w, Math.max(1, h * 0.004));
}

export function blob(g: Pen, x: number, y: number, r: number, roll: () => number): void {
  g.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const far = r * (0.72 + roll() * 0.4);
    g.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
  }
  g.fill();
}

export function frame(g: Pen, w: number, h: number, colour: string, inset: number, wide: number): void {
  const [i, l] = [inset * w, wide * w];
  g.strokeStyle = colour;
  g.lineWidth = l;
  g.strokeRect(i, i, w - 2 * i, h - 2 * i);
}

/** Lines that look like writing from across a room, without saying anything. */
export function scribble(g: Pen, w: number, h: number, from: number, to: number, count: number, colour = 'rgba(45,35,28,0.62)', seed = 3): void {
  const roll = dice(seed);
  g.strokeStyle = colour;
  g.lineWidth = Math.max(1, (h * (to - from)) / count / 6);
  for (let i = 0; i < count; i++) {
    const y = h * (from + ((to - from) * (i + 0.5)) / count);
    let x = w * 0.12;
    const end = w * (i === count - 1 ? 0.55 : roll(0.8, 0.88));
    while (x < end) {
      const word = Math.min(end - x, w * roll(0.05, 0.16));
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 1; k <= 4; k++) g.lineTo(x + (word * k) / 4, y + (k % 2 ? -1 : 1) * g.lineWidth * 0.7);
      g.stroke();
      x += word + w * 0.03;
    }
  }
}

/** The menu's stencils, so that a picture on the organ is the same picture as on its lock. */
export function stencil(g: Pen, name: string, x: number, y: number, size: number, colour: string, ground: string): void {
  const fill = (node: Element, value: string | null): void => {
    g.fillStyle = value ? ground : colour;
    const number = (key: string): number => Number(node.getAttribute(key));
    const path = new Path2D(node.getAttribute('d') ?? undefined);
    if (node.tagName === 'circle') path.arc(number('cx'), number('cy'), number('r'), 0, Math.PI * 2);
    if (node.tagName === 'ellipse') path.ellipse(number('cx'), number('cy'), number('rx'), number('ry'), 0, 0, Math.PI * 2);
    g.fill(path);
    if (!node.hasAttribute('stroke')) return;
    g.strokeStyle = ground;
    g.lineWidth = number('stroke-width');
    g.stroke(path);
  };
  const walk = (node: Element): void => {
    g.save();
    const [turn, cx, cy] = (/rotate\(([^)]+)\)/.exec(node.getAttribute('transform') ?? '')?.[1] ?? '').split(' ').map(Number);
    if (turn && cx && cy) {
      g.translate(cx, cy);
      g.rotate((turn * Math.PI) / 180);
      g.translate(-cx, -cy);
    }
    if (/^(path|circle|ellipse)$/.test(node.tagName)) fill(node, node.getAttribute('fill'));
    for (const child of node.children) walk(child);
    g.restore();
  };
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 48, size / 48);
  walk(emblem(name));
  g.restore();
}

export function starAt(g: Pen, x: number, y: number, r: number, points = 5, inner = 0.42): void {
  g.beginPath();
  for (const [dx, dy] of star(r, points, inner)) g.lineTo(x + dx, y - dy);
  g.fill();
}

export function dot(g: Pen, x: number, y: number, rx: number, ry = rx, turn = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  g.fill();
}

/** Stars, a moon and rain on the glass. `fire` is the same window on the last night. */
export const pane = (fire: boolean, seed: number): Draw => (g, w, h) => {
  const roll = dice(seed);
  const sky = g.createLinearGradient(0, 0, 0, h);
  for (const [at, colour] of (fire ? [[0, '#3a0d04'], [0.6, '#b8420c'], [1, '#ffb040']] : [[0, '#0a1622'], [0.7, '#1e3a50'], [1, '#2c4c60']]) as [number, string][]) sky.addColorStop(at, colour);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (!fire) {
    const [x, y] = [w * 0.66, h * 0.33];
    const halo = g.createRadialGradient(x, y, 2, x, y, h * 0.6);
    halo.addColorStop(0, 'rgba(200,225,240,0.75)');
    halo.addColorStop(1, 'rgba(120,160,190,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e2ecef';
    dot(g, x, y, h * 0.1);
  }
  // Bare trees, or the people on the lawn.
  g.fillStyle = g.strokeStyle = fire ? '#1c0502' : '#0a141b';
  g.fillRect(0, h * 0.86, w, h);
  if (fire) {
    for (let i = 0; i < 11; i++) {
      const [x, s] = [w * (0.05 + i * 0.09), h * roll(0.024, 0.032)];
      dot(g, x, h * 0.86 - s * 7, s);
      g.fillRect(x - s * 1.2, h * 0.86 - s * 5.8, s * 2.4, s * 6);
    }
  } else {
    const branch = (x: number, y: number, a: number, long: number): void => {
      if (long < h * 0.035) return;
      const [ex, ey] = [x + Math.cos(a) * long, y - Math.sin(a) * long];
      g.lineWidth = long * 0.1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(ex, ey);
      g.stroke();
      branch(ex, ey, a + roll(0.2, 0.6), long * 0.72);
      branch(ex, ey, a - roll(0.2, 0.6), long * 0.7);
    };
    branch(w * 0.2, h * 0.9, 1.5, h * 0.24);
    branch(w * 0.9, h * 0.9, 1.7, h * 0.17);
  }
  for (let i = 0; i < 60; i++) {
    const [x, y, long] = [roll(0, w), roll(0, h), roll(0.03, 0.2) * h];
    g.fillStyle = `rgba(${fire ? '255,210,150' : '190,215,230'},${roll(0.08, 0.3)})`;
    g.fillRect(x, y, 1.2, long);
    dot(g, x + 0.6, y + long, 1.6, 2.4);
  }
};
