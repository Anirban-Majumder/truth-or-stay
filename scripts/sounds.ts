import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Makes public/sounds from the recordings in $RAW_ASSETS/sounds: cuts, pitches, mixes, evens out, encodes.
 *
 *   bun scripts/sounds.ts [name...]    e.g. bun scripts/sounds.ts step-wood waltz
 *
 * ASSETS.md says where each recording comes from. The gains in the game are in src/sound/bank.ts.
 */
const RAW = `${process.env.RAW_ASSETS ?? '/mnt/data0/mysteryrooms-assets'}/sounds`;
const OUT = 'public/sounds';
const RATE = 44100;

const SFX = `${RAW}/opengameart/100-CC0-SFX_0`;
const METAL = `${RAW}/opengameart/100-CC0-wood-metal-SFX`;
const RPG = `${RAW}/opengameart/RPGsounds_Kenney/OGG`;
const LOCK = `${RAW}/opengameart/DoorLockSounds/DoorLockSounds`;
const UI = `${RAW}/opengameart/UI_SFX_Set`;
const STEPS = `${RAW}/opengameart/Fantozzi-footsteps/Fantozzi-footsteps/flac`;
const OGA = `${RAW}/oga`;
const WIKI = `${RAW}/wikimedia`;
const VOICE = `${OGA}/dialog-vocal-samples/vocal_samples.zip.d`;

type Part = {
  from: string;
  /** Seconds in the recording. */
  cut?: [from: number, to: number];
  /** Speed and pitch together, like a tape. Two numbers glide from one to the other. */
  rate?: number | [number, number];
  /** An unsteady tape: how far, and how often a second. */
  wow?: [depth: number, hz: number];
  backwards?: boolean;
  /** Seconds into the result. */
  at?: number;
  /** Decibels. */
  gain?: number;
  /** Seconds. Every cut gets a few milliseconds, against clicks. */
  fade?: [into: number, out: number];
  /** ffmpeg filters. */
  through?: string;
};
type Recipe = {
  parts: Part[];
  through?: string;
  /** Loudness in LUFS. Without it the peak goes to -6 dBFS. */
  loud?: number;
  /** Of the result. */
  fade?: [into: number, out: number];
  kbps?: number;
};

const db = (gain: number): number => 10 ** (gain / 20);
/** The same random numbers every time, so that a file only changes when its recipe does. */
function dice(seed: number): (low: number, high: number) => number {
  let state = seed;
  return (low, high) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return low + (state / 0x7fffffff) * (high - low);
  };
}

function ffmpeg(args: string[], input?: Float32Array): Buffer {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { maxBuffer: 1 << 29, ...(input && { input: Buffer.from(input.buffer, input.byteOffset, input.byteLength) }) });
  if (run.status !== 0) throw new Error(`ffmpeg ${args.join(' ')}\n${run.stderr}`);
  return args.includes('null') ? run.stderr : run.stdout;
}
const samples = (raw: Buffer): Float32Array => new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength - (raw.byteLength % 4)));
const PCM = ['-f', 'f32le', '-ar', String(RATE), '-ac', '1'];
const filter = (sound: Float32Array, through: string): Float32Array => samples(ffmpeg(['-v', 'error', ...PCM, '-i', '-', '-af', through, ...PCM, '-'], sound));

function faded(sound: Float32Array, [into, out]: [number, number]): Float32Array {
  const a = Math.max(1, Math.min(sound.length / 2, into * RATE));
  const b = Math.max(1, Math.min(sound.length / 2, out * RATE));
  return sound.map((v, i) => v * Math.sin((Math.min(1, i / a, (sound.length - 1 - i) / b) * Math.PI) / 2));
}

function render({ from, cut, rate = 1, wow, backwards, fade = [0.002, 0.02], through }: Part): Float32Array {
  const window = cut ? ['-ss', String(cut[0]), '-t', String(cut[1] - cut[0])] : [];
  let sound = samples(ffmpeg(['-v', 'error', ...window, '-i', from, ...PCM, '-']));
  if (!sound.length) throw new Error(`${from} has nothing at ${cut}`);
  if (backwards) sound = sound.reverse();
  const [first, last] = typeof rate === 'number' ? [rate, rate] : rate;
  // Above the new Nyquist limit there would be nothing but folded noise.
  if (Math.max(first, last) > 1.02) sound = filter(sound, `lowpass=f=${Math.round((RATE / 2 / Math.max(first, last)) * 0.92)}`);
  if (first !== 1 || last !== 1 || wow) {
    const out: number[] = [];
    for (let at = 1; at < sound.length - 3; ) {
      const i = Math.floor(at);
      const t = at - i;
      const [a, b, c, d] = [sound[i - 1]!, sound[i]!, sound[i + 1]!, sound[i + 2]!];
      out.push(b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))));
      const sway = wow ? 1 + wow[0] * Math.sin((out.length / RATE) * wow[1] * 2 * Math.PI) * (0.7 + 0.3 * Math.sin((out.length / RATE) * wow[1] * 1.7)) : 1;
      at += (first + (last - first) * (at / sound.length)) * sway;
    }
    sound = Float32Array.from(out);
  }
  sound = faded(sound, fade);
  return through ? filter(sound, through) : sound;
}

