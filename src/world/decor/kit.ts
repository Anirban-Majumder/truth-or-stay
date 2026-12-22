import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../shared/layout.ts';
import { boxUV, namedMaterial } from '../materials.ts';
import { flatten } from '../plain.ts';

/** A flat colour (with an optional roughness and metalness), or the name of a textured material. */
export type Paint = number | [colour: number, rough: number, metal?: number] | string;
export type When = { showIf?: string; hideIf?: string };

/** The same "random" numbers on every machine and every visit. */
export function dice(seed: number): (from?: number, to?: number) => number {
  let state = seed;
  return (from = 0, to = 1) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (to - from);
  };
}

let plain: THREE.Material | null = null;
/** The material that every flat colour in the game shares, so that decor joins the props it stands next to. */
function plainMaterial(): THREE.Material {
  if (plain) return plain;
  const probe = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  flatten(probe);
  return (plain = probe.material);
}

/** Collects small shapes for one part of a room and hands them over as one mesh for each material. */
export class Kit {
  private groups = new Map<string, THREE.BufferGeometry[]>();

  /** `geometry` is already where it belongs. */
  add(geometry: THREE.BufferGeometry, paint: Paint): this {
    const key = typeof paint === 'string' ? paint : '';
    if (key) {
      boxUV(geometry, key, new THREE.Vector3());
      geometry.deleteAttribute('color');
    } else {
      const [hex, rough = 0.8, metal = 0] = typeof paint === 'number' ? [paint] : (paint as [number, number, number?]);
      const { r, g, b } = new THREE.Color(hex);
      const count = geometry.getAttribute('position').count;
      geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => [r, g, b][i % 3]!), 3));
      geometry.setAttribute('finish', new THREE.BufferAttribute(new Float32Array(count * 2).map((_, i) => (i % 2 ? metal : rough)), 2));
      geometry.deleteAttribute('uv');
    }
    const group = this.groups.get(key);
    if (group) group.push(geometry);
    else this.groups.set(key, [geometry]);
    return this;
  }

  box(at: Vec3, size: Vec3, paint: Paint, turn: Vec3 = [0, 0, 0]): this {
    return this.add(place(new THREE.BoxGeometry(...size), at, turn), paint);
  }

  /** A rod, or a cone when `end` differs from `radius`. */
  rod(a: Vec3, b: Vec3, radius: number, paint: Paint, sides = 6, end = radius, open = true): this {
    const from = new THREE.Vector3(...a);
    const along = new THREE.Vector3(...b).sub(from);
    const geometry = new THREE.CylinderGeometry(end, radius, along.length(), sides, 1, open);
    const matrix = new THREE.Matrix4().compose(
      from.addScaledVector(along, 0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    return this.add(geometry.applyMatrix4(matrix), paint);
  }

  /** A rope or cable through all the points. */
  line(points: Vec3[], radius: number, paint: Paint, sides = 5, steps = 6): this {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(curve, (points.length - 1) * steps, radius, sides), paint);
  }

  /** A rope sagging between two points. */
  sag(a: Vec3, b: Vec3, drop: number, radius: number, paint: Paint, steps = 10): this {
    const points = Array.from({ length: steps + 1 }, (_, i) => along(a, b, i / steps, drop));
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(curve, steps, radius, 4), paint);
  }

  /** A flat outline (counter-clockwise from the side that shows), placed and turned. */
  flat(outline: [number, number][], at: Vec3, turn: Vec3, paint: Paint, bothSides = false): this {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const front = new THREE.ShapeGeometry(shape);
    this.add(place(front, at, turn), paint);
    if (!bothSides) return this;
    const back = new THREE.ShapeGeometry(shape);
    const index = back.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 1));
      index.setX(i + 1, a);
    }
    const normal = back.getAttribute('normal');
    for (let i = 0; i < normal.count; i++) normal.setZ(i, -1);
    return this.add(place(back, at, turn), paint);
  }

  /** Something small and round. */
  ball(at: Vec3, radius: number, paint: Paint, detail = 8, stretch: Vec3 = [1, 1, 1]): this {
    const geometry = new THREE.SphereGeometry(radius, detail, Math.max(3, detail - 2)).scale(...stretch);
    return this.add(geometry.translate(...at), paint);
  }

  meshes(when: When = {}): THREE.Mesh[] {
    return [...this.groups].map(([name, geometries]) => {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), name ? namedMaterial(name)! : plainMaterial());
      mesh.receiveShadow = true;
      Object.assign(mesh.userData, when);
      return mesh;
    });
  }
}

