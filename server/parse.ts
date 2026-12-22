import type { Board, Claim, ClientMessage, LockAnswer } from '../src/shared/protocol.ts';

type Fields = Record<string, unknown>;

const str = (v: unknown, max = 60): v is string => typeof v === 'string' && v.length <= max;
const num = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= 10_000;
const int = (v: unknown): v is number => num(v) && Number.isInteger(v);
const obj = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);
const point = (v: unknown, n: number): boolean => Array.isArray(v) && v.length === n && v.every(num);
const every = <T>(v: unknown[], test: (x: unknown) => x is T): v is T[] => v.every(test);

/** One tidy line: no control or direction-changing characters, single spaces, at most `max` characters. */
export function clean(text: string, max: number): string {
  const line = text.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '');
  return [...line.replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
}

/** Room codes as people type them: any case, with spaces or dashes. */
const code = (v: string): string => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

function board(v: unknown): Board | null {
  if (!obj(v) || !Array.isArray(v.notes) || !obj(v.spots) || !Array.isArray(v.links)) return null;
  const spots = Object.entries(v.spots);
  if (v.notes.length > 30 || v.links.length > 80 || spots.length > 80) return null;
  const isNote = (n: unknown): n is { id: string; text: string } => obj(n) && str(n.id) && str(n.text, 400);
  const isLink = (l: unknown): l is [string, string] => Array.isArray(l) && l.length === 2 && l.every((id) => str(id));
  if (!every(v.notes, isNote) || !every(v.links, isLink) || !spots.every(([k, p]) => str(k) && point(p, 2))) return null;
  // Copied field by field, so that nothing else a browser adds is stored.
  return {
    notes: v.notes.map(({ id, text }) => ({ id, text })),
    spots: Object.fromEntries(spots) as Board['spots'],
    links: v.links.map(([a, b]) => [a, b]),
  };
}

function answer(v: unknown): LockAnswer | null {
  if (str(v, 24) || int(v)) return v;
  if (!Array.isArray(v) || v.length > 16) return null;
  const isWord = (x: unknown): x is string => str(x, 20);
  const isSwitch = (x: unknown): x is boolean => typeof x === 'boolean';
  const isClaim = (x: unknown): x is Claim => obj(x) && int(x.pick) && str(x.proof);
  if (every(v, isWord) || every(v, int) || every(v, isSwitch)) return v;
  return every(v, isClaim) ? v.map(({ pick, proof }) => ({ pick, proof })) : null;
}

/** Checks everything that arrives from a browser. Returns null for anything unexpected. */
export function parse(raw: string): ClientMessage | null {
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!obj(m)) return null;
  switch (m.t) {
    case 'create':
      return (m.story === 'circus' || m.story === 'ward') && str(m.name, 200)
        ? { t: 'create', story: m.story, name: clean(m.name, 18) }
        : null;
    case 'join':
      return str(m.code) && str(m.name, 200) ? { t: 'join', code: code(m.code), name: clean(m.name, 18) } : null;
    case 'resume':
      return str(m.code) && str(m.token) ? { t: 'resume', code: code(m.code), token: m.token, takeover: m.takeover === true } : null;
    case 'start':
    case 'ready':
    case 'leave':
      return { t: m.t };
    case 'move':
      return point(m.p, 3) && num(m.yaw) && typeof m.crouch === 'boolean'
        ? { t: 'move', p: m.p as [number, number, number], yaw: m.yaw, crouch: m.crouch }
        : null;
    case 'use':
      return str(m.id) ? { t: 'use', id: m.id } : null;
    case 'talk':
      return str(m.npc) && (m.topic === undefined || str(m.topic))
        ? { t: 'talk', npc: m.npc, ...(m.topic !== undefined && { topic: m.topic }) }
        : null;
    case 'answer': {
      const value = answer(m.value);
      return str(m.lock) && value !== null ? { t: 'answer', lock: m.lock, value } : null;
    }
    case 'board': {
      const b = board(m.board);
      return b && { t: 'board', board: b };
    }
    case 'link':
      return str(m.a) && str(m.b) ? { t: 'link', a: m.a, b: m.b } : null;
    case 'chat': {
      const text = str(m.text, 2000) ? clean(m.text, 200) : '';
      return text ? { t: 'chat', text } : null;
    }
    case 'ping':
      return point(m.at, 3) ? { t: 'ping', at: m.at as [number, number, number] } : null;
    default:
      return null;
  }
}
