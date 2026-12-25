import { afterEach, expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../server/app.ts';
import { gzipped } from '../server/pack.ts';
import type { Story } from '../server/story/types.ts';
import type { ClientMessage, ServerMessage } from '../src/shared/protocol.ts';

type Message<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;

/** The least a story can be: these tests are about seats and sockets. */
const story: Story = {
  id: 'circus', title: 'Fake', synopsis: '', minutes: 30, start: ['card'],
  clues: { card: { title: 'Card', text: 'A card.', style: 'note' } },
  insights: [], items: {}, events: [], use: {}, npcs: {}, nudges: [], locks: {},
  won: [{ title: 'Won', paragraphs: [] }],
  lost: [{ title: 'Lost', paragraphs: [] }],
};

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0).reverse()) fn();
});

function serve(saveTo?: string) {
  const server = startServer(0, { stories: { circus: story, ward: story }, ...(saveTo && { saveTo }) });
  cleanups.push(() => server.stop());
  return server;
}

function temporary(): string {
  const dir = mkdtempSync(join(tmpdir(), 'truth-or-stay-'));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A real browser-side socket. `next` waits for a message of one kind, taking them in order. */
async function connect(port: number | undefined) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const inbox: ServerMessage[] = [];
  let wake = () => {};
  ws.onmessage = (event) => {
    inbox.push(JSON.parse(String(event.data)) as ServerMessage);
    wake();
  };
  const closed = new Promise<number>((done) => (ws.onclose = (event) => done(event.code)));
  await new Promise((done, fail) => {
    ws.onopen = done;
    ws.onerror = fail;
  });
  cleanups.push(() => ws.close());
  return {
    closed,
    close: () => ws.close(),
    send: (message: ClientMessage) => ws.send(JSON.stringify(message)),
    raw: (text: string) => ws.send(text),
    async next<T extends ServerMessage['t']>(t: T): Promise<Message<T>> {
      for (const deadline = Date.now() + 3000; Date.now() < deadline; ) {
        const i = inbox.findIndex((m) => m.t === t);
        if (i >= 0) return inbox.splice(0, i + 1).at(-1) as Message<T>;
        await new Promise<void>((done) => {
          const timer = setTimeout(done, 100);
          wake = () => (clearTimeout(timer), done());
        });
      }
      throw new Error(`no ${t} message`);
    },
  };
}

const board = { notes: [{ id: 'n1', text: 'check the clock' }], spots: {}, links: [] };

async function newGame(port: number | undefined) {
  const host = await connect(port);
  host.send({ t: 'create', story: 'circus', name: 'Asha' });
  const { code, you } = await host.next('welcome');
  return { host, code, you };
}

test('create, join, start, and nobody new after that', async () => {
  const { port } = serve();
  const { host, code } = await newGame(port);
  const guest = await connect(port);
  guest.raw('garbage');
  guest.send({ t: 'join', code: code.toLowerCase(), name: 'Ravi' });
  expect(await guest.next('welcome')).toMatchObject({ phase: 'lobby', players: [{ name: 'Asha', host: true }, { name: 'Ravi', host: false }] });
  guest.send({ t: 'chat', text: 'hello' });
  expect(await host.next('chat')).toMatchObject({ from: 'Ravi', text: 'hello' });
  host.send({ t: 'start' });
  await guest.next('started');

  const late = await connect(port);
  late.send({ t: 'join', code, name: 'Late' });
  expect((await late.next('error')).reason).toBe('started');
  late.send({ t: 'join', code: 'NOPE2', name: 'Late' });
  expect((await late.next('error')).reason).toBe('missing');
});

