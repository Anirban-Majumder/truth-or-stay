import type { Box, Interactable, Lamp, Layout, Motion, NpcSpot, Prop, Vec3 } from '../layout.ts';
import { block, floor, wall } from './walls.ts';

// Ward Nine: a long ward (10 m by 16 m). East: the mortuary, and the doctor's office, joined by a ventilation duct.
// West: the linen room and the treatment room. North: the burnt records office. South: the way out. North is -z.
const H = 3.4;

/** Beds against the side walls: number, side (-1 west, +1 east), z. Players cannot fit under them, only reach. */
const beds: [number, -1 | 1, number][] = [
  [1, -1, -4], [3, -1, -1], [2, -1, 2],
  [4, 1, 2], [5, 1, -1], [6, 1, -3.4],
];
const bedAt = (n: number) => beds.find(([bed]) => bed === n)!;

/** Mortuary drawers 1 to 9, left to right, top row first. */
const drawers = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({
  n,
  x: 6 + ((n - 1) % 3),
  y: 1.56 - Math.floor((n - 1) / 3) * 0.6,
}));

const shell: Box[] = [
  floor(-5.1, 5.1, -8.1, 8.1, 'checker'),
  // The long walls have a door each to the north and the south.
  ...wall('x', -8.1, -5.2, 5.2, H, 'ward-wall', [{ from: 2, to: 3.2, top: 2.4 }]),
  ...wall('x', 8.1, -5.2, 5.2, H, 'ward-wall', [{ from: -0.85, to: 0.85, top: 2.5 }]),
  ...wall('z', 5.1, -8, 8, H, 'ward-wall', [{ from: -6.2, to: -4.8, top: 2.5 }, { from: 3, to: 4, top: 2.4 }]),
  ...wall('z', -5.1, -8, 8, H, 'ward-wall', [{ from: -6.5, to: -5.3, top: 2.4 }, { from: 3.1, to: 4.2, top: 2.4 }]),

  // Mortuary (x 5.2 to 9, z -8 to -3), with the vent opening in its south wall.
  floor(5.1, 9.2, -8.2, -2.9, 'tiles'),
  ...wall('x', -8.1, 5.2, 9.2, H, 'tiles'),
  ...wall('z', 9.1, -8, -3, H, 'tiles'),
  ...wall('x', -3, 5.2, 9.2, H, 'tiles', [{ from: 7, to: 8, top: 1.02 }]),
  ...wall('z', 5.22, -8, -3.1, H, 'tiles', [{ from: -6.2, to: -4.8, top: 2.5 }], 0.04),

  // The duct: one metre square, so it takes a crouch.
  floor(6.9, 8.1, -2.9, 0.9, 'duct'),
  { at: [6.95, 0.51, -1], size: [0.1, 1.02, 3.8], mat: 'duct' },
  { at: [8.05, 0.51, -1], size: [0.1, 1.02, 3.8], mat: 'duct' },
  { at: [7.5, 1.07, -1], size: [1.2, 0.1, 3.8], mat: 'duct' },

  // Office (x 5.2 to 9, z 1 to 6).
  floor(5.1, 9.2, 0.9, 6.2, 'wood-dark'),
  ...wall('x', 1, 5.2, 9.2, H, 'office-wall', [{ from: 7, to: 8, top: 1.02 }]),
  ...wall('z', 9.1, 1, 6, H, 'office-wall'),
  ...wall('x', 6.1, 5.2, 9.2, H, 'office-wall'),
  ...wall('z', 5.22, 1.1, 6, H, 'office-wall', [{ from: 3, to: 4, top: 2.4 }], 0.04),

  // Linen room (x -8 to -5.2, z -7.6 to -4.2).
  floor(-8.2, -5.1, -7.8, -4, 'checker'),
  ...wall('x', -7.7, -8.2, -5.2, H, 'ward-wall'),
  ...wall('x', -4.1, -8.2, -5.2, H, 'ward-wall'),
  ...wall('z', -8.1, -7.6, -4.2, H, 'ward-wall'),

  // Treatment room (x -11 to -5.2, z 2.6 to 8).
  floor(-11.2, -5.1, 2.4, 8.2, 'treatment-tile'),
  ...wall('x', 2.5, -11.2, -5.2, H, 'treatment-tile'),
  ...wall('x', 8.1, -11.2, -5.2, H, 'treatment-tile'),
  ...wall('z', -11.1, 2.6, 8, H, 'treatment-tile'),
  ...wall('z', -5.22, 2.6, 8, H, 'treatment-tile', [{ from: 3.1, to: 4.2, top: 2.4 }], 0.04),
  { at: [-8.2, 3.44, 5.3], size: [6, 0.1, 5.8], mat: 'treatment-tile' },

  // Records office (x -4.5 to 4.5, z -13 to -8.2), with charred joists where the ceiling was.
  floor(-4.7, 4.7, -13.2, -8.1, 'burnt'),
  ...wall('x', -13.1, -4.7, 4.7, H, 'burnt'),
  ...wall('z', -4.6, -13, -8.2, H, 'burnt'),
  ...wall('z', 4.6, -13, -8.2, H, 'burnt'),
  ...wall('x', -8.22, -4.5, 4.5, H, 'burnt', [{ from: 2, to: 3.2, top: 2.4 }], 0.04),
  { at: [0, 3.5, -10.65], size: [9.4, 0.1, 5.1], mat: 'burnt' },
  ...[-3.2, -1.1, 1, 3.6].map((x): Box => ({ at: [x, 3.2, -10.6], size: [0.18, 0.26, 4.8], mat: 'burnt' })),

  // The porch, and a yard wall that keeps everybody in the light. Above it there is nothing to see but night.
  floor(-2.4, 2.4, 8.1, 11, 'night-ground'),
  { at: [-2.3, 0.6, 9.55], size: [0.2, 1.2, 2.7], mat: 'burnt' },
  { at: [2.3, 0.6, 9.55], size: [0.2, 1.2, 2.7], mat: 'burnt' },
  { at: [0, 0.6, 10.8], size: [4.8, 1.2, 0.2], mat: 'burnt' },
  block(-2.3, 9.55, 0.2, 2.7, 2.2, 1.2),
  block(2.3, 9.55, 0.2, 2.7, 2.2, 1.2),
  block(0, 10.8, 4.8, 0.2, 2.2, 1.2),
];

