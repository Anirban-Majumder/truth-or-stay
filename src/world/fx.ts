import * as THREE from 'three/webgpu';
import {
  cameraPosition, float, instancedBufferAttribute, mix, mx_noise_float, positionLocal, positionWorld, sin, smoothstep, time, uniform, uv, vec2, vec3,
  normalView, positionViewDirection,
} from 'three/tsl';
import type { Box, Vec3 } from '../shared/layout.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type Dial = THREE.UniformNode<'float', number>;

const seeds = (count: number): THREE.Node<'vec4'> => {
  const values = new Float32Array(count * 4);
  for (let i = 0; i < values.length; i++) values[i] = Math.random();
  return instancedBufferAttribute(new THREE.InstancedBufferAttribute(values, 4)) as unknown as THREE.Node<'vec4'>;
};

/** Many sprites in one draw, moved entirely on the graphics card. */
function swarm(count: number, material: THREE.SpriteNodeMaterial): THREE.Sprite {
  const sprite = new THREE.Sprite(material);
  sprite.count = Math.max(1, Math.round(count));
  sprite.frustumCulled = false;
  sprite.renderOrder = 8;
  return sprite;
}

const disc = (soft: number): F => smoothstep(0.5, 0.5 - soft, uv().sub(0.5).length()) as unknown as F;

/** Keeps a point inside a box that travels with the camera, so a few motes fill any room. */
const around = (point: V3, size: V3): V3 => point.sub(cameraPosition).div(size).add(0.5).fract().sub(0.5).mul(size).add(cameraPosition) as unknown as V3;

/** Motes hanging in the air, seen where they catch the light in front of you. */
export function dust(count: number, tint: number, strength: number): THREE.Sprite {
  const seed = seeds(count);
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const drift = vec3(sin(time.mul(0.13).add(seed.x.mul(40))).mul(0.4), time.mul(-0.025).add(sin(time.mul(0.21).add(seed.y.mul(30))).mul(0.15)), sin(time.mul(0.11).add(seed.z.mul(50))).mul(0.4));
  const size = vec3(7, 3.2, 7);
  const at = around(seed.xyz.mul(size).add(drift) as unknown as V3, size);
  const far = at.sub(cameraPosition).length();
  material.positionNode = at as never;
  material.scaleNode = vec2(seed.w.mul(0.006).add(0.004)) as never;
  material.colorNode = vec3(...new THREE.Color(tint).toArray()) as never;
  material.opacityNode = disc(0.45).mul(smoothstep(0.3, 1, far)).mul(smoothstep(3.6, 2, far)).mul(sin(time.mul(0.6).add(seed.w.mul(60))).mul(0.35).add(0.65)).mul(strength) as never;
  return swarm(count, material);
}

/** Sparks rising everywhere, on the night of the fire. */
export function embers(count: number, amount: Dial): THREE.Sprite {
  const seed = seeds(count);
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const size = vec3(11, 3.3, 11);
  const rise = time.mul(seed.w.mul(0.5).add(0.25));
  const at = around(
    seed.xyz.mul(size).add(vec3(sin(time.mul(0.9).add(seed.x.mul(50))).mul(0.35), rise, sin(time.mul(0.7).add(seed.y.mul(50))).mul(0.35))) as unknown as V3,
    size,
  );
  material.positionNode = at as never;
  material.scaleNode = vec2(seed.w.mul(0.014).add(0.008)) as never;
  material.colorNode = mix(vec3(2.6, 0.5, 0.08), vec3(3, 1.5, 0.4), seed.x) as never;
  material.opacityNode = disc(0.4).mul(sin(time.mul(7).add(seed.y.mul(80))).mul(0.3).add(0.7)).mul(smoothstep(0.4, 1.2, at.sub(cameraPosition).length())).mul(amount) as never;
  return swarm(count, material);
}

