import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { CARDS, SHOTS } from './shots.ts';
import { CUES } from './title.ts';

const FPS = 30;
const [W, H] = [1280, 720];
const OUT = 'docs/media';

/**
 * The film in order: a shot, a panel that is slowly moved closer, or black. `card` is written over it from `from` to `to`.
 * The window of a panel is given in the pixels of a 1280 wide page: its left, top and width at the start and at the end.
 */
type Cut = {
  shot?: string;
  panel?: { from: [number, number, number]; to: [number, number, number]; then?: { name: string; at: number } };
  seconds?: number;
  card?: string;
  over?: string;
  fadeIn?: number;
  fadeOut?: number;
};
const CUTS: Record<string, Cut> = {
  dark: { seconds: 0.7 },
  ring: { shot: 'ring', card: 't-ring', fadeIn: 0.9 },
  pip: { shot: 'pip', card: 't-pip' },
  friends: { shot: 'friends', card: 't-friends' },
  wire: { shot: 'wire', card: 't-search' },
  caravan: { shot: 'caravan' },
  board: { shot: 'board', seconds: 4, panel: { from: [20, 78, 800], to: [130, 95, 700], then: { name: 'board-tied', at: 1.5 } }, card: 't-board' },
  clock: { shot: 'clock', seconds: 2.8, panel: { from: [200, 100, 880], to: [260, 118, 760] }, card: 't-clock' },
  out: { seconds: 1.7 },
  fire: { shot: 'fire', card: 't-fire', fadeIn: 0.8 },
  corridor: { shot: 'corridor', card: 't-corridor', fadeIn: 0.3 },
  agnes: { shot: 'agnes', card: 't-agnes' },
  mortuary: { shot: 'mortuary' },
  chair: { shot: 'chair' },
  round: { shot: 'round', card: 't-round', over: 'hud', fadeIn: 0.4 },
  // Gone while his face still fills the picture.
  harrow: { shot: 'harrow', seconds: 1.2 },
  black: { seconds: 1.2 },
  title: { shot: 'title', seconds: CUES.end },
};

const lengthOf = (cut: Cut) => Math.round((cut.seconds ?? SHOTS.find((s) => s.name === cut.shot)!.seconds) * FPS) / FPS;
const run = (args: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });

/** When each cut begins, and `end`. */
function times(): Record<string, number> {
  let now = 0;
  const at: Record<string, number> = {};
  for (const [name, cut] of Object.entries(CUTS)) {
    at[name] = now;
    now += lengthOf(cut);
  }
  return { ...at, end: now };
}

/** One cut at a time, and joined at the end: all of them in one go would take several gigabytes of memory. */
function picture(dir: string, out: string): void {
  mkdirSync(`${dir}/cuts`, { recursive: true });
  const files = Object.entries(CUTS).map(([name, cut]) => {
    const file = `${name}.mkv`;
    render(dir, name, cut, `${dir}/cuts/${file}`);
    return file;
  });
  writeFileSync(`${dir}/cuts/list.txt`, files.map((f) => `file '${f}'`).join('\n'));
  run(['-f', 'concat', '-i', `${dir}/cuts/list.txt`, '-c', 'copy', out]);
}

