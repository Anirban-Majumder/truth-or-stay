import type { StoryId } from '../shared/protocol.ts';

/** The recordings in public/sounds, made by scripts/sounds.ts. Every file peaks at the same level: the balance is here. */
export type Pack = 'common' | StoryId;

export type Sound = {
  /** 'room' when both rooms have their own. */
  pack: Pack | 'room';
  /** How many recordings there are of it. Two in a row are never the same. */
  takes: number;
  gain: number;
  /** How far the pitch may wander, up and down. */
  spread?: number;
};

const common = (takes: number, gain: number, spread = 0): Sound => ({ pack: 'common', takes, gain, spread });
const circus = (takes: number, gain: number, spread = 0): Sound => ({ pack: 'circus', takes, gain, spread });
const ward = (takes: number, gain: number, spread = 0): Sound => ({ pack: 'ward', takes, gain, spread });

/** What is not here is synthesised: see src/sounds.ts. */
export const SOUNDS: Record<string, Sound> = {
  // Players hear their own feet all evening, so these stay well under everything that means something.
  'step-wood': common(6, 0.26, 0.06),
  'step-tile': common(6, 0.26, 0.06),
  'step-sawdust': common(6, 0.26, 0.07),
  'step-soft': common(4, 0.26, 0.07),
  'step-duct': common(4, 0.24, 0.05),
  land: common(3, 0.55, 0.05),

  drawer: common(3, 0.6, 0.04),
  page: common(4, 0.36, 0.05),
  tick: common(3, 0.3, 0.04),
  switch: common(3, 0.8, 0.03),
  lever: common(3, 1, 0.03),
  unlock: common(3, 0.9, 0.02),
  refused: common(3, 1, 0.03),
  creak: common(4, 0.4, 0.1),
  clang: common(3, 1.5, 0.04),
  thump: common(3, 1.9, 0.04),
  bell: common(2, 0.8),
  gasp: common(2, 0.5, 0.04),
  heartbeat: common(1, 0.75),
  power: common(1, 1.8),
  clue: common(1, 0.4),
  reveal: common(1, 0.5),
  insight: common(1, 0.5),

  act2: circus(1, 1.6),
  barks: circus(3, 0.45, 0.04),
  parrot: circus(4, 0.5, 0.03),
  whistle: circus(2, 0.3, 0.02),
  whoosh: circus(2, 0.6, 0.05),
  'canvas-flap': circus(3, 0.2, 0.12),

  'patrol-step': ward(4, 2, 0.03),
  footsteps: ward(2, 1.3, 0.04),
  whisper: ward(3, 0.13, 0.05),
  recording: ward(2, 0.5),
  sob: ward(3, 0.16, 0.03),
  scratch: ward(2, 0.18, 0.08),
  drip: ward(6, 0.25, 0.12),
  pipes: ward(3, 0.35, 0.12),
  'far-door': ward(3, 1.5, 0.08),
  crackle: ward(4, 0.4, 0.1),
  chime: ward(1, 1.2),
  firebell: ward(1, 0.4),
  ring: ward(1, 0.35),
  boom: ward(1, 2),
  haunt: ward(2, 1.7, 0.03),
  chill: ward(2, 0.35, 0.04),
  agnes: ward(1, 0.22),

  win: { pack: 'room', takes: 1, gain: 0.8 },
  lose: { pack: 'room', takes: 1, gain: 0.8 },
};

/** Long recordings that go round and round, all at -18 LUFS. */
export const BEDS = {
  waltz: { pack: 'circus', gain: 0.3 },
  night: { pack: 'circus', gain: 0.17 },
  dread: { pack: 'ward', gain: 0.2 },
  room: { pack: 'ward', gain: 0.13 },
  fire: { pack: 'ward', gain: 0.25 },
} as const satisfies Record<string, { pack: Pack; gain: number }>;
export type Bed = keyof typeof BEDS;

export const bedFile = (bed: Bed): string => `/sounds/${BEDS[bed].pack}/${bed}.mp3`;

/** Every take of a sound, or nothing when it has no recording in this room. */
export function filesOf(name: string, story: StoryId | null): string[] {
  const sound = Object.hasOwn(SOUNDS, name) ? SOUNDS[name] : undefined;
  const pack = sound?.pack === 'room' ? story : sound?.pack;
  if (!sound || !pack) return [];
  return Array.from({ length: sound.takes }, (_, i) => `/sounds/${pack}/${name}-${i + 1}.mp3`);
}

/** The files of a pack, the ones to fetch first in front. */
export function packFiles(pack: Pack): string[] {
  const beds = (Object.keys(BEDS) as Bed[]).filter((bed) => BEDS[bed].pack === pack);
  const story = pack === 'common' ? null : pack;
  const sounds = Object.keys(SOUNDS).filter((name) => SOUNDS[name]!.pack === pack || (story && SOUNDS[name]!.pack === 'room'));
  return [...beds.map(bedFile), ...sounds.flatMap((name) => filesOf(name, story))];
}
