import type { Ending, StoryId } from '../shared/protocol.ts';

/** What this browser remembers of the games played on it. The endings are kept as numbers, so that nobody reads a title here. */
export type Past = { escapes: number; losses: number; best: number | null; endings: number[]; last: string };
type Kept = Partial<Record<StoryId, Past>>;

/** Ways a story can end with the door open. Checked against the stories in tests/record.test.ts. */
export const WAYS_OUT = 2;

const STORE = 'mr:record';
const fresh = (): Past => ({ escapes: 0, losses: 0, best: null, endings: [], last: '' });

const mark = (title: string): number => [...title].reduce((n, c) => (Math.imul(n, 31) + c.codePointAt(0)!) >>> 0, 7);

/** The past with one more game in it. The same room is counted once, however often its last screen is opened. */
export function remember(past: Past | undefined, room: string, end: Pick<Ending, 'won' | 'title' | 'stats'>): Past {
  const before = past ?? fresh();
  if (before.last === room) return before;
  if (!end.won) return { ...before, losses: before.losses + 1, last: room };
  const { seconds } = end.stats;
  return {
    ...before,
    escapes: before.escapes + 1,
    best: before.best === null ? seconds : Math.min(before.best, seconds),
    endings: [...new Set([...before.endings, mark(end.title)])],
    last: room,
  };
}

export const minutes = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const times = (n: number): string => ['', 'once', 'twice'][n] ?? `${n} times`;

/** One line for the card of a room, or nothing before the first game. */
export function tell(past: Past | undefined): string {
  if (!past || !(past.escapes || past.losses)) return '';
  if (!past.escapes || past.best === null) return `Tried ${times(past.losses)}. Nobody is out yet.`;
  const left = WAYS_OUT - past.endings.length;
  return `Escaped ${times(past.escapes)}, ${past.escapes > 1 ? 'at best ' : ''}in ${minutes(past.best)}. ${left > 0 ? 'One ending still unseen.' : 'Both endings seen.'}`;
}

function load(): Kept {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(STORE) ?? 'null');
    if (!kept || typeof kept !== 'object') return {};
    const good = Object.entries(kept).filter(([, p]) => p && typeof p === 'object' && Array.isArray((p as Past).endings));
    return Object.fromEntries(good.map(([id, p]) => [id, { ...fresh(), ...(p as Past) }]));
  } catch {
    return {};
  }
}

export const past = (story: StoryId): Past | undefined => load()[story];

export function keep(story: StoryId, room: string, end: Ending): void {
  const all = load();
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...all, [story]: remember(all[story], room, end) }));
  } catch {
    // Not kept, then.
  }
}
