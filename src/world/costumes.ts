import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Look as NpcLook } from '../shared/layout.ts';
import { ball, brows, cloth, curl, hat, PATTERN, piece, ribbon, sleeve, soften, tube, type Paint, type Piece, type Point } from './tailor.ts';

export type Look = NpcLook | 'player';

type Costume = {
  /** File in public/models/characters. */
  model: string;
  /** Colours by the role a part plays, see `scripts/trim-characters.py`. A part without one is left out. */
  paint: Record<string, Paint>;
  /** Broadens or shrinks the whole figure. */
  scale?: Point;
  /** Added pieces, in the model's own space: metres, arms out, feet at 0, chin 1.56, eyes 1.7, crown 1.83, tip of the nose z 0.175. */
  extras?: (colour: number) => Piece[];
};

const SIDES = [-1, 1] as const;
const GOLD: Paint = [0xd9a02c, 'metal'];

/** A curled moustache under the nose. `droop` pulls the tips down. */
const moustache = (colour: number, size: number, droop = 0): Piece[] =>
  SIDES.map((side) =>
    curl(
      [[0.002, 0.003, 0.004], [0.02, 0, 0.002], [0.042, -0.006 - droop * 0.4, -0.014], [0.06, 0.004 - droop, -0.032], [0.066, 0.018 - droop, -0.04], [0.058, 0.024 - droop, -0.034]]
        .map(([x, y, z]) => [side * x! * size, 1.636 + y! * size, 0.162 + z! * size] as Point),
      0.0085 * size, colour,
    ),
  );

/** Hair in a ring round a bald crown. */
const fringe = (colour: number, long: number): Piece[] =>
  Array.from({ length: 15 }, (_, i) => {
    const a = Math.PI + (i / 14 - 0.5) * 3.5;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const fall = long * (0.75 + ((i * 7) % 5) * 0.09);
    return curl([[s * 0.09, 1.735, 0.052 + c * 0.1], [s * 0.106, 1.7, 0.05 + c * 0.112], [s * 0.112, 1.7 - fall * 0.5, 0.045 + c * 0.112], [s * 0.106, 1.7 - fall, 0.045 + c * 0.108]], 0.019, colour);
  });

