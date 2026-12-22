import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { STORIES } from '../server/story/index.ts';
import type { Vec3 } from '../src/shared/layout.ts';
import type { StoryId } from '../src/shared/protocol.ts';
import { BEDS, bedFile, filesOf, packFiles, SOUNDS, type Bed, type Pack } from '../src/sound/bank.ts';
import { Voices } from '../src/sound/voices.ts';
import { effects } from '../src/sounds.ts';

const PACKS: Pack[] = ['common', 'circus', 'ward'];
const all = PACKS.flatMap(packFiles);
const disk = (path: string): string => `public${path}`;

/** What the server sends that is not a sound: a character walking, and the keys of the organ. */
const SILENT = new Set(['lead', 'tune']);

function* effectsIn(value: unknown): Generator<string> {
  if (!value || typeof value !== 'object') return;
  if ('fx' in value && typeof value.fx === 'string') yield value.fx;
  for (const inner of Object.values(value)) yield* effectsIn(inner);
}

function* sources(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) yield* sources(`${dir}/${entry.name}`);
    else if (entry.name.endsWith('.ts')) yield `${dir}/${entry.name}`;
  }
}

/** Every name in the code that is handed to something that plays it. */
function namesInCode(): Set<string> {
  const names = new Set<string>();
  for (const path of sources('src')) {
    const text = readFileSync(path, 'utf8');
    for (const [, args] of text.matchAll(/\bsfx\(([^)]*)/g)) for (const [, name] of args!.matchAll(/'([a-z][a-z0-9-]*)'/g)) names.add(name!);
    if (path.endsWith('/game.ts')) for (const [, name] of text.matchAll(/'(step-[a-z]+)'/g)) names.add(name!);
    if (!path.endsWith('/audio.ts')) continue;
    for (const [, name] of text.matchAll(/(?:play\(this\.e, |far\()'([a-z-]+)'/g)) names.add(name!);
    for (const [, name] of text.matchAll(/\['([a-z-]+)', [\d.]+\]/g)) names.add(name!);
  }
  for (const [, name] of readFileSync('server/room.ts', 'utf8').matchAll(/t: 'fx', name: '([a-z-]+)'/g)) names.add(name!);
  return names;
}

describe('names', () => {
  const known = (name: string, story: StoryId) => filesOf(name, story).length > 0 || Object.hasOwn(effects, name);

  test('everything a story plays can be heard in that room', () => {
    for (const story of ['circus', 'ward'] as const) {
      const played = new Set(effectsIn(STORIES[story]));
      expect(played.size).toBeGreaterThan(8);
      expect([...played].filter((name) => !SILENT.has(name) && !known(name, story))).toEqual([]);
      // A recording that sits in the other room's pack would never be found.
      expect([...played].filter((name) => SOUNDS[name] && !filesOf(name, story).some((path) => packFiles('common').includes(path) || packFiles(story).includes(path)))).toEqual([]);
    }
  });

  test('everything the code plays exists', () => {
    const names = namesInCode();
    for (const name of ['step-wood', 'win', 'clue', 'heartbeat', 'firebell', 'owl', 'unlock']) expect(names).toContain(name);
    expect([...names].filter((name) => !SILENT.has(name) && !SOUNDS[name] && !Object.hasOwn(effects, name))).toEqual([]);
  });

  test('every recording has something synthesised to stand in for it', () => {
    expect(Object.keys(SOUNDS).filter((name) => !Object.hasOwn(effects, name))).toEqual([]);
  });

  test('sounds that repeat have three takes', () => {
    for (const name of ['step-wood', 'step-tile', 'step-sawdust', 'step-soft', 'step-duct', 'land', 'drawer', 'page', 'creak', 'unlock', 'refused', 'switch', 'thump', 'drip', 'parrot', 'barks']) {
      expect([name, SOUNDS[name]!.takes >= 3]).toEqual([name, true]);
    }
  });
});

describe('files', () => {
  test('the list and the folder agree', () => {
    expect(all.filter((path) => !existsSync(disk(path)))).toEqual([]);
    const there = PACKS.flatMap((pack) => readdirSync(`public/sounds/${pack}`).map((name) => `/sounds/${pack}/${name}`));
    expect(there.filter((path) => !all.includes(path))).toEqual([]);
  });

  test('players do not download too much', () => {
    const size = (pack: Pack) => packFiles(pack).reduce((sum, path) => sum + statSync(disk(path)).size, 0);
    expect(size('common')).toBeLessThan(1_000_000);
    expect(size('circus')).toBeLessThan(3_000_000);
    expect(size('ward')).toBeLessThan(3_000_000);
  });
});

type Heard = { samples: Float32Array; peak: number; loud: number; seconds: number };
const RATE = 44100;

async function hear(path: string): Promise<Heard> {
  const run = Bun.spawn(['ffmpeg', '-hide_banner', '-nostats', '-i', disk(path), '-af', 'ebur128', '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { stderr: 'pipe' });
  const [raw, report] = await Promise.all([new Response(run.stdout).arrayBuffer(), new Response(run.stderr).text()]);
  const samples = new Float32Array(raw);
  const peak = samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  return { samples, peak, loud: Number(report.split('Integrated loudness').at(-1)!.match(/I:\s+(-?[\d.]+)/)![1]), seconds: samples.length / RATE };
}

/** The loudest twentieth of a second. */
function strongest(samples: Float32Array): number {
  const width = RATE / 20;
  let most = 0;
  for (let i = 0; i < samples.length; i += width >> 1) {
    let sum = 0;
    for (let j = i; j < Math.min(samples.length, i + width); j++) sum += samples[j]! ** 2;
    most = Math.max(most, Math.sqrt(sum / width));
  }
  return most;
}

describe.skipIf(!Bun.which('ffmpeg'))('loudness', () => {
  const heard = new Map<string, Heard>();
  const beds = new Set((Object.keys(BEDS) as Bed[]).map(bedFile));
  const cues = new Set(['circus', 'ward'].flatMap((story) => ['win', 'lose'].flatMap((name) => filesOf(name, story as StoryId))));

  test('every file can be read', async () => {
    const queue = [...all];
    await Promise.all(
      [0, 1, 2, 3].map(async () => {
        for (let path = queue.pop(); path; path = queue.pop()) heard.set(path, await hear(path));
      }),
    );
    expect(heard.size).toBe(all.length);
  }, 60_000);

  test('loudness is even', () => {
    const wrong: string[] = [];
    for (const [path, { peak, loud, seconds }] of heard) {
      const decibels = 20 * Math.log10(peak);
      if (beds.has(path) ? Math.abs(loud + 18) > 1.2 : cues.has(path) ? loud > -16 || loud < -21.5 : Math.abs(decibels + 6) > 1.6) wrong.push(`${path} peak ${decibels.toFixed(1)} dBFS, ${loud} LUFS`);
      if (peak > 0.95) wrong.push(`${path} clips`);
      if (beds.has(path) ? seconds < 20 : seconds > 13 || seconds < 0.02) wrong.push(`${path} lasts ${seconds.toFixed(2)} s`);
    }
    expect(wrong).toEqual([]);
  });

  test('nothing starts late or with a click', () => {
    const wrong: string[] = [];
    for (const [path, { samples, peak }] of heard) {
      const start = samples.findIndex((v) => Math.abs(v) > peak * 0.01) / RATE;
      // The long ones fade in.
      if (start > 0.03 && !beds.has(path)) wrong.push(`${path} is silent for ${start.toFixed(3)} s`);
      if (Math.abs(samples[0]!) > 0.03 || Math.abs(samples.at(-1)!) > 0.03) wrong.push(`${path} clicks`);
      if (samples.some((v) => !Number.isFinite(v))) wrong.push(`${path} is broken`);
    }
    expect(wrong).toEqual([]);
  });

  test('feet are quieter than paper and locks', () => {
    // game.ts plays a step at 0.3 when walking. In a duct, on hands and knees, it is 0.4.
    const level = (name: string) => Math.max(...filesOf(name, 'ward').map((path) => strongest(heard.get(path)!.samples))) * SOUNDS[name]!.gain;
    const paper = Math.min(level('page'), level('unlock'), level('refused'), level('clue'));
    for (const name of ['step-wood', 'step-tile', 'step-sawdust', 'step-soft', 'step-duct']) expect([name, level(name) * 0.4 < paper / 2]).toEqual([name, true]);
  });
});

describe('voices', () => {
  const ears: Vec3 = [0, 1.6, 0];
  const voice = (z?: number) => {
    const made = { stopped: false, stop: () => void (made.stopped = true), ...(z !== undefined && { at: [0, 1.6, z] as Vec3 }) };
    return made;
  };

  test('the farthest gives way when there are too many', () => {
    const voices = new Voices(3);
    const [near, far, own] = [voice(-2), voice(-9), voice()];
    for (const one of [near, far, own]) expect(voices.add(one, ears)).toBe(true);
    expect(voices.add(voice(-20), ears)).toBe(false);
    expect(far.stopped).toBe(false);
    expect(voices.add(voice(-5), ears)).toBe(true);
    expect([near.stopped, far.stopped, own.stopped]).toEqual([false, true, false]);
    expect(voices.count).toBe(3);
  });

  test('of many in the ears the oldest goes', () => {
    const voices = new Voices(2);
    const [first, second] = [voice(), voice()];
    voices.add(first, ears);
    voices.add(second, ears);
    expect(voices.add(voice(), ears)).toBe(true);
    expect([first.stopped, second.stopped]).toEqual([true, false]);
  });
});