export function place(geometry: THREE.BufferGeometry, at: Vec3, turn: Vec3 = [0, 0, 0]): THREE.BufferGeometry {
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn, 'YXZ')).setPosition(...at);
  return geometry.applyMatrix4(matrix);
}

/** A point on a hanging line, `t` from 0 to 1. */
export const along = (a: Vec3, b: Vec3, t: number, drop = 0): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * drop,
  a[2] + (b[2] - a[2]) * t,
];

export const star = (radius: number, points = 5, inner = 0.42): [number, number][] =>
  Array.from({ length: points * 2 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 ? radius * inner : radius;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });

export type Tent = { x: [number, number]; z: [number, number]; y: number; ridge: [[number, number], [number, number]]; peak: number; sag: number };

/** Height of a tent's cloth over a point on the floor. */
export function tentHeight(tent: Tent, x: number, z: number): number {
  const [tx, tz] = nearest(tent.ridge, x, z);
  const [dx, dz] = [x - tx, z - tz];
  const out = Math.max(dx > 0 ? dx / (tent.x[1] - tx) : dx / (tent.x[0] - tx), dz > 0 ? dz / (tent.z[1] - tz) : dz / (tent.z[0] - tz), 0);
  return tent.peak + (tent.y - tent.peak) * out - Math.sin(Math.PI * Math.min(1, out)) * tent.sag;
}

function nearest([a, b]: Tent['ridge'], x: number, z: number): [number, number] {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const long = dx * dx + dz * dz;
  const t = long ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / long)) : 0;
  return [a[0] + dx * t, a[1] + dz * t];
}

