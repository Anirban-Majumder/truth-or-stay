import type { Box, Layout, Prop } from '../layout.ts';
import { arc, block, floor, rows, wall } from './walls.ts';

// North is -z, where players face at the start.
// Backstage tent x -7..7, z -6..6. Big Top north of it, x -9..9, z -6.4..-24. The manager's caravan west of the
// lion wagon, x -11.9..-7.4. A fenced yard south, behind the exit flap.

const RING = { x: 0, z: -15, radius: 5 };
/** Curb segments, by their middle. The ring is open to the south (the way in) and to the north (the organ). */
const CURBS = [45, 90, 135, 225, 270, 315];
const WIRE = { y: 3.2, z: -15, platform: 6.6 };
const STEPS = { x: 6.6, z: -12.55 };

const collision = (at: Box['at'], size: Box['size']): Box => ({ at, size });
const trim = (at: Box['at'], size: Box['size'], mat: string): Box => ({ at, size, mat, solid: false });

/** A wire walker's platform on four posts. */
function platform(x: number): Box[] {
  const { y, z } = WIRE;
  return [
    { at: [x, y - 0.06, z], size: [1.4, 0.12, 1.4], mat: 'wood' },
    ...[-0.62, 0.62].flatMap((dx) =>
      [-0.62, 0.62].map((dz): Box => ({ at: [x + dx, (y - 0.12) / 2, z + dz], size: [0.12, y - 0.12, 0.12], mat: 'wood-dark' })),
    ),
    trim([x, 1.55, z - 0.62], [1.24, 0.08, 0.06], 'wood-dark'),
    trim([x, 1.55, z + 0.62], [1.24, 0.08, 0.06], 'wood-dark'),
  ];
}

/** Velvet ropes round the place where the wire steps come down, so that nobody stands under them. */
const cordon: Box[] = [
  { ...block(STEPS.x, STEPS.z, 1.5, 3.6, 3.1), hideIf: 'open:steps' },
  ...[-0.72, 0.72].flatMap((dx) =>
    [-1.72, 0, 1.72].map((dz): Box => ({ ...trim([STEPS.x + dx, 0.48, STEPS.z + dz], [0.06, 0.96, 0.06], 'pole'), hideIf: 'open:steps' })),
  ),
  ...[-0.72, 0.72].map((dx): Box => ({ ...trim([STEPS.x + dx, 0.84, STEPS.z], [0.035, 0.05, 3.44], 'velvet'), hideIf: 'open:steps' })),
  ...[-1.72, 1.72].map((dz): Box => ({ ...trim([STEPS.x, 0.84, STEPS.z + dz], [1.44, 0.05, 0.035], 'velvet'), hideIf: 'open:steps' })),
];

