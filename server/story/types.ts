import type { ClueStyle, StoryId } from '../../src/shared/protocol.ts';

/** True when the team holds everything listed and nothing in `not` (flags or clues). */
export type Cond = { flags?: string[]; clues?: string[]; items?: string[]; not?: string[] };

export type Effect =
  /** A line shown to the player who acted. In a conversation it becomes the NPC's reply. */
  | { say: string }
  | { clue: string }
  | { flag: string }
  | { give: string }
  | { take: string }
  | { lock: string }
  /** The NPC drifts or walks over to a thing and points it out. */
  | { lead: [npc: string, interactable: string] }
  /** A sound or sight for everybody, placed at an interactable when `at` is given. */
  | { fx: string; at?: string }
  /** Plays notes to everybody: indexes into the keys of a `tune` lock. */
  | { tune: number[] }
  /** A line everybody hears, wherever they are. */
  | { announce: string; who?: string };

/** The first rule whose condition holds runs. */
export type Rule = { if?: Cond; do: Effect[] };

export type Topic = { id: string; label: string; if?: Cond; do: Effect[] };

/**
 * Progressive help. The first step whose `if` holds and whose `done` does not answers: `hint` (vague) the
 * first time the team asks about it, then `say` (plain) and `lead`.
 */
export type Nudge = { if?: Cond; done: Cond; hint: string; say: string; lead?: string };

/** Two clues that mean something together. Tying any of the pairs earns the insight card (a clue of style `insight`). */
export type Insight = { clue: string; pairs: [string, string][]; do?: Effect[] };

/** Something that happens by itself. Exactly one trigger. `if` is checked when the moment comes. */
export type StoryEvent = {
  /** Seconds since the start, seconds left on the clock, or seconds since a flag was raised. */
  at?: number;
  left?: number;
  after?: { flag: string; seconds: number };
  /** Repeats every so many seconds (give or take a third) for as long as `if` holds. */
  every?: number;
  if?: Cond;
  /** One of these at random when there are several. */
  do: Effect[][];
};

export type NpcScript = {
  greeting: Rule[];
  topics: Topic[];
  /** Label of the topic that gives the next nudge, for NPCs that guide. */
  nudge?: string;
};

export type Lock = {
  title: string;
  prompt: string;
  /**
   * Clues the team must hold before the right answer works. This is what stops guessing: without them the
   * right answer gives `hunch` ("right idea, no reason yet") with no penalty, and the lock stays shut.
   */
  knows: string[];
  hunch?: string;
  /** Fiddly locks (tunes, switches): a wrong try jams for a few seconds and costs no clock. */
  gentle?: boolean;
  onSolve: Effect[];
  solved: string;
  refused: string;
} & (
  | { kind: 'digits'; answer: string }
  | { kind: 'clock'; answer: string }
  | { kind: 'colors'; choices: string[]; answer: string[] }
  | { kind: 'word'; answer: string }
  | { kind: 'switches'; labels: string[]; answer: boolean[] }
  | { kind: 'tune'; keys: string[]; answer: number[] }
  | { kind: 'pick'; options: string[]; answer: number }
  | { kind: 'statement'; questions: Question[] }
);

export type Question = {
  q: string;
  options: string[];
  /** Option index to the clue ids that prove it. An option that is not listed is wrong. Two listed options make a choice. */
  accept: Record<number, string[]>;
  /** Flags raised by an accepted option when the statement is signed, to choose the ending. */
  raises?: Record<number, string>;
};

export type StoryEnding = { if?: Cond; title: string; paragraphs: string[] };

export type Story = {
  id: StoryId;
  title: string;
  synopsis: string;
  minutes: number;
  /** Clues on the board from the first second. */
  start: string[];
  clues: Record<string, { title: string; text: string; style: ClueStyle }>;
  insights: Insight[];
  items: Record<string, { name: string; text: string }>;
  events: StoryEvent[];
  use: Record<string, Rule[]>;
  npcs: Record<string, NpcScript>;
  nudges: Nudge[];
  locks: Record<string, Lock>;
  /** Run once, as soon as their condition first holds: conclusions that need several finds. */
  derived?: Rule[];
  /** Run once, the first time a clue is found. */
  onClue?: Record<string, Effect[]>;
  /** The first ending whose condition holds. The last one has none. */
  won: StoryEnding[];
  lost: StoryEnding[];
};
