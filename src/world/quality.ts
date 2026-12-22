export type Quality = 'low' | 'medium' | 'high';

export type Settings = {
  quality: Quality;
  shadows: boolean;
  antialias: boolean;
  /** Point lights that are really lit at once. */
  lights: number;
  /** Size of the glow pass against the picture. 0 turns off the glow, the vignette and the grain. */
  bloom: number;
  /**
   * How sharp the picture is at best: every pixel the screen has, up to this many million, and never less than `ratio`
   * for a CSS pixel. A phone packs three pixels into each CSS pixel, so counting those alone draws it far too coarse.
   */
  megapixels: number;
  ratio: number;
  /** The range the resolution may move in to hold the frame rate, as a part of that. */
  scale: { min: number; max: number; start: number };
  /** How much dust, smoke and fire, 0 to 1. */
  particles: number;
};

export const SETTINGS: Record<Quality, Settings> = {
  low: { quality: 'low', shadows: false, antialias: false, lights: 2, bloom: 0, megapixels: 2.1, ratio: 1, scale: { min: 0.6, max: 0.85, start: 0.7 }, particles: 0.35 },
  medium: { quality: 'medium', shadows: true, antialias: true, lights: 4, bloom: 0.25, megapixels: 2.6, ratio: 1, scale: { min: 0.6, max: 1, start: 1 }, particles: 0.7 },
  high: { quality: 'high', shadows: true, antialias: true, lights: 7, bloom: 0.5, megapixels: 5, ratio: 1.5, scale: { min: 0.6, max: 1, start: 1 }, particles: 1 },
};

/** Pixels to draw for each CSS pixel at full sharpness, on a screen of this size. */
export function sharpness({ megapixels, ratio }: Settings, width: number, height: number, native: number): number {
  const all = width * height * native * native;
  const fine = native * Math.min(1, Math.sqrt((megapixels * 1e6) / Math.max(1, all)));
  return Math.max(Math.min(native, ratio), fine);
}
