import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { createServer } from 'vite';
import type { Film, Take } from '../src/preview.ts';
import type { Vec3 } from '../src/shared/layout.ts';
import { assemble } from './trailer/cut.ts';
import { CARDS, SCREENS, SHOTS, type Shot } from './trailer/shots.ts';
import { CUES } from './trailer/title.ts';

/**
 * Films the trailer in the real game, one picture at a time, and cuts it together into docs/media.
 *
 *   bun run trailer                  films what is missing in shots/trailer, then cuts
 *   bun run trailer ring pip         films these again, then cuts
 *   bun run trailer --stills [name]  only the first, middle and last picture of each, to check the framing
 *   bun run trailer --film           only films
 *   bun run trailer --cut            only cuts
 */
const args = process.argv.slice(2);
const stills = args.includes('--stills');
const names = args.filter((a) => !a.startsWith('--'));
const DIR = 'shots/trailer';
const [WIDTH, HEIGHT] = [1280, 720];
const FPS = 30;
const WAIT = 240_000;
mkdirSync(DIR, { recursive: true });

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The camera at `t`, 0 to 1, with a breath of movement in it, as if somebody held it. */
function take(shot: Shot, t: number, seconds: number): Take {
  const s = shot.steady ? 0 : 1;
  const at = blend(shot.from.at, shot.to.at, t);
  const to = blend(shot.from.see, shot.to.see, t);
  const [dx, dy, dz] = [to[0] - at[0], to[1] - at[1], to[2] - at[2]];
  return {
    at: [at[0], at[1] + Math.sin(seconds * 1.7) * 0.008 * s, at[2]],
    yaw: (Math.atan2(-dx, -dz) * 180) / Math.PI + Math.sin(seconds * 1.1) * 0.22 * s,
    pitch: (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI + Math.sin(seconds * 1.45 + 1) * 0.16 * s,
    fov: mix(shot.from.fov ?? 55, shot.to.fov ?? shot.from.fov ?? 55, t),
    ...(shot.others && { others: shot.others(seconds) }),
  };
}

const picture = async (page: Page, wanted: Take) =>
  Buffer.from((await page.evaluate((t) => (window as unknown as { film: Film }).film.frame(t), wanted)).split(',')[1]!, 'base64');

async function shoot(page: Page, base: string, shot: Shot): Promise<void> {
  const first = shot.others?.(0).map((o) => o.join(',')).join(';');
  const query = `view=${shot.room}&film&quality=medium&wait=${shot.wait ?? 2}&at=${shot.from.at[0]},0,${shot.from.at[2]}${shot.flags ? `&flags=${shot.flags}` : ''}${first ? `&others=${first}` : ''}${shot.patrol === undefined ? '' : `&patrol=${shot.patrol}`}`;
  await page.goto(`${base}?webgl&${query}`, { timeout: WAIT });
  await page.waitForFunction(() => 'film' in window, undefined, { timeout: WAIT });
  const frames = Math.round(shot.seconds * FPS);
  const began = Date.now();
  if (stills) {
    for (const [i, f] of [0, Math.floor(frames / 2), frames - 1].entries()) writeFileSync(`${DIR}/${shot.name}-${i}.jpg`, await picture(page, take(shot, f / (frames - 1), f / FPS)));
    console.log(`${shot.name}: 3 stills, ${((Date.now() - began) / 3000).toFixed(1)} s each`);
    return;
  }
  await record(shot.name, frames, (f) => picture(page, take(shot, f / (frames - 1), f / FPS)));
}

/** Writes pictures into a film as they come. It gets its name when it is whole. */
async function record(name: string, frames: number, draw: (frame: number) => Promise<Buffer>): Promise<void> {
  const began = Date.now();
  const out = `${DIR}/${name}.mp4`;
  const part = `${DIR}/${name}.part.mp4`;
  const encoder = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', part], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < frames; f++) {
    if (!encoder.stdin.write(await draw(f))) await once(encoder.stdin, 'drain');
    if (f % 30 === 29) console.log(`${name}: ${f + 1} of ${frames}, ${((Date.now() - began) / 1000 / (f + 1)).toFixed(2)} s each`);
  }
  encoder.stdin.end();
  const [code] = (await once(encoder, 'close')) as [number];
  if (code) throw new Error(`ffmpeg could not write ${part}`);
  renameSync(part, out);
  console.log(`${name}: ${frames} frames in ${Math.round((Date.now() - began) / 1000)} s`);
}

if (!args.includes('--cut')) {
  const wanted = <T extends { name: string }>(all: T[], end: string) => all.filter((s) => (names.length ? names.includes(s.name) : stills || !existsSync(`${DIR}/${s.name}.${end}`)));
  const server = await createServer({ server: { port: 0, strictPort: false, hmr: false }, logLevel: 'silent' });
  await server.listen();
  const base = server.resolvedUrls!.local[0]!;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } });
    for (const shot of wanted(SHOTS, 'mp4')) {
      const page = await context.newPage();
      page.on('pageerror', (e) => console.error(`${shot.name}: ${e.message}`));
      await shoot(page, base, shot);
      await page.close();
    }
    // Panels and titles are ordinary pages: photographed large, and moved in the cut.
    const sharp = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2 });
    for (const screen of wanted(SCREENS, 'png')) {
      const page = await sharp.newPage();
      await page.goto(`${base}?gallery=${screen.gallery}`, { timeout: WAIT });
      await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: WAIT });
      if (screen.css) await page.addStyleTag({ content: screen.css });
      await page.screenshot({ path: `${DIR}/${screen.name}.png`, omitBackground: true });
      await page.close();
      console.log(`${screen.name}: screen`);
    }
    for (const card of wanted(CARDS, 'png')) {
      const page = await sharp.newPage();
      // The front page brings the fonts of the game with it.
      await page.goto(`${base}?gallery=credits`, { timeout: WAIT });
      await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: WAIT });
      await page.evaluate((html) => {
        document.documentElement.style.background = document.body.style.background = 'transparent';
        document.body.innerHTML = html;
      }, card.html);
      await page.evaluate(() => Promise.all([...document.querySelectorAll<HTMLElement>('[data-font]')].map((e) => document.fonts.load(`40px "${e.dataset.font}"`))));
      await page.screenshot({ path: `${DIR}/${card.name}.png`, omitBackground: true });
      await page.close();
    }
    if (names.length ? names.includes('title') : !stills && !existsSync(`${DIR}/title.mp4`)) {
      // The end is drawn over three of the shots.
      mkdirSync(`${DIR}/back`, { recursive: true });
      for (const [name, shot, filter] of [['ring', 'ring', 'scale=640:-1'], ['ward', 'corridor', 'scale=640:-1'], ['him', 'harrow', 'trim=start_frame=8:end_frame=35']] as const)
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '2', '-i', `${DIR}/${shot}.mp4`, '-vf', filter, '-q:v', '2', `${DIR}/back/${name}-%03d.jpg`]);
      const page = await context.newPage();
      await page.goto(`${base}?gallery=credits`, { timeout: WAIT });
      await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: WAIT });
      await page.evaluate(async () => {
        const { title } = (await import('/scripts/trailer/title.ts' as string)) as typeof import('./trailer/title.ts');
        Object.assign(window, { draw: await title() });
      });
      await record('title', Math.round(CUES.end * FPS), async (f) =>
        Buffer.from((await page.evaluate((t) => (window as unknown as { draw(t: number): string }).draw(t), f / FPS)).split(',')[1]!, 'base64'));
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
if (!stills && !args.includes('--film')) await assemble(DIR);