const doors: Box[] = [
  { at: [0, 1.25, 8.08], size: [1.7, 2.5, 0.1], mat: 'steel-door', hideIf: 'open:exit' },
  { at: [-5.1, 1.2, -5.9], size: [0.1, 2.4, 1.2], mat: 'door', hideIf: 'open:linen' },
  { at: [-5.1, 1.2, 3.65], size: [0.1, 2.4, 1.1], mat: 'steel-door', hideIf: 'power' },
  { at: [5.1, 1.2, 3.5], size: [0.1, 2.4, 1], mat: 'door', hideIf: 'open:office' },
  { at: [2.6, 1.2, -8.1], size: [1.2, 2.4, 0.1], mat: 'steel-door', hideIf: 'open:records' },
  { at: [7.5, 0.51, -3], size: [1, 1.02, 0.06], hideIf: 'open:vent' },
];

/** Invisible solids for furniture that a model draws. */
const furniture: Box[] = [
  ...beds.map(([, side, z]) => block(side * 3.9, z, 2, 0.9, 0.34, 0.42)),
  // The ward.
  block(-2.8, 5.8, 1.65, 0.75, 0.8), // nurse's desk
  block(-1.6, 6.6, 0.44, 0.44, 0.48), // her chair
  block(3.9, 5.2, 0.82, 1.6, 0.55), // gurney
  block(4.45, 6.45, 0.9, 0.8, 1.1), // steel cupboard
  block(4.45, 7.45, 0.9, 1, 2.2), // wardrobe
  block(-3.95, -4.98, 1.6, 0.3, 1.7), // screen north of bed 1
  block(-3.95, -1.72, 1.6, 0.3, 1.7), // screen north of bed 3
  block(3.95, 1.28, 1.6, 0.3, 1.7), // screen north of bed 4
  block(-4.6, -0.15, 0.4, 0.4, 1.8), // IV stand
  block(4.89, 0.4, 0.2, 1, 0.75), // radiator, east
  block(-4.89, -2.7, 0.2, 1, 0.75), // radiator, west
  block(4.6, -2.2, 0.5, 0.8, 0.95), // drugs trolley
  block(-4.1, -7.3, 1.5, 1.1, 0.35), // fallen plaster
  { ...block(-2.3, -7.3, 0.7, 0.9, 0.9), hideIf: 'chair-moved' },
  { ...block(1.75, 6.9, 0.7, 0.9, 0.9), showIf: 'chair-moved' },
  // The mortuary.
  block(7.02, -7.65, 3.15, 0.7, 1.86), // drawers
  block(6.9, -5, 0.8, 2, 0.9), // autopsy table
  // The office.
  block(7.2, 4.1, 1.6, 0.8, 0.8), // desk
  block(7.2, 5.7, 0.44, 0.44, 0.48), // chair
  block(5.6, 1.5, 0.6, 0.6, 0.75), // dictation machine
  block(8.65, 5.6, 0.6, 0.65, 0.85), // safe
  block(5.6, 5.65, 0.5, 0.62, 1.35), // filing cabinet
  // The linen room.
  block(-7.7, -5.9, 0.45, 2.6, 2.2), // shelves
  block(-7.05, -5.9, 0.8, 0.7, 1.05), // Agnes
  // The treatment room.
  block(-8.2, 5.4, 1.2, 0.9, 1.4), // chair
  block(-8.4, 7.65, 0.9, 0.55, 1.3), // shock machine
  block(-9.7, 7.7, 0.7, 0.45, 0.9), // instruments
  block(-7.2, 2.85, 0.6, 0.45, 1.1), // sink
  block(-10.45, 2.85, 0.5, 0.45, 1.1), // card index
  block(-9.7, 3.45, 0.3, 1.6, 1.7), // screen
  block(-7.2, 6.4, 0.4, 0.4, 1.8), // IV stand
  // The records office.
  block(-2.9, -12.1, 1.5, 0.8, 0.78), // desk
  ...[0.3, 0.85, 1.4].map((x) => block(x, -12.65, 0.5, 0.62, 1.35)),
  ...[-9, -9.55, -10.1].map((z) => block(-4.15, z, 0.62, 0.5, 1.35)),
  ...[-10.8, -11.35].map((z) => block(4.15, z, 0.62, 0.5, 1.35)),
  block(-1.1, -9.2, 1.5, 1.1, 0.4), // rubble
  block(-1.1, -9.2, 2.6, 0.25, 0.28, 0.4), // the beam lying on it
];

