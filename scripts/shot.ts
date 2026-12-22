import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import type { Stats } from '../src/world/stats.ts';

/**
 * Opens the page in headless Chromium, saves shots/<name>.png, and exits with 1 if the page logged an error.
 *
 *   bun run shot [name] [query]     e.g. bun run shot kitchen "room=kitchen"
 *   bun run shot --views file.json  many in one go: [{ "name": "a", "query": "view=ward" }, ...]
 *
 * --stats prints the draw calls and triangles of the last frame. WIDTH and HEIGHT set the size of the window.
 * TOUCH=1 makes it a phone: fingers instead of a mouse, and a sharper screen (SCALE, 2 unless set).
 */
type View = { name: string; query: string };

const args = process.argv.slice(2);
const stats = args.includes('--stats');
const from = args.indexOf('--views');
const plain = args.filter((a, i) => !a.startsWith('--') && (from < 0 || i !== from + 1));
const views: View[] = from < 0 ? [{ name: plain[0] ?? 'page', query: plain[1] ?? '' }] : JSON.parse(readFileSync(args[from + 1]!, 'utf8'));
// Generous, because the machine may be busy with something else.
const WAIT = 240_000;
const width = Number(process.env.WIDTH ?? 960);
const height = Number(process.env.HEIGHT ?? 540);

const server = await createServer({ server: { port: 0, strictPort: false, hmr: false }, logLevel: 'silent' });
await server.listen();
// Drawing runs on the CPU (SwiftShader), because ani-box has no GPU.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const errors: string[] = [];
try {
  // One context for all: textures and models stay in the browser's cache.
  const context = await browser.newContext({ viewport: { width, height }, ...(process.env.TOUCH && { hasTouch: true, isMobile: true, deviceScaleFactor: Number(process.env.SCALE ?? 2) }) });
  for (const { name, query } of views) {
    const page = await context.newPage();
    // A page that broke while loading will never be ready, so do not wait for it.
    let broke = () => {};
    const broken = new Promise<void>((done) => (broke = done));
    page.on('pageerror', (e) => {
      errors.push(`${name}: ${e.stack ?? e.message}`);
      broke();
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`${name}: ${m.text()}`);
    });
    await page.goto(`${server.resolvedUrls!.local[0]}?webgl&${query}`, { timeout: WAIT });
    const ready = page.waitForSelector('html[data-ready]', { state: 'attached', timeout: WAIT }).catch((e: Error) => {
      errors.push(`${name}: the page never drew a frame: ${e.message}`);
    });
    await Promise.race([ready, broken]);
    await page.screenshot({ path: `shots/${name}.png`, timeout: WAIT });
    const cost = stats ? await page.evaluate(() => (window as { __stats?: Stats }).__stats) : undefined;
    console.log(`shots/${name}.png${cost ? `  ${cost.draws} draws, ${Math.round(cost.triangles / 1000)}k triangles` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) {
  console.error(`Page errors:\n${errors.join('\n')}`);
  process.exitCode = 1;
}
