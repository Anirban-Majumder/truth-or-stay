import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Box, Layout, Motion, Prop, Vec3 } from '../shared/layout.ts';
import { reachOf, type Reach, type Stance, type Target } from '../shared/reach.ts';
import { isStatic, isStaticBox } from '../shared/static.ts';
import { asset } from '../assets.ts';
import { Actors } from './actors.ts';
import { aim, rayBox } from './aim.ts';
import { bakedMeshes, loadBaked } from './baked.ts';
import { buildDecor } from './decor.ts';
import { beam, dust, embers, flames, Pings, smoke } from './fx.ts';
import { Lighting } from './lighting.ts';
import { boxUV, namedMaterial, texturesLoaded } from './materials.ts';
import { freeze, mergeStatic, standalone } from './merge.ts';
import { Opening } from './openings.ts';
import type { Settings } from './quality.ts';
import { flatten } from './plain.ts';
import { buildSigns } from './signs.ts';

export type Pointed = { kind: 'thing' | 'npc'; id: string; label: string; reach: Reach };

type Flagged = { showIf?: string; hideIf?: string };
type Conditional = Flagged & { object: THREE.Object3D };
type Moving = { motion: Motion; node: THREE.Object3D; position: THREE.Vector3; rotation: THREE.Euler; amount: number; goal: number };
type Aimed = Target & { id: string; label: string; at: Vec3; size: Vec3; kind: 'thing' | 'npc' };

/** Farther than this, nobody can tell that a figure moves only a few times a second. */
const FAR = 14;
const radians = THREE.MathUtils.degToRad;

// Models and textures are all loaded by three.js, whoever asks for them.
THREE.DefaultLoadingManager.setURLModifier(asset);

export class World {
  readonly scene = new THREE.Scene();
  readonly layout: Layout;
  readonly actors: Actors;
  readonly pings: Pings;
  lighting!: Lighting;
  private settings: Settings;
  private conditional: Conditional[] = [];
  private openings: Opening[] = [];
  private moving: Moving[] = [];
  private flags: ReadonlySet<string> = new Set();
  private lightboxGlow: THREE.MeshStandardMaterial | null = null;
  /** The parts of the night of the fire that fill the air. */
  private burning = uniform(0);
  private air: THREE.Object3D[] = [];
  private beams = uniform(0);
  private beamMeshes: THREE.Object3D[] = [];
  private frustum = new THREE.Frustum();
  private view = new THREE.Matrix4();
  private body = new THREE.Sphere(new THREE.Vector3(), 1.4);
  private eye = new THREE.Vector3();
  private solids: Box[] = [];
  private things: Aimed[] = [];

  constructor(layout: Layout, settings: Settings) {
    this.layout = layout;
    this.settings = settings;
    this.actors = new Actors(layout, this.scene);
    this.pings = new Pings(this.scene);
  }

  get dark(): boolean {
    return this.layout.id === 'ward';
  }

  async load(renderer: THREE.WebGPURenderer): Promise<this> {
    const { layout, scene } = this;
    const baked = await loadBaked(layout.id);
    this.lighting = new Lighting(scene, layout, this.settings, baked?.info ?? null, [this.actors.lanternLight]);
    if (baked?.info.ambient !== undefined) this.lighting.bakedAmbient = baked.info.ambient;
    this.environment(renderer);

    const still: THREE.Object3D[] = [];
    const work: Promise<unknown>[] = [this.actors.load()];
    if (baked) for (const mesh of bakedMeshes(layout.id, baked, this.lighting.live, this.lighting.level)) this.fix(mesh);
    for (const box of layout.boxes) {
      if (!box.mat || box.mat === 'fire') continue;
      if (!isStaticBox(box)) this.opening(box);
      else if (!baked) still.push(this.boxMesh(box));
    }
    for (const item of buildDecor(layout.id)) {
      const { showIf, hideIf } = item.userData as Flagged;
      if (showIf || hideIf) this.add(item, { ...(showIf && { showIf }), ...(hideIf && { hideIf }) });
      else still.push(item);
    }
    for (const sign of buildSigns(layout.id)) this.add(sign.mesh, sign as Flagged);
    for (const prop of layout.props) {
      if (isStatic(prop, layout)) {
        if (!baked) work.push(this.copy(prop).then((object) => still.push(object)));
      } else work.push(this.prop(prop, still));
    }
    this.atmosphere();
    await Promise.all(work);
    for (const mesh of mergeStatic(still)) this.fix(mesh);
    await texturesLoaded();
    this.setFlags(this.flags, true);
    return this;
  }

