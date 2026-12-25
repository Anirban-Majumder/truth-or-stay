import type { ServerMessage, StoryId } from '../../src/shared/protocol.ts';
import { STORIES } from '../../server/story/index.ts';
import type { App } from '../../src/app.ts';
import { SPOTS } from '../../tests/spots.ts';
import { Player, type Setup } from './player.ts';
import { solution } from './solution.ts';

/** In the page. */
declare const app: App;

type Table = Setup & { seats: string[]; time(label: string): void };
export type Part = {
  /** Only runs with --server. */
  remote?: boolean;
  rooms?: StoryId[];
  speed: number;
  /** The save it starts from: the number of steps of the solution already done, and the seconds that have passed since. */
  from?(room: StoryId): { steps: number; wait?: number };
  play(table: Table): Promise<void>;
};

const last = (room: StoryId) => solution[room].length - 1;
const upTo = (room: StoryId, thing: string) => solution[room].findIndex((s) => 'use' in s && s.use === thing) + 1;
const check = (table: Table, ok: boolean, text: string) => void (ok || table.error(text));

/** Both back in their seats, by their rejoin links. */
async function seated(table: Table): Promise<[Player, Player]> {
  const pair = await Promise.all([Player.arrive('Asha', table), Player.arrive('Ravi', table)]);
  await Promise.all(pair.map((p, i) => p.open(table.seats[i]!).then(() => p.inside())));
  table.time('inside');
  return pair as [Player, Player];
}

const where = (player: Player, other: string) =>
  player.page.evaluate((name) => {
    const { id } = app['room']!.players.find((p) => p.name === name)!;
    app['game']!.debug.live(0.1);
    for (let i = 0; i < 12; i++) app['game']!['avatars'].get(id)!.avatar.update(0.2, true, app['game']!.camera, false);
    return app['game']!['avatars'].get(id)!.avatar.position.toArray();
  }, other);

