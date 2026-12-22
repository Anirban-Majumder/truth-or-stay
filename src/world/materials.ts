import * as THREE from 'three/webgpu';
import {
  cos, float, floor, fract, hash, mix, mx_noise_float, normalMap, positionLocal, positionWorld, sin, smoothstep, step, texture, uv, vec2, vec3,
} from 'three/tsl';

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
const pending: Promise<unknown>[] = [];

function load(name: string, colour: boolean): THREE.Texture {
  let map = cache.get(name);
  if (map) return map;
  let done!: () => void;
  pending.push(new Promise<void>((resolve) => (done = resolve)));
  map = loader.load(`/textures/${name}.webp`, () => done(), undefined, () => done());
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  if (colour) map.colorSpace = THREE.SRGBColorSpace;
  cache.set(name, map);
  return map;
}

/** Resolves once every texture asked for so far has arrived. */
export const texturesLoaded = (): Promise<unknown> => Promise.all(pending);

/** Metres covered by one repeat of the texture, used when writing box UVs. */
const repeat: Record<string, number> = {
  planks: 2.6, checker: 3.2, tiles: 1.6, canvas: 1.4, flap: 1.4, velvet: 1.2, 'ward-wall': 2.2, 'office-wall': 2.2,
  door: 1.4, wood: 1.1, 'wood-dark': 1.1, linen: 0.7, duct: 1.5, pole: 0.8,
  'treatment-tile': 1.2, 'steel-door': 1.6, burnt: 0.9, 'night-ground': 2.4,
  sawdust: 1.9, straw: 0.7, curtain: 1.2, 'caravan-wall': 1, 'caravan-floor': 1.7, hatch: 1, 'tent-dark': 1.4,
  enamel: 0.9, 'enamel-green': 0.8, 'paint-grey': 0.7, steel: 1, leather: 0.6,
};

/**
 * Projects UVs onto a box from the side each face looks, so textures keep one scale everywhere.
 * Models already carry such UVs in metres (models/build.py), which only need the material's scale.
 */
export function boxUV(geometry: THREE.BufferGeometry, material: string, offset: THREE.Vector3): void {
  const scale = 1 / (repeat[material] ?? 1);
  const made = geometry.getAttribute('uv');
  const position = geometry.getAttribute('position');
  const uvs = new Float32Array(position.count * 2);
  if (geometry.type === 'BufferGeometry' && made) {
    for (let i = 0; i < position.count; i++) {
      uvs[i * 2] = made.getX(i) * scale;
      uvs[i * 2 + 1] = made.getY(i) * scale;
    }
  } else {
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) + offset.x;
      const y = position.getY(i) + offset.y;
      const z = position.getZ(i) + offset.z;
      const nx = Math.abs(normal.getX(i));
      const ny = Math.abs(normal.getY(i));
      const nz = Math.abs(normal.getZ(i));
      const [u, v] = ny >= nx && ny >= nz ? [x, z] : nx >= nz ? [z, y] : [x, y];
      uvs[i * 2] = u * scale;
      uvs[i * 2 + 1] = v * scale;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

type Node = THREE.Node<'vec3'>;

function surface(colour: Node, normal: string | null, roughness: number, bump = 1): THREE.MeshStandardNodeMaterial {
  // The models carry their baked shade as vertex colours. Boxes have none, and three.js then skips it.
  const material = new THREE.MeshStandardNodeMaterial({ roughness, metalness: 0, vertexColors: true });
  material.colorNode = colour;
  if (normal) material.normalNode = normalMap(texture(load(`${normal}-normal`, false), uv()), float(bump) as never);
  return material;
}

const tex = (name: string): Node => texture(load(name, true), uv()).rgb as unknown as Node;
const rgb = (hex: number): Node => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};

/** Damp patches, so big flat surfaces do not look freshly painted. */
const grime = (strength: number): Node => {
  const patches = mx_noise_float(positionWorld.mul(1.3)).add(mx_noise_float(positionWorld.mul(4.1)).mul(0.5));
  return vec3(float(1).sub(patches.mul(strength).add(strength * 0.5).clamp(0, 0.85)));
};

