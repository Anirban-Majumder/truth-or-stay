import type { Vec3 } from './shared/layout.ts';
import type { StoryId } from './shared/protocol.ts';
import { effects, type Hiss, type Kit, type Tone } from './sounds.ts';

/** All sound is made here from oscillators and noise, so there is nothing to download. */
type Engine = {
  context: AudioContext;
  /** Everything ends here: the volume, then a limiter. */
  master: GainNode;
  /** The room's echo. */
  wet: GainNode;
  room: ConvolverNode;
  noise: AudioBuffer;
};

let engine: Engine | null = null;
let muted = localStorage.getItem('mr:muted') === '1';
let volume = clamp(Number(localStorage.getItem('mr:volume') ?? 0.7));
let wanted: StoryId | null = null;
let tension = 0;
let night = false;
let ambience: Ambience | null = null;

function clamp(n: number): number {
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.7;
}

const level = (): number => (muted ? 0 : volume * volume * 1.2);

/** A decaying hiss, which is what an echo is. A ward is long and bare, a tent soft and short. */
function echo(context: AudioContext, seconds: number, dull: number): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const k = 1 - dull * (0.4 + 0.6 * t);
      last += ((Math.random() * 2 - 1) * (1 - t) ** 3 - last) * k;
      data[i] = last;
    }
  }
  return buffer;
}

/** Browsers only allow sound after a click or key press. Call from one. */
export function unlockAudio(): void {
  if (!engine) {
    const context = new AudioContext({ latencyHint: 'interactive' });
    const master = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    master.gain.value = level();
    master.connect(limiter).connect(context.destination);
    const wet = context.createGain();
    const room = context.createConvolver();
    room.buffer = echo(context, 1.6, 0.6);
    wet.connect(room).connect(master);
    const noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    engine = { context, master, wet, room, noise };
    if (wanted) startAmbience(wanted);
  }
  void engine.context.resume();
}

function applyVolume(): void {
  if (engine) engine.master.gain.setTargetAtTime(level(), engine.context.currentTime, 0.03);
}

export function setVolume(value: number): void {
  volume = clamp(value);
  localStorage.setItem('mr:volume', String(volume));
  applyVolume();
}

export const getVolume = (): number => volume;

export function toggleMute(): boolean {
  muted = !muted;
  localStorage.setItem('mr:muted', muted ? '1' : '0');
  applyVolume();
  return muted;
}

export const isMuted = (): boolean => muted;

// Playing

function shape({ context }: Engine, gain: number, at: number, length: number, attack: number): GainNode {
  const amp = context.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + Math.min(attack, length * 0.6));
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  return amp;
}

