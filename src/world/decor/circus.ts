import * as THREE from 'three/webgpu';
import type { Vec3 } from '../../shared/layout.ts';
import { circus } from '../../shared/layouts/circus.ts';
import { backdrop, bulbs, bunting, dice, Kit, pendant, star, tentHeight, tentRoof, valance, type Paint, type Tent } from './kit.ts';

const RED: Paint = [0x8a1a1a, 0.95];
const CREAM: Paint = [0xd9c9a0, 0.95];
const BLUE: Paint = [0x24407c, 0.95];
const GOLD: Paint = [0xc08a2c, 0.5, 0.3];
const ROPE: Paint = [0xa58d62, 1];
const IRON: Paint = [0x2c2b2e, 0.5, 0.5];
const STEEL: Paint = [0xb4bac0, 0.3, 0.7];

/** The two poles that stand in the layout hold the roof up. */
const POLES: [[number, number], [number, number]] = [[-2.3, -1.4], [2.2, 2.3]];
const tent: Tent = { x: [-7.02, 7.02], z: [-6.02, 6.02], y: 5.08, ridge: POLES, peak: 7.1, sag: 0.16 };
const ring: Tent = { x: [-9.02, 9.02], z: [-24.02, -6.38], y: 6.98, ridge: [[0, -15.2], [0, -15.2]], peak: 9.6, sag: 0 };

export function circusDecor(): THREE.Object3D[] {
  return [...backstage(), ...bigTop(), ...caravan(), ...yard()];
}

