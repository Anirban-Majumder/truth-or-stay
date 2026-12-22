import { onPref, prefs, setPref } from './preferences.ts';
import type { Vec3 } from './shared/layout.ts';
import type { StoryId } from './shared/protocol.ts';
import { BEDS, bedFile, filesOf, packFiles, SOUNDS, type Bed } from './sound/bank.ts';
import { Files } from './sound/files.ts';
import { kitFor, pipe, tone, whiteNoise } from './sound/synth.ts';
import { Tape } from './sound/tape.ts';
import { Voices, type Voice } from './sound/voices.ts';
import { effects } from './sounds.ts';

/** Plays recordings from public/sounds. Until one is there, and for the few that have none, the recipes in sounds.ts are played. */
type Engine = {
  context: AudioContext;
  /** Everything ends here: the volume, then a limiter. */
  master: GainNode;
  effects: GainNode;
  music: GainNode;
  /** Between the music and its volume: steps back while somebody talks. */
  ducker: GainNode;
  /** The room's echo. */
  wet: GainNode;
  room: ConvolverNode;
  noise: AudioBuffer;
  files: Files;
};

/** What a phone can mix without stuttering. */
const VOICES = 24;
/** A sound that has to be unpacked first may be this late, in milliseconds. After that the synthesised one is better. */
const LATE = 250;
/** How long the music and the air of a room may take to arrive before something synthesised stands in. */
const PATIENCE = 5000;

let engine: Engine | null = null;
let wanted: StoryId | null = null;
/** The room that was played last: its ending is heard after its ambience has stopped. */
let story: StoryId | null = null;
let tension = 0;
let night = false;
let ducked = false;
let ambience: Ambience | null = null;
let ears: Vec3 = [0, 1.6, 0];
const voices = new Voices(VOICES);

const clamp = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.7);

/** Ears hear loudness roughly as a square, so half way on the slider sounds half as loud. */
const levels = {
  master: (): number => (prefs.muted ? 0 : prefs.volume ** 2 * 1.2),
  music: (): number => prefs.music ** 2,
  effects: (): number => prefs.effects ** 2,
};
const buses = Object.keys(levels) as (keyof typeof levels)[];

onPref((name) => {
  if (!engine || !['volume', 'muted', 'music', 'effects'].includes(name)) return;
  for (const bus of buses) engine[bus].gain.setTargetAtTime(levels[bus](), engine.context.currentTime, 0.03);
});

export const getVolume = (): number => prefs.volume;
export const setVolume = (value: number): void => setPref('volume', clamp(value));
export const isMuted = (): boolean => prefs.muted;
export function toggleMute(): boolean {
  setPref('muted', !prefs.muted);
  return prefs.muted;
}

/** The music steps back while somebody talks or reads. */
export function duck(on: boolean): void {
  if (on === ducked) return;
  ducked = on;
  engine?.ducker.gain.setTargetAtTime(on ? 0.35 : 1, engine.context.currentTime, on ? 0.2 : 0.8);
}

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
    master.connect(limiter).connect(context.destination);
    const [heard, music, ducker] = [context.createGain(), context.createGain(), context.createGain()];
    heard.connect(master);
    ducker.connect(music).connect(master);
    ducker.gain.value = ducked ? 0.35 : 1;
    const wet = context.createGain();
    const room = context.createConvolver();
    room.buffer = echo(context, 1.6, 0.6);
    wet.connect(room).connect(heard);
    engine = { context, master, effects: heard, music, ducker, wet, room, noise: whiteNoise(context), files: new Files(context) };
    for (const bus of buses) engine[bus].gain.value = levels[bus]();
    const shared = packFiles('common');
    engine.files.fetch(shared);
    // Feet cannot wait to be unpacked.
    for (const path of shared) if (path.includes('/step-')) void engine.files.get(path);
    if (wanted) startAmbience(wanted);
  }
  void engine.context.resume();
}

/** Holds everything still while the phone shows something else, and goes on from there. */
export function rest(on: boolean): void {
  if (engine) void (on ? engine.context.suspend() : engine.context.resume());
}

