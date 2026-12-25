import { spawn } from 'node:child_process';
import { chromium, type CDPSession, type Page } from 'playwright-core';
import { createServer } from 'vite';
import type { App } from '../src/app.ts';
import { initPhysics } from '../src/physics.ts';
import { LAYOUTS } from '../src/shared/layouts/index.ts';
import type { StoryId } from '../src/shared/protocol.ts';
import { SPOTS } from '../tests/spots.ts';
import { padPlay, plugIn } from './playtest/pad.ts';
import { Paths } from './playtest/paths.ts';

/**
 * Plays with fingers: real touches, several at once, on two sizes of phone, over the real server.
 *
 *   bun run touchtest [circus|ward]
 *   bun run touchtest pad             the first minutes of the circus with a made-up controller instead (shots/pad-*.png)
 *
 * Saves shots/touch-<room>-NN-<name>.png. Fails on any page error and on any check that does not hold.
 */

/** In the page. src/main.ts puts it there in development. */
declare const app: App;

const SIZES = { circus: { width: 844, height: 390 }, ward: { width: 667, height: 375 } };
/** The server's clock runs faster than walking needs, so that it never pulls back a test that hurries. */
const SPEED = 6;
const args = process.argv.slice(2);
const rooms = (['circus', 'ward'] as StoryId[]).filter((r) => !args.length || args.includes(r) || (r === 'circus' && args.includes('pad')));
const withPad = args.includes('pad');

const errors: string[] = [];
let checks = 0;
function check(what: string, ok: boolean, seen?: unknown): void {
  checks++;
  if (!ok) errors.push(`${what}${seen === undefined ? '' : ` (${JSON.stringify(seen)})`}`);
}

/** Fingers on the glass, by number. */
class Hand {
  private cdp: CDPSession;
  private down = new Map<number, { x: number; y: number }>();
  constructor(cdp: CDPSession) {
    this.cdp = cdp;
  }
  private async send(type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', timestamp?: number): Promise<void> {
    await this.cdp.send('Input.dispatchTouchEvent', { type, ...(timestamp && { timestamp }), touchPoints: type === 'touchCancel' ? [] : [...this.down].map(([id, at]) => ({ id, ...at })) });
  }
  async land(id: number, x: number, y: number): Promise<void> {
    this.down.set(id, { x, y });
    await this.send('touchStart');
  }
  async slide(id: number, dx: number, dy: number, steps = 4): Promise<void> {
    const from = this.down.get(id)!;
    for (let i = 1; i <= steps; i++) {
      this.down.set(id, { x: from.x + (dx * i) / steps, y: from.y + (dy * i) / steps });
      await this.send('touchMove');
    }
  }
  async lift(id: number): Promise<void> {
    this.down.delete(id);
    await this.send('touchEnd');
  }
  async cancel(): Promise<void> {
    this.down.clear();
    await this.send('touchCancel');
  }
  /** As short as a real one, also when the machine is busy. */
  async tap(x: number, y: number, id = 9): Promise<void> {
    const now = Date.now() / 1000;
    this.down.set(id, { x, y });
    await this.send('touchStart', now);
    this.down.delete(id);
    await this.send('touchEnd', now + 0.08);
  }
}