const boxes: Box[] = [
  // Backstage tent.
  floor(-7.2, 7.2, -6.2, 6.2, 'planks'),
  ...wall('x', -6.1, -7.2, 7.2, 5.1, 'canvas', [{ from: -1, to: 1, top: 2.6 }]),
  ...wall('x', 6.1, -7.2, 7.2, 5.1, 'canvas', [{ from: -0.85, to: 0.85, top: 2.5 }]),
  ...wall('z', -7.1, -6, 6, 5.1, 'canvas', [{ from: -0.5, to: 0.5, top: 1 }]),
  ...wall('z', 7.1, -6, 6, 5.1, 'canvas'),
  // The exit flap. It drops away when the statement is accepted.
  { at: [0, 1.25, 6.08], size: [1.7, 2.5, 0.08], mat: 'flap', hideIf: 'open:exit' },
  // The curtain to the ring, wound up by the winch, and the gilt frame round it.
  { at: [0, 1.3, -6.16], size: [2, 2.6, 0.16], mat: 'curtain', hideIf: 'open:ring' },
  trim([0, 2.68, -5.96], [2.4, 0.16, 0.08], 'wood-dark'),
  trim([-1.09, 1.3, -5.96], [0.18, 2.6, 0.08], 'wood-dark'),
  trim([1.09, 1.3, -5.96], [0.18, 2.6, 0.08], 'wood-dark'),
  // Tent poles.
  { at: [-2.3, 2.6, -1.4], size: [0.18, 5.2, 0.18], mat: 'pole' },
  { at: [2.2, 2.6, 2.3], size: [0.18, 5.2, 0.18], mat: 'pole' },
  // Rigging platform and its posts, reached by jumping up the crates.
  { at: [6.3, 1.94, 2.1], size: [1.4, 0.12, 2], mat: 'wood' },
  { at: [5.65, 0.94, 3.05], size: [0.1, 1.88, 0.1], mat: 'wood' },
  { at: [6.95, 0.94, 3.05], size: [0.1, 1.88, 0.1], mat: 'wood' },
  { at: [5.65, 0.94, 1.15], size: [0.1, 1.88, 0.1], mat: 'wood' },
  // Curtains around the fortune teller.
  { at: [-4.65, 1.2, 5.55], size: [2.7, 2.4, 0.08], mat: 'velvet' },
  { at: [-6.05, 1.2, 4.55], size: [0.08, 2.4, 2], mat: 'velvet' },
  // Furniture collision.
  block(-3.2, -5.6, 1.45, 0.55, 0.8), // vanity
  block(-3.2, -5.8, 1.05, 0.1, 1.85), // its mirror
  block(-5.7, -5.4, 1.15, 0.65, 0.62), // trunk
  block(3.8, -4.8, 1.55, 0.78, 0.8), // desk
  block(6.3, -5.7, 0.65, 0.42, 2.1), // clock
  block(2.45, -5.6, 0.4, 0.4, 1.9), // coat stand
  block(1.6, -5.62, 0.6, 0.6, 1.1), // winch
  block(-1.95, -5.68, 0.7, 0.45, 0.5), // juggling box
  block(-6.65, -3.2, 0.5, 1.6, 1.7), // costume rail
  block(-6.6, 2.4, 0.4, 0.8, 1.5), // hoops
  block(-2.4, 5.4, 1.1, 1, 2.3), // ticket booth
  block(3, 5.6, 1.3, 0.4, 0.4), // barbell
  block(6.5, 1.65, 0.55, 0.55, 0.9), // barrels under the platform
  block(6.5, 2.35, 0.55, 0.55, 0.9),
  block(6.4, -1.6, 1, 1, 0.5), // crate
  block(6.4, -0.55, 1, 1, 1), // crates
  block(6.4, 0.55, 1, 1.1, 1.5), // crates
  block(-5.9, 0, 2, 3, 0.16, 1), // wagon floor: crawl under it
  block(-5.9, 0, 2, 3, 1.45, 1.16), // wagon cage and roof
  block(-6.8, -1.35, 0.2, 0.35, 1), // wagon wheels
  block(-5, -1.35, 0.2, 0.35, 1),
  block(-6.8, 1.35, 0.2, 0.35, 1),
  block(-5, 1.35, 0.2, 0.35, 1),
  block(-4.6, 3.8, 1.3, 0.8, 0.8), // fortune table
  block(-4.6, 4.75, 0.7, 0.6, 1.1), // Madame Zora
  block(4.6, 4.45, 1.05, 0.85, 2.2), // magic cabinet
  block(-4.5, -5.2, 0.45, 0.45, 1.6), // Pip
  block(1.6, 5.35, 0.6, 0.5, 1.8), // Goliath

  // The manager's caravan. The only way in is on your belly, under the wagon.
  floor(-12.1, -7.2, -1.8, 1.8, 'caravan-floor'),
  ...wall('z', -7.3, -1.8, 1.8, 2.3, 'caravan-wall', [{ from: -0.5, to: 0.5, top: 1 }]),
  ...wall('z', -12, -1.8, 1.8, 2.3, 'caravan-wall'),
  ...wall('x', -1.7, -11.9, -7.4, 2.3, 'caravan-wall'),
  ...wall('x', 1.7, -11.9, -7.4, 2.3, 'caravan-wall'),
  { at: [-9.65, 2.35, 0], size: [4.9, 0.1, 3.6], mat: 'caravan-wall' },
  { at: [-7.3, 0.5, 0], size: [0.12, 1, 1], hideIf: 'open:hatch' },
  trim([-9.5, 0.008, 0], [2.8, 0.016, 1.1], 'curtain'), // rug
  trim([-11.88, 1.5, -0.1], [0.04, 0.7, 0.55], 'wood-dark'), // portrait and its frame
  trim([-11.86, 1.5, -0.1], [0.04, 0.58, 0.43], 'linen'),
  block(-10.92, -1.2, 1.9, 0.75, 0.6), // bunk
  block(-9.45, -1.3, 0.5, 0.5, 0.9), // stove
  block(-9.45, -1.41, 0.16, 0.16, 1.4, 0.9), // its pipe, and where it goes through the roof
  trim([-9.45, 2.24, -1.41], [0.18, 0.12, 0.18], 'wood-dark'),
  block(-8.3, -1.3, 0.4, 0.4, 1.5), // perch
  block(-9.4, 1.35, 1.1, 0.45, 1.6), // pigeonholes
  block(-11.35, 1.05, 1, 1, 0.5), // crate
  block(-11.6, 1.05, 0.45, 0.6, 0.45, 0.5), // strongbox
  block(-8.2, 1.24, 0.62, 0.62, 0.5), // a drum for a stool

  // The Big Top.
  floor(-9.2, 9.2, -24.2, -6.2, 'sawdust'),
  ...wall('x', -6.3, -9.2, 9.2, 7, 'tent-dark', [{ from: -1, to: 1, top: 2.6 }]),
  ...wall('x', -24.1, -9.2, 9.2, 7, 'tent-dark'),
  ...wall('z', -9.1, -24, -6.4, 7, 'tent-dark'),
  ...wall('z', 9.1, -24, -6.4, 7, 'tent-dark'),
  ...CURBS.flatMap((a) => arc(RING.x, RING.z, RING.radius, a - 22.5, a + 22.5, 0.35, 0.35)),
  // The high wire: solid enough to walk on, drawn as a cable.
  ...platform(WIRE.platform),
  ...platform(-WIRE.platform),
  collision([0, WIRE.y - 0.05, WIRE.z], [11.8, 0.1, 0.34]),
  trim([0, WIRE.y - 0.015, WIRE.z], [11.8, 0.03, 0.03], 'pole'),
  collision([0, WIRE.y + 1.6, WIRE.z], [0.2, 1.1, 1]),
  trim([0, 6.6, WIRE.z - 0.8], [0.024, 2.8, 0.024], 'pole'),
  trim([0, 6.6, WIRE.z + 0.8], [0.024, 2.8, 0.024], 'pole'),
  // The frame the net should hang from, on the west platform.
  { at: [-7.24, 3.75, -15.6], size: [0.1, 1.1, 0.1], mat: 'wood-dark' },
  { at: [-7.24, 3.75, -14.4], size: [0.1, 1.1, 0.1], mat: 'wood-dark' },
  { at: [-7.24, 4.05, -15], size: [0.08, 0.14, 1.1], mat: 'wood' },
  ...rows([STEPS.x, STEPS.z], '-z', 1.4, 0.7, [0.55, 1.1, 1.65, 2.2, 2.75], 'open:steps'),
  ...cordon,
  // Bleachers.
  ...rows([-8.05, -10.6], '-x', 4, 0.6, [0.43, 0.87, 1.3]),
  ...rows([-8.05, -19.4], '-x', 4, 0.6, [0.43, 0.87, 1.3]),
  ...rows([8.05, -18.6], '+x', 4, 0.6, [0.43, 0.87, 1.3]),
  // Ring furniture.
  block(2.6, -6.6, 1.4, 0.35, 1.7), // dimmer board
  block(4.5, -6.75, 0.9, 0.6, 1.15), // prompt desk
  block(0, -23.4, 2.6, 1, 2.4), // calliope
  block(-3.6, -6.95, 1.5, 0.8, 1.1), // sausage cart
  block(2.6, -17.6, 1.4, 0.8, 1), // cannon
  block(1.3, -17.6, 0.62, 0.62, 0.5), // drum under the muzzle
  block(-2.7, -12.8, 1.1, 1.1, 0.5), // podium
  { at: [0.7, 0.8, -12.4], size: [0.05, 1.6, 0.05], mat: 'pole' }, // ghost light
  { at: [0.7, 0.03, -12.4], size: [0.4, 0.06, 0.4], mat: 'wood-dark' },
  trim([-3.1, 4.6, -18.1], [0.04, 7.2, 0.04], 'pole'), // the cut rope
  trim([-4.9, 0.012, -8.9], [1.1, 0.024, 0.9], 'planks'), // bare boards where the dog has been digging
  block(-4.9, -8.9, 0.4, 0.6, 0.5), // Biscuit
  block(8.3, -22.9, 1, 1, 1), // crates
  block(7.1, -23.4, 0.55, 0.55, 0.9), // barrel
  block(-8.3, -23.3, 1, 0.5, 0.9), // hay
  block(-7.1, -23.5, 1, 0.5, 0.45),
  block(7.9, -7.1, 1, 1, 0.5), // crate by the entrance

  // The yard behind the flap.
  floor(-7, 7, 6.2, 15, 'night-ground'),
  collision([-3.1, 2, 8.2], [0.2, 4, 4]),
  collision([3.1, 2, 8.2], [0.2, 4, 4]),
  collision([0, 2, 10.2], [6.4, 4, 0.2]),
  block(2.2, 9.6, 1, 0.5, 0.45), // hay bale
];

