import * as THREE from 'three/webgpu';
import { sfx } from '../audio.ts';
import type { Layout, NpcSpot, Vec3 } from '../shared/layout.ts';
import { patrolAt } from '../shared/patrol.ts';
import { Character } from './characters.ts';
import { trail } from './fx.ts';
import { sourceOf, type Source } from './lights.ts';

export type Actor = {
  spot: NpcSpot;
  character: Character;
  home: THREE.Vector3;
  goal: THREE.Vector3 | null;
  linger: number;
  away: number;
  /** Fades ghosts in and out. */
  shown: boolean;
};

const HAUNT = 3.2;
const step = new THREE.Vector3();
const forward = new THREE.Vector3();

/** Everybody in the room who is not a player: they idle, watch, point things out, and one of them walks his round. */
export class Actors {
  readonly all = new Map<string, Actor>();
  /** Dr Harrow away from his desk: on his round, or standing where the lights have just failed. */
  private walker: Character | null = null;
  private lantern: THREE.Group | null = null;
  readonly lanternLight: Source;
  private round: { phase: 'bell' | 'walk'; ms: number } | null = null;
  private haunting = 0;
  private stride = 0;
  private elapsed = 0;
  private layout: Layout;
  private scene: THREE.Scene;
  private flags: ReadonlySet<string> = new Set();

  constructor(layout: Layout, scene: THREE.Scene) {
    this.layout = layout;
    this.scene = scene;
    this.lanternLight = sourceOf({ at: [0, -9, 0], color: 0xff5a2a, intensity: 9, distance: 9, flicker: true }, 3);
    this.lanternLight.on = false;
  }

  async load(): Promise<void> {
    const people = this.layout.npcs.map((spot) => this.add(spot));
    if (this.layout.id === 'ward') people.push(this.addWalker());
    await Promise.all(people);
  }