function clown(): Piece[] {
  const red = 0xc4160f;
  const out: Piece[] = [
    piece(ball(0.021, 16), [0xd01a10, 'gloss'], { at: [0, 1.668, 0.182] }),
    // A white muzzle with a painted smile on it, and black stars for eyes.
    piece(tube([[-0.05, 1.642, 0.128], [-0.032, 1.616, 0.152], [0, 1.608, 0.161], [0.032, 1.616, 0.152], [0.05, 1.642, 0.128]], 0.0055, 18), red),
    ...eyes(0x24485e, 0x14100f),
    ...brows(0x1f3f96, 1.762, 0.35, 0.0042),
  ];
  for (const side of SIDES) {
    out.push(piece(new THREE.ConeGeometry(0.0085, 0.036, 8), 0x1f3f96, { at: [side * 0.04, 1.666, 0.1475], turn: [Math.PI, 0, 0], scale: [1, 1, 0.35] }));
    out.push(piece(new THREE.ConeGeometry(0.0085, 0.026, 8), 0x1f3f96, { at: [side * 0.04, 1.733, 0.1525], turn: [-0.15, 0, 0], scale: [1, 1, 0.35] }));
    // Three tufts of frizzy hair a side.
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const t = i / 14;
      const r = 0.052 * Math.sqrt(t);
      out.push(piece(ball(0.033 + (i % 3) * 0.006, 7), i % 2 ? 0xd9500c : 0xf06a1c, { at: [side * (0.122 + (i % 4) * 0.012), 1.735 + Math.cos(a) * r * 1.35, 0.035 + Math.sin(a) * r * 1.25] }));
    }
    // Baggy trousers, gathered over big shoes.
    const leg = new THREE.LatheGeometry([[0.085, 1.0], [0.125, 0.9], [0.142, 0.7], [0.138, 0.45], [0.115, 0.26], [0.08, 0.2], [0.105, 0.17]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    out.push(piece(leg, [0x234fa6, 'stripes'], { at: [side * 0.085, 0, 0.035], bone: 'cloth' }));
    const foot = side > 0 ? 'Foot.L' : 'Foot.R';
    out.push(
      piece(ball(0.1, 12), [red, 'gloss'], { at: [side * 0.13, 0.06, 0.25], scale: [0.85, 0.62, 1.15], bone: foot }),
      piece(ball(0.075, 10), [0xe9b32a, 'gloss'], { at: [side * 0.13, 0.065, 0.11], scale: [0.9, 0.8, 1.6], bone: foot }),
      piece(new THREE.BoxGeometry(0.17, 0.022, 0.38, 1, 1, 4), 0x1b1512, { at: [side * 0.13, 0.011, 0.19], bone: foot }),
      piece(tube([[side * 0.075, 1.04, 0.165], [side * 0.085, 1.2, 0.195], [side * 0.09, 1.4, 0.16], [side * 0.08, 1.52, 0.06], [side * 0.07, 1.4, -0.05], [side * 0.05, 1.05, -0.06]], 0.011, 24), 0xe9b32a, { bone: 'Chest' }),
      sleeve(side, 0.5, 0.57, [0.05, 0.075], 0xf6efdf, 1),
    );
  }
  // The ruff: two pleated rings.
  for (const [y, r, colour] of [[1.505, 0.235, 0xe9b32a], [1.53, 0.2, 0xf8f1e0]] as const) {
    out.push(cloth({ rows: [[y + 0.02, 0.06, 0.065], [y + 0.008, 0.13, 0.13], [y - 0.022, r, r * 0.92]], z: 0.05, pleats: 14, deep: 0.13, segments: 70, paint: colour, bone: 'Neck', lift: 0.018 }));
  }
  for (const y of [1.42, 1.31, 1.2]) out.push(piece(ball(0.024, 8), [red, 'gloss'], { at: [0, y, 0.205 - Math.abs(y - 1.36) * 0.06], bone: 'Torso' }));
  // A little hat, worn at an angle.
  out.push(...hat([[0.105, 0], [0.108, 0.008], [0.062, 0.012], [0.06, 0.03], [0.055, 0.095], [0.05, 0.102], [0, 0.104]], 0x1f3f96, { at: [0.035, 1.828, 0.045], turn: [0.05, 0, -0.32] }, [0.0625, 0.014, 0.034, 0xe9b32a]));
  out.push(piece(ball(0.018, 9), red, { at: [0.098, 1.87, 0.075] }));
  return out;
}

function teller(): Piece[] {
  const plum = 0x43125c;
  const wine = 0x7a1f52;
  const out: Piece[] = [
    ...eyes(0x2f4a2a, 0x0d0908),
    // A headscarf knotted at one side, its tails over the shoulder.
    piece(new THREE.SphereGeometry(0.128, 22, 9, 0, Math.PI * 2, 0, Math.PI * 0.5), [wine, 'dots'], { at: [0, 1.742, 0.034], turn: [-0.3, 0, 0], scale: [0.98, 0.92, 1.14] }),
    piece(new THREE.TorusGeometry(0.123, 0.0125, 6, 26), 0x9a2f66, { at: [0, 1.748, 0.036], turn: [Math.PI / 2 - 0.3, 0, 0], scale: [0.99, 1.15, 1] }),
    piece(ball(0.028, 12), 0x9a2f66, { at: [-0.122, 1.71, -0.02] }),
    ribbon([[-0.125, 1.7, -0.02], [-0.155, 1.6, -0.01], [-0.145, 1.48, 0.06], [-0.13, 1.32, 0.13]], 0.055, [wine, 'dots']),
    ribbon([[-0.128, 1.7, -0.03], [-0.17, 1.62, -0.05], [-0.17, 1.5, -0.03]], 0.045, 0x9a2f66),
    // The long skirt, to the floor also when she sits, and its gold hem.
    cloth({ rows: [[1.1, 0.13, 0.115], [1.0, 0.19, 0.16], [0.85, 0.235, 0.2], [0.5, 0.285, 0.25], [0.06, 0.36, 0.31]], z: 0.035, pleats: 11, deep: 0.05, segments: 54, paint: plum }),
    cloth({ rows: [[0.11, 0.357, 0.307], [0.055, 0.368, 0.318]], z: 0.035, pleats: 11, deep: 0.05, segments: 54, paint: GOLD, amplitude: 1 }),
    cloth({ rows: [[1.12, 0.137, 0.122], [1.06, 0.165, 0.145], [0.98, 0.21, 0.18]], z: 0.035, pleats: 9, deep: 0.05, segments: 45, paint: [wine, 'dots'] }),
    // A shawl over the shoulders.
    cloth({ rows: [[1.54, 0.075, 0.08], [1.47, 0.175, 0.135], [1.36, 0.265, 0.175], [1.22, 0.3, 0.195]], z: 0.055, pleats: 8, deep: 0.05, segments: 54, paint: [0x5b1a74, 'dots'], bone: 'Chest', open: 0.35, slant: 0.5 }),
  ];
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.24;
    out.push(piece(new THREE.CylinderGeometry(0.0105, 0.0105, 0.003, 8), GOLD, { at: [Math.sin(a) * 0.121, 1.772 - Math.abs(i) * 0.004, Math.cos(a) * 0.137 + 0.034], turn: [Math.PI / 2 - 0.1, 0, -a] }));
  }
  for (const side of SIDES) {
    out.push(piece(new THREE.TorusGeometry(0.023, 0.0035, 5, 16), GOLD, { at: [side * 0.104, 1.605, 0.05], turn: [0, 1.1 * side, 0] }));
    for (const x of [0.505, 0.535]) out.push(piece(new THREE.TorusGeometry(0.04, 0.004, 5, 14), GOLD, { at: [side * x, 1.432, 0.085], turn: [0, Math.PI / 2, 0], bone: side > 0 ? 'LowerArm.L' : 'LowerArm.R' }));
  }
  for (let i = 0; i < 28; i++) {
    const a = 0.45 + (i / 27) * (Math.PI * 2 - 0.9);
    out.push(piece(new THREE.ConeGeometry(0.0055, 0.045, 5), GOLD, { at: [Math.sin(a) * 0.3, 1.205, Math.cos(a) * 0.196 + 0.055], turn: [Math.PI, 0, 0], bone: 'Chest' }));
  }
  for (let i = 0; i <= 14; i++) {
    const t = i / 7 - 1;
    out.push(piece(ball(0.0095, 6), i % 3 ? [0x178a78, 'gloss'] : GOLD, { at: [t * 0.085, 1.33 + t * t * 0.17, 0.205 - t * t * 0.09], bone: 'Chest' }));
  }
  return out;
}