test('a dropped player returns to the same seat with everything intact', async () => {
  const { port } = serve();
  const { host, code, you } = await newGame(port);
  const guest = await connect(port);
  guest.send({ t: 'join', code, name: 'Ravi' });
  await guest.next('welcome');
  host.send({ t: 'start' });
  const { endsAt } = await host.next('started');
  host.send({ t: 'board', board });
  host.send({ t: 'chat', text: 'going' });
  await guest.next('chat');
  host.close();
  while ((await guest.next('players')).players[0]!.online);

  const back = await connect(port);
  back.send({ t: 'resume', code, token: 'wrong', takeover: false });
  expect((await back.next('error')).reason).toBe('bad');
  back.send({ t: 'resume', code, token: you.token, takeover: false });
  const welcome = await back.next('welcome');
  expect(welcome).toMatchObject({ you, phase: 'playing', board, team: { clues: [{ id: 'card' }] } });
  // Only the moment in which there was no server is given back.
  expect(welcome.endsAt).toBeGreaterThanOrEqual(endsAt);
  expect(welcome.endsAt).toBeLessThan(endsAt + 2000);
});

test('a seat in use is only taken over on request, and the old window is told', async () => {
  const { port } = serve();
  const { host, code, you } = await newGame(port);
  const other = await connect(port);
  other.send({ t: 'resume', code, token: you.token, takeover: false });
  expect((await other.next('error')).reason).toBe('seat');
  other.send({ t: 'resume', code, token: you.token, takeover: true });
  expect((await other.next('welcome')).you).toEqual(you);
  expect((await host.next('error')).reason).toBe('seat');
  expect(await host.closed).toBe(4000);
  // Closing the old window must not take the seat offline, nor must asking twice.
  other.send({ t: 'resume', code, token: you.token, takeover: true });
  expect((await other.next('welcome')).players[0]!.online).toBe(true);
  other.send({ t: 'start' });
  await other.next('started');
});

test('clicking twice takes one seat, and going elsewhere leaves nobody behind in the lobby', async () => {
  const { port } = serve();
  const { host, code } = await newGame(port);
  const guest = await connect(port);
  guest.send({ t: 'join', code, name: 'Ravi' });
  guest.send({ t: 'join', code, name: 'Ravi' });
  const first = await guest.next('welcome');
  const again = await guest.next('welcome');
  expect(again.you).toEqual(first.you);
  expect(again.players).toHaveLength(2);
  guest.send({ t: 'create', story: 'circus', name: 'Ravi' });
  await guest.next('welcome');
  let players;
  do ({ players } = await host.next('players'));
  while (players.length > 1);
  // The host's own room goes away with the last player.
  host.send({ t: 'create', story: 'circus', name: 'Asha' });
  await host.next('welcome');
  guest.send({ t: 'join', code, name: 'Ravi' });
  expect((await guest.next('error')).reason).toBe('missing');
});

test('a full house makes room by closing what nobody is in', async () => {
  const { port } = serve();
  const { host, code, you } = await newGame(port);
  host.send({ t: 'start' });
  await host.next('started');
  for (let i = 0; i < 199; i++) {
    const ws = await connect(port);
    ws.send({ t: 'create', story: 'circus', name: 'X' });
    await ws.next('welcome');
    ws.close();
  }
  host.close();
  const late = await connect(port);
  late.send({ t: 'create', story: 'circus', name: 'Late' });
  await late.next('welcome');
  // A game that was left a moment ago is not what gets closed.
  const back = await connect(port);
  back.send({ t: 'resume', code, token: you.token, takeover: true });
  expect((await back.next('welcome')).phase).toBe('playing');
});

test('the longest notes in any script fit through, and nothing else breaks the line', async () => {
  const { port } = serve();
  const { host, code, you } = await newGame(port);
  const notes = Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, text: '\u0915'.repeat(400) }));
  host.send({ t: 'board', board: { ...board, notes } });
  host.raw('{"t":"use","id":"__proto__"}');
  host.raw('{"t":"link","a":"__proto__","b":"constructor"}');
  host.raw('{"t":"answer","lock":"constructor","value":"1"}');
  host.raw('[');
  host.send({ t: 'chat', text: 'still here' });
  await host.next('chat');
  host.send({ t: 'resume', code, token: you.token, takeover: true });
  expect((await host.next('welcome')).board.notes).toEqual(notes);
});

