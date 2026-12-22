import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER, STEP } from './shared/constants.ts';
import type { Box, Layout, Vec3 } from './shared/layout.ts';

let ready: Promise<void> | null = null;
/** Only ever once: a second start would pull the first one's memory from under a walker. */
export function initPhysics(): Promise<void> {
  ready ??= RAPIER.init().catch((error: unknown) => {
    ready = null;
    throw error;
  });
  return ready;
}

export type Input = { x: number; z: number; jump: boolean; crouch: boolean };

const halfOf = (height: number): number => height / 2 - PLAYER.radius;
const upright = { x: 0, y: 0, z: 0, w: 1 };

/** How quickly a body reaches the speed it wants, in m/s per second. */
const START = 20;
const STOP = 26;
const AIR = 9;
/** Seconds after stepping off an edge, or before landing, in which a jump still counts. */
const GRACE = 0.1;

/** How far the controller keeps from everything. */
const GAP = 0.01;

const shown = (box: Box, flags: ReadonlySet<string>): boolean => (!box.showIf || flags.has(box.showIf)) && !(box.hideIf && flags.has(box.hideIf));

/** The local player's body in a room: walks, jumps, crouches, and cannot stand up under things. */
export class Walker {
  feet: Vec3;
  /** Where the feet were one step ago, for drawing between steps. */
  before: Vec3;
  crouched = false;
  grounded = false;
  private world = new RAPIER.World({ x: 0, y: -PLAYER.gravity, z: 0 });
  private body: RAPIER.Collider;
  private controller: RAPIER.KinematicCharacterController;
  private conditional = new Map<Box, RAPIER.Collider | null>();
  private boxes = new Map<number, Box>();
  private rise = 0;
  private vx = 0;
  private vz = 0;
  /** Steps in a row that something has stood in the way. */
  private held = 0;
  private sinceGround = 1;
  private sinceJump = 1;

  constructor(layout: Layout) {
    const none = new Set<string>();
    for (const box of layout.boxes) {
      if (box.solid === false) continue;
      const collider = shown(box, none) ? this.solid(box) : null;
      if (box.hideIf || box.showIf) this.conditional.set(box, collider);
    }
    this.feet = [...layout.spawn.at];
    this.before = [...this.feet];
    this.body = this.world.createCollider(RAPIER.ColliderDesc.capsule(halfOf(PLAYER.height), PLAYER.radius));
    this.controller = this.world.createCharacterController(GAP);
    this.controller.enableAutostep(0.2, 0.15, false);
    this.controller.enableSnapToGround(0.2);
    this.controller.setMaxSlopeClimbAngle(Math.PI / 4);
    this.place(this.feet);
    this.world.step();
  }

