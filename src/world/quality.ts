export type Quality = 'low' | 'medium' | 'high';

export type Settings = {
  quality: Quality;
  shadows: boolean;
  antialias: boolean;
  /** Point lights that are really lit at once. */
  lights: number;
  /** Size of the glow pass against the picture. 0 turns off the glow, the vignette and the grain. */
  bloom: number;
  /** Most pixels per CSS pixel, and the range the resolution may move in. */
  pixels: number;
  scale: { min: number; max: number; start: number };
  /** How much dust, smoke and fire, 0 to 1. */
  particles: number;
};

export const SETTINGS: Record<Quality, Settings> = {
  low: { quality: 'low', shadows: false, antialias: false, lights: 2, bloom: 0, pixels: 1, scale: { min: 0.6, max: 0.85, start: 0.7 }, particles: 0.35 },
  medium: { quality: 'medium', shadows: true, antialias: true, lights: 4, bloom: 0.25, pixels: 1, scale: { min: 0.6, max: 1, start: 1 }, particles: 0.7 },
  high: { quality: 'high', shadows: true, antialias: true, lights: 7, bloom: 0.5, pixels: 1.5, scale: { min: 0.6, max: 1, start: 1 }, particles: 1 },
};