async function play(room: StoryId, page: Page, url: string, hand: Hand): Promise<void> {
  const { width, height } = SIZES[room];
  let shots = 0;
  const shot = async (name: string): Promise<void> => {
    await page.evaluate(() => {
      app['game']?.debug.live(0.3);
      for (let i = 0; i < 2; i++) app['game']?.debug.draw();
    });
    await page.screenshot({ path: `shots/touch-${room}-${String(++shots).padStart(2, '0')}-${name}.png` });
  };
  /** Lets the room run on. Nothing is drawn meanwhile: see scripts/playtest. */
  const run = (seconds: number) =>
    page.evaluate(async (seconds) => {
      const game = app['game']!;
      const [x0, , z0] = game.stance().p;
      const { yaw } = game.stance();
      let top = 0;
      for (let t = 0; t < seconds; t += 0.05) {
        game['advance'](0.05);
        top = Math.max(top, game.stance().p[1]);
        await new Promise((done) => setTimeout(done, 12));
      }
      const { p, crouch, yaw: now } = game.stance();
      return { far: Math.hypot(p[0] - x0, p[2] - z0), top, crouch, turned: now - yaw };
    }, seconds);
  const yaw = () => page.evaluate(() => app['game']!.stance().yaw);
  const button = async (name: string) => {
    const box = (await page.locator(`.thumb.${name}`).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  const top = () => page.evaluate(() => app['top']?.kind ?? null);
  const input = () => page.evaluate(() => document.documentElement.dataset.input);
  const still = async (when: string) => {
    await run(0.3);
    check(`${when}: stands still`, (await run(0.4)).far < 0.02);
  };

  await page.goto(`${url}?webgl`);
  await page.waitForFunction(() => 'app' in globalThis);
  await page.evaluate((story) => app['net'].send({ t: 'create', story, name: 'Thumb' }), room);
  // The room is built behind the lobby.
  await page.waitForFunction(() => app['game'], undefined, { polling: 50, timeout: 120_000 });
  await page.evaluate(() => app['net'].send({ t: 'start' }));
  await page.waitForFunction(() => app['hud'] && app['top'], undefined, { polling: 50, timeout: 120_000 });
  await page.evaluate(() => void app['game']!['renderer'].setAnimationLoop(null));
  check('starts with fingers', (await input()) === 'touch', await input());
  await page.locator('.intro button.big').tap();
  check('the intro closes', (await top()) === null, await top());
  check('asks for the whole screen', await page.evaluate(() => (window as unknown as { filled: number }).filled > 0));
  check('no "click to look around"', await page.locator('.free-note').isHidden());
  await run(0.3);
  if (width !== 844) {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(100);
    await shot('hud-wide');
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
  }
  await page.waitForFunction(() => document.querySelector('.hint')?.textContent, undefined, { polling: 50, timeout: 3000 }).catch(() => {});
  check('a tip for thumbs', (await page.locator('.hint').innerText()).includes('right thumb'), await page.locator('.hint').innerText());
  await shot('hud');

  // Sounds, written down, with an arrow: to the right of where the player looks.
  const heard = await page.evaluate(async () => {
    const { setPref } = (await import('/src/preferences.ts' as string)) as typeof import('../src/preferences.ts');
    const { p, yaw } = app['game']!.stance();
    const at: [number, number, number] = [p[0] + Math.cos(yaw) * 5, 1, p[2] - Math.sin(yaw) * 5];
    app['receive']({ t: 'fx', name: 'bell', at });
    const off = document.querySelectorAll('.sounds p').length;
    setPref('captions', true);
    app['receive']({ t: 'fx', name: 'bell', at });
    app['receive']({ t: 'fx', name: 'whistle' });
    const line = document.querySelector('.sounds p');
    return { off, text: line?.textContent, turn: parseFloat(line?.querySelector('svg')?.style.rotate ?? '0') };
  });
  check('a caption says what and from where', heard.off === 0 && /^\[a bell, from the \w+\]$/.test(heard.text ?? '') && Math.abs(heard.turn - Math.PI / 2) < 0.05, heard);
  await shot('captions');
  await page.evaluate(async () => ((await import('/src/preferences.ts' as string)) as typeof import('../src/preferences.ts')).setPref('captions', false));

  // Buttons: big enough, on the screen, apart from each other.
  const boxes = await page.locator('.thumb').evaluateAll((all) => all.map((b) => ({ name: b.className, box: b.getBoundingClientRect().toJSON() as DOMRect })));
  for (const [i, { name, box }] of boxes.entries()) {
    check(`${name} is at least 48 px`, box.width >= 48 && box.height >= 48, box);
    check(`${name} is on the screen`, box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height, box);
    for (const other of boxes.slice(i + 1)) {
      const b = other.box;
      check(`${name} and ${other.name} are apart`, Math.max(b.left - box.right, box.left - b.right, b.top - box.bottom, box.top - b.bottom) >= 5);
    }
  }

  // Walking, gently and fast. Backwards, because there is room behind.
  const turn = await page.evaluate(() => {
    const game = app['game']!;
    // Face the way with the most room.
    let best = 0;
    let far = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const d = game['walker'].ray([game.stance().p[0], 0.5, game.stance().p[2]], [-Math.sin(a), 0, -Math.cos(a)], 12) ?? 12;
      if (d > far) [best, far] = [a, d];
    }
    game['yaw'] = best;
    return far;
  });
  check('there is room to walk', turn > 3, turn);
  const [sx, sy] = [width * 0.2, height * 0.62];
  await hand.land(1, sx, sy);
  await hand.slide(1, 0, -14);
  await run(0.3);
  const slow = await run(0.5);
  await hand.slide(1, 0, -60);
  await run(0.3);
  const fast = await run(0.5);
  check('a gentle push walks slowly', slow.far > 0.2 && slow.far < 0.9, slow.far);
  check('a full push walks at full speed', fast.far > 1.3 && fast.far < 1.65, fast.far);
  // Back again, by pulling the same thumb down.
  await hand.slide(1, 0, 150, 8);
  await run(0.2);
  check('pulling back walks back', (await run(0.7)).far > 1.4);

  // Looking while walking, and jumping as well.
  let before = await yaw();
  await hand.land(2, width * 0.62, height * 0.5);
  check('no jump of the view when the second finger lands', (await yaw()) === before);
  await hand.slide(2, 60, 0, 6);
  const turned = (await yaw()) - before;
  check('a drag to the right looks to the right', turned < -0.1 && turned > -0.8, turned);
  await hand.slide(2, -60, 0, 6);
  await hand.slide(1, 0, -160, 8);
  check('still walking', (await run(0.4)).far > 0.4);
  await shot('walking');
  await hand.lift(2);
  const [jx, jy] = await button('jump');
  await hand.land(3, jx, jy);
  const leap = await run(0.5);
  await hand.lift(3);
  check('jumps while walking', leap.top > 0.3 && leap.far > 0.3, leap);
  await run(0.8);

  // The system takes the touch away.
  await hand.cancel();
  await still('after a cancelled touch');
  await hand.land(1, sx, sy);
  await hand.slide(1, 0, 60);
  check('walks again after that', (await run(0.4)).far > 0.4);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await still('after leaving the app with the thumb down');
  await hand.lift(1);
  await page.waitForTimeout(100);

  // Crouching stays on, also behind a panel.
  const [cx, cy] = await button('crouch');
  await hand.tap(cx, cy);
  check('crouches', (await run(0.2)).crouch);
  check('the button is lit', (await page.locator('.thumb.crouch').getAttribute('aria-pressed')) === 'true');
  if (room === 'ward') {
    await page.evaluate(() => app['setRound']('walk', performance.now()));
    check('the warning says you are low', (await page.locator('.patrol').innerText()).includes('You are crouched'));
    await shot('round-low');
  }
  const [bx, by] = await button('board');
  await hand.tap(bx, by);
  await page.waitForTimeout(150);
  check('the board opens', (await top()) === 'notebook', await top());
  check('the thumbs are away', await page.locator('.thumbs').isHidden());
  check('still crouched behind the board', (await run(0.3)).crouch);
  await page.evaluate(() => app['close']());
  check('still crouched after the board', (await run(0.3)).crouch);
  await hand.tap(cx, cy);
  check('stands up again', !(await run(0.4)).crouch);

  // The performance numbers, from the menu.
  const numbers = page.locator('.meter');
  check('no numbers unless asked for', (await numbers.count()) === 0);
  await page.locator('.thumb.menu').tap();
  await page.getByRole('tab', { name: 'Picture' }).tap();
  await page.getByRole('tab', { name: 'Picture' }).tap();
  await page.getByLabel('Show performance').tap();
  check('the menu switches the numbers on', (await numbers.count()) === 1);
  await page.evaluate(() => {
    app['close']();
    for (let n = 0; n < 3; n++) app['game']!['meter'].count(app['game']!['renderer'], 300, 5, 1, 'test');
  });
  check('they show the frame rate', /\d+ fps {2}[\d.]+ ms/.test(await numbers.innerText()), await numbers.innerText());
  await page.screenshot({ path: `shots/touch-${room}-numbers.png` });
  await page.locator('.thumb.menu').tap();
  await page.getByRole('tab', { name: 'Picture' }).tap();
  await page.getByLabel('Show performance').tap();
  check('and off again', (await numbers.count()) === 0);
  await page.evaluate(() => app['close']());
  if (room === 'ward') {
    const note = await page.locator('.patrol').innerText();
    check('the warning names the button', note.includes('Tap Crouch') && !note.includes('Hold'), note);
    await shot('round-seen');
    await page.evaluate(() => app['setRound']('gone', 0));
  }

  // Over to something that can be used.
  const [x, , z] = SPOTS[room][room === 'ward' ? 'chart-4' : 'desk-top']!;
  const way = new Paths(LAYOUTS[room]).to((await page.evaluate(() => app['game']!.stance())).p, [x, z]);
  const stuck = await page.evaluate(async (way) => {
    const game = app['game']!;
    for (const [x, z] of way) {
      for (let i = 0; ; i++) {
        const { p } = game.stance();
        if (Math.hypot(x - p[0], z - p[2]) < 0.15) break;
        if (i > 200) return p;
        game.debug.look((Math.atan2(p[0] - x, p[2] - z) * 180) / Math.PI, 0);
        game.debug.step(0.04, ['KeyW']);
        await new Promise((done) => setTimeout(done, 10));
      }
    }
    return null;
  }, way);
  check('walks over to a thing', !stuck, stuck);
  await run(0.3);
  const thing = await page.evaluate(() => {
    const game = app['game']!;
    const eye = game['eyePoint']();
    for (let pitch = 0.2; pitch > -1; pitch -= 0.1) {
      for (let yaw = 0; yaw < 6.28; yaw += 0.08) {
        const level = Math.cos(pitch);
        const found = game.world.pointed(eye, [-Math.sin(yaw) * level, Math.sin(pitch), -Math.cos(yaw) * level], game.stance());
        if (found?.reach === 'ok') return { ...found, yaw, pitch };
      }
    }
    return null;
  });
  check('something is within reach', !!thing);
  if (thing) {
    const sent = () => page.evaluate(() => (window as unknown as { sent: string[] }).sent.filter((m) => /"t":"(use|talk)"/.test(m)));
    // Off to the side of the crosshair, so that only the tap can find it.
    const at = await page.evaluate(({ yaw, pitch }) => {
      const game = app['game']!;
      const level = Math.cos(pitch);
      game['yaw'] = yaw + 0.35;
      game['pitch'] = pitch;
      for (let i = 0; i < 40; i++) game['draw'](0.05);
      const p = game.camera.position.clone();
      p.set(p.x - Math.sin(yaw) * level, p.y + Math.sin(pitch), p.z - Math.cos(yaw) * level).project(game.camera);
      return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight] as const;
    }, thing);
    await hand.land(4, ...at);
    await hand.slide(4, 30, 0);
    await hand.lift(4);
    check('a drag does not use anything', !(await sent()).length, await sent());
    await page.evaluate((yaw) => {
      app['game']!['yaw'] = yaw + 0.35;
      app['game']!.debug.draw();
    }, thing.yaw);
    await hand.tap(...at);
    check(`a tap on "${thing.label}" uses it`, (await sent()).at(-1)?.includes(`"${thing.id}"`) ?? false, await sent());
    await page.waitForTimeout(300);
    await page.evaluate(() => app['closeAll']());

    await page.evaluate(({ yaw, pitch }) => {
      Object.assign(app['game']!, { yaw, pitch });
      app['game']!['look']();
    }, thing);
    check('the Use button says what it would do', (await page.locator('.thumb.use.on').innerText()).trim() === thing.label);
    await shot('use');
    const count = (await sent()).length;
    await hand.tap(...(await button('use')));
    check('the Use button uses it', (await sent()).length === count + 1);
    await page.waitForTimeout(300);
    if (await top()) await shot('panel');
    await page.evaluate(() => app['closeAll']());
  }

  // Chat, and the finger that closes it.
  await hand.tap(...(await button('chat')));
  check('the chat opens', await page.locator('.chat input').isVisible());
  await page.keyboard.type('wasd');
  check('typing on the glass keeps the fingers', (await input()) === 'touch');
  await shot('chat');
  await hand.tap(width * 0.6, height * 0.3);
  check('a tap in the room closes the chat', await page.locator('.chat input').isHidden());
  await page.evaluate(() => app['closeAll']());

  // From fingers to keys and back.
  await page.keyboard.down('KeyW');
  check('a key puts the thumbs away', (await input()) === 'keys' && (await page.locator('.thumbs').isHidden()));
  check('the key walks', (await run(0.4)).far > 0.2);
  await page.keyboard.up('KeyW');
  await still('after the key');
  // Another key for walking, from one moment to the next.
  await page.evaluate(async () => {
    const { defaultKeys, setPref } = (await import('/src/preferences.ts' as string)) as typeof import('../src/preferences.ts');
    setPref('keys', { ...defaultKeys(), forward: ['KeyI'], notebook: ['KeyB'] });
  });
  check('the hint names the new key', (await page.locator('.keys kbd').allInnerTexts()).includes('B'), await page.locator('.keys kbd').allInnerTexts());
  await page.keyboard.down('KeyW');
  check('the old key is dead', (await run(0.3)).far < 0.05);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyI');
  check('the new one walks', (await run(0.4)).far > 0.2);
  await page.keyboard.up('KeyI');
  await page.keyboard.press('KeyB');
  check('and the new key opens the board', (await top()) === 'notebook', await top());
  // Not by closing it, which would bring up the find that was put off before.
  await page.evaluate(() => app['closeAll']());
  await page.evaluate(async () => {
    const { defaultKeys, setPref } = (await import('/src/preferences.ts' as string)) as typeof import('../src/preferences.ts');
    setPref('keys', defaultKeys());
  });
  // Back in the room with keys, the page has caught the mouse. A real finger comes long after that.
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => !document.pointerLockElement, undefined, { polling: 20, timeout: 3000 });
  await page.waitForTimeout(100);
  check('hints name keys', await page.locator('.keys').isVisible());
  before = await yaw();
  await hand.land(5, width * 0.62, height * 0.5);
  check('a finger brings them back', (await input()) === 'touch' && (await page.locator('.thumbs').isVisible()));
  await hand.slide(5, 40, 0);
  await hand.lift(5);
  check('and looks around at once', (await yaw()) < before);
  await page.mouse.move(200, 200);
  await page.mouse.move(230, 210);
  check('so does a mouse', (await input()) === 'keys', await input());
  await hand.tap(width * 0.6, height * 0.3);
  await page.evaluate(() => app['closeAll']());

  // The phone was away: the seat, the clock and the place come back.
  const seconds = await page.evaluate(() => app['hud']!.secondsLeft);
  await page.evaluate(() => {
    app['hud']!.setClock(performance.now() + 5_000_000);
    app['net'].wake(true);
  });
  await page.waitForFunction((s) => Math.abs(app['hud']!.secondsLeft - s) < 60, seconds, { polling: 50, timeout: 10_000 }).catch(() => check('the clock is right after coming back', false));
  check('connected again', await page.locator('.offline').isHidden());

  // Upright, with the thumb on the stick.
  await hand.land(1, sx, sy);
  await hand.slide(1, 0, 60);
  await page.setViewportSize({ width: height, height: width });
  await page.waitForTimeout(150);
  check('asks to turn the phone', await page.locator('.turn').isVisible());
  await still('after turning the phone');
  await page.screenshot({ path: `shots/touch-${room}-${String(++shots).padStart(2, '0')}-upright.png` });
  await hand.cancel();
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150);
  check('and goes on', await page.locator('.turn').isHidden());
  check('the view fits again', await page.evaluate(() => Math.abs(app['game']!.camera.aspect - innerWidth / innerHeight) < 0.01));
}