type Num = THREE.Node<'float'>;
type Pair = THREE.Node<'vec2'>;

/** Metres along the surface, whatever scale the material's own UVs have. */
const metres = (name: string): Pair => uv().mul(repeat[name] ?? 1) as unknown as Pair;
const at = (map: string, name: string, size: number, colour = false): Node =>
  texture(load(map, colour), metres(name).div(size)).rgb as unknown as Node;

/**
 * Old damage from one small packed texture: x is damp patches, y dirt that ran down, z scuffs.
 * One read replaces several octaves of noise, which matters on walls that fill the screen.
 */
const wear = (name: string, size = 2.9): Node => at('stain', name, size);

/** Paint or enamel over metal, knocked off in places down to dark rusty iron. */
function painted(name: string, hex: number, chips: number, gloss: number): THREE.MeshStandardNodeMaterial {
  const dirt = wear(name, 1.7);
  const gone = at('chips', name, repeat[name] ?? 1).x.mul(smoothstep(1 - chips, 1.15 - chips, dirt.z)).clamp(0, 1);
  const coat = rgb(hex).mul(float(1).sub(dirt.x.mul(0.16)).sub(dirt.z.mul(0.12)));
  const metal = mix(rgb(0x3a2a20), rgb(0x23211f), dirt.z);
  const material = surface(mix(coat, metal, gone) as unknown as Node, null, gloss);
  material.roughnessNode = mix(float(gloss).add(dirt.z.mul(0.18)), float(0.85), gone) as never;
  return material;
}

/** Glazed square tiles: the grout is pulled darker, and dirt collects low down and under leaks. */
function glazed(name: string, hex: number, dirtiness: number): { colour: Node; rough: Num; bump: Node } {
  const size = 1.2;
  const tile = at('tiles', name, size, true).x;
  const dirt = wear(name);
  const grout = tile.pow(9);
  const rusty = mix(vec3(1, 1, 1), rgb(0xa88f66), dirt.y.mul(dirtiness).add(dirt.x.mul(dirtiness * 0.35)).clamp(0, 0.9));
  const low = smoothstep(-0.1, 0.5, positionWorld.y).mul(0.4).add(0.6);
  return {
    colour: rgb(hex).mul(grout.mul(0.82).add(0.18)).mul(rusty).mul(low) as unknown as Node,
    rough: mix(float(0.75), dirt.z.mul(0.22).add(0.14), grout.clamp(0, 1)) as unknown as Num,
    bump: at('tiles-normal', name, size),
  };
}

const bumped = (map: Node, amount: number | Num): never =>
  normalMap(map as never, (typeof amount === 'number' ? float(amount) : amount) as never) as never;

/** Stripes running round a tent wall. */
const stripes = (a: number, b: number): Node => {
  const band = step(0.5, fract(positionWorld.x.add(positionWorld.z).mul(0.8)));
  return mix(rgb(a), rgb(b), band) as unknown as Node;
};

/**
 * Wear for small painted and metal parts of models, which ship without UVs (NO_UVS in models/build.py). The map is
 * laid along a slanted plane, which nobody can tell on something the size of a chair.
 */
const handled = (size: number): Node =>
  texture(load('stain', false), vec2(positionLocal.x.add(positionLocal.z.mul(0.71)), positionLocal.y.add(positionLocal.z.mul(0.67))).div(size)).rgb as unknown as Node;

/** Fairground paint: glossy where it is whole, dull and darker where hands and weather have been. */
function lacquer(hex: number, gloss: number, dirt = 0.3): THREE.MeshStandardNodeMaterial {
  const worn = handled(0.9);
  const material = surface(rgb(hex).mul(float(1).sub(worn.z.mul(dirt)).sub(worn.x.mul(dirt * 0.6))) as unknown as Node, null, gloss);
  material.roughnessNode = worn.z.mul(0.35).add(gloss) as never;
  return material;
}