function backstage(): THREE.Object3D[] {
  const kit = new Kit();
  const roll = dice(4);
  kit.add(tentRoof(tent, 1.25), 'canvas');
  valance(kit, [-6.98, 6.98], [-5.98, 5.98], 5.02, 0.34, 0.66, [RED, CREAM], GOLD);
  for (const [x, z] of POLES) {
    kit.box([x, 6.15, z], [0.18, 1.94, 0.18], 'pole');
    for (const y of [0.05, 1.9, 4.9]) kit.box([x, y, z], [0.23, y < 1 ? 0.1 : 0.07, 0.23], IRON);
    // A rope belayed to a cleat, with its tail hanging.
    kit.box([x, 1.32, z + 0.11], [0.05, 0.22, 0.05], IRON);
    kit.line([[x, 6.6, z + 0.12], [x + 0.02, 3.6, z + 0.125], [x, 1.4, z + 0.13], [x + 0.03, 1.24, z + 0.15], [x - 0.03, 1.36, z + 0.15], [x + 0.02, 1.22, z + 0.14], [x + 0.05, 0.75, z + 0.13]], 0.011, ROPE, 5, 4);
  }
  const top = (x: number, z: number): Vec3 => [x, 5.05, z];
  const lights = bulbs(
    kit,
    [
      [top(-2.3, -1.4), [-6.9, 4.65, -5.85], 0.35],
      [top(-2.3, -1.4), [-6.9, 4.65, 5.85], 0.5],
      [top(2.2, 2.3), [6.9, 4.65, 5.85], 0.35],
      [top(2.2, 2.3), [6.9, 4.65, -5.85], 0.5],
      [top(-2.3, -1.4), top(2.2, 2.3), 0.4],
      [[-6.9, 4.35, -5.9], [0, 4.35, -5.9], 0.25],
      [[0, 4.35, -5.9], [6.9, 4.35, -5.9], 0.25],
    ],
    0.5,
    [0xffb457, 0xffb457, 0xff7a4a, 0xffb457, 0xffd98a],
  );
  bunting(kit, [-6.9, 4.45, 0.4], [-2.3, 4.6, -1.4], 0.35, [RED, CREAM, BLUE, GOLD]);
  bunting(kit, [2.2, 4.6, 2.3], [6.9, 4.45, -1.6], 0.35, [RED, CREAM, BLUE, GOLD]);

  // A spare coil of rope, and the sandbags that hold the canvas down.
  for (let i = 0; i < 4; i++) kit.add(new THREE.TorusGeometry(0.2 - i * 0.012, 0.024, 5, 18).rotateX(Math.PI / 2).translate(5.1 + i * 0.012, 0.026 + i * 0.04, 5.72), ROPE);
  for (const [x, z, turn] of [[6.75, 3.7, 0.1], [6.75, 4.2, -0.1], [6.72, 3.95, 0.2], [-6.75, -4.45, 0], [5.35, -5.78, 1.5]] as const) {
    const y = x === 6.72 ? 0.27 : 0.09;
    kit.add(new THREE.SphereGeometry(0.1, 9, 6).scale(1.15, 0.9, 2.3).rotateY(turn).translate(x, y, z), [0x8b7650, 1]);
    kit.box([x, y + 0.02, z], [0.09, 0.03, 0.035], ROPE, [0, turn, 0]);
  }
  // Straw and what the lion left, under the wagon and out of it.
  straw(kit, roll, -5.9, 0.1, 1.15, 1.6, 170);
  straw(kit, roll, -4.6, 1.1, 0.5, 0.9, 40);
  confetti(kit, roll, -1.4, 3.6, 1.9, 60);
  confetti(kit, roll, 3.4, 3, 1.2, 60);
  confetti(kit, roll, 0, -4.8, 1.3, 40);

  const laces = new Kit();
  const holes = Array.from({ length: 10 }, (_, i): Vec3 => [i % 2 ? 0.13 : -0.13, 0.25 + i * 0.23, 6.015]);
  for (let i = 1; i < holes.length; i++) laces.rod(holes[i - 1]!, holes[i]!, 0.018, ROPE);
  for (const [x, y, z] of holes) laces.add(new THREE.TorusGeometry(0.03, 0.009, 5, 10).translate(x, y, z), GOLD);
  laces.line([[0.13, 2.32, 6.01], [0.2, 2.1, 5.98], [0.17, 1.85, 5.99]], 0.014, ROPE);

  for (const { at, bulb } of circus.lamps) {
    if (bulb && at[2] > -6 && at[1] > 2) pendant(kit, at, tentHeight(tent, at[0], at[2]), 0.17, [0x7a1f1a, 0.4], [0xe9d9ae, 0.6]);
  }
  // Madame Zora's skirts and a shawl over the back of her seat. From the side nobody may see what she sits on.
  const skirts = new Kit();
  skirts.add(new THREE.CylinderGeometry(0.27, 0.46, 0.6, 18, 3, true).scale(1, 1, 1.12).translate(-4.6, 0.3, 4.68), [0x3a1457, 0.95]);
  skirts.add(new THREE.CylinderGeometry(0.462, 0.47, 0.05, 18, 1, true).scale(1, 1, 1.12).translate(-4.6, 0.03, 4.68), [0xb8862b, 0.5, 0.4]);
  skirts.add(new THREE.SphereGeometry(0.29, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 1.12).translate(-4.6, 0.6, 4.68), [0x3a1457, 0.95]);
  skirts.box([-4.6, 0.55, 5.06], [0.62, 1.1, 0.07], [0x24103a, 0.95], [-0.06, 0, 0]);
  return [...kit.meshes(), lights, ...laces.meshes({ hideIf: 'open:exit' }), ...skirts.meshes({ hideIf: 'zora-unveiled' })];
}

function straw(kit: Kit, roll: ReturnType<typeof dice>, x: number, z: number, wide: number, deep: number, count: number): void {
  const colours: Paint[] = [[0xc9a558, 1], [0xa9853c, 1], [0xe0c47e, 1]];
  for (let i = 0; i < count; i++) {
    const long = roll(0.08, 0.2);
    kit.flat([[-long, -0.004], [long, -0.003], [long, 0.004], [-long, 0.004]], [x + roll(-wide, wide), roll(0.008, 0.035), z + roll(-deep, deep)], [-Math.PI / 2 + roll(-0.15, 0.15), roll(0, 6.28), 0], colours[i % 3]!);
  }
}

function confetti(kit: Kit, roll: ReturnType<typeof dice>, x: number, z: number, radius: number, count: number): void {
  const colours: Paint[] = [0xb3302a, 0xd9b04a, 0x3a6ea8, 0xe6dcc0, 0x3f8a5c];
  for (let i = 0; i < count; i++) {
    const [a, r] = [roll(0, 6.28), Math.sqrt(roll()) * radius];
    const s = roll(0.007, 0.014);
    kit.flat([[-s, -s], [s, -s], [s, s], [-s, s]], [x + Math.cos(a) * r, 0.013, z + Math.sin(a) * r], [-Math.PI / 2 + roll(-0.3, 0.3), roll(0, 3), 0], colours[i % 5]!);
  }
}

