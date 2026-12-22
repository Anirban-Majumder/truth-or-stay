import * as THREE from 'three/webgpu';
import { normalView, positionViewDirection, vec3 } from 'three/tsl';
import type { Lamp } from '../shared/layout.ts';

/** Something that gives light: a lamp in the layout, a flame, a lantern being carried. */
export type Source = {
  at: THREE.Vector3;
  colour: THREE.Color;
  intensity: number;
  distance: number;
  flicker: boolean;
  /** Its light is in the baked texture, so only things that move still need it. */
  baked: boolean;
  bulb: boolean;
  on: boolean;
  /** Makes each flame flicker in its own time. */
  phase: number;
};

export const sourceOf = (lamp: Pick<Lamp, 'at' | 'color' | 'intensity' | 'distance' | 'flicker' | 'bulb'>, phase: number, baked = false): Source => ({
  at: new THREE.Vector3(...lamp.at),
  colour: new THREE.Color(lamp.color),
  intensity: lamp.intensity,
  distance: lamp.distance,
  flicker: !!lamp.flicker,
  baked,
  bulb: !!lamp.bulb,
  on: true,
  phase,
});

type Slot = { light: THREE.PointLight; source: Source | null; gain: number; leaving: boolean };

const CHOOSE_EVERY = 0.25;
const FADE = 0.3;

/** How much a lamp matters to somebody at `eye`. */
export function weight(source: Pick<Source, 'intensity' | 'distance' | 'at'>, eye: { x: number; y: number; z: number }): number {
  const d = Math.hypot(source.at.x - eye.x, source.at.y - eye.y, source.at.z - eye.z);
  // Its pool of light can be seen from beyond its own reach.
  const seen = Math.max(0, 1 - d / (source.distance * 1.6 + 6));
  return (source.intensity * seen * seen) / (1 + d * 0.12);
}

/**
 * A fixed handful of point lights, given to whichever lamps matter most from where the player is. Adding or removing
 * a light would make three.js rebuild every material, so the number never changes.
 */
export class LampPool {
  readonly lights: THREE.PointLight[] = [];
  private slots: Slot[] = [];
  private sources: Source[];
  private wanted: Source[] = [];
  private wait = 0;
  private strength: number;

  /** `soft` spreads the light further and takes the glare from what is right next to a lamp. */
  constructor(size: number, sources: Source[], soft = false) {
    this.sources = sources;
    this.strength = soft ? 0.5 : 1;
    for (let i = 0; i < size; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 8, soft ? 0.9 : 1.5);
      this.lights.push(light);
      this.slots.push({ light, source: null, gain: 0, leaving: false });
    }
  }

  private choose(eye: THREE.Vector3): void {
    const held = (s: Source) => this.slots.some((slot) => slot.source === s && !slot.leaving);
    // Lamps already lit get a small advantage, or two alike would take turns.
    const score = (s: Source) => (s.on ? weight(s, eye) * (held(s) ? 1.3 : 1) : 0);
    const ranked = this.sources.map((s) => ({ s, score: score(s) })).filter((r) => r.score > 0.02);
    ranked.sort((a, b) => b.score - a.score);
    this.wanted = ranked.slice(0, this.slots.length).map((r) => r.s);
    for (const slot of this.slots) slot.leaving = !!slot.source && !this.wanted.includes(slot.source);
  }

  /** `now` skips the fading, for the first frame and for being moved across the building. */
  update(seconds: number, eye: THREE.Vector3, elapsed: number, dim: number, now = false): void {
    this.wait -= seconds;
    if (this.wait <= 0 || now) {
      this.wait = CHOOSE_EVERY;
      this.choose(eye);
    }
    for (const slot of this.slots) {
      if (slot.leaving) {
        slot.gain = now ? 0 : Math.max(0, slot.gain - seconds / FADE);
        if (slot.gain === 0) {
          slot.source = null;
          slot.leaving = false;
        }
      }
    }
    for (const slot of this.slots) {
      if (!slot.source) {
        const next = this.wanted.find((s) => !this.slots.some((other) => other.source === s));
        if (next) {
          slot.source = next;
          slot.light.color.copy(next.colour);
          slot.light.distance = next.distance;
        }
      }
      const { source, light } = slot;
      if (!source) {
        light.intensity = 0;
        continue;
      }
      if (!slot.leaving) slot.gain = now ? 1 : Math.min(1, slot.gain + seconds / FADE);
      light.position.copy(source.at);
      // Eyes adjust to a lamp right in front of them.
      const glare = 0.45 + 0.55 * Math.min(1, source.at.distanceTo(eye) / 3);
      light.intensity = source.intensity * this.strength * slot.gain * glare * dim * (source.flicker ? unsteady(elapsed, source.phase) : 1);
    }
  }
}

/** Mostly steady, trembling a little, and now and then nearly out. */
function unsteady(t: number, phase: number): number {
  const tremble = 0.85 + 0.15 * Math.sin(t * 13 + phase * 5) * Math.sin(t * 3.1 + phase);
  return Math.sin(t * 0.7 + phase * 2) > 0.985 ? tremble * 0.3 : tremble;
}

/** Glass that glows from the middle, so that a bulb seen from close by is round and not a white disc. */
function frosted(): THREE.Material {
  const material = new THREE.MeshBasicNodeMaterial();
  material.colorNode = vec3(normalView.dot(positionViewDirection).abs().pow(1.4).mul(0.7).add(0.3)) as never;
  return material;
}

/** The glowing bulbs themselves, all in one draw. */
export class Bulbs {
  readonly mesh: THREE.InstancedMesh;
  private sources: Source[];
  private state = '';

  constructor(sources: Source[]) {
    this.sources = sources.filter((s) => s.bulb);
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 8), frosted(), Math.max(1, this.sources.length));
    this.mesh.count = this.sources.length;
    this.mesh.frustumCulled = false;
    this.sources.forEach((s, i) => this.mesh.setColorAt(i, s.colour.clone().multiplyScalar(1.7)));
  }

  update(dim: number): void {
    const state = this.sources.map((s) => (s.on && dim > 0.25 ? 1 : 0)).join('');
    if (state === this.state) return;
    this.state = state;
    const matrix = new THREE.Matrix4();
    this.sources.forEach((s, i) => {
      const size = state[i] === '1' ? 1 : 0;
      this.mesh.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(s.at));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