await initPhysics();
const server = spawn('bun', ['scripts/playtest/server.ts', String(SPEED)], { stdio: ['pipe', 'pipe', 'pipe'] });
server.stderr.on('data', (d) => errors.push(`server: ${String(d).trim()}`));
const port = await new Promise<number>((resolve, reject) => {
  server.stdout.once('data', (d) => resolve(Number(d)));
  server.once('exit', () => reject(new Error('the server did not start')));
});
const vite = await createServer({
  cacheDir: 'node_modules/.vite-play/touch',
  server: { port: 0, strictPort: false, hmr: false, proxy: { '/ws': { target: `ws://127.0.0.1:${port}`, ws: true } } },
  logLevel: 'silent',
});
await vite.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
/** The opening covers the front page, so it has to go away: by itself, by a tap, and even when the browser draws nothing. */
async function openings(url: string): Promise<void> {
  for (const how of ['by itself', 'after a tap', 'without a picture'] as const) {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    if (how === 'without a picture') await context.addInitScript(() => void (window.requestAnimationFrame = () => 0));
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`opening ${how}: ${e.stack ?? e.message}`));
    await page.goto(url);
    const cover = page.locator('.opening');
    await cover.waitFor({ timeout: 10_000 }).catch(() => {});
    check(`the opening plays (${how})`, (await cover.count()) === 1);
    if (how === 'after a tap') await page.touchscreen.tap(400, 200);
    check(`the opening ends ${how}`, await cover.waitFor({ state: 'detached', timeout: how === 'after a tap' ? 3000 : 12_000 }).then(() => true, () => false));
    await page.locator('#name').tap({ timeout: 3000 });
    check(`the front page can be used (${how})`, await page.evaluate(() => document.activeElement?.id === 'name'));
    await page.reload();
    await page.locator('.rooms').waitFor();
    check(`no second opening in a visit (${how})`, (await cover.count()) === 0);
    await context.close();
  }
}