function strongman(): Piece[] {
  const dark = 0x24140d;
  const out: Piece[] = [
    ...eyes(0x2a1a10, 0x2a150c),
    ...moustache(dark, 1.35),
    ...brows(dark, 1.722, 0.1, 0.007),
    // A championship belt.
    cloth({ rows: [[1.115, 0.186, 0.16], [1.1, 0.193, 0.167], [1.03, 0.196, 0.17], [1.015, 0.188, 0.163]], z: 0.055, segments: 36, paint: 0x3a1d10, bone: 'Hips' }),
    piece(new THREE.CylinderGeometry(0.066, 0.07, 0.018, 28), GOLD, { at: [0, 1.065, 0.228], turn: [Math.PI / 2, 0, 0], scale: [1.35, 1, 1], bone: 'Hips' }),
    piece(new THREE.CylinderGeometry(0.03, 0.035, 0.012, 5), [0xc4160f, 'gloss'], { at: [0, 1.065, 0.242], turn: [Math.PI / 2, 0, 0], bone: 'Hips' }),
    // The one strap of his leopard skin.
    ribbon([[0.07, 1.3, 0.225], [0.095, 1.42, 0.2], [0.11, 1.52, 0.12], [0.112, 1.545, 0.04], [0.1, 1.45, -0.06], [0.07, 1.3, -0.09]], 0.09, [0xc98f3f, 'leopard'], 'Chest'),
  ];
  for (const side of SIDES) {
    out.push(piece(ball(0.02, 8), dark, { at: [side * 0.099, 1.68, 0.05], scale: [0.45, 2, 1.2] }));
    out.push(piece(new THREE.CylinderGeometry(0.08, 0.088, 0.1, 18), 0x4a2816, { at: [side * 0.5, 1.427, 0.074], turn: [0, 0, side * Math.PI / 2], bone: side > 0 ? 'LowerArm.L' : 'LowerArm.R' }));
    for (const x of [0.465, 0.535]) out.push(piece(new THREE.TorusGeometry(0.087, 0.006, 6, 22), GOLD, { at: [side * x, 1.427, 0.074], turn: [0, Math.PI / 2, 0], bone: side > 0 ? 'LowerArm.L' : 'LowerArm.R' }));
    out.push(piece(new THREE.TorusGeometry(0.066, 0.012, 7, 18), 0xe8dcc0, { at: [side * 0.132, 0.272, 0.04], turn: [Math.PI / 2, 0, 0], bone: side > 0 ? 'LowerLeg.L' : 'LowerLeg.R' }));
  }
  return out;
}

function ringmaster(): Piece[] {
  const black = 0x100d0f;
  const red = 0x9e1612;
  const out: Piece[] = [
    ...eyes(0x1c2a30, 0x17100d),
    ...moustache(0x17100d, 1.15),
    ...brows(0x17100d, 1.724, -0.16, 0.005),
    piece(ball(0.012, 10), 0x17100d, { at: [0, 1.572, 0.142], scale: [0.8, 1.8, 0.8] }),
    ...hat([[0.158, 0.012], [0.165, 0.014], [0.16, 0.004], [0.112, 0], [0.108, 0.02], [0.105, 0.1], [0.116, 0.215], [0.112, 0.222], [0, 0.224]], [0x131014, 'silk'], { at: [0, 1.782, 0.045], turn: [-0.1, 0, -0.05], scale: [1, 1, 1.13] }, [0.1105, 0.004, 0.045, red]),
    // The tails, and gold wherever there is room for it.
    cloth({ rows: [[1.1, 0.157, 0.125], [1.0, 0.185, 0.15], [0.8, 0.2, 0.175], [0.48, 0.2, 0.2]], z: 0.035, pleats: 5, deep: 0.05, segments: 44, paint: red, open: 0.75, slant: 1.35 }),
    // A bow tie and a gold waistcoat.
    ...SIDES.map((side) => piece(new THREE.ConeGeometry(0.02, 0.045, 4), black, { at: [side * 0.022, 1.505, 0.148], turn: [0, 0, side * Math.PI / 2], scale: [1, 1, 0.5], bone: 'Neck' })),
    piece(ball(0.01, 8), black, { at: [0, 1.505, 0.153], bone: 'Neck' }),
  ];
  for (const side of SIDES) {
    const arm = side > 0 ? 'Shoulder.L' : 'Shoulder.R';
    out.push(piece(ball(0.055, 14), GOLD, { at: [side * 0.168, 1.487, 0.05], turn: [0, 0, side * -0.28], scale: [1.2, 0.3, 1.05], bone: arm }));
    for (let i = 0; i < 11; i++) {
      const a = ((i / 10) - 0.5) * 3;
      out.push(piece(new THREE.CylinderGeometry(0.0055, 0.004, 0.045, 5), GOLD, { at: [side * (0.17 + Math.cos(a) * 0.06), 1.455, 0.05 + Math.sin(a) * 0.055], turn: [0, 0, side * 0.15], bone: arm }));
    }
    out.push(sleeve(side, 0.5, 0.565, [0.047, 0.05], GOLD, 0.2));
    for (const y of [1.36, 1.27, 1.18]) out.push(piece(ball(0.0105, 8), GOLD, { at: [side * 0.078, y, 0.172 - Math.abs(y - 1.3) * 0.09], scale: [1, 1, 0.5], bone: 'Torso' }));
    // Riding boots.
    out.push(piece(new THREE.CylinderGeometry(0.074, 0.064, 0.4, 18, 1, true), [0x15100e, 'gloss'], { at: [side * 0.128, 0.33, 0.045], scale: [1, 1, 1.15], bone: side > 0 ? 'LowerLeg.L' : 'LowerLeg.R' }));
    out.push(piece(new THREE.CylinderGeometry(0.0755, 0.074, 0.05, 18, 1, true), 0x6b3a1c, { at: [side * 0.128, 0.505, 0.045], scale: [1, 1, 1.15], bone: side > 0 ? 'LowerLeg.L' : 'LowerLeg.R' }));
  }
  return out;
}