  /** Prepares the shaders of everything that is still hidden, or the game would stall the moment it appears. */
  async warm(compile: () => Promise<unknown>): Promise<void> {
    const before: [THREE.Object3D, boolean, boolean][] = [];
    this.scene.traverse((node) => {
      // A light that is off is off on purpose: showing it would make shaders for a set of lights that never occurs.
      if ((node as THREE.Light).isLight) return;
      before.push([node, node.visible, node.frustumCulled]);
      node.visible = true;
      node.frustumCulled = false;
    });
    await compile();
    for (const [node, visible, culled] of before) {
      node.visible = visible;
      node.frustumCulled = culled;
    }
  }

  /** Adds something that will never move. */
  private fix(object: THREE.Object3D): void {
    object.traverse((node) => {
      // Nobody misses the shadow of a drawer knob, and each would be one more draw call.
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh || !mesh.castShadow) return;
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      if (mesh.geometry.boundingSphere!.radius < 0.3) mesh.castShadow = false;
    });
    object.removeFromParent();
    this.scene.add(object);
    freeze(object);
  }

  private add(object: THREE.Object3D, { showIf, hideIf }: Flagged): void {
    this.fix(object);
    if (showIf || hideIf) this.conditional.push({ object, ...(showIf && { showIf }), ...(hideIf && { hideIf }) });
  }

  /** Something for brass and steel to reflect. */
  private environment(renderer: THREE.WebGPURenderer): void {
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = this.dark ? 0.035 : 0.16;
    pmrem.dispose();
  }

  /** What hangs in the air: dust, and later the fire. */
  private atmosphere(): void {
    const { particles } = this.settings;
    this.scene.add(this.dark ? dust(150 * particles, 0xb8d0d8, 0.42) : dust(150 * particles, 0xffd9a0, 0.4));
    if (this.dark) {
      this.air = [embers(110 * particles, this.burning)];
      if (this.settings.quality !== 'low') this.air.push(smoke(20 * particles, this.burning));
    } else {
      // From each lamp over the wire, through it, and out before the floor.
      for (const { at, showIf } of this.layout.lamps) {
        if (showIf !== 'lights:wire') continue;
        this.beamMeshes.push(beam(new THREE.Vector3(...at), new THREE.Vector3(at[0] * 0.94, 0.6, at[2]), 1.5, 0xffe2b0, this.beams));
      }
    }
    for (const object of [...this.air, ...this.beamMeshes]) {
      object.visible = false;
      this.scene.add(object);
    }
    // One draw for every place that burns under the same flag.
    const fires = new Map<string, Box[]>();
    for (const box of this.layout.boxes) {
      if (box.mat !== 'fire') continue;
      const key = `${box.showIf ?? ''}|${box.hideIf ?? ''}`;
      fires.set(key, [...(fires.get(key) ?? []), box]);
    }
    for (const boxes of fires.values()) this.add(flames(boxes, 0.6 + particles * 0.5), boxes[0]!);
  }

  private boxMesh(box: Box): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(...box.size);
    boxUV(geometry, box.mat!, new THREE.Vector3(...box.at));
    const mesh = new THREE.Mesh(geometry, namedMaterial(box.mat!) ?? new THREE.MeshStandardMaterial({ color: 0x555555 }));
    mesh.position.set(...box.at);
    mesh.receiveShadow = true;
    mesh.castShadow = box.size[1] < 2 && box.at[1] > 0;
    return mesh;
  }

  private opening(box: Box): void {
    const opening = new Opening(box, this.boxMesh(box));
    this.openings.push(opening);
    this.scene.add(opening.root);
  }

  private static models = new Map<string, Promise<THREE.Group>>();

  private static model(name: string): Promise<THREE.Group> {
    let model = World.models.get(name);
    if (model) return model;
    model = new GLTFLoader().loadAsync(`/models/${name}.glb`).then(({ scene }) => {
      scene.updateMatrixWorld(true);
      const done = new Set<THREE.BufferGeometry>();
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        const own = mesh.material as THREE.MeshStandardMaterial;
        const textured = namedMaterial(own.name);
        if (!textured) {
          flatten(mesh);
          return;
        }
        if (!done.has(mesh.geometry)) boxUV(mesh.geometry, own.name, mesh.getWorldPosition(new THREE.Vector3()));
        done.add(mesh.geometry);
        mesh.material = textured;
      });
      return scene;
    }).catch((error: unknown) => {
      // Leaves a gap, not a black screen.
      console.error(`Model ${name}: ${String(error)}`);
      return new THREE.Group();
    });
    World.models.set(name, model);
    return model;
  }

  private async copy(prop: Prop): Promise<THREE.Object3D> {
    const model = await World.model(prop.model);
    const object = model.clone(true);
    object.position.set(...prop.at);
    object.rotation.y = radians(prop.rot ?? 0);
    return object;
  }

  /** The parts of a prop that move. Its casing joins `still`, unless the whole prop comes and goes. */
  private async prop(prop: Prop, still: THREE.Object3D[]): Promise<void> {
    const whole = await this.copy(prop);
    const motions = this.layout.motions.filter((m) => m.prop === prop.id);
    const parts = new Set<THREE.Object3D>();
    const bones = new Map<THREE.Object3D, THREE.Group>();
    const mine: Moving[] = [];
    for (const motion of motions) {
      const node = whole.getObjectByName(motion.part);
      if (!node) {
        console.error(`No part "${motion.part}" in ${prop.model}`);
        continue;
      }
      parts.add(node);
      mine.push({ motion, node, position: node.position.clone(), rotation: node.rotation.clone(), amount: 0, goal: 0 });
    }
    // Joins the casing, and each moving part, into as few pieces as their materials allow.
    whole.updateMatrixWorld(true);
    const group = new THREE.Group();
    const loose = (node: THREE.Object3D, into: THREE.Object3D[]): void => {
      if ((node as THREE.Mesh).isMesh) into.push(standalone(node));
      for (const child of node.children) if (!parts.has(child)) loose(child, into);
    };
    const casing: THREE.Object3D[] = [];
    if (!parts.has(whole)) loose(whole, casing);
    const stays = !prop.showIf && !prop.hideIf && prop.model !== 'lightbox';
    if (stays) still.push(...casing);
    else if (casing.length) group.add(...mergeStatic(casing));
    for (const part of parts) {
      const pieces: THREE.Object3D[] = [];
      loose(part, pieces);
      const inside = part.matrixWorld.clone().invert();
      const joined = pieces.length ? mergeStatic(pieces) : [];
      for (const piece of joined) piece.applyMatrix4(inside);
      // An empty frame keeps the axes the motion is meant in: a part inside another moves along with it.
      const bone = new THREE.Group();
      bone.position.copy(part.position);
      bone.rotation.copy(part.rotation);
      bone.scale.copy(part.scale);
      if (joined.length) bone.add(...joined);
      bones.set(part, bone);
    }
    for (const [part, bone] of bones) {
      let above = part.parent;
      while (above && !parts.has(above)) above = above.parent;
      const frame = new THREE.Group();
      const matrix = part.parent!.matrixWorld.clone();
      if (above) matrix.premultiply(above.matrixWorld.clone().invert());
      matrix.decompose(frame.position, frame.quaternion, frame.scale);
      frame.add(bone);
      (above ? bones.get(above)! : group).add(frame);
    }
    for (const moving of mine) moving.node = bones.get(moving.node)!;
    this.moving.push(...mine);
    if (prop.model === 'lightbox') this.lightbox(group);
    this.add(group, prop);
  }

  private lightbox(object: THREE.Object3D): void {
    object.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const own = mesh.material as THREE.MeshStandardMaterial;
      if (own.name !== 'lightbox') return;
      this.lightboxGlow = own.clone();
      this.lightboxGlow.emissive.set(0x8fb6c8);
      this.lightboxGlow.emissiveIntensity = 0;
      mesh.material = this.lightboxGlow;
    });
  }

  private shown({ showIf, hideIf }: Flagged): boolean {
    return (!showIf || this.flags.has(showIf)) && !(hideIf && this.flags.has(hideIf));
  }

  /** Opens whatever the flags say is open. `instant` skips the animation, for joining mid-game. */
  setFlags(flags: Iterable<string>, instant = false): void {
    this.flags = new Set(flags);
    for (const item of this.conditional) item.object.visible = this.shown(item);
    for (const opening of this.openings) opening.set(this.flags, instant);
    for (const part of this.moving) {
      part.goal = this.flags.has(part.motion.flag) ? 1 : 0;
      if (instant) part.amount = part.goal;
    }
    for (const { node } of this.moving) this.pose(node);
    if (this.lightboxGlow) this.lightboxGlow.emissiveIntensity = this.flags.has('power') ? 1.3 : 0;
    this.lighting.setFlags(this.flags, instant);
    this.actors.setFlags(this.flags, instant);
    if (instant) {
      this.burning.value = this.flags.has('night') ? 1 : 0;
      this.beams.value = this.flags.has('lights:wire') ? BEAM : 0;
    }
    this.solids = this.layout.boxes.filter((b) => b.solid !== false && this.shown(b));
    this.things = this.layout.interactables.filter((i) => this.shown(i)).map((i) => ({ ...i, kind: 'thing' }));
  }

  /** Several motions may act on one part, one after the other: a bolt first, then the door. */
  private pose(node: THREE.Object3D): void {
    const own = this.moving.filter((m) => m.node === node);
    node.position.copy(own[0]!.position);
    node.rotation.copy(own[0]!.rotation);
    for (const { motion, amount } of own) {
      const ease = amount * amount * (3 - 2 * amount);
      const [mx, my, mz] = motion.move ?? [0, 0, 0];
      const [rx, ry, rz] = motion.turn ?? [0, 0, 0];
      node.position.x += mx * ease;
      node.position.y += my * ease;
      node.position.z += mz * ease;
      node.rotation.x += radians(rx) * ease;
      node.rotation.y += radians(ry) * ease;
      node.rotation.z += radians(rz) * ease;
    }
    node.updateMatrix();
  }

  update(seconds: number, camera: THREE.PerspectiveCamera): void {
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    for (const part of this.moving) {
      if (part.amount === part.goal) continue;
      part.amount = THREE.MathUtils.clamp(part.amount + Math.sign(part.goal - part.amount) * seconds * 1.4, 0, 1);
      this.pose(part.node);
    }
    for (const opening of this.openings) opening.update(seconds);
    this.actors.update(seconds, this.eye, this.idle);
    this.lighting.sink(this.actors.onRound || this.belling);
    this.lighting.update(seconds, this.eye);
    this.pings.update(seconds, this.eye);

    const burn = this.flags.has('night') ? 1 : 0;
    this.burning.value += THREE.MathUtils.clamp(burn - this.burning.value, -seconds, seconds * 0.4);
    for (const object of this.air) object.visible = this.burning.value > 0.01;
    const lit = this.flags.has('lights:wire') ? BEAM : 0;
    this.beams.value += THREE.MathUtils.clamp(lit - this.beams.value, -seconds, seconds * 0.5);
    for (const object of this.beamMeshes) object.visible = this.beams.value > 0.001;
  }

  /** The bell has gone, but nobody walks yet. */
  belling = false;

  /** Whether a figure here is too far off, or out of view, to be worth moving every frame. */
  readonly idle = (at: THREE.Vector3): boolean => {
    if (at.distanceToSquared(this.eye) > FAR * FAR) return true;
    this.body.center.copy(at).y += 0.9;
    return !this.frustum.intersectsSphere(this.body);
  };

  /** What the crosshair is on, and whether it can be used from here. */
  pointed(eye: Vec3, direction: Vec3, stance: Stance): Pointed | null {
    const entries: Aimed[] = [];
    for (const thing of this.things) if (rayBox(eye, direction, thing.at, thing.size) !== null) entries.push(thing);
    for (const actor of this.actors.all.values()) {
      const { spot, character } = actor;
      if (!this.actors.present(actor)) continue;
      const { x, y, z } = character.root.position;
      const [height, middle] = spot.crouch ? [0.8, 0.4] : spot.look === 'dog' ? [0.6, 0.3] : [1.8, 0.9];
      entries.push({
        kind: 'npc',
        id: spot.id,
        label: spot.look === 'dog' ? `Pet ${spot.name}` : `Talk to ${spot.name.replace(/^The /, 'the ')}`,
        at: [x, Math.max(0, y) + middle, z],
        size: spot.crouch ? [0.8, height, 0.8] : [0.6, height, 0.6],
        reach: spot.reach ?? 2.2,
        crouch: spot.crouch ?? false,
      });
    }
    if (!entries.length) return null;
    // Somebody low on the floor must not take the place of what a standing player reads above him.
    const usable = entries.filter((entry) => reachOf(entry, stance) === 'ok');
    const hit = aim(eye, direction, usable, this.solids) ?? aim(eye, direction, entries, this.solids);
    if (!hit) return null;
    const reach = reachOf(hit, stance);
    return reach === 'far' ? null : { kind: hit.kind, id: hit.id, label: hit.label, reach };
  }
}

const BEAM = 0.2;