function bigTop(): THREE.Object3D[] {
  const kit = new Kit();
  const roll = dice(9);
  kit.add(tentRoof(ring, 2.4), 'tent-dark');
  valance(kit, [-8.98, 8.98], [-23.98, -6.42], 6.95, 0.42, 0.9, [RED, BLUE], GOLD);
  const roof = (x: number, z: number): Vec3 => [x, tentHeight(ring, x, z), z];

  // The crown ring where the cloth is gathered, and the poles along the walls.
  kit.add(new THREE.TorusGeometry(0.42, 0.045, 6, 20).rotateX(Math.PI / 2).translate(0, 9.3, -15.2), IRON);
  for (const x of [-8.96, 8.96]) for (const z of [-23.9, -20.6, -16.6, -13.2, -8.4]) kit.box([x, 3.5, z], [0.1, 7, 0.14], 'pole');
  for (const z of [-23.96]) for (const x of [-5.4, 5.4]) kit.box([x, 3.5, z], [0.14, 7, 0.1], 'pole');

  // What hangs from the roof goes all the way up to it.
  for (const x of [-2.9, -2.3, 2.3, 2.9]) kit.rod([x, 7.68, -13], roof(x, -13), 0.013, ROPE, 5);
  for (const z of [-15.8, -14.2]) kit.rod([0, 7.9, z], roof(0, z), 0.014, ROPE, 5);
  kit.rod([-3.1, 8.1, -18.1], roof(-3.1, -18.1), 0.02, ROPE, 5);
  // A cut end is a frayed end.
  for (let i = 0; i < 7; i++) kit.rod([-3.1, 1.02, -18.1], [-3.1 + Math.cos(i * 0.9) * 0.035, 0.93, -18.1 + Math.sin(i * 0.9) * 0.035], 0.005, ROPE, 3);

  // The wire: a steel cable, shackled to both platforms and stayed to the ground outside them.
  const wire = { y: 3.185, z: -15 };
  kit.rod([-7.2, wire.y, wire.z], [7.2, wire.y, wire.z], 0.022, STEEL, 8);
  for (const s of [-1, 1]) {
    kit.rod([s * 5.88, wire.y, wire.z], [s * 5.6, wire.y, wire.z], 0.04, IRON, 8, 0.03, false);
    kit.rod([s * 7.28, 3.15, wire.z], [s * 8.94, 0.5, wire.z], 0.011, STEEL, 5);
    for (const d of [-0.62, 0.62]) {
      kit.rod([s * 7.22, 3.1, wire.z + d], [s * 8.94, 0.9, wire.z + d * 2.2], 0.009, STEEL, 5);
      // Crossed bracing between the legs.
      kit.rod([s * 5.98, 1.5, wire.z + d], [s * 7.22, 3, wire.z + d], 0.008, STEEL, 4);
      kit.rod([s * 7.22, 1.5, wire.z + d], [s * 5.98, 3, wire.z + d], 0.008, STEEL, 4);
    }
    kit.box([s * 8.94, 0.55, wire.z], [0.06, 0.2, 0.2], IRON);
  }

  const flags: Paint[] = [RED, CREAM, BLUE, GOLD];
  bunting(kit, [-8.9, 6.4, -9.4], [8.9, 6.4, -9.4], 0.8, flags, 0.5);
  bunting(kit, [-8.9, 6.4, -20.4], [8.9, 6.4, -20.4], 0.8, flags, 0.5);
  sunburst(kit, [0, 2.1, -23.96], 3.7);

  // A painted frame round the way back to the tent.
  for (const x of [-1.12, 1.12]) {
    kit.box([x, 1.36, -6.45], [0.22, 2.72, 0.1], RED);
    kit.box([x, 1.36, -6.505], [0.09, 2.5, 0.02], GOLD);
    kit.ball([x, 2.84, -6.47], 0.13, GOLD, 10);
  }
  kit.box([0, 2.7, -6.45], [2.46, 0.2, 0.1], RED);

  confetti(kit, roll, 0, -15, 4.6, 130);
  confetti(kit, roll, 0, -8.6, 2.4, 60);
  straw(kit, roll, -7.7, -22.8, 1.1, 0.7, 70);
  straw(kit, roll, -4.9, -8.7, 0.8, 0.6, 25);
  // Shavings swept up against the walls.
  for (const [x, z, r] of [[-8.6, -13, 0.6], [8.6, -13.6, 0.7], [-6, -23.7, 0.5], [5.2, -23.7, 0.8], [8.5, -9, 0.6], [-8.4, -7, 0.7], [6.2, -6.75, 0.4]] as const) {
    const heap = new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.16, 0.8);
    kit.add(heap.translate(x, -0.01, z), 'sawdust');
  }

  for (const { at, bulb } of circus.lamps) {
    if (!bulb || at[2] > -6.4 || at[1] < 2) continue;
    const spot = at[1] > 6;
    pendant(kit, at, tentHeight(ring, at[0], at[2]), spot ? 0.24 : 0.17, spot ? IRON : [0x7a1f1a, 0.4], [spot ? 0x4a4236 : 0xe9d9ae, 0.6]);
  }
  return kit.meshes();
}

