import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Look as NpcLook } from '../shared/layout.ts';

export type Look = NpcLook | 'player';

/** How a part is painted, on top of its colour. The numbers go to the shader in `people.ts`. */
export const PATTERN = { plain: 0, stripes: 1, leopard: 2, diamonds: 3, dots: 4, bands: 5, metal: 6, eyes: 7, skin: 8 } as const;
type Pattern = keyof typeof PATTERN;

type Paint = number | [colour: number, pattern: Pattern];
type Piece = { geometry: THREE.BufferGeometry; paint: Paint; bone: string };

type Costume = {
  /** File in public/models/characters. */
  model: string;
  /** Colours by material name. Anything not listed keeps the model's own colour. */
  paint: Record<string, Paint>;
  /** Drops the part of a material above this height (model units), such as a hat band without its hat. */
  below?: Record<string, number>;
  /** Broadens or shrinks the whole figure. */
  scale?: [number, number, number];
  /** Added pieces, in the model's own space: feet at y 0, chin about 2.05, eyes 2.6, crown 3.1, face at z 0.45. */
  extras?: () => Piece[];
};

type Place = { at?: [number, number, number]; turn?: [number, number, number]; scale?: [number, number, number]; bone?: string };

function piece(geometry: THREE.BufferGeometry, paint: Paint, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], bone = 'Head' }: Place = {}): Piece {
  geometry.applyMatrix4(
    new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale)),
  );
  return { geometry, paint, bone };
}

const ball = (r: number, detail = 14) => new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7));
const tube = (points: [number, number, number][], radius: number, segments = 14) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, 7);

/** A curled moustache under the nose. `droop` pulls the tips down. */
function moustache(colour: number, size: number, droop = 0): Piece[] {
  return [-1, 1].map((side) =>
    piece(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          [[0.01, 0, 0.02], [0.13, -0.045, 0.015], [0.26, -0.03 - droop * 0.5, -0.03], [0.34, 0.06 - droop, -0.08], [0.31, 0.11 - droop, -0.08]].map(
            ([x, y, z]) => new THREE.Vector3(side * x! * size, y! * size, z! * size),
          ),
        ),
        14, 0.034 * size, 7,
      ),
      colour,
      { at: [0, 2.3, 0.5] },
    ),
  );
}

/** Eyebrows: `tilt` above zero looks worried, below zero angry. */
const brows = (colour: number, tilt: number, thick = 0.03): Piece[] =>
  [-1, 1].map((side) => piece(new THREE.CapsuleGeometry(thick, 0.15, 4, 8), colour, { at: [side * 0.24, 2.86, 0.455], turn: [0, side * 0.35, Math.PI / 2 - side * tilt] }));