/** Small things too plain to need a model. */
const details: Box[] = [
  { at: [-4.985, 1.5, 1.12], size: [0.02, 0.24, 0.17], mat: 'linen', solid: false }, // the porter's card
  { at: [-10.7, 0.225, 6.2], size: [0.5, 0.45, 1.4], mat: 'wood-dark' }, // bench in the treatment room
  { at: [6.9, 0.004, -3.6], size: [0.34, 0.008, 0.34], mat: 'duct', solid: false }, // drain
  { at: [4.12, 1.36, -10.8], size: [0.34, 0.02, 0.26], mat: 'linen', solid: false },
  { at: [4.12, 1.4, -10.8], size: [0.05, 0.05, 0.19], mat: 'duct', solid: false }, // the handle
  // The mirror over the sink. It has a flag so that it is not part of the baked light.
  { at: [-7.2, 1.6, 2.62], size: [0.5, 0.62, 0.03], mat: 'wood-dark', solid: false, showIf: 'power' },
  { at: [-7.2, 1.6, 2.64], size: [0.43, 0.55, 0.02], mat: 'steel', solid: false, showIf: 'power' },
];

/** The way out is on fire: a beam to go under, and a bed to go over. The flames reach the walls on both sides. */
const FIRST = -3.7;
const SECOND = 2;
const finale: Box[] = [
  ...[
    { at: [-3.21, 1.05, FIRST], size: [3.58, 2.1, 0.3] },
    { at: [3.21, 1.05, FIRST], size: [3.58, 2.1, 0.3] },
    { at: [-3, 1, SECOND], size: [4, 2, 0.3] },
    { at: [3, 1, SECOND], size: [4, 2, 0.3] },
    { at: [7.5, 0.5, -1], size: [1, 1, 0.3] },
  ].map((box) => ({ ...(box as Box), mat: 'fire', showIf: 'open:exit' })),
  ...[-1.3, 1.3].map((x): Box => ({ at: [x, 0.54, FIRST], size: [0.24, 1.08, 0.24], mat: 'burnt', showIf: 'open:exit' })),
  { ...block(0, FIRST, 2.6, 0.25, 0.25, 1.08), showIf: 'open:exit' },
  { ...block(0, SECOND, 2, 0.7, 0.95), showIf: 'open:exit' },
  // Rubble on both sides makes the bed two jumps high from either way.
  { ...block(0, SECOND - 0.95, 1.6, 1.2, 0.4), showIf: 'open:exit' },
  { ...block(0, SECOND + 0.95, 1.6, 1.2, 0.4), showIf: 'open:exit' },
  // Only to look at.
  { at: [0.85, 1.75, -12.7], size: [1.6, 0.8, 0.3], mat: 'fire', solid: false, showIf: 'night' },
  { at: [-4.2, 1.7, -9.5], size: [0.3, 0.7, 1.5], mat: 'fire', solid: false, showIf: 'night' },
];

