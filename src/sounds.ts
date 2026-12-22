/** Recipes for sounds made from oscillators and noise: a stand-in for every recording, and the only version of a few. `audio.ts` plays them. */

export type Tone = { freq: number; to?: number; length: number; gain?: number; type?: OscillatorType; delay?: number; attack?: number; wobble?: number };
export type Hiss = { freq: number; to?: number; length: number; gain: number; q?: number; delay?: number; attack?: number; type?: BiquadFilterType };

/** What a recipe plays on. Everything it makes comes from one place in the room. */
export type Kit = { tone(t: Tone): void; hiss(h: Hiss): void; note(index: number, delay?: number, gain?: number): void };

const rand = (low: number, high: number): number => low + Math.random() * (high - low);

/** Struck metal: partials that do not fit together, the high ones dying first. */
function bell(k: Kit, freq: number, length: number, gain: number, delay = 0): void {
  [[0.5, 0.5, 1], [1, 1, 0.9], [1.19, 0.5, 0.7], [1.5, 0.35, 0.6], [2, 0.5, 0.45], [2.74, 0.3, 0.3], [3.76, 0.2, 0.18]].forEach(([ratio, level, last]) =>
    k.tone({ freq: freq * ratio!, length: length * last!, gain: gain * level!, delay, attack: 0.003 }),
  );
}

/** Wood or iron under strain: a run of tiny slips. */
function creak(k: Kit, freq: number, length: number, gain: number): void {
  let t = 0;
  while (t < length) {
    const along = t / length;
    k.hiss({ freq: freq * (1 + 0.5 * Math.sin(along * Math.PI)) * rand(0.96, 1.04), length: 0.035, gain: gain * Math.sin(along * Math.PI), q: 14, delay: t, attack: 0.003 });
    t += rand(0.018, 0.045) * (1.6 - along);
  }
}

/** Speech without words: syllables of breath shaped like vowels. */
function murmur(k: Kit, syllables: number, gain: number, voiced: number, pace = 0.17): void {
  for (let i = 0; i < syllables; i++) {
    if (Math.random() < 0.14) continue;
    const delay = i * pace + rand(0, 0.05);
    const length = pace * rand(0.7, 1.2);
    k.hiss({ freq: rand(380, 850), length, gain, q: 6, delay, attack: 0.03 });
    k.hiss({ freq: rand(1300, 2500), length, gain: gain * 0.5, q: 7, delay, attack: 0.03 });
    if (voiced) k.tone({ freq: rand(105, 135), to: rand(95, 125), length, gain: gain * voiced, type: 'sawtooth', delay, attack: 0.03 });
  }
}

const step = (k: Kit, thud: number, grit: number, level: number) => {
  k.tone({ freq: thud * rand(0.9, 1.1), to: thud * 0.55, length: 0.09, gain: 0.3 * level, attack: 0.004 });
  k.hiss({ freq: grit * rand(0.85, 1.15), length: 0.06, gain: 0.16 * level, q: 1.2, attack: 0.004 });
};