function clown(): Piece[] {
  const red = 0xc81e14;
  const orange = 0xe2590f;
  const out: Piece[] = [
    piece(ball(0.115, 18), red, { at: [0, 2.42, 0.56] }),
    // A painted mouth: a white patch, a red smile a little wider than his own.
    piece(ball(0.3, 20), 0xfffaf0, { at: [0, 2.24, 0.33], scale: [1, 0.46, 0.62] }),
    piece(tube([[-0.23, 2.3, 0.45], [-0.13, 2.2, 0.51], [0, 2.17, 0.53], [0.13, 2.2, 0.51], [0.23, 2.3, 0.45]], 0.026, 18), red),
    ...brows(0x1b1a2c, 0.35, 0.022),
  ];
  for (const side of [-1, 1]) {
    // Tears and lashes in blue greasepaint, above and below each eye.
    out.push(piece(new THREE.ConeGeometry(0.045, 0.17, 10), 0x1f4fb0, { at: [side * 0.24, 2.44, 0.475], turn: [Math.PI, 0, 0], scale: [1, 1, 0.35] }));
    for (const [x, y, z, r] of [
      [0.56, 2.68, 0.02, 0.2], [0.63, 2.88, -0.08, 0.21], [0.6, 2.5, -0.1, 0.19], [0.52, 3.03, -0.16, 0.19], [0.52, 2.62, -0.28, 0.2],
      [0.48, 2.86, -0.34, 0.21], [0.36, 2.56, -0.44, 0.19], [0.68, 2.72, -0.14, 0.17], [0.2, 2.74, -0.52, 0.2],
    ] as const) out.push(piece(ball(r, 9), (x * 100) % 2 > 1 ? orange : 0xf06a1c, { at: [side * x, y, z] }));
  }
  // The ruff: two rows of pleats.
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 18; i++) {
      const a = ((i + row / 2) / 18) * Math.PI * 2;
      out.push(piece(ball(0.12, 8), row ? 0xe9b32a : 0xf6efdf, { at: [Math.sin(a) * (0.4 + row * 0.08), 2.03 - row * 0.07, Math.cos(a) * (0.33 + row * 0.08) - 0.03], turn: [0, a, 0], scale: [0.55, 0.45, 1.25], bone: 'Neck' }));
    }
  }
  for (const y of [1.76, 1.5, 1.24]) out.push(piece(ball(0.075, 10), 0xf2b21d, { at: [0, y, 0.24 + (1.76 - y) * 0.06], bone: 'Torso' }));
  // A little hat, worn at an angle.
  out.push(
    piece(new THREE.CylinderGeometry(0.2, 0.24, 0.3, 20), 0x1f3f96, { at: [0.2, 3.26, 0.06], turn: [0.05, 0, -0.3] }),
    piece(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 24), 0x1f3f96, { at: [0.155, 3.115, 0.05], turn: [0.05, 0, -0.3] }),
    piece(new THREE.CylinderGeometry(0.245, 0.25, 0.07, 20), 0xf2b21d, { at: [0.168, 3.155, 0.052], turn: [0.05, 0, -0.3] }),
    piece(ball(0.06, 9), red, { at: [0.36, 3.24, 0.2] }),
  );
  return out;
}

function teller(): Piece[] {
  const plum = 0x4a1760;
  const gold: Paint = [0xe0a92e, 'metal'];
  const out: Piece[] = [
    // A headscarf over the hair, knotted at one side, its tail over the shoulder.
    piece(new THREE.SphereGeometry(0.66, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), [0x7a1f52, 'dots'], { at: [0, 2.72, -0.05], turn: [-0.28, 0, 0], scale: [1, 0.86, 1.02] }),
    piece(new THREE.TorusGeometry(0.6, 0.055, 8, 32), 0x8f2a5e, { at: [0, 2.8, -0.02], turn: [Math.PI / 2 - 0.28, 0, 0], scale: [1, 1.03, 1] }),
    piece(ball(0.13, 12), 0x8f2a5e, { at: [-0.58, 2.72, -0.2] }),
    piece(tube([[-0.6, 2.7, -0.2], [-0.72, 2.45, -0.16], [-0.62, 2.1, -0.02], [-0.56, 1.8, 0.1]], 0.075), [0x7a1f52, 'dots']),
    piece(tube([[-0.62, 2.7, -0.24], [-0.78, 2.5, -0.26], [-0.74, 2.2, -0.22]], 0.06), 0x8f2a5e),
    ...brows(0x1a1210, 0.05, 0.022),
  ];
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.2;
    out.push(piece(new THREE.CylinderGeometry(0.045, 0.045, 0.014, 12), gold, { at: [Math.sin(a) * 0.6, 2.9 - Math.abs(i) * 0.012, Math.cos(a) * 0.6 - 0.02], turn: [Math.PI / 2 - 0.1, 0, -a] }));
  }
  for (const side of [-1, 1]) out.push(piece(new THREE.TorusGeometry(0.1, 0.018, 8, 20), gold, { at: [side * 0.57, 2.33, 0.08], turn: [0, 1.1 * side, 0] }));
  // A shawl over the shoulders, and beads.
  out.push(piece(new THREE.CylinderGeometry(0.3, 0.68, 0.5, 28, 1, true), plum, { at: [0, 1.86, -0.03], scale: [1, 1, 0.68], bone: 'Torso' }));
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    out.push(piece(new THREE.ConeGeometry(0.028, 0.13, 5), gold, { at: [Math.sin(a) * 0.68, 1.57, Math.cos(a) * 0.46 - 0.03], turn: [Math.PI, 0, 0], bone: 'Torso' }));
  }
  for (let i = 0; i <= 14; i++) {
    const t = i / 7 - 1;
    out.push(piece(ball(0.036, 8), i % 3 ? 0x1f8a78 : gold, { at: [t * 0.3, 1.66 + t * t * 0.32, 0.38 - t * t * 0.16], bone: 'Torso' }));
  }
  return out;
}