function render(dir: string, name: string, cut: Cut, out: string): void {
  const inputs: string[] = [];
  const graph: string[] = [];
  let count = 0;
  const input = (...args: string[]) => (inputs.push(...args), count++);
  const seconds = lengthOf(cut);
  const frames = Math.round(seconds * FPS);
  let last = 'v';
  const then = (filter: string) => {
    graph.push(`[${last}]${filter}[${last}x]`);
    last += 'x';
  };
  if (cut.panel) {
    const { from, to, then: next } = cut.panel;
    const go = (a: number, b: number) => `(${a}+(${b - a})*on/${frames})`;
    // The page was photographed at twice its size. Doubled again, the slow move does not tremble.
    const move = `scale=${W * 4}:-1:flags=bicubic,zoompan=z='${W}/${go(from[2], to[2])}':x='4*${go(from[0], to[0])}':y='4*${go(from[1], to[1])}':d=${frames}:s=${W}x${H}:fps=${FPS}`;
    const photo = (file: string) => input('-i', `${dir}/${file}.png`);
    graph.push(`[${photo(cut.shot!)}]${move}[v]`);
    if (next) {
      graph.push(`[${photo(next.name)}]${move},format=rgba,fade=in:st=${next.at}:d=0.25:alpha=1[next]`, `[v][next]overlay=format=auto[vx]`);
      last = 'vx';
    }
  } else if (cut.shot) graph.push(`[${input('-i', `${dir}/${cut.shot}.mp4`)}]scale=out_range=tv,format=yuv420p[v]`);
  else graph.push(`color=black:s=${W}x${H}:r=${FPS}:d=${seconds}[v]`);
  for (const [i, [file, from, to]] of ([[cut.over, 1.4, seconds], [cut.card, name === 'ring' ? 1 : 0.35, seconds - 0.25]] as const).entries()) {
    if (!file) continue;
    const still = input('-loop', '1', '-framerate', String(FPS), '-t', String(seconds), '-i', `${dir}/${file}.png`);
    graph.push(`[${still}]scale=${W}:${H},format=rgba,fade=in:st=${from}:d=0.35:alpha=1,fade=out:st=${to - 0.25}:d=0.25:alpha=1[o${i}]`, `[${last}][o${i}]overlay=format=auto[${last}x]`);
    last += 'x';
  }
  if (cut.fadeIn) then(`fade=in:st=0:d=${cut.fadeIn}`);
  if (cut.fadeOut) then(`fade=out:st=${seconds - cut.fadeOut}:d=${cut.fadeOut}`);
  // The same kind of colour in every part, or black turns grey where two of them meet.
  then('scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709,setsar=1');
  run(['-filter_threads', '2', ...inputs, '-filter_complex', graph.join(';'), '-map', `[${last}]`, '-frames:v', String(frames), '-r', String(FPS), '-c:v', 'libx264', '-threads', '2', '-preset', 'veryfast', '-crf', '14', out]);
}