const props: Prop[] = [
  // Backstage.
  { id: 'vanity', model: 'vanity', at: [-3.2, 0, -5.65] },
  { id: 'trunk', model: 'trunk', at: [-5.7, 0, -5.4] },
  { id: 'desk', model: 'desk', at: [3.8, 0, -4.8] },
  { id: 'clock', model: 'grandfather_clock', at: [6.3, 0, -5.7] },
  { model: 'coat_stand', at: [2.45, 0, -5.6] },
  { id: 'winch', model: 'winch', at: [1.6, 0, -5.62] },
  { model: 'juggling_box', at: [-1.95, 0, -5.68] },
  { model: 'costume_rail', at: [-6.65, 0, -3.2], rot: 90 },
  { model: 'hoop_stand', at: [-6.6, 0, 2.4], rot: 90 },
  { model: 'ticket_booth', at: [-2.4, 0, 5.4], rot: 180 },
  { model: 'barbell', at: [3, 0, 5.6], rot: 180 },
  { model: 'barrel', at: [6.5, 0, 1.65] },
  { model: 'barrel', at: [6.5, 0, 2.35], rot: 40 },
  { model: 'crate', at: [6.4, 0, -1.6] },
  { model: 'crate', at: [6.4, 0, -0.55] },
  { model: 'crate', at: [6.4, 0.5, -0.55], rot: 90 },
  { model: 'crate', at: [6.4, 0, 0.55] },
  { model: 'crate', at: [6.4, 0.5, 0.55], rot: 180 },
  { model: 'crate', at: [6.4, 1, 0.55], rot: 90 },
  { model: 'lion_wagon', at: [-5.9, 0, 0], rot: 90 },
  { model: 'fortune_table', at: [-4.6, 0, 3.8] },
  { id: 'wheelchair', model: 'wheelchair', at: [-4.6, 0, 4.78], rot: 180, showIf: 'zora-unveiled' },
  { id: 'cabinet', model: 'magic_cabinet', at: [4.6, 0, 4.45], rot: 180 },
  { model: 'hatch_door', at: [-7.28, 0, 0], rot: 90, hideIf: 'open:hatch' },

  // Caravan.
  { model: 'bunk', at: [-10.92, 0, -1.2] },
  { id: 'suitcase', model: 'suitcase', at: [-10.65, 0.6, -1.2] },
  { model: 'stove', at: [-9.45, 0, -1.3] },
  { model: 'parrot_perch', at: [-8.3, 0, -1.3] },
  { model: 'pigeonholes', at: [-9.4, 0, 1.35], rot: 180 },
  { model: 'lantern', at: [-9.05, 1.6, 1.35] },
  { model: 'crate', at: [-11.35, 0, 1.05] },
  { id: 'strongbox', model: 'strongbox', at: [-11.6, 0.5, 1.05], rot: 90 },
  { model: 'drum', at: [-8.2, 0, 1.24] },

  // Big Top.
  ...CURBS.map((rot): Prop => ({ model: 'ring_curb', at: [RING.x, 0, RING.z], rot })),
  { id: 'dimmers', model: 'dimmer_board', at: [2.6, 0, -6.6], rot: 180 },
  { model: 'prompt_desk', at: [4.5, 0, -6.75], rot: 180 },
  { model: 'calliope', at: [0, 0, -23.4] },
  // Hauled up under the roof until the organ plays.
  { id: 'steps', model: 'wire_steps', at: [STEPS.x, 4.6, STEPS.z] },
  { model: 'bleacher', at: [-8.05, 0, -10.6], rot: 90 },
  { model: 'bleacher', at: [-8.05, 0, -19.4], rot: 90 },
  { model: 'bleacher', at: [8.05, 0, -18.6], rot: -90 },
  { model: 'sausage_cart', at: [-3.6, 0, -6.95], rot: 180 },
  { model: 'cannon', at: [2.6, 0, -17.6] },
  { model: 'drum', at: [1.3, 0, -17.6] },
  { model: 'podium', at: [-2.7, 0, -12.8] },
  { model: 'trapeze', at: [-2.6, 7.7, -13] },
  { model: 'trapeze', at: [2.6, 7.7, -13] },
  // Low enough that a walker on the wire has to crouch.
  { model: 'lantern_string', at: [0, WIRE.y + 2.05, WIRE.z], rot: 90 },
  { model: 'lantern', at: [1.9, 0, -15.1] },
  { model: 'popcorn_box', at: [-7.45, 0.43, -9.6], rot: 25 },
  { model: 'crate', at: [8.3, 0, -22.9] },
  { model: 'crate', at: [8.3, 0.5, -22.9], rot: 90 },
  { model: 'barrel', at: [7.1, 0, -23.4] },
  { model: 'hay_bale', at: [-8.3, 0, -23.3] },
  { model: 'hay_bale', at: [-8.3, 0.45, -23.3], rot: 180 },
  { model: 'hay_bale', at: [-7.1, 0, -23.5] },
  { model: 'crate', at: [7.9, 0, -7.1] },

  // Yard.
  ...[-2, 0, 2].map((x): Prop => ({ model: 'fence', at: [x, 0, 10.2] })),
  ...[-3.05, 3.05].flatMap((x) => [7.2, 9.2].map((z): Prop => ({ model: 'fence', at: [x, 0, z], rot: 90 }))),
  { model: 'hay_bale', at: [2.2, 0, 9.6] },
  { model: 'lantern', at: [2.1, 0.45, 9.6] },
];

