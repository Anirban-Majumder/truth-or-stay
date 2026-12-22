import type * as THREE from 'three/webgpu';
import type { Vec3 } from '../../shared/layout.ts';
import { ward } from '../../shared/layouts/ward.ts';
import { backdrop, dice, Kit, pendant, type Paint } from './kit.ts';

const PIPE: Paint = [0x3b4744, 0.55, 0.3];
const RUST: Paint = [0x4a2c1c, 0.85];
const IRON: Paint = [0x141716, 0.5, 0.4];
const CABLE: Paint = [0x0d0e0e, 0.7];
const TRIM: Paint = [0x29352f, 0.6];
const PLASTER: Paint = [0x8d9284, 1];
const CHAR: Paint = [0x15110e, 1];
const TOP = 3.4;

export function wardDecor(): THREE.Object3D[] {
  const kit = new Kit();
  const roll = dice(17);
  kit.box([0.5, TOP + 0.05, 0], [17.4, 0.1, 16.4], 'ward-wall');
  pipes(kit);
  doorways(kit);
  window(kit, [-4.985, 2.45, -2.5], 1, 1.2, 0.8);
  window(kit, [4.985, 2.45, 0.5], -1, 1.2, 0.8);
  window(kit, [8.985, 2.05, 4.1], -1, 0.96, 0.64);

  // Lamps: the ones in the layout, each on a flex from the ceiling. The red ones sit in cages.
  for (const { at, bulb, showIf } of ward.lamps) {
    if (!bulb || at[1] < 2.3) continue;
    const [x, y, z] = at;
    if (showIf === 'night' && z > -8) cage(kit, at);
    else pendant(kit, [x, y, z], z < -8 ? 3.45 : TOP, 0.19, [0x24382f, 0.4], [0xaeb3a2, 0.6]);
  }
  // The flex from the fuse box: up the wall, over the ceiling, along to every lamp.
  kit.line([[-4.93, 3.15, 0.5], [-4.9, 3.36, 0.52], [-2.6, 3.37, 0.6], [0, 3.37, 0.55]], 0.012, CABLE, 5, 5);
  kit.line([[0, 3.375, -4.6], [0.03, 3.37, -1], [0, 3.375, 2.6]], 0.012, CABLE, 5, 5);

  // Skirting, and plaster that let go of the walls.
  for (const [x, a, b] of [[-4.985, -8, -6.6], [-4.985, -5.2, 3], [-4.985, 4.3, 8], [4.985, -8, -6.3], [4.985, -4.7, 2.9], [4.985, 4.1, 8]] as const) kit.box([x, 0.07, (a + b) / 2], [0.03, 0.14, b - a], TRIM);
  for (const [z, a, b] of [[-7.985, -5, 1.9], [-7.985, 3.3, 5], [7.985, -5, -0.95], [7.985, 0.95, 5]] as const) kit.box([(a + b) / 2, 0.07, z], [b - a, 0.14, 0.03], TRIM);
  const chips = (x: number, z: number, wide: number, deep: number, count: number, paint: Paint): void => {
    for (let i = 0; i < count; i++) {
      const s = roll(0.012, 0.06);
      kit.box([x + roll(-wide, wide), s * 0.2, z + roll(-deep, deep)], [s * roll(1, 2), s * 0.4, s * roll(1, 2)], paint, [roll(-0.2, 0.2), roll(0, 3), roll(-0.2, 0.2)]);
    }
  };
  chips(-3.6, -6.5, 1.2, 0.5, 40, PLASTER);
  chips(4.8, -2, 0.12, 0.7, 14, PLASTER);
  chips(-4.8, 1.2, 0.12, 0.6, 12, PLASTER);
  chips(1.4, -5, 1.1, 0.9, 26, PLASTER);
  chips(2.8, 7.75, 0.8, 0.12, 10, PLASTER);
  chips(-0.6, -9.8, 1.7, 1.1, 60, CHAR);
  chips(2.4, -9.6, 1.1, 1.2, 30, CHAR);

  // The hole over the records: broken laths round its edge, and one long splinter.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const [r, long, drop] = [0.96, roll(0.12, 0.34), roll(0.02, 0.2)];
    const [x, z] = [-0.05 + Math.cos(a) * r, -9.75 + Math.sin(a) * r];
    kit.rod([x, 3.45, z], [x - Math.cos(a) * long + roll(-0.05, 0.05), 3.43 - drop, z - Math.sin(a) * long], 0.014, CHAR, 4);
  }

  // Mortuary: numbers stand out level with the drawers.
  for (let i = 0; i < 9; i++) kit.box([5.5 + (i % 3), 1.7 - Math.floor(i / 3) * 0.6, -7.32], [0.072, 0.104, 0.1], [0x7d8686, 0.4, 0.4]);
  // A hose on its hook.
  for (let i = 0; i < 3; i++) kit.line([[5.27, 1.5, -3.75], [5.29 + i * 0.012, 1.32, -3.95 - i * 0.02], [5.29 + i * 0.012, 0.86 - i * 0.03, -3.75], [5.29 + i * 0.012, 1.32, -3.55 + i * 0.02], [5.27, 1.5, -3.75]], 0.016, [0x4c1d18, 0.6], 6, 5);
  kit.box([5.27, 1.5, -3.75], [0.06, 0.05, 0.08], IRON);
  return [...kit.meshes(), ...porch()];
}

