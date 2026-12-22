import * as THREE from 'three/webgpu';
import type { Box } from '../shared/layout.ts';

/** How a box leaves when its flag comes: doors swing and stay open, curtains gather up, the rest sinks. */
type Way = 'swing' | 'lift' | 'sink';

const wayOf = (mat: string): Way => (/door/.test(mat) ? 'swing' : /velvet|canvas|flap|curtain/.test(mat) ? 'lift' : 'sink');
const SECONDS: Record<Way, number> = { swing: 0.9, lift: 0.8, sink: 0.6 };

/** A box that comes and goes with a flag, moving there instead of blinking. */
export class Opening {
  readonly root = new THREE.Group();
  private mesh: THREE.Mesh;
  private box: Box;
  private way: Way;
  /** 0 in place, 1 gone. */
  private gone = 0;
  private goal = 0;
  private turn = 0;

  constructor(box: Box, mesh: THREE.Mesh) {
    this.box = box;
    this.mesh = mesh;
    this.way = wayOf(box.mat ?? '');
    const [w, h, d] = box.size;
    const [x, y, z] = box.at;
    if (this.way === 'swing') {
      // Hinged on one edge, opening away from the middle of the building.
      const alongX = w >= d;
      const half = (alongX ? w : d) / 2;
      this.root.position.set(alongX ? x - half : x, y, alongX ? z : z - half);
      mesh.position.set(alongX ? half : 0, 0, alongX ? 0 : half);
      this.turn = alongX ? (z > 0 ? -1.75 : 1.75) : x > 0 ? 1.75 : -1.75;
    } else {
      const top = this.way === 'lift' ? h / 2 : 0;
      this.root.position.set(x, y + top, z);
      mesh.position.set(0, -top, 0);
    }
    this.root.add(mesh);
  }

  set(flags: ReadonlySet<string>, instant: boolean): void {
    const { showIf, hideIf } = this.box;
    this.goal = (!showIf || flags.has(showIf)) && !(hideIf && flags.has(hideIf)) ? 0 : 1;
    // What has yet to appear should not be seen swinging into place either.
    if (!instant && this.goal !== this.gone) return;
    this.gone = this.goal;
    this.pose();
  }

  update(seconds: number): void {
    if (this.gone === this.goal) return;
    const step = seconds / SECONDS[this.way];
    this.gone = this.goal > this.gone ? Math.min(this.goal, this.gone + step) : Math.max(this.goal, this.gone - step);
    this.pose();
  }

  private pose(): void {
    const t = this.gone;
    const ease = t * t * (3 - 2 * t);
    if (this.way === 'swing') {
      this.root.rotation.y = this.turn * ease;
      // One that is only there under a flag has no doorway to stand open in.
      this.root.visible = !this.box.showIf || t < 1;
    } else if (this.way === 'lift') {
      this.root.scale.y = 1 - ease * 0.93;
      this.root.visible = !this.box.showIf || t < 1;
    } else {
      this.mesh.position.y = -(this.box.size[1] + 0.05) * ease;
      this.root.visible = t < 1;
    }
  }
}