test('a missing file is not answered with the page', async () => {
  const { port } = serve();
  for (const [path, status] of [['/assets/gone-123.js', 404], ['/models/gone.glb', 404], ['/%00', 400], ['/..%2fpackage.json', 404]] as const) {
    expect((await fetch(`http://127.0.0.1:${port}${path}`)).status, path).toBe(status);
  }
});

test('scripts and models go out gzipped, pictures as they are, and a new build is noticed', async () => {
  const dir = temporary();
  const script = join(dir, 'game.js');
  const text = 'export const room = 1;\n'.repeat(500);
  writeFileSync(script, text);
  const small = (await gzipped(script, 'a'))!;
  expect(small.length).toBeLessThan(text.length / 10);
  expect(new TextDecoder().decode(Bun.gunzipSync(small))).toBe(text);
  writeFileSync(script, 'changed');
  expect(new TextDecoder().decode(Bun.gunzipSync((await gzipped(script, 'b'))!))).toBe('changed');
  expect(await gzipped(join(dir, 'wall.webp'), 'a')).toBeNull();
  expect(await gzipped(join(dir, 'gone.js'), 'a')).toBeNull();
});

test('a built file goes out in its best compression, and is kept for good when its address says what is in it', async () => {
  const dist = temporary();
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>page</title>');
  writeFileSync(join(dist, 'chair.glb'), 'plain');
  writeFileSync(join(dist, 'chair.glb.br'), Bun.zstdCompressSync('not really brotli'));
  const server = startServer(0, { stories: { circus: story, ward: story }, dist });
  cleanups.push(() => server.stop());
  const get = (path: string, accept: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: { 'accept-encoding': accept }, decompress: false } as RequestInit);

  const best = await get('/chair.glb?v=abc', 'gzip, br');
  expect(best.headers.get('content-encoding')).toBe('br');
  expect(best.headers.get('content-type')).toBe('model/gltf-binary');
  expect(best.headers.get('cache-control')).toContain('immutable');
  expect((await get('/chair.glb?v=abc', 'gzip')).headers.get('content-encoding')).toBe('gzip');
  const plain = await get('/chair.glb', 'identity');
  expect(plain.headers.get('content-encoding')).toBeNull();
  expect(plain.headers.get('cache-control')).toBe('no-cache');
  expect(await plain.text()).toBe('plain');

  // A room link holds a code, and a rejoin link a seat: neither goes to other sites, and other sites cannot frame the game.
  const page = await get('/?room=ABCDE&seat=x', 'identity');
  expect(page.headers.get('referrer-policy')).toBe('no-referrer');
  expect(page.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
});

test('games survive a restart of the server', async () => {
  const saveTo = join(temporary(), 'data', 'rooms.json');
  const first = serve(saveTo);
  const { host, code, you } = await newGame(first.port);
  host.send({ t: 'start' });
  const { endsAt } = await host.next('started');
  host.send({ t: 'board', board });
  host.send({ t: 'chat', text: 'saved?' });
  await host.next('chat');
  first.stop();

  const second = serve(saveTo);
  const back = await connect(second.port);
  back.send({ t: 'resume', code, token: you.token, takeover: false });
  const welcome = await back.next('welcome');
  expect(welcome).toMatchObject({ you, phase: 'playing', board, team: { clues: [{ id: 'card' }] } });
  // Only the moment in which there was no server is given back.
  expect(welcome.endsAt).toBeGreaterThanOrEqual(endsAt);
  expect(welcome.endsAt).toBeLessThan(endsAt + 2000);
  const late = await connect(second.port);
  late.send({ t: 'join', code, name: 'Late' });
  expect((await late.next('error')).reason).toBe('started');
});

test('a broken save is moved aside and the server starts anyway', async () => {
  for (const text of ['{"half', '[{"version":1,"story":"circus"}]']) {
    const dir = temporary();
    const saveTo = join(dir, 'rooms.json');
    writeFileSync(saveTo, text);
    const server = serve(saveTo);
    await newGame(server.port);
    const aside = readdirSync(dir).find((name) => name.includes('.bad-'))!;
    expect(readFileSync(join(dir, aside), 'utf8')).toBe(text);
    server.stop();
    expect(existsSync(saveTo)).toBe(true);
  }
});