async function lobby(table: Table): Promise<void> {
  const [a, b, late] = await Promise.all(['Asha', 'Ravi', 'Mina'].map((name) => Player.arrive(name, { ...table, still: name !== 'Asha' }))) as [Player, Player, Player];
  await a.open('');
  await a.page.getByLabel('You are').fill('Asha');
  await a.shot('front');
  await a.page.locator(table.room === 'circus' ? '.poster button' : '.chart button').click();
  const { code } = await a.hear('welcome');
  await a.page.getByRole('button', { name: 'Copy invite link' }).click();
  const link = await a.page.evaluate(() => navigator.clipboard.readText());
  check(table, link.endsWith(`?room=${code}`), `the invite link is ${link}`);

  await b.open(new URL(link).search.slice(1));
  await b.page.getByLabel(/You are|First/).fill('Ravi');
  await b.page.getByRole('button', { name: 'Join a friend' }).click();
  await b.hear('welcome');
  await a.page.getByLabel('Message to the team').fill('hello from the lobby');
  await a.page.getByRole('button', { name: 'Send' }).click();
  await b.page.getByText('hello from the lobby').waitFor();
  check(table, !(await b.page.getByRole('button', { name: /^Start the/ }).isVisible()), 'a guest can press Start');
  await b.shot('lobby');
  await a.page.getByRole('button', { name: /^Start the/ }).click();
  await Promise.all([a.hear('started'), b.hear('started')]);

  await late.open(`room=${code}`);
  await late.page.getByLabel(/You are|First/).fill('Mina');
  await late.page.getByRole('button', { name: 'Join a friend' }).click();
  await late.page.locator('.error').getByText('already started').waitFor();
  await late.shot('too-late');
  await late.context.close();

  await a.page.locator('.card.intro').waitFor({ timeout: 120_000 });
  await a.page.screenshot({ path: `shots/play-${table.room}-lobby-intro.png` });
  // The one time that the drawing loop, real keys and a real mouse do the walking.
  await a.page.getByRole('button', { name: 'Look around' }).click();
  const before = (await a.stance()).p;
  await a.page.keyboard.down('w');
  await a.page.waitForFunction(([x, z]) => Math.hypot(app['game']!.debug.stance().p[0] - x, app['game']!.debug.stance().p[2] - z) > 0.8, [before[0], before[2]] as const, { timeout: 30_000, polling: 50 });
  await a.page.keyboard.up('w');
  await Promise.all([a.inside(), b.inside()]);
  table.time('inside');

  // Each sees where the other is.
  const [x, , z] = SPOTS[table.room][table.room === 'circus' ? 'cage' : 'chart-6']!;
  await b.to(x, z);
  await a.page.waitForTimeout(150);
  const seen = await where(a, 'Ravi');
  check(table, Math.hypot(seen[0]! - x, seen[2]! - z) < 0.3, `Ravi stands at ${x}, ${z} but is seen at ${seen.map((n) => n.toFixed(2))}`);
  const mine = (await a.stance()).p;
  const seenA = await where(b, 'Asha');
  check(table, Math.hypot(seenA[0]! - mine[0], seenA[2]! - mine[2]) < 0.3, `Asha stands at ${mine} but is seen at ${seenA}`);
  await a.page.evaluate(([dx, dz]) => app['game']!.debug.look((Math.atan2(-dx, -dz) * 180) / Math.PI, -4), [x - mine[0], z - mine[2]] as const);
  await a.shot('friend');

  await b.page.keyboard.press('t');
  await b.page.keyboard.type('over here, need WASD');
  await b.page.keyboard.press('Enter');
  await a.page.locator('.hud .chat-log').getByText('over here').waitFor();
  await b.page.keyboard.press('q');
  await a.hear('ping');

  // The right answer without its reason, then a wrong one.
  const [at, right, wrong] = table.room === 'circus' ? (['trunk', ['blue', 'yellow', 'red', 'green'], ['blue', 'blue', 'red', 'green']] as const) : (['cupboard', '1511', '1234'] as const);
  const hunch = await a.unlock(at, at, typeof right === 'string' ? right : [...right]);
  check(table, !hunch.ok && !!hunch.hunch, `${at} opened without a reason`);
  await a.shot('hunch');
  await a.page.keyboard.press('Escape');
  // Not what the start said: the clock has waited for both rooms to be built since.
  const clock = a.heard.findLast((m): m is Extract<ServerMessage, { t: 'clock' }> => m.t === 'clock');
  check(table, !!clock && clock.endsAt > (await a.hear('started')).endsAt, 'the clock did not wait for the rooms');
  const before2 = clock?.endsAt ?? 0;
  await a.page.waitForTimeout(3200 / table.speed);
  const refused = await a.unlock(at, at, typeof wrong === 'string' ? wrong : [...wrong]);
  check(table, !refused.ok && !refused.hunch, 'a wrong answer was taken');
  await b.hear('clock', 0, (m) => Math.abs(before2 - m.endsAt - 30_000) < 5);
  check(table, /Jammed for/.test((await a.page.locator('.lock .actions button[type=submit]').textContent()) ?? ''), 'the button does not say that the lock is jammed');
  await a.shot('jammed');
}