/** Everything heard is from the game: public/sounds. */
function sound(out: string): void {
  const at = times();
  type Cue = { file: string; at: number; gain: number; from?: number; until?: number; fadeIn?: number; fadeOut?: number; loop?: boolean };
  const cues: Cue[] = [
    { file: 'circus/waltz', at: 0.3, gain: 0.75, until: at.out! + 0.05, fadeIn: 0.8, fadeOut: 0.12 },
    { file: 'circus/night', at: 0, gain: 0.25, until: at.out! },
    { file: 'common/creak-2', at: at.wire! + 0.5, gain: 0.7 },
    { file: 'common/creak-1', at: at.wire! + 2.2, gain: 0.6 },
    { file: 'common/drawer-1', at: at.caravan! + 0.5, gain: 0.7 },
    { file: 'common/page-2', at: at.board! + 0.2, gain: 0.9 },
    { file: 'common/insight-1', at: at.board! + 1.5, gain: 1.4 },
    ...[0.3, 0.9, 1.5, 2.1].map((t, i) => ({ file: `common/tick-${(i % 3) + 1}`, at: at.clock! + t, gain: 1.6 })),
    { file: 'common/refused-1', at: at.clock! + 2.2, gain: 1.1 },
    // The lights go out.
    { file: 'common/lever-1', at: at.out! - 0.03, gain: 1.5 },
    { file: 'common/power-1', at: at.out!, gain: 0.9, until: at.out! + 1.6, fadeOut: 1 },
    { file: 'ward/room', at: at.out! + 0.9, gain: 0.35, until: at.black!, fadeIn: 1 },
    { file: 'ward/fire', at: at.fire!, gain: 0.8, until: at.corridor! + 0.6, fadeIn: 0.7, fadeOut: 0.8 },
    { file: 'ward/dread', at: at.fire! + 1, gain: 0.8, until: at.black!, fadeIn: 2, fadeOut: 0.04 },
    { file: 'ward/chill-1', at: at.corridor! + 0.2, gain: 0.8 },
    { file: 'ward/whisper-1', at: at.agnes! + 0.4, gain: 1 },
    { file: 'ward/far-door-3', at: at.mortuary! + 0.1, gain: 1 },
    { file: 'ward/crackle-1', at: at.chair! + 0.2, gain: 1.2 },
    { file: 'common/bell-1', at: at.round! + 0.1, gain: 1.6 },
    // A step for every 72 centimetres of his walk.
    ...Array.from({ length: 10 }, (_, i) => ({ file: `ward/patrol-step-${(i % 4) + 1}`, at: at.round! + 0.5 + i * 0.63, gain: 0.5 + i * 0.12 })),
    ...[1.6, 2.6, 3.5, 4.25, 4.9, 5.45, 5.95, 6.35].map((t) => ({ file: 'common/heartbeat-1', at: at.round! + t, gain: 1.4 })),
    { file: 'ward/haunt-1', at: at.harrow! - 0.2, gain: 1.4, until: at.black! + 0.1, fadeOut: 0.1 },
    { file: 'ward/boom-1', at: at.black!, gain: 1.4 },
    // The name: bulbs, string, four blows of a typewriter, and then the lights fail.
    ...CUES.letters.map((t, i) => ({ file: `common/switch-${(i % 3) + 1}`, at: at.title! + t, gain: 1.5 })),
    { file: 'circus/act2-1', at: at.title! + CUES.letters[0], gain: 1, until: at.title! + 3.3, fadeOut: 0.9 },
    { file: 'circus/whoosh-1', at: at.title! + CUES.string - 0.1, gain: 0.8 },
    { file: 'common/insight-1', at: at.title! + CUES.string + 0.14, gain: 1.4 },
    ...CUES.keys.flatMap((t, i) => [
      { file: `common/thump-${(i % 3) + 1}`, at: at.title! + t, gain: 1.6 },
      { file: 'common/lever-3', at: at.title! + t, gain: 1.1 },
    ]),
    { file: 'ward/agnes-1', at: at.title! + CUES.line - 0.1, gain: 0.9, until: at.title! + CUES.snap, fadeIn: 0.3, fadeOut: 0.03 },
    { file: 'common/clang-2', at: at.title! + CUES.snap, gain: 1.1 },
    { file: 'ward/crackle-2', at: at.title! + CUES.snap, gain: 1.6 },
    { file: 'common/power-1', at: at.title! + CUES.snap, gain: 1, until: at.title! + CUES.slam },
    { file: 'ward/whisper-2', at: at.title! + CUES.eyes, gain: 1.2, until: at.title! + CUES.slam },
    { file: 'ward/haunt-2', at: at.title! + CUES.eyes - 0.1, gain: 1.2, until: at.title! + CUES.slam, fadeIn: 0.4 },
    ...[0.05, 0.55, 1].map((t) => ({ file: 'common/heartbeat-1', at: at.title! + CUES.eyes + t, gain: 1.6 })),
    { file: 'ward/boom-1', at: at.title! + CUES.slam, gain: 1.6, until: at.end!, fadeOut: 0.3 },
    { file: 'common/clang-1', at: at.title! + CUES.slam, gain: 1.4 },
  ];
  const inputs = cues.flatMap((c) => ['-i', `public/sounds/${c.file}.mp3`]);
  const graph = cues.map((c, i) => {
    const length = c.until === undefined ? undefined : c.until - c.at;
    return `[${i}]aformat=sample_rates=48000:channel_layouts=stereo${length ? `,atrim=duration=${length}` : ''}${c.fadeIn ? `,afade=in:d=${c.fadeIn}` : ''}${length && c.fadeOut ? `,afade=out:st=${length - c.fadeOut}:d=${c.fadeOut}` : ''},volume=${c.gain},adelay=${Math.round(c.at * 1000)}:all=1[a${i}]`;
  });
  graph.push(`${cues.map((_, i) => `[a${i}]`).join('')}amix=inputs=${cues.length}:normalize=0:duration=longest,atrim=duration=${at.end},apad=whole_dur=${at.end},alimiter=limit=0.8[mix]`);
  run([...inputs, '-filter_complex', graph.join(';'), '-map', '[mix]', out]);
}

