import { writeFileSync } from 'node:fs';
import type { StoryId } from '../../src/shared/protocol.ts';
import { play } from '../../tests/play.ts';
import { solution, type Step } from './solution.ts';

/**
 * Plays a room up to a point on the bare server rules, and writes the save that a restarted server would find.
 *
 *   bun scripts/playtest/save.ts <room> <steps> <seconds to wait after them> <file>
 *
 * Prints what the browsers need to take the two seats: { code, tokens, now }.
 */
const [room, steps, wait, file] = process.argv.slice(2);
const g = play(room as StoryId, { players: ['Asha', 'Ravi'], random: () => 0.5 });

function run(step: Step): void {
  const as = g.ids[step.who === 'A' ? 0 : 1]!;
  if ('use' in step) g.use(step.use, as);
  else if ('talk' in step) g.talk(step.talk, step.topic, as);
  else if ('tie' in step) {
    if (!g.link(...step.tie, as).ok) throw new Error(`no string between ${step.tie.join(' and ')}`);
  } else {
    if (step.opens) g.use(step.at, as);
    const result = g.answer(step.at, step.lock, step.value, as);
    if (!result.ok) throw new Error(`${step.lock}: ${result.message}`);
  }
}
for (const step of solution[room as StoryId].slice(0, Number(steps))) run(step);
g.wait(Number(wait) * 1000);
writeFileSync(file!, JSON.stringify([g.room.save()]));
console.log(JSON.stringify({ code: g.room.code, tokens: g.room.save().players.map((p) => p.token), now: g.now() }));