const props: Prop[] = [
  ...beds.map(([, side, z]): Prop => ({ model: 'bed', at: [side * 3.9, 0, z], rot: -side * 90 })),
  // The ward.
  { id: 'nurse-desk', model: 'nurse_desk', at: [-2.8, 0, 5.8], rot: 180 },
  { id: 'telephone', model: 'telephone', at: [-2.38, 0.8, 5.6], rot: 180 },
  { model: 'chair', at: [-1.6, 0, 6.6], rot: 160 },
  { id: 'cupboard', model: 'medicine_cabinet', at: [-4.86, 1.1, 5.2], rot: 90 },
  { model: 'noticeboard', at: [-4.97, 1.35, 7.1], rot: 90 },
  { model: 'coat_hooks', at: [2.6, 1.6, 7.95], rot: 180 },
  { id: 'clock', model: 'wall_clock', at: [0, 2.05, -7.98] },
  { model: 'gurney', at: [3.9, 0, 5.2] },
  { model: 'steel_cupboard', at: [4.45, 0, 6.45], rot: -90 },
  { model: 'wardrobe', at: [4.45, 0, 7.45], rot: -90 },
  { id: 'fusebox', model: 'fuse_box', at: [-4.93, 1.3, 0.5], rot: 90 },
  { model: 'privacy_screen', at: [-3.95, 0, -4.98] },
  { model: 'privacy_screen', at: [-3.95, 0, -1.72] },
  { model: 'privacy_screen', at: [3.95, 0, 1.28] },
  { model: 'iv_stand', at: [-4.6, 0, -0.15] },
  { model: 'radiator', at: [4.89, 0, 0.4], rot: -90 },
  { model: 'radiator', at: [-4.89, 0, -2.7], rot: 90 },
  { model: 'drugs_trolley', at: [4.6, 0, -2.2], rot: -90 },
  { model: 'rubble', at: [-4.1, 0, -7.3] },
  { model: 'wheelchair', at: [-2.3, 0, -7.3], hideIf: 'chair-moved' },
  { model: 'wheelchair', at: [1.75, 0, 6.9], rot: 12, showIf: 'chair-moved' },
  // The mortuary.
  { id: 'morgue', model: 'morgue', at: [7, 0, -7.65] },
  { model: 'autopsy_table', at: [6.9, 0, -5], rot: 90 },
  { id: 'lightbox', model: 'lightbox', at: [8.94, 1.15, -5], rot: -90 },
  { id: 'vent', model: 'vent_grate', at: [7.5, 0, -3.06], rot: 180, hideIf: 'open:vent' },
  // The office.
  { id: 'desk', model: 'office_desk', at: [7.2, 0, 4.1] },
  { model: 'typewriter', at: [6.95, 0.8, 4.2] },
  { model: 'chair', at: [7.2, 0, 5.7], rot: 180 },
  { model: 'phonograph', at: [5.6, 0, 1.5], rot: 45 },
  { id: 'safe', model: 'safe', at: [8.65, 0, 5.6], rot: 180 },
  { model: 'filing_cabinet', at: [5.6, 0, 5.65], rot: 180 },
  { model: 'coat_hooks', at: [8.95, 1.6, 2.4], rot: -90 },
  // The linen room.
  { model: 'linen_shelf', at: [-7.72, 0, -5.9], rot: 90 },
  { id: 'agnes-sheet', model: 'agnes_sheet', at: [-7.05, 0, -5.9], rot: 90 },
  // The treatment room.
  { model: 'treatment_chair', at: [-8.2, 0, 5.4], rot: 90 },
  { model: 'shock_machine', at: [-8.4, 0, 7.65], rot: 180 },
  { model: 'instrument_trolley', at: [-9.7, 0, 7.7], rot: 180 },
  { model: 'sink', at: [-7.2, 0, 2.85] },
  { id: 'card-index', model: 'card_index', at: [-10.45, 0, 2.85] },
  { model: 'privacy_screen', at: [-9.7, 0, 3.45], rot: 90 },
  { model: 'iv_stand', at: [-7.2, 0, 6.4] },
  { model: 'basket', at: [-10.7, 0.45, 6.2], rot: 90, hideIf: 'got:belongings' },
  // The records office.
  { model: 'records_desk', at: [-2.9, 0, -12.1] },
  { model: 'typewriter', at: [-2.9, 0.78, -12] },
  ...[0.3, 0.85, 1.4].map((x): Prop => ({ model: 'filing_burnt', at: [x, 0, -12.65] })),
  ...[-9, -9.55, -10.1].map((z): Prop => ({ model: 'filing_burnt', at: [-4.15, 0, z], rot: 90 })),
  ...[-10.8, -11.35].map((z): Prop => ({ model: 'filing_burnt', at: [4.15, 0, z], rot: -90 })),
  { model: 'rubble', at: [-1.1, 0, -9.2] },
  { model: 'burnt_beam', at: [-1.1, 0.53, -9.2] },
  // The way out.
  { model: 'burnt_beam', at: [0, 1.205, FIRST], showIf: 'open:exit' },
  { model: 'bed_tipped', at: [0, 0, SECOND], showIf: 'open:exit' },
  { model: 'rubble', at: [0, 0, SECOND - 0.95], showIf: 'open:exit' },
  { model: 'rubble', at: [0, 0, SECOND + 0.95], rot: 180, showIf: 'open:exit' },
];

