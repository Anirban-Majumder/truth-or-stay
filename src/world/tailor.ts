import * as THREE from 'three/webgpu';

/** How a part is painted, on top of its colour. The numbers go to the shader in `people.ts`. */
export const PATTERN = {
  plain: 0, stripes: 1, leopard: 2, diamonds: 3, dots: 4, bands: 5, metal: 6, eyes: 7, skin: 8, greasepaint: 9, gloss: 10, silk: 11, dyed: 12, lens: 13, lamp: 14,
} as const;
export type Pattern = keyof typeof PATTERN;
export type Paint = number | [colour: number, pattern: Pattern];
export type Point = [number, number, number];

/** Something worn. `bone` may also be `cloth` (follows the legs) or `arm` (bends at the elbow). */
export type Piece = { geometry: THREE.BufferGeometry; paint: Paint; bone: string };
type Place = { at?: Point; turn?: Point; scale?: Point; bone?: string };

const vector = (p: Point): THREE.Vector3 => new THREE.Vector3(...p);

export function piece(geometry: THREE.BufferGeometry, paint: Paint, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], bone = 'Head' }: Place = {}): Piece {
  geometry.applyMatrix4(new THREE.Matrix4().compose(vector(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), vector(scale)));
  return { geometry, paint, bone };
}

export const ball = (r: number, detail = 14): THREE.BufferGeometry => new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7));

export const tube = (points: Point[], radius: number, segments = 14): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(vector)), segments, radius, 6);

/** A lock of hair: a tube that ends in a point. */
export function curl(points: Point[], radius: number, paint: Paint, bone = 'Head'): Piece {
  const curve = new THREE.CatmullRomCurve3(points.map(vector));
  const [along, about] = [9, 6];
  const geometry = new THREE.TubeGeometry(curve, along, radius, about);
  const position = geometry.getAttribute('position');
  const [point, centre] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i <= along; i++) {
    curve.getPointAt(i / along, centre);
    const thin = 1 - (i / along) ** 2 * 0.92;
    for (let k = 0; k <= about; k++) {
      const n = i * (about + 1) + k;
      point.fromBufferAttribute(position, n).sub(centre).multiplyScalar(thin).add(centre);
      position.setXYZ(n, point.x, point.y, point.z);
    }
  }
  geometry.computeVertexNormals();
  return { geometry, paint, bone };
}

/** Eyebrows: `tilt` above zero looks worried, below zero angry. */
export const brows = (colour: number, height: number, tilt: number, thick: number): Piece[] =>
  [-1, 1].map((side) => piece(new THREE.CapsuleGeometry(thick, 0.026, 4, 8), colour, { at: [side * 0.04, height, 0.153], turn: [0, side * 0.38, Math.PI / 2 - side * tilt] }));

type Cloth = {
  /** From the top down: height, half width, half depth. */
  rows: Point[];
  /** Where its middle is, forward. */
  z: number;
  paint: Paint;
  bone?: string;
  /** How many folds, and how deep they are at the hem, as a part of the radius. */
  pleats?: number;
  deep?: number;
  segments: number;
  /** Half the gap in front at the top, in radians, and how much wider it gets. Below zero, only the front is there. */
  open?: number;
  slant?: number;
  /** Folds as deep at the top as at the hem, from 0 to 1. */
  amplitude?: number;
  /** Folds that also go up and down, for a ruff. */
  lift?: number;
};