const nurse = (): Piece[] => {
  const dress = 0x7f95a3;
  const white = 0xf4f4ec;
  return [
    ...brows(0x4c3826, 1.722, 0.22, 0.0028),
    // The cap: a starched band with a pleated crown, and the short veil behind it.
    piece(new THREE.CylinderGeometry(0.116, 0.112, 0.036, 28, 1, true, -1.9, 3.8), white, { at: [0, 1.822, 0.028], turn: [-0.32, 0, 0], scale: [1, 1, 1.05] }),
    cloth({ rows: [[1.872, 0.02, 0.02], [1.868, 0.08, 0.075], [1.85, 0.118, 0.113], [1.825, 0.11, 0.108]], z: 0.0, pleats: 14, deep: 0.05, segments: 48, paint: white, bone: 'Head' }),
    cloth({ rows: [[1.84, 0.108, 0.105], [1.7, 0.135, 0.13], [1.5, 0.165, 0.15]], z: 0.0, pleats: 7, deep: 0.07, segments: 40, paint: white, bone: 'Head', open: 1.75 }),
    piece(new THREE.BoxGeometry(0.03, 0.01, 0.006), 0xa02424, { at: [0, 1.838, 0.138], turn: [-0.3, 0, 0] }),
    piece(new THREE.BoxGeometry(0.01, 0.03, 0.006), 0xa02424, { at: [0, 1.838, 0.138], turn: [-0.3, 0, 0] }),
    cloth({ rows: [[1.545, 0.062, 0.066], [1.51, 0.088, 0.088]], z: 0.045, segments: 30, paint: white, bone: 'Neck' }),
    // A long grey-blue dress, and over it the apron with its bib.
    cloth({ rows: [[1.13, 0.125, 0.112], [1.04, 0.18, 0.155], [0.85, 0.22, 0.195], [0.5, 0.265, 0.24], [0.1, 0.33, 0.3]], z: 0.04, pleats: 13, deep: 0.055, segments: 60, paint: dress }),
    cloth({ rows: [[1.135, 0.133, 0.122], [1.04, 0.188, 0.167], [0.85, 0.231, 0.207], [0.5, 0.276, 0.252], [0.24, 0.32, 0.292]], z: 0.04, pleats: 9, deep: 0.035, segments: 40, paint: white, open: -1.35 }),
    cloth({ rows: [[1.165, 0.13, 0.118], [1.12, 0.136, 0.124]], z: 0.04, segments: 30, paint: white, bone: 'Hips' }),
    cloth({ rows: [[1.45, 0.125, 0.135], [1.35, 0.145, 0.158], [1.24, 0.138, 0.14], [1.15, 0.133, 0.122]], z: 0.045, segments: 20, paint: white, open: -0.72, bone: 'Torso' }),
    ...SIDES.flatMap((side) => [
      ribbon([[side * 0.075, 1.44, 0.166], [side * 0.09, 1.51, 0.1], [side * 0.09, 1.52, 0.03], [side * 0.06, 1.35, -0.045], [side * 0.02, 1.15, -0.05]], 0.05, white, 'Chest'),
      // Full sleeves above the elbow, tight white cuffs below.
      sleeve(side, 0.14, 0.3, [0.06, 0.08, 0.075, 0.045], dress, 0.5),
      sleeve(side, 0.47, 0.565, [0.042, 0.046], white, 0),
    ]),
    // Her watch, pinned where a nurse can read it.
    piece(new THREE.CylinderGeometry(0.015, 0.015, 0.006, 14), GOLD, { at: [0.07, 1.35, 0.208], turn: [Math.PI / 2, 0, 0], bone: 'Torso' }),
  ];
};

