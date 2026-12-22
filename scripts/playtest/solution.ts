import type { Claim, LockAnswer, StoryId } from '../../src/shared/protocol.ts';

/** `after`: a clue, flag or item the other player has to find first. */
type Turn = { who: 'A' | 'B'; after?: string };
export type Step = Turn &
  (
    | { use: string }
    | { talk: string; topic?: string }
    | { tie: [string, string] }
    /** `opens`: the thing has to be used once before it offers its lock. */
    | { at: string; lock: string; value: LockAnswer; opens?: boolean }
  );

const claims = (lines: [number, string][]): Claim[] => lines.map(([pick, proof]) => ({ pick, proof }));

/** Both rooms solved by two people who split up. In this order it can also be played by one step after another. */
export const solution: Record<StoryId, Step[]> = {
  circus: [
    // Backstage.
    { who: 'A', use: 'curtain' },
    { who: 'A', use: 'exit' },
    { who: 'B', use: 'winch' },
    { who: 'B', use: 'perch' },
    { who: 'A', use: 'blotter' },
    { who: 'A', use: 'desk-top' },
    { who: 'A', at: 'clock', lock: 'clock', value: '9:17', after: 'clipping' },
    { who: 'A', use: 'desk-bottom' },
    { who: 'A', tie: ['clipping', 'ledger'] },
    { who: 'A', use: 'coat' },
    { who: 'A', use: 'poster' },
    { who: 'A', use: 'mirror' },
    { who: 'A', use: 'vanity-drawer' },
    { who: 'B', use: 'wagon-letter' },
    { who: 'B', at: 'trunk', lock: 'trunk', value: ['blue', 'yellow', 'red', 'green'] },
    { who: 'B', use: 'winch' },
    // The caravan.
    { who: 'B', at: 'hatch', lock: 'hatch', value: 'SWALLOW', after: 'photo' },
    { who: 'B', use: 'parrot' },
    { who: 'B', use: 'suitcase' },
    { who: 'B', use: 'pigeonholes' },
    { who: 'B', tie: ['patsies', 'contract'] },
    // The ring.
    { who: 'A', use: 'cue-sheet', after: 'open:ring' },
    { who: 'A', at: 'dimmers', lock: 'dimmers', value: [false, true, false, true, true, false] },
    { who: 'A', use: 'hoist' },
    { who: 'A', at: 'calliope', lock: 'calliope', value: [0, 7, 2, 7, 3] },
    { who: 'A', use: 'wire-lanterns' },
    { who: 'A', use: 'net-hooks' },
    { who: 'B', use: 'strongbox', after: 'got:steel-key' },
    { who: 'B', tie: ['policy', 'ledger'] },
    { who: 'A', use: 'sausage-cart' },
    { who: 'A', talk: 'biscuit', topic: 'sausage' },
    { who: 'A', use: 'cannon' },
    { who: 'A', talk: 'goliath', topic: 'letter' },
    { who: 'A', tie: ['cue-sheet', 'goliath-letter'] },
    // Faces.
    { who: 'B', use: 'cabinet' },
    { who: 'B', use: 'under-table' },
    { who: 'B', tie: ['wheels', 'photo'] },
    { who: 'B', talk: 'zora', topic: 'unveil' },
    { who: 'B', use: 'cabinet' },
    { who: 'B', talk: 'vane', topic: 'confess' },
    { who: 'B', talk: 'pip', topic: 'admit' },
    { who: 'B', tie: ['pip-admits', 'zora-truth'] },
    {
      who: 'A', at: 'exit', lock: 'statement', after: 'the-trap',
      value: claims([[3, 'cashbox'], [2, 'no-net'], [1, 'he-knew'], [2, 'for-money'], [2, 'scapegoats'], [1, 'the-trap']]),
    },
  ],
  ward: [
    // The dark ward.
    { who: 'A', use: 'desk-drawer' },
    { who: 'A', use: 'logbook' },
    { who: 'A', tie: ['invitation', 'logbook'] },
    { who: 'A', at: 'cupboard', lock: 'cupboard', value: '1511' },
    { who: 'A', use: 'exit' },
    { who: 'A', use: 'office-door-outside' },
    { who: 'B', use: 'treatment-door' },
    { who: 'B', use: 'chart-4' },
    { who: 'B', talk: 'thomas', topic: 'night' },
    { who: 'B', use: 'chart-6' },
    { who: 'B', use: 'chart-3' },
    { who: 'B', use: 'chart-1' },
    { who: 'B', use: 'under-1' },
    { who: 'B', use: 'wheelchair' },
    { who: 'B', use: 'records-door' },
    { who: 'B', use: 'wardrobe-top' },
    { who: 'B', at: 'clock', lock: 'clock', value: '2:25' },
    { who: 'B', use: 'porter-card' },
    { who: 'A', use: 'morgue-1' },
    { who: 'A', use: 'morgue-2' },
    { who: 'A', use: 'morgue-6' },
    { who: 'A', use: 'morgue-7' },
    { who: 'A', tie: ['morgue', 'chart-marsh'], after: 'chart-marsh' },
    { who: 'B', at: 'fusebox', lock: 'breakers', value: [false, true, true, true, false, true], opens: true },
    // With power.
    { who: 'A', use: 'lightbox', after: 'power' },
    { who: 'A', use: 'vent' },
    { who: 'A', use: 'phonograph' },
    { who: 'A', use: 'office-drawer' },
    { who: 'A', tie: ['somnal', 'agreement'] },
    { who: 'A', at: 'safe', lock: 'safe', value: '361', after: 'chart-dunne' },
    { who: 'A', use: 'office-door' },
    { who: 'A', tie: ['matchbox', 'chart-bell'] },
    { who: 'B', use: 'telephone' },
    { who: 'B', tie: ['porter-call', 'fire-report'] },
    { who: 'B', use: 'card-index' },
    { who: 'B', use: 'belongings' },
    { who: 'B', at: 'bed-3', lock: 'bed-3', value: 0 },
    { who: 'B', talk: 'edith', topic: 'end' },
    { who: 'B', at: 'bed-6', lock: 'bed-6', value: 1 },
    { who: 'B', talk: 'walter', topic: 'end' },
    { who: 'B', at: 'bed-1', lock: 'bed-1', value: 2 },
    { who: 'B', talk: 'june', topic: 'end' },
    // The fire comes back.
    { who: 'A', use: 'linen-door', after: 'laid:all' },
    { who: 'A', use: 'register' },
    { who: 'A', tie: ['register', 'telegram'] },
    { who: 'B', use: 'handle', after: 'open:records' },
    { who: 'B', tie: ['handle', 'thomas'] },
    {
      who: 'A', at: 'amendment', lock: 'amendment', after: 'the-hand',
      value: claims([[1, 'framed'], [3, 'never-left'], [0, 'the-trial'], [2, 'held-back'], [1, 'the-hand'], [0, 'register']]),
    },
  ],
};
