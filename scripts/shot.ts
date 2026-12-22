import { chromium } from 'playwright-core';
import { createServer } from 'vite';

/**
 * Opens the page in headless Chromium, saves shots/<name>.png, and exits with 1 if the page logged an error.
 *
 *   bun run shot [name] [query]     e.g. bun run shot kitchen "room=kitchen"
 */
const [name = 'page', query = ''] = process.argv.slice(2);

const server = await createServer({ server: { port: 0, strictPort: false, hmr: false }, logLevel: 'error' });
await server.listen();
// Drawing runs on the CPU (SwiftShader), because ani-box has no GPU.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const errors: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${server.resolvedUrls!.local[0]}?webgl&${query}`);
  await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: 60_000 }).catch((e: Error) => {
    errors.push(`The page never drew a frame: ${e.message}`);
  });
  await page.screenshot({ path: `shots/${name}.png`, timeout: 60_000 });
  console.log(`shots/${name}.png`);
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) {
  console.error(`Page errors:\n${errors.join('\n')}`);
  process.exitCode = 1;
}