try {
  await openings(vite.resolvedUrls!.local[0]!);
  // One after the other, to go easy on memory.
  for (const room of rooms) {
    const began = performance.now();
    const context = await browser.newContext(withPad ? { viewport: { width: 1280, height: 720 } } : { viewport: SIZES[room], hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    if (withPad) await context.addInitScript(plugIn);
    await context.addInitScript(() => {
      localStorage.setItem('mr:quality', 'low');
      // Has read the note before Ward Nine.
      localStorage.setItem('mr:warned', '1');
      const replace = history.replaceState.bind(history);
      history.replaceState = (data, unused, url) => replace(data, unused, url ? `${String(url)}&cold` : url);
      window.requestAnimationFrame = () => 0;
      // Without a window there is no full screen; that it was asked for is enough.
      const seen = { filled: 0, sent: [] as string[] };
      Object.assign(window, seen);
      Element.prototype.requestFullscreen = async () => void (window as unknown as typeof seen).filled++;
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) {
        (window as unknown as typeof seen).sent.push(String(data));
        send.call(this, data);
      };
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${room}: ${e.stack ?? e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${room}: ${m.text()} ${m.location().url}`));
    try {
      if (withPad) await padPlay(page, vite.resolvedUrls!.local[0]!, check);
      else await play(room, page, vite.resolvedUrls!.local[0]!, new Hand(await context.newCDPSession(page)));
    } catch (error) {
      errors.push(`${room}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
      await page.screenshot({ path: `shots/touch-${room}-failed.png`, timeout: 10_000 }).catch(() => {});
    }
    await context.close();
    console.log(`${room}: ${((performance.now() - began) / 1000).toFixed(0)} s`);
  }
} finally {
  await browser.close();
  await vite.close();
  server.stdin.end();
}
console.log(errors.length ? `FAILED\n  ${errors.join('\n  ')}` : `ok, ${checks} checks`);
process.exit(errors.length ? 1 : 0);