  private solid(box: Box): RAPIER.Collider {
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(box.size[0] / 2, box.size[1] / 2, box.size[2] / 2).setTranslation(...box.at),
    );
    this.boxes.set(collider.handle, box);
    return collider;
  }

  /** Removes doors that have been opened, and adds what has appeared. */
  setFlags(flags: ReadonlySet<string>): void {
    let changed = false;
    for (const [box, collider] of this.conditional) {
      const wanted = shown(box, flags);
      if (wanted === !!collider) continue;
      if (collider) {
        this.boxes.delete(collider.handle);
        this.world.removeCollider(collider, false);
      }
      this.conditional.set(box, wanted ? this.solid(box) : null);
      changed = true;
    }
    if (!changed) return;
    this.world.step();
    this.free();
  }

  /** Something appeared where the body stands: moves it to the nearest place with room. */
  private free(): void {
    const height = this.crouched ? PLAYER.crouchHeight : PLAYER.height;
    if (this.fits(this.feet, height)) return;
    const [x, y, z] = this.feet;
    let best: Vec3 | null = null;
    let nearest = Infinity;
    // Out to the side first, and up onto it only when that is no further.
    for (const lift of [0, 0.2, 0.4, 0.6, 0.9, 1.2, 1.6, 2]) {
      for (let r = 0; r <= 3; r += 0.1) {
        if (r + lift * 1.5 >= nearest) break;
        for (let i = 0; i < 16; i++) {
          const at: Vec3 = [x + Math.sin((i * Math.PI) / 8) * r, y + lift, z + Math.cos((i * Math.PI) / 8) * r];
          if (!this.fits(at, height)) continue;
          // Not through a wall, and not over a hole.
          const down = this.ray([at[0], at[1] + 0.3, at[2]], [0, -1, 0], lift + 0.7);
          if (down === null || (r > 0.3 && this.blocked([x, y, z], at))) continue;
          best = at;
          nearest = r + lift * 1.5;
          break;
        }
      }
    }
    if (best) this.teleport(best, this.crouched);
  }

  /** Whether a fixed wall stands between two places. What has just appeared does not count. */
  private blocked(from: Vec3, to: Vec3): boolean {
    const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
    const length = Math.hypot(dx, dz);
    const ray = new RAPIER.Ray({ x: from[0], y: from[1] + 0.4, z: from[2] }, { x: dx / length, y: 0, z: dz / length });
    const fixed = (c: RAPIER.Collider) => !this.boxes.get(c.handle)?.showIf;
    return !!this.world.castRay(ray, length, true, undefined, undefined, this.body, undefined, fixed);
  }

  teleport(feet: Vec3, crouched = false): void {
    this.rise = this.vx = this.vz = 0;
    this.sinceGround = this.sinceJump = 1;
    this.setCrouched(crouched);
    this.place([...feet]);
    this.surface();
    this.before = [...this.feet];
  }

  /** Advances one fixed step. `x` and `z` are a world direction of length 0 to 1. */
  step({ x, z, jump, crouch }: Input): void {
    this.before = this.feet;
    // Standing needs the full width: squeezed against the edge of a ceiling, the body would be pushed into the floor.
    if (crouch !== this.crouched && (crouch || this.fits(this.feet, PLAYER.height, 0))) this.setCrouched(crouch);

    this.sinceGround = this.grounded ? 0 : this.sinceGround + STEP;
    this.sinceJump = jump ? 0 : this.sinceJump + STEP;
    if (this.sinceJump <= GRACE && this.sinceGround <= GRACE && this.rise <= 0 && !this.crouched) {
      this.rise = PLAYER.jumpVelocity;
      this.sinceGround = this.sinceJump = 1;
    }
    this.rise -= PLAYER.gravity * STEP;

    const speed = this.crouched ? PLAYER.crouchSpeed : PLAYER.speed;
    const [dx, dz] = [x * speed - this.vx, z * speed - this.vz];
    const gap = Math.hypot(dx, dz);
    const change = (!this.grounded ? AIR : x || z ? START : STOP) * STEP;
    const k = gap > change ? change / gap : 1;
    this.vx += dx * k;
    this.vz += dz * k;

    const wanted = { x: this.vx * STEP, y: this.rise * STEP, z: this.vz * STEP };
    // Snapping down would cancel the first moment of a jump.
    if (this.rise > 0) this.controller.disableSnapToGround();
    else this.controller.enableSnapToGround(0.2);
    this.controller.computeColliderMovement(this.body, wanted);
    const moved = this.controller.computedMovement();
    if (this.grounded && this.rise <= 0) this.unstick(wanted, moved);
    this.grounded = this.controller.computedGrounded() && this.rise <= 0;
    // Landing stops the fall; a knock on the head stops the climb.
    if (this.grounded && this.rise < 0) this.rise = 0;
    if (this.rise > 0 && moved.y < wanted.y * 0.5) this.rise = 0;
    // A wall takes away the speed into it, so leaving it does not start with a lurch.
    const against = (a: number, b: number) => Math.abs(a) < Math.abs(b) * 0.5;
    this.held = against(moved.x, wanted.x) || against(moved.z, wanted.z) ? this.held + 1 : 0;
    if (this.held > 2) {
      if (against(moved.x, wanted.x)) this.vx = moved.x / STEP;
      if (against(moved.z, wanted.z)) this.vz = moved.z / STEP;
    }
    this.place([this.feet[0] + moved.x, this.feet[1] + moved.y, this.feet[2] + moved.z]);
    this.surface();
  }

  /**
   * On a flat floor the controller sometimes answers "no way through" for a single step, which shows as a stutter.
   * Asking again from a hair higher up tells that apart from a real wall.
   */
  private unstick(wanted: { x: number; z: number }, moved: { x: number; y: number; z: number }): void {
    const length = Math.hypot(wanted.x, wanted.z);
    const along = (m: { x: number; z: number }) => (m.x * wanted.x + m.z * wanted.z) / (length || 1);
    if (length < 1e-4 || along(moved) > length * 0.97) return;
    const [x, y, z] = this.feet;
    this.place([x, y + GAP, z]);
    this.controller.computeColliderMovement(this.body, { x: wanted.x, y: -GAP, z: wanted.z });
    const again = this.controller.computedMovement();
    this.place([x, y, z]);
    if (along(again) <= along(moved) + 1e-4) return;
    moved.x = again.x;
    moved.y = again.y + GAP;
    moved.z = again.z;
  }

  /** Keeps the gap below the feet that the controller needs: any closer to the floor and it stalls now and then. */
  private surface(): void {
    const [x, y, z] = this.feet;
    const down = this.ray([x, y + 0.25, z], [0, -1, 0], 0.26);
    if (down !== null && down > 0.05 && down < 0.2595) this.place([x, y + 0.25 + GAP - down, z]);
  }

  /** Whether a body this tall can be at `feet` without overlapping anything solid. */
  fits(feet: Vec3, height: number, slack = 0.02): boolean {
    // Slightly slimmer and raised, so touching the floor or a wall does not count.
    const radius = PLAYER.radius - slack;
    const shape = new RAPIER.Capsule(height / 2 - radius - 0.02, radius);
    const at = { x: feet[0], y: feet[1] + height / 2 + 0.02, z: feet[2] };
    return !this.world.intersectionWithShape(at, upright, shape, undefined, undefined, this.body);
  }

  /** Distance along a ray (of length 1) to the first solid thing, or null. */
  ray(from: Vec3, direction: Vec3, reach: number): number | null {
    const ray = new RAPIER.Ray({ x: from[0], y: from[1], z: from[2] }, { x: direction[0], y: direction[1], z: direction[2] });
    return this.world.castRay(ray, reach, true, undefined, undefined, this.body)?.timeOfImpact ?? null;
  }

  /** The material underfoot, or null when standing on furniture or nothing. */
  underfoot(): string | null {
    const [x, y, z] = this.feet;
    const ray = new RAPIER.Ray({ x, y: y + 0.2, z }, { x: 0, y: -1, z: 0 });
    const hit = this.world.castRay(ray, 0.6, true, undefined, undefined, this.body);
    return (hit && this.boxes.get(hit.collider.handle)?.mat) ?? null;
  }

  /** Whether there is a ceiling right above a crouching body, as in a duct. */
  cramped(): boolean {
    return this.crouched && !this.fits(this.feet, PLAYER.height);
  }

  dispose(): void {
    this.world.free();
  }

  private setCrouched(crouched: boolean): void {
    this.crouched = crouched;
    this.body.setHalfHeight(halfOf(crouched ? PLAYER.crouchHeight : PLAYER.height));
    this.place(this.feet);
  }

  private place(feet: Vec3): void {
    this.feet = feet;
    const height = this.crouched ? PLAYER.crouchHeight : PLAYER.height;
    this.body.setTranslation({ x: feet[0], y: feet[1] + height / 2, z: feet[2] });
  }
}