/** Brass, gilt and iron: tarnish takes the shine as well as the colour. */
function metal(hex: number, tarnish: number, gloss: number, metalness: number): THREE.MeshStandardNodeMaterial {
  const worn = handled(0.7);
  const dull = worn.z.mul(0.6).add(worn.x.mul(0.3)).clamp(0, 1);
  const material = surface(mix(rgb(hex), rgb(tarnish), dull.mul(0.75)) as unknown as Node, null, gloss);
  material.roughnessNode = dull.mul(0.4).add(gloss) as never;
  material.metalness = metalness;
  return material;
}

/** Upright boards `width` wide: a dark joint, and a slightly different tone for each. */
function boarding(name: string, width: number): { joint: Num; tone: Num } {
  const x = metres(name).x.div(width);
  const edge = fract(x).sub(0.5).abs();
  return {
    joint: smoothstep(0.455, 0.49, edge) as unknown as Num,
    tone: hash(floor(x).add(17)).mul(0.14).add(0.93) as unknown as Num,
  };
}

const builders: Record<string, () => THREE.Material> = {
  planks: () => {
    const dirt = wear('planks', 3.1);
    const material = surface(tex('planks').mul(1.6).mul(float(1).sub(dirt.x.mul(0.35))).add(rgb(0x6a5334).mul(dirt.z.mul(0.16))) as unknown as Node, 'planks', 0.8);
    material.roughnessNode = dirt.z.mul(0.25).add(0.62) as never;
    return material;
  },
  sawdust: () => {
    // Sand coloured like fresh shavings, trodden darker in patches.
    const dirt = wear('sawdust', 4.3);
    const loose = tex('sand').mul(rgb(0xf6dcb8)).mul(1.1);
    const trodden = float(1).sub(dirt.x.mul(0.3)).sub(dirt.z.mul(0.16));
    return surface(loose.mul(trodden) as unknown as Node, 'sand', 0.97, 1.4);
  },
  'night-ground': () => {
    const dirt = wear('night-ground', 5.3);
    const material = surface(tex('earth').mul(rgb(0x8d9aa0)).mul(float(0.42).sub(dirt.x.mul(0.2))) as unknown as Node, 'earth', 0.95, 1);
    material.roughnessNode = float(0.95).sub(dirt.x.mul(0.45)) as never;
    return material;
  },
  straw: () => surface(tex('straw').mul(rgb(0xf2cd84)).mul(2.1), 'straw', 0.95),
  checker: () => {
    // Worn linoleum with a film of water: the wet patches are smooth and dark, so a torch glints off them.
    const dirt = wear('checker', 3.7);
    const wet = smoothstep(0.35, 0.75, dirt.x) as unknown as Num;
    const worn = mix(tex('checker'), vec3(0.2, 0.19, 0.17), dirt.z.mul(0.38));
    const material = surface(worn.mul(0.6).mul(float(1).sub(wet.mul(0.42))) as unknown as Node, null, 0.4);
    material.roughnessNode = mix(dirt.z.mul(0.25).add(0.34), float(0.07), wet) as never;
    material.normalNode = bumped(at('checker-normal', 'checker', 3.2), float(1).sub(wet) as unknown as Num);
    return material;
  },
  tiles: () => {
    const { colour, rough, bump } = glazed('tiles', 0x8fa8a2, 0.55);
    const material = surface(colour, null, 0.3);
    material.roughnessNode = rough as never;
    material.normalNode = bumped(bump, 1);
    return material;
  },
  'treatment-tile': () => {
    const { colour, rough, bump } = glazed('treatment-tile', 0xc9cec6, 0.8);
    const material = surface(colour, null, 0.3);
    material.roughnessNode = rough as never;
    material.normalNode = bumped(bump, 1);
    return material;
  },
  canvas: () => {
    // Sewn strips: a dark seam between colours, rain streaks from the top and mud splashed up from the ground.
    const x = metres('canvas').x.mul(0.8);
    const dirt = wear('canvas', 3.7);
    const seam = smoothstep(0.47, 0.5, fract(x.mul(2)).sub(0.5).abs());
    const cloth = mix(rgb(0xddcba2), rgb(0x8f1d1a), step(0.5, fract(x))).mul(tex('fabric')).mul(2.7);
    const mud = float(1).sub(smoothstep(0, 0.9, positionWorld.y)).mul(0.35).add(dirt.y.mul(0.25)).add(dirt.x.mul(0.2));
    return surface(mix(cloth, rgb(0x2c1c10), mud.clamp(0, 0.7)).mul(float(1).sub(seam.mul(0.45))) as unknown as Node, 'fabric', 0.95);
  },
  flap: () => surface(stripes(0xc7b288, 0x741713).mul(tex('fabric').mul(2.2)), 'fabric', 0.95),
  'tent-dark': () => {
    // The big top: oxblood and midnight strips, with gilt stars scattered over the blue.
    const p = metres('tent-dark');
    const strip = p.x.div(1.7);
    const blue = step(0.5, fract(strip));
    const seam = smoothstep(0.46, 0.5, fract(strip.mul(2)).sub(0.5).abs());
    const cell = p.div(0.62);
    const id = floor(cell);
    const chance = hash(id.x.mul(17.3).add(id.y.mul(91.7)).add(400));
    const from = fract(cell).sub(0.5).add(vec2(chance.sub(0.5), fract(chance.mul(7)).sub(0.5)).mul(0.4)).abs();
    const star = float(1).sub(smoothstep(0.42, 0.47, from.x.sqrt().add(from.y.sqrt()).div(chance.mul(0.5).add(0.7)))).mul(step(0.35, chance));
    const cloth = mix(rgb(0x741820), rgb(0x23317a), blue).mul(tex('fabric')).mul(3.6);
    const sewn = mix(cloth, rgb(0xc79a3c), star.mul(blue).mul(0.85));
    return surface(sewn.mul(float(1).sub(seam.mul(0.5))) as unknown as Node, 'fabric', 0.95);
  },
  velvet: () => {
    const dirt = wear('velvet', 1.4);
    return surface(tex('fabric').mul(mix(rgb(0x6b1f6e), rgb(0x561957), dirt.z)).mul(2.5) as unknown as Node, 'fabric', 0.9);
  },
  curtain: () => {
    // Heavy folds, written as a height and its slope. Uneven spacing keeps them from looking like corduroy.
    const x = metres('curtain').x;
    const phase = x.mul(22).add(sin(x.mul(6.3)).mul(1.6));
    const height = sin(phase).mul(0.5).add(0.5);
    const slope = cos(phase).mul(float(22).add(cos(x.mul(6.3)).mul(10))).mul(0.034);
    const worn = float(1).sub(smoothstep(0, 0.5, positionWorld.y)).mul(0.35);
    const colour = mix(rgb(0x2a0306), rgb(0xa3121a), height.mul(0.9).add(0.1)).mul(tex('fabric').mul(1.2).add(0.6)).mul(float(1).sub(worn));
    const material = surface(colour as unknown as Node, null, 0.8);
    material.normalNode = bumped(vec3(slope.negate(), 0, 1).normalize().mul(0.5).add(0.5) as unknown as Node, 1);
    return material;
  },
  'caravan-wall': () => {
    // Painted matchboarding: green to the dado, a gilt line, cream above, yellowed by lamp smoke near the roof.
    const y = positionWorld.y;
    const { joint, tone } = boarding('caravan-wall', 0.13);
    const dirt = wear('caravan-wall', 1.9);
    const smoke = smoothstep(1.4, 2.4, y).mul(0.35).add(dirt.x.mul(0.2)).add(dirt.y.mul(0.15));
    const cream = mix(rgb(0xd6c79c), rgb(0x7a5a30), smoke);
    const paint = mix(rgb(0x1f4a38), cream, step(0.95, y)).mul(tone).mul(float(1).sub(dirt.z.mul(0.12)));
    const line = step(0.93, y).mul(float(1).sub(step(0.965, y)));
    const material = surface(mix(paint.mul(float(1).sub(joint.mul(0.65))), rgb(0xd09a35), line) as unknown as Node, null, 0.45);
    material.roughnessNode = dirt.z.mul(0.3).add(0.36) as never;
    return material;
  },
  'caravan-floor': () => {
    const dirt = wear('caravan-floor', 2.1);
    const material = surface(tex('boards').mul(rgb(0xa88a6a)).mul(float(1).sub(dirt.x.mul(0.4))) as unknown as Node, null, 0.5);
    material.roughnessNode = dirt.z.mul(0.35).add(0.34) as never;
    return material;
  },
  hatch: () => {
    const { joint, tone } = boarding('hatch', 0.2);
    const dirt = wear('hatch', 1.3);
    const material = surface(rgb(0x1d4a37).mul(tone).mul(float(1).sub(joint.mul(0.7))).mul(float(1).sub(dirt.z.mul(0.3))) as unknown as Node, null, 0.45);
    material.roughnessNode = dirt.z.mul(0.35).add(0.4) as never;
    return material;
  },
  'ward-wall': () => {
    // Green paint peeling off damp plaster, over glazed tiles up to shoulder height with a dark band on top.
    const y = positionWorld.y;
    const above = step(1.35, y);
    const { colour, rough, bump } = glazed('ward-wall', 0x7d9c8b, 0.45);
    const dirt = wear('ward-wall');
    const leak = dirt.y.mul(smoothstep(1.2, 3.3, y)).mul(0.6).add(dirt.x.mul(0.3)).clamp(0, 0.85);
    const paint = at('peeling', 'ward-wall', 2.6, true).mul(mix(vec3(0.86, 0.88, 0.84), rgb(0x5d4d33), leak));
    const band = step(1.27, y).mul(float(1).sub(above));
    const lower = mix(colour, rgb(0x14211d), band);
    const material = surface(mix(lower, paint, above) as unknown as Node, null, 0.7);
    material.roughnessNode = mix(rough, dirt.x.mul(-0.3).add(0.8), above) as never;
    material.normalNode = bumped(mix(bump, at('peeling-normal', 'ward-wall', 2.6), above) as unknown as Node, 0.9);
    return material;
  },
  'office-wall': () => {
    // Striped paper gone brown, over dark panelling with a rail.
    const y = positionWorld.y;
    const x = metres('office-wall').x;
    const above = step(1.15, y);
    const dirt = wear('office-wall');
    const stripe = step(0.5, fract(x.mul(5))).mul(0.12).add(step(0.94, fract(x.mul(10))).mul(0.1)).add(0.86);
    const paper = mix(rgb(0x5a6148), rgb(0x3f3320), dirt.x.mul(0.6).add(dirt.y.mul(0.45)).clamp(0, 0.9)).mul(stripe);
    const seat = fract(x.div(0.62));
    const inside = smoothstep(0.1, 0.13, seat).mul(float(1).sub(smoothstep(0.87, 0.9, seat)))
      .mul(smoothstep(0.24, 0.26, y)).mul(float(1).sub(smoothstep(0.96, 0.98, y)));
    const rail = step(1.09, y);
    const panel = tex('wood').mul(mix(float(0.6), float(0.36), inside)).mul(rail.mul(0.5).add(1));
    const material = surface(mix(panel, paper, above) as unknown as Node, 'plaster', 0.75, 0.4);
    material.roughnessNode = mix(float(0.42), float(0.9), above) as never;
    return material;
  },
  door: () => surface(tex('wood').mul(1.1).mul(grime(0.25)), 'wood', 0.6),
  duct: () => {
    // Galvanised sheet with a folded seam every metre.
    const dirt = wear('duct', 1.9);
    const seam = smoothstep(0.47, 0.5, fract(metres('duct').x).sub(0.5).abs());
    const material = surface(rgb(0x6b767b).mul(float(1).sub(dirt.x.mul(0.45)).sub(dirt.z.mul(0.3))).mul(float(1).sub(seam.mul(0.7))) as unknown as Node, null, 0.4);
    material.roughnessNode = dirt.z.mul(0.35).add(0.28) as never;
    material.metalness = 0.4;
    return material;
  },
  'steel-door': () => {
    const material = painted('steel-door', 0x5c6e63, 0.45, 0.42);
    // A worn kick plate along the bottom.
    const plate = float(1).sub(step(0.32, positionWorld.y));
    const scuffs = wear('steel-door', 0.8).z;
    material.colorNode = mix(material.colorNode as unknown as Node, rgb(0x70757a).mul(float(1).sub(scuffs.mul(0.25))), plate) as never;
    return material;
  },
  burnt: () => {
    const soot = wear('burnt', 2.3);
    return surface(tex('burnt').mul(mix(float(1.05), float(0.3), soot.x)).add(rgb(0x4a4640).mul(soot.z.mul(soot.y).mul(0.4))) as unknown as Node, 'burnt', 0.9, 0.75);
  },
  /** Stands in for flames; the client animates it. */
  fire: () => new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xff6a1a).multiplyScalar(1.6) }),
  enamel: () => painted('enamel', 0xb4b199, 0.45, 0.22),
  'enamel-green': () => painted('enamel-green', 0x4b6a5b, 0.6, 0.34),
  'paint-grey': () => painted('paint-grey', 0x596260, 0.5, 0.45),
  steel: () => {
    const dirt = wear('steel', 1.3);
    const material = surface(rgb(0x8d9697).mul(float(1).sub(dirt.x.mul(0.3)).sub(dirt.z.mul(0.25))) as unknown as Node, null, 0.3);
    material.roughnessNode = dirt.z.mul(0.3).add(0.2) as never;
    material.metalness = 0.55;
    return material;
  },
  leather: () => surface(tex('leather').mul(1.35), 'leather', 0.5),
  red: () => lacquer(0xa31713, 0.36),
  blue: () => lacquer(0x23468a, 0.36),
  green: () => lacquer(0x1e5a3e, 0.38),
  cream: () => lacquer(0xdccda6, 0.5, 0.22),
  paper: () => lacquer(0xe2d6b6, 0.92, 0.16),
  gold: () => metal(0xe5ad3c, 0x6b4312, 0.26, 0.6),
  brass: () => metal(0xc8973f, 0x4c3413, 0.22, 0.75),
  iron: () => metal(0x35363a, 0x2b1d14, 0.4, 0.6),
  wood: () => {
    const grain = tex('wood');
    const material = surface(grain.mul(1.85) as unknown as Node, null, 0.65);
    material.roughnessNode = float(0.85).sub(grain.x.mul(1.6)).clamp(0.4, 0.85) as never;
    return material;
  },
  'wood-dark': () => surface(tex('wood').mul(0.95), null, 0.42),
  pole: () => surface(tex('wood').mul(1.4), 'wood', 0.6),
  linen: () => {
    const dirt = wear('linen', 1.6);
    const cloth = tex('fabric').mul(2.3).mul(mix(rgb(0xd2d0bd), rgb(0xa08e62), dirt.x.mul(0.32)));
    const material = surface(cloth as unknown as Node, 'fabric', 1);
    material.side = THREE.DoubleSide; // sheets and screens show their backs
    return material;
  },
};

const made = new Map<string, THREE.Material>();

/** The shared material for a textured surface, or null when a model's own colour should stay. */
export function namedMaterial(name: string): THREE.Material | null {
  const build = builders[name];
  if (!build) return null;
  let material = made.get(name);
  if (!material) made.set(name, (material = build()));
  return material;
}