/** Painted rays and stars on the wall behind the organ. */
function sunburst(kit: Kit, [x, y, z]: Vec3, radius: number): void {
  const rays = 28;
  const base = -0.12 * Math.PI;
  const span = 1.24 * Math.PI;
  for (let i = 0; i < rays; i++) {
    const [a, b] = [base + (span * i) / rays, base + (span * (i + 1)) / rays];
    kit.flat([[0, 0], [Math.cos(a) * radius, Math.sin(a) * radius], [Math.cos(b) * radius, Math.sin(b) * radius]], [x, y, z], [0, 0, 0], i % 2 ? [0xc9ab66, 0.9] : [0x7c1a1c, 0.9]);
    const scallop = Array.from({ length: 7 }, (_, k): [number, number] => {
      const c = a + ((b - a) * k) / 6;
      const r = radius + 0.02 + Math.sin((k / 6) * Math.PI) * 0.16;
      return [Math.cos(c) * r, Math.sin(c) * r];
    });
    const inner = Array.from({ length: 7 }, (_, k): [number, number] => {
      const c = b + ((a - b) * k) / 6;
      return [Math.cos(c) * (radius - 0.09), Math.sin(c) * (radius - 0.09)];
    });
    kit.flat([...scallop, ...inner], [x, y, z + 0.012], [0, 0, 0], GOLD);
  }
  for (let i = 0; i < 9; i++) {
    const a = base + (span * (i + 0.5)) / 9;
    kit.flat(star(i === 4 ? 0.42 : 0.27), [x + Math.cos(a) * radius * 0.82, y + Math.sin(a) * radius * 0.82, z + 0.02], [0, 0, 0], i === 4 ? CREAM : BLUE);
  }
}

