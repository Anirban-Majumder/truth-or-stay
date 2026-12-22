import * as THREE from 'three/webgpu';
import { lights } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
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

/** The mesh comes gzipped, whatever the server does. Its name (.glbz) keeps servers from unpacking it on their own. */
async function room(id: StoryId): Promise<GLTF> {
  const { ok, status, body } = await fetch(`/models/baked/${id}.glbz`);
  if (!ok || !body) throw new Error(`status ${status}`);
  return new GLTFLoader().parseAsync(await new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), '');
}

/**
 * What the bake script left for this room, or null to build it from its parts: when there is nothing, when a file is
 * missing or broken, and with `?nobake`.
 */
export async function loadBaked(id: StoryId): Promise<Baked | null> {
  if (new URLSearchParams(location.search).has('nobake')) return null;
  try {
    const index = (await (await fetch('/models/baked/index.json')).json()) as Partial<Record<StoryId, BakedInfo>>;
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

/** Dresses the merged room in its materials and its light. `live` are the lights that still fall on it. */
export function bakedMeshes(id: StoryId, { info, scene, map }: Baked, live: THREE.Light[]): THREE.Object3D[] {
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
      if (map && 'lightMap' in copy) {
        copy.lightMap = map;
        // Irradiance is divided by pi on its way to the eye.
        copy.lightMapIntensity = Math.PI * (info.strength ?? 1);
      }
      copy.lightsNode = lighting as never;
      made.set(source, (material = copy));
    }
    mesh.material = material;
    mesh.receiveShadow = true;
    // The torch in the ward throws the shadows of everything. In the tent they are in the texture.
    mesh.castShadow = id === 'ward';
    meshes.push(mesh);
  });
  return mergeStatic(meshes);
}
