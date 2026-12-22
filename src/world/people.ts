import * as THREE from 'three/webgpu';
import {
  attribute, float, Fn, mix, mx_noise_float, normalView, normalViewGeometry, normalWorldGeometry, positionGeometry, positionLocal, positionViewDirection,
  positionWorld, sign, sin, smoothstep, step, time, uniform, vec3,
} from 'three/tsl';
import { PATTERN } from './tailor.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type Dial = THREE.UniformNode<'float', number>;

const paint = attribute<'vec4'>('paint', 'vec4');
const is = (name: keyof typeof PATTERN): F => step(paint.w.sub(PATTERN[name]).abs(), float(0.4)) as unknown as F;
/** 1 inside an ellipse on the face, mirrored left and right, 0 outside. */
const spot = (x: number, y: number, width: number, height: number): F => {
  const p = positionGeometry;
  const front = step(0.06, p.z);
  return smoothstep(1, 0.2, vec3(p.x.abs().sub(x).div(width), p.y.sub(y).div(height), 0).length()).mul(front) as unknown as F;
};

/** The painted colour, with stripes, spots and blushing cheeks drawn in the body's rest pose so they stay on it. */
const surface = (): V3 => {
  const p = positionGeometry;
  const base = paint.rgb;
  const around = p.x.add(p.z.mul(0.35));
  const stripes = step(0.5, around.mul(17).fract());
  const bands = step(0.5, p.y.mul(16).fract());
  const diamonds = step(0, sin(around.mul(30).add(p.y.mul(22))).mul(sin(around.mul(30).sub(p.y.mul(22)))));
  const dots = smoothstep(0.17, 0.24, vec3(p.x.mul(15).fract(), p.y.mul(15).fract(), 0.5).sub(0.5).length());
  // Broken rings, uneven in size.
  const cell = sin(p.x.mul(52).add(sin(p.y.mul(24)).mul(1.6))).mul(sin(p.y.mul(46).add(sin(p.x.mul(22).add(p.z.mul(19))).mul(1.8))));
  const ring = smoothstep(0.18, 0.3, cell.abs()).mul(smoothstep(0.78, 0.62, cell.abs()));

  let out: V3 = base as unknown as V3;
  const over = (on: F, by: F, other: V3) => {
    out = mix(out, other, on.mul(by)) as unknown as V3;
  };
  over(is('stripes'), stripes as unknown as F, base.mul(0.5).add(vec3(0.02, 0.03, 0.05)) as unknown as V3);
  over(is('bands'), bands as unknown as F, base.mul(0.62) as unknown as V3);
  over(is('diamonds'), diamonds as unknown as F, vec3(0.8, 0.5, 0.09) as unknown as V3);
  over(is('dots'), dots.oneMinus() as unknown as F, vec3(0.72, 0.48, 0.16) as unknown as V3);
  over(is('leopard'), ring as unknown as F, vec3(0.045, 0.02, 0.01) as unknown as V3);
  // Faces: warm cheeks, lips, and shade where the eyes sit and under the chin.
  const face = is('skin');
  over(face, spot(0.055, 1.656, 0.03, 0.026).mul(0.32) as unknown as F, vec3(0.56, 0.13, 0.09) as unknown as V3);
  over(face, spot(0, 1.6165, 0.027, 0.009).mul(0.75) as unknown as F, vec3(0.34, 0.07, 0.055) as unknown as V3);
  over(face, spot(0.038, 1.7, 0.032, 0.024).mul(0.38) as unknown as F, base.mul(0.42) as unknown as V3);
  const neck = smoothstep(1.585, 1.55, p.y).mul(smoothstep(1.46, 1.52, p.y)).mul(smoothstep(0.14, 0.1, p.x.abs()));
  over(face.add(is('greasepaint')) as unknown as F, neck.mul(0.5) as unknown as F, base.mul(0.45) as unknown as V3);
  return out;
};