/** The sign as the heading of the README. It begins with everything lit, because the first picture is all that some people see. */
export function heading(dir: string): void {
  const lit = CUES.small + 0.4;
  run(['-i', `${dir}/title.mp4`, '-filter_complex', `[0]split[a][b];[a]trim=${lit}:${CUES.slam + 0.25},setpts=PTS-STARTPTS[late];[b]trim=0.1:${lit},setpts=PTS-STARTPTS[early];[late][early]concat=n=2,scale=out_range=tv,fps=12,scale=820:-1:flags=lanczos`, '-an', '-c:v', 'libwebp_anim', '-quality', '66', '-compression_level', '6', '-loop', '0', `${OUT}/title.webp`]);
}

/** A short silent loop for the README, because GitHub does not play videos that are files of the repository: a little of every shot worth seeing. */
export function loop(dir: string): void {
  // The parts differ in small print about their colours. Without the first option the filters start over at each, and lose pictures.
  const at = times();
  const bits = ([['ring', 1.2, 1.6], ['friends', 1, 1.5], ['board', 1.1, 1.6], ['corridor', 1, 1.2], ['agnes', 1.2, 1.5], ['round', 2.4, 2], ['harrow', 0.1, 1.05]] as const).map(([name, from, seconds]) => `between(t,${at[name]! + from},${at[name]! + from + seconds})`);
  run(['-reinit_filter', '0', '-i', `${dir}/film.mkv`, '-vf', `select='${bits.join('+')}',setpts=N/${FPS}/TB,fps=12,scale=720:-1:flags=lanczos`, '-an', '-c:v', 'libwebp_anim', '-quality', '58', '-compression_level', '6', '-loop', '0', `${OUT}/trailer.webp`]);
}

export async function assemble(dir: string): Promise<void> {
  const missing = ['title.mp4', ...SHOTS.map((s) => `${s.name}.mp4`), ...CARDS.map((c) => `${c.name}.png`)].filter((f) => !readdirSync(dir).includes(f));
  if (missing.length) return console.log(`Not cut yet, still to film: ${missing.join(', ')}`);
  mkdirSync(OUT, { recursive: true });
  picture(dir, `${dir}/film.mkv`);
  sound(`${dir}/film.wav`);
  // Below 10 MB, the most that GitHub takes for a video dropped into its editor.
  run(['-i', `${dir}/film.mkv`, '-i', `${dir}/film.wav`, '-c:v', 'libx264', '-threads', '2', '-vf', 'hqdn3d=1.5:1.5:4:4', '-preset', 'medium', '-crf', '26', '-maxrate', '1550k', '-bufsize', '3100k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=14', '-movflags', '+faststart', `${OUT}/trailer.mp4`]);
  loop(dir);
  heading(dir);
  for (const [name, shot, second] of [['the-last-act', 'ring', 1], ['ward-nine', 'agnes', 1.6]] as const) run(['-ss', String(second), '-i', `${dir}/${shot}.mp4`, '-frames:v', '1', '-vf', 'scale=960:-1:flags=lanczos', '-quality', '82', `${OUT}/${name}.webp`]);
  for (const file of readdirSync(OUT)) console.log(`${OUT}/${file}  ${(statSync(`${OUT}/${file}`).size / 1e6).toFixed(2)} MB`);
  console.log(`${times().end!.toFixed(1)} seconds`);
}
