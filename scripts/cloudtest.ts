import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { get } from 'node:https';
import { get as plainGet } from 'node:http';
import { PING, PONG } from '../src/shared/line.ts';
import type { ClientMessage, ServerMessage } from '../src/shared/protocol.ts';

/**
 * Checks the Cloudflare version of the server over real connections: seats, saving, rooms that are put away, files.
 *
 *   bun run cloudtest              on this machine, in Cloudflare's own runtime. Needs `cf build --mode cloudflare` first.
 *   bun run cloudtest <address>    where it is live. Opens six rooms, which is what one visitor may do in a minute.
 */
type Message<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;

const given = process.argv[2]?.replace(/\/$/, '');
const PORT = 8799;
const base = given ?? `http://127.0.0.1:${PORT}`;
const state = mkdtempSync(join(tmpdir(), 'truth-or-stay-cloud-'));
let local: ChildProcess | undefined;
let failed = 0;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

function check(what: string, ok: boolean, detail: unknown = ''): void {
  if (!ok) failed++;
  console.log(`${ok ? 'ok    ' : 'FAILED'} ${what}${ok ? '' : `  ${JSON.stringify(detail)}`}`);
}

async function up(): Promise<void> {
  local = spawn('node_modules/.bin/vite', ['preview', '--mode', 'cloudflare', '--port', String(PORT), '--strictPort'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, CLOUD_STATE: state },
  });
  for (let i = 0; i < 100; i++, await sleep(200)) if (await fetch(`${base}/build.txt`).then((r) => r.ok, () => false)) return;
  throw new Error('the local server did not start');
}

async function down(): Promise<void> {
  if (!local) return;
  const gone = new Promise((done) => local!.once('exit', done));
  local.kill('SIGTERM');
  await gone;
}

