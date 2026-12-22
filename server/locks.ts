import type { Claim, LockAnswer, LockView } from '../src/shared/protocol.ts';
import type { Lock, Question } from './story/types.ts';

type StatementLock = Extract<Lock, { kind: 'statement' }>;

/** What a player may see of a lock: everything but the answer. */
export function view(id: string, lock: Lock): LockView {
  const base = { id, title: lock.title, prompt: lock.prompt };
  switch (lock.kind) {
    case 'clock':
      return { ...base, kind: 'clock' };
    case 'digits':
    case 'word':
      return { ...base, kind: lock.kind, length: lock.answer.length };
    case 'colors':
      return { ...base, kind: 'colors', choices: lock.choices, length: lock.answer.length };
    case 'switches':
      return { ...base, kind: 'switches', labels: lock.labels };
    case 'tune':
      return { ...base, kind: 'tune', keys: lock.keys, length: lock.answer.length };
    case 'pick':
      return { ...base, kind: 'pick', options: lock.options };
    case 'statement':
      return { ...base, kind: 'statement', questions: lock.questions.map(({ q, options }) => ({ q, options })) };
  }
}

export function matches(lock: Exclude<Lock, StatementLock>, value: LockAnswer): boolean {
  switch (lock.kind) {
    case 'digits':
    case 'clock':
    case 'pick':
      return value === lock.answer;
    case 'word':
      return typeof value === 'string' && value.trim().toUpperCase() === lock.answer.toUpperCase();
    default:
      return Array.isArray(value) && value.length === lock.answer.length && lock.answer.every((v, i) => value[i] === v);
  }
}

export function claims(value: LockAnswer): Claim[] {
  return Array.isArray(value) ? value.filter((v): v is Claim => typeof v === 'object') : [];
}

/** A line holds up when the option is an accepted one and its proof is a clue the team really has. */
export function holdsUp(question: Question, claim: Claim | undefined, found: { has(clue: string): boolean }): boolean {
  if (!claim || !Object.hasOwn(question.accept, claim.pick)) return false;
  return question.accept[claim.pick]!.includes(claim.proof) && found.has(claim.proof);
}