/** Everything about Dr Harrow is long: the coat, the collar, the hair he has left. */
const doctor = (): Piece[] => {
  const coat = 0x26211f;
  const iron = 0x100c0b;
  const out: Piece[] = [
    ...brows(0x8b8780, 1.718, -0.42, 0.005),
    ...fringe(0x9a958c, 0.13),
    cloth({ rows: [[1.09, 0.158, 0.13], [0.95, 0.2, 0.17], [0.6, 0.235, 0.22], [0.12, 0.31, 0.31]], z: 0.035, pleats: 9, deep: 0.075, segments: 66, paint: coat, open: 0.12, slant: 0.4 }),
    // The collar, turned up.
    cloth({ rows: [[1.635, 0.118, 0.125], [1.57, 0.104, 0.108], [1.49, 0.112, 0.105]], z: 0.035, segments: 34, paint: coat, open: 0.75, slant: -0.25, bone: 'Neck' }),
    ...SIDES.flatMap((side) => [
      ribbon([[side * 0.075, 1.52, 0.09], [side * 0.075, 1.42, 0.168], [side * 0.055, 1.28, 0.188], [side * 0.03, 1.12, 0.165]], 0.075, coat, 'Torso'),
      sleeve(side, 0.12, 0.56, [0.068, 0.062, 0.058, 0.056, 0.064], coat, 0.35),
      // Round spectacles, with the lantern in them and nothing else.
      piece(new THREE.TorusGeometry(0.0245, 0.003, 8, 26), iron, { at: [side * 0.036, 1.694, 0.172], turn: [0, side * 0.22, 0] }),
      piece(new THREE.CircleGeometry(0.023, 22), [0xffb070, 'lens'], { at: [side * 0.036, 1.694, 0.1735], turn: [0, side * 0.22, 0] }),
      piece(tube([[side * 0.06, 1.697, 0.165], [side * 0.092, 1.7, 0.11], [side * 0.1, 1.698, 0.05]], 0.002, 6), iron),
    ]),
    piece(tube([[-0.013, 1.698, 0.177], [0, 1.703, 0.18], [0.013, 1.698, 0.177]], 0.0025, 6), iron),
  ];
  // The lantern hangs from the hand by a bone of its own, so that it stays upright.
  const [x, y, z] = [-0.655, 1.4, 0.1];
  const hung = (geometry: THREE.BufferGeometry, paint: Paint, down: number, turn: Point = [0, 0, 0]) => out.push(piece(geometry, paint, { at: [x, y - down, z], turn, bone: 'Grip' }));
  hung(new THREE.TorusGeometry(0.052, 0.0045, 6, 20), iron, 0.05);
  hung(new THREE.ConeGeometry(0.068, 0.05, 10), iron, 0.115);
  hung(new THREE.CylinderGeometry(0.043, 0.052, 0.125, 14), [0xff4a18, 'lamp'], 0.2);
  hung(new THREE.CylinderGeometry(0.064, 0.07, 0.028, 14), iron, 0.275);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2);
    out.push(piece(new THREE.CylinderGeometry(0.0035, 0.0035, 0.14, 5), iron, { at: [x + Math.sin(a) * 0.057, y - 0.2, z + Math.cos(a) * 0.057], bone: 'Grip' }));
  }
  return out;
};

const patient = (): Piece[] => {
  const gown: Paint = [0xcfd8c6, 'stripes'];
  return [
    ...brows(0x2c2018, 1.728, 0.45, 0.004),
    cloth({ rows: [[1.14, 0.142, 0.12], [1.0, 0.185, 0.155], [0.75, 0.205, 0.175], [0.5, 0.225, 0.195]], z: 0.05, pleats: 9, deep: 0.06, segments: 64, paint: gown }),
    ...SIDES.map((side) => sleeve(side, 0.12, 0.31, [0.075, 0.075, 0.085], gown, 0.4)),
    // The strap he got out of.
    piece(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 16, 1, true), 0x5a3a22, { at: [0.555, 1.43, 0.088], turn: [0, 0, Math.PI / 2], bone: 'LowerArm.L' }),
    ribbon([[0.555, 1.43, 0.125], [0.545, 1.4, 0.17], [0.52, 1.4, 0.23], [0.5, 1.395, 0.27]], 0.03, 0x5a3a22, 'LowerArm.L'),
  ];
};

const nightdress = (paint: Paint): Piece[] => [
  cloth({ rows: [[1.3, 0.14, 0.12], [1.1, 0.16, 0.14], [0.95, 0.19, 0.165], [0.6, 0.225, 0.2], [0.12, 0.28, 0.25]], z: 0.045, pleats: 13, deep: 0.055, segments: 78, paint }),
];

const oldLady = (): Piece[] => {
  const shawl: Paint = [0x8a7f92, 'bands'];
  return [
    ...brows(0xd8d4cc, 1.722, 0.3, 0.003),
    ...nightdress(0xdcd6cc),
    piece(ball(0.05, 14), 0xe6e2da, { at: [0, 1.82, -0.075], scale: [1.1, 0.9, 0.9] }),
    // A knitted shawl held together with a brooch, and lace at her throat.
    cloth({ rows: [[1.55, 0.078, 0.082], [1.47, 0.18, 0.14], [1.36, 0.275, 0.18], [1.18, 0.315, 0.21]], z: 0.05, pleats: 8, deep: 0.05, segments: 56, paint: shawl, bone: 'Chest', open: 0.08, slant: 0.6 }),
    ...Array.from({ length: 30 }, (_, i) => {
      const a = 0.72 + (i / 29) * (Math.PI * 2 - 1.44);
      return piece(new THREE.CylinderGeometry(0.0035, 0.002, 0.06, 4), 0x8a7f92, { at: [Math.sin(a) * 0.316, 1.155, Math.cos(a) * 0.211 + 0.05], bone: 'Chest' });
    }),
    piece(ball(0.014, 10), GOLD, { at: [0, 1.475, 0.182], scale: [1.3, 1, 0.5], bone: 'Chest' }),
    cloth({ rows: [[1.565, 0.064, 0.068], [1.535, 0.085, 0.085]], z: 0.045, pleats: 14, deep: 0.08, segments: 56, paint: 0xe8e4dc, bone: 'Neck' }),
  ];
};

