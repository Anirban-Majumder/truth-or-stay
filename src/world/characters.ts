import * as THREE from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { COSTUMES, dress, type Look } from './costumes.ts';
import { ghostDials, ghostMaterials, livingMaterial, type GhostDials, type GhostLook } from './people.ts';

export type { Look } from './costumes.ts';

/** The people are life sized. The dog is about 2.6 units tall. */
const DOG_SCALE = 0.15;

const loader = new GLTFLoader();
const files = new Map<string, Promise<GLTF>>();
const dressed = new Map<string, THREE.BufferGeometry>();

/** Other players arrive a moment after the room. Pictures have to wait for them. */
export const everybodyLoaded = async (): Promise<void> => {
  await Promise.all(files.values());
  await new Promise((done) => setTimeout(done));
};

function load(model: string): Promise<GLTF> {
  let file = files.get(model);
  if (!file) files.set(model, (file = loader.loadAsync(`/models/characters/${model}.glb`)));
  return file;
}

const COLD = { colour: 0.3, body: 0.62, edge: 0.7, mist: 0.75 };
const GHOSTS: Partial<Record<Look, GhostLook>> = {
  'ghost-nurse': { ...COLD, tint: 0xb6ccd2, rim: 0x8fc4d4 },
  'ghost-patient': { ...COLD, tint: 0xb4cabc, rim: 0x86c4a4 },
  'ghost-doctor': { tint: 0xc08478, rim: 0xb0200e, colour: 0.4, body: 0.3, edge: 0.34, mist: 0.42, lit: true },
  'ghost-lady': { ...COLD, mist: 0.5, tint: 0xc2bed0, rim: 0xa294cc },
  'ghost-man': { ...COLD, mist: 0.5, tint: 0xb4c2d0, rim: 0x86a4cc },
  'ghost-girl': { ...COLD, mist: 0.5, tint: 0xd2c0c6, rim: 0xcc90a8 },
};

const once = new Set(['Jump']);
const up = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3(1, 0, 0);
const spin = new THREE.Quaternion();
const nod = new THREE.Quaternion();
const tip = new THREE.Quaternion();
const parentTurn = new THREE.Quaternion();
const place = new THREE.Vector3();