function strongman(): Piece[] {
  const dark = 0x2a1a12;
  const out: Piece[] = [...moustache(dark, 1.25), ...brows(dark, 0.18, 0.04)];
  // Sideburns, a championship belt, leather cuffs.
  for (const side of [-1, 1]) {
    out.push(piece(ball(0.11, 10), dark, { at: [side * 0.5, 2.5, 0.12], scale: [0.45, 1.5, 0.9] }));
    out.push(piece(new THREE.CylinderGeometry(0.17, 0.16, 0.2, 14), 0x4a2b17, { at: [side * 1.2, 1.94, -0.04], turn: [0, 0, Math.PI / 2], bone: side > 0 ? 'LowerArm.L' : 'LowerArm.R' }));
  }
  out.push(
    piece(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 28, 1, true), 0x3a1d10, { at: [0, 1.13, -0.05], scale: [1, 1, 0.72], bone: 'Abdomen' }),
    piece(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24), [0xe0a92e, 'metal'], { at: [0, 1.13, 0.28], turn: [Math.PI / 2, 0, 0], bone: 'Abdomen' }),
  );
  return out;
}

const ringmaster = (): Piece[] => [
  ...moustache(0x1c1410, 1.05),
  ...brows(0x1c1410, -0.12, 0.028),
  piece(ball(0.09, 10), 0x1c1410, { at: [0, 2.1, 0.44], scale: [0.6, 1.1, 0.6] }),
  piece(tube([[-0.05, 1.62, 0.3], [0.08, 1.5, 0.32], [0.24, 1.52, 0.29]], 0.013), [0xe0a92e, 'metal'], { bone: 'Torso' }),
];

/** Bows, caps and glasses, so a ghost is somebody and not just a shape. */
const nurse = (): Piece[] => [
  piece(new THREE.CylinderGeometry(0.3, 0.38, 0.26, 24, 1, true), 0xffffff, { at: [0, 3.17, -0.02], turn: [-0.16, 0, 0], scale: [1, 1, 0.8] }),
  piece(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24), 0xffffff, { at: [0, 3.3, -0.04], turn: [-0.16, 0, 0], scale: [1, 1, 0.8] }),
  piece(new THREE.BoxGeometry(0.16, 0.05, 0.03), 0xb02a2a, { at: [0, 3.2, 0.3], turn: [-0.3, 0, 0] }),
  piece(new THREE.BoxGeometry(0.05, 0.16, 0.03), 0xb02a2a, { at: [0, 3.2, 0.3], turn: [-0.3, 0, 0] }),
  ...brows(0x5a4632, 0.22, 0.018),
];

const doctor = (): Piece[] => [
  ...[-1, 1].map((side) => piece(new THREE.TorusGeometry(0.15, 0.02, 8, 24), 0x15100e, { at: [side * 0.225, 2.62, 0.53], turn: [0, side * 0.12, 0] })),
  piece(new THREE.CapsuleGeometry(0.016, 0.1, 3, 6), 0x15100e, { at: [0, 2.63, 0.55], turn: [0, 0, Math.PI / 2] }),
  ...brows(0xe8e4dc, -0.32, 0.034),
  ...moustache(0xe8e4dc, 0.8, 0.1),
];