const motions: Motion[] = [
  { flag: 'open:cabinet', prop: 'cupboard', part: 'door', turn: [0, -120, 0] },
  { flag: 'open:clock', prop: 'clock', part: 'face', turn: [0, -110, 0] },
  { flag: 'open:safe', prop: 'safe', part: 'door', turn: [0, -110, 0] },
  { flag: 'open:card-index', prop: 'card-index', part: 'drawer', move: [0, 0, 0.3] },
  { flag: 'fuse-in', prop: 'fusebox', part: 'fuse', move: [0, 0, 0.116] },
  // Which levers are up is for the server to say, so that the answer is not in here.
  ...[1, 2, 3, 4, 5, 6].map((n): Motion => ({ flag: `up:${n}`, prop: 'fusebox', part: `breaker_${n}`, turn: [-76, 0, 0] })),
  // The book leaves her lap when somebody takes it.
  { flag: 'night', prop: 'agnes-sheet', part: 'book', move: [0, -0.55, -0.1] },
  ...drawers.map(({ n }): Motion => ({ flag: `open:morgue-${n}`, prop: 'morgue', part: `drawer_${n}`, move: [0, 0, 0.55] })),
];

const charts = [1, 3, 4, 6].map((n): Interactable => {
  const [, side, z] = bedAt(n);
  return { id: `chart-${n}`, label: `Read the chart on bed ${n}`, at: [side * 2.84, 0.72, z], size: [0.1, 0.42, 0.36] };
});
const blankets = [1, 2, 3, 4, 5, 6].map((n): Interactable => {
  const [, side, z] = bedAt(n);
  return { id: `bed-${n}`, label: `Look at bed ${n}`, at: [side * 3.85, 0.72, z], size: [1.6, 0.2, 0.86], reach: 1.7 };
});