export class Character {
  readonly root = new THREE.Group();
  readonly look: Look;
  /** 0 to 1, for ghosts fading in and out. */
  readonly presence: THREE.UniformNode<'float', number>;
  readonly ghost: boolean;
  private dials: GhostDials;
  private body: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private playing = '';
  private veil: THREE.Object3D | null = null;
  private head: THREE.Object3D | null = null;
  private hips: THREE.Object3D | null = null;
  private grip: THREE.Object3D | null = null;
  private model: string;
  private shirt: number | undefined;
  /** Where the head is turned, in radians from straight ahead, and where it should be. */
  private gaze = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 };
  private posed: { head?: THREE.Quaternion; hips?: THREE.Quaternion } = {};
  private late = 0;
  private wag = 0;
  private lying = false;

  constructor(model: string, look: Look, shirt?: number) {
    // The look decides the model; the name in the layout only matters for looks this file does not know.
    this.model = look === 'player' ? model : (COSTUMES[look]?.model ?? model);
    this.look = look;
    this.shirt = shirt;
    this.ghost = !!GHOSTS[look];
    this.dials = ghostDials();
    this.presence = this.dials.presence;
  }

  async load(): Promise<this> {
    const file = await load(this.model);
    const body = clone(file.scene);
    const [sx, sy, sz] = COSTUMES[this.look].scale ?? [1, 1, 1];
    const scale = this.look === 'dog' ? DOG_SCALE : 1;
    body.scale.set(scale * sx, scale * sy, scale * sz);

    const skins: THREE.SkinnedMesh[] = [];
    body.traverse((node) => {
      if ((node as THREE.SkinnedMesh).isSkinnedMesh) skins.push(node as THREE.SkinnedMesh);
    });
    const key = `${this.look} ${this.model} ${this.shirt}`;
    let geometry = dressed.get(key);
    if (!geometry) dressed.set(key, (geometry = dress(this.look, this.model, skins, this.shirt)));

    const haunted = GHOSTS[this.look];
    const ghost = haunted && ghostMaterials(haunted, this.dials);
    const first = skins[0]!;
    const figure = (material: THREE.Material, shape: THREE.BufferGeometry): THREE.SkinnedMesh => {
      const mesh = new THREE.SkinnedMesh(shape, material);
      mesh.bind(first.skeleton, first.bindMatrix);
      first.parent!.add(mesh);
      mesh.position.copy(first.position);
      mesh.quaternion.copy(first.quaternion);
      mesh.scale.copy(first.scale);
      // Generous and fixed: the bounds of a skinned mesh are only right in its rest pose, and dear to work out.
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), this.look === 'dog' ? 2.9 : 1.6);
      return mesh;
    };
    if (ghost) {
      figure(ghost.depth, geometry).renderOrder = 5;
      figure(ghost.skin, geometry).renderOrder = 6;
    } else {
      const mesh = figure(livingMaterial(), geometry);
      mesh.castShadow = mesh.receiveShadow = true;
    }
    this.head = body.getObjectByName('Head') ?? null;
    this.hips = body.getObjectByName('Hips') ?? null;
    this.grip = body.getObjectByName('Grip') ?? null;
    if (this.look === 'teller') this.veil = figure(veilMaterial(), veil(first.skeleton.bones.indexOf(this.head as THREE.Bone)));
    for (const skin of skins) skin.removeFromParent();

    this.body = body;
    this.root.add(body);
    this.mixer = new THREE.AnimationMixer(body);
    for (const clip of file.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    this.play(this.playing || 'Idle', true);
    return this;
  }

  unveil(): void {
    if (this.veil) this.veil.visible = false;
  }

  /** Flat on the belly, head up, looking out along the way the figure faces. The root is under the chin. */
  lie(): void {
    this.lying = true;
    this.play('Lie', true);
  }

  /** Switches animation with a short blend. `pace` speeds a walk up or down. */
  play(name: string, now = false, pace = 1): void {
    this.actions.get(name)?.setEffectiveTimeScale(pace);
    if (name === this.playing && !now) return;
    const next = this.actions.get(name) ?? this.actions.get('Idle') ?? this.actions.get('SitDown') ?? this.actions.get('Lie');
    const previous = this.actions.get(this.playing);
    this.playing = name;
    if (!next) return;
    next.reset().play();
    next.paused = false;
    if (once.has(name)) {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
    }
    if (now) {
      for (const other of this.actions.values()) if (other !== next) other.stop();
      this.mixer?.update(0);
    } else if (previous && previous !== next) previous.crossFadeTo(next, 0.2, false);
  }

  /** Turns the head toward a point, as far as a neck allows. Null looks ahead again. */
  lookAt(point: THREE.Vector3 | null): void {
    const gaze = this.gaze;
    gaze.toYaw = gaze.toPitch = 0;
    if (!point) return;
    const { x, y, z } = this.root.position;
    const yaw = Math.atan2(point.x - x, point.z - z) - this.root.rotation.y;
    const turn = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    if (Math.abs(turn) > 1.9) return;
    gaze.toYaw = THREE.MathUtils.clamp(turn, -0.95, 0.95);
    const eyes = this.lying ? 0.35 : this.look === 'dog' ? 0.32 : this.playing === 'SitDown' ? 1.22 : 1.62;
    const rise = Math.atan2(point.y - y - eyes, Math.hypot(point.x - x, point.z - z));
    gaze.toPitch = THREE.MathUtils.clamp(rise, -0.35, 0.5);
  }

  /** `idle`: far away or out of view, so moving four times a second is enough. */
  update(seconds: number, idle = false): void {
    this.late += seconds;
    if (!this.mixer || !this.root.visible || (idle && this.late < 0.25)) return;
    const elapsed = this.late;
    this.late = 0;
    // The mixer leaves alone what its clip does not change, so take back our own turn first.
    if (this.posed.head) this.head!.quaternion.copy(this.posed.head);
    if (this.posed.hips) this.hips!.quaternion.copy(this.posed.hips);
    this.mixer.update(elapsed);
    if (this.head) this.posed.head = (this.posed.head ?? new THREE.Quaternion()).copy(this.head.quaternion);
    if (this.hips) this.posed.hips = (this.posed.hips ?? new THREE.Quaternion()).copy(this.hips.quaternion);
    if (this.look === 'dog' && this.hips) {
      this.wag += elapsed * (this.gaze.toYaw || this.gaze.toPitch ? 17 : 4);
      this.hips.rotation.z += Math.sin(this.wag) * 0.1;
    }
    this.turnHead(elapsed);
    // The flame sits a hand below the fist.
    if (this.ghost && this.grip) this.grip.localToWorld(this.dials.lamp.value.set(0, -0.2, 0));
  }

  private turnHead(seconds: number): void {
    const { gaze, head } = this;
    const ease = 1 - Math.exp(-seconds * 5);
    gaze.yaw += (gaze.toYaw - gaze.yaw) * ease;
    gaze.pitch += (gaze.toPitch - gaze.pitch) * ease;
    if (!head || Math.abs(gaze.yaw) + Math.abs(gaze.pitch) < 0.01) return;
    this.twist(head, nod.setFromAxisAngle(up, gaze.yaw).multiply(tip.setFromAxisAngle(right, -gaze.pitch)));
  }

  /** Turns a bone by a rotation meant in the figure's own space, which has to be carried into the space of its parent. */
  private twist(bone: THREE.Object3D, turn: THREE.Quaternion): void {
    const parent = bone.parent!;
    parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(parentTurn);
    parentTurn.premultiply(this.root.getWorldQuaternion(spin).invert());
    bone.quaternion.premultiply(parentTurn).premultiply(turn).premultiply(parentTurn.invert());
  }

  /** Where the head is, in the room. */
  headAt(out = place): THREE.Vector3 {
    if (this.head) return this.head.getWorldPosition(out);
    return out.copy(this.root.position).setY(this.root.position.y + 1.6);
  }

  /** The light of the lantern a ghost carries. */
  flame(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.dials.lamp.value);
  }

  bone(name: string): THREE.Object3D | null {
    return this.body?.getObjectByName(name.replace('.', '')) ?? null;
  }
}

/** Sheer cloth from the bridge of the nose down, hung with gold thread at the hem. */
function veil(bone: number): THREE.BufferGeometry {
  const across = 24;
  const down = 10;
  const geometry = new THREE.PlaneGeometry(1, 1, across, down);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const s = position.getX(i) * 2;
    const t = 0.5 - position.getY(i);
    const a = s * 1.45;
    const r = 1 + Math.sin(s * 17) * 0.045 * t + 0.1 * Math.sin(t * Math.PI) + t * 0.12;
    position.setXYZ(i, Math.sin(a) * 0.112 * r, 1.676 - t * (0.23 - 0.09 * s * s) + 0.012 * s * s, Math.cos(a) * 0.136 * r + 0.045);
  }
  geometry.computeVertexNormals();
  const joints = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    joints[i * 4] = Math.max(0, bone);
    weights[i * 4] = 1;
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  return geometry;
}

const veilMaterial = (): THREE.Material =>
  new THREE.MeshStandardMaterial({ color: 0x7a2f8e, transparent: true, opacity: 0.8, side: THREE.DoubleSide, roughness: 0.55 });
