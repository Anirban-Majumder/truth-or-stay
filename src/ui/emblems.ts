import { drawing } from './dom.ts';

const ray = (n: number, shape: string) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(i * 360) / n} 24 24)">${shape}</g>`).join('');
const face = '<circle cx="19" cy="23" r="1.9" fill="var(--on)"/><circle cx="29" cy="23" r="1.9" fill="var(--on)"/><path d="M21 28h6l-3 3.4z" fill="var(--on)"/>';

/** Fairground stencils for the organ keys. */
const SHAPES: Record<string, string> = {
  bear: `<circle cx="13" cy="13" r="6"/><circle cx="35" cy="13" r="6"/><circle cx="24" cy="26" r="15"/>${face}`,
  lion: `${ray(12, '<ellipse cx="24" cy="8" rx="4.6" ry="6"/>')}<circle cx="24" cy="24" r="13" stroke="var(--on)" stroke-width="1.4"/>${face}`,
  sun: `${ray(12, '<path d="M24 2l3 8h-6z"/>')}<circle cx="24" cy="24" r="11"/>`,
  moon: '<path d="M31 5a20 20 0 1 0 0 38 22 22 0 0 1 0-38z"/>',
  star: '<path d="M24 3l6.2 13.4 14.6 1.8-10.8 10 2.8 14.5L24 35.6 11.2 42.7 14 28.2l-10.8-10 14.6-1.8z"/>',
  horse: '<path d="M13 44c-1-10 7-13 8-20-4 1-6 5-10 5-3 0-5-3-4-6l9-12 1-7 6 5c12 1 18 11 18 22 0 6-1 10 0 13z"/><circle cx="19" cy="17" r="1.6" fill="var(--on)"/>',
  seal: '<circle cx="35" cy="7" r="5"/><path d="M5 34c5 2 8 1 11-4 4-7 5-15 13-16 5-1 8 1 12 2-1 3-4 4-8 5 2 9-1 14-7 17l6 5H15C9 43 5 40 5 34z"/><circle cx="32" cy="17" r="1.4" fill="var(--on)"/>',
  swallow: '<path d="M3 9c9 1 15 4 20 10 5-6 12-9 22-9-7 4-12 9-14 16 2 1 4 1 6 0-1 4-5 7-10 7l-3 12-3-9-9 7 5-12c-1-9-6-16-14-22z"/>',
};

export function emblem(name: string): SVGSVGElement {
  const plain = `<text x="24" y="33" text-anchor="middle" font-size="26">${/^[a-z]/i.test(name) ? name[0]!.toUpperCase() : ''}</text>`;
  return drawing('0 0 48 48', SHAPES[name.toLowerCase()] ?? plain, 'emblem');
}