async function connect(room = '') {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws${room && `?room=${room}`}`);
  const inbox: ServerMessage[] = [];
  let pongs = 0;
  const closed = new Promise<number>((done) => (ws.onclose = (event) => done(event.code)));
  ws.onmessage = (event) => (event.data === PONG ? pongs++ : inbox.push(JSON.parse(String(event.data)) as ServerMessage));
  await new Promise<void>((done, fail) => {
    ws.onopen = () => done();
    ws.onerror = () => fail(new Error('refused'));
  });
  return {
    closed,
    close: () => ws.close(),
    send: (message: ClientMessage) => ws.send(JSON.stringify(message)),
    /** Milliseconds there and back. */
    async ping(): Promise<number> {
      const [before, began] = [pongs, performance.now()];
      ws.send(PING);
      while (pongs === before && performance.now() - began < 5000) await sleep(1);
      return performance.now() - began;
    },
    async next<T extends ServerMessage['t']>(t: T, ms = 8000): Promise<Message<T>> {
      for (const until = Date.now() + ms; Date.now() < until; await sleep(5)) {
        const i = inbox.findIndex((m) => m.t === t);
        if (i >= 0) return inbox.splice(0, i + 1).at(-1) as Message<T>;
      }
      throw new Error(`no ${t} message`);
    },
  };
}

async function open(name = 'Asha') {
  const host = await connect();
  host.send({ t: 'create', story: 'circus', name });
  const { code, you } = await host.next('welcome');
  return { host, code, you };
}

/** Unpacked by nobody, to see what really travels. */
const raw = (path: string, accept: string) =>
  new Promise<{ status: number; headers: Record<string, unknown>; body: Buffer }>((done, fail) => {
    (base.startsWith('https') ? get : plainGet)(`${base}${path}`, { headers: { 'accept-encoding': accept } }, (answer) => {
      const parts: Buffer[] = [];
      answer.on('data', (part: Buffer) => parts.push(part)).on('end', () => done({ status: answer.statusCode!, headers: answer.headers, body: Buffer.concat(parts) }));
    }).on('error', fail);
  });

async function files(): Promise<void> {
  const page = await raw('/?room=ABCDE', 'br');
  check('the page comes, and tells other sites nothing', page.status === 200 && page.headers['referrer-policy'] === 'no-referrer' && String(page.headers['content-security-policy']).includes("default-src 'self'"), page.headers);
  const html = (page.headers['content-encoding'] === 'br' ? brotliDecompressSync(page.body) : page.body).toString();
  const script = /\/assets\/index-[\w-]+\.js/.exec(html)![0];
  const js = await raw(script, 'br, gzip');
  check('scripts are kept for good', js.status === 200 && String(js.headers['cache-control']).includes('immutable'), js.headers);
  const model = await raw('/models/baked/circus.glb?v=1', 'br, gzip');
  const glb = model.headers['content-encoding'] === 'br' ? brotliDecompressSync(model.body) : model.body;
  // The local runtime unpacks them on the way out, and says so.
  const packed = model.headers['mf-content-encoding'] === 'br' || model.body.length < glb.length / 2;
  check(`models travel compressed (${(model.body.length / 1e6).toFixed(2)} of ${(glb.length / 1e6).toFixed(2)} MB)`, glb.subarray(0, 4).toString() === 'glTF' && packed, model.headers);
  check('models are kept for good, as models', String(model.headers['cache-control']).includes('immutable') && model.headers['content-type'] === 'model/gltf-binary', model.headers);
  for (const [path, status] of [['/assets/gone-1.js', 404], ['/models/gone.glb', 404], ['/models/baked/circus.glb.map', 404], ['/ws', 400], ['/some/page', 200]] as const) {
    const answer = await raw(path, 'br');
    check(`${path} is answered with ${status}`, answer.status === status, answer.status);
  }
}

async function seats(): Promise<void> {
  const { host, code, you } = await open();
  const guest = await connect(code);
  guest.send({ t: 'join', code: code.toLowerCase(), name: 'Ravi' });
  guest.send({ t: 'join', code, name: 'Ravi' });
  await guest.next('welcome');
  const twice = await guest.next('welcome');
  check('a friend joins, and a second click takes no second seat', twice.players.map((p) => p.name).join() === 'Asha,Ravi', twice.players);
  guest.send({ t: 'chat', text: 'hello' });
  check('chat arrives', (await host.next('chat')).text === 'hello');
  host.send({ t: 'start' });
  const { endsAt, stance, now: startedAt } = await guest.next('started');
  const began = performance.now();
  check('a ping is answered', (await host.ping()) < 5000);
  host.send({ t: 'move', ...stance, yaw: 1.5 });
  // The first one may still be from before the step.
  let seen = await guest.next('snap');
  if (!seen.players.some(([id, , , , yaw]) => id === you.id && yaw === 1.5)) seen = await guest.next('snap');
  check('steps are seen by the others', seen.players.some(([id, , , , yaw]) => id === you.id && yaw === 1.5), seen);

  const late = await connect(code);
  late.send({ t: 'join', code, name: 'Late' });
  check('nobody new after the start', (await late.next('error')).reason === 'started');
  const lost = await connect('ZZZZZ');
  lost.send({ t: 'join', code: 'ZZZZZ', name: 'Lost' });
  check('a wrong code is said to be wrong', (await lost.next('error')).reason === 'missing');
  check('and the line is closed', (await lost.closed) === 1000);

  const notes = Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, text: '\u0915'.repeat(400) }));
  host.send({ t: 'board', board: { notes, spots: {}, links: [] } });
  const other = await connect(code);
  other.send({ t: 'resume', code, token: you.token, takeover: false });
  check('a seat in use is not given away', (await other.next('error')).reason === 'seat');
  other.send({ t: 'resume', code, token: you.token, takeover: true });
  const back = await other.next('welcome');
  check('a seat can be taken over, with its notes', back.board.notes.length === 30 && back.board.notes[0]!.text.length === 400);
  check('the old window is told', (await host.next('error')).reason === 'seat' && (await host.closed) === 4000);
  other.close();
  let players;
  do ({ players } = await guest.next('players'));
  while (players[0]!.online);
  check('the others see who dropped out', true);
  // Everybody is gone for a while: the seats stay, and the clock runs on.
  guest.close();
  await sleep(3000);
  const again = await connect(code);
  again.send({ t: 'resume', code, token: you.token, takeover: false });
  const welcome = await again.next('welcome');
  check('after everybody was gone the game is still there', welcome.phase === 'playing' && welcome.board.notes.length === 30);
  check('and the clock did not wait', welcome.endsAt < endsAt + 61_000 && Math.abs(welcome.now - startedAt - (performance.now() - began)) < 2000, { given: welcome.endsAt - endsAt });
  again.close();
}

/** Cloudflare puts a room away after ten quiet seconds, with its lines open. */
async function sleeping(): Promise<void> {
  const { host, code } = await open('Host');
  const guest = await connect(code);
  guest.send({ t: 'join', code, name: 'Guest' });
  await guest.next('welcome');
  for (let i = 0; i < 4; i++) {
    await sleep(4000);
    await host.ping();
  }
  guest.send({ t: 'chat', text: 'still here?' });
  check('a lobby that was put away wakes up', (await host.next('chat')).text === 'still here?');
  host.send({ t: 'start' });
  check('and the game can start', (await guest.next('started')).endsAt > Date.now());
  host.send({ t: 'chat', text: 'go' });
  check('with everybody in it', (await guest.next('chat')).text === 'go');
  host.close();
  guest.close();
}

async function leaving(): Promise<void> {
  const { host, code } = await open('Gone');
  host.send({ t: 'leave' });
  await host.closed;
  const guest = await connect(code);
  guest.send({ t: 'join', code, name: 'Guest' });
  check('a lobby that everybody left is gone', (await guest.next('error')).reason === 'missing');
}

/** The server is stopped in the middle of a game. */
async function cut(): Promise<void> {
  const { host, code, you } = await open('Cut');
  host.send({ t: 'start' });
  host.send({ t: 'ready' });
  await host.next('started');
  const { endsAt } = await host.next('clock');
  await sleep(500);
  await down();
  await sleep(4000);
  await up();
  const back = await connect(code);
  back.send({ t: 'resume', code, token: you.token, takeover: true });
  const welcome = await back.next('welcome');
  check('a game survives a restart, and the lost time is given back', welcome.phase === 'playing' && welcome.endsAt > endsAt + 3000, { given: welcome.endsAt - endsAt });
  back.close();
}

async function limits(): Promise<void> {
  // Cloudflare counts roughly, and a little late.
  let opened = 0;
  let refused = 0;
  for (let i = 0; i < 12 && refused < 10; i++) {
    const tries = await Promise.all(Array.from({ length: 10 }, () => connect().then((line) => (line.close(), true), () => false)));
    opened += tries.filter(Boolean).length;
    refused += tries.filter((ok) => !ok).length;
  }
  check(`one visitor cannot open rooms without end (stopped after ${opened})`, refused >= 10);
}

try {
  if (!given) await up();
  await Promise.all([files(), seats(), sleeping(), leaving()]);
  if (!given) await cut();
  else {
    const line = await connect('PINGS');
    const times = [];
    for (let i = 0; i < 15; i++) times.push(await line.ping());
    times.sort((a, b) => a - b);
    console.log(`       there and back in ${times[7]!.toFixed(0)} ms, at worst ${times[14]!.toFixed(0)} ms`);
    line.close();
  }
  await limits();
} catch (error) {
  failed++;
  console.error('FAILED', error);
}
await down();
rmSync(state, { recursive: true, force: true });
console.log(failed ? `${failed} FAILED` : 'All fine.');
process.exit(failed ? 1 : 0);