function caravan(): THREE.Object3D[] {
  const kit = new Kit();
  // A bowed roof on ribs, as they build them.
  const curve = (z: number): number => 2.02 + 0.265 * (1 - (z / 1.6) ** 2);
  const vault = new THREE.PlaneGeometry(4.5, 3.2, 1, 12).rotateX(Math.PI / 2).translate(-9.65, 0, 0);
  const position = vault.getAttribute('position');
  for (let i = 0; i < position.count; i++) position.setY(i, curve(position.getZ(i)));
  vault.computeVertexNormals();
  kit.add(vault, 'caravan-wall');
  const GREEN: Paint = [0x1d4a37, 0.45];
  for (const x of [-11.84, -10.7, -9.95, -8.7, -7.47]) {
    for (let i = 0; i < 8; i++) {
      const [a, b] = [-1.6 + i * 0.4, -1.2 + i * 0.4];
      kit.rod([x, curve(a) - 0.012, a], [x, curve(b) - 0.012, b], 0.022, GREEN, 5);
    }
  }
  for (const z of [-1.585, 1.585]) kit.box([-9.65, 2, z], [4.5, 0.07, 0.04], GOLD);
  kit.rod([-9.45, 2.12, -1.41], [-9.45, 2.03, -1.41], 0.1, IRON, 10, 0.12, false);

  // The window over the bunk and its lace-trimmed curtains. signs.ts paints the night in the glass.
  const [wx, wy, wz] = [-10.95, 1.5, -1.58];
  for (const y of [-0.27, 0.27]) kit.box([wx, wy + y, wz], [0.88, 0.05, 0.06], GOLD);
  for (const x of [-0.42, 0, 0.42]) kit.box([wx + x, wy, wz], [x ? 0.05 : 0.025, 0.54, 0.055], GOLD);
  kit.rod([wx - 0.6, wy + 0.36, wz + 0.07], [wx + 0.6, wy + 0.36, wz + 0.07], 0.012, GOLD, 6);
  for (const s of [-1, 1]) {
    kit.ball([wx + s * 0.61, wy + 0.36, wz + 0.07], 0.024, GOLD, 8);
    for (let i = 0; i < 6; i++) {
      const x = wx + s * (0.54 - i * 0.048);
      kit.rod([x, wy + 0.35, wz + 0.07], [x + s * i * 0.012, wy - 0.36, wz + 0.07], 0.027, i % 2 ? [0x7d1719, 1] : [0x93201f, 1], 6);
    }
    kit.box([wx + s * 0.44, wy - 0.12, wz + 0.075], [0.26, 0.03, 0.075], GOLD);
  }

  // Bills on a spike, on the corner of the crate. Most of them are final.
  const [sx, sy, sz] = [-11.08, 0.5, 1.32];
  const roll = dice(2);
  kit.rod([sx, sy, sz], [sx, sy + 0.02, sz], 0.05, 'wood-dark', 10, 0.045, false);
  kit.rod([sx, sy + 0.02, sz], [sx, sy + 0.2, sz], 0.003, STEEL, 4, 0.001);
  for (let i = 0; i < 9; i++) kit.box([sx + roll(-0.012, 0.012), sy + 0.03 + i * 0.012, sz + roll(-0.012, 0.012)], [0.11, 0.002, 0.15], i % 3 ? CREAM : [0xd9b0a0, 0.95], [roll(-0.06, 0.06), roll(-0.7, 0.7), roll(-0.06, 0.06)]);

  // A shelf of cups he gave himself.
  kit.box([-8.2, 1.42, 1.52], [0.8, 0.03, 0.15], 'wood-dark');
  for (const [x, size] of [[-8.48, 0.8], [-8.27, 1.15], [-8.04, 0.7], [-7.9, 0.9]] as const) {
    const y = 1.435;
    kit.rod([x, y, 1.52], [x, y + 0.03 * size, 1.52], 0.035 * size, 'wood-dark', 8, 0.03 * size, false);
    kit.rod([x, y + 0.03 * size, 1.52], [x, y + 0.07 * size, 1.52], 0.008, GOLD, 6);
    kit.rod([x, y + 0.07 * size, 1.52], [x, y + 0.16 * size, 1.52], 0.02 * size, GOLD, 10, 0.045 * size, false);
    for (const s of [-1, 1]) kit.add(new THREE.TorusGeometry(0.022 * size, 0.004, 4, 8).translate(x + s * 0.045 * size, y + 0.12 * size, 1.52), GOLD);
  }
  return kit.meshes();
}