async function solve(table: Table): Promise<void> {
  const [a, b] = await seated(table);
  const steps = solution[table.room].slice(0, -1);
  const work = async (player: Player, who: 'A' | 'B') => {
    for (const step of steps.filter((s) => s.who === who)) {
      try {
        await player.do(step);
      } catch (error) {
        throw new Error(`${JSON.stringify(step)}\n    ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    table.time(player.name);
  };
  await Promise.all([work(a, 'A'), work(b, 'B')]);
  const { clues } = a.team;
  const missing = Object.keys(STORIES[table.room].clues).filter((id) => !clues.some((c) => c.id === id));
  // One of the two ways to learn it is enough, so the solution leaves nothing out.
  check(table, !missing.length, `never found: ${missing}`);
  // Being caught here only means that this machine was too slow to hide in time. The part `patrol` checks that hiding works.
}

async function finish(table: Table): Promise<void> {
  const [a, b] = await seated(table);
  await a.do(solution[table.room].at(-1)!);
  await a.shot('open');
  const [x, , z] = table.layout.exit.at;
  const out = async (p: Player) => {
    if (table.room === 'ward') {
      await p.to(0, -5, false, false);
      // The first one out has all the time in the world, and looks.
      const look = async (name: string) => {
        if (p !== a) return;
        await p.page.evaluate(() => app['game']!.debug.look(180, -8));
        await p.shot(name);
      };
      await look('beam');
      await p.go(() => [[0, -2.6, 'crouch'], [0, -0.6]], false);
      await look('bed');
      await p.go(() => [[0, 1, 'jump'], [0, 2, 'jump'], [0, 3.8]], false);
      await look('way-out');
      await p.to(0, 7, false, false);
    }
    await p.to(x, z - 0.6, false, false);
  };
  await out(a);
  await b.hear('announce', 0, (m) => m.text.includes('Somebody is out'));
  await b.shot('hurry', false);
  await out(b);
  for (const p of [a, b]) {
    const { ending } = await p.hear('end');
    check(table, ending.won && ending.stats.wrong === 0, `the ending: ${JSON.stringify(ending)}`);
    await p.page.locator('.screen.ending h1').getByText(ending.title).waitFor();
  }
  await a.page.keyboard.press(' ');
  await a.page.locator('.screen.ending.all').waitFor();
  await a.page.waitForTimeout(300);
  await a.shot('ending');
}

async function reconnect(table: Table): Promise<void> {
  const [a, b] = await seated(table);
  const { page } = b;
  // Something of his own on the board, and a place of his own in the room.
  await page.keyboard.press('n');
  await page.getByRole('button', { name: 'Write a note' }).click();
  await page.getByLabel('Your note').fill('ask about the dog');
  await page.waitForTimeout(100);
  const [note, clue] = await page.evaluate(() => [app['room']!.board.notes[0]?.id ?? app['notebook']['board'].notes[0]!.id, app['room']!.team.clues[0]!.id] as const);
  await b.tie(note, clue, true, false);
  await b.closeBoard();
  const [x, , z] = table.room === 'circus' ? [2.5, 0, 0] : [1.4, 0, -4.6];
  await b.to(x!, z!);
  await b.settle();
  await page.waitForTimeout(1200 / table.speed);

  const state = (p: Player) =>
    p.page.evaluate(() => {
      const { team, board, code } = app['room']!;
      const own = app['notebook']['board'];
      return { code, clues: team.clues.map((c) => c.id), flags: team.flags, items: team.items, threads: team.threads, notes: own.notes, links: own.links, spots: own.spots, saved: board.notes };
    });
  const before = await state(b);
  const place = (await b.stance()).p;
  const same = async (p: Player, how: string) => {
    const after = await state(p);
    for (const key of Object.keys(before) as (keyof typeof before)[]) {
      const [was, is] = [before[key], after[key]].map((v) => JSON.stringify(v));
      check(table, was === is, `after ${how} "${key}" is not as it was: ${was} ${is}`);
    }
    const { p: now } = await p.stance();
    check(table, Math.hypot(...now.map((v, i) => v - place[i]!)) < 0.15, `after ${how} he stands at ${now}, not at ${place}`);
    const clocks = await Promise.all([a, p].map((q) => q.page.evaluate(() => app['hud']!.secondsLeft)));
    check(table, Math.abs(clocks[0]! - clocks[1]!) <= 1 + table.speed, `after ${how} the clocks differ: ${clocks}`);
  };

  let from = b.heard.length;
  const fromA = a.heard.length;
  await page.evaluate(() => app['net']['socket']!.close());
  await a.hear('players', fromA, (m) => m.players.some((p) => p.name === 'Ravi' && !p.online));
  await a.shot('away');
  await b.hear('welcome', from);
  check(table, await page.evaluate(() => (document.querySelector('.offline') as HTMLElement).hidden === true), 'the warning about the connection stays up');
  await same(b, 'a dropped connection');
  table.time('dropped');

  from = b.heard.length;
  await page.reload();
  await b.hear('welcome', from);
  await b.inside();
  await same(b, 'a reload');
  table.time('reloaded');

  await page.keyboard.press('m');
  await page.getByRole('button', { name: 'Copy my rejoin link' }).click();
  await b.shot('menu');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const c = await Player.arrive('Ravi', table);
  await c.open(new URL(link).search.slice(1));
  await page.locator('.error').getByText('another window').waitFor({ timeout: 60_000 });
  await b.page.screenshot({ path: `shots/play-${table.room}-reconnect-replaced.png` });
  await b.context.close();
  await c.inside();
  await same(c, 'the rejoin link');
  // And he can go on from there.
  await c.use(table.room === 'circus' ? 'barbell' : 'writing');
  await c.shot('back');
}

/** Everything that no puzzle needs, so that nothing in a room is out of the crosshair's reach. */
async function sweep(table: Table): Promise<void> {
  const pair = await seated(table);
  const done = new Set(solution[table.room].flatMap((s) => ('use' in s ? [s.use] : 'talk' in s ? [s.talk] : 'at' in s ? [s.at] : [])));
  const { flags } = pair[0].team;
  const there = [...table.layout.interactables, ...table.layout.npcs].filter((i) => (!i.showIf || flags.includes(i.showIf)) && !(i.hideIf && flags.includes(i.hideIf)) && !done.has(i.id));
  const west = there.filter((i) => i.at[2] < there.map((t) => t.at[2]).sort((p, q) => p - q)[Math.floor(there.length / 2)]!);
  const halves = [west, there.filter((i) => !west.includes(i))];
  await Promise.all(
    pair.map(async (player, n) => {
      const left = [...halves[n]!];
      while (left.length) {
        const { p } = await player.stance();
        left.sort((i, j) => Math.hypot(i.at[0] - p[0], i.at[2] - p[2]) - Math.hypot(j.at[0] - p[0], j.at[2] - p[2]));
        const { id } = left.shift()!;
        await player.use(id).catch((e: Error) => table.error(e.message));
        if (['mirror', 'cage'].includes(id)) await player.shot(id);
      }
      table.time(`${player.name} touched ${halves[n]!.length} things by`);
    }),
  );
}

async function patrol(table: Table): Promise<void> {
  const [a, b] = await seated(table);
  a.brave = true;
  await Promise.all([a.to(0, 1.5), b.to(-2.6, 0)]);
  // On a slow day the first round is over before both have sat down, and this one is the second.
  const [early, earlyB] = [a.heard.length, b.heard.length];
  await a.hear('patrol', early, (m) => m.phase === 'bell', 110_000);
  await b.hear('patrol', earlyB, (m) => m.phase === 'bell');
  // Only what follows this bell counts: they may have sat down in the middle of an earlier round, still on their feet.
  const bell = (player: typeof a) => player.heard.findLastIndex((m) => m.t === 'patrol' && m.phase === 'bell');
  const [from, fromB] = [bell(a), bell(b)];
  const endsAt = await a.page.evaluate(() => app['room']!.endsAt);
  await a.hear('announce', 0, (m) => m.text.includes('handbell'));
  const hiding = b.hide();
  await a.page.locator('.patrol').getByText('He is coming').waitFor();
  await a.page.screenshot({ path: `shots/play-${table.room}-patrol-bell.png` });
  const { stance, seconds } = await a.hear('caught', from, () => true, 30_000);
  await a.page.locator('.blackout').getByText('He saw you').waitFor();
  await a.page.screenshot({ path: `shots/play-${table.room}-patrol-caught.png` });
  // The dark lifts by itself, frame by frame.
  await a.page.evaluate(async () => {
    const game = app['game']!;
    for (let n = 0; game['black'] > 0 && n < 100; n++) {
      game['blackout'](0.05);
      await new Promise((r) => setTimeout(r, 50));
    }
  });
  await a.page
    .waitForFunction(([x, , z]) => Math.hypot(app['game']!.debug.stance().p[0] - x, app['game']!.debug.stance().p[2] - z) < 0.2, stance.p, { timeout: 5000, polling: 50 })
    .catch(() => table.error('she does not wake where the server put her'));
  await b.hear('clock', fromB, (m) => endsAt - m.endsAt === seconds * 1000);
  await a.crouch();
  await b.page.evaluate(() => app['game']!.debug.look(-80, 5));
  await b.shot('hidden');
  await hiding;
  check(table, !b.heard.slice(fromB).some((m) => m.t === 'caught'), 'he was caught although he hid');
  check(table, a.heard.slice(from).filter((m) => m.t === 'caught').length === 1, 'she was caught twice in one round');
  a.brave = false;
  await a.use('bed-5');
}

export const PARTS: Record<string, Part> = {
  lobby: { speed: 3, play: lobby },
  solve: { speed: 6, from: () => ({ steps: 0 }), play: solve },
  finish: { speed: 3, from: (room) => ({ steps: last(room) }), play: finish },
  reconnect: { speed: 3, from: (room) => ({ steps: upTo(room, room === 'circus' ? 'pigeonholes' : 'wardrobe-top') }), play: reconnect },
  sweep: { speed: 8, from: (room) => ({ steps: last(room) }), play: sweep },
  /** For a server that takes no saved rooms: everything up to the last screen, with everybody gone for a moment in the middle. */
  evening: {
    remote: true,
    speed: 3,
    from: () => ({ steps: 0 }),
    play: async (table) => {
      await solve(table);
      await Promise.all(table.browser.contexts().map((context) => context.close()));
      await finish(table);
    },
  },
  // Slower than the rest, so that both are seated well before the first bell.
  patrol: { rooms: ['ward'], speed: 2, from: (room) => ({ steps: upTo(room, 'morgue-7') }), play: patrol },
};
