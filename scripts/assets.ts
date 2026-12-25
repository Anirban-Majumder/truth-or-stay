import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import { SAFE } from '../server/house.ts';

const squeeze = promisify(brotliCompress);
const WORTH_IT = new Set(['.js', '.css', '.html', '.json', '.svg', '.glb', '.wasm', '.txt', '.webmanifest']);
/** The rooms are kept gzipped in the repository. Unpacked, they can be sent in a better compression. */
const PACKED = /\.glbz$/;
/** Compressing at full strength takes 20 seconds, and most files are the same as in the last build. */
const CACHE = 'node_modules/.cache/truth-or-stay-br';

async function compressed(plain: Buffer): Promise<Buffer> {
  const kept = join(CACHE, createHash('sha256').update(plain).digest('hex'));
  try {
    return await readFile(kept);
  } catch {
    const small = await squeeze(plain, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: plain.length } });
    // Moved into place, so that a build cut short never leaves half a file behind.
    await writeFile(`${kept}.${process.pid}`, small);
    await rename(`${kept}.${process.pid}`, kept);
    return small;
  }
}

function* files(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else yield path;
  }
}

/**
 * Makes the build quick to download:
 * - every file of `public` gets an address that changes with its content, so a browser never asks for it twice (`src/assets.ts`);
 * - Rapier's WebAssembly, which the package carries as text inside a script, becomes a file of its own;
 * - everything that shrinks is stored as Brotli too, and `server/app.ts` hands that out.
 */
export function assets(): Plugin {
  let from = 'public';
  return {
    name: 'truth-or-stay-assets',
    apply: 'build',
    applyToEnvironment: ({ name }) => name === 'client',
    config(config) {
      from = config.publicDir || 'public';
      const known: Record<string, string> = {};
      for (const path of files(from)) {
        const name = `/${relative(from, path)}`;
        if (!/^\/(models|textures|sounds)\//.test(name)) continue;
        known[name] = `${name.replace(PACKED, '.glb')}?v=${createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 10)}`;
      }
      return { define: { __ASSETS__: JSON.stringify(known) } };
    },
    transform(code, id) {
      if (!/rapier3d-compat\/dist\/rapier\.mjs/.test(id)) return null;
      const lean = code.replace(/module_or_path:\w+\.toByteArray\("[A-Za-z0-9+/=]{100000,}"\)\.buffer/, 'module_or_path:fetch(wasmAddress)');
      if (lean === code) throw new Error('Rapier no longer carries its WebAssembly the way scripts/assets.ts expects.');
      return { code: `import wasmAddress from './rapier_wasm3d_bg.wasm?url';\n${lean}`, map: null };
    },
    async closeBundle() {
      const out = this.environment.config.build.outDir;
      for (const path of [...files(out)].filter((p) => PACKED.test(p))) {
        await writeFile(path.replace(PACKED, '.glb'), gunzipSync(await readFile(path)));
        await rm(path);
      }
      await mkdir(CACHE, { recursive: true });
      const all = [...files(out)].filter((p) => WORTH_IT.has(extname(p)) && statSync(p).size > 1024);
      // The largest first, so that the last thread is not left with it.
      all.sort((a, b) => statSync(b).size - statSync(a).size);
      await Promise.all(
        [0, 1, 2, 3].map(async () => {
          for (let path = all.shift(); path; path = all.shift()) {
            const plain = await readFile(path);
            const small = await compressed(plain);
            if (small.length < plain.length * 0.95) await writeFile(`${path}.br`, small);
          }
        }),
      );
    },
  };
}

/** Cloudflare compresses scripts and pages by itself, but not models. Those go up compressed, and cloud/worker.ts hands them out. */
export function forCloudflare(): Plugin {
  const forever = '  Cache-Control: public, max-age=31536000, immutable';
  return {
    name: 'truth-or-stay-cloudflare',
    apply: 'build',
    applyToEnvironment: ({ name }) => name === 'client',
    generateBundle() {
      const safe = Object.entries(SAFE).map(([name, value]) => `  ${name}: ${value}`);
      // The game asks for all of these by an address that changes with their content.
      const lasting = ['assets', 'models', 'textures', 'sounds'].flatMap((folder) => [`/${folder}/*`, forever]);
      this.emitFile({ type: 'asset', fileName: '_headers', source: ['/*', ...safe, ...lasting, ''].join('\n') });
    },
    closeBundle: {
      // After assets() has written the compressed files.
      order: 'post',
      sequential: true,
      async handler() {
        for (const path of [...files(this.environment.config.build.outDir)].filter((p) => p.endsWith('.br'))) {
          await rm(path.endsWith('.glb.br') ? path.slice(0, -3) : path);
        }
      },
    },
  };
}
