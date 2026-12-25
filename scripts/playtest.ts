import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { initPhysics } from '../src/physics.ts';
import { LAYOUTS } from '../src/shared/layouts/index.ts';
import type { ClientMessage, ServerMessage, StoryId } from '../src/shared/protocol.ts';
import { PARTS, type Part } from './playtest/parts.ts';

/**
 * Plays the rooms as two people in two browsers, over the real server.
 *
 *   bun run playtest [circus|ward] [--part name] [--speed n] [--server address]
 *
 * Without --part all parts of the room run, one after the other, each on a server of its own.
 * A part that starts in the middle gets a saved room, as after a restart of the server. --speed is how fast the clock
 * of the server and of the pages runs: every limit in the game counts in seconds of that clock. 1 is a real evening.
 *
 * With --server the rooms are on a server that is live, whose clock cannot be hurried and which takes no saved rooms:
 * only the parts that start at the beginning can run there (lobby, solve, evening).
 *
 * Saves shots/play-<room>-<part>-NN.png. Fails on any page or server error, and on anything that does not work as in the solution.
 */
const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const rooms = (['circus', 'ward'] as StoryId[]).filter((r) => args.includes(r) || !(args.includes('circus') || args.includes('ward')));
const wanted = option('--part');
const remote = option('--server')?.replace(/\/$/, '').replace(/^http/, 'ws');
const children = new Set<ChildProcess>();
// Whoever stops the test stops its browsers and servers too.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    for (const child of children) child.kill();
    process.exit(1);
  });
}

if (wanted && rooms.length === 1) process.exitCode = (await one(rooms[0]!, wanted, PARTS[wanted]!)) ? 0 : 1;
else {
  const jobs = rooms.flatMap((room) => Object.keys(PARTS).filter((p) => (wanted ? p === wanted : !PARTS[p]!.remote) && (PARTS[p]!.rooms ?? [room]).includes(room)).map((part) => ({ room, part })));
  for (const job of jobs) {
    const child = spawn(process.execPath, [import.meta.filename, job.room, '--part', job.part, ...['--speed', '--server'].flatMap((name) => (option(name) ? [name, option(name)!] : []))], { stdio: 'inherit' });
    children.add(child);
    const code = await new Promise((done) => child.on('close', done));
    children.delete(child);
    if (code) process.exitCode = 1;
  }
}

async function one(room: StoryId, name: string, part: Part): Promise<boolean> {
  const began = performance.now();
  const speed = remote ? 1 : Number(option('--speed') ?? part.speed);
  const errors: string[] = [];
  const notes = new Set<string>();
  const folder = mkdtempSync(join(tmpdir(), 'mystery-play-'));
  const file = join(folder, 'rooms.json');
  const save = part.from?.(room);
  if (remote && save?.steps) throw new Error(`${name} starts in the middle of a game, and ${remote} takes no saved rooms`);
  const start = remote ? save && (await begin(remote, room)) : save && (JSON.parse(execFileSync('bun', ['scripts/playtest/save.ts', room, String(save.steps), String(save.wait ?? 0), file], { encoding: 'utf8' })) as { code: string; tokens: string[]; now: number });

  const server = remote ? undefined : spawn('bun', ['scripts/playtest/server.ts', String(speed), ...(start ? [file, String(start.now)] : [])], { stdio: ['pipe', 'pipe', 'pipe'] });
  if (server) children.add(server);
  server?.stderr.on('data', (d) => errors.push(`server: ${String(d).trim()}`));
  const target = remote ?? (await new Promise<string>((resolve, reject) => {
    server!.stdout.once('data', (d) => resolve(`ws://127.0.0.1:${Number(d)}`));
    server!.once('exit', () => reject(new Error(`the server did not start: ${errors.join()}`)));
  }));
  await initPhysics();
  const vite = await createServer({
    // Its own cache.
    cacheDir: `node_modules/.vite-play/${room}-${name}`,
    server: { port: 0, strictPort: false, hmr: false, proxy: { '/ws': { target, ws: true, changeOrigin: true } } },
    logLevel: 'silent',
  });
  await vite.listen();
  // Drawing runs on the CPU (SwiftShader), so it works without a GPU.
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
  });
  let count = 0;
  let times = '';
  try {
    await part.play({
      browser, room, speed, still: true, layout: LAYOUTS[room], url: vite.resolvedUrls!.local[0]!,
      seats: start ? start.tokens.map((token) => `room=${start.code}&seat=${token}`) : [],
      shot: async (page, label) => void (await page.screenshot({ path: `shots/play-${room}-${name}-${String(++count).padStart(2, '0')}-${label}.png` })),
      error: (text) => errors.push(text),
      note: (text) => notes.add(text),
      time: (label) => (times += ` ${label} ${((performance.now() - began) / 1000).toFixed(0)}s`),
    });
  } catch (error) {
    errors.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
    for (const page of browser.contexts().flatMap((c) => c.pages())) await page.screenshot({ path: `shots/play-${room}-${name}-failed-${++count}.png`, timeout: 10_000 }).catch(() => {});
  }
  await browser.close();
  await vite.close();
  server?.stdin.end();
  rmSync(folder, { recursive: true, force: true });
  console.log(`${errors.length ? 'FAILED' : 'ok'}  ${room} ${name}  ${((performance.now() - began) / 1000).toFixed(0)} s (${times.trim()})`);
  for (const note of notes) console.log(`  note: ${note}`);
  for (const error of errors) console.log(`  ERROR ${error}`);
  return !errors.length;
}

/** Opens a room on a live server, seats two people and starts the game. */
async function begin(address: string, story: StoryId): Promise<{ code: string; tokens: string[]; now: number }> {
  const sit = (path: string, first: ClientMessage) =>
    new Promise<{ ws: WebSocket; seat: Extract<ServerMessage, { t: 'welcome' }> }>((resolve, reject) => {
      const ws = new WebSocket(`${address}/ws${path}`);
      ws.onopen = () => ws.send(JSON.stringify(first));
      ws.onerror = () => reject(new Error(`${address} does not answer`));
      ws.onmessage = ({ data }) => {
        const message = JSON.parse(String(data)) as ServerMessage;
        if (message.t === 'welcome') resolve({ ws, seat: message });
      };
    });
  const host = await sit('', { t: 'create', story, name: 'Asha' });
  const { code } = host.seat;
  const guest = await sit(`?room=${code}`, { t: 'join', code, name: 'Ravi' });
  const started = new Promise((done) => guest.ws.addEventListener('message', ({ data }) => String(data).includes('"started"') && done(0)));
  host.ws.send(JSON.stringify({ t: 'start' }));
  await started;
  for (const { ws } of [host, guest]) ws.close();
  return { code, tokens: [host, guest].map(({ seat }) => seat.you.token), now: host.seat.now };
}