/** Smoke lying in the lower half of the room. */
export function smoke(count: number, amount: Dial): THREE.Sprite {
  const seed = seeds(count);
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: true });
  const size = vec3(13, 60, 13);
  const drift = vec3(seed.x.mul(13).add(time.mul(0.12)), 0, seed.z.mul(13).add(sin(time.mul(0.1).add(seed.y.mul(20)))));
  const level = around(drift as unknown as V3, size);
  const at = vec3(level.x, seed.y.mul(0.7).add(0.15), level.z);
  const p = uv().sub(0.5);
  const curl = mx_noise_float(vec3(p.x.mul(3).add(seed.x.mul(30)), p.y.mul(3), time.mul(0.15).add(seed.w.mul(10)))).mul(0.5).add(0.6);
  material.positionNode = at as never;
  material.scaleNode = vec2(3.4, 1.7) as never;
  material.colorNode = vec3(0.2, 0.085, 0.06) as never;
  material.opacityNode = smoothstep(0.5, 0.05, p.length()).mul(curl).mul(0.3).mul(smoothstep(0.7, 2.4, at.sub(cameraPosition).length())).mul(amount) as never;
  const cloud = swarm(count, material);
  cloud.renderOrder = 7;
  return cloud;
}

/** Tongues of flame standing in the boxes whose material is `fire`. */
export function flames(boxes: Box[], share: number): THREE.Sprite {
  const spots: number[] = [];
  const shapes: number[] = [];
  for (const { at, size } of boxes) {
    const across = Math.max(size[0], size[2]);
    const count = Math.max(3, Math.round(across * 7 * share));
    for (let i = 0; i < count; i++) {
      const height = size[1] * (0.75 + Math.random() * 0.6);
      spots.push(at[0] + (Math.random() - 0.5) * size[0] * 0.9, at[1] - size[1] / 2 + height * 0.49, at[2] + (Math.random() - 0.5) * size[2] * 0.9);
      shapes.push(height * (0.45 + Math.random() * 0.25), height, Math.random());
    }
  }
  const spot = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(spots), 3)) as unknown as V3;
  const shape = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(shapes), 3)) as unknown as V3;
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const seed = shape.z.mul(40);
  const p = uv();
  const t = time.mul(1.7).add(seed);
  const lick = mx_noise_float(vec3(p.x.mul(3.2).add(seed), p.y.mul(2.2).sub(t), seed)).mul(0.6).add(mx_noise_float(vec3(p.x.mul(7), p.y.mul(5).sub(t.mul(1.9)), seed)).mul(0.3));
  // Wide at the foot, pulled to a wandering point.
  const x = p.x.sub(0.5).add(lick.mul(p.y).mul(0.3)).abs();
  const edge = float(0.36).mul(float(1).sub(p.y).pow(0.75)).mul(smoothstep(0, 0.14, p.y).mul(0.5).add(0.5));
  const heat = smoothstep(edge, edge.mul(0.15), x).mul(smoothstep(0, 0.1, p.y)).mul(lick.mul(0.8).add(0.85)).clamp(0, 1);
  material.positionNode = spot as never;
  material.scaleNode = vec2(shape.x, shape.y.mul(sin(time.mul(5).add(seed)).mul(0.08).add(1))) as never;
  material.colorNode = mix(vec3(0.75, 0.07, 0.008), vec3(1.05, 0.46, 0.09), heat.pow(1.6)) as never;
  material.opacityNode = heat.mul(0.6).mul(smoothstep(0, 0.3, p.y)) as never;
  return swarm(spots.length / 3, material);
}

/** Specks of itself that a ghost leaves in the air. Add to the ghost's root. */
export function trail(tint: number, presence: Dial): THREE.Sprite {
  const count = 22;
  const seed = seeds(count);
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const age = time.mul(seed.w.mul(0.14).add(0.1)).add(seed.x).fract();
  const a = seed.y.mul(6.283).add(age.mul(1.8));
  const r = seed.z.mul(0.3).add(0.1).add(age.mul(0.22));
  material.positionNode = vec3(sin(a).mul(r), age.mul(1.3).add(seed.w.mul(0.2)), sin(a.add(1.571)).mul(r).sub(age.mul(0.25))) as never;
  material.scaleNode = vec2(seed.z.mul(0.016).add(0.008)) as never;
  material.colorNode = vec3(...new THREE.Color(tint).toArray()) as never;
  material.opacityNode = disc(0.45).mul(smoothstep(0, 0.15, age)).mul(smoothstep(1, 0.4, age)).mul(0.65).mul(presence) as never;
  return swarm(count, material);
}