const patient = (): Piece[] => [...brows(0x3a2a20, 0.4, 0.024), piece(new THREE.TorusGeometry(0.13, 0.03, 8, 16), 0xffffff, { at: [1.34, 1.94, -0.04], turn: [0, Math.PI / 2, 0], bone: 'LowerArm.L' })];

const oldLady = (): Piece[] => [
  ...brows(0xf0ece4, 0.25, 0.02),
  // A comb-over of long hair down the front of one shoulder.
  piece(tube([[0.42, 2.5, 0.2], [0.5, 2.1, 0.28], [0.42, 1.7, 0.32], [0.38, 1.3, 0.32]], 0.09), 0xf0ece4),
  piece(tube([[0.36, 2.4, 0.26], [0.38, 2, 0.34], [0.32, 1.6, 0.36], [0.3, 1.25, 0.34]], 0.07), 0xdcd8d0),
  // Her bed jacket.
  piece(new THREE.CylinderGeometry(0.3, 0.62, 0.42, 24, 1, true), 0xd8c4cc, { at: [0, 1.86, -0.03], scale: [1, 1, 0.66], bone: 'Torso' }),
];

const signalman = (): Piece[] => [
  ...moustache(0xc8c2b8, 1.3, 0.16),
  ...brows(0xc8c2b8, 0.1, 0.036),
  // A railway cap: band, soft crown, peak and badge, with grey hair showing under it.
  piece(new THREE.CylinderGeometry(0.57, 0.555, 0.2, 28), 0x1a2430, { at: [0, 2.93, -0.02], turn: [-0.1, 0, 0] }),
  piece(new THREE.CylinderGeometry(0.68, 0.58, 0.16, 28), 0x2b3b4c, { at: [0, 3.1, -0.04], turn: [-0.1, 0, 0] }),
  piece(new THREE.CylinderGeometry(0.42, 0.42, 0.035, 24, 1, false, -Math.PI / 2, Math.PI), 0x0e1318, { at: [0, 2.86, 0.38], turn: [0.32, 0, 0], scale: [1.08, 1, 0.85] }),
  piece(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), [0xe0a92e, 'metal'], { at: [0, 2.97, 0.56], turn: [Math.PI / 2 - 0.1, 0, 0] }),
  ...[-1, 1].map((side) => piece(ball(0.13, 10), 0xc8c2b8, { at: [side * 0.5, 2.68, -0.05], scale: [0.5, 1.2, 1.6] })),
];

const girl = (): Piece[] => [
  ...brows(0x2a1a14, 0.2, 0.018),
  ...[-1, 1].map((side) => piece(ball(0.13, 12), 0xc05a78, { at: [0.32 + side * 0.11, 3.1, 0.2], turn: [0, 0, side * 0.4], scale: [1, 0.65, 0.45] })),
  piece(ball(0.05, 8), 0xa03a5a, { at: [0.32, 3.1, 0.24] }),
];

/** Eyes, a wet nose, a tongue, and a collar with his name on it. The dog's own space: nose at z 2.04, back at y 2. */
const dog = (): Piece[] => [
  ...[-1, 1].flatMap((side) => [
    piece(ball(0.15, 14), 0xe9dcc6, { at: [side * 0.25, 2.24, 1.79] }),
    piece(ball(0.115, 14), [0x1c0d07, 'eyes'], { at: [side * 0.255, 2.24, 1.85] }),
    piece(ball(0.035, 8), 0xffffff, { at: [side * 0.255 + 0.035, 2.29, 1.95] }),
  ]),
  piece(ball(0.1, 12), [0x090505, 'eyes'], { at: [0, 1.98, 2.03], scale: [1.3, 0.8, 0.7] }),
  piece(new THREE.CapsuleGeometry(0.09, 0.14, 4, 10), 0xd4607a, { at: [0, 1.6, 1.97], scale: [1, 1, 0.35] }),
  piece(new THREE.TorusGeometry(0.46, 0.06, 8, 24), 0xa81c1c, { at: [0, 1.62, 0.98], turn: [0.35, 0, 0], bone: 'Neck' }),
  piece(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16), [0xe0a92e, 'metal'], { at: [0, 1.12, 1.25], turn: [Math.PI / 2, 0, 0], bone: 'Neck' }),
];

