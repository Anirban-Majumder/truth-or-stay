import * as THREE from 'three/webgpu';

/** Side of the squares the merged pieces are cut into, so that a room out of sight can still be skipped. */
const CELL = 16;
const SIZES = { position: 3, normal: 3, uv: 2, uv1: 2, color: 3, finish: 2 } as const;
type Name = keyof typeof SIZES;

const mergeable = (node: THREE.Object3D): node is THREE.Mesh => {
  const mesh = node as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  return !!mesh.isMesh && !mesh.isInstancedMesh && !mesh.isSkinnedMesh && !Array.isArray(mesh.material) && !mesh.material.transparent;
};

/** The same bulb or pane comes as a new material in every file. Two that would draw the same count as one. */
function likeness(material: THREE.Material): string {
  const m = material as THREE.MeshStandardMaterial & { isNodeMaterial?: boolean };
  if (m.isNodeMaterial || !m.isMeshStandardMaterial || m.map || m.normalMap || m.emissiveMap) return m.uuid;
  return `${m.color.getHex()} ${m.roughness.toFixed(2)} ${m.metalness.toFixed(2)} ${m.emissive.getHex()} ${m.emissiveIntensity} ${m.side} ${m.vertexColors}`;
}

/**
 * Joins everything under `roots` that is made of the same material into one mesh each. Returns the merged meshes and
 * whatever could not be merged (sprites, glass), detached and placed where it was.
 */
export function mergeStatic(roots: THREE.Object3D[]): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const groups = new Map<string, THREE.Mesh[]>();
  const place = new THREE.Vector3();
  for (const root of roots) {
    root.updateWorldMatrix(false, true);
    root.traverse((node) => {
      if (!mergeable(node)) {
        if (!(node as THREE.Mesh).isMesh && !(node as THREE.Sprite).isSprite) return;
        out.push(standalone(node));
        return;
      }
      node.geometry.boundingBox ?? node.geometry.computeBoundingBox();
      node.geometry.boundingBox!.getCenter(place).applyMatrix4(node.matrixWorld);
      const names = (Object.keys(SIZES) as Name[]).filter((n) => node.geometry.hasAttribute(n));
      const cell = `${Math.round(place.x / CELL)},${Math.round(place.z / CELL)}`;
      const key = [likeness(node.material as THREE.Material), node.castShadow, node.receiveShadow, names, cell].join('|');
      const group = groups.get(key);
      if (group) group.push(node);
      else groups.set(key, [node]);
    });
  }
  for (const meshes of groups.values()) out.push(join(meshes));
  return out;
}

/** A copy without children, placed in the room by itself. */
export function standalone(node: THREE.Object3D): THREE.Object3D {
  const copy = node.clone(false);
  node.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
  return copy;
}

function join(meshes: THREE.Mesh[]): THREE.Mesh {
  const first = meshes[0]!;
  const vertices = meshes.reduce((n, m) => n + m.geometry.getAttribute('position').count, 0);
  const corners = meshes.reduce((n, m) => n + (m.geometry.getIndex()?.count ?? m.geometry.getAttribute('position').count), 0);
  const geometry = new THREE.BufferGeometry();
  const index = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
  const v = new THREE.Vector3();
  const turn = new THREE.Matrix3();

  for (const name of (Object.keys(SIZES) as Name[]).filter((n) => first.geometry.hasAttribute(n))) {
    const size = SIZES[name];
    const values = new Float32Array(vertices * size);
    let o = 0;
    for (const mesh of meshes) {
      const from = mesh.geometry.getAttribute(name);
      turn.getNormalMatrix(mesh.matrixWorld);
      for (let i = 0; i < from.count; i++, o += size) {
        if (size === 2) {
          values[o] = from.getX(i);
          values[o + 1] = from.getY(i);
          continue;
        }
        v.fromBufferAttribute(from, i);
        if (name === 'position') v.applyMatrix4(mesh.matrixWorld);
        else if (name === 'normal') v.applyMatrix3(turn).normalize();
        v.toArray(values, o);
      }
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(values, size));
  }

  let corner = 0;
  let base = 0;
  for (const mesh of meshes) {
    const from = mesh.geometry.getIndex();
    const count = mesh.geometry.getAttribute('position').count;
    const mirrored = mesh.matrixWorld.determinant() < 0;
    const length = from?.count ?? count;
    for (let i = 0; i < length; i++) {
      const pick = mirrored ? i - (i % 3) + (2 - (i % 3)) : i;
      index[corner++] = base + (from ? from.getX(pick) : pick);
    }
    base += count;
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const merged = new THREE.Mesh(geometry, first.material);
  merged.castShadow = first.castShadow;
  merged.receiveShadow = first.receiveShadow;
  return merged;
}

/** Stops three.js from working out the place of something that stays put, every frame. */
export function freeze(object: THREE.Object3D): void {
  object.updateMatrixWorld(true);
  object.traverse((node) => {
    node.matrixAutoUpdate = false;
  });
}
