import { PONG } from '../../src/shared/line.ts';
import type { Browser, BrowserContext, Page } from 'playwright-core';
import { STORIES } from '../../server/story/index.ts';
import type { App } from '../../src/app.ts';
import type { Layout, Vec3 } from '../../src/shared/layout.ts';
import type { ClientMessage, LockAnswer, ServerMessage, StoryId } from '../../src/shared/protocol.ts';
import { SPOTS } from '../../tests/spots.ts';
import { Paths, type Way } from './paths.ts';
import type { Step } from './solution.ts';

/** In the page. src/main.ts puts it there in development. */
declare const app: App;

type Message<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;
type Shot = (page: Page, name: string) => Promise<void>;
export type Setup = {
  browser: Browser; url: string; room: StoryId; layout: Layout; speed: number;
  shot: Shot;
  /** Draws only for the pictures. On the CPU, frames take longer than all the walking. */
  still: boolean;
  error(text: string): void; note(text: string): void;
};

const CLIMB: Record<string, Way> = {
  perch: [[4.6, -1.6], [6.3, -1.6, 'jump'], [6.3, -0.55, 'jump'], [6.3, 0.55, 'jump'], [6.45, 2.3, 'jump'], [6.5, 2.6]],
  'wardrobe-top': [[3, 4], [3.9, 3.95], [3.9, 5, 'jump'], [4.3, 6.45, 'jump']],
  cannon: [[0, -17.6], [1.3, -17.6, 'jump']],
  'wire-lanterns': [
    [6.6, -10], [6.6, -11.15, 'jump'], [6.6, -11.85, 'jump'], [6.6, -12.55, 'jump'], [6.6, -13.25, 'jump'], [6.6, -13.95, 'jump'], [6.6, -15, 'jump'], [1.5, -15],
    [0.6, -15, 'crouch'],
  ],
  'net-hooks': [[-0.9, -15, 'crouch'], [-6.5, -15]],
};
/** Off a high place and onto the floor. */
const DOWN: Record<string, Way> = {
  perch: [[4.6, 2.2]], 'wardrobe-top': [[2.9, 6.3]], cannon: [[0.3, -17.6]], 'wire-lanterns': [[0.6, -13.6]], 'net-hooks': [[-6.5, -13]],
};

/** One person at one computer. Everything goes through the page: legs, crosshair, keys, mouse. */
export class Player {
  readonly name: string;
  readonly page: Page;
  readonly context: BrowserContext;
  readonly heard: ServerMessage[] = [];
  private setup: Setup;
  private paths: Paths;
  private high: string | null = null;
  /** When the next round is due, on the page's clock. Agnes says so before the first, and after that they are regular. */
  private bellAt = Infinity;
  private listeners = new Set<() => void>();
  /** Set while a check wants this player to be seen. */
  brave = false;

  private constructor(name: string, context: BrowserContext, page: Page, setup: Setup) {
    this.name = name;
    this.context = context;
    this.page = page;
    this.setup = setup;
    this.paths = new Paths(setup.layout);
  }