/** The inside of a tent roof: cloth from the top of the walls up to a ridge, its strips narrowing on the way. `across` is the width of one repeat of the cloth. */
export function tentRoof(tent: Tent, across: number): THREE.BufferGeometry {
  const { x: [x0, x1], z: [z0, z1] } = tent;
  const corners: [number, number][] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
  const around: [number, number, number][] = [];
  let length = 0;
  for (let c = 0; c < 4; c++) {
    const [[ax, az], [bx, bz]] = [corners[c]!, corners[c + 1]!];
    const side = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(side / 0.6);
    for (let i = c ? 1 : 0; i <= steps; i++) around.push([ax + ((bx - ax) * i) / steps, az + ((bz - az) * i) / steps, length + (side * i) / steps]);
    length += side;
  }
  const fit = (Math.round(length / across) * across) / length;
  const rows = 6;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  around.forEach(([px, pz, s], i) => {
    const [tx, tz] = nearest(tent.ridge, px, pz);
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const [x, z] = [px + (tx - px) * t, pz + (tz - pz) * t];
      position.push(x, tent.y + (tent.peak - tent.y) * t - Math.sin(Math.PI * t) * tent.sag, z);
      uv.push(s * fit, tent.y + Math.hypot(px - tx, pz - tz) * t);
      if (i && r) {
        const a = i * (rows + 1) + r;
        const b = a - rows - 1;
        index.push(a, b, a - 1, b, b - 1, a - 1);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A scalloped trim round the inside of four walls, hanging down from `y`. */
export function valance(kit: Kit, x: [number, number], z: [number, number], y: number, deep: number, step: number, cloth: [Paint, Paint], gilt: Paint): void {
  const sides: [Vec3, number, number][] = [
    [[(x[0] + x[1]) / 2, y, z[0]], 0, x[1] - x[0]],
    [[(x[0] + x[1]) / 2, y, z[1]], Math.PI, x[1] - x[0]],
    [[x[0], y, (z[0] + z[1]) / 2], Math.PI / 2, z[1] - z[0]],
    [[x[1], y, (z[0] + z[1]) / 2], -Math.PI / 2, z[1] - z[0]],
  ];
  sides.forEach(([[cx, cy, cz], turn, length], s) => {
    const count = Math.round(length / step);
    const w = length / count;
    const [dx, dz] = [Math.cos(turn), -Math.sin(turn)];
    for (let i = 0; i < count; i++) {
      const off = (i + 0.5) * w - length / 2;
      const at: Vec3 = [cx + dx * off, cy, cz + dz * off];
      const curve = (grow: number): [number, number][] =>
        Array.from({ length: 9 }, (_, k) => [Math.cos(Math.PI + (k * Math.PI) / 8) * (w / 2), Math.sin(Math.PI + (k * Math.PI) / 8) * (w * 0.42 + grow) - deep]);
      const [nx, nz] = [Math.sin(turn) * 0.006, Math.cos(turn) * 0.006];
      kit.flat([...curve(0), [w / 2, 0], [-w / 2, 0]], [at[0] + nx, cy, at[2] + nz], [0, turn, 0], cloth[(i + s) % 2]!);
      kit.flat([...curve(0.035), [w / 2, -deep], [-w / 2, -deep]], at, [0, turn, 0], gilt);
    }
    kit.box([cx, cy - 0.03, cz], [length, 0.07, 0.05], gilt, [0, turn, 0]);
  });
}

/** Little flags on a line. */
export function bunting(kit: Kit, a: Vec3, b: Vec3, drop: number, colours: Paint[], step = 0.42): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const count = Math.floor(long / step);
  const turn = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  kit.sag(a, b, drop, 0.007, 0x8a7550);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    kit.flat([[-0.13, 0], [0, -0.32], [0.13, 0]], along(a, b, t, drop), [((i * 37) % 7) * 0.05 - 0.15, turn, 0], colours[i % colours.length]!, true);
  }
}

/** Strings of glowing bulbs. All of them are one draw. */
export function bulbs(kit: Kit, lines: [Vec3, Vec3, number][], step: number, colours: number[]): THREE.InstancedMesh {
  const spots: Vec3[] = [];
  for (const [a, b, drop] of lines) {
    kit.sag(a, b, drop, 0.008, 0x1a1512, 14);
    const count = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / step);
    for (let i = 0; i < count; i++) spots.push(along(a, b, (i + 0.5) / count, drop));
  }
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 8, 6), new THREE.MeshBasicMaterial(), spots.length);
  const matrix = new THREE.Matrix4();
  spots.forEach(([x, y, z], i) => {
    kit.rod([x, y + 0.005, z], [x, y - 0.045, z], 0.016, 0x1a1512, 5);
    mesh.setMatrixAt(i, matrix.makeTranslation(x, y - 0.075, z));
    mesh.setColorAt(i, new THREE.Color(colours[i % colours.length]).multiplyScalar(2.2));
  });
  return mesh;
}

/** A painted night behind everything: the inside of part of a cylinder, open to the north. */
export function backdrop(centre: Vec3, radius: number, low: number, high: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, when: When): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 640;
  paint(canvas.getContext('2d')!, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // Seen from inside, a cylinder's picture is the wrong way round.
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = -1;
  const geometry = new THREE.CylinderGeometry(radius, radius, high - low, 40, 1, true, -Math.PI * 0.55, Math.PI * 1.1);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false }));
  mesh.position.set(centre[0], (low + high) / 2, centre[2]);
  Object.assign(mesh.userData, when);
  return mesh;
}

/** A lampshade like a wide bell, with an inside. `at` is the bulb; `cord` is where its flex meets the roof. */
export function pendant(kit: Kit, at: Vec3, cord: number, radius: number, outside: Paint, inside: Paint): void {
  const [x, y, z] = at;
  const outer = [[radius, 0], [radius * 0.72, 0.07], [radius * 0.25, 0.12], [0.03, 0.16]] as const;
  const shell = (points: readonly (readonly [number, number])[], paint: Paint): void => {
    kit.add(new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), 14).translate(x, y - 0.02, z), paint);
  };
  shell(outer, outside);
  shell([...outer].reverse().map(([r, h]) => [r * 0.97, h - 0.006] as const), inside);
  kit.rod([x, y + 0.12, z], [x, cord, z], 0.007, 0x14110f, 4);
}