/** A beam of light in dusty air. It is only a cone drawn softly, so it costs next to nothing. */
export function beam(from: THREE.Vector3, to: THREE.Vector3, radius: number, tint: number, strength: number | Dial): THREE.Mesh {
  const length = from.distanceTo(to);
  const geometry = new THREE.CylinderGeometry(radius * 0.08, radius, length, 28, 1, true);
  geometry.translate(0, -length / 2, 0);
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  const down = positionLocal.y.negate().div(length);
  const soft = normalView.dot(positionViewDirection).abs().pow(1.8);
  const haze = mx_noise_float(vec3(positionWorld.x.mul(1.4).add(time.mul(0.1)), positionWorld.y.mul(0.9), positionWorld.z.mul(1.4))).mul(0.35).add(0.85);
  material.colorNode = vec3(...new THREE.Color(tint).toArray()) as never;
  material.opacityNode = soft.mul(smoothstep(1, 0.55, down)).mul(smoothstep(0, 0.03, down)).mul(float(1).sub(down.mul(0.55))).mul(haze).mul(strength) as never;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
  mesh.renderOrder = 6;
  return mesh;
}

/** Words on a transparent card, for name tags and markers. */
export function label(text: string, colour: string, depthTest: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 72;
  const g = canvas.getContext('2d')!;
  g.font = '700 42px "Alegreya Sans", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 8;
  g.strokeStyle = 'rgba(0,0,0,0.8)';
  g.strokeText(text, 192, 36, 372);
  g.fillStyle = colour;
  g.fillText(text, 192, 36, 372);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest, fog: false }));
  tag.scale.set(0.96, 0.18, 1);
  tag.renderOrder = 20;
  return tag;
}

const PING_SECONDS = 6;

type Ping = { root: THREE.Group; tag: THREE.Sprite; mark: THREE.Sprite; age: number; level: Dial };

/** "Look here": a mark that shows through walls, with the name of whoever set it. */
export class Pings {
  private scene: THREE.Scene;
  private live: Ping[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  add(at: Vec3, colour: number, name: string): void {
    // One each: a second one replaces the first.
    this.live.filter((p) => p.root.name === name).forEach((p) => this.remove(p));
    const root = new THREE.Group();
    root.name = name;
    root.position.set(...at);
    const css = `#${colour.toString(16).padStart(6, '0')}`;
    const tag = label(name, css, false);
    const level = uniform(0);
    const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false });
    const r = uv().sub(0.5).length().mul(2);
    const wave = time.mul(0.9).fract();
    const ring = smoothstep(0.09, 0, r.sub(wave.mul(0.7).add(0.25)).abs()).mul(wave.oneMinus());
    const dot = smoothstep(0.2, 0.14, r);
    const rim = smoothstep(0.05, 0.02, r.sub(0.24).abs());
    material.colorNode = mix(vec3(...new THREE.Color(colour).toArray()), vec3(0.01, 0.01, 0.01), rim.mul(0.8)) as never;
    material.opacityNode = ring.add(dot).add(rim).clamp(0, 1).mul(level) as never;
    const mark = new THREE.Sprite(material);
    mark.renderOrder = 20;
    root.add(mark, tag);
    this.scene.add(root);
    this.live.push({ root, tag, mark, age: 0, level });
  }

  private remove(ping: Ping): void {
    this.scene.remove(ping.root);
    ping.tag.material.map?.dispose();
    ping.tag.material.dispose();
    ping.mark.material.dispose();
    this.live.splice(this.live.indexOf(ping), 1);
  }

  update(seconds: number, eye: THREE.Vector3): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const ping = this.live[i]!;
      ping.age += seconds;
      if (ping.age >= PING_SECONDS) {
        this.remove(ping);
        continue;
      }
      // About the same size on screen from any distance.
      const size = THREE.MathUtils.clamp(ping.root.position.distanceTo(eye) * 0.14, 0.12, 2.5);
      ping.mark.scale.setScalar(size * 1.5);
      ping.tag.scale.set(size * 2.2, size * 0.42, 1);
      ping.tag.position.y = size * 0.8;
      ping.level.value = Math.min(1, ping.age * 5, (PING_SECONDS - ping.age) * 1.5);
      ping.tag.material.opacity = ping.level.value;
    }
  }
}