const interactables: Interactable[] = [
  ...charts,
  ...blankets,
  { id: 'under-1', label: 'Feel around under the bed', at: [-3.6, 0.2, -3.55], size: [0.9, 0.35, 0.15], crouch: true, reach: 1.4 },
  { id: 'desk-drawer', label: "Open the nurse's drawer", at: [-2.45, 0.6, 5.4], size: [0.6, 0.2, 0.08] },
  { id: 'logbook', label: 'Read the night book', at: [-3.15, 0.86, 5.75], size: [0.45, 0.1, 0.34] },
  { id: 'telephone', label: 'Pick up the telephone', at: [-2.38, 0.9, 5.6], size: [0.28, 0.2, 0.26] },
  { id: 'radio', label: 'Try the wireless', at: [-2.8, 0.93, 5.98], size: [0.34, 0.24, 0.2] },
  { id: 'cupboard', label: 'Examine the draught cupboard', at: [-4.72, 1.48, 5.2], size: [0.1, 0.76, 0.66] },
  { id: 'noticeboard', label: 'Read the noticeboard', at: [-4.94, 1.7, 7.1], size: [0.08, 0.7, 1] },
  { id: 'clock', label: 'Examine the clock', at: [0, 2.35, -7.9], size: [0.62, 0.62, 0.12], reach: 2.3 },
  { id: 'writing', label: 'Look at the writing on the wall', at: [0, 1.75, -7.96], size: [2.4, 0.4, 0.06] },
  { id: 'wardrobe-top', label: 'Take the paper off the wardrobe', at: [4.45, 2.25, 7.3], size: [0.7, 0.14, 0.7], minY: 1, tooLow: 'There is a sheet of paper on top of the wardrobe, out of reach.' },
  { id: 'cloaks', label: 'Look through the cloaks', at: [2.6, 1.45, 7.9], size: [0.8, 0.7, 0.12] },
  { id: 'gurney', label: 'Look at the gurney', at: [3.9, 0.5, 5.2], size: [0.82, 0.24, 1.6] },
  { id: 'fusebox', label: 'Open the fuse box', at: [-4.88, 1.6, 0.5], size: [0.14, 0.6, 0.45] },
  { id: 'porter-card', label: 'Read the card on the hook', at: [-4.95, 1.5, 1.12], size: [0.08, 0.28, 0.24] },
  { id: 'screen-3', label: 'Look behind the screen', at: [-3.95, 0.95, -1.72], size: [1.5, 1.4, 0.3], reach: 1.5 },
  { id: 'screen-4', label: 'Look behind the screen', at: [3.95, 0.95, 1.28], size: [1.5, 1.4, 0.3], reach: 1.5 },
  { id: 'iv-stand', label: 'Look at the drip stand', at: [-4.6, 1.3, -0.15], size: [0.36, 1, 0.36] },
  { id: 'radiator', label: 'Touch the radiator', at: [4.87, 0.4, 0.4], size: [0.2, 0.7, 1] },
  { id: 'window-west', label: 'Look out of the window', at: [-4.96, 2.45, -2.5], size: [0.08, 0.9, 1.3], reach: 2.2 },
  { id: 'window-east', label: 'Look out of the window', at: [4.96, 2.45, 0.5], size: [0.08, 0.9, 1.3], reach: 2.2 },
  { id: 'drugs-trolley', label: 'Look over the drugs trolley', at: [4.6, 0.75, -2.2], size: [0.5, 0.45, 0.8] },
  { id: 'wheelchair', label: 'Look at the wheelchair', at: [-2.3, 0.6, -7.3], size: [0.7, 0.9, 0.9], hideIf: 'chair-moved' },
  { id: 'wheelchair-moved', label: 'Look at the wheelchair', at: [1.75, 0.6, 6.9], size: [0.7, 0.9, 0.9], showIf: 'chair-moved' },
  { id: 'treatment-door', label: 'Try the white door', at: [-5.02, 1.2, 3.65], size: [0.1, 2.3, 1.1], hideIf: 'power' },
  { id: 'office-door-outside', label: 'Try the door', at: [5.02, 1.2, 3.5], size: [0.1, 2.3, 1], hideIf: 'open:office' },
  { id: 'records-door', label: 'Try the blistered door', at: [2.6, 1.2, -8.02], size: [1.2, 2.3, 0.1], hideIf: 'open:records' },
  { id: 'exit', label: 'Try the ward door', at: [0, 1.3, 7.98], size: [1.7, 2.4, 0.15], hideIf: 'open:exit' },

  ...drawers.map(({ n, x, y }): Interactable => ({ id: `morgue-${n}`, label: `Pull drawer ${n}`, at: [x, y, -7.28], size: [0.9, 0.52, 0.06] })),
  { id: 'autopsy-table', label: 'Look at the table', at: [6.9, 0.8, -5], size: [0.8, 0.25, 2] },
  { id: 'drain', label: 'Look at the drain', at: [6.9, 0.03, -3.6], size: [0.4, 0.06, 0.4], reach: 2 },
  { id: 'lightbox', label: 'Look at the lightbox', at: [8.9, 1.55, -5], size: [0.12, 0.8, 1.2], reach: 2.1 },
  { id: 'vent', label: 'Examine the grate', at: [7.5, 0.5, -3.08], size: [1, 1, 0.08], hideIf: 'open:vent' },

  { id: 'office-door', label: 'Draw the bolt', at: [5.18, 1.2, 3.5], size: [0.1, 2.3, 1], showIf: 'open:vent', hideIf: 'open:office' },
  { id: 'blotter', label: 'Look at the blotter', at: [7.5, 0.84, 4.25], size: [0.5, 0.08, 0.36] },
  { id: 'typewriter', label: 'Look at the typewriter', at: [6.95, 0.92, 4.2], size: [0.36, 0.24, 0.36] },
  { id: 'office-drawer', label: 'Open the desk drawer', at: [7.75, 0.55, 4.52], size: [0.42, 0.36, 0.08] },
  { id: 'phonograph', label: 'Play the dictation machine', at: [5.6, 0.95, 1.5], size: [0.6, 0.4, 0.6] },
  { id: 'filing-cabinet', label: 'Look in the filing cabinet', at: [5.6, 0.8, 5.33], size: [0.5, 1, 0.08] },
  { id: 'white-coat', label: 'Look at the coat on the hook', at: [8.9, 1.4, 2.4], size: [0.12, 0.8, 0.8] },
  { id: 'safe', label: 'Examine the safe', at: [8.65, 0.45, 5.25], size: [0.6, 0.8, 0.1] },

  { id: 'linen-door', label: 'Try the linen room door', at: [-5.02, 1.2, -5.9], size: [0.1, 2.3, 1.2], hideIf: 'open:linen' },
  { id: 'linen-frame', label: 'Look at the door frame', at: [-5.24, 1.1, -5.15], size: [0.08, 1, 0.3], showIf: 'open:linen' },
  { id: 'linen-shelves', label: 'Look along the shelves', at: [-7.6, 1.6, -5.9], size: [0.4, 1, 2.4], showIf: 'open:linen' },
  { id: 'register', label: 'Take the book from her arms', at: [-6.72, 0.62, -5.9], size: [0.3, 0.4, 0.5], showIf: 'open:linen' },

  { id: 'card-index', label: 'Go through the card index', at: [-10.45, 0.75, 3.05], size: [0.5, 0.7, 0.12], showIf: 'power' },
  { id: 'belongings', label: 'Look in the basket', at: [-10.7, 0.6, 6.2], size: [0.4, 0.34, 0.6], showIf: 'power' },
  { id: 'treatment-chair', label: 'Look at the chair', at: [-8.2, 0.7, 5.4], size: [1.2, 1.3, 0.9], showIf: 'power', reach: 1.6 },
  { id: 'shock-machine', label: 'Look at the dials', at: [-8.4, 0.8, 7.38], size: [0.9, 0.9, 0.12], showIf: 'power' },
  { id: 'instruments', label: 'Look over the instruments', at: [-9.7, 0.85, 7.7], size: [0.7, 0.2, 0.45], showIf: 'power' },
  { id: 'sink', label: 'Look at the sink', at: [-7.2, 0.85, 2.9], size: [0.6, 0.35, 0.45], showIf: 'power' },
  { id: 'mirror', label: 'Look in the mirror', at: [-7.2, 1.6, 2.63], size: [0.5, 0.6, 0.06], showIf: 'power' },

  { id: 'amendment', label: 'Sit down at the typewriter', at: [-2.9, 0.92, -12], size: [0.9, 0.3, 0.5], showIf: 'open:records' },
  { id: 'handle', label: 'Look at what is on the cabinet', at: [4.12, 1.42, -10.8], size: [0.4, 0.16, 0.34], showIf: 'open:records' },
  { id: 'burnt-files', label: 'Look in the open drawer', at: [0.85, 0.8, -12.32], size: [1.6, 1, 0.12], showIf: 'open:records' },
  { id: 'rubble', label: 'Look at what fell', at: [-1.1, 0.35, -9.2], size: [1.6, 0.6, 1.1], showIf: 'open:records' },
];