const signalman = (): Piece[] => {
  const navy = 0x27384a;
  const grey = 0xb9b3a8;
  return [
    ...moustache(grey, 1.3, 0.022),
    ...brows(grey, 1.726, 0.15, 0.006),
    ...fringe(grey, 0.05),
    // A railway cap: band, soft crown, peak and badge.
    ...hat([[0.111, 0], [0.114, 0.035], [0.135, 0.06], [0.137, 0.068], [0.12, 0.076], [0, 0.082]], navy, { at: [0, 1.765, 0.045], turn: [-0.1, 0, 0], scale: [1, 1, 1.12] }, [0.1145, 0.002, 0.032, 0x0e141a]),
    piece(new THREE.CylinderGeometry(0.108, 0.112, 0.006, 26, 1, false, -Math.PI / 2, Math.PI), [0x0c1014, 'gloss'], { at: [0, 1.762, 0.09], turn: [0.38, 0, 0], scale: [1, 1, 1.15] }),
    piece(new THREE.CylinderGeometry(0.017, 0.017, 0.006, 16), GOLD, { at: [0, 1.797, 0.177], turn: [Math.PI / 2 - 0.15, 0, 0] }),
    // His waistcoat buttons and a watch chain.
    ...[1.38, 1.32, 1.26, 1.2].map((y) => piece(ball(0.0075, 8), GOLD, { at: [0, y, 0.187 - Math.abs(y - 1.34) * 0.12], bone: 'Torso' })),
    piece(tube([[0, 1.24, 0.182], [0.04, 1.205, 0.178], [0.085, 1.225, 0.15]], 0.003, 12), GOLD, { bone: 'Torso' }),
  ];
};

const girl = (): Piece[] => [
  ...brows(0x2a1a14, 1.724, 0.24, 0.0028),
  cloth({ rows: [[1.17, 0.115, 0.105], [1.06, 0.175, 0.15], [0.85, 0.225, 0.2], [0.4, 0.3, 0.27]], z: 0.04, pleats: 12, deep: 0.075, segments: 80, paint: [0xc7a9b4, 'dots'] }),
  // A ribbon in her hair.
  ...SIDES.map((side) => piece(ball(0.03, 12), 0x9c4660, { at: [0.075 + side * 0.026, 1.835, 0.045], turn: [0, 0, side * 0.4 - 0.4], scale: [1, 0.62, 0.4] })),
  piece(ball(0.011, 8), 0x7c3048, { at: [0.075, 1.835, 0.052] }),
  ...SIDES.map((side) => sleeve(side, 0.11, 0.24, [0.055, 0.082, 0.08, 0.04], [0xc7a9b4, 'dots'], 0.8)),
  cloth({ rows: [[1.53, 0.066, 0.07], [1.485, 0.105, 0.11]], z: 0.045, segments: 30, paint: 0xe6dcd6, bone: 'Neck' }),
];

/** The colour of a player, darker or lighter. */
const shade = (hex: number, by: number): number => new THREE.Color(hex).multiplyScalar(by).getHex();

/** A long coat with a scarf, in the player's colour, and a hat for him or a beret for her. */
const player = (woman: boolean) => (colour: number): Piece[] => {
  const coat: Paint = [shade(colour, 0.66), 'dyed'];
  const dark: Paint = [shade(colour, 0.22), 'dyed'];
  const wool: Paint = [new THREE.Color(colour).lerp(new THREE.Color(0xfff2dc), 0.45).getHex(), 'dyed'];
  const slim = woman ? 0.9 : 1;
  const out: Piece[] = [
    ...eyes(0x2c1c12, 0x1a100c),
    cloth({ rows: [[1.13, 0.155 * slim, 0.128 * slim], [1.0, 0.192, 0.165], [0.8, 0.215, 0.19], [0.52, 0.245, 0.225]], z: 0.04, pleats: 7, deep: 0.045, segments: 60, paint: coat, open: 0.05, slant: 0.28 }),
    cloth({ rows: [[1.15, 0.156 * slim, 0.136 * slim], [1.1, 0.166 * slim, 0.144 * slim]], z: 0.042, segments: 32, paint: 0x2a1a12, bone: 'Abdomen' }),
    piece(new THREE.BoxGeometry(0.045, 0.045, 0.01), GOLD, { at: [0, 1.125, 0.042 + 0.142 * slim], bone: 'Abdomen' }),
    // The scarf: twice round, one end hanging in front.
    ...[1.512, 1.545].map((y, i) => piece(new THREE.TorusGeometry(0.084 - i * 0.008, 0.026, 8, 24), wool, { at: [0, y, 0.05], turn: [Math.PI / 2 - 0.12, 0, i * 0.4], scale: [1, 1.05, 1], bone: 'Neck' })),
    ribbon([[0.045, 1.51, 0.14], [0.055, 1.43, 0.195], [0.06, 1.33, 0.205], [0.062, 1.2, 0.195]], 0.075, wool, 'Torso'),
  ];
  for (const side of SIDES) out.push(sleeve(side, 0.11, 0.55, woman ? [0.06, 0.06, 0.058, 0.055, 0.056] : [0.07, 0.066, 0.06, 0.056, 0.058], coat, 0.12));
  if (woman) {
    out.push(...hat([[0.1, -0.01], [0.106, 0.008], [0.138, 0.022], [0.148, 0.045], [0.132, 0.072], [0.075, 0.09], [0.007, 0.092], [0.006, 0.106], [0, 0.107]], coat, { at: [0.016, 1.776, 0.024], turn: [-0.2, 0, -0.26], scale: [1, 1, 1.08] }, [0.1035, -0.008, 0.012, dark]));
  } else {
    out.push(...hat([[0.156, 0.012], [0.162, 0.014], [0.154, 0.002], [0.114, -0.004], [0.112, 0.01], [0.103, 0.09], [0.086, 0.136], [0.066, 0.138], [0.03, 0.116], [0, 0.112]], coat, { at: [0, 1.778, 0.045], turn: [-0.06, 0, 0.04], scale: [1, 1, 1.14] }, [0.1135, 0.002, 0.034, dark]));
  }
  return out;
};

