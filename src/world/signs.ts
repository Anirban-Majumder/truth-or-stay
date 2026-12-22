import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { StoryId } from '../shared/protocol.ts';
import { circusSigns } from './signs/circus.ts';
import type { Face, Sign, Spot } from './signs/draw.ts';
import { wardSigns } from './signs/ward.ts';

const WIDTH = 2048;
const GAP = 6;
type Place = { sign: Sign; x: number; y: number; w: number; h: number };

/** Packs every picture of a room onto one sheet, in rows, the tallest first. */
function pack(signs: Sign[]): { places: Place[]; height: number } {
  const places = signs.map((sign): Place => {
    const sharp = sign.sharp ?? 300;
    return { sign, x: 0, y: 0, w: Math.ceil(sign.size[0] * sharp), h: Math.ceil(sign.size[1] * sharp) };
  });
  let [x, y, row] = [GAP, GAP, 0];
  for (const place of [...places].sort((a, b) => b.h - a.h)) {
    if (x + place.w + GAP > WIDTH) {
      x = GAP;
      y += row + GAP;
      row = 0;
    }
    place.x = x;
    place.y = y;
    x += place.w + GAP;
    row = Math.max(row, place.h);
  }
  return { places, height: y + row + GAP };
}

const TURNS: Record<Face, [number, number]> = {
  s: [0, 0], n: [0, Math.PI], e: [0, Math.PI / 2], w: [0, -Math.PI / 2], up: [-Math.PI / 2, 0], down: [Math.PI / 2, 0],
};

function plane({ sign, x, y, w, h }: Place, spot: Spot, height: number): THREE.BufferGeometry {
  const { at, face, turn = 0, lean = 0, scale = 1, curl = 0 } = spot;
  const [width, tall] = [sign.size[0] * scale, sign.size[1] * scale];
  const geometry = new THREE.PlaneGeometry(width, tall, curl ? 4 : 1, curl ? 4 : 1);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    if (curl) {
      const [u, v] = [uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1];
      position.setZ(i, curl * (u * u * 0.4 + Math.max(0, u * v) ** 2));
    }
    uv.setXY(i, (x + uv.getX(i) * w) / WIDTH, 1 - (y + (1 - uv.getY(i)) * h) / height);
  }
  if (curl) geometry.computeVertexNormals();
  const [pitch, yaw] = TURNS[face];
  geometry.rotateZ(turn).rotateX(lean + pitch).rotateY(yaw);
  return geometry.translate(...at);
}

/** Every sign, paper and stain of a room. All that show at the same time are one draw. */
export function buildSigns(story: StoryId): { mesh: THREE.Mesh; showIf?: string; hideIf?: string }[] {
  const signs = story === 'circus' ? circusSigns : wardSigns;
  const { places, height } = pack(signs);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  const groups = new Map<string, { sign: Sign; parts: THREE.BufferGeometry[] }>();
  for (const place of places) {
    const { sign, x, y, w, h } = place;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    sign.draw(g, w, h);
    g.restore();
    const key = `${sign.glow ?? ''}|${sign.showIf ?? ''}|${sign.hideIf ?? ''}`;
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { sign, parts: [] }));
    group.parts.push(...sign.spots.map((spot) => plane(place, spot, height)));
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  // Behind nothing, in front of the wall they hang on.
  const settings = { map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
  const lit = new THREE.MeshStandardMaterial({ ...settings, roughness: 0.9 });
  const shining = new THREE.MeshBasicMaterial(settings);
  return [...groups.values()].map(({ sign: { glow, showIf, hideIf }, parts }) => {
    const mesh = new THREE.Mesh(mergeGeometries(parts), glow ? shining : lit);
    mesh.receiveShadow = !glow;
    return { mesh, ...(showIf && { showIf }), ...(hideIf && { hideIf }) };
  });
}