let shared: THREE.MeshStandardNodeMaterial | null = null;

/** One material for everybody made of flesh. */
export function livingMaterial(): THREE.MeshStandardNodeMaterial {
  if (shared) return shared;
  shared = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  shared.name = 'people';
  const p = positionGeometry;
  // A painter's shading: darker toward the hem, and brushed a little uneven.
  const brushed = sin(p.x.mul(31).add(sin(p.y.mul(13)).mul(2.1))).mul(sin(p.y.mul(19).add(p.z.mul(27)))).mul(0.05).add(1);
  const tone = surface().mul(mix(float(0.72), float(1), smoothstep(0, 1.1, p.y))).mul(brushed).toVar();
  shared.colorNode = tone;
  const shiny = is('gloss').add(is('silk'));
  shared.roughnessNode = mix(mix(mix(float(0.82), float(0.3), is('metal')), float(0.36), shiny), float(0.1), is('eyes'));
  shared.metalnessNode = is('metal').mul(0.85);
  // A thin light along the edges lifts a figure off the room behind it, and other players off a dark one.
  const edge = float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1)).pow(3);
  const dyed = is('dyed');
  shared.emissiveNode = tone.mul(edge.mul(mix(float(0.1), float(0.7), dyed)).add(dyed.mul(0.05))) as never;
  return shared;
}

export type GhostMaterials = { skin: THREE.Material; depth: THREE.Material };
export type GhostLook = {
  /** What is left of the colours, and the light along the edges. */
  tint: number;
  rim: number;
  /** How much of the own colour is left, how bright the body is, and how strong the edge. */
  colour: number;
  body: number;
  edge: number;
  /** Height at which the body is whole again above the mist. */
  mist: number;
  /** Carries a lantern that lights him. */
  lit?: boolean;
};
export type GhostDials = { presence: Dial; lamp: THREE.UniformNode<'vec3', THREE.Vector3>; seed: number };

const flat = (hex: number): V3 => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b) as unknown as V3;
};

/**
 * Somebody who is not quite there: dim, drained of colour and shaded like a body, light only where the eye grazes the edge,
 * hollow where the eyes were, and from the knees down no more than drifting mist. `depth` is drawn first and hides the
 * far side, or the insides would show through as a tangle.
 */
