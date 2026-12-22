import type { Hiss, Kit, Tone } from '../sounds.ts';

/** Makes sound out of oscillators and noise, for what has no recording and until a recording is there. */
export type Desk = { context: BaseAudioContext; noise: AudioBuffer };

export function whiteNoise(context: BaseAudioContext): AudioBuffer {
  const noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

function shape({ context }: Desk, gain: number, at: number, length: number, attack: number): GainNode {
  const amp = context.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + Math.min(attack, length * 0.6));
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  return amp;
}

export function tone(e: Desk, out: AudioNode, { freq, to, length, gain = 0.2, type = 'sine', delay = 0, attack = 0.02, wobble }: Tone): void {
  const at = e.context.currentTime + delay;
  const osc = e.context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + length);
  if (wobble) {
    const lfo = e.context.createOscillator();
    const depth = e.context.createGain();
    lfo.frequency.value = wobble;
    depth.gain.value = freq * 0.012;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(at);
    lfo.stop(at + length);
  }
  osc.connect(shape(e, gain, at, length, attack)).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

function hiss(e: Desk, out: AudioNode, { freq, to, length, gain, q = 1, delay = 0, attack = 0.005, type = 'bandpass' }: Hiss): void {
  const at = e.context.currentTime + delay;
  const source = e.context.createBufferSource();
  source.buffer = e.noise;
  source.loop = true;
  const filter = e.context.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, at);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, at + length);
  filter.Q.value = q;
  // A narrow band lets less noise through, so make up for it.
  source.connect(filter).connect(shape(e, gain * Math.sqrt(1 + q), at, length, attack)).connect(out);
  source.start(at, Math.random() * 2.5);
  source.stop(at + length + 0.02);
}

/** C major with neither F nor B, so that any order of keys makes a tune. */
const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26];

/** A pipe of the steam organ: a reedy chord of octaves, a chuff of steam, never quite in tune. */
export function pipe(e: Desk, out: AudioNode, index: number, delay = 0, gain = 1): void {
  const freq = SCALE[((index % SCALE.length) + SCALE.length) % SCALE.length]!;
  const length = 0.62;
  for (const [ratio, amount, type] of [[1, 0.17, 'triangle'], [1.006, 0.09, 'triangle'], [2.003, 0.07, 'sine'], [3, 0.03, 'sine'], [4.01, 0.018, 'sine']] as const) {
    tone(e, out, { freq: freq * ratio * 0.985, to: freq * ratio, length, gain: amount * gain, type, delay, attack: 0.035, wobble: 6 });
  }
  hiss(e, out, { freq: freq * 4, length: 0.1, gain: 0.09 * gain, q: 1, delay, attack: 0.01 });
  hiss(e, out, { freq: freq * 2, length, gain: 0.018 * gain, q: 5, delay, attack: 0.06 });
}

export const kitFor = (desk: Desk, out: AudioNode): Kit => ({
  tone: (t) => tone(desk, out, t),
  hiss: (h) => hiss(desk, out, h),
  note: (index, delay, gain) => pipe(desk, out, index, delay, gain),
});
