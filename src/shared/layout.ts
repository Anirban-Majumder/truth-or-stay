/**
 * The physical shape of a room, shared by the server (reach checks) and the client (drawing and collision).
 * Nothing here may give a puzzle away: clue texts and answers live in server/story.
 * Units are metres, +y is up. `at` is the centre of a box.
 */
export type Vec3 = [number, number, number];

/** A visible or solid box. */
export type Box = {
  at: Vec3;
  size: Vec3;
  /** Material name from src/world/materials.ts. Without one the box is collision only. */
  mat?: string;
  /** Set false for decoration that players walk through. */
  solid?: boolean;
  /** Flag that removes the box, e.g. an opened door. */
  hideIf?: string;
  /** The box only exists, to see and to bump into, once this flag is set. */
  showIf?: string;
};

/** A model from public/models. `at` is where its origin goes (floor level, centre of the footprint). */
export type Prop = {
  id?: string;
  model: string;
  at: Vec3;
  /** Degrees about +y. Models face +z at 0. */
  rot?: number;
  showIf?: string;
  hideIf?: string;
};

/** Moves a named part of a prop once a flag is set: a drawer sliding, a lid lifting. */
export type Motion = { flag: string; prop: string; part: string; move?: Vec3; turn?: Vec3 };

export type Interactable = {
  id: string;
  label: string;
  at: Vec3;
  size: Vec3;
  /** Furthest distance from the eye to the box. Default 1.9. */
  reach?: number;
  /** Only while crouched. */
  crouch?: boolean;
  /** The player's feet must be at least this high. */
  minY?: number;
  /** Shown when the player is in range but too low. */
  tooLow?: string;
  showIf?: string;
  hideIf?: string;
};

export type Look =
  | 'clown' | 'teller' | 'ringmaster' | 'strongman' | 'dog'
  | 'ghost-nurse' | 'ghost-patient' | 'ghost-doctor' | 'ghost-lady' | 'ghost-man' | 'ghost-girl';

export type NpcSpot = {
  id: string;
  name: string;
  /** File in public/models/characters. */
  model: string;
  at: Vec3;
  rot: number;
  look: Look;
  /** Animation to hold. Default Idle. */
  pose?: 'Idle' | 'SitDown';
  crouch?: boolean;
  reach?: number;
  showIf?: string;
  hideIf?: string;
};

export type Lamp = {
  at: Vec3;
  color: number;
  intensity: number;
  distance: number;
  flicker?: boolean;
  /** Only lit once this flag is set. */
  showIf?: string;
  hideIf?: string;
  bulb?: boolean;
};

/** A box on the floor plan that players can stand in. */
export type Zone = { at: Vec3; size: Vec3 };

/** Somebody who walks a round. Standing players he can see are caught; crouching ones are safe unless he is next to them. */
export type Patrol = {
  npc: string;
  /** Rounds happen while `from` is set and `until` is not. */
  from: string;
  until: string;
  /** Seconds from `from` to the first bell, between rounds, and from bell to first step. */
  first: number;
  every: number;
  warning: number;
  /** Metres a second along `path`. */
  speed: number;
  path: Vec3[];
  /** How far he sees a standing player, and how close he notices a crouching one. */
  sight: number;
  near: number;
  /** He only looks for people in here. Side rooms are safe, even through an open door. */
  within?: Zone;
  /** Where a caught player wakes up. */
  caughtAt: { at: Vec3; yaw: number };
};

export type Layout = {
  id: 'circus' | 'ward';
  spawn: { at: Vec3; yaw: number };
  boxes: Box[];
  props: Prop[];
  motions: Motion[];
  interactables: Interactable[];
  npcs: NpcSpot[];
  lamps: Lamp[];
  /** The team wins once `open:exit` is set and everybody online is in here. */
  exit: Zone;
  patrol?: Patrol;
};