// Playing

type Place = { at?: Vec3; gain?: number };
type Outlet = { node: GainNode; close: () => void };

/** A place for one sound to come from, or null when there are too many nearer ones. Close it once it has rung out. */
function outlet(e: Engine, { at, gain = 1 }: Place, echoes: number, hush: () => void = () => {}): Outlet | null {
  const amp = e.context.createGain();
  const voice: Voice = {
    ...(at && { at }),
    stop: () => {
      // Not at once, or it would click.
      amp.gain.setTargetAtTime(0, e.context.currentTime, 0.015);
      setTimeout(() => {
        hush();
        close();
      }, 80);
    },
  };
  if (!voices.add(voice, ears)) return null;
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
  last.connect(e.effects);
  const send = e.context.createGain();
  send.gain.value = echoes;
  last.connect(send).connect(e.wet);
  function close(): void {
    voices.remove(voice);
    amp.disconnect();
    last.disconnect();
    send.disconnect();
  }
  return { node: amp, close };
}

function playBuffer(e: Engine, name: string, buffer: AudioBuffer, place: Place, echoes: number): void {
  const { gain, spread = 0 } = SOUNDS[name]!;
  const source = e.context.createBufferSource();
  const out = outlet(e, { ...place, gain: gain * (place.gain ?? 1) }, echoes, () => source.stop());
  if (!out) return;
  source.buffer = buffer;
  source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread;
  source.connect(out.node);
  source.onended = out.close;
  source.start();
}

function synthesise(e: Engine, name: string, place: Place, echoes: number): void {
  if (!Object.hasOwn(effects, name)) return;
  const out = outlet(e, place, echoes);
  if (!out) return;
  effects[name]!(kitFor(e, out.node));
  setTimeout(out.close, /^(step|tick|land|switch|drip)/.test(name) ? 1500 : 8000);
}

const lastTake = new Map<string, string>();

function play(e: Engine, name: string, place: Place, echoes: number): void {
  const { files } = e;
  const takes = filesOf(name, story);
  const pick = (paths: string[]): string | undefined => {
    const fresh = paths.length > 1 ? paths.filter((path) => path !== lastTake.get(name)) : paths;
    return fresh[Math.floor(Math.random() * fresh.length)];
  };
  const path = pick(takes.filter((take) => files.here(take)));
  if (!path) {
    files.fetch(takes);
    return synthesise(e, name, place, echoes);
  }
  lastTake.set(name, path);
  const buffer = files.ready(path);
  if (buffer) return playBuffer(e, name, buffer, place, echoes);
  const asked = performance.now();
  let done = false;
  const instead = () => {
    if (!done) synthesise(e, name, place, echoes);
    done = true;
  };
  setTimeout(instead, LATE);
  void files.get(path).then((late) => {
    if (!late || performance.now() - asked > LATE) return instead();
    if (!done) playBuffer(e, name, late, place, echoes);
    done = true;
  });
}

/** Plays a sound by name, in the room when `at` is given. Names it does not know are ignored. */
export function sfx(name: string, options: Place = {}): void {
  if (!engine || engine.context.state !== 'running') return;
  play(engine, name, options, options.at ? 0.5 : 0.22);
}

/** One key of the steam organ, 0 to 7. Synthesised, because the tune is a puzzle and has to be exactly in tune. */
export function playNote(index: number, options: Place & { delay?: number } = {}): void {
  if (!engine) return;
  const delay = options.delay ?? 0;
  const out = outlet(engine, options, 0.45);
  if (!out) return;
  pipe(engine, out.node, index, delay);
  setTimeout(out.close, (delay + 3) * 1000);
}