const SKIN: Paint = [0xc98b66, 'skin'];
const PALE: Paint = [0xd8d2c8, 'skin'];
const EYES: Paint = [0x17110f, 'eyes'];

export const COSTUMES: Record<Look, Costume> = {
  player: { model: 'casual', paint: { Skin: SKIN, Pants: 0x2d2a33, Hair: 0x3a2417, Face: EYES, Belt: 0x3b2618 } },
  clown: {
    model: 'casual',
    paint: { Skin: [0xf4eee4, 'skin'], Shirt: [0xc9281f, 'diamonds'], Pants: [0x2350a8, 'stripes'], Belt: 0xf2b21d, Hair: 0xe2590f, Face: EYES },
    extras: clown,
  },
  teller: {
    model: 'witch',
    paint: { Skin: [0xb67c5c, 'skin'], Clothes: 0x4a1760, Gold: [0xe0a92e, 'metal'], Belt: 0x8a1c4b, Hair: 0x1a1210, Face: EYES },
    below: { Belt: 2.2 },
    extras: teller,
  },
  ringmaster: { model: 'classy', paint: { Skin: SKIN, Shirt: 0x9a1b17, Pants: 0x14110f, Detail: [0xd9a520, 'metal'], Hair: 0x241a14, Hat: 0x14110f, Face: EYES }, extras: ringmaster },
  strongman: {
    model: 'bald',
    paint: { Skin: [0xc48460, 'skin'], Shirt: [0xd09a48, 'leopard'], Pants: [0xd09a48, 'leopard'], Belt: 0x3a1d10, Face: EYES },
    scale: [1.34, 1.13, 1.3],
    extras: strongman,
  },
  dog: { model: 'pug', paint: { Beige: 0xb98350, Brown: 0x21130d }, extras: dog },
  'ghost-nurse': { model: 'nurse', paint: { Skin: PALE, Main: 0xf2f4f0, Black: 0x6a8a9a, Brown: 0x3a4a56, Hair: 0x8a6a48, Face: EYES }, extras: nurse },
  'ghost-patient': { model: 'casual', paint: { Skin: PALE, Shirt: [0xe4ead8, 'stripes'], Pants: [0xe4ead8, 'stripes'], Belt: 0xe4ead8, Hair: 0x4a3626, Face: EYES }, extras: patient, scale: [0.9, 0.94, 0.9] },
  'ghost-doctor': { model: 'doctor', paint: { Skin: PALE, Main: 0xf0e8e4, Black: 0x4a1410, Brown: 0x241414, Hair: 0xe0dcd6, Face: EYES }, extras: doctor, scale: [1, 1.09, 1] },
  'ghost-lady': { model: 'lady', paint: { Skin: PALE, Shirt: 0xe8dce0, Pants: 0xe8dce0, Belt: 0xe8dce0, Hair: 0xf0ece4, Face: EYES }, extras: oldLady, scale: [0.9, 0.92, 0.9] },
  'ghost-man': { model: 'worker', paint: { Skin: PALE, Shirt: 0xdfe4e6, Vest: 0x34465a, Pants: 0x2a3848, Face: EYES }, extras: signalman },
  'ghost-girl': { model: 'casual-f', paint: { Skin: PALE, Shirt: [0xe6d4da, 'dots'], Pants: 0xe6d4da, Belt: 0xc05a78, Hair: 0x3a2018, Face: EYES }, extras: girl, scale: [0.93, 0.95, 0.93] },
};