function yard(): THREE.Object3D[] {
  const when = { showIf: 'open:exit' };
  const kit = new Kit();
  const roll = dice(31);
  // Guy ropes, down to their pegs just inside the fence.
  for (const s of [-1, 1]) {
    for (const [x, z] of [[1.7, 7.3], [2.75, 8.6]] as const) {
      kit.rod([s * x * 1.03, 4.6, 6.22], [s * 2.82, 0.12, z], 0.014, ROPE, 5);
      kit.rod([s * 2.86, 0, z + 0.05], [s * 2.8, 0.2, z - 0.03], 0.022, 'wood-dark', 6);
    }
  }
  for (let i = 0; i < 70; i++) {
    const [x, z] = [roll(-2.9, 2.9), roll(6.4, 10)];
    if (i % 2) kit.ball([x, 0.005, z], roll(0.012, 0.035), [0x5a5a5c, 0.9], 5, [1, 0.6, 1.2]);
    else if (Math.abs(x) > 1.2) {
      for (let k = 0; k < 4; k++) kit.flat([[-0.008, 0], [0.008, 0], [roll(-0.05, 0.05), roll(0.06, 0.16)]], [x + roll(-0.05, 0.05), 0, z + roll(-0.05, 0.05)], [0, roll(0, 6), 0], [0x37432a, 1], true);
    }
  }
  bunting(kit, [-2.9, 3.4, 6.3], [2.9, 3.4, 6.3], 0.35, [RED, CREAM, BLUE, GOLD], 0.36);
  // A lane leads away over the field to somebody else's lantern.
  const [px, pz] = [-1.6, 13.4];
  kit.box([px, 1.1, pz], [0.09, 2.2, 0.09], 'wood-dark');
  kit.box([px + 0.2, 2.1, pz], [0.45, 0.05, 0.05], 'wood-dark');
  kit.box([px + 0.38, 1.9, pz], [0.12, 0.2, 0.12], IRON);
  return [...kit.meshes(when), backdrop([0, 0, 6.3], 17, -5, 13, night, when)];
}

function night(g: CanvasRenderingContext2D, w: number, h: number): void {
  const roll = dice(77);
  const ground = h * 0.66;
  const sky = g.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#05060f');
  sky.addColorStop(0.7, '#131a35');
  sky.addColorStop(1, '#33304c');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(${i % 5 ? '225,232,255' : '255,225,180'},${roll(0.25, 0.95)})`;
    const s = roll(0.6, 1.9);
    g.fillRect(roll(0, w), roll(0, ground * 0.95), s, s);
  }
  // The moon, big and low over the hill.
  const [mx, my] = [w * 0.56, h * 0.3];
  const halo = g.createRadialGradient(mx, my, 20, mx, my, 210);
  halo.addColorStop(0, 'rgba(230,225,200,0.5)');
  halo.addColorStop(1, 'rgba(120,130,190,0)');
  g.fillStyle = halo;
  g.fillRect(mx - 210, my - 210, 420, 420);
  g.fillStyle = '#f4ecd0';
  g.beginPath();
  g.arc(mx, my, 40, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(190,180,150,0.4)';
  for (const [x, y, r] of [[-12, -8, 9], [10, 6, 12], [-6, 16, 6], [16, -14, 5]] as const) {
    g.beginPath();
    g.arc(mx + x, my + y, r, 0, Math.PI * 2);
    g.fill();
  }
  hills(g, w, h, ground - 26, 26, '#121426', 0.004);
  // The village, with one church clock, and a lamp on the road.
  g.fillStyle = '#0b0c18';
  for (let x = w * 0.34; x < w * 0.44; x += 24) g.fillRect(x, ground - 34 - roll(0, 14), 20, 50);
  g.fillRect(w * 0.39, ground - 84, 16, 80);
  g.beginPath();
  g.moveTo(w * 0.39 - 3, ground - 84);
  g.lineTo(w * 0.39 + 8, ground - 124);
  g.lineTo(w * 0.39 + 19, ground - 84);
  g.fill();
  g.fillStyle = '#f0c060';
  for (let i = 0; i < 9; i++) g.fillRect(w * 0.345 + i * 21, ground - 24 - roll(0, 10), 3, 4);
  hills(g, w, h, ground, 16, '#0a0b12', 0.007);
  for (const [x, y, r] of [[0.475, 14, 24], [0.62, 6, 10]] as const) {
    const glow = g.createRadialGradient(w * x, ground - y, 1, w * x, ground - y, r);
    glow.addColorStop(0, '#ffe2a0');
    glow.addColorStop(0.2, 'rgba(255,170,70,0.8)');
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = glow;
    g.fillRect(w * x - r, ground - y - r, r * 2, r * 2);
  }
}

function hills(g: CanvasRenderingContext2D, w: number, h: number, y: number, rise: number, colour: string, wave: number): void {
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) g.lineTo(x, y - Math.sin(x * wave) * rise - Math.sin(x * wave * 2.7 + 1) * rise * 0.4);
  g.lineTo(w, h);
  g.fill();
}
