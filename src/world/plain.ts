import * as THREE from 'three/webgpu';
import { attribute, float } from 'three/tsl';

/** One material (for each kind of side) for every part of every model that is a single flat colour. */
const shared = new Map<THREE.Side, THREE.MeshStandardNodeMaterial>();

function plainMaterial(side: THREE.Side): THREE.MeshStandardNodeMaterial {
  const ready = shared.get(side);
  if (ready) return ready;
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side });
  material.name = 'plain';
  const finish = attribute<'vec2'>('finish', 'vec2');
  material.roughnessNode = float(finish.x) as never;
  material.metalnessNode = float(finish.y) as never;
  shared.set(side, material);
  return material;
}

/**
 * Models come with dozens of materials that differ only in colour, and each would be a draw call of its own. This moves
 * the colour and finish into the vertices. Returns false, changing nothing, for a material that needs more than that.
 */
export function flatten(mesh: THREE.Mesh): boolean {
  const own = mesh.material as THREE.MeshStandardMaterial;
  if (!own.isMeshStandardMaterial || own.transparent || own.alphaTest) return false;
  if (own.map || own.normalMap || own.roughnessMap || own.metalnessMap || own.emissiveMap || own.emissive.getHex()) return false;
  // The geometry may be shared with a mesh of another colour.
  const geometry = (mesh.geometry = mesh.geometry.clone());
  const count = geometry.getAttribute('position').count;
  const shade = geometry.getAttribute('color');
  const colours = new Float32Array(count * 3);
  const finish = new Float32Array(count * 2);
  const { r, g, b } = own.color;
  for (let i = 0; i < count; i++) {
    colours[i * 3] = r * (shade?.getX(i) ?? 1);
    colours[i * 3 + 1] = g * (shade?.getY(i) ?? 1);
    colours[i * 3 + 2] = b * (shade?.getZ(i) ?? 1);
    finish[i * 2] = own.roughness;
    finish[i * 2 + 1] = own.metalness;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute('finish', new THREE.BufferAttribute(finish, 2));
  geometry.deleteAttribute('uv');
  mesh.material = plainMaterial(own.side);
  return true;
}