const colour = new THREE.Color();

/** Gives every vertex the paint, and the attributes the merge needs. */
function painted(source: THREE.BufferGeometry, paint: Paint, own: THREE.Color | null, bone: number | null): THREE.BufferGeometry {
  const count = source.getAttribute('position').count;
  const out = new THREE.BufferGeometry();
  const copy = (name: string, size: number) => {
    const from = source.getAttribute(name);
    const values = new Float32Array(count * size);
    for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) values[i * size + c] = from.getComponent(i, c);
    out.setAttribute(name, new THREE.BufferAttribute(values, size));
  };
  copy('position', 3);
  copy('normal', 3);
  const joints = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    if (bone === null) {
      for (let c = 0; c < 4; c++) {
        joints[i * 4 + c] = source.getAttribute('skinIndex').getComponent(i, c);
        weights[i * 4 + c] = source.getAttribute('skinWeight').getComponent(i, c);
      }
    } else {
      joints[i * 4] = bone;
      weights[i * 4] = 1;
    }
  }
  out.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  const [hex, pattern] = typeof paint === 'number' ? ([paint, 'plain'] as const) : paint;
  colour.setHex(hex);
  if (own) colour.copy(own);
  const shades = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) shades.set([colour.r, colour.g, colour.b, PATTERN[pattern]], i * 4);
  out.setAttribute('paint', new THREE.BufferAttribute(shades, 4));
  const index = source.getIndex();
  out.setIndex(index ? Array.from(index.array) : Array.from({ length: count }, (_, i) => i));
  return out;
}

/** Rounds off the facets of the models, but keeps real edges. */
function soften(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const places = new Map<string, number[]>();
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * 500)},${Math.round(position.getY(i) * 500)},${Math.round(position.getZ(i) * 500)}`;
    const list = places.get(key);
    if (list) list.push(i);
    else places.set(key, [i]);
  }
  const own = new THREE.Vector3();
  const other = new THREE.Vector3();
  const sum = new THREE.Vector3();
  const out = new Float32Array(position.count * 3);
  for (const list of places.values()) {
    for (const i of list) {
      own.fromBufferAttribute(normal, i);
      sum.set(0, 0, 0);
      for (const j of list) if (other.fromBufferAttribute(normal, j).dot(own) > 0.45) sum.add(other);
      sum.normalize().toArray(out, i * 3);
    }
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

function cutAbove(geometry: THREE.BufferGeometry, height: number): void {
  const index = geometry.getIndex()!;
  const position = geometry.getAttribute('position');
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (corners.every((c) => position.getY(c) <= height)) kept.push(...corners);
  }
  geometry.setIndex(kept);
}

/** One geometry for the whole figure, so that somebody dressed up still takes a single draw call. */
export function dress(look: Look, skins: THREE.SkinnedMesh[], shirt?: number): THREE.BufferGeometry {
  const costume = COSTUMES[look];
  const bones = skins[0]!.skeleton.bones;
  const parts = skins.map((skin) => {
    const own = skin.material as THREE.MeshStandardMaterial;
    const paint = own.name === 'Shirt' && shirt !== undefined ? shirt : costume.paint[own.name];
    const part = painted(skin.geometry, paint ?? 0xffffff, paint === undefined ? own.color : null, null);
    soften(part);
    // The models' eyebrows belong to the eyes. Costumes bring their own.
    const limit = costume.below?.[own.name] ?? (own.name === 'Face' && costume.extras ? 2.68 : undefined);
    if (limit !== undefined) cutAbove(part, limit);
    return part;
  });
  for (const extra of costume.extras?.() ?? []) {
    // three.js strips the dots that glTF bone names may carry.
    const bone = bones.findIndex((b) => b.name === extra.bone.replace('.', ''));
    parts.push(painted(extra.geometry, extra.paint, null, Math.max(0, bone)));
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}