/** Where the player's ears are, and which way they face. */
export function setListener(x: number, y: number, z: number, fx: number, fy: number, fz: number): void {
  ears = [x, y, z];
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
  /** The air of the room, with the effects. */
  private bus: GainNode;
  private band: GainNode;
  private stops: (() => void)[] = [];
  private drones: { amp: GainNode; calm: number; tense: number }[] = [];
  private tapes: { tape: Tape; hurry: number }[] = [];
  private fire = false;
  private over = false;

  constructor(e: Engine, story: StoryId) {
    this.e = e;
    const { currentTime } = e.context;
    [this.bus, this.band] = [e.effects, e.ducker].map((out) => {
      const bus = e.context.createGain();
      bus.gain.setValueAtTime(0.0001, currentTime);
      bus.gain.linearRampToValueAtTime(1, currentTime + 4);
      bus.connect(out);
      return bus;
    }) as [GainNode, GainNode];
    if (story === 'circus') this.circus();
    else this.ward();
    this.retune();
  }

  /** An endless layer whose loudness follows the tension. */
  private layer(source: AudioScheduledSourceNode, through: BiquadFilterNode, calm: number, tense: number, out: AudioNode): void {
    const amp = this.e.context.createGain();
    amp.gain.value = calm;
    source.connect(through).connect(amp).connect(out);
    source.start();
    this.drones.push({ amp, calm, tense });
    this.stops.push(() => source.stop());
  }

  /**
   * A long recording that goes round. If it takes its time, `instead` plays something synthesised on the node it is given,
   * which fades out when the recording comes.
   */
  private bed(name: Bed, out: AudioNode, calm: number, tense: number, options: ConstructorParameters<typeof Tape>[3] & { hurry?: number; adrift?: boolean }, instead: (out: AudioNode) => void): void {
    const { context, files } = this.e;
    const stand = context.createGain();
    stand.connect(out);
    let standing: (() => void)[] = [];
    const clear = () => {
      for (const stop of standing) stop();
      standing = [];
      stand.disconnect();
    };
    const wait = setTimeout(() => {
      const before = this.stops.length;
      instead(stand);
      standing = this.stops.splice(before);
      this.retune();
    }, PATIENCE);
    this.stops.push(() => {
      clearTimeout(wait);
      clear();
    });
    void files.get(bedFile(name)).then((buffer) => {
      if (!buffer || this.over) return;
      clearTimeout(wait);
      stand.gain.setTargetAtTime(0, context.currentTime, 1);
      setTimeout(clear, 8000);
      const amp = context.createGain();
      amp.gain.setValueAtTime(0, context.currentTime);
      amp.connect(options.adrift ? this.adrift(out) : out);
      const tape = new Tape(context, amp, buffer, options);
      this.tapes.push({ tape, hurry: options.hurry ?? 0 });
      this.drones.push({ amp, calm: BEDS[name].gain * calm, tense: BEDS[name].gain * tense });
      this.stops.push(() => tape.stop());
      this.retune();
    });
  }

  /** The wind carries it, now more and now less. */
  private adrift(out: AudioNode): AudioNode {
    const { context } = this.e;
    const drift = context.createGain();
    const lfo = context.createOscillator();
    const depth = context.createGain();
    drift.gain.value = 0.78;
    lfo.frequency.value = 0.05;
    depth.gain.value = 0.22;
    lfo.connect(depth).connect(drift.gain);
    lfo.start();
    this.stops.push(() => lfo.stop());
    drift.connect(out);
    return drift;
  }

  private wind(freq: number, q: number, calm: number, tense: number, sway: number, out: AudioNode = this.bus): void {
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
    this.layer(source, filter, calm, tense, out);
  }

  private hum(freq: number, type: OscillatorType, cut: number, calm: number, tense: number, out: AudioNode = this.bus): void {
    const { context } = this.e;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cut;
    this.layer(osc, filter, calm, tense, out);
  }

  /** Something off in the dark, from any side and mostly echo. */
  private far(name: string, gain: number): void {
    const a = Math.random() * Math.PI * 2;
    const r = between(5, 11);
    play(this.e, name, { at: [ears[0] + Math.sin(a) * r, between(0.5, 3), ears[2] + Math.cos(a) * r], gain: gain * 2.4 }, 1.3);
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

  /** A waltz from somewhere across the field, crickets and wind, ropes working. */
  private circus(): void {
    this.e.room.buffer = echo(this.e.context, 1.5, 0.72);
    this.bed('waltz', this.band, 1, 1.15, { overlap: 0, rest: () => between(5, 12), hurry: 0.12, adrift: true }, (out) => this.waltz(out));
    this.bed('night', this.bus, 1, 1.3, { overlap: 4 }, (out) => {
      this.wind(240, 0.6, 0.035, 0.06, 0.07, out);
      this.wind(700, 1.2, 0.007, 0.016, 0.11, out);
    });
    this.strange([['canvas-flap', 0.5], ['creak', 0.32], ['owl', 0.8], ['canvas-flap', 0.7], ['barks', 0.12], ['creak', 0.2]], [7, 18], [4, 10]);
  }

  /** The band of oscillators, for when the recorded one has not come. */
  private waltz(out: AudioNode): void {
    const { e } = this;
    const { context } = e;
    // Distance takes the top off the music, and the wind carries it now and then.
    const field = context.createBiquadFilter();
    field.type = 'lowpass';
    field.frequency.value = 950;
    field.connect(this.adrift(out));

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
  }

  /** A building that hums, drips and shifts, and a heart that gets louder. */
  private ward(): void {
    this.e.room.buffer = echo(this.e.context, 3.4, 0.5);
    this.bed('dread', this.band, 1, 1.6, { overlap: 0, rest: () => between(4, 9) }, (out) => {
      this.hum(41.2, 'sawtooth', 130, 0.05, 0.14, out);
      this.hum(41.7, 'sawtooth', 110, 0.05, 0.14, out);
      this.hum(61.9, 'sine', 400, 0.035, 0.07, out);
    });
    this.bed('room', this.bus, 1, 1.4, { overlap: 4 }, (out) => {
      this.wind(330, 2.4, 0.016, 0.03, 0.06, out);
      this.wind(1500, 9, 0.003, 0.009, 0.043, out);
    });
    // A half tone, only there when things go wrong. Synthesised, because it has to follow the tension.
    this.hum(87.3, 'triangle', 300, 0.0001, 0.035);
    this.hum(92.5, 'triangle', 300, 0.0001, 0.035);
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
          if (gain > 0) play(this.e, 'heartbeat', { gain }, 0.05);
        },
      ),
    );
    if (night) this.burn();
  }

  /** The night of the fire: a roar behind the walls, wood cracking, the alarm far off. */
  burn(): void {
    if (this.fire) return;
    this.fire = true;
    // The roar comes in gusts. The recording is of the flames in front of it.
    this.wind(105, 0.7, 0.16, 0.24, 0.13);
    this.bed('fire', this.bus, 1, 1.5, { overlap: 4 }, (out) => this.wind(420, 0.8, 0.03, 0.055, 0.31, out));
    this.stops.push(every(() => between(0.8, 2.6), () => this.far('crackle', 0.5)));
    this.stops.push(every(() => 6.5, () => play(this.e, 'firebell', { at: [0, 3, -14], gain: 1.1 }, 1)));
    this.retune();
  }

  retune(): void {
    const { currentTime } = this.e.context;
    for (const { amp, calm, tense } of this.drones) amp.gain.setTargetAtTime(calm + (tense - calm) * tension, currentTime, 1.5);
    for (const { tape, hurry } of this.tapes) if (hurry) tape.setSpeed(1 + hurry * tension);
  }

  stop(): void {
    this.over = true;
    const { stops, e } = this;
    for (const bus of [this.bus, this.band]) {
      bus.gain.cancelScheduledValues(e.context.currentTime);
      bus.gain.setTargetAtTime(0, e.context.currentTime, 0.2);
    }
    setTimeout(() => {
      for (const stop of stops) stop();
      this.bus.disconnect();
      this.band.disconnect();
    }, 900);
  }
}

export function startAmbience(room: StoryId): void {
  ambience?.stop();
  ambience = null;
  wanted = story = room;
  if (!engine) return;
  engine.files.keep(['/sounds/common/', `/sounds/${room}/`]);
  ambience = new Ambience(engine, room);
  engine.files.fetch(packFiles(room));
}

export function stopAmbience(): void {
  wanted = null;
  night = false;
  tension = 0;
  duck(false);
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