function pipes(kit: Kit): void {
  // Two along each long wall, one across, and one down to each radiator.
  for (const x of [-4.76, 4.76]) {
    for (const [y, r, paint] of [[3.2, 0.05, PIPE], [3.08, 0.028, RUST]] as const) {
      kit.rod([x, y, -8], [x, y, 8], r, paint, 8);
      for (const z of [-6.8, -3.7, 1.35, 4.6, 7.2]) kit.rod([x, y, z - 0.05], [x, y, z + 0.05], r * 1.45, paint, 8);
    }
    for (const z of [-7.4, -4.4, -1.3, 1.7, 5, 7.6]) kit.box([x + Math.sign(x) * 0.12, 3.16, z], [0.26, 0.03, 0.03], IRON);
  }
  kit.rod([-5, 3.27, -6.9], [5, 3.27, -6.9], 0.04, PIPE, 8);
  for (const [x, z] of [[-4.9, -3.22], [4.9, -0.2]] as const) {
    const to = x < 0 ? -3.05 : 0;
    kit.line([[x * 0.972, 3.08, z], [x, 2.98, z], [x, 2, z], [x, 0.75, z], [x, 0.6, z], [x, 0.55, (z + to) / 2]], 0.022, RUST, 6, 4);
    for (const y of [1.2, 2.2]) kit.box([x + Math.sign(x) * 0.05, y, z], [0.1, 0.03, 0.06], IRON);
  }
  // Mortuary and treatment room.
  kit.rod([5.2, 3.2, -3.35], [9, 3.2, -3.35], 0.05, PIPE, 8);
  kit.line([[8.88, 3.2, -3.35], [8.88, 3.1, -3.3], [8.88, 1.5, -3.3], [8.88, 0, -3.3]], 0.04, PIPE, 8, 3);
  kit.rod([-11, 3.16, 7.75], [-5.24, 3.16, 7.75], 0.04, PIPE, 8);
  kit.line([[-6.95, 0, 2.68], [-6.95, 1.6, 2.68], [-6.95, 3.36, 2.68]], 0.018, PIPE, 6, 2);
}

/** Frames round the doorways, on the faces that players see. */
function doorways(kit: Kit): void {
  const alongZ = (x: number, z: number, wide: number, top: number, paint: Paint): void => {
    for (const s of [-1, 1]) kit.box([x, top / 2 + 0.04, z + s * (wide / 2 + 0.05)], [0.045, top + 0.08, 0.1], paint);
    kit.box([x, top + 0.05, z], [0.05, 0.1, wide + 0.24], paint);
  };
  const alongX = (z: number, x: number, wide: number, top: number, paint: Paint): void => {
    for (const s of [-1, 1]) kit.box([x + s * (wide / 2 + 0.05), top / 2 + 0.04, z], [0.1, top + 0.08, 0.045], paint);
    kit.box([x, top + 0.05, z], [wide + 0.24, 0.1, 0.05], paint);
  };
  alongZ(-4.98, -5.9, 1.2, 2.4, TRIM);
  alongZ(-4.98, 3.65, 1.1, 2.4, TRIM);
  alongZ(4.98, 3.5, 1, 2.4, TRIM);
  alongZ(4.98, -5.5, 1.4, 2.5, TRIM);
  alongZ(5.255, 3.5, 1, 2.4, 'wood-dark');
  alongX(-7.98, 2.6, 1.2, 2.4, TRIM);
  alongX(-8.255, 2.6, 1.2, 2.4, CHAR);
  alongX(7.98, 0, 1.7, 2.5, TRIM);
}

/** Bars and a frame. `side` is the way it faces along x. signs.ts paints what is behind the glass. */
function window(kit: Kit, [x, y, z]: Vec3, side: 1 | -1, wide: number, tall: number): void {
  const bars = 5;
  for (let i = 0; i < bars; i++) kit.rod([x + side * 0.045, y - tall / 2, z + ((i + 0.5) / bars - 0.5) * wide], [x + side * 0.045, y + tall / 2, z + ((i + 0.5) / bars - 0.5) * wide], 0.013, IRON, 6);
  kit.box([x + side * 0.015, y, z], [0.03, 0.03, wide], TRIM);
  for (const s of [-1, 1]) {
    kit.box([x + side * 0.03, y + (s * (tall + 0.07)) / 2, z], [s < 0 ? 0.14 : 0.09, 0.07, wide + 0.18], TRIM);
    kit.box([x + side * 0.03, y, z + (s * (wide + 0.07)) / 2], [0.09, tall, 0.07], TRIM);
  }
}

