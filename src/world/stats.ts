import type * as THREE from 'three/webgpu';

export type Stats = { fps: number; ms: number; draws: number; triangles: number; scale: number };

declare global {
  interface Window {
    /** For scripts/shot.ts, in development. */
    __stats?: Stats;
  }
}

/** Counts what a frame costs. With `?stats` it shows the numbers in a corner. */
export class Meter {
  readonly now: Stats = { fps: 0, ms: 0, draws: 0, triangles: 0, scale: 1 };
  private panel: HTMLElement | null = null;
  private sum = 0;
  private work = 0;
  private frames = 0;

  constructor(host: HTMLElement) {
    if (import.meta.env.DEV) window.__stats = this.now;
    if (!new URLSearchParams(location.search).has('stats')) return;
    this.panel = document.createElement('pre');
    this.panel.style.cssText =
      'position:fixed;left:8px;top:8px;z-index:9;margin:0;padding:6px 9px;background:#000a;color:#bfe;font:12px/1.4 monospace;pointer-events:none';
    host.append(this.panel);
  }

  /** `frame`: time since the last frame. `work`: time spent in script for this one. Both in ms. */
  count(renderer: THREE.WebGPURenderer, frame: number, work: number, scale: number): void {
    const { render } = renderer.info;
    this.now.draws = render.drawCalls;
    this.now.triangles = render.triangles;
    this.now.scale = scale;
    this.sum += frame;
    this.work += work;
    if (++this.frames < 20 && this.now.ms) return;
    this.now.ms = this.sum / this.frames;
    this.now.fps = 1000 / this.now.ms;
    if (this.panel) {
      const { fps, ms, draws, triangles } = this.now;
      this.panel.textContent = `${fps.toFixed(0)} fps  ${ms.toFixed(1)} ms  (script ${(this.work / this.frames).toFixed(1)} ms)\n${draws} draws  ${(triangles / 1000).toFixed(0)}k triangles\nscale ${scale.toFixed(2)}`;
    }
    this.sum = this.work = this.frames = 0;
  }

  dispose(): void {
    this.panel?.remove();
  }
}
