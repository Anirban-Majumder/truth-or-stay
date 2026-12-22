import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { freemem, tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { initPhysics } from '../src/physics.ts';
import { LAYOUTS } from '../src/shared/layouts/index.ts';
import type { StoryId } from '../src/shared/protocol.ts';
import { PARTS, type Part } from './playtest/parts.ts';

/**
 * Plays the rooms as two people in two browsers, over the real server.
 *
 *   bun run playtest [circus|ward] [--part name] [--speed n]
 *
 * Without --part all parts of the room run, each on a server of its own, two at a time when there is memory for it.
 * A part that starts in the middle gets a saved room, as after a restart of the server. --speed is how fast the clock
 * of the server and of the pages runs: every limit in the game counts in seconds of that clock. 1 is a real evening.
 *
 * Saves shots/play-<room>-<part>-NN.png. Fails on any page error, server error, or walk the server did not accept.
 */
const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const rooms = (['circus', 'ward'] as StoryId[]).filter((r) => args.includes(r) || !(args.includes('circus') || args.includes('ward')));
const wanted = option('--part');
const GIGA = 2 ** 30;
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
  const jobs = rooms.flatMap((room) => Object.keys(PARTS).filter((p) => (!wanted || p === wanted) && (PARTS[p]!.rooms ?? [room]).includes(room)).map((part) => ({ room, part })));
  const lane = async (): Promise<void> => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const child = spawn(process.execPath, [import.meta.filename, job.room, '--part', job.part, ...(option('--speed') ? ['--speed', option('--speed')!] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
      children.add(child);
      let text = '';
      for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => (text += d));
      const code = await new Promise((done) => child.on('close', done));
      children.delete(child);
      console.log(text.trimEnd());
      if (code) process.exitCode = 1;
    }
  };
  await Promise.all(freemem() > 2.5 * GIGA ? [lane(), lane()] : [lane()]);
}

async function one(room: StoryId, name: string, part: Part): Promise<boolean> {
  const began = performance.now();
  const speed = Number(option('--speed') ?? part.speed);
  const errors: string[] = [];
  const notes = new Set<string>();
  const folder = mkdtempSync(join(tmpdir(), 'mystery-play-'));
  const file = join(folder, 'rooms.json');
  const save = part.from?.(room);
  const start = save && (JSON.parse(execFileSync('bun', ['scripts/playtest/save.ts', room, String(save.steps), String(save.wait ?? 0), file], { encoding: 'utf8' })) as { code: string; tokens: string[]; now: number });

  const server = spawn('bun', ['scripts/playtest/server.ts', String(speed), ...(start ? [file, String(start.now)] : [])], { stdio: ['pipe', 'pipe', 'pipe'] });
  children.add(server);
  server.stderr.on('data', (d) => errors.push(`server: ${String(d).trim()}`));
  const port = await new Promise<number>((resolve, reject) => {
    server.stdout.once('data', (d) => resolve(Number(d)));
    server.once('exit', () => reject(new Error(`the server did not start: ${errors.join()}`)));
  });
  await initPhysics();
  const vite = await createServer({
    // Its own cache, because two of these may run side by side.
    cacheDir: `node_modules/.vite-play/${room}-${name}`,
    server: { port: 0, strictPort: false, hmr: false, proxy: { '/ws': { target: `ws://127.0.0.1:${port}`, ws: true } } },
    logLevel: 'silent',
  });
  await vite.listen();
  // Drawing runs on the CPU (SwiftShader), because ani-box has no GPU.
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
  });
  let count = 0;
  let times = '';
  try {
    await part.play({
      browser, room, speed, cold: true, layout: LAYOUTS[room], url: vite.resolvedUrls!.local[0]!,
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
  server.stdin.end();
  rmSync(folder, { recursive: true, force: true });
  console.log(`${errors.length ? 'FAILED' : 'ok'}  ${room} ${name}  ${((performance.now() - began) / 1000).toFixed(0)} s (${times.trim()})`);
  for (const note of notes) console.log(`  note: ${note}`);
  for (const error of errors) console.log(`  ERROR ${error}`);
  return !errors.length;
}