function cage(kit: Kit, [x, y, z]: Vec3): void {
  kit.rod([x, TOP, z], [x, y + 0.09, z], 0.03, IRON, 8);
  kit.rod([x, y + 0.09, z], [x, y + 0.05, z], 0.1, IRON, 12, 0.1, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    kit.rod([x + c * 0.09, y + 0.05, z + s * 0.09], [x + c * 0.09, y - 0.05, z + s * 0.09], 0.005, IRON, 4);
    kit.rod([x + c * 0.09, y - 0.05, z + s * 0.09], [x, y - 0.1, z], 0.005, IRON, 4);
  }
}

function porch(): THREE.Object3D[] {
  const when = { showIf: 'open:exit' };
  const kit = new Kit();
  const roll = dice(43);
  // The lintel, a hood over the door with a lamp under it, and gravel.
  for (const s of [-1, 1]) {
    kit.box([s * 1, 1.3, 8.22], [0.14, 2.6, 0.06], TRIM);
    kit.rod([s * 1.1, 2.75, 8.22], [s * 1.1, 3.3, 9], 0.025, IRON, 6);
  }
  kit.box([0, 3.42, 8.75], [2.6, 0.06, 1.1], IRON, [0.12, 0, 0]);
  kit.rod([0, 3.4, 9.1], [0, 3.28, 9.1], 0.02, IRON, 6);
  for (let i = 0; i < 260; i++) kit.ball([roll(-2.15, 2.15), 0.004, roll(8.25, 10.65)], roll(0.01, 0.028), i % 3 ? [0x4c5254, 0.9] : [0x6a6d6b, 0.9], 4, [1.2, 0.6, 1]);
  // The washing is still out.
  const [y, z] = [2.15, 13.4];
  for (const x of [-3.6, 3.6]) kit.rod([x, -1, z], [x, y + 0.12, z], 0.05, CHAR, 6);
  kit.sag([-3.6, y, z], [3.6, y, z], 0.16, 0.01, [0x8a8f8c, 1]);
  const linen: Paint = [0xa9b3b4, 1];
  const gown: [number, number][] = [[-0.16, 0], [-0.42, -0.34], [-0.33, -0.42], [-0.19, -0.24], [-0.27, -1.05], [0.27, -1.05], [0.19, -0.24], [0.33, -0.42], [0.42, -0.34], [0.16, 0]];
  for (const [x, turn] of [[-1.9, 0.2], [0.35, -0.15], [2.5, 0.3]] as const) kit.flat(gown, [x, y - 0.13, z], [0.12, turn, 0], linen, true);
  kit.flat([[-0.5, 0], [-0.48, -1.05], [0.52, -1.1], [0.5, 0]], [-0.8, y - 0.13, z], [-0.1, 0.1, 0], linen, true);
  return [...kit.meshes(when), backdrop([0, 0, 8.4], 17, -5, 13, night, when)];
}

function night(g: CanvasRenderingContext2D, w: number, h: number): void {
  const roll = dice(63);
  const ground = h * 0.67;
  const sky = g.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#020407');
  sky.addColorStop(0.75, '#0f1d28');
  sky.addColorStop(1, '#2b2a2c');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(210,226,240,${roll(0.15, 0.8)})`;
    const s = roll(0.6, 1.7);
    g.fillRect(roll(0, w), roll(0, ground * 0.9), s, s);
  }
  const [mx, my] = [w * 0.44, h * 0.28];
  const halo = g.createRadialGradient(mx, my, 10, mx, my, 190);
  halo.addColorStop(0, 'rgba(200,220,230,0.5)');
  halo.addColorStop(1, 'rgba(100,130,150,0)');
  g.fillStyle = halo;
  g.fillRect(mx - 190, my - 190, 380, 380);
  g.fillStyle = '#dfe8ea';
  g.beginPath();
  g.arc(mx, my, 32, 0, Math.PI * 2);
  g.fill();
  // A wood without leaves, a wall, and the gate standing open.
  g.strokeStyle = g.fillStyle = '#06090c';
  const branch = (x: number, y: number, a: number, long: number): void => {
    if (long < 7) return;
    const [ex, ey] = [x + Math.cos(a) * long, y - Math.sin(a) * long];
    g.lineWidth = long * 0.11;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(ex, ey);
    g.stroke();
    branch(ex, ey, a + roll(0.15, 0.55), long * roll(0.62, 0.78));
    branch(ex, ey, a - roll(0.15, 0.55), long * roll(0.62, 0.78));
  };
  for (let x = 20; x < w; x += roll(50, 130)) if (Math.abs(x - w * 0.52) > 70) branch(x, ground + 10, 1.57 + roll(-0.12, 0.12), roll(22, 46));
  g.fillRect(0, ground - 16, w * 0.485, h);
  g.fillRect(w * 0.555, ground - 16, w, h);
  g.fillRect(0, ground, w, h);
  for (const x of [0.485, 0.55]) g.fillRect(w * x, ground - 42, 12, 60);
  for (let i = 0; i < 6; i++) g.fillRect(w * 0.492 + i * 5, ground - 34 + i, 1.6, 40);
}