export function ghostMaterials(look: GhostLook, { presence, lamp, seed }: GhostDials): GhostMaterials {
  const p = positionGeometry;
  const now = time.add(seed);
  // In the body's rest pose, so that somebody lying or sitting fades from the feet as well.
  const wisps = mx_noise_float(vec3(positionWorld.x.mul(7), positionWorld.y.mul(4.5).sub(now.mul(0.35)), positionWorld.z.mul(7).add(seed)));
  const whole = smoothstep(look.mist * 0.12, look.mist, p.y.add(wisps.mul(0.36 * look.mist + 0.04)));
  const gone = whole.sub(float(1).sub(presence).mul(1.1).mul(wisps.mul(0.7).add(1)));

  const sway = Fn(() => {
    const q = positionLocal.toVar();
    const loose = smoothstep(0.95, 0, p.y).toVar();
    q.x.addAssign(sin(now.mul(0.9).add(p.y.mul(4.2))).mul(loose).mul(0.05));
    q.z.subAssign(loose.mul(loose).mul(0.13).add(sin(now.mul(1.15).add(p.x.mul(6))).mul(loose).mul(0.04)));
    return q;
  });

  const depth = new THREE.MeshBasicNodeMaterial({ colorWrite: false, side: THREE.DoubleSide });
  depth.positionNode = sway() as never;
  depth.maskNode = gone.greaterThan(0.3) as never;

  const skin = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide });
  skin.positionNode = sway() as never;
  // Cloth is seen from both sides; this material does not turn the normal by itself.
  const toward = normalViewGeometry.dot(positionViewDirection).toVar();
  const side = sign(toward);
  const n = normalWorldGeometry.mul(side).toVar();
  const facing = toward.abs().clamp(0, 1);
  const rim = float(1).sub(facing).pow(3);

  const crease = sin(p.x.mul(64).add(sin(p.y.mul(11)).mul(2.4)).add(p.z.mul(20))).mul(sin(p.y.mul(9).add(p.x.mul(17))));
  const cloth = float(1).sub(is('skin')).mul(crease).mul(0.16).add(1);
  // Moonlight from above, and a little from where one stands.
  const above = n.dot(vec3(0.28, 0.86, 0.42)).mul(0.5).add(0.5).pow(2);
  const light = above.mul(0.62).add(facing.pow(1.5).mul(0.3)).add(0.05);
  const own = surface().toVar();
  const grey = own.dot(vec3(0.3, 0.55, 0.15));
  const drained = mix(vec3(grey, grey, grey), own, look.colour).mul(flat(look.tint));

  // Sunken sockets, cheeks fallen in, a mouth a little open.
  const hollow = spot(0.037, 1.696, 0.034, 0.027).mul(1.5).clamp(0, 1).mul(0.96)
    .max(spot(0, 1.614, 0.024, 0.012).mul(0.85))
    .max(spot(0.062, 1.632, 0.022, 0.034).mul(look.lit ? 0.75 : 0.42));
  let lit = drained.mul(light).mul(cloth).mul(look.body);
  if (look.lit) {
    const ray = lamp.sub(positionWorld).toVar();
    const near = float(1).div(ray.dot(ray).mul(3.2).add(1.3));
    const fire = sin(now.mul(11)).mul(0.06).add(sin(now.mul(7.3)).mul(0.07)).add(0.9);
    const caught = n.dot(ray.normalize()).add(0.12).clamp(0, 1).mul(near).mul(fire);
    lit = lit.add(own.add(0.035).mul(vec3(1, 0.2, 0.055)).mul(caught).mul(1.15)) as never;
  }
  const veil = flat(look.rim).mul(rim.mul(look.edge).mul(wisps.mul(0.5).add(0.85)));
  // Where the body comes apart, the mist itself catches some light.
  const fray = whole.mul(float(1).sub(whole)).mul(4).mul(flat(look.rim)).mul(0.09);
  let out = lit.add(veil).mul(float(1).sub(hollow.mul(is('skin')))).add(fray);
  out = mix(out, vec3(0.004, 0.004, 0.005), is('eyes')) as never;
  out = mix(out, own.mul(vec3(1.15, 0.36, 0.13)).mul(smoothstep(1.665, 1.725, p.y).oneMinus().mul(1.5).add(0.35)), is('lens')) as never;
  out = mix(out, own.mul(3.2), is('lamp')) as never;
  // Never quite steady, and now and then it almost goes out.
  const dip = smoothstep(0.93, 1, sin(now.mul(0.83)).mul(sin(now.mul(0.37).add(2)))).mul(sin(now.mul(31)).mul(0.5).add(0.5)).mul(0.45);
  const breathing = sin(now.mul(1.9)).mul(0.05).add(sin(now.mul(8.7)).mul(0.025)).add(0.95).sub(dip);
  skin.colorNode = out.mul(breathing) as never;
  const solid = is('lens').add(is('lamp')).add(hollow.mul(is('skin'))).add(is('eyes')).clamp(0, 1);
  skin.opacityNode = smoothstep(0.28, 1, gone).mul(mix(mix(float(look.lit ? 0.95 : 0.84), float(1), rim), float(1), solid)).mul(presence) as never;
  return { skin, depth };
}

let ghosts = 0;
/** How present a ghost is, 0 to 1, where his lantern is, and a number that keeps two of them from moving alike. */
export const ghostDials = (): GhostDials => ({ presence: uniform(1), lamp: uniform(new THREE.Vector3()), seed: (ghosts++ * 7.31) % 40 });