export const circus: Layout = {
  id: 'circus',
  spawn: { at: [0, 0, 1.2], yaw: 0 },
  boxes,
  props,
  motions: [
    { flag: 'open:desk-top', prop: 'desk', part: 'drawer_top', move: [0, 0, 0.34] },
    { flag: 'open:desk-bottom', prop: 'desk', part: 'drawer_bottom', move: [0, 0, 0.36] },
    { flag: 'open:clock', prop: 'clock', part: 'door', turn: [0, -115, 0] },
    // Where the hands stop once it is open.
    { flag: 'open:clock', prop: 'clock', part: 'hour', turn: [0, 0, -278.5] },
    { flag: 'open:clock', prop: 'clock', part: 'minute', turn: [0, 0, -102] },
    { flag: 'open:vanity', prop: 'vanity', part: 'drawer', move: [0, 0, 0.24] },
    { flag: 'open:trunk', prop: 'trunk', part: 'lid', turn: [-100, 0, 0] },
    { flag: 'open:cabinet', prop: 'cabinet', part: 'door', turn: [0, -125, 0] },
    { flag: 'open:ring', prop: 'winch', part: 'crank', turn: [720, 0, 0] },
    { flag: 'open:suitcase', prop: 'suitcase', part: 'lid', turn: [-100, 0, 0] },
    { flag: 'open:strongbox', prop: 'strongbox', part: 'lid', turn: [-95, 0, 0] },
    { flag: 'open:steps', prop: 'steps', part: 'flight', move: [0, -4.6, 0] },
    // Which levers are up is for the server to say, so that the answer is not in here.
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ flag: `up:${n}`, prop: 'dimmers', part: `lever_${n}`, turn: [70, 0, 0] as [number, number, number] })),
  ],
  interactables: [
    // Backstage.
    { id: 'mirror', label: 'Look at the mirror', at: [-3.2, 1.35, -5.75], size: [0.9, 0.8, 0.2] },
    { id: 'vanity-drawer', label: 'Open the vanity drawer', at: [-3.2, 0.67, -5.42], size: [0.8, 0.16, 0.1] },
    { id: 'poster', label: 'Read the poster', at: [-1.8, 2, -5.95], size: [1, 1.4, 0.08], reach: 2.2 },
    { id: 'coat', label: "Search the ringmaster's coat", at: [2.45, 1.15, -5.6], size: [0.5, 1.1, 0.55] },
    { id: 'blotter', label: 'Study the blotter', at: [3.55, 0.82, -4.68], size: [0.62, 0.06, 0.42] },
    { id: 'desk-top', label: 'Open the top drawer', at: [4.2, 0.64, -4.4], size: [0.55, 0.2, 0.08] },
    { id: 'desk-bottom', label: 'Try the bottom drawer', at: [4.2, 0.32, -4.4], size: [0.55, 0.32, 0.08] },
    { id: 'clock', label: 'Examine the clock', at: [6.3, 1.65, -5.46], size: [0.5, 0.55, 0.1] },
    { id: 'trunk', label: 'Examine the costume trunk', at: [-5.7, 0.34, -5.4], size: [1.15, 0.66, 0.65] },
    { id: 'winch', label: 'Work the winch', at: [1.6, 0.7, -5.6], size: [0.6, 0.8, 0.65] },
    { id: 'curtain', label: 'Pull at the curtain', at: [0, 1.3, -6.05], size: [1.8, 2.4, 0.12], hideIf: 'open:ring' },
    { id: 'perch', label: 'Pick up the cutting', at: [6.5, 2.07, 2.6], size: [0.5, 0.14, 0.5], minY: 1.9, tooLow: 'Something is lying on the rigging platform. You need to get up there.' },
    { id: 'wagon-letter', label: 'Pick up the folded paper', at: [-6.6, 0.08, 0.2], size: [0.4, 0.16, 0.4], crouch: true, reach: 1.25 },
    { id: 'hatch', label: 'Examine the hatch', at: [-7.2, 0.5, 0], size: [0.2, 0.9, 0.95], crouch: true, reach: 1.25, hideIf: 'open:hatch' },
    { id: 'cage', label: 'Look into the lion wagon', at: [-5.1, 1.75, 0], size: [0.4, 1, 2.4] },
    { id: 'under-table', label: 'Peek under the tablecloth', at: [-4.6, 0.25, 3.38], size: [1.2, 0.45, 0.1], crouch: true, reach: 1.4 },
    { id: 'cabinet', label: 'Examine the vanishing cabinet', at: [4.6, 1.15, 3.98], size: [0.9, 1.9, 0.1], hideIf: 'open:cabinet' },
    { id: 'costume-rail', label: 'Go through the costumes', at: [-6.6, 1.1, -3.2], size: [0.5, 1, 1.5] },
    { id: 'juggling-box', label: 'Look in the juggling box', at: [-1.95, 0.35, -5.65], size: [0.7, 0.35, 0.5] },
    { id: 'hoops', label: 'Take a hoop', at: [-6.55, 0.9, 2.4], size: [0.4, 1, 0.8] },
    { id: 'barbell', label: 'Lift the barbell', at: [3, 0.2, 5.6], size: [1.3, 0.4, 0.4] },
    { id: 'barrels', label: 'Knock on a barrel', at: [6.4, 0.55, 2], size: [0.5, 0.8, 1.2] },
    { id: 'ticket-booth', label: 'Look in the ticket booth', at: [-2.65, 1.35, 4.95], size: [0.5, 0.6, 0.2] },
    { id: 'bell', label: 'Ring the counter bell', at: [-2.1, 1.12, 4.88], size: [0.24, 0.24, 0.24] },
    { id: 'exit', label: 'Give your statement', at: [0, 1.3, 5.98], size: [1.7, 2.4, 0.15], hideIf: 'open:exit' },

    // Caravan.
    { id: 'parrot', label: 'Say hello to the parrot', at: [-8.3, 1.4, -1.3], size: [0.4, 0.5, 0.4] },
    { id: 'suitcase', label: 'Search the suitcase', at: [-10.65, 0.74, -1.2], size: [0.7, 0.3, 0.45] },
    { id: 'pigeonholes', label: 'Go through the pigeonholes', at: [-9.55, 1.15, 1.25], size: [0.8, 0.8, 0.3] },
    { id: 'strongbox', label: 'Try the strongbox', at: [-11.55, 0.72, 1.05], size: [0.45, 0.45, 0.6] },
    { id: 'stove', label: 'Look in the stove', at: [-9.45, 0.5, -1.2], size: [0.5, 0.8, 0.5] },
    { id: 'bunk', label: 'Look under the pillow', at: [-11.55, 0.62, -1.15], size: [0.5, 0.25, 0.65] },
    { id: 'portrait', label: 'Look at the portrait', at: [-11.86, 1.5, -0.1], size: [0.1, 0.7, 0.55] },

    // Big Top.
    { id: 'dimmers', label: 'Work the dimmer board', at: [2.6, 1.15, -6.72], size: [1.3, 1, 0.2] },
    { id: 'cue-sheet', label: 'Read the prompt desk', at: [4.5, 1.1, -6.85], size: [0.8, 0.3, 0.5] },
    { id: 'calliope', label: 'Play the steam organ', at: [0, 1.05, -22.85], size: [1.6, 0.5, 0.25] },
    { id: 'hoist', label: 'Read the card on the rope', at: [6.6, 0.8, -10.75], size: [1.2, 0.4, 0.2], hideIf: 'open:steps' },
    { id: 'net-hooks', label: 'Look at the hooks', at: [-7.2, 3.95, -15], size: [0.2, 0.5, 1.1], minY: 3.1, tooLow: 'There is a row of hooks up on the far platform. From down here they are only glints.' },
    { id: 'sausage-cart', label: 'Look over the sausage cart', at: [-3.6, 1, -7.2], size: [1.4, 0.7, 0.5] },
    { id: 'cannon', label: 'Look inside the cannon', at: [1.7, 1.75, -17.6], size: [0.4, 0.4, 0.4], minY: 0.4, tooLow: "The muzzle is above your eyes. You'd have to stand on something." },
    { id: 'trapeze-rope', label: 'Look at the rope end', at: [-3.1, 1.25, -18.1], size: [0.16, 0.6, 0.16] },
    { id: 'floor-lantern', label: 'Look at the lantern', at: [1.9, 0.18, -15.1], size: [0.3, 0.36, 0.3] },
    { id: 'ghost-light', label: 'Look at the bare bulb', at: [0.7, 1.55, -12.4], size: [0.2, 0.4, 0.2] },
    { id: 'podium', label: 'Take a bow', at: [-2.7, 0.35, -12.8], size: [1.1, 0.4, 1.1] },
    { id: 'bleachers', label: 'Search under the seats', at: [-7.35, 0.4, -19.4], size: [0.5, 0.5, 3.4] },
    { id: 'popcorn', label: 'Pick up the popcorn', at: [-7.45, 0.58, -9.6], size: [0.25, 0.32, 0.25] },
    { id: 'hay', label: 'Poke the hay', at: [-7.7, 0.5, -23.3], size: [1.8, 0.7, 0.5] },
    { id: 'ring-crates', label: 'Read the crate labels', at: [8.2, 0.6, -22.85], size: [1, 0.9, 1] },
    { id: 'wire-lanterns', label: 'Touch the lanterns', at: [0, 4.45, -15], size: [0.3, 0.4, 0.9], minY: 3.1, tooLow: 'A string of paper lanterns, right across the wire. Anybody up there would have to duck.', reach: 1.6 },
  ],
  npcs: [
    { id: 'pip', name: 'Pip', model: 'casual', at: [-4.5, 0, -5.2], rot: 15, look: 'clown' },
    { id: 'zora', name: 'Madame Zora', model: 'witch', at: [-4.6, 0, 4.75], rot: 180, look: 'teller', pose: 'SitDown', reach: 2.6 },
    { id: 'goliath', name: 'Goliath', model: 'bald', at: [1.6, 0, 5.35], rot: 190, look: 'strongman' },
    { id: 'vane', name: 'Barnaby Vane', model: 'classy', at: [4.6, 0, 4.42], rot: 180, look: 'ringmaster', showIf: 'open:cabinet' },
    { id: 'biscuit', name: 'Biscuit', model: 'pug', at: [-4.9, 0, -8.9], rot: 60, look: 'dog' },
  ],
  lamps: [
    // Backstage: a big one overhead, then one for each corner with something to do in it.
    { at: [0, 4.3, -0.5], color: 0xffc27a, intensity: 24, distance: 17 },
    { at: [-3.2, 2.2, -5.2], color: 0xffd9a0, intensity: 5, distance: 6, bulb: true },
    { at: [4.4, 2.7, -4.2], color: 0xffb25e, intensity: 8, distance: 8, bulb: true },
    { at: [-4.4, 2.5, 3.2], color: 0xc06bff, intensity: 5, distance: 6, bulb: true, flicker: true },
    { at: [4.4, 3.1, 2], color: 0xff6a4a, intensity: 8, distance: 8, bulb: true },
    { at: [-4.2, 2.9, -0.2], color: 0xffa040, intensity: 6, distance: 7, bulb: true },
    // Caravan: the oil lamp, and the stove door.
    { at: [-9.05, 1.78, 1.3], color: 0xffa24a, intensity: 5, distance: 6, flicker: true },
    { at: [-9.45, 0.5, -0.95], color: 0xff5a1e, intensity: 1.4, distance: 3, flicker: true },
    // Big Top: a bare bulb in the dark, a reading light over the boards, small ones at the ends.
    { at: [0.7, 1.68, -12.4], color: 0xffe2b0, intensity: 15, distance: 13, bulb: true },
    { at: [3.5, 2.3, -7], color: 0xffb45e, intensity: 5, distance: 6, bulb: true },
    { at: [-3.6, 2.35, -7.4], color: 0xff7a3c, intensity: 4, distance: 5, bulb: true },
    { at: [0, 2.9, -22.5], color: 0xffc070, intensity: 6, distance: 7, bulb: true },
    { at: [1.9, 0.3, -15.1], color: 0xffb050, intensity: 1.5, distance: 3.5, flicker: true },
    // The three lamps on the wire. They are cut off short, because he wanted the floor dark.
    { at: [WIRE.platform, 6.4, WIRE.z], color: 0xfff0d0, intensity: 34, distance: 7, showIf: 'lights:wire', bulb: true },
    { at: [0, 6.9, WIRE.z], color: 0xfff0d0, intensity: 40, distance: 7.3, showIf: 'lights:wire', bulb: true },
    { at: [-WIRE.platform, 6.4, WIRE.z], color: 0xfff0d0, intensity: 34, distance: 7, showIf: 'lights:wire', bulb: true },
    // Yard.
    { at: [2.1, 0.75, 9.55], color: 0xffa850, intensity: 6, distance: 7, flicker: true },
  ],
  exit: { at: [0, 1.5, 8.2], size: [5.8, 3, 3.6] },
};
