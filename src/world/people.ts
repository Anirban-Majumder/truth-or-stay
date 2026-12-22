import * as THREE from 'three/webgpu';
import {
  attribute, float, Fn, mix, mx_noise_float, normalView, positionGeometry, positionLocal, positionViewDirection, positionWorld,
  sin, smoothstep, step, time, uniform, vec3,
} from 'three/tsl';
import { PATTERN } from './costumes.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

const paint = attribute<'vec4'>('paint', 'vec4');
const is = (name: keyof typeof PATTERN): F => step(paint.w.sub(PATTERN[name]).abs(), float(0.4)) as unknown as F;

/** The painted colour, with stripes, spots and blushing cheeks drawn in the body's rest pose so they stay on it. */
const surface = (): V3 => {
  const p = positionGeometry;
  const base = paint.rgb;
  const around = p.x.add(p.z.mul(0.35));
  const stripes = step(0.5, around.mul(6.5).fract());
  const bands = step(0.5, p.y.mul(6).fract());
  const diamonds = step(0, sin(around.mul(13).add(p.y.mul(11))).mul(sin(around.mul(13).sub(p.y.mul(11)))));
  const dots = smoothstep(0.12, 0.17, vec3(p.x.mul(5).fract(), p.y.mul(5).fract(), 0.5).sub(0.5).length().sub(0.08));
  // Broken rings, uneven in size.
  const cell = sin(p.x.mul(19).add(sin(p.y.mul(9)).mul(1.6))).mul(sin(p.y.mul(17).add(sin(p.x.mul(8).add(p.z.mul(7))).mul(1.8))));
  const spot = smoothstep(0.18, 0.3, cell.abs()).mul(smoothstep(0.78, 0.62, cell.abs()));

  let out: V3 = base as unknown as V3;
  const over = (on: F, by: F, other: V3) => {
    out = mix(out, other, on.mul(by)) as unknown as V3;
  };
  over(is('stripes'), stripes as unknown as F, base.mul(0.55).add(vec3(0.02, 0.03, 0.05)) as unknown as V3);
  over(is('bands'), bands as unknown as F, vec3(0.8, 0.76, 0.68) as unknown as V3);
  over(is('diamonds'), diamonds as unknown as F, vec3(0.86, 0.6, 0.12) as unknown as V3);
  over(is('dots'), dots.oneMinus() as unknown as F, vec3(0.86, 0.62, 0.24) as unknown as V3);
  over(is('leopard'), spot as unknown as F, vec3(0.045, 0.02, 0.01) as unknown as V3);
  const cheek = smoothstep(0.2, 0.02, vec3(p.x.abs().sub(0.34), p.y.sub(2.38), p.z.sub(0.4)).length());
  over(is('skin'), cheek.mul(0.4) as unknown as F, vec3(0.62, 0.16, 0.12) as unknown as V3);
  return out;
};

let shared: THREE.MeshStandardNodeMaterial | null = null;

/** One material for everybody made of flesh. */
export function livingMaterial(): THREE.MeshStandardNodeMaterial {
  if (shared) return shared;
  shared = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  shared.name = 'people';
  shared.colorNode = surface();
  shared.roughnessNode = mix(mix(float(0.78), float(0.32), is('metal')), float(0.12), is('eyes'));
  shared.metalnessNode = is('metal').mul(0.85);
  return shared;
}

export type GhostMaterials = { skin: THREE.Material; depth: THREE.Material };

const flat = (hex: number): V3 => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b) as unknown as V3;
};

/**
 * A person made of cold light: the face and clothes still readable, bright at the edges, the legs drifting away into
 * nothing. `depth` is drawn first and hides the far side, or the insides would show through as a tangle.
 */
export function ghostMaterials(tint: number, eyes: number, presence: THREE.UniformNode<'float', number>, floor: THREE.UniformNode<'float', number>): GhostMaterials {
  const height = positionWorld.y.sub(floor);
  const wisps = mx_noise_float(vec3(positionWorld.x.mul(5), height.mul(3.2).sub(time.mul(0.55)), positionWorld.z.mul(5)));
  const feet = smoothstep(0.02, 0.85, height.add(wisps.mul(0.3)));
  const gone = feet.sub(float(1).sub(presence).mul(1.05));

  const sway = Fn(() => {
    const p = positionLocal.toVar();
    // More toward the hem. Model space, where the figure is about three units tall.
    const loose = smoothstep(1.5, 0, positionGeometry.y);
    p.x.addAssign(sin(time.mul(1.3).add(positionGeometry.y.mul(2.4))).mul(loose).mul(0.12));
    p.z.subAssign(loose.mul(loose).mul(0.32).add(sin(time.mul(1.7).add(positionGeometry.x.mul(3))).mul(loose).mul(0.08)));
    return p;
  });

  const depth = new THREE.MeshBasicNodeMaterial({ colorWrite: false });
  depth.positionNode = sway() as never;
  depth.maskNode = gone.greaterThan(0.32) as never;

  const skin = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: true });
  skin.positionNode = sway() as never;
  const facing = normalView.dot(positionViewDirection).abs();
  const rim = float(1).sub(facing).pow(2.2);
  // Lit softly from above and in front, the way a face is by moonlight.
  const form = normalView.y.mul(0.32).add(normalView.z.mul(0.42)).add(0.34).clamp(0.08, 1);
  const grey = surface().dot(vec3(0.3, 0.55, 0.15));
  const body = flat(tint).mul(mix(grey, float(0.75), 0.2)).mul(form).mul(1.05);
  const veins = smoothstep(0.35, 0.75, wisps.add(0.5)).mul(0.14);
  const glow = flat(tint).mul(rim.mul(1.5).add(veins));
  // Sunken sockets, and a mouth a little open.
  const q = positionGeometry;
  const socket = smoothstep(0.24, 0.06, vec3(q.x.abs().sub(0.235), q.y.sub(2.57).mul(0.8), q.z.sub(0.45).mul(0.6)).length());
  const mouth = smoothstep(1, 0.55, vec3(q.x.div(0.1), q.y.sub(2.235).div(0.05), q.z.sub(0.47).div(0.2)).length());
  const hollow = socket.mul(0.8).max(mouth.mul(0.85)).mul(is('skin'));
  const flesh = body.add(glow).mul(float(1).sub(hollow));
  const lit = mix(flesh, flat(eyes).mul(1.25), is('eyes'));
  const breathing = sin(time.mul(2.1)).mul(0.05).add(sin(time.mul(9.7)).mul(0.025)).add(0.95);
  skin.colorNode = lit.mul(breathing) as never;
  skin.opacityNode = gone.clamp(0, 1).mul(mix(float(0.8), float(0.97), rim)).mul(mix(float(1), float(1.4), is('eyes'))).clamp(0, 1).mul(presence) as never;
  return { skin, depth };
}

/** How present a ghost is, 0 to 1, and the height of the floor it is fading into. */
export const ghostUniforms = () => ({ presence: uniform(1), floor: uniform(0) });
