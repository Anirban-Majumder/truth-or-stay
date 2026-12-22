import type { Page } from 'playwright-core';
import { STORIES } from '../../server/story/index.ts';
import type { App } from '../../src/app.ts';
import { PAD_BUTTONS, type PadButton } from '../../src/feel.ts';
import { LAYOUTS } from '../../src/shared/layouts/index.ts';
import type { LockView } from '../../src/shared/protocol.ts';
import { SPOTS } from '../../tests/spots.ts';
import { Paths } from './paths.ts';

declare const app: App;
type Fake = { axes: number[]; buttons: { pressed: boolean; value: number }[] };
declare const fake: Fake;

/** Puts a controller into the page that the test can hold. Runs before anything else there. */
export function plugIn(): void {
  const pad = {
    id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    vibrationActuator: { playEffect: async () => void (window as unknown as { shaken: number }).shaken++ },
  };
  Object.assign(window, { fake: pad, shaken: 0 });
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
}

/** The first minutes of the circus with nothing but a controller, over the real server. */
export async function padPlay(page: Page, url: string, check: (what: string, ok: boolean, seen?: unknown) => void): Promise<void> {
  let shots = 0;
  const shot = async (name: string) => {
    await page.evaluate(() => {
      for (let i = 0; i < 2; i++) app['game']?.debug.draw();
    });
    await page.screenshot({ path: `shots/pad-${String(++shots).padStart(2, '0')}-${name}.png` });
  };
  /** Presses and lets go. */
  const tap = (name: PadButton, times = 1) =>
    page.evaluate(
      async ([i, times]) => {
        for (let n = 0; n < times!; n++) {
          fake.buttons[i!] = { pressed: true, value: 1 };
          app.pad.poll(0.016);
          fake.buttons[i!] = { pressed: false, value: 0 };
          app.pad.poll(0.016);
          await new Promise((done) => setTimeout(done, 5));
        }
      },
      [PAD_BUTTONS.indexOf(name), times],
    );
  /** Holds the sticks for a while: left x and y, right x and y. */
  const hold = (axes: number[], seconds: number) =>
    page.evaluate(
      async ({ axes, seconds }) => {
        const game = app['game']!;
        const from = game.stance();
        fake.axes = axes;
        let top = 0;
        for (let t = 0; t < seconds; t += 0.05) {
          app.pad.poll(0.05);
          game['advance'](0.05);
          top = Math.max(top, game.stance().p[1]);
          await new Promise((done) => setTimeout(done, 12));
        }
        fake.axes = [0, 0, 0, 0];
        app.pad.poll(0.016);
        const now = game.stance();
        return { far: Math.hypot(now.p[0] - from.p[0], now.p[2] - from.p[2]), turned: now.yaw - from.yaw, top, crouch: now.crouch };
      },
      { axes, seconds },
    );
  const top = () => page.evaluate(() => app['top']?.kind ?? null);
  const until = (kind: string) => page.waitForFunction((k) => app['top']?.kind === k, kind, { polling: 30, timeout: 8000 }).then(() => true, () => false);
  const focused = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.className ?? '');
  const goTo = async (id: string) => {
    const [x, , z, low = false] = SPOTS.circus[id]!;
    if (await page.evaluate(() => app['game']!.crouching)) await tap('b');
    const paths = new Paths(LAYOUTS.circus);
    const way = paths.to((await page.evaluate(() => app['game']!.stance())).p, [x, z], low);
    const stuck = await page.evaluate(async (way) => {
      const game = app['game']!;
      for (const [x, z, move] of way) {
        if ((move === 'crouch') !== game.crouching) {
          fake.buttons[1] = { pressed: true, value: 1 };
          app.pad.poll(0.016);
          fake.buttons[1] = { pressed: false, value: 0 };
        }
        for (let i = 0; ; i++) {
          const { p } = game.stance();
          if (Math.hypot(x - p[0], z - p[2]) < 0.14) break;
          if (i > 260) return { p, x, z };
          game.debug.look((Math.atan2(p[0] - x, p[2] - z) * 180) / Math.PI, 0);
          fake.axes = [0, -0.8, 0, 0];
          app.pad.poll(0.04);
          game['advance'](0.04);
          await new Promise((done) => setTimeout(done, 9));
        }
      }
      fake.axes = [0, 0, 0, 0];
      app.pad.poll(0.016);
      return null;
    }, way);
    check(`walks to ${id}`, !stuck, stuck);
    await hold([0, 0, 0, 0], 0.3);
    const seen = await page.evaluate((id) => {
      const game = app['game']!;
      const eye = game['eyePoint']();
      for (let pitch = 1.2; pitch > -1.4; pitch -= 0.08) {
        for (let yaw = 0; yaw < 6.28; yaw += 0.06) {
          const level = Math.cos(pitch);
          const found = game.world.pointed(eye, [-Math.sin(yaw) * level, Math.sin(pitch), -Math.cos(yaw) * level], game.stance());
          if (found?.id !== id || found.reach !== 'ok') continue;
          Object.assign(game, { yaw, pitch });
          game['look']();
          return true;
        }
      }
      return false;
    }, id);
    check(`sees ${id}`, seen);
  };

  await page.goto(`${url}?webgl`);
  await page.waitForFunction(() => 'app' in globalThis);
  await tap('down');
  check('the controller is noticed', await page.evaluate(() => 'pad' in document.documentElement.dataset));
  check('something on the front page has the focus', await page.evaluate(() => document.activeElement !== document.body));
  await page.screenshot({ path: 'shots/pad-00-front.png' });
  await page.evaluate(() => app['net'].send({ t: 'create', story: 'circus', name: 'Pad' }));
  // A room that cannot be built says so at once, by forgetting that it was building.
  await page.waitForFunction(() => app['building'], undefined, { polling: 5, timeout: 10_000 });
  await page.waitForFunction(() => app['game'] || !app['building'], undefined, { polling: 50, timeout: 60_000 });
  if (!(await page.evaluate(() => !!app['game']))) throw new Error('the room could not be built');
  // The room waits behind the lobby, and must leave its keys alone.
  check('Enter still works in the lobby', await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))));
  await tap('up');
  check('the lobby starts on its big button', (await focused()).includes('big'), await focused());
  await tap('a');
  await page.waitForFunction(() => app['hud'] && app['top'], undefined, { polling: 50, timeout: 15_000 }).catch(async () => {
    throw new Error(`A did not start the room: ${JSON.stringify(await page.evaluate(() => ({ sent: (window as unknown as { sent: string[] }).sent, phase: app['room']?.phase, hud: !!app['hud'], top: app['top']?.kind, at: document.activeElement?.outerHTML.slice(0, 90) })))}`);
  });
  await page.evaluate(() => void app['game']!['renderer'].setAnimationLoop(null));
  await tap('a');
  check('A starts the room and closes the intro', (await top()) === null, await top());
  await hold([0, 0, 0, 0], 0.3);
  await page.waitForTimeout(400);
  check('the first tip is about looking', (await page.locator('.hint').innerText()).includes('right stick'), await page.locator('.hint').innerText());
  check('no "click to look around"', await page.locator('.free-note').isHidden());
  await shot('tip');

  check('drift in the dead zone does nothing', (await hold([0.1, 0.08, -0.1, 0.1], 0.4)).far < 0.01);
  const slow = await hold([0, 0, 0.35, 0], 0.5);
  const quick = await hold([0, 0, 1, 0], 0.5);
  check('the right stick looks to the right, gently and fast', slow.turned < 0 && slow.turned > -0.3 && quick.turned < -1, [slow.turned, quick.turned]);
  // The way with the most room.
  await page.evaluate(() => {
    const game = app['game']!;
    const [x, , z] = game.stance().p;
    const free = (a: number) => game['walker'].ray([x, 0.5, z], [-Math.sin(a), 0, -Math.cos(a)], 12) ?? 12;
    game['yaw'] = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).sort((a, b) => free(b) - free(a))[0]!;
  });
  await hold([0, -0.4, 0, 0], 0.3);
  const creep = await hold([0, -0.4, 0, 0], 0.5);
  const run = await hold([0, -1, 0, 0], 0.6);
  check('the left stick walks, as fast as it is tilted', creep.far > 0.2 && creep.far < 1 && run.far > 1.2 && run.far < 1.9, [creep.far, run.far]);
  await tap('b');
  check('B crouches', (await hold([0, 0, 0, 0], 0.2)).crouch);
  await tap('b');
  check('and stands up', !(await hold([0, 0, 0, 0], 0.3)).crouch);
  await tap('rb');
  check('the bumper jumps', (await hold([0, 0, 0, 0], 0.5)).top > 0.4);
  await hold([0, 0, 0, 0], 0.6);

  for (const id of ['mirror', 'wagon-letter']) {
    await goTo(id);
    if (id === 'mirror') await shot('use');
    await tap('a');
    check(`A finds something at ${id}`, await until('read'), await top());
    if (id === 'mirror') await shot('read');
    await tap('a');
    check('A puts it away', (await top()) === null, await top());
  }

  await tap('y');
  check('Y opens the board', (await top()) === 'notebook');
  await page.waitForTimeout(200);
  await tap('up');
  check('a card has the focus', (await focused()).includes('card-face'), await focused());
  await shot('board');
  await tap('x');
  await shot('tying');
  await tap('rb');
  await tap('x');
  const links = () => page.evaluate(() => (window as unknown as { sent: string[] }).sent.filter((m) => m.includes('"t":"link"')).length);
  check('X on two cards ties them', (await links()) === 1 && (await page.locator('.strings .own').count()) === 1, await links());
  const before = await page.locator('.pin').evaluateAll((all) => all.map((p) => (p as HTMLElement).style.left));
  await page.evaluate(() => {
    fake.buttons[7] = { pressed: true, value: 1 };
    fake.axes = [0.9, 0.5, 0, 0];
    for (let i = 0; i < 10; i++) app.pad.poll(0.03);
    fake.buttons[7] = { pressed: false, value: 0 };
    fake.axes = [0, 0, 0, 0];
    app.pad.poll(0.03);
  });
  const after = await page.locator('.pin').evaluateAll((all) => all.map((p) => (p as HTMLElement).style.left));
  check('the trigger moves one card', before.filter((x, i) => x !== after[i]).length === 1, [before, after]);
  await page.waitForTimeout(300);
  await shot('tied');
  await tap('b');
  check('B closes the board', (await top()) === null, await top());

  await tap('start');
  await page.waitForTimeout(400);
  check('the menu opens', (await top()) === 'menu', await top());
  await tap('rb');
  await shot('menu');
  await tap('b');
  check('and closes', (await top()) === null, await top());

  await goTo('trunk');
  await tap('a');
  check('the lock opens its panel', await until('lock'), await top());
  await tap('b');
  check('B steps back from the lock', (await top()) === null);
  await tap('a');
  await until('lock');
  const lock = STORIES.circus.locks.trunk!;
  if (lock.kind !== 'colors') throw new Error('the trunk has another lock now');
  // Shows the focus, and turns nothing yet.
  await tap('down');
  check('the first wheel has the focus', (await focused()).includes('drum'), await focused());
  for (const [i, colour] of lock.answer.entries()) {
    if (i) await tap('right');
    await tap('down', lock.choices.indexOf(colour));
  }
  await shot('lock');
  await tap('a');
  const opened = await page.waitForFunction(() => app['room']!.team.flags.includes('open:trunk'), undefined, { polling: 50, timeout: 8000 }).then(() => true, () => false);
  check('A tries the lock, and it opens', opened, await page.locator('.verdict').innerText());
  const [quiet, shaken] = await page.evaluate(() => {
    const count = () => (window as unknown as { shaken: number }).shaken;
    const before = count();
    app['receive']({ t: 'fx', name: 'boom' });
    return [before, count()];
  });
  check('a boom shakes the controller', shaken === quiet! + 1, [quiet, shaken]);

  // Every other kind of lock, straight from the story. What matters is that an answer can be given at all.
  /** Goes there with the directions alone. */
  const reach = async (what: string): Promise<void> => {
    for (const way of ['down', 'down', 'down', 'down', 'down', 'right', 'right', 'down', 'right', 'down'] as const) {
      if (await page.evaluate((what) => document.activeElement!.matches(what), what)) return;
      await tap(way);
    }
    check(`the directions lead to ${what}`, await page.evaluate((what) => document.activeElement!.matches(what), what), await focused());
  };
  const answer = () => page.evaluate(() => JSON.parse((window as unknown as { sent: string[] }).sent.filter((m) => m.includes('"t":"answer"')).at(-1) ?? '{}').value as unknown);
  const show = async (lock: LockView) => {
    await page.evaluate((lock) => {
      app['closeAll']();
      app['receive']({ t: 'lock', lock, jammedUntil: 0 });
    }, lock);
    // Shows the focus.
    await tap('up');
  };
  const base = { id: 'none', title: 'A lock', prompt: 'For the test.' };
  const same = async (kind: string, wanted: unknown) => check(`${kind} can be answered`, JSON.stringify(await answer()) === JSON.stringify(wanted), await answer());

  await show({ ...base, kind: 'digits', length: 3 });
  await tap('down', 2);
  await tap('right');
  await tap('up');
  await tap('a');
  await same('digits', '290');
  await show({ ...base, kind: 'word', length: 2 });
  await tap('down');
  await tap('right');
  await tap('down', 3);
  await tap('a');
  await same('word', 'BD');
  await show({ ...base, kind: 'clock' });
  await tap('up');
  await tap('right');
  await tap('down', 5);
  await tap('a');
  await same('clock', '11:05');
  await show({ ...base, kind: 'switches', labels: ['One', 'Two', 'Three'] });
  await tap('right');
  await tap('a');
  await reach('[type="submit"]');
  await tap('a');
  await same('switches', [false, true, false]);
  await show({ ...base, kind: 'tune', keys: ['Bear', 'Horse', 'Lion'], length: 2 });
  await tap('a');
  await tap('a');
  await tap('x');
  await tap('right');
  await tap('a');
  await reach('[type="submit"]');
  await tap('a');
  await same('tune', [0, 1]);
  await show({ ...base, kind: 'pick', options: ['This', 'That', 'Neither'] });
  await tap('right');
  check('the second tag has the focus', await page.evaluate(() => document.activeElement!.matches('.tag:nth-child(2)')), await focused());
  await tap('a');
  await reach('[type="submit"]');
  await tap('a');
  await same('pick', 1);
  await show({ ...base, kind: 'statement', questions: [{ q: 'Who?', options: ['A', 'B'] }, { q: 'Why?', options: ['C', 'D'] }] });
  await page.evaluate(() => (document.querySelector('.statement .sheet button') as HTMLElement).click());
  for (const line of [0, 1]) {
    if (line) await tap('rb');
    await reach('input[type="radio"]');
    await tap('a');
    await reach('.slot');
    await tap('a');
    check('the cards are offered', await page.locator('.line.proving').isVisible());
    if (!line) await shot('statement');
    await tap('b');
    check('B goes back to the line, not out of the statement', (await top()) === 'lock' && (await page.locator('.line.proving').count()) === 0);
    await tap('a');
    await tap('a');
    check('a card is chosen', (await page.locator('.slot.paper').count()) === 1);
  }
  await reach('[type="submit"]');
  await tap('a');
  const claims = (await answer()) as { pick: number; proof: string }[];
  check('statement can be answered', Array.isArray(claims) && claims.length === 2 && claims.every((c) => c.pick >= 0 && c.proof), claims);

  await page.evaluate(() => app['closeAll']());
  await tap('back');
  check('the chat opens', await page.locator('.chat input').isVisible());
  await tap('b');
  check('and closes without a word', await page.locator('.chat input').isHidden());
  await tap('down');
  await page.waitForTimeout(300);
  check('no more tips', (await page.locator('.hint').innerText()) === '');
  await page.keyboard.press('KeyW');
  check('a key brings the keys back', await page.evaluate(() => !('pad' in document.documentElement.dataset)));
}