  static async arrive(name: string, setup: Setup): Promise<Player> {
    const context = await setup.browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['clipboard-read', 'clipboard-write'] });
    // The page's clock runs as fast as the server's. See server.ts.
    await context.addInitScript(([speed, still]) => {
      localStorage.setItem('mr:quality', 'low');
      // Has read the note before Ward Nine.
      localStorage.setItem('mr:warned', '1');
      // Shaders are made when they are first needed, not all of them up front.
      const replace = history.replaceState.bind(history);
      history.replaceState = (data, unused, url) => replace(data, unused, url ? `${String(url)}&cold` : url);
      // Nothing is drawn but the pictures this test takes: see shot().
      if (still) window.requestAnimationFrame = () => 0;
      if (speed === 1) return;
      const now = performance.now.bind(performance);
      const [later, often] = [window.setTimeout.bind(window), window.setInterval.bind(window)];
      performance.now = () => now() * speed;
      Object.assign(window, {
        setTimeout: (f: TimerHandler, ms = 0, ...rest: unknown[]) => later(f, ms / speed, ...rest),
        setInterval: (f: TimerHandler, ms = 0, ...rest: unknown[]) => often(f, ms / speed, ...rest),
      });
    }, [setup.speed, setup.still] as const);
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(90_000);
    const player = new Player(name, context, page, setup);
    page.on('pageerror', (e) => setup.error(`${name}: ${e.stack ?? e.message}`));
    page.on('console', (m) => m.type() === 'error' && setup.error(`${name}: ${m.text()} ${m.location().url}`));
    page.on('websocket', (socket) => {
      if (new URL(socket.url()).pathname !== '/ws') return;
      socket.on('framereceived', ({ payload }) => {
        if (payload === PONG) return;
        const message = JSON.parse(String(payload)) as ServerMessage;
        // At this speed a hiccup of the machine looks like a long one of the network. A wall that is not there ends in "stuck".
        if (message.t === 'correct') setup.note(`${name} was pulled back by the server`);
        if (message.t === 'caught') setup.note(`${name} was caught`);
        const { patrol } = setup.layout;
        const now = performance.now() * setup.speed;
        if (patrol && message.t === 'patrol' && message.phase === 'bell') player.bellAt = now + patrol.every * 1000;
        if (patrol && message.t === 'team' && player.bellAt === Infinity && message.team.flags.includes(patrol.from)) player.bellAt = now + patrol.first * 1000;
        player.heard.push(message);
        for (const listener of [...player.listeners]) listener();
      });
    });
    return player;
  }

  async open(query: string): Promise<void> {
    await this.page.goto(`${this.setup.url}?webgl${query ? `&${query}` : ''}`);
  }

  /** Waits for a message that came after the `from`-th. */
  hear<T extends ServerMessage['t']>(t: T, from = 0, fits: (m: Message<T>) => boolean = () => true, ms = 15_000): Promise<Message<T>> {
    const find = () => this.heard.slice(from).find((m): m is Message<T> => m.t === t && fits(m as Message<T>));
    return new Promise((resolve, reject) => {
      const check = () => {
        const found = find();
        if (!found) return;
        this.listeners.delete(check);
        clearTimeout(timer);
        resolve(found);
      };
      const timer = setTimeout(() => {
        this.listeners.delete(check);
        reject(new Error(`${this.name} never heard "${t}" (last: ${JSON.stringify(this.heard.at(-1)).slice(0, 200)})`));
      }, ms);
      this.listeners.add(check);
      check();
    });
  }

  get team() {
    const last = this.heard.findLast((m) => m.t === 'team' || m.t === 'welcome') as Message<'team'> | undefined;
    return last?.team ?? { flags: [], clues: [], items: [], threads: [] };
  }

  async until(token: string): Promise<void> {
    const has = () => this.team.flags.includes(token) || this.team.clues.some((c) => c.id === token);
    if (!has()) await this.hear('team', 0, has, 60_000);
  }

  /** Waits for the room and stops it from drawing all the time: on the CPU that would starve everything else. */
  async inside(): Promise<void> {
    await this.page.waitForFunction(() => 'app' in globalThis && !!app['hud'] && !!app['game'], undefined, { timeout: 120_000, polling: 50 });
    await this.page.evaluate(() => void app['game']!['renderer'].setAnimationLoop(null));
    const { p } = await this.stance();
    const spots = SPOTS[this.setup.room];
    this.high = Object.keys(CLIMB).find((id) => p[1] > 0.3 && spots[id] && Math.hypot(...spots[id].slice(0, 3).map((v, i) => Number(v) - p[i]!)) < 1) ?? null;
    if ((await this.panel()) === 'intro') await this.page.getByRole('button', { name: 'Look around' }).click();
  }

  panel(): Promise<string | null> {
    return this.page.evaluate(() => app['top']?.kind ?? null);
  }

  stance(): Promise<{ p: Vec3; crouch: boolean }> {
    return this.page.evaluate(() => app['game']!.debug.stance());
  }

  /** `room`: with the room drawn behind the panels, which is slow. */
  async shot(name: string, room = true): Promise<void> {
    if (room) {
      await this.page.evaluate(() => {
        app['game']?.debug.live(0.5);
        for (let i = 0; i < 2; i++) app['game']?.debug.draw();
      });
    }
    await this.setup.shot(this.page, name);
  }

  // Legs

  /** Holds "forward" from point to point, in step with the clock. Stops when the bell rings, if asked to. */
  private walk(way: Way, heed: boolean): Promise<string> {
    return this.page.evaluate(
      async ([way, heed]) => {
        const game = app['game']!;
        const walker = game['walker'];
        let ahead = performance.now();
        for (const [i, [x, z, move]] of way.entries()) {
          const near = i === way.length - 1 || move ? 0.1 : 0.2;
          let least = Infinity;
          let since = 0;
          for (;;) {
            if (heed && app['round'].phase !== 'gone') return 'round';
            if (app['panels'].length) return `a panel opened on the way: ${app['top']!.kind}`;
            const { p } = game.debug.stance();
            const [dx, dz] = [x - p[0], z - p[2]];
            const distance = Math.hypot(dx, dz);
            if (distance < near && walker.grounded) break;
            if (distance < least - 0.02) [least, since] = [distance, 0];
            const seconds = distance > 0.7 ? 0.1 : distance > 0.3 ? 1 / 30 : 1 / 60;
            since += seconds;
            if (since > 5) return `stuck on the way to ${x}, ${z} at ${p.map((v) => v.toFixed(2))}`;
            // After being caught the dark lifts frame by frame, and nothing is drawn here.
            if (game['black'] > 0) game['blackout'](seconds);
            game.debug.look((Math.atan2(-dx, -dz) * 180) / Math.PI, 0);
            const keys = distance < near ? [] : ['KeyW'];
            if (move === 'crouch') keys.push('KeyC');
            if (move === 'jump' && distance > 0.45) keys.push('Space');
            game.debug.step(seconds, keys);
            ahead = Math.max(ahead + seconds * 1000, performance.now() - 200);
            while (performance.now() < ahead) await new Promise((r) => setTimeout(r, Math.max(1, ahead - performance.now())));
          }
        }
        return '';
      },
      [way, heed] as const,
    );
  }

  /** Walks there, whatever it takes: over crates, down from the wire, and out of sight when the bell rings. */
  async go(plan: (from: Vec3) => Way, heed = !this.brave): Promise<void> {
    for (let tries = 0; tries < 6; tries++) {
      if (heed) await this.hide();
      if (this.high) {
        const down = await this.walk(DOWN[this.high]!, false);
        if (down) throw new Error(`${this.name}, down from ${this.high}: ${down}`);
        this.high = null;
      }
      this.paths.setFlags(this.team.flags);
      const result = await this.walk(plan((await this.stance()).p), heed);
      if (!result) return;
      if (result !== 'round') throw new Error(`${this.name}: ${result}`);
    }
  }

  to(x: number, z: number, crouch = false, heed = !this.brave): Promise<void> {
    return this.go((from) => this.paths.to(from, [x, z], crouch), heed);
  }

  /** To the place from which a thing or a person is used. */
  async approach(id: string): Promise<void> {
    const climb = CLIMB[id];
    if (id === 'net-hooks' && this.high === 'wire-lanterns') {
      const result = await this.walk(climb!, false);
      if (result) throw new Error(`${this.name}: ${result}`);
    } else if (climb) {
      const whole = id === 'net-hooks' ? [...CLIMB['wire-lanterns']!, ...climb] : climb;
      await this.go((from) => [...this.paths.to(from, [whole[0]![0], whole[0]![1]]), ...whole.slice(1)]);
    } else {
      const [x, , z, crouch] = SPOTS[this.setup.room][id]!;
      return this.to(x, z, crouch);
    }
    this.high = id;
  }

  // The round

  /** Gets down beside a bed when the bell has rung, or is about to, and stays there until he has gone. */
  async hide(): Promise<void> {
    const { patrol } = this.setup.layout;
    const { speed } = this.setup;
    if (!patrol || this.team.flags.includes(patrol.until) || !this.team.flags.includes(patrol.from)) return;
    const phase = () => this.page.evaluate(() => app['round'].phase);
    // Nobody starts anything long just before a round.
    const soon = this.bellAt - performance.now() * speed < 4000 * speed;
    if (!soon && (await phase()) === 'gone') return;
    const from = this.heard.length;
    while (await this.panel()) await this.page.keyboard.press('Escape');
    const far = (x: number, z: number) =>
      patrol.path.every(([bx, , bz], i) => {
        const [ax, , az] = patrol.path[Math.max(0, i - 1)]!;
        const [dx, dz] = [bx - ax, bz - az];
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - ax - dx * t, z - az - dz * t) > patrol.near + 0.35;
      });
    await this.go((from) => (far(from[0], from[2]) ? [] : this.paths.nearest(from, far)), false);
    await this.crouch();
    await this.hear('patrol', from, (m) => m.phase === 'gone', 60_000);
  }

  crouch(): Promise<void> {
    return this.page.evaluate(() => app['game']!.debug.step(0.3, ['KeyC']));
  }

  /** What the drawing loop would do meanwhile: with a panel open no key is held any more. */
  settle(): Promise<void> {
    return this.page.evaluate(() => app['game']!.debug.step(0.3));
  }

  // Eyes and hands

  /** Puts the crosshair on a thing, and says so when a player would have trouble finding the right place. */
  async aim(id: string): Promise<void> {
    const seen = await this.page.evaluate((id) => {
      const game = app['game']!;
      const { world } = game;
      game.debug.live(1);
      const thing = world.layout.interactables.find((i) => i.id === id);
      const actor = world.actors.all.get(id);
      let [at, size] = thing ? [thing.at, thing.size] : [[0, 0, 0] as Vec3, [0.5, 1.5, 0.5] as Vec3];
      if (!thing) {
        const { x, y, z } = actor!.character.root.position;
        const tall = actor!.spot.crouch ? 0.8 : actor!.spot.look === 'dog' ? 0.6 : 1.8;
        at = [x, Math.max(0, y) + tall / 2, z];
        size = [0.5, tall * 0.9, 0.5];
      }
      const eye = game['eyePoint']();
      const stance = game.debug.stance();
      const others: Record<string, number> = {};
      let best: { turn: [number, number]; off: number } | null = null;
      let hits = 0;
      let all = 0;
      const steps = [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45];
      for (const a of steps) for (const b of steps) for (const c of steps) {
        const [x, y, z] = [at[0] + a * size[0] - eye[0], at[1] + b * size[1] - eye[1], at[2] + c * size[2] - eye[2]];
        const length = Math.hypot(x, y, z);
        const pitch = Math.asin(y / length);
        if (Math.abs(pitch) > 1.44) continue;
        all++;
        const hit = world.pointed(eye, [x / length, y / length, z / length], stance);
        if (hit?.id !== id || hit.reach !== 'ok') {
          const what = hit ? `${hit.id}${hit.reach === 'ok' ? '' : ` (${hit.reach})`}` : 'nothing';
          others[what] = (others[what] ?? 0) + 1;
          continue;
        }
        hits++;
        const off = Math.hypot(a, b, c);
        if (!best || off < best.off) best = { turn: [(Math.atan2(-x, -z) * 180) / Math.PI, (pitch * 180) / Math.PI], off };
      }
      if (best) game.debug.look(...best.turn);
      game['look']();
      return { hits: hits / all, centre: best?.off === 0, others, pointed: game.debug.pointed(), prompt: document.querySelector('.prompt')?.textContent ?? '' };
    }, id);
    const rest = Object.entries(seen.others).map(([what, n]) => `${what} ${n}`).join(', ');
    if (seen.pointed?.id !== id) {
      await this.shot(`blocked-${id}`);
      throw new Error(`${this.name} cannot point at ${id} from ${(await this.stance()).p.map((v) => v.toFixed(2))}: ${rest}`);
    }
    if (seen.hits < 0.6) this.setup.note(`${id}: ${Math.round(seen.hits * 100)}% of it can be pointed at${seen.centre ? '' : ', but not its middle'} (${rest})`);
    if (!seen.prompt.startsWith('E')) this.setup.error(`${id}: no prompt under the crosshair ("${seen.prompt}")`);
  }

  /** Walks to a thing, points at it and presses E. Returns what came back, with everything read and put away. */
  async use(id: string, keep = false): Promise<ServerMessage[]> {
    await this.approach(id);
    await this.aim(id);
    const from = this.heard.length;
    await this.page.keyboard.press('e');
    const kinds = ['caption', 'read', 'lock', 'talk'];
    await new Promise<void>((resolve, reject) => {
      const check = () => {
        if (!this.heard.slice(from).some((m) => kinds.includes(m.t))) return;
        this.listeners.delete(check);
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => reject(new Error(`${this.name} pressed E on ${id} and nothing happened`)), 20_000);
      this.listeners.add(check);
      check();
    });
    await this.settle();
    if (!keep) await this.putAway();
    return this.heard.slice(from);
  }

  /** Reads what is held up and closes it with E, as the button says. */
  async putAway(): Promise<void> {
    for (let i = 0; i < 6; i++) {
      const kind = await this.panel();
      if (!kind) return;
      if (kind === 'read') {
        const text = await this.page.locator('.reader .paper p').innerText();
        if (text.length < 10) this.setup.error(`${this.name}: an empty paper`);
        await this.page.keyboard.press('e');
      } else await this.page.keyboard.press('Escape');
    }
    throw new Error(`${this.name}: a panel will not close: ${await this.panel()}`);
  }

  async talk(npc: string, topic?: string): Promise<void> {
    await this.use(npc, true);
    await this.page.waitForFunction(() => app['top']?.kind === 'talk', undefined, { timeout: 8000, polling: 50 }).catch(() => {
      throw new Error(`${npc} says nothing: ${JSON.stringify(this.heard.slice(-3)).slice(0, 400)}`);
    });
    if (topic) {
      const { label } = STORIES[this.setup.room].npcs[npc]!.topics.find((t) => t.id === topic)!;
      const from = this.heard.length;
      await this.page.locator('.topics button', { hasText: label }).click();
      const answer = await this.hear('talk', from).catch(() => null);
      if (!answer) throw new Error(`${this.name} asked ${npc} "${label}" and got no answer. Crouched: ${(await this.stance()).crouch}`);
      if (!answer.lines.length) this.setup.error(`${npc} has no words for ${topic}`);
    }
    if (['zora', 'vane', 'thomas'].includes(npc)) await this.shot(`talk-${npc}`);
    await this.page.getByRole('button', { name: 'Goodbye' }).click();
    await this.putAway();
  }

  // Locks

  async unlock(at: string, lock: string, value: LockAnswer): Promise<Message<'result'>> {
    if ((await this.panel()) !== 'lock') await this.use(at, true);
    await this.page.waitForFunction(() => app['top']?.kind === 'lock', undefined, { timeout: 8000, polling: 50 }).catch(() => {
      throw new Error(`${at} offers no lock: ${JSON.stringify(this.heard.slice(-3)).slice(0, 400)}`);
    });
    await this.fill(lock, value);
    await this.shot(`lock-${lock}`, false);
    const from = this.heard.length;
    const go = this.page.locator('.lock .actions button[type=submit]');
    if (['digits', 'word', 'clock', 'colors'].includes(STORIES[this.setup.room].locks[lock]!.kind)) await this.page.keyboard.press('Enter');
    else await go.click();
    const result = await this.hear('result', from).catch(async () => {
      throw new Error(`${this.name} answered ${lock} and heard nothing. The button says "${await go.textContent()}", crouched: ${(await this.stance()).crouch}`);
    });
    if (result.ok) {
      // It closes by itself, and what was inside is held up next.
      await this.page.waitForFunction(() => app['top']?.kind !== 'lock', undefined, { polling: 50 });
      await this.putAway();
    }
    return result;
  }

  private async fill(id: string, value: LockAnswer): Promise<void> {
    const { page } = this;
    const { keyboard } = page;
    const lock = STORIES[this.setup.room].locks[id]!;
    if (lock.kind === 'digits' || lock.kind === 'word') await keyboard.type(String(value));
    else if (lock.kind === 'clock') {
      const [hour, minute] = String(value).split(':').map(Number) as [number, number];
      await page.locator('.drum').first().click();
      for (let i = 0; i < hour % 12; i++) await keyboard.press('ArrowDown');
      await keyboard.press('ArrowRight');
      for (let i = 0; i < Math.min(minute, 60 - minute); i++) await keyboard.press(minute <= 30 ? 'ArrowDown' : 'ArrowUp');
    } else if (lock.kind === 'colors') {
      for (const [i, colour] of (value as string[]).entries()) {
        const turns = lock.choices.indexOf(colour);
        for (let n = 0; n < turns; n++) await page.locator('.dial').nth(i).locator('.step.down').click();
      }
    } else if (lock.kind === 'switches') {
      for (const [i, on] of (value as boolean[]).entries()) if (on) await page.locator('.knife').nth(i).click();
    } else if (lock.kind === 'tune') for (const key of value as number[]) await page.locator('.pipe').nth(key).click();
    else if (lock.kind === 'pick') await page.locator('.tag').nth(Number(value)).click();
    else {
      const claims = value as { pick: number; proof: string }[];
      for (const [i, { pick, proof }] of claims.entries()) {
        await page.locator('.statement .line label').nth(pick).click();
        await page.locator('.statement .slot').click();
        const { title } = STORIES[this.setup.room].clues[proof]!;
        // The first by typing, the others by looking.
        if (i === 0) await page.getByRole('searchbox').fill(title);
        await page.getByRole('option').filter({ has: page.getByRole('heading', { name: title, exact: true }) }).click();
        if (i === 0) await this.shot('statement', false);
        if (i < claims.length - 1) await page.getByRole('button', { name: 'Next line' }).click();
      }
    }
  }

  // The board

  /** Ties two cards: by dragging from the pin, or with the button and two clicks. */
  async tie(a: string, b: string, drag = true, wanted = true, again = false): Promise<void> {
    await this.hide();
    const { page } = this;
    if ((await this.panel()) !== 'notebook') await page.keyboard.press('n');
    await page.locator('.cork .pin').first().waitFor();
    const card = (id: string) => page.locator(`.pin[data-id="${id}"]`);
    const from = this.heard.length;
    if (drag) {
      const free = () =>
        page.evaluate(
          ([a, b]) => {
            const middle = (e: Element) => {
              const r = e.getBoundingClientRect();
              return [r.x + r.width / 2, r.y + r.height / 2] as const;
            };
            const tack = document.querySelector(`.pin[data-id="${a}"] .tack`)!;
            const goal = document.querySelector(`.pin[data-id="${b}"]`)!;
            const on = (e: Element) => e.contains(document.elementFromPoint(...middle(e)));
            return { tack: middle(tack), goal: middle(goal), ok: on(tack) && on(goal) };
          },
          [a, b] as const,
        );
      let way = await free();
      if (!way.ok) {
        this.setup.note(`board: ${a} or ${b} is covered by another card with ${this.team.clues.length} cards up, until "Tidy up"`);
        await page.getByRole('button', { name: 'Tidy up' }).click();
        await page.waitForTimeout(250);
        way = await free();
        if (!way.ok) this.setup.error(`board: ${a} or ${b} is covered even after tidying`);
      }
      await page.mouse.move(...way.tack);
      await page.mouse.down();
      await page.mouse.move((way.tack[0] + way.goal[0]) / 2, (way.tack[1] + way.goal[1]) / 2, { steps: 3 });
      await page.mouse.move(...way.goal, { steps: 3 });
      await page.mouse.up();
    } else {
      await page.getByRole('button', { name: 'Tie string', exact: true }).click();
      await card(a).locator('.card-face').click();
      await card(b).locator('.card-face').click();
    }
    if (!wanted) return;
    const answer = await this.hear('linked', from, () => true, 5000).catch((error: Error) => {
      if (!drag || again || this.heard.slice(from).some((m) => m.t === 'caught')) throw error;
    });
    if (!answer) {
      this.setup.note(`board: the string from ${a} landed on another card than ${b}. The cards move or overlap while others find things`);
      await page.getByRole('button', { name: 'Tidy up' }).click();
      return this.tie(a, b, true, true, true);
    }
    const { ok, message } = answer;
    if (!ok) throw new Error(`${this.name}: no string between ${a} and ${b}: ${message}`);
    const joined = (m: Message<'team'>) => m.team.threads.find((t) => [t.a, t.b].includes(a) && [t.a, t.b].includes(b));
    const { insight } = joined(await this.hear('team', from, (m) => !!joined(m)))!;
    await card(insight).locator('.card-face').click();
    await this.shot(`board-${insight}`, false);
    await this.closeBoard();
  }

  async closeBoard(): Promise<void> {
    while ((await this.panel()) === 'notebook') await this.page.keyboard.press('Escape');
  }

  /** Does a step of the solution. Whoever is caught in the middle of it starts it again. */
  async do(step: Step): Promise<void> {
    const from = this.heard.length;
    const caught = () => this.heard.slice(from).filter((m) => m.t === 'caught').length;
    try {
      await this.attempt(step);
    } catch (error) {
      if (!caught()) throw error;
      while (await this.panel()) await this.page.keyboard.press('Escape');
      await this.attempt(step);
    }
  }

  private async attempt(step: Step): Promise<void> {
    if (step.after) await this.until(step.after);
    if ('use' in step) {
      const heard = await this.use(step.use);
      if (heard.some((m) => m.t === 'lock')) this.setup.error(`${step.use} asks for an answer instead of giving something`);
    } else if ('talk' in step) await this.talk(step.talk, step.topic);
    else if ('tie' in step) await this.tie(...step.tie, step.who === 'A');
    else {
      const result = await this.unlock(step.at, step.lock, step.value);
      if (!result.ok) throw new Error(`${this.name}: ${step.lock} refuses: ${result.message}`);
    }
  }

  say(message: ClientMessage): Promise<void> {
    return this.page.evaluate((m) => void app['net'].send(m), message);
  }
}