function measure(sound: Float32Array): { peak: number; loud: number } {
  let peak = 0;
  for (const v of sound) peak = Math.max(peak, Math.abs(v));
  const report = String(ffmpeg([...PCM, '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], sound));
  return { peak, loud: Number(/I:\s+(-?[\d.]+) LUFS\s+Threshold[^]*$/.exec(report)?.[1] ?? -70) };
}

function make(name: string, { parts, through, loud, fade, kbps = 64 }: Recipe): string {
  const rendered = parts.map((part) => ({ sound: render(part), at: Math.round((part.at ?? 0) * RATE), gain: db(part.gain ?? 0) }));
  let mix = new Float32Array(Math.max(...rendered.map(({ sound, at }) => at + sound.length)));
  for (const { sound, at, gain } of rendered) for (let i = 0; i < sound.length; i++) mix[at + i]! += sound[i]! * gain;
  mix = Float32Array.from(filter(mix, ['highpass=f=35', through].filter(Boolean).join(',')));
  // A sound must be there the moment it is asked for.
  const top = mix.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  if (loud === undefined) mix = mix.slice(Math.max(0, mix.findIndex((v) => Math.abs(v) > top * 0.012) - 60));
  mix = Float32Array.from(faded(mix, fade ?? [0.0015, 0.03]));
  const { peak, loud: now } = measure(mix);
  const gain = loud === undefined ? 0.5 / peak : db(loud - now);
  mix = mix.map((v) => v * gain);
  if (loud !== undefined && peak * gain > 0.7) mix = Float32Array.from(filter(mix, 'alimiter=limit=0.7:level=disabled:attack=5:release=80'));
  const path = `${OUT}/${name}.mp3`;
  mkdirSync(dirname(path), { recursive: true });
  const encode = () => void ffmpeg(['-v', 'error', '-y', ...PCM, '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, path], mix);
  encode();
  if (loud === undefined) {
    // The encoder lets some peaks grow by a few decibels.
    const grown = measure(samples(ffmpeg(['-v', 'error', '-i', path, ...PCM, '-']))).peak / 0.5;
    if (Math.abs(20 * Math.log10(grown)) > 0.7) {
      mix = mix.map((v) => v / grown);
      encode();
    }
  }
  return `${name}  ${(mix.length / RATE).toFixed(2)} s  ${(statSync(path).size / 1024).toFixed(1)} KB`;
}

const recipes: Record<string, Recipe> = {};
/** Several takes of one sound: common/step-wood-1, -2 and so on. */
const takes = (name: string, list: (Recipe | Part)[]): void =>
  list.forEach((take, i) => (recipes[`${name}-${i + 1}`] = 'parts' in take ? take : { parts: [take] }));

/** A long, bare room. */
const HALL = 'aecho=0.9:0.75:53|97|163|251|377:0.38|0.3|0.24|0.17|0.11';

// Shared by both rooms

takes('common/step-wood', ['00', '01', '02', '04', '06', '09'].map((n) => ({ from: `${RPG}/footstep${n}.ogg`, rate: 0.88, through: 'lowpass=f=5200' })));
takes('common/step-tile', ['L1', 'R1', 'L2', 'R2', 'L3', 'R3'].map((n) => ({ from: `${STEPS}/Fantozzi-Stone${n}.flac`, rate: 0.94 })));
takes('common/step-sawdust', ['L1', 'R1', 'L2', 'R2', 'L3', 'R3'].map((n) => ({ from: `${STEPS}/Fantozzi-Sand${n}.flac`, rate: 0.9, through: 'lowpass=f=6500' })));
takes('common/step-soft', [1, 2, 3, 4].map((n) => ({ from: `${OGA}/footsteps-leather-cloth-armor/footsteps.zip.d/footsteps/step_cloth${n}.ogg`, rate: 0.72, through: 'lowpass=f=3200' })));
takes('common/step-duct', [['04', '06', 0.62], ['02', '03', 0.55], ['06', '01', 0.5], ['09', '05', 0.52]].map(([foot, sheet, rate]) => ({
  parts: [
    { from: `${RPG}/footstep${foot}.ogg`, rate: 0.7 },
    { from: `${METAL}/metal_sheet_${sheet}.ogg`, rate: Number(rate), gain: -5, at: 0.015, through: 'lowpass=f=2600' },
  ],
})));
takes('common/land', [1, 0.88, 1.12].map((rate, i) => ({
  parts: [
    { from: `${WIKI}/Dull_thud.ogg`, rate },
    { from: `${RPG}/footstep0${[4, 9, 1][i]}.ogg`, rate: 0.75, gain: -7, at: 0.012 },
    { from: `${RPG}/cloth${i + 1}.ogg`, gain: -13, at: 0.02 },
  ],
})));
takes('common/drawer', [
  { from: `${RPG}/doorOpen_1.ogg`, rate: 0.95 },
  { from: `${SFX}/wooded_box_open.ogg`, rate: 0.82 },
  { from: `${METAL}/wood_misc_09.ogg`, rate: 0.9 },
]);
takes('common/page', [1, 3, 4, 7].map((n) => ({ from: `${OGA}/10-book-page-flips/book_flips_-_starninjas.zip.d/book_flip.${n}.ogg`, through: 'highpass=f=180,lowpass=f=9000' })));
takes('common/tick', [12, 14, 13].map((n) => ({ from: `${UI}/switch${n}.wav`, rate: 0.8 })));
takes('common/switch', [
  { from: `${SFX}/switch_01.ogg` },
  { from: `${SFX}/switch_02.ogg` },
  { from: `${WIKI}/Clickick_switch.ogg`, cut: [0.04, 0.4] },
]);
takes('common/lever', [
  { parts: [{ from: `${OGA}/mechanical-sounds/clank1.wav`, rate: 0.8 }, { from: `${OGA}/sfx-circuit-breaker/Circuit Breaker.zip.d/switch on.wav`, cut: [0.46, 0.75], rate: 0.8, at: 0.09 }] },
  { parts: [{ from: `${OGA}/mechanical-sounds/mechanical1.wav`, rate: 0.85 }, { from: `${OGA}/sfx-circuit-breaker/Circuit Breaker.zip.d/switch on.wav`, cut: [0.46, 0.75], rate: 0.72, at: 0.12 }] },
  { parts: [{ from: `${OGA}/mechanical-sounds/lightclunk1.wav`, rate: 0.75 }, { from: `${SFX}/metal_03.ogg`, rate: 0.8, at: 0.1 }] },
]);
takes('common/unlock', [
  { from: `${LOCK}/UnlockDoor.wav` },
  { parts: [{ from: `${METAL}/lock_open_01.ogg` }, { from: `${RPG}/metalLatch.ogg`, at: 0.5, gain: -3, rate: 0.8 }] },
  { parts: [{ from: `${SFX}/key_open_01.ogg` }, { from: `${SFX}/key_open_02.ogg`, at: 0.32, rate: 0.85 }] },
]);
takes('common/refused', [
  { from: `${LOCK}/LockedDoorHandleJiggle.wav` },
  { parts: [{ from: `${OGA}/mechanical-sounds/rattle1.wav` }, { from: `${METAL}/wood_close_01.ogg`, at: 0.05, rate: 0.8, gain: -8 }] },
  { parts: [{ from: `${RPG}/metalClick.ogg`, rate: 0.75, gain: 4 }, { from: `${METAL}/wood_misc_08.ogg`, rate: 0.75, at: 0.08 }] },
]);
takes('common/creak', [
  { from: `${WIKI}/Creaky_wooden_casket.ogg`, cut: [0.02, 1.15], rate: 0.85 },
  { from: `${OGA}/creaky-door-hinge-spooky/creaky_door_hinge.wav`, cut: [0.04, 2.1], rate: 0.8, fade: [0.02, 0.3] },
  { from: `${WIKI}/Door_handle_creaking.ogg`, cut: [1.3, 2.6], rate: 0.85, fade: [0.02, 0.2] },
  { from: `${OGA}/tree-creaking/tree_creak.flac`, cut: [2.24, 3.5], rate: 0.8, fade: [0.02, 0.2] },
]);
takes('common/clang', [
  { parts: [{ from: `${OGA}/iron-door/iron_door.ogg`, rate: 0.7, fade: [0.002, 0.4] }, { from: `${METAL}/metal_slam_01.ogg`, rate: 0.6 }], through: HALL },
  { parts: [{ from: `${METAL}/metal_slam_01.ogg`, rate: 0.55 }, { from: `${SFX}/metal_08.ogg`, rate: 0.6, at: 0.02 }], through: HALL },
  { parts: [{ from: `${SFX}/metal_12.ogg`, cut: [0.18, 1.2], rate: 0.62 }, { from: `${SFX}/slam_02.ogg`, rate: 0.7, gain: -2 }], through: HALL },
]);
/** Somebody shut in: a fist on a panel, as in the recording, and as a body would do it. */
takes('common/thump', [
  { from: `${WIKI}/Knocking_on_wood_or_door.ogg`, cut: [0.2, 1.05], rate: 0.72, through: 'bass=g=5:f=110' },
  { from: `${WIKI}/Knocking_on_wood_or_door.ogg`, cut: [2.24, 3.1], rate: 0.68, through: 'bass=g=5:f=110' },
  {
    parts: ([[0, 0], [0.27, -4], [0.8, -1.5]] as const).flatMap(([at, gain], i) => [
      { from: `${WIKI}/Dull_thud.ogg`, at, gain, rate: [0.95, 1.04, 0.9][i]! },
      { from: `${SFX}/wooden_01.ogg`, at, gain: gain - 9, rate: 0.6 },
    ]),
  },
]);
{
  /** A small brass bell, pitched. Its lowest strong tone is 713 Hz. */
  const ding = (hz: number, at: number, gain = 0): Part => ({ from: `${OGA}/bell-dingschimes/bell_ding1.wav`, cut: [0.03, 1.9], rate: hz / 712.8, at, gain, fade: [0.001, 0.5] });
  const deep = (hz: number, at: number, gain = 0): Part => ({ from: `${OGA}/bell-dingschimes/bell_ding3.wav`, cut: [0.05, 1.8], rate: hz / 311.9, at, gain, fade: [0.001, 0.5] });
  const AIR = 'lowpass=f=6500,aecho=0.9:0.8:61|113|179:0.25|0.18|0.12';
  recipes['common/clue-1'] = { parts: [ding(493.9, 0), ding(659.3, 0.1, -1), ding(987.8, 0.21, -5)], through: AIR, fade: [0.001, 0.6] };
  recipes['common/reveal-1'] = { parts: [deep(196, 0, -4), ding(392, 0.02), ding(493.9, 0.14), ding(587.3, 0.27, -1), ding(784, 0.42, -3)], through: AIR, fade: [0.001, 0.8] };
  recipes['common/insight-1'] = { parts: [deep(220, 0), deep(329.6, 0.13, -3), ding(440, 0.28), ding(554.4, 0.44, -1), ding(659.3, 0.62, -2)], through: AIR, fade: [0.001, 1] };
}

// The Last Act

{
  const organ = `${WIKI}/Carousel_Waltz.ogg`;
  // The same organ twice, a little apart, is an organ nobody has tuned this year. The field takes the top off.
  const FIELD = 'highpass=f=130,lowpass=f=1700:p=1,lowpass=f=2600,aecho=0.85:0.7:113|227|359:0.3|0.22|0.15';
  recipes['circus/waltz'] = {
    parts: [
      { from: organ, cut: [0.2, 92], rate: 0.84, wow: [0.007, 0.31] },
      { from: organ, cut: [0.2, 92], rate: 0.84, wow: [0.011, 0.23], at: 0.03, gain: -4 },
    ],
    through: FIELD, loud: -18, fade: [3, 4], kbps: 80,
  };
  recipes['circus/win-1'] = { parts: [{ from: organ, cut: [165.35, 175.85], fade: [0.12, 1.4] }], through: 'lowpass=f=7500', loud: -17, fade: [0.05, 1], kbps: 80 };
  // The steam goes out of it.
  recipes['circus/lose-1'] = { parts: [{ from: organ, cut: [11.2, 17.2], rate: [0.9, 0.24], fade: [0.05, 2.6] }], through: 'lowpass=f=3200,aecho=0.85:0.7:113|227|359:0.3|0.22|0.15', loud: -18, fade: [0.03, 1.2], kbps: 80 };
  recipes['circus/act2-1'] = {
    parts: [
      { from: `${RPG}/cloth2.ogg`, rate: 0.42, gain: 2 },
      { from: `${RPG}/cloth4.ogg`, rate: 0.38, at: 0.4, gain: 2 },
      ...Array.from({ length: 30 }, (_, i): Part => ({ from: `${WIKI}/Dull_thud.ogg`, rate: 1.7 + (i % 3) * 0.06, at: 0.55 + i * 0.042, gain: -26 + i * 0.6 })),
      { from: organ, cut: [172.9, 175.6], at: 1.85, gain: -5, fade: [0.02, 1.2] },
      { from: `${WIKI}/Dull_thud.ogg`, rate: 0.8, at: 1.85, gain: -3 },
    ],
    through: 'aecho=0.9:0.8:71|137|211:0.28|0.2|0.13',
  };
}
recipes['circus/night'] = {
  parts: [
    { from: `${WIKI}/Country_night_noise.ogg`, cut: [8, 33.5], through: 'highpass=f=160,lowpass=f=5000' },
    { from: `${OGA}/wind1/wind3.wav`, cut: [5, 30.5], gain: 5, through: 'lowpass=f=900' },
  ],
  loud: -18, fade: [0.05, 0.05],
};
takes('circus/barks', [
  { parts: [['Dog Bark 2', 0], ['Dog Bark 3', 0.34], ['Dog Bark 2', 0.95]].map(([file, at]) => ({ from: `${OGA}/dog-sounds/dog.7z.d/Dog/${file}.wav`, at: Number(at), rate: 1.12 })) },
  { parts: [['Dog Bark', 0], ['Dog Bark 2', 0.45]].map(([file, at]) => ({ from: `${OGA}/dog-sounds/dog.7z.d/Dog/${file}.wav`, at: Number(at), rate: 1.08 })) },
  { parts: [['Dog Bark 3', 0], ['Dog Bark 3', 0.24], ['Dog Bark', 0.6]].map(([file, at], i) => ({ from: `${OGA}/dog-sounds/dog.7z.d/Dog/${file}.wav`, at: Number(at), rate: 1.05 + i * 0.05 })) },
]);
takes('common/bell', [
  // The constable's handbell: a school bell from the end of a rope, let down to brass that a hand can hold.
  { from: `${WIKI}/Old_school_bell_5.ogg`, cut: [0.27, 3.7], rate: 0.72, through: 'highpass=f=500', fade: [0.001, 0.9] },
  { from: `${WIKI}/Old_school_bell_5.ogg`, cut: [2.77, 6.6], rate: 0.72, through: 'highpass=f=500', fade: [0.001, 0.9] },
]);
takes('circus/whistle', [
  { parts: [{ from: `${OGA}/steam-whistle/steamwhistle_0.wav`, rate: 0.6, fade: [0.12, 0.5] }], through: 'lowpass=f=1500,aecho=0.9:0.8:210|430|690:0.35|0.25|0.16', fade: [0.05, 1] },
  { parts: [{ from: `${OGA}/steam-whistle/steam_whistle.wav`, cut: [0.03, 0.9], rate: 0.55, fade: [0.12, 0.4] }, { from: `${OGA}/steam-whistle/steam_whistle.wav`, rate: 0.55, at: 1.9, fade: [0.12, 0.6] }], through: 'lowpass=f=1500,aecho=0.9:0.8:210|430|690:0.35|0.25|0.16', fade: [0.05, 1] },
]);
takes('circus/whoosh', [1, 3].map((n) => ({ from: `${OGA}/steam-release-sounds/steam_hisses.zip.d/steam hisses - Marker #${n}.wav`, rate: [0.8, 0.45], fade: [0.03, 0.8] })));
takes('circus/canvas-flap', [[1, 2, 4], [3, 1, 2], [4, 3, 1]].map((cloths, i) => ({
  parts: cloths.map((n, j): Part => ({ from: `${RPG}/cloth${n}.ogg`, rate: 0.36 + j * 0.05, at: j * (0.3 + i * 0.07), gain: -j * 2 })),
  through: 'lowpass=f=1800,bass=g=4:f=130',
})));
takes('circus/parrot', [
  { from: `${WIKI}/Parrots_perroquets.ogg`, cut: [25.3, 26.5], fade: [0.01, 0.15], through: 'highpass=f=250' },
  { from: `${WIKI}/Parrots_perroquets.ogg`, cut: [59.85, 61.45], fade: [0.01, 0.15], through: 'highpass=f=250' },
  { from: `${WIKI}/Parrots_perroquets.ogg`, cut: [15.8, 17.05], fade: [0.01, 0.15], through: 'highpass=f=250' },
  { parts: [[4.5, 5.35], [85.35, 86.2]].map((cut, i) => ({ from: `${WIKI}/Parrots_perroquets.ogg`, cut: cut as [number, number], at: i * 1.05, fade: [0.01, 0.15] })), through: 'highpass=f=250' },
]);

// Ward Nine

recipes['ward/dread'] = { parts: [{ from: `${RAW}/opengameart/lost_2.ogg`, cut: [0, 134.5] }], loud: -18, fade: [3, 4] };
recipes['ward/room'] = {
  parts: [
    { from: `${OGA}/general-household-sound-effects/airconditioner02demo.mp3`, cut: [1.5, 28], rate: 0.82, through: 'lowpass=f=420' },
    { from: `${OGA}/wind1/wind5.wav`, cut: [3, 35], gain: 1, through: 'bandpass=f=420:w=300' },
  ],
  loud: -18, fade: [0.05, 0.05], kbps: 48,
};
recipes['ward/fire'] = {
  parts: [
    { from: `${WIKI}/Dry_grass_burning_in_open_fireplace.ogg`, cut: [0.3, 25.2] },
    { from: `${WIKI}/Earthquake.ogg`, cut: [10, 34.9], gain: -14, through: 'lowpass=f=170' },
  ],
  loud: -18, fade: [0.05, 0.05],
};
takes('ward/crackle', [
  { from: `${OGA}/fire-crackling/fire-1.wav`, cut: [0, 1.4], fade: [0.005, 0.3] },
  { from: `${OGA}/fire-crackling/fire-1.wav`, cut: [1.4, 2.85], fade: [0.005, 0.3] },
  { from: `${WIKI}/Dry_grass_burning_in_open_fireplace.ogg`, cut: [6, 7.4], fade: [0.005, 0.3] },
  { from: `${WIKI}/Dry_grass_burning_in_open_fireplace.ogg`, cut: [15, 16.5], fade: [0.005, 0.3] },
]);
takes('ward/chime', [
  {
    // A brass bell of 15 cm at a quarter of its speed is the gong of a tall clock.
    parts: [0, 1.5].flatMap((at): Part[] => [
      { from: `${WIKI}/Striking_a_bell_15cm_large.ogg`, cut: [0.665, 1.55], rate: 0.23, at, fade: [0.001, 2.8] },
      { from: `${WIKI}/Dull_thud.ogg`, rate: 2, at, gain: -20 },
    ]),
    fade: [0.001, 1.5],
  },
]);
takes('ward/firebell', [{ from: `${OGA}/doorbell-ring/doorbell-old-tring.ogg`, cut: [0.06, 2.5], rate: 0.68, fade: [0.002, 0.5] }]);
takes('ward/ring', [
  { parts: [0, 0.95].map((at) => ({ from: `${OGA}/doorbell-ring/doorbell-old-tring.ogg`, cut: [0.06, 0.74], rate: 0.9, at, fade: [0.002, 0.22] })) },
]);
takes('ward/patrol-step', [['L1', 1], ['R1', 0.94], ['L2', 1.05], ['R3', 0.97]].map(([foot, rate]) => ({
  parts: [
    { from: `${STEPS}/Fantozzi-Stone${foot}.flac`, rate: 0.6 * Number(rate) },
    { from: `${WIKI}/Dull_thud.ogg`, rate: 0.85 * Number(rate), gain: -3 },
    { from: `${METAL}/metal_spring_02.ogg`, rate: 0.7, at: 0.16, gain: -22 },
  ],
})));
takes('ward/footsteps', [0, 1].map((turn) => ({
  parts: Array.from({ length: 7 }, (_, i): Part[] => [
    { from: `${STEPS}/Fantozzi-Stone${['L1', 'R1', 'L2', 'R2', 'L3', 'R3', 'L1'][i]}.flac`, rate: 0.6 + turn * 0.04, at: i * (0.56 + turn * 0.1), gain: -i * turn },
    { from: `${WIKI}/Dull_thud.ogg`, rate: 0.8, at: i * (0.56 + turn * 0.1), gain: -6 - i * turn },
  ]).flat(),
  through: `lowpass=f=1100,${HALL}`,
})));
{
  const roll = dice(7);
  takes('ward/whisper', [15, 11, 18].map((syllables) => {
    let at = 0;
    return {
      parts: Array.from({ length: syllables }, (): Part => {
        const part = { from: `${VOICE}/whisper_${1 + Math.floor(roll(0, 3.99))}.ogg`, rate: roll(0.68, 0.98), at, gain: roll(-7, 0), fade: [0.06, 0.12] as [number, number] };
        at += roll(0.11, 0.21) + (roll(0, 1) < 0.18 ? 0.28 : 0);
        return part;
      }),
      through: `highpass=f=500,${HALL}`,
    };
  }));
  // A cylinder: a man's voice through a horn, all of the tune of speech and none of the words.
  takes('ward/recording', [1, 2].map(() => {
    let at = 0.5;
    const speech = Array.from({ length: 26 }, (): Part => {
      const part = { from: `${VOICE}/male_${roll(0, 1) < 0.6 ? 'deep' : 'standard'}_${1 + Math.floor(roll(0, 3.99))}.ogg`, rate: roll(0.74, 0.92), at, gain: roll(-6, 0), fade: [0.02, 0.06] as [number, number], through: 'highpass=f=420,lowpass=f=1900' };
      at += roll(0.13, 0.22) + (roll(0, 1) < 0.15 ? 0.35 : 0);
      return part;
    });
    const crackle: Part = { from: `${WIKI}/Plattenknistern_record.ogg`, cut: [2, 8], gain: -4, fade: [0.05, 0.5] };
    return { parts: [...speech, crackle], through: 'highpass=f=250,lowpass=f=4200' };
  }));
}
takes('common/gasp', [
  { parts: [{ from: `${WIKI}/Four_sighs.ogg`, cut: [13.35, 14.15], backwards: true, rate: 1.1, fade: [0.05, 0.03] }, { from: `${WIKI}/Four_sighs.ogg`, cut: [7.55, 8.15], at: 0.95, gain: -8, fade: [0.02, 0.2] }] },
  { parts: [{ from: `${WIKI}/Four_sighs.ogg`, cut: [1.2, 1.85], backwards: true, fade: [0.05, 0.03] }, { from: `${WIKI}/Four_sighs.ogg`, cut: [19.25, 19.65], at: 0.9, gain: -8, fade: [0.02, 0.2] }] },
]);
takes('ward/sob', [[4.45, 6.85], [9.85, 13.1], [13.6, 16.3]].map((cut) => ({ parts: [{ from: `${WIKI}/Cry_of_woman.ogg`, cut: cut as [number, number], fade: [0.03, 0.3] }], through: `lowpass=f=3500,${HALL}` })));
takes('ward/scratch', [[0.8, 1, 0.9, 0.85], [1.05, 0.9, 1.1]].map((rates, i) => ({
  parts: rates.map((rate, j): Part => ({ from: `${OGA}/nhfea-sound/sound.zip.d/sound/as_g_scratch.wav`, cut: [0.02, 0.45 + (j % 2) * 0.2], rate, at: j * (0.62 + i * 0.12), gain: -(j % 3) * 2, fade: [0.01, 0.08] })),
  through: 'highpass=f=300',
})));
takes('common/heartbeat', [{ from: `${OGA}/heartbeat-sounds/heartbeat_slow_0.wav`, cut: [0, 0.6], through: 'lowpass=f=300' }]);
takes('ward/drip', [[1.13, 1.5], [1.49, 2.0], [2.26, 2.68], [4.63, 5], [5.54, 5.95], [8.3, 8.85]].map((cut) => ({ from: `${OGA}/dripping-water-loop/atmosbasement.mp3_.flac`, cut: cut as [number, number], fade: [0.002, 0.12] })));
takes('ward/pipes', [['10', [0, 0.22, 0.45]], ['05', [0, 0.2]], ['04', [0, 0.19, 0.4, 0.98]]].map(([file, beats]) => ({
  parts: (beats as number[]).map((at, i): Part => ({ from: `${SFX}/metal_${file}.ogg`, rate: 0.52, at, gain: -(i % 2) * 3 })),
  through: `lowpass=f=1100,${HALL}`,
})));
takes('ward/far-door', [
  { parts: [{ from: `${SFX}/door_01.ogg`, rate: 0.75, fade: [0.05, 0.2] }, { from: `${SFX}/slam_02.ogg`, rate: 0.5, at: 2.9, gain: 1 }], through: `lowpass=f=900,${HALL}` },
  { parts: [{ from: `${SFX}/door_02.ogg`, cut: [0, 1.9], rate: 0.7, fade: [0.05, 0.2] }, { from: `${SFX}/door_close_04.ogg`, rate: 0.5, at: 2.5, gain: 1 }], through: `lowpass=f=900,${HALL}` },
  { parts: [{ from: `${METAL}/metal_slam_01.ogg`, rate: 0.42 }, { from: `${SFX}/slam_03.ogg`, rate: 0.45, at: 0.02 }], through: `lowpass=f=700,${HALL}` },
]);
{
  const gong = `${WIKI}/Gong_or_bell_vibrant.ogg`;
  recipes['common/power-1'] = {
    parts: [
      { from: `${OGA}/sfx-circuit-breaker/Circuit Breaker.zip.d/switch on.wav`, cut: [0.46, 0.9], rate: 0.6 },
      { from: `${SFX}/metal_03.ogg`, rate: 0.6 },
      { from: `${OGA}/steam-boiler-sound-loop/generator_loop.wav`, cut: [2, 4.4], rate: [0.3, 1], at: 0.15, gain: -7, fade: [0.8, 1.1] },
      { from: `${OGA}/electric-buzz/buzz.ogg`, at: 0.5, rate: 0.7, gain: -13, fade: [0.02, 0.4] },
      { from: `${OGA}/electric-buzz/buzz.ogg`, at: 1.6, rate: 0.55, gain: -15, fade: [0.3, 1] },
    ],
  };
  takes('ward/boom', [
    {
      parts: [
        { from: `${OGA}/platformer-sounds-terminal-interaction-door-shots-bang-and-footsteps/yd-Sounds.zip.d/yd-Sounds/explode.ogg`, rate: 0.42 },
        { from: `${WIKI}/Dull_thud.ogg`, rate: 0.5, gain: 2 },
        { from: `${WIKI}/Earthquake.ogg`, cut: [12, 15.2], at: 0.1, gain: -5, fade: [0.1, 2] },
        ...['01', '03', '05', '02'].map((n, i): Part => ({ from: `${METAL}/wood_falling_${n}.ogg`, rate: 0.7, at: 0.45 + i * 0.33, gain: -10 - i * 2 })),
      ],
      through: HALL,
    },
  ]);
  takes('ward/haunt', [0, 1].map((i) => ({
    parts: [
      { from: gong, cut: [0.25, 3.4], rate: 0.55 - i * 0.05, fade: [0.002, 2.5] },
      { from: `${WIKI}/Dull_thud.ogg`, rate: 0.5, gain: -1 },
      { from: `${OGA}/scrapes/scrapes.zip.d/scrape-${5 + i * 2}.wav`, rate: [0.7, 0.32], at: 0.03, gain: -7, fade: [0.02, 1.2] },
      { from: `${OGA}/iron-door/iron_door.ogg`, rate: 0.3, backwards: true, at: 0.1, gain: -8, fade: [0.4, 0.6] },
    ],
    through: HALL,
  })));
  // A gong with its end first: it swells and is gone.
  takes('ward/chill', [0.95, 1.2].map((rate) => ({
    parts: [
      { from: gong, cut: [0.35, 3], rate, backwards: true, fade: [1.4, 0.25] },
      { from: `${WIKI}/Striking_a_bell_15cm_large.ogg`, cut: [0.4, 2.4], rate: rate * 0.45, backwards: true, gain: -16, fade: [2, 0.8] },
      { from: `${OGA}/wind1/wind2.wav`, cut: [10, 13.2], gain: 6, fade: [1.2, 1.2] },
    ],
    through: HALL,
  })));
  const lullaby = `${WIKI}/Lullaby_wound_up_clock_guten_abend_gute_nacht.ogg`;
  recipes['ward/agnes-1'] = { parts: [{ from: lullaby, cut: [1.36, 5.6], rate: 0.88, wow: [0.004, 0.7], fade: [0.005, 1.2] }], through: 'highpass=f=250,lowpass=f=5000,aecho=0.9:0.8:97|181|293:0.3|0.22|0.14', fade: [0.002, 0.8] };
  recipes['ward/win-1'] = { parts: [{ from: lullaby, cut: [9.9, 19.4], fade: [0.005, 1.5] }], through: 'highpass=f=250,lowpass=f=7000,aecho=0.9:0.8:97|181|293:0.25|0.18|0.12', loud: -20, fade: [0.002, 1.2], kbps: 80 };
  // The spring runs down.
  recipes['ward/lose-1'] = {
    parts: [
      { from: lullaby, cut: [1.36, 5.2], rate: [0.72, 0.2], fade: [0.005, 2] },
      { from: gong, cut: [0.25, 5], rate: 0.5, gain: -5, fade: [0.3, 5] },
    ],
    through: 'lowpass=f=3500,aecho=0.9:0.8:97|181|293:0.35|0.27|0.18', loud: -19, fade: [0.002, 1.5], kbps: 80,
  };
}

const wanted = process.argv.slice(2);
const names = Object.keys(recipes).filter((name) => !wanted.length || wanted.some((w) => name.includes(w)));
let failed = false;
for (const name of names) {
  try {
    console.log(make(name, recipes[name]!));
  } catch (error) {
    failed = true;
    console.error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
if (failed) process.exitCode = 1;