export const effects: Record<string, (k: Kit) => void> = {
  // Feet
  'step-wood': (k) => {
    step(k, 125, 700, 0.75);
    if (Math.random() < 0.07) creak(k, rand(300, 480), 0.22, 0.12);
  },
  'step-sawdust': (k) => {
    k.hiss({ freq: rand(900, 1500), length: 0.13, gain: 0.1, q: 0.6, attack: 0.02 });
    k.hiss({ freq: rand(2600, 3800), length: 0.09, gain: 0.05, q: 0.7, delay: 0.03, attack: 0.02 });
  },
  'step-tile': (k) => {
    step(k, 175, 1900, 0.6);
    k.hiss({ freq: rand(2600, 3400), length: 0.03, gain: 0.07, q: 2, attack: 0.002 });
  },
  'step-duct': (k) => {
    step(k, 92, 420, 0.8);
    for (const f of [212, 347, 521]) k.tone({ freq: f * rand(0.97, 1.03), length: 0.4, gain: 0.05, type: 'triangle', attack: 0.004 });
  },
  'step-soft': (k) => step(k, 105, 420, 0.5),
  land: (k) => {
    k.tone({ freq: 95, to: 42, length: 0.17, gain: 0.45, attack: 0.004 });
    k.hiss({ freq: 520, length: 0.12, gain: 0.16, q: 0.8 });
  },
  jump: (k) => k.hiss({ freq: 700, to: 1200, length: 0.14, gain: 0.05, q: 0.8, attack: 0.04 }),
  /** His: slow, heavy, a nail in one heel, and the lantern's handle. */
  'patrol-step': (k) => {
    k.tone({ freq: 74, to: 36, length: 0.24, gain: 0.95, attack: 0.004 });
    k.hiss({ freq: 1500, length: 0.045, gain: 0.5, q: 2.4, attack: 0.002 });
    k.hiss({ freq: 380, to: 210, length: 0.3, gain: 0.2, q: 1, delay: 0.13, attack: 0.09 });
    if (Math.random() < 0.5) creak(k, 1700, 0.16, 0.09);
  },

  // Things
  drawer: (k) => {
    k.hiss({ freq: 420, to: 820, length: 0.34, gain: 0.26, q: 1.6, attack: 0.06 });
    k.tone({ freq: 150, to: 85, length: 0.1, gain: 0.25, delay: 0.33, attack: 0.004 });
  },
  page: (k) => {
    k.hiss({ freq: 2400, to: 4200, length: 0.16, gain: 0.1, q: 0.7, attack: 0.05 });
    k.hiss({ freq: 3600, to: 1700, length: 0.14, gain: 0.08, q: 0.8, delay: 0.12, attack: 0.03 });
  },
  tick: (k) => {
    k.hiss({ freq: 3200, length: 0.018, gain: 0.3, q: 4, attack: 0.001 });
    k.tone({ freq: 1250, length: 0.03, gain: 0.05, attack: 0.001 });
  },
  switch: (k) => {
    k.hiss({ freq: 2100, length: 0.025, gain: 0.5, q: 3, attack: 0.001 });
    k.tone({ freq: 210, to: 120, length: 0.06, gain: 0.25, attack: 0.002 });
  },
  /** A knife switch thrown over. */
  lever: (k) => {
    k.hiss({ freq: 800, length: 0.1, gain: 0.2, q: 1.5, attack: 0.03 });
    k.hiss({ freq: 1700, length: 0.04, gain: 0.6, q: 2.5, delay: 0.09, attack: 0.001 });
    k.tone({ freq: 150, to: 70, length: 0.12, gain: 0.45, delay: 0.09, attack: 0.002 });
  },
  ping: (k) => [880, 1175].forEach((freq, i) => k.tone({ freq, length: 0.45, gain: 0.13, type: 'triangle', delay: i * 0.09, attack: 0.004 })),
  clue: (k) => [659, 988, 1319].forEach((freq, i) => k.tone({ freq, length: 0.9 - i * 0.12, gain: 0.09 - i * 0.018, type: 'triangle', delay: i * 0.085, attack: 0.008 })),
  /** Two strings pulled tight, and the same thought. */
  insight: (k) => {
    [220, 330, 440, 554, 659].forEach((freq, i) => k.tone({ freq, length: 1.9, gain: 0.085, type: 'triangle', delay: i * 0.06, attack: 0.02 }));
    k.hiss({ freq: 5200, to: 8200, length: 1.1, gain: 0.03, q: 1, attack: 0.4 });
  },
  string: (k) => k.tone({ freq: rand(280, 340), to: 262, length: 0.35, gain: 0.12, type: 'triangle', attack: 0.003 }),
  unlock: (k) => {
    k.hiss({ freq: 2400, length: 0.04, gain: 0.45, q: 5, attack: 0.002 });
    k.tone({ freq: 240, to: 130, length: 0.07, gain: 0.3, attack: 0.002 });
    k.hiss({ freq: 1300, length: 0.07, gain: 0.5, q: 4, delay: 0.15, attack: 0.002 });
    k.tone({ freq: 160, to: 80, length: 0.12, gain: 0.4, delay: 0.16, attack: 0.002 });
    [523, 784].forEach((freq, i) => k.tone({ freq, length: 1, gain: 0.07, type: 'triangle', delay: 0.3 + i * 0.1 }));
  },
  refused: (k) => {
    k.hiss({ freq: 900, length: 0.05, gain: 0.4, q: 3, attack: 0.002 });
    k.tone({ freq: 120, to: 72, length: 0.3, gain: 0.4, type: 'triangle', attack: 0.004 });
    k.hiss({ freq: 700, length: 0.05, gain: 0.35, q: 3, delay: 0.11, attack: 0.002 });
  },
  hunch: (k) => {
    k.tone({ freq: 392, length: 0.6, gain: 0.08, type: 'triangle' });
    k.tone({ freq: 440, length: 0.9, gain: 0.07, type: 'triangle', delay: 0.16 });
  },
  creak: (k) => creak(k, rand(190, 330), rand(0.8, 1.5), 0.5),
  clang: (k) => {
    bell(k, 178, 1.9, 0.26);
    k.hiss({ freq: 2300, length: 0.09, gain: 0.5, q: 1.4, attack: 0.001 });
    k.tone({ freq: 70, to: 38, length: 0.25, gain: 0.55, attack: 0.003 });
  },
  thump: (k) => {
    for (const [delay, level] of [[0, 1], [0.27, 0.65], [0.8, 0.85]] as const) {
      k.tone({ freq: 86, to: 34, length: 0.23, gain: 0.85 * level, delay, attack: 0.003 });
      k.hiss({ freq: 260, length: 0.09, gain: 0.45 * level, q: 1.4, delay, attack: 0.003 });
    }
  },
  scratch: (k) => {
    for (let i = 0; i < 5; i++) {
      const delay = i * rand(0.24, 0.42);
      for (let j = 0; j < 9; j++) k.hiss({ freq: rand(1900, 3600), length: 0.03, gain: 0.14, q: 5, delay: delay + j * 0.021, attack: 0.002 });
    }
  },
  footsteps: (k) => {
    for (let i = 0; i < 7; i++) {
      k.tone({ freq: rand(66, 80), to: 38, length: 0.18, gain: 0.5, delay: i * 0.56 + rand(0, 0.05), attack: 0.005 });
      k.hiss({ freq: 330, length: 0.08, gain: 0.14, q: 1, delay: i * 0.56 });
    }
  },
  power: (k) => {
    k.tone({ freq: 90, to: 40, length: 0.3, gain: 0.8, attack: 0.003 });
    k.hiss({ freq: 3600, length: 0.09, gain: 0.5, q: 0.6, attack: 0.001 });
    k.tone({ freq: 24, to: 100, length: 1.7, gain: 0.28, type: 'sawtooth', delay: 0.15, attack: 0.7 });
    k.tone({ freq: 100, length: 1.6, gain: 0.13, type: 'square', delay: 1.6, attack: 0.1 });
    for (let i = 0; i < 6; i++) k.hiss({ freq: rand(3500, 6500), length: 0.03, gain: 0.2, q: 2, delay: rand(0.5, 1.8), attack: 0.001 });
  },
  whoosh: (k) => {
    k.hiss({ freq: 320, to: 1900, length: 0.65, gain: 0.5, q: 0.9, attack: 0.3 });
    k.hiss({ freq: 1700, to: 260, length: 0.8, gain: 0.35, q: 0.9, delay: 0.5, attack: 0.05 });
  },
  boom: (k) => {
    k.tone({ freq: 84, to: 24, length: 1.6, gain: 1, attack: 0.004 });
    k.hiss({ freq: 1100, to: 90, length: 1.3, gain: 0.9, q: 0.5, attack: 0.004 });
    k.hiss({ freq: 160, to: 60, length: 2.6, gain: 0.6, q: 0.7, delay: 0.1, attack: 0.2 });
    for (let i = 0; i < 9; i++) k.hiss({ freq: rand(500, 2200), length: 0.05, gain: 0.25, q: 2, delay: rand(0.4, 1.7), attack: 0.002 });
  },

  // Signals
  chime: (k) => [0, 1.5].forEach((delay) => bell(k, 196, 3.2, 0.26, delay)),
  /** A brass handbell, swung by somebody who is in no hurry. */
  bell: (k) => {
    for (let i = 0; i < 6; i++) bell(k, i % 2 ? 1046 : 1108, 1.3, 0.16, i * 0.42 + rand(0, 0.03));
  },
  firebell: (k) => {
    for (let i = 0; i < 34; i++) {
      bell(k, 740, 0.4, 0.11, i * 0.078);
      k.hiss({ freq: 4200, length: 0.012, gain: 0.12, q: 3, delay: i * 0.078, attack: 0.001 });
    }
  },
  ring: (k) => {
    for (const burst of [0, 0.62]) {
      for (let i = 0; i < 11; i++) {
        k.tone({ freq: 1180, length: 0.09, gain: 0.13, delay: burst + i * 0.038, attack: 0.002 });
        k.tone({ freq: 1490, length: 0.09, gain: 0.1, delay: burst + 0.019 + i * 0.038, attack: 0.002 });
      }
    }
  },
  whistle: (k) => {
    for (const [delay, length] of [[0, 1.1], [1.4, 2.2]] as const) {
      for (const f of [311, 370, 466, 554]) k.tone({ freq: f * 0.985, to: f, length, gain: 0.055, type: 'triangle', delay, attack: 0.16, wobble: 3 });
      k.hiss({ freq: 1900, length, gain: 0.05, q: 0.6, delay, attack: 0.16 });
    }
  },

  // Voices
  voice: (k) => {
    const base = rand(130, 260);
    for (let i = 0; i < 4; i++) k.tone({ freq: base * rand(1, 1.3), to: base * rand(0.9, 1.15), length: 0.085, gain: 0.08, type: 'triangle', delay: i * 0.085, attack: 0.012 });
  },
  whisper: (k) => murmur(k, 15, 0.13, 0, 0.15),
  recording: (k) => {
    k.hiss({ freq: 5200, length: 5.6, gain: 0.035, q: 0.3, attack: 0.1 });
    for (let i = 0; i < 16; i++) k.hiss({ freq: rand(2500, 6000), length: 0.01, gain: 0.16, q: 2, delay: rand(0, 5.4), attack: 0.001 });
    murmur(k, 28, 0.16, 0.6, 0.18);
  },
  gasp: (k) => {
    k.hiss({ freq: 700, to: 2300, length: 0.5, gain: 0.5, q: 1.6, attack: 0.3 });
    k.hiss({ freq: 1500, to: 500, length: 1, gain: 0.16, q: 1.4, delay: 0.75, attack: 0.15 });
  },
  barks: (k) => {
    for (const delay of [0, 0.26, 0.85]) {
      k.tone({ freq: 520, to: 260, length: 0.12, gain: 0.3, type: 'sawtooth', delay, attack: 0.008 });
      k.hiss({ freq: 1100, to: 650, length: 0.12, gain: 0.35, q: 2.2, delay, attack: 0.006 });
    }
  },
  parrot: (k) => {
    k.tone({ freq: 1500, to: 2300, length: 0.2, gain: 0.12, type: 'sawtooth', attack: 0.02, wobble: 40 });
    for (let i = 0; i < 9; i++) {
      const freq = rand(850, 1500);
      k.tone({ freq, to: freq * rand(0.75, 1.3), length: 0.1, gain: 0.09, type: 'square', delay: 0.4 + i * 0.14, attack: 0.012, wobble: 30 });
      k.hiss({ freq: 2600, length: 0.08, gain: 0.08, q: 3, delay: 0.4 + i * 0.14 });
    }
  },

  // Moods
  reveal: (k) => {
    [196, 294, 392, 494, 587].forEach((freq, i) => k.tone({ freq, length: 2.4, gain: 0.08, type: 'triangle', delay: i * 0.11, attack: 0.03 }));
    k.hiss({ freq: 6000, length: 1.6, gain: 0.04, q: 0.6, delay: 0.3, attack: 0.3 });
  },
  act2: (k) => {
    k.hiss({ freq: 380, to: 1500, length: 1.4, gain: 0.35, q: 0.7, attack: 0.6 });
    // A drum roll and a fanfare from an organ that has not been tuned for a year.
    for (let i = 0; i < 26; i++) k.hiss({ freq: 240, length: 0.05, gain: 0.05 + i * 0.008, q: 1, delay: 0.5 + i * 0.045, attack: 0.002 });
    [[0, 3, 1.75], [1, 4, 2.05], [2, 5, 2.35], [3, 7, 2.85]].forEach(([, note, at]) => k.note(note!, at, 0.9));
    k.note(5, 2.85, 0.8);
    k.tone({ freq: 65, to: 40, length: 1.2, gain: 0.7, delay: 1.72, attack: 0.004 });
  },
  haunt: (k) => {
    k.tone({ freq: 58, to: 31, length: 3.4, gain: 0.7, type: 'sawtooth', attack: 0.01 });
    for (const f of [931, 988, 1047, 1109]) k.tone({ freq: f, to: f * 0.62, length: 2.5, gain: 0.05, type: 'sawtooth', attack: 0.02, wobble: 6 });
    k.hiss({ freq: 3400, to: 240, length: 2.7, gain: 0.32, q: 1.6, attack: 0.01 });
  },
  chill: (k) => {
    k.hiss({ freq: 1400, to: 260, length: 2.1, gain: 0.2, q: 3, attack: 0.5 });
    for (const f of [466, 494]) k.tone({ freq: f, to: f * 0.97, length: 2.4, gain: 0.05, attack: 0.7 });
  },
  agnes: (k) => [440, 523, 659, 587, 523].forEach((freq, i) => k.tone({ freq, length: 1.8, gain: 0.07, delay: i * 0.42, attack: 0.09, wobble: 4 })),
  heartbeat: (k) => {
    k.tone({ freq: 68, to: 36, length: 0.16, gain: 0.6, attack: 0.012 });
    k.tone({ freq: 60, to: 33, length: 0.2, gain: 0.42, delay: 0.24, attack: 0.012 });
  },
  crackle: (k) => {
    for (let i = 0; i < 7; i++) k.hiss({ freq: rand(1200, 5200), length: rand(0.008, 0.03), gain: rand(0.08, 0.35), q: 1.8, delay: rand(0, 0.9), attack: 0.001 });
  },
  win: (k) => {
    [523, 659, 784, 1047, 1319].forEach((freq, i) => k.tone({ freq, length: 1.8, gain: 0.12, type: 'triangle', delay: i * 0.15, attack: 0.012 }));
    [262, 392].forEach((freq) => k.tone({ freq, length: 3, gain: 0.09, type: 'triangle', delay: 0.6, attack: 0.1 }));
  },
  lose: (k) => {
    [220, 208, 196, 147].forEach((freq, i) => {
      k.tone({ freq, length: 1.9, gain: 0.13, type: 'triangle', delay: i * 0.55, attack: 0.05 });
      k.tone({ freq: freq / 2, length: 1.9, gain: 0.13, type: 'sawtooth', delay: i * 0.55, attack: 0.05 });
    });
  },
  // Far away, for the ambience.
  drip: (k) => {
    const f = rand(900, 1700);
    k.tone({ freq: f, to: f * 1.7, length: 0.07, gain: 0.13, attack: 0.003 });
    k.tone({ freq: f * 0.8, to: f * 1.2, length: 0.05, gain: 0.05, delay: 0.09, attack: 0.003 });
  },
  pipes: (k) => {
    const n = Math.floor(rand(2, 6));
    for (let i = 0; i < n; i++) for (const f of [140, 263, 398]) k.tone({ freq: f, length: 0.5, gain: 0.08, type: 'triangle', delay: i * rand(0.16, 0.24), attack: 0.002 });
  },
  'far-door': (k) => {
    creak(k, 240, 1.3, 0.25);
    k.tone({ freq: 64, to: 30, length: 0.5, gain: 0.7, delay: 1.5, attack: 0.004 });
    k.hiss({ freq: 210, length: 0.35, gain: 0.35, q: 0.8, delay: 1.5, attack: 0.004 });
  },
  sob: (k) => {
    for (let i = 0; i < 4; i++) k.tone({ freq: rand(480, 560), to: rand(370, 420), length: 0.42, gain: 0.05, delay: i * 0.55 + rand(0, 0.1), attack: 0.1, wobble: 9 });
  },
  'canvas-flap': (k) => {
    for (let i = 0; i < 3; i++) k.hiss({ freq: rand(120, 260), length: 0.22, gain: 0.35, q: 0.7, delay: i * rand(0.12, 0.22), attack: 0.03 });
  },
  owl: (k) => [0, 0.5, 0.72].forEach((delay, i) => k.tone({ freq: 392, to: 370, length: i ? 0.2 : 0.38, gain: 0.07, delay, attack: 0.05, wobble: 5 })),
};
effects.step = effects['step-soft']!;