  private async add(spot: NpcSpot): Promise<void> {
    const character = await new Character(spot.model, spot.look).load();
    const { root } = character;
    root.position.set(...spot.at);
    root.rotation.y = THREE.MathUtils.degToRad(spot.rot);
    if (character.ghost) root.add(trail(0xcfe8f0, character.presence));
    if (spot.look === 'ghost-patient' && spot.crouch) {
      // Under a bed: flat on the floor, his face just clear of the edge.
      character.lie();
      forward.set(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y));
      root.position.addScaledVector(forward, 1).setY(0);
    } else if (spot.pose) character.play(spot.pose, true);
    root.visible = false;
    this.scene.add(root);
    this.all.set(spot.id, { spot, character, home: root.position.clone(), goal: null, linger: 0, away: 0, shown: false });
  }

  private async addWalker(): Promise<void> {
    this.walker = await new Character('doctor', 'ghost-doctor').load();
    this.walker.root.visible = false;
    this.walker.presence.value = 0;
    this.walker.root.add(trail(0xff6a50, this.walker.presence));
    const lantern = new THREE.Group();
    const iron = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.5, metalness: 0.6 });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.15, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a20).multiplyScalar(3) }));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.07, 12), iron);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.03, 12), iron);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.007, 6, 18), iron);
    glass.position.y = -0.2;
    cap.position.y = -0.09;
    foot.position.y = -0.29;
    ring.position.y = -0.01;
    lantern.add(glass, cap, foot, ring);
    lantern.visible = false;
    this.lantern = lantern;
    this.scene.add(this.walker.root, lantern);
  }

  /** Whether he is there to be seen and spoken to. */
  present(actor: Actor): boolean {
    const { spot } = actor;
    if (this.round && spot.id === this.layout.patrol?.npc) return false;
    return (!spot.showIf || this.flags.has(spot.showIf)) && !(spot.hideIf && this.flags.has(spot.hideIf));
  }

  setFlags(flags: ReadonlySet<string>, instant: boolean): void {
    this.flags = flags;
    if (instant) {
      for (const actor of this.all.values()) {
        actor.shown = actor.character.root.visible = this.present(actor);
        actor.character.presence.value = actor.shown ? 1 : 0;
      }
    }
    if (flags.has('zora-unveiled')) this.all.get('zora')?.character.unveil();
  }

  /** Sends somebody to point something out, then back. */
  lead(npc: string, thing: string): void {
    const actor = this.all.get(npc);
    const target = this.layout.interactables.find((i) => i.id === thing);
    // Whoever is sitting stays sitting, and looks that way instead.
    if (!actor || !target || actor.spot.pose || actor.spot.crouch) return;
    const to = new THREE.Vector3(target.at[0], actor.home.y, target.at[2]);
    const back = actor.home.clone().sub(to).setY(0);
    const gap = Math.min(1.1, back.length());
    actor.goal = to.add(back.normalize().multiplyScalar(gap));
    actor.linger = 5;
    actor.away = 1;
  }

  /** Dr Harrow stands there for a moment while the lights fail. */
  haunt(at: Vec3 | undefined, eye: THREE.Vector3): void {
    if (!this.walker || this.round) return;
    this.haunting = HAUNT;
    const root = this.walker.root;
    if (at) root.position.set(at[0], 0, at[2]);
    else root.position.set(0, 0, eye.z > -1 ? -6.6 : 6.2);
    this.walker.play('Idle', true);
  }

  patrol(phase: 'bell' | 'walk' | 'gone', ms: number): void {
    if (!this.layout.patrol || !this.walker) return;
    if (phase === 'gone') {
      this.round = null;
      return;
    }
    this.haunting = 0;
    this.round = { phase, ms };
    if (phase === 'walk') this.walker.play('Walk', true);
  }

  get onRound(): boolean {
    return this.round?.phase === 'walk';
  }

  /** `idle` says whether a point is too far away or out of view to be worth full animation. */
  update(seconds: number, eye: THREE.Vector3, idle: (at: THREE.Vector3) => boolean): void {
    this.elapsed += seconds;
    for (const actor of this.all.values()) this.act(actor, seconds, eye, idle(actor.character.root.position));
    if (this.walker) this.walk(this.walker, seconds, eye);
  }

  private walk(walker: Character, seconds: number, eye: THREE.Vector3): void {
    const { root, presence } = walker;
    let there = 0;
    if (this.round?.phase === 'walk') {
      this.round.ms += seconds * 1000;
      const place = patrolAt(this.layout.patrol!, this.round.ms);
      if (place) {
        there = 1;
        step.set(...place.at);
        const travelled = root.visible ? step.distanceTo(root.position) : 0;
        root.position.copy(step);
        const gap = place.facing - root.rotation.y;
        if (!root.visible) root.rotation.y = place.facing;
        root.rotation.y += Math.atan2(Math.sin(gap), Math.cos(gap)) * Math.min(1, seconds * 5);
        this.stride += travelled;
        if (this.stride > 0.72) {
          this.stride = 0;
          sfx('patrol-step', { at: place.at });
        }
        walker.lookAt(root.position.distanceTo(eye) < 6 ? eye : null);
      } else this.round = null;
    } else if (this.haunting > 0) {
      this.haunting -= seconds;
      there = Math.min(1, this.haunting, (HAUNT - this.haunting) * 3);
      root.rotation.y = Math.atan2(eye.x - root.position.x, eye.z - root.position.z);
    }
    presence.value += THREE.MathUtils.clamp(there - presence.value, -seconds * 1.2, seconds * 1.2);
    root.visible = presence.value > 0.01;
    walker.update(seconds);

    const lantern = this.lantern!;
    lantern.visible = this.lanternLight.on = root.visible && presence.value > 0.3;
    if (!lantern.visible) return;
    const fist = walker.bone('Fist.R');
    if (fist) fist.getWorldPosition(lantern.position);
    lantern.rotation.set(Math.sin(this.elapsed * 3.1) * 0.12, root.rotation.y, Math.sin(this.elapsed * 2.3) * 0.1);
    this.lanternLight.at.copy(lantern.position);
    this.lanternLight.at.y -= 0.2;
  }

  private act(actor: Actor, seconds: number, eye: THREE.Vector3, idle: boolean): void {
    const { character, spot } = actor;
    const { root, presence } = character;
    actor.shown = this.present(actor);
    if (character.ghost) {
      presence.value = THREE.MathUtils.clamp(presence.value + (actor.shown ? seconds : -seconds) * 0.9, 0, 1);
      root.visible = presence.value > 0.01;
    } else root.visible = actor.shown;
    if (!root.visible) return;

    const destination = actor.goal ?? (actor.away ? actor.home : null);
    let facing: number | null = null;
    if (destination) {
      step.copy(destination).sub(root.position).setY(0);
      const distance = step.length();
      if (distance > 0.04) {
        root.position.add(step.multiplyScalar(Math.min(1, (seconds * 1.5) / distance)));
        facing = Math.atan2(step.x, step.z);
        if (!character.ghost) character.play('Walk');
      } else if (actor.goal) {
        character.play('Idle');
        actor.linger -= seconds;
        if (actor.linger <= 0) actor.goal = null;
      } else {
        actor.away = 0;
        character.play('Idle');
      }
    }
    const dx = eye.x - root.position.x;
    const dz = eye.z - root.position.z;
    const near = Math.hypot(dx, dz) < 4;
    character.lookAt(near ? eye : null);
    // Whoever stands turns the whole body to a visitor, and back to the old place afterwards.
    if (facing === null && !spot.pose && !spot.crouch) facing = near && Math.hypot(dx, dz) < 3 ? Math.atan2(dx, dz) : THREE.MathUtils.degToRad(spot.rot);
    if (facing !== null) {
      const gap = facing - root.rotation.y;
      root.rotation.y += Math.atan2(Math.sin(gap), Math.cos(gap)) * Math.min(1, seconds * 4);
    }
    if (character.ghost && !spot.pose && !spot.crouch) root.position.y = actor.home.y + 0.07 + Math.sin(this.elapsed * 1.1) * 0.05;
    character.update(seconds, idle);
  }
}