function tone(e: Engine, out: AudioNode, { freq, to, length, gain = 0.2, type = 'sine', delay = 0, attack = 0.02, wobble }: Tone): void {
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

function hiss(e: Engine, out: AudioNode, { freq, to, length, gain, q = 1, delay = 0, attack = 0.005, type = 'bandpass' }: Hiss): void {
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
function pipe(e: Engine, out: AudioNode, index: number, delay = 0, gain = 1): void {
  const freq = SCALE[((index % SCALE.length) + SCALE.length) % SCALE.length]!;
  const length = 0.62;
  for (const [ratio, amount, type] of [[1, 0.17, 'triangle'], [1.006, 0.09, 'triangle'], [2.003, 0.07, 'sine'], [3, 0.03, 'sine'], [4.01, 0.018, 'sine']] as const) {
    tone(e, out, { freq: freq * ratio * 0.985, to: freq * ratio, length, gain: amount * gain, type, delay, attack: 0.035, wobble: 6 });
  }
  hiss(e, out, { freq: freq * 4, length: 0.1, gain: 0.09 * gain, q: 1, delay, attack: 0.01 });
  hiss(e, out, { freq: freq * 2, length, gain: 0.018 * gain, q: 5, delay, attack: 0.06 });
}

type Place = { at?: Vec3; gain?: number };

/** A place for one sound to come from, taken apart again once it has rung out. */
function outlet(e: Engine, { at, gain = 1 }: Place, echoes: number, seconds = 8): AudioNode {
  const amp = e.context.createGain();
  amp.gain.value = gain;
  let last: AudioNode = amp;
  if (at) {
    const panner = e.context.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1.6;
    panner.rolloffFactor = 1.1;
    [panner.positionX.value, panner.positionY.value, panner.positionZ.value] = at;
    last = amp.connect(panner);
  }
  last.connect(e.master);
  const send = e.context.createGain();
  send.gain.value = echoes;
  last.connect(send).connect(e.wet);
  setTimeout(() => {
    amp.disconnect();
    last.disconnect();
    send.disconnect();
  }, seconds * 1000);
  return amp;
}

const kitFor = (e: Engine, out: AudioNode): Kit => ({
  tone: (t) => tone(e, out, t),
  hiss: (h) => hiss(e, out, h),
  note: (index, delay, gain) => pipe(e, out, index, delay, gain),
});

/** Plays a sound by name, in the room when `at` is given. Names it does not know are ignored. */
export function sfx(name: string, options: Place = {}): void {
  if (!engine || engine.context.state !== 'running' || !Object.hasOwn(effects, name)) return;
  effects[name]!(kitFor(engine, outlet(engine, options, options.at ? 0.5 : 0.22)));
}

/** One key of the steam organ, 0 to 7. */
export function playNote(index: number, options: Place & { delay?: number } = {}): void {
  if (!engine) return;
  const delay = options.delay ?? 0;
  pipe(engine, outlet(engine, options, 0.45, delay + 3), index, delay);
}

/** Where the player's ears are, and which way they face. */
export function setListener(x: number, y: number, z: number, fx: number, fy: number, fz: number): void {
  if (!engine) return;
  const { listener, currentTime } = engine.context;
  if (!listener.positionX) {
    // Firefox still only has the old calls.
    listener.setPosition(x, y, z);
    listener.setOrientation(fx, fy, fz, 0, 1, 0);
    return;
  }
  const move = (param: AudioParam, value: number) => param.setTargetAtTime(value, currentTime, 0.02);
  move(listener.positionX, x);
  move(listener.positionY, y);
  move(listener.positionZ, z);
  move(listener.forwardX, fx);
  move(listener.forwardY, fy);
  move(listener.forwardZ, fz);
}

// Ambience

/** Runs `play` again and again, after a pause that `next` chooses each time. */
function every(next: () => number, play: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const again = () => {
    timer = setTimeout(() => {
      // Nobody hears a hidden tab, and its timers would pile up.
      if (engine?.context.state === 'running' && !document.hidden) play();
      again();
    }, next() * 1000);
  };
  again();
  return () => clearTimeout(timer);
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);

class Ambience {
  private e: Engine;
  private bus: GainNode;
  private stops: (() => void)[] = [];
  private drones: { amp: GainNode; calm: number; tense: number }[] = [];
  private fire = false;

  constructor(e: Engine, story: StoryId) {
    this.e = e;
    this.bus = e.context.createGain();
    this.bus.gain.setValueAtTime(0.0001, e.context.currentTime);
    this.bus.gain.linearRampToValueAtTime(1, e.context.currentTime + 4);
    this.bus.connect(e.master);
    if (story === 'circus') this.circus();
    else this.ward();
    this.retune();
  }

  /** An endless layer whose loudness follows the tension. */
  private layer(source: AudioScheduledSourceNode, through: BiquadFilterNode | null, calm: number, tense: number): GainNode {
    const amp = this.e.context.createGain();
    amp.gain.value = calm;
    (through ? source.connect(through) : source).connect(amp).connect(this.bus);
    source.start();
    this.drones.push({ amp, calm, tense });
    this.stops.push(() => source.stop());
    return amp;
  }

  private wind(freq: number, q: number, calm: number, tense: number, sway: number): void {
    const { context, noise } = this.e;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const lfo = context.createOscillator();
    const depth = context.createGain();
    lfo.frequency.value = sway;
    depth.gain.value = freq * 0.45;
    lfo.connect(depth).connect(filter.frequency);
    lfo.start();
    this.stops.push(() => lfo.stop());
    this.layer(source, filter, calm, tense);
  }

  private hum(freq: number, type: OscillatorType, cut: number, calm: number, tense: number): void {
    const { context } = this.e;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cut;
    this.layer(osc, filter, calm, tense);
  }

  /** Something off in the dark, from any side and mostly echo. */
  private far(name: string, gain: number): void {
    const { positionX, positionZ } = this.e.context.listener;
    const a = Math.random() * Math.PI * 2;
    const r = between(5, 11);
    const at: Vec3 = [(positionX?.value ?? 0) + Math.sin(a) * r, between(0.5, 3), (positionZ?.value ?? 0) + Math.cos(a) * r];
    effects[name]!(kitFor(this.e, outlet(this.e, { at, gain: gain * 2.4 }, 1.3)));
  }

  private strange(kinds: [name: string, gain: number][], calm: [number, number], tense: [number, number]): void {
    let last = '';
    this.stops.push(
      every(
        () => between(calm[0] + (tense[0] - calm[0]) * tension, calm[1] + (tense[1] - calm[1]) * tension),
        () => {
          // A name may be in the list twice, to come up more often.
          const others = kinds.filter(([n]) => n !== last);
          const [name, gain] = others[Math.floor(Math.random() * others.length)]!;
          last = name;
          this.far(name, gain);
        },
      ),
    );
  }

  /** A waltz from somewhere across the field, wind in the canvas, ropes working. */
  private circus(): void {
    this.e.room.buffer = echo(this.e.context, 1.5, 0.72);
    this.wind(240, 0.6, 0.035, 0.06, 0.07);
    this.wind(700, 1.2, 0.007, 0.016, 0.11);
    const { context } = this.e;
    // Distance takes the top off the music, and the wind carries it now and then.
    const field = context.createBiquadFilter();
    field.type = 'lowpass';
    field.frequency.value = 950;
    const drift = context.createGain();
    const lfo = context.createOscillator();
    const depth = context.createGain();
    drift.gain.value = 0.55;
    lfo.frequency.value = 0.05;
    depth.gain.value = 0.25;
    lfo.connect(depth).connect(drift.gain);
    lfo.start();
    this.stops.push(() => lfo.stop());
    const send = context.createGain();
    send.gain.value = 0.8;
    field.connect(drift).connect(this.bus);
    drift.connect(send).connect(this.e.wet);

    // A minor waltz, sixteen bars, one note or rest per beat.
    const E = 659.3, D = 587.3, C = 523.3, B = 493.9, A = 440, G = 415.3, F = 698.5, H = 880, _ = 0;
    const tune = [A, C, E, H, _, E, F, E, D, E, _, _, B, D, F, E, D, B, C, _, A, A, _, _, A, C, E, H, _, H, G * 2, F, D, E, _, C, D, F, E, C, _, B, A, _, G, A, _, _];
    const chords = [[220, 262, 330], [220, 262, 330], [147, 294, 349], [220, 262, 330], [165, 247, 330], [165, 247, 330], [220, 262, 330], [220, 262, 330]];
    let beat = 0;
    this.stops.push(
      every(
        () => 0.44 - tension * 0.13,
        () => {
          const chord = chords[Math.floor(beat / 3) % chords.length]!;
          const third = beat % 3;
          const sour = 1 + (Math.random() - 0.5) * 0.012 * (1 + tension * 2);
          if (third === 0) tone(e, field, { freq: chord[0]! / 2, length: 0.42, gain: 0.1, type: 'triangle' });
          else for (const freq of chord.slice(1)) tone(e, field, { freq, length: 0.17, gain: 0.035, type: 'square' });
          const note = tune[beat % tune.length]!;
          if (note) {
            tone(e, field, { freq: note * sour, length: 0.5, gain: 0.06, type: 'square', attack: 0.04, wobble: 6 });
            tone(e, field, { freq: note * 2 * sour, length: 0.45, gain: 0.02, type: 'triangle', attack: 0.04 });
          }
          beat++;
        },
      ),
    );
    const e = this.e;
    this.strange([['canvas-flap', 0.5], ['creak', 0.32], ['owl', 0.8], ['canvas-flap', 0.7], ['barks', 0.12], ['pipes', 0.25]], [7, 18], [4, 10]);
  }

  /** A building that hums, drips and shifts, and a heart that gets louder. */
  private ward(): void {
    this.e.room.buffer = echo(this.e.context, 3.4, 0.5);
    this.hum(41.2, 'sawtooth', 130, 0.05, 0.14);
    this.hum(41.7, 'sawtooth', 110, 0.05, 0.14);
    this.hum(61.9, 'sine', 400, 0.035, 0.07);
    // A half tone against the rest, only there when things go wrong.
    this.hum(87.3, 'triangle', 300, 0.0001, 0.055);
    this.hum(92.5, 'triangle', 300, 0.0001, 0.055);
    this.wind(330, 2.4, 0.016, 0.03, 0.06);
    this.wind(1500, 9, 0.003, 0.009, 0.043);
    this.strange(
      [['drip', 0.5], ['drip', 0.35], ['pipes', 0.35], ['far-door', 0.3], ['creak', 0.4], ['footsteps', 0.16], ['sob', 0.5], ['whisper', 0.3], ['scratch', 0.12]],
      [4, 13],
      [2.5, 7],
    );
    this.stops.push(
      every(
        () => between(1.1, 2.9),
        () => Math.random() < 0.55 && this.far('drip', 0.22),
      ),
    );
    this.stops.push(
      every(
        () => 1.25 - tension * 0.6,
        () => {
          const gain = (tension - 0.35) * 1.1;
          if (gain > 0) effects.heartbeat!(kitFor(this.e, outlet(this.e, { gain }, 0.05, 2)));
        },
      ),
    );
    if (night) this.burn();
  }

  /** The night of the fire: a roar behind the walls, wood cracking, the alarm far off. */
  burn(): void {
    if (this.fire) return;
    this.fire = true;
    this.wind(105, 0.7, 0.16, 0.24, 0.13);
    this.wind(420, 0.8, 0.03, 0.055, 0.31);
    this.stops.push(every(() => between(0.3, 1.1), () => this.far('crackle', 0.5)));
    this.stops.push(every(() => 6.5, () => effects.firebell!(kitFor(this.e, outlet(this.e, { at: [0, 3, -14], gain: 1.1 }, 1)))));
    this.retune();
  }

  retune(): void {
    const { currentTime } = this.e.context;
    for (const { amp, calm, tense } of this.drones) amp.gain.setTargetAtTime(calm + (tense - calm) * tension, currentTime, 1.5);
  }

  stop(): void {
    const { bus, stops, e } = this;
    bus.gain.cancelScheduledValues(e.context.currentTime);
    bus.gain.setTargetAtTime(0, e.context.currentTime, 0.2);
    setTimeout(() => {
      for (const stop of stops) stop();
      bus.disconnect();
    }, 900);
  }
}

export function startAmbience(story: StoryId): void {
  ambience?.stop();
  ambience = null;
  wanted = story;
  if (engine) ambience = new Ambience(engine, story);
}

export function stopAmbience(): void {
  wanted = null;
  night = false;
  tension = 0;
  ambience?.stop();
  ambience = null;
}

/** How bad things are, 0 to 1: the heart and the drone in the ward, the pace of the band at the circus. */
export function setTension(value: number): void {
  tension = Math.max(clamp(value), night ? 0.75 : 0);
  ambience?.retune();
}

/** The night of the fire has come back. */
export function setNight(): void {
  if (night) return;
  night = true;
  setTension(tension);
  if (wanted === 'ward') ambience?.burn();
}