/** A skirt, coat, cape or collar: cloth hung around the body in folds. */
export function cloth({ rows, z, paint, bone = 'cloth', pleats = 0, deep = 0, segments, open = 0, slant = 0, amplitude = 0, lift = 0 }: Cloth): Piece {
  const curve = new THREE.CatmullRomCurve3(rows.map(([y, rx, rz]) => new THREE.Vector3(rx, y, rz)));
  const down = Math.max(2, (rows.length - 1) * 3);
  const closed = !open && !slant;
  const positions: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= down; j++) {
    const t = j / down;
    const { x: rx, y, z: rz } = curve.getPoint(t);
    const gap = open < 0 ? Math.PI + open - slant * t : open + slant * t;
    for (let i = 0; i <= segments; i++) {
      const s = i / segments;
      // Around the back from one edge of the gap to the other; a front piece the short way round.
      const a = open < 0 ? (s * 2 - 1) * (Math.PI - gap) : gap + s * (Math.PI * 2 - gap * 2) + (closed ? Math.PI : 0);
      const fold = Math.sin(a * pleats + Math.sin(a * 3 + 1) * 0.9) * 0.7 + Math.sin(a * Math.ceil(pleats / 2) + 2) * 0.3;
      const depth = deep * Math.max(amplitude, t ** 0.8);
      const r = 1 + fold * depth;
      positions.push(Math.sin(a) * rx * r, y + fold * lift * t, z + Math.cos(a) * rz * r);
    }
  }
  const row = segments + 1;
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  if (closed) {
    // The seam at the back is one edge drawn twice.
    const normal = geometry.getAttribute('normal');
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let j = 0; j <= down; j++) {
      a.fromBufferAttribute(normal, j * row).add(b.fromBufferAttribute(normal, j * row + segments)).normalize();
      for (const i of [j * row, j * row + segments]) normal.setXYZ(i, a.x, a.y, a.z);
    }
  }
  return { geometry, paint, bone };
}

/** A sleeve along the outstretched arm, from `from` to `to` metres off the middle. `creased` from 0 to 1. */
export function sleeve(side: number, from: number, to: number, radii: number[], paint: Paint, creased: number): Piece {
  const [along, about] = [Math.max(2, (radii.length - 1) * 3), 14];
  const curve = new THREE.CatmullRomCurve3(radii.map((r, i) => new THREE.Vector3(r, i, 0)));
  const geometry = new THREE.PlaneGeometry(1, 1, along, about);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const t = position.getX(i) + 0.5;
    const a = position.getY(i) * Math.PI * 2 * side;
    const r = curve.getPoint(t).x * (1 + creased * 0.09 * Math.sin(a * 6 + t * 5));
    const x = from + (to - from) * t;
    position.setXYZ(i, side * x, 1.428 + Math.sin(a) * r, 0.052 + x * 0.06 + Math.cos(a) * r);
  }
  geometry.computeVertexNormals();
  return { geometry, paint, bone: 'arm' };
}

/** A flat strip of cloth that lies on the body. */
export function ribbon(points: Point[], width: number, paint: Paint, bone = 'Head'): Piece {
  const curve = new THREE.CatmullRomCurve3(points.map(vector));
  const along = (points.length - 1) * 5;
  const geometry = new THREE.PlaneGeometry(1, 1, 4, along);
  const position = geometry.getAttribute('position');
  const [at, tangent, out, across] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    const t = 0.5 - position.getY(i);
    const s = position.getX(i);
    curve.getPoint(t, at);
    curve.getTangent(t, tangent);
    out.set(at.x, 0, at.z - 0.05).normalize();
    across.crossVectors(tangent, out).normalize();
    // Curved a little across, so that it catches the light like cloth.
    at.addScaledVector(across, s * width).addScaledVector(out, 0.012 * (1 - 4 * s * s) + 0.004);
    position.setXYZ(i, at.x, at.y, at.z);
  }
  geometry.computeVertexNormals();
  return { geometry, paint, bone };
}

/** Turned on a lathe from the brim to the crown: radius, height. With a band of `[radius, from, height, paint]`. */
export function hat(profile: [number, number][], paint: Paint, place: Place, band?: [number, number, number, Paint]): Piece[] {
  const outline = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const out = [piece(new THREE.LatheGeometry(outline, 26), paint, place)];
  if (band) out.push(piece(new THREE.CylinderGeometry(band[0], band[0], band[2], 32, 1, true).translate(0, band[1] + band[2] / 2, 0), band[3], place));
  return out;
}

/** Rounds off the facets of the models, but keeps real edges. */
export function soften(geometry: THREE.BufferGeometry): void {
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
