import type * as THREE from 'three/webgpu';

export type Stats = { fps: number; ms: number; draws: number; triangles: number; scale: number };

declare global {
  interface Window {
    /** For scripts/shot.ts, in development. */
    __stats?: Stats;
  }
}

/** Counts what a frame costs, and shows it in a corner when asked: from the menu, or with `?stats`. */
export class Meter {
  readonly now: Stats = { fps: 0, ms: 0, draws: 0, triangles: 0, scale: 1 };
  private host: HTMLElement;
  private panel: HTMLElement | null = null;
  private sum = 0;
  private work = 0;
  private worst = 0;
  private frames = 0;

  constructor(host: HTMLElement) {
    if (import.meta.env.DEV) window.__stats = this.now;
    this.host = host;
    this.show(new URLSearchParams(location.search).has('stats'));
  }

  show(on: boolean): void {
    if (on === !!this.panel) return;
    this.panel?.remove();
    this.panel = null;
    if (!on) return;
    this.panel = document.createElement('pre');
    this.panel.className = 'meter';
    this.panel.textContent = 'measuring…';
    this.host.append(this.panel);
  }

  /** `frame`: time since the last frame. `work`: time spent in script for this one. Both in ms. `about`: the settings in use. */
  count(renderer: THREE.WebGPURenderer, frame: number, work: number, scale: number, about = ''): void {
    const { render } = renderer.info;
    this.now.draws = render.drawCalls;
    this.now.triangles = render.triangles;
    this.now.scale = scale;
    this.sum += frame;
    this.work += work;
    this.worst = Math.max(this.worst, frame);
    this.frames++;
    if (this.sum < 500 && this.now.ms) return;
    this.now.ms = this.sum / this.frames;
    this.now.fps = 1000 / this.now.ms;
    if (this.panel) {
      const { fps, ms, draws, triangles } = this.now;
      const { width, height } = renderer.domElement;
      this.panel.textContent = [
        `${fps.toFixed(0)} fps  ${ms.toFixed(1)} ms  worst ${this.worst.toFixed(0)}`,
        `${width}x${height}  ${Math.round(scale * 100)}%  script ${(this.work / this.frames).toFixed(1)} ms`,
        `${draws} draws  ${(triangles / 1000).toFixed(0)}k triangles`,
        about,
      ].join('\n');
    }
    this.sum = this.work = this.worst = this.frames = 0;
  }

  dispose(): void {
    this.panel?.remove();
  }
}
