import * as THREE from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { COSTUMES, dress, type Look } from './costumes.ts';
import { ghostMaterials, ghostUniforms, livingMaterial } from './people.ts';

export type { Look } from './costumes.ts';

/** The people are about 3.2 units tall, the dog about 2.6. This makes them life sized. */
const SCALE = 0.53;
const DOG_SCALE = 0.15;

const loader = new GLTFLoader();
const files = new Map<string, Promise<GLTF>>();
const dressed = new Map<string, THREE.BufferGeometry>();

function load(model: string): Promise<GLTF> {
  let file = files.get(model);
  if (!file) files.set(model, (file = loader.loadAsync(`/models/characters/${model}.glb`)));
  return file;
}

/** Body tint and eye colour. */
const GHOSTS: Partial<Record<Look, [number, number]>> = {
  'ghost-nurse': [0x9fdcf2, 0xf2ffff],
  'ghost-patient': [0x9fe8c4, 0xf0fff4],
  'ghost-doctor': [0xff4a36, 0xfff0c0],
  'ghost-lady': [0xc9bdf0, 0xffffff],
  'ghost-man': [0x9fc0e8, 0xffffff],
  'ghost-girl': [0xf0b8d0, 0xffffff],
};

const once = new Set(['SitDown', 'Jump']);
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
  private floor: THREE.UniformNode<'float', number>;
  private body: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private playing = '';
  private veil: THREE.Object3D | null = null;
  private head: THREE.Object3D | null = null;
  private hips: THREE.Object3D | null = null;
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
    const { presence, floor } = ghostUniforms();
    this.presence = presence;
    this.floor = floor;
  }

  async load(): Promise<this> {
    const file = await load(this.model);
    const body = clone(file.scene);
    const [sx, sy, sz] = COSTUMES[this.look].scale ?? [1, 1, 1];
    const scale = this.look === 'dog' ? DOG_SCALE : SCALE;
    body.scale.set(scale * sx, scale * sy, scale * sz);

    const skins: THREE.SkinnedMesh[] = [];
    body.traverse((node) => {
      if ((node as THREE.SkinnedMesh).isSkinnedMesh) skins.push(node as THREE.SkinnedMesh);
    });
    const key = `${this.look} ${this.model} ${this.shirt}`;
    let geometry = dressed.get(key);
    if (!geometry) dressed.set(key, (geometry = dress(this.look, skins, this.shirt)));

    const tint = GHOSTS[this.look];
    const ghost = tint && ghostMaterials(...tint, this.presence, this.floor);
    const first = skins[0]!;
    const figure = (material: THREE.Material, shape: THREE.BufferGeometry): THREE.SkinnedMesh => {
      const mesh = new THREE.SkinnedMesh(shape, material);
      mesh.bind(first.skeleton, first.bindMatrix);
      first.parent!.add(mesh);
      mesh.position.copy(first.position);
      mesh.quaternion.copy(first.quaternion);
      mesh.scale.copy(first.scale);
      // Generous and fixed: the bounds of a skinned mesh are only right in its rest pose, and dear to work out.
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 2.9);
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
    if (this.look === 'teller') this.veil = figure(veilMaterial(), veil(first.skeleton.bones.indexOf(this.head as THREE.Bone)));
    for (const skin of skins) skin.removeFromParent();

    this.body = body;
    this.root.add(body);
    this.mixer = new THREE.AnimationMixer(body);
    for (const clip of file.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    this.play(this.playing || 'Idle', true);
    if (this.lying) this.lie();
    return this;
  }

  unveil(): void {
    if (this.veil) this.veil.visible = false;
  }

  /** Flat on the belly, head up, looking out along the way the figure faces. The root is under the chin. */
  lie(): void {
    this.lying = true;
    if (!this.body) return;
    this.body.scale.multiplyScalar(0.8);
    this.body.rotation.x = Math.PI / 2 - 0.05;
    this.body.position.set(0, 0.12, -0.95);
  }

  /** Switches animation with a short blend. `SitDown` stays seated at its last frame. */
  play(name: string, now = false): void {
    if (name === this.playing && !now) return;
    const next = this.actions.get(name) ?? this.actions.get('Walk');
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
      if (name === 'SitDown') next.time = next.getClip().duration;
      this.mixer?.update(0);
    } else if (previous && previous !== next) previous.crossFadeTo(next, 0.2, false);
  }

  /** Freezes a clip part of the way through, as a pose. */
  hold(name: string, part: number): void {
    const action = this.actions.get(name);
    if (this.playing === `${name}@` || !action) return;
    const previous = this.actions.get(this.playing);
    this.playing = `${name}@`;
    action.reset().play();
    action.time = action.getClip().duration * part;
    action.paused = true;
    for (const other of this.actions.values()) if (other !== action && other !== previous) other.stop();
    if (previous) previous.crossFadeTo(action, 0.18, false);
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
    const eyes = this.lying ? 0.35 : this.look === 'dog' ? 0.32 : this.playing === 'SitDown' ? 1 : 1.4;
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
    if (this.ghost) this.floor.value = this.root.position.y - (this.lying ? 0.7 : this.playing === 'SitDown' ? 0.35 : 0);
    if (this.look === 'dog' && this.hips) {
      this.wag += elapsed * (this.gaze.toYaw || this.gaze.toPitch ? 17 : 4);
      this.hips.rotation.z += Math.sin(this.wag) * 0.1;
    }
    this.turnHead(elapsed);
  }

  private turnHead(seconds: number): void {
    const { gaze, head } = this;
    const ease = 1 - Math.exp(-seconds * 5);
    gaze.yaw += (gaze.toYaw - gaze.yaw) * ease;
    gaze.pitch += (gaze.toPitch - gaze.pitch) * ease;
    if (this.lying) {
      // Both hands flat on the floor beside the face.
      this.arms ??= [this.bone('UpperArm.L'), this.bone('UpperArm.R')].map((arm) => arm && { arm, rest: arm.quaternion.clone() });
      this.arms.forEach((entry, i) => {
        if (!entry) return;
        entry.arm.quaternion.copy(entry.rest);
        this.twist(entry.arm, nod.setFromAxisAngle(up, i ? 2.55 : -2.55));
      });
    }
    const tilt = this.lying ? Math.PI / 2 - 0.12 : 0;
    if (!head || Math.abs(gaze.yaw) + Math.abs(gaze.pitch) + tilt < 0.01) return;
    this.twist(head, nod.setFromAxisAngle(up, gaze.yaw).multiply(tip.setFromAxisAngle(right, -gaze.pitch - tilt)));
  }
  private arms: ({ arm: THREE.Object3D; rest: THREE.Quaternion } | null)[] | null = null;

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
    return out.copy(this.root.position).setY(this.root.position.y + 1.4);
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
    const a = s * 1.5;
    const fold = Math.sin(s * 17) * 0.022 * t;
    const r = 0.57 + 0.05 * Math.sin(t * Math.PI) + fold - t * 0.08 * Math.abs(s);
    position.setXYZ(i, Math.sin(a) * r, 2.47 - t * (0.72 - 0.25 * s * s) + 0.05 * s * s, Math.cos(a) * r - 0.02);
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