/** Somebody sitting on the edge of their bed, facing south. They have gone ahead by the time the fire is here. */
const sitter = (n: number, look: Pick<NpcSpot, 'id' | 'name' | 'model' | 'look' | 'showIf'>): NpcSpot => {
  const [, side, z] = bedAt(n);
  return { ...look, at: [side * 3.8, 0.2, z + 0.25], rot: 0, pose: 'SitDown', reach: 2.3, hideIf: 'open:exit' };
};

const GREEN = 0xbfe6d4;
const RED = 0xff3a22;
const FIRE = 0xff7a2a;
const flame = (at: Vec3): Lamp => ({ at, color: FIRE, intensity: 2, distance: 6, flicker: true, showIf: 'open:exit' });

export const ward: Layout = {
  id: 'ward',
  spawn: { at: [0, 0, 4.2], yaw: 0 },
  boxes: [...shell, ...doors, ...furniture, ...details, ...finale],
  props,
  motions,
  interactables,
  npcs: [
    { id: 'agnes', name: 'Nurse Agnes', model: 'nurse', at: [-3.4, 0, 6.75], rot: 150, look: 'ghost-nurse', reach: 2.4 },
    { id: 'thomas', name: 'The man under bed 4', model: 'casual', at: [3.75, -0.42, 2], rot: -90, look: 'ghost-patient', pose: 'SitDown', crouch: true, reach: 1.7, hideIf: 'open:exit' },
    { id: 'harrow', name: 'Dr Harrow', model: 'doctor', at: [7.2, 0, 5.05], rot: 180, look: 'ghost-doctor', showIf: 'open:vent', reach: 2.4 },
    sitter(3, { id: 'edith', name: 'Edith Lowe', model: 'lady', look: 'ghost-lady', showIf: 'laid:lowe' }),
    sitter(6, { id: 'walter', name: 'Walter Marsh', model: 'bald', look: 'ghost-man', showIf: 'laid:marsh' }),
    sitter(1, { id: 'june', name: 'June Dunne', model: 'casual-f', look: 'ghost-girl', showIf: 'laid:dunne' }),
  ],
  lamps: [
    // The ward's own lamps, until the breakers sacrifice them.
    { at: [0, 3.05, -4.6], color: GREEN, intensity: 5, distance: 8, flicker: true, bulb: true, hideIf: 'power' },
    { at: [0, 3.05, 2.6], color: GREEN, intensity: 4, distance: 8, flicker: true, bulb: true, hideIf: 'power' },
    // What is left: her desk lamp, and the moon in two windows.
    { at: [-2.25, 1.15, 5.9], color: 0x9fd48a, intensity: 2.8, distance: 5, bulb: true },
    { at: [-4.5, 2.4, -2.5], color: 0x6f9cc4, intensity: 1.6, distance: 4.5 },
    { at: [4.5, 2.4, 0.5], color: 0x6f9cc4, intensity: 1.6, distance: 4.5 },
    { at: [7, 2.7, -5.4], color: 0x9ab8ff, intensity: 6, distance: 7, bulb: true, flicker: true, showIf: 'power' },
    { at: [7.2, 2.5, 3.3], color: 0xffc27a, intensity: 5, distance: 7, bulb: true, showIf: 'power' },
    { at: [-8.2, 2.7, 5.4], color: 0xeaf6ff, intensity: 6, distance: 8, bulb: true, showIf: 'power' },
    { at: [-6.3, 2.6, -5.9], color: 0xffd9b0, intensity: 2, distance: 5, bulb: true, flicker: true, showIf: 'open:linen' },
    // The fire comes back.
    { at: [0, 3, -5.6], color: RED, intensity: 4, distance: 9, flicker: true, bulb: true, showIf: 'night' },
    { at: [0, 3, 0.6], color: RED, intensity: 3.5, distance: 9, flicker: true, bulb: true, showIf: 'night' },
    { at: [0, 3, 6.4], color: RED, intensity: 3.5, distance: 8, flicker: true, bulb: true, showIf: 'night' },
    { at: [0.85, 2.1, -11.8], color: FIRE, intensity: 11, distance: 9, flicker: true, showIf: 'night' },
    { at: [3.3, 2.3, -10.7], color: FIRE, intensity: 2.5, distance: 4, flicker: true, showIf: 'night' }, // over the handle
    { at: [-3.4, 1.35, -11.9], color: 0xffdca0, intensity: 5, distance: 4.5, bulb: true, showIf: 'night' },
    flame([-2.4, 1.3, FIRST]),
    flame([2.4, 1.3, FIRST]),
    flame([-2.2, 1.3, SECOND]),
    flame([2.2, 1.3, SECOND]),
    { at: [0, 3.2, 9.4], color: 0xa9c8e6, intensity: 5, distance: 7, showIf: 'open:exit' },
  ],
  exit: { at: [0, 1.25, 9.4], size: [4.2, 2.5, 2.2] },
  patrol: {
    npc: 'harrow',
    from: 'rounds',
    until: 'open:exit',
    first: 45,
    every: 200,
    warning: 9,
    speed: 1.15,
    path: [[2.6, 0, -8.6], [2.6, 0, -7.4], [0, 0, -6.9], [0, 0, 6.4], [0, 0, -6.9], [2.6, 0, -7.4], [2.6, 0, -8.6]],
    sight: 9,
    near: 1.5,
    within: { at: [0, 0, 0], size: [10.2, 3, 16.2] },
    caughtAt: { at: [3.5, 0, 0], yaw: Math.PI / 2 },
  },
};