/** Eyes, a wet nose, a tongue, and a collar with his name on it. The dog's own space: nose at z 2.04, back at y 2. */
const dog = (): Piece[] => [
  ...SIDES.flatMap((side) => [
    piece(ball(0.15, 14), 0xe9dcc6, { at: [side * 0.25, 2.24, 1.79] }),
    piece(ball(0.115, 14), [0x1c0d07, 'eyes'], { at: [side * 0.255, 2.24, 1.85] }),
    piece(ball(0.035, 8), 0xffffff, { at: [side * 0.255 + 0.035, 2.29, 1.95] }),
  ]),
  piece(ball(0.1, 12), [0x090505, 'eyes'], { at: [0, 1.98, 2.03], scale: [1.3, 0.8, 0.7] }),
  piece(new THREE.CapsuleGeometry(0.09, 0.14, 4, 10), 0xd4607a, { at: [0, 1.6, 1.97], scale: [1, 1, 0.35] }),
  piece(new THREE.TorusGeometry(0.46, 0.06, 8, 24), 0xa81c1c, { at: [0, 1.62, 0.98], turn: [0.35, 0, 0], bone: 'Neck' }),
  piece(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16), GOLD, { at: [0, 1.12, 1.25], turn: [Math.PI / 2, 0, 0], bone: 'Neck' }),
];

/** Eyes with some life in them, in place of the dark patches the models have. */
const eyes = (iris: number, lid: Paint): Piece[] =>
  SIDES.flatMap((side) => {
    const turn: Point = [0, side * 0.42, 0];
    return [
      piece(ball(0.0155, 12), [0xe9e2d6, 'gloss'], { at: [side * 0.0365, 1.6965, 0.1465], turn, scale: [1.05, 0.62, 0.5] }),
      piece(ball(0.0078, 12), [iris, 'eyes'], { at: [side * 0.0355, 1.6965, 0.1532], turn, scale: [1, 1.08, 0.35] }),
      piece(ball(0.0018, 6), 0xffffff, { at: [side * 0.0355 + 0.0026, 1.6995, 0.1562] }),
      piece(tube([[side * 0.0195, 1.6985, 0.1515], [side * 0.028, 1.7055, 0.1555], [side * 0.04, 1.706, 0.152], [side * 0.053, 1.699, 0.1405]], 0.0024, 10), lid),
    ];
  });

const SKIN: Paint = [0xc58a66, 'skin'];
const PALE: Paint = [0xbdb8b0, 'skin'];
const EYES: Paint = [0x120d0c, 'eyes'];
const BOOTS: Paint = [0x1d1512, 'gloss'];

export const COSTUMES: Record<Look, Costume> = {
  player: { model: 'player-m', paint: { Skin: SKIN, Brows: 0x2a1a12, Hair: 0x3a2417, Shirt: 0xd8cdb8, Tie: 0x2a1a12, Legs: 0x2b2830, Shoes: BOOTS }, extras: player(false) },
  clown: { model: 'clown', paint: { Skin: [0xf2ece2, 'greasepaint'], Scalp: [0xf2ece2, 'greasepaint'], Top: [0xbf2219, 'diamonds'], Legs: [0x234fa6, 'stripes'] }, extras: clown },
  teller: {
    model: 'teller',
    paint: { Skin: [0xb67c5c, 'skin'], Brows: 0x1a1210, Hair: 0x17100f, Top: 0x43125c, Trim: 0x7a1f52, Gold: GOLD, Shoes: 0x5a1c34 },
    extras: teller,
  },
  ringmaster: {
    model: 'ringmaster',
    paint: { Skin: SKIN, Brows: 0x17100d, Hair: 0x1d1411, Top: 0x9e1612, Shirt: 0xf0e8d8, Tie: 0xf0e8d8, Legs: 0xe4d8bf, Shoes: BOOTS },
    extras: ringmaster,
    scale: [0.99, 1.03, 0.99],
  },
  strongman: {
    model: 'strongman',
    paint: { Skin: [0xbd7c58, 'skin'], Scalp: [0xbd7c58, 'skin'], Top: [0xc98f3f, 'leopard'], Legs: [0xc98f3f, 'leopard'], Shoes: 0x5a2f1a },
    scale: [1.27, 1.17, 1.27],
    extras: strongman,
  },
  dog: { model: 'pug', paint: { Beige: 0xb98350, Brown: 0x21130d }, extras: dog },
  'ghost-nurse': { model: 'nurse', paint: { Skin: PALE, Eyes: EYES, Hair: 0x5a4636, Top: 0x7f95a3 }, extras: nurse, scale: [0.97, 0.97, 0.97] },
  'ghost-patient': { model: 'patient', paint: { Skin: PALE, Eyes: EYES, Hair: 0x33261c, Top: [0xcfd8c6, 'stripes'] }, extras: patient, scale: [0.93, 0.97, 0.93] },
  'ghost-doctor': { model: 'doctor', paint: { Skin: PALE, Scalp: PALE, Eyes: EYES, Top: 0x26211f, Shirt: 0x2e2826, Tie: 0x0c0908, Legs: 0x161211 }, extras: doctor, scale: [0.94, 1.2, 0.94] },
  'ghost-lady': { model: 'lady', paint: { Skin: PALE, Eyes: EYES, Hair: 0xe0dcd4, Top: 0xdcd6cc }, extras: oldLady, scale: [0.9, 0.9, 0.9] },
  'ghost-man': { model: 'man', paint: { Skin: PALE, Scalp: PALE, Eyes: EYES, Top: 0x27384a, Shirt: 0xc8c8c0, Tie: 0x141c24, Legs: 0x1c2834, Shoes: 0x0e0c0c }, extras: signalman },
  'ghost-girl': { model: 'girl', paint: { Skin: PALE, Eyes: EYES, Hair: 0x3a2018, Top: [0xc7a9b4, 'dots'], Trim: 0x9c4660 }, extras: girl, scale: [0.94, 0.94, 0.94] },
};

