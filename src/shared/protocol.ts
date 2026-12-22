import type { Vec3 } from './layout.ts';

export type StoryId = 'circus' | 'ward';
export type Phase = 'lobby' | 'playing' | 'won' | 'lost';

/** What a player may know about a story before playing it. */
export type StoryCard = { id: StoryId; title: string; synopsis: string; minutes: number };

export type PlayerInfo = { id: string; name: string; color: number; online: boolean; host: boolean };

export type Clue = { id: string; title: string; text: string; style: ClueStyle; by: string };
/** `insight` cards are conclusions, earned by tying two clues together on the board. */
export type ClueStyle = 'note' | 'news' | 'ledger' | 'letter' | 'photo' | 'report' | 'voice' | 'object' | 'insight';

export type Item = { id: string; name: string; text: string };

/** A string between two clues that turned out to mean something. Everybody sees these. */
export type Thread = { a: string; b: string; insight: string; by: string };

export type TeamState = { flags: string[]; clues: Clue[]; items: Item[]; threads: Thread[] };

/** A player's own side of the evidence board. Clue cards are shared; their places, notes and strings are not. */
export type Note = { id: string; text: string };
export type Board = { notes: Note[]; spots: Record<string, [number, number]>; links: [string, string][] };

export type LockView =
  | { id: string; kind: 'digits'; title: string; prompt: string; length: number }
  | { id: string; kind: 'clock'; title: string; prompt: string }
  | { id: string; kind: 'colors'; title: string; prompt: string; choices: string[]; length: number }
  | { id: string; kind: 'word'; title: string; prompt: string; length: number }
  /** A row of switches, all starting off. */
  | { id: string; kind: 'switches'; title: string; prompt: string; labels: string[] }
  /** Press `length` of the keys in order. The client gives key i the i-th note of its scale. */
  | { id: string; kind: 'tune'; title: string; prompt: string; keys: string[]; length: number }
  | { id: string; kind: 'pick'; title: string; prompt: string; options: string[] }
  /** Every question needs an answer and a clue card from the board that proves it. */
  | { id: string; kind: 'statement'; title: string; prompt: string; questions: { q: string; options: string[] }[] };

/** digits, clock, word: string. colors: string[]. tune: number[] (key indexes). switches: boolean[]. pick: number. */
export type LockAnswer = string | string[] | number[] | boolean[] | number | Claim[];
/** One line of a statement: the option chosen, and the id of the clue offered as proof. */
export type Claim = { pick: number; proof: string };

export type Stance = { p: Vec3; yaw: number; crouch: boolean };

export type ClientMessage =
  | { t: 'create'; story: StoryId; name: string }
  | { t: 'join'; code: string; name: string }
  | { t: 'resume'; code: string; token: string; takeover: boolean }
  | { t: 'start' }
  /** This player's room is built and can be seen. */
  | { t: 'ready' }
  | { t: 'move'; p: Vec3; yaw: number; crouch: boolean }
  | { t: 'use'; id: string }
  | { t: 'talk'; npc: string; topic?: string }
  | { t: 'answer'; lock: string; value: LockAnswer }
  | { t: 'board'; board: Board }
  /** Two clue cards tied together: the server says whether it means anything. */
  | { t: 'link'; a: string; b: string }
  | { t: 'chat'; text: string }
  /** "Look here": a marker in the room that everybody sees for a few seconds. */
  | { t: 'ping'; at: Vec3 }
  | { t: 'leave' };

export type ServerMessage =
  | {
      t: 'welcome';
      code: string;
      story: StoryCard;
      you: { id: string; token: string };
      phase: Phase;
      players: PlayerInfo[];
      team: TeamState;
      board: Board;
      stance: Stance;
      endsAt: number;
      now: number;
      ending?: Ending;
    }
  | { t: 'players'; players: PlayerInfo[] }
  | { t: 'started'; endsAt: number; now: number; stance: Stance }
  | { t: 'clock'; endsAt: number; now: number }
  | { t: 'team'; team: TeamState }
  | { t: 'snap'; players: [string, number, number, number, number, number][] }
  | { t: 'correct'; stance: Stance }
  | { t: 'talk'; npc: string; name: string; lines: string[]; topics: { id: string; label: string }[] }
  | { t: 'caption'; text: string }
  | { t: 'toast'; text: string }
  | { t: 'lock'; lock: LockView; jammedUntil: number }
  /** `hunch`: the answer was right but the team has not found the reason yet. No penalty. */
  | { t: 'result'; lock: string; ok: boolean; hunch?: boolean; message: string; jammedUntil: number }
  /** A clue the player just found, to be opened in front of them. */
  | { t: 'read'; clue: Clue }
  /** Reply to `link`. On success the insight also arrives with the next `team`. */
  | { t: 'linked'; a: string; b: string; ok: boolean; message: string }
  /** Something everybody hears, as a subtitle. */
  | { t: 'announce'; who?: string; text: string }
  | { t: 'chat'; from: string; color: number; text: string }
  | { t: 'ping'; from: string; color: number; at: Vec3 }
  /** The patrol. `since` is server time; the walker's place is patrolAt(layout.patrol, now - since). */
  | { t: 'patrol'; phase: 'bell' | 'walk' | 'gone'; since: number; now: number }
  /** The patrol caught you: you are moved, and the team lost `seconds`. */
  | { t: 'caught'; stance: Stance; seconds: number }
  /** `at` places the sound in the room. `notes` are key indexes for the name `tune`. */
  | { t: 'fx'; name: string; npc?: string; to?: string; at?: Vec3; notes?: number[] }
  | { t: 'end'; ending: Ending }
  | { t: 'error'; reason: 'missing' | 'started' | 'full' | 'seat' | 'busy' | 'bad'; message: string };

export type Ending = {
  won: boolean;
  title: string;
  paragraphs: string[];
  stats: { clues: number; of: number; seconds: number; wrong: number };
  /** Who did what, for the last screen. */
  deeds: { name: string; color: number; clues: number; threads: number }[];
};
