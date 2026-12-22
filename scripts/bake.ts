import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Box, Layout } from '../src/shared/layout.ts';
import { LAYOUTS } from '../src/shared/layouts/index.ts';
import type { StoryId } from '../src/shared/protocol.ts';
import { isStatic, isStaticBox } from '../src/shared/static.ts';

/**
 * Merges what never moves in a room into one mesh file and renders its light into a texture (models/bake.py).
 *
 *   bun run bake [circus|ward]            both rooms without a name; a few minutes each
 *   bun run bake ward --quick             a noisy half size version in about a minute, for tuning
 *   bun run bake --check                  only warns if a layout or a model changed since the last bake
 */

/** Raise it when a change to bake.py makes older bakes wrong. */
const VERSION = 1;
const ROOT = join(import.meta.dir, '..');
const OUT = join(ROOT, 'public/models/baked');
const INDEX = join(OUT, 'index.json');

type Entry = { light: boolean; strength: number; lamps: number[]; key: boolean; ambient: number; hash: string; quick?: boolean };
type Index = Partial<Record<StoryId, Entry>>;

/** Everything the light and the merged mesh depend on, and nothing else, so that a new label does not ask for a new bake. */
function describe(layout: Layout) {
  const plain = ({ at, size, mat }: Box) => ({ at, size, mat });
  const place = ({ model, at, rot = 0 }: Layout['props'][number]) => ({ model, at, rot });
  return {
    id: layout.id,
    spawn: layout.spawn.at,
    boxes: layout.boxes.filter(isStaticBox).map(plain),
    props: layout.props.filter((p) => isStatic(p, layout)).map(place),
    // Doors and things that open. They throw shadows as they stand at the start, but are not in the mesh.
    movingBoxes: layout.boxes.filter((b) => b.mat && b.mat !== 'fire' && b.hideIf && !b.showIf).map(plain),
    movingProps: layout.props.filter((p) => !isStatic(p, layout) && !p.showIf).map(place),
    /** What stops a player for good, to work out which walls can be seen at all. */
    solids: layout.boxes.filter((b) => b.solid !== false && !b.hideIf && !b.showIf).map(({ at, size }) => ({ at, size })),
    lamps: layout.lamps.map(({ at, color, intensity, distance, flicker, showIf, hideIf }, index) => ({
      index, at, color, intensity, distance, flicker: !!flicker, always: !showIf && !hideIf,
    })),
  };
}

function hashOf(room: ReturnType<typeof describe>): string {
  const hash = new Bun.CryptoHasher('sha256');
  hash.update(`${VERSION}${JSON.stringify(room)}`);
  for (const model of [...new Set([...room.props, ...room.movingProps].map((p) => p.model))].sort()) {
    const file = join(ROOT, `public/models/${model}.glb`);
    hash.update(model);
    if (existsSync(file)) hash.update(readFileSync(file));
  }
  return hash.digest('hex').slice(0, 16);
}

const readIndex = (): Index => (existsSync(INDEX) ? (JSON.parse(readFileSync(INDEX, 'utf8')) as Index) : {});

const args = process.argv.slice(2);
const names = args.filter((a) => !a.startsWith('--'));
const unknown = [...names.filter((n) => !(n in LAYOUTS)), ...args.filter((a) => a.startsWith('--') && !['--check', '--quick'].includes(a))];
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(' ')}. Rooms: ${Object.keys(LAYOUTS).join(', ')}. Options: --quick, --check`);
  process.exit(1);
}
const rooms = (names.length ? names : Object.keys(LAYOUTS)) as StoryId[];

if (args.includes('--check')) {
  const index = readIndex();
  for (const id of rooms) {
    const entry = index[id];
    const missing = !existsSync(join(OUT, `${id}.glbz`)) || !existsSync(join(OUT, `${id}-light.webp`));
    const problem = !entry || missing ? 'has no bake' : entry.hash !== hashOf(describe(LAYOUTS[id])) ? 'changed since its bake' : entry.quick ? 'only has a quick bake' : null;
    console.log(problem ? `WARNING: ${id} ${problem}. Run: bun run bake ${id}` : `${id}: the bake is up to date`);
  }
} else {
  mkdirSync(OUT, { recursive: true });
  for (const id of rooms) {
    const work = mkdtempSync(join(tmpdir(), 'bake-'));
    try {
      const room = describe(LAYOUTS[id]);
      const hash = hashOf(room);
      const quick = args.includes('--quick');
      writeFileSync(join(work, 'room.json'), JSON.stringify({ ...room, quick }));
      const start = performance.now();
      const { status } = spawnSync(
        'nice',
        ['blender', '--background', '--factory-startup', '--python-exit-code', '1', '--python', join(ROOT, 'models/bake.py'), '--', work, OUT],
        { stdio: 'inherit' },
      );
      if (status !== 0) process.exit(status ?? 1);
      const made = JSON.parse(readFileSync(join(work, 'entry.json'), 'utf8')) as Omit<Entry, 'hash'>;
      // Read again: another room may have been baked meanwhile.
      writeFileSync(INDEX, `${JSON.stringify({ ...readIndex(), [id]: { ...made, hash, ...(quick && { quick }) } }, null, 2)}\n`);
      console.log(`${id}: baked in ${Math.round((performance.now() - start) / 1000)} s`);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
}