const tone = new THREE.Color();
const LEGS = ['Abdomen', 'Hips', 'UpperLeg.L', 'UpperLeg.R', 'LowerLeg.L', 'LowerLeg.R'];

/** Which bones carry a point of a piece that is not simply fixed to one: skirts follow both legs, sleeves bend at the elbow. */
function carriers(kind: string, x: number, y: number): [string, number][] {
  const ramp = (from: number, to: number, v: number) => THREE.MathUtils.smoothstep(v, from, to);
  if (kind === 'arm') {
    const side = x > 0 ? 'L' : 'R';
    const fore = ramp(0.29, 0.37, Math.abs(x));
    const arm = ramp(0.08, 0.19, Math.abs(x));
    return [[`Shoulder.${side}`, 1 - arm], [`UpperArm.${side}`, arm * (1 - fore)], [`LowerArm.${side}`, arm * fore]];
  }
  const leg = 1 - ramp(0.8, 1.02, y);
  const shin = 1 - ramp(0.42, 0.58, y);
  const left = ramp(-0.13, 0.13, x);
  // The top of a skirt bends with the waist, or it would stand open at the back.
  const waist = ramp(1.0, 1.1, y);
  const share = [waist, (1 - waist) * (1 - leg), leg * left * (1 - shin), leg * (1 - left) * (1 - shin), leg * left * shin, leg * (1 - left) * shin];
  return share.map((weight, i): [string, number] => [LEGS[i]!, weight]).sort((a, b) => b[1] - a[1]).slice(0, 4);
}

/** Gives every vertex the paint, and the attributes the merge needs. */
function painted(source: THREE.BufferGeometry, paint: Paint, bone: string | null, bones: string[]): THREE.BufferGeometry {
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
  // three.js strips the dots that glTF bone names may carry.
  const indexOf = (name: string) => Math.max(0, bones.indexOf(name.replace('.', '')));
  const joints = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  const position = source.getAttribute('position');
  for (let i = 0; i < count; i++) {
    if (bone === null) {
      for (let c = 0; c < 4; c++) {
        joints[i * 4 + c] = source.getAttribute('skinIndex').getComponent(i, c);
        weights[i * 4 + c] = source.getAttribute('skinWeight').getComponent(i, c);
      }
    } else if (bone === 'cloth' || bone === 'arm') {
      const by = carriers(bone, position.getX(i), position.getY(i));
      const total = by.reduce((sum, [, weight]) => sum + weight, 0);
      by.forEach(([name, weight], c) => {
        joints[i * 4 + c] = indexOf(name);
        weights[i * 4 + c] = weight / total;
      });
    } else {
      joints[i * 4] = indexOf(bone);
      weights[i * 4] = 1;
    }
  }
  out.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  const [hex, pattern] = typeof paint === 'number' ? ([paint, 'plain'] as const) : paint;
  tone.setHex(hex);
  const shades = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) shades.set([tone.r, tone.g, tone.b, PATTERN[pattern]], i * 4);
  out.setAttribute('paint', new THREE.BufferAttribute(shades, 4));
  const index = source.getIndex();
  out.setIndex(index ? Array.from(index.array) : Array.from({ length: count }, (_, i) => i));
  return out;
}

/** One geometry for the whole figure, so that somebody dressed up still takes a single draw call. */
export function dress(look: Look, model: string, skins: THREE.SkinnedMesh[], colour = 0xffffff): THREE.BufferGeometry {
  const costume = COSTUMES[look];
  const bones = skins[0]!.skeleton.bones.map((bone) => bone.name);
  const paints: Record<string, Paint> = look === 'player' ? { ...costume.paint, Top: [shade(colour, 0.66), 'dyed'] } : costume.paint;
  const extras = look === 'player' ? player(model === 'player-f') : costume.extras;
  const parts: THREE.BufferGeometry[] = [];
  for (const skin of skins) {
    const paint = paints[(skin.material as THREE.Material).name];
    if (paint !== undefined) parts.push(painted(skin.geometry, paint, null, bones));
  }
  if (look === 'dog') parts.forEach(soften);
  for (const extra of extras?.(colour) ?? []) {
    parts.push(painted(extra.geometry, extra.paint, extra.bone, bones));
    extra.geometry.dispose();
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}
