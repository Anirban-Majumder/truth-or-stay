import * as THREE from 'three/webgpu';
import { float, lights, normalWorld, normalWorldGeometry, texture, uv, vec3 } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { asset } from '../assets.ts';
import type { StoryId } from '../shared/protocol.ts';
import { boxUV, namedMaterial } from './materials.ts';
import { mergeStatic } from './merge.ts';
import { flatten } from './plain.ts';

/** One entry of public/models/baked/index.json. */
export type BakedInfo = {
  /** Whether <id>-light.webp exists. */
  light: boolean;
  /** Brightness of the light texture: at 1, a white texel shows the material's own colour in full. */
  strength?: number;
  /** Indexes into `layout.lamps` whose light is in the texture. */
  lamps?: number[];
  /** Whether the light from the peak of the tent is in the texture as well. */
  key?: boolean;
  /** How much of the live ambient light still falls on baked surfaces, 0 to 1. */
  ambient?: number;
};

export type Baked = { info: BakedInfo; scene: THREE.Group; map: THREE.Texture | null };

/** Gzipped in the repository (.glbz, so that no server unpacks it on its own); a build has it plain, and the server squeezes it better. */
async function room(id: StoryId): Promise<GLTF> {
  const { ok, status, body, url } = await fetch(asset(`/models/baked/${id}.glbz`));
  if (!ok || !body) throw new Error(`status ${status}`);
  const plain = url.endsWith('.glbz') ? body.pipeThrough(new DecompressionStream('gzip')) : body;
  return new GLTFLoader().parseAsync(await new Response(plain).arrayBuffer(), '');
}

/**
 * What the bake script left for this room, or null to build it from its parts: when there is nothing, when a file is
 * missing or broken, and with `?nobake`.
 */
export async function loadBaked(id: StoryId): Promise<Baked | null> {
  if (new URLSearchParams(location.search).has('nobake')) return null;
  try {
    const index = (await (await fetch(asset('/models/baked/index.json'))).json()) as Partial<Record<StoryId, BakedInfo>>;
    const info = index[id];
    if (!info) return null;
    const [{ scene }, map] = await Promise.all([
      room(id),
      info.light ? new THREE.TextureLoader().loadAsync(`/models/baked/${id}-light.webp`) : null,
    ]);
    return { info, scene, map };
  } catch (error) {
    console.warn(`The baked ${id} could not be loaded, so it is built live: ${String(error)}`);
    return null;
  }
}

/** Dresses the merged room in its materials and its light. `live` are the lights that still fall on it, `level` dims the rest. */
export function bakedMeshes(id: StoryId, { info, scene, map }: Baked, live: THREE.Light[], level: THREE.UniformNode<'float', number>): THREE.Object3D[] {
  if (map) {
    // The second UV set, laid out the way glTF does it: from the top.
    map.channel = 1;
    map.flipY = false;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
  }
  const lighting = lights(live);
  const made = new Map<THREE.Material, THREE.Material>();
  const meshes: THREE.Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const name = (mesh.material as THREE.Material).name;
    const shared = namedMaterial(name);
    if (shared) boxUV(mesh.geometry, name, mesh.getWorldPosition(new THREE.Vector3()));
    else flatten(mesh);
    const own = mesh.material as THREE.MeshStandardMaterial;
    const source = shared ?? own;
    let material = made.get(source);
    if (!material) {
      // A copy, because props that move wear the same material without a light texture.
      const copy = (source as THREE.MeshStandardNodeMaterial).isNodeMaterial
        ? (source as THREE.MeshStandardNodeMaterial).clone()
        : new THREE.MeshStandardNodeMaterial().copy(source as THREE.MeshStandardNodeMaterial);
      if (map) {
        // Irradiance is divided by pi on its way to the eye.
        let light = texture(map, uv(1)).rgb.mul(level).mul(Math.PI * (info.strength ?? 1));
        // The texture knows nothing of the bumps, so they are shaded as if most light came slanting from above.
        if (copy.normalNode) light = light.mul(float(1).add(normalWorld.sub(normalWorldGeometry).dot(vec3(0.75, 0.35, 0.55)).mul(1.3)).max(0.2));
        copy.lightMapNode = light as never;
      }
      copy.lightsNode = lighting as never;
      made.set(source, (material = copy));
    }
    mesh.material = material;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    meshes.push(mesh);
  });
  const merged = mergeStatic(meshes);
  // The torch in the ward throws the shadows of everything. In the tent they are in the texture.
  return id === 'ward' ? [...merged, ...shadowsOf(merged)] : merged;
}

/** Only the lights with shadows see this layer. */
export const SHADOW_LAYER = 1;

/** The same shapes without their materials, so that a shadow takes a few draws instead of one for every material. */
function shadowsOf(merged: THREE.Object3D[]): THREE.Object3D[] {
  const material = new THREE.MeshBasicNodeMaterial();
  const bare = merged.filter((node): node is THREE.Mesh => (node as THREE.Mesh).isMesh).map((mesh) => {
    const geometry = new THREE.BufferGeometry().setAttribute('position', mesh.geometry.getAttribute('position')).setIndex(mesh.geometry.getIndex());
    const copy = new THREE.Mesh(geometry, material);
    copy.castShadow = true;
    return copy;
  });
  const shapes = mergeStatic(bare);
  for (const shape of shapes) shape.layers.set(SHADOW_LAYER);
  return shapes;
}
