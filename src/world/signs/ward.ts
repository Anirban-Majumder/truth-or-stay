import { dice } from '../decor/kit.ts';
import { blob, dot, HAND, pane, say, scribble, sheet, TYPED, type Draw, type Pen, type Sign, type Spot } from './draw.ts';

const DARK = '#1c2420';
type Lines = [string, number, number][];

/** Enamel, chipped at the edges, with a screw at each end. */
const plate = (text: string, size = 0.6, ground = '#c9ccc0', ink = DARK): Draw => (g, w, h) => {
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = ink;
  g.lineWidth = h * 0.035;
  g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86);
  say(g, w, h, ink, TYPED, [[text, 0.56, size]]);
  const roll = dice(text.length * 7 + text.charCodeAt(0));
  g.fillStyle = '#33241a';
  for (let i = 0; i < 9; i++) blob(g, i % 2 ? roll(0, w) : roll(0, 1) > 0.5 ? w : 0, i % 2 ? (roll(0, 1) > 0.5 ? h : 0) : roll(0, h), h * roll(0.02, 0.08), roll);
  if (w > h * 1.6) for (const x of [0.16, w / h - 0.16]) dot(g, x * h, h / 2, h * 0.03);
};

const notice = (lines: Lines, seed: number, write = false, ink = DARK): Draw => (g, w, h) => {
  sheet(g, w, h, '#aaa488', seed);
  say(g, w, h, ink, TYPED, lines);
  if (write) scribble(g, w, h, 0.36, 0.93, 9, undefined, seed);
};

/** Written with a finger. */
const smear = (text: string, height: number, colour: string, seed: number, up = false): Draw => (g, w, h) => {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = colour;
  const roll = dice(seed);
  const size = h * height;
  g.font = `${size}px "${HAND}", cursive`;
  const total = g.measureText(text).width;
  let x = (w - total) / 2;
  for (const letter of text) {
    const wide = g.measureText(letter).width;
    g.save();
    g.translate(x + wide / 2, h * 0.45 + roll(-0.03, 0.03) * h);
    g.rotate(roll(-0.09, 0.09));
    g.strokeStyle = colour;
    g.lineWidth = size * 0.045;
    g.strokeText(letter, 0, 0);
    g.fillText(letter, 0, 0);
    g.restore();
    if (letter !== ' ' && roll() > 0.45) {
      const long = h * roll(0.1, 0.34);
      g.fillRect(x + wide * roll(0.3, 0.7), h * 0.5 - (up ? long + size * 0.2 : -size * 0.15), size * 0.035, long);
    }
    x += wide;
  }
};

const hand: Draw = (g, w, h) => {
  g.fillStyle = 'rgba(12,8,6,0.9)';
  g.strokeStyle = g.fillStyle;
  g.lineCap = 'round';
  dot(g, w * 0.5, h * 0.68, w * 0.26, h * 0.2);
  const fingers = [[0.3, 0.58, 0.17, 0.27], [0.43, 0.5, 0.39, 0.1], [0.56, 0.5, 0.58, 0.07], [0.68, 0.55, 0.76, 0.16], [0.72, 0.72, 0.93, 0.5]] as const;
  g.lineWidth = w * 0.115;
  for (const [ax, ay, bx, by] of fingers) {
    g.beginPath();
    g.moveTo(w * ax, h * ay);
    g.lineTo(w * bx, h * by);
    g.stroke();
  }
  // Skin has lines, and it slid.
  g.globalCompositeOperation = 'destination-out';
  const roll = dice(5);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(0,0,0,${roll(0.15, 0.6)})`;
    blob(g, roll(0, w), roll(0, h), w * roll(0.02, 0.07), roll);
  }
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(12,8,6,0.3)';
  g.fillRect(w * 0.3, h * 0.8, w * 0.4, h * 0.2);
};

const scratches = (count: number, seed: number, colour = '214,206,184'): Draw => (g, w, h) => {
  const roll = dice(seed);
  for (let i = 0; i < count; i++) {
    const [x, y] = [roll(0.05, 0.9) * w, roll(0, 0.55) * h];
    for (let k = 0; k < 4; k++) {
      g.strokeStyle = `rgba(${colour},${roll(0.3, 0.85)})`;
      g.lineWidth = roll(1, 2.4);
      g.beginPath();
      g.moveTo(x + k * w * 0.035, y + roll(0, 0.04) * h);
      g.quadraticCurveTo(x + k * w * 0.03 + w * 0.02, y + h * 0.2, x + k * w * 0.035 + roll(-0.03, 0.04) * w, y + roll(0.25, 0.45) * h);
      g.stroke();
    }
  }
};

const tally: Draw = (g, w, h) => {
  const roll = dice(14);
  g.lineWidth = 2.2;
  for (let i = 0; i < 41; i++) {
    const [five, k, row] = [Math.floor(i / 5) % 3, i % 5, Math.floor(i / 15)];
    const [x, y] = [w * (0.06 + five * 0.32), h * (0.05 + row * 0.33)];
    g.strokeStyle = `rgba(222,214,192,${roll(0.55, 0.95)})`;
    g.beginPath();
    if (k === 4) {
      g.moveTo(x - w * 0.02, y + h * 0.2);
      g.lineTo(x + w * 0.24, y + h * 0.04);
    } else {
      g.moveTo(x + k * w * 0.06 + roll(-2, 2), y);
      g.lineTo(x + k * w * 0.06 + roll(-2, 2), y + h * 0.24);
    }
    g.stroke();
  }
};

const crack = (seed: number): Draw => (g, w, h) => {
  const roll = dice(seed);
  const run = (x: number, y: number, a: number, long: number, wide: number): void => {
    while (long > 0 && wide > 0.5) {
      const [ex, ey] = [x + Math.cos(a) * w * 0.05, y + Math.sin(a) * w * 0.05];
      for (const [off, colour] of [[1.6, 'rgba(200,205,185,0.25)'], [0, 'rgba(8,8,6,0.8)']] as const) {
        g.strokeStyle = colour;
        g.lineWidth = wide;
        g.beginPath();
        g.moveTo(x + off, y + off);
        g.lineTo(ex + off, ey + off);
        g.stroke();
      }
      [x, y] = [ex, ey];
      a += roll(-0.55, 0.55);
      long -= 0.05;
      wide *= 0.965;
      if (roll() > 0.8) run(x, y, a + (roll() > 0.5 ? 0.9 : -0.9), long * 0.6, wide * 0.6);
    }
  };
  run(w * 0.5, 0, 1.5, 1.3, 4);
  run(w * 0.42, h * 0.2, 2.4, 0.5, 2.5);
};

const stain: Draw = (g, w, h) => {
  const roll = dice(23);
  for (let i = 0; i < 9; i++) {
    const [x, y, r] = [w * roll(0.33, 0.67), h * roll(0.33, 0.67), w * roll(0.12, 0.3)];
    const ring = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    ring.addColorStop(0, 'rgba(60,42,18,0.10)');
    ring.addColorStop(0.86, 'rgba(66,44,18,0.24)');
    ring.addColorStop(0.95, 'rgba(48,30,10,0.42)');
    ring.addColorStop(1, 'rgba(48,30,10,0)');
    g.fillStyle = ring;
    g.fillRect(0, 0, w, h);
  }
};

const puddle: Draw = (g, w, h) => {
  const roll = dice(29);
  g.filter = `blur(${w * 0.008}px)`;
  g.fillStyle = 'rgba(3,7,9,0.62)';
  for (let i = 0; i < 6; i++) blob(g, w * roll(0.32, 0.68), h * roll(0.38, 0.62), w * roll(0.12, 0.24), roll);
  g.filter = 'none';
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = 'rgba(150,185,195,0.4)';
  g.lineWidth = 1.5;
  for (const r of [0.05, 0.09, 0.14]) {
    g.beginPath();
    g.ellipse(w * 0.47, h * 0.5, w * r, h * r * 0.9, 0, 0.3, 4.6);
    g.stroke();
  }
};

/** A record that was nearly burnt. */
const burnt = (seed: number): Draw => (g, w, h) => {
  sheet(g, w, h, '#b9ab86', seed);
  say(g, w, h, 'rgba(30,24,18,0.8)', TYPED, [['WARD NINE', 0.12, 0.075]]);
  scribble(g, w, h, 0.22, 0.92, 11, undefined, seed);
  const roll = dice(seed);
  const [ex, ey] = [roll() > 0.5 ? w : 0, roll() > 0.4 ? h : 0];
  const heat = g.createRadialGradient(ex, ey, w * 0.45, ex, ey, w * 0.95);
  heat.addColorStop(0, 'rgba(10,6,3,1)');
  heat.addColorStop(0.5, 'rgba(50,26,8,0.75)');
  heat.addColorStop(1, 'rgba(90,50,10,0)');
  g.fillStyle = heat;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) blob(g, ex + roll(-0.5, 0.5) * w, ey + roll(-0.4, 0.4) * h, w * roll(0.12, 0.3), roll);
};

const ash: Draw = (g, w, h) => {
  const roll = dice(37);
  for (let i = 0; i < 90; i++) {
    const [a, r] = [roll(0, 6.28), roll(0, 0.44)];
    g.fillStyle = `rgba(${i % 4 ? '14,12,11' : '120,114,104'},${roll(0.2, 0.7)})`;
    blob(g, w * (0.5 + Math.cos(a) * r), h * (0.5 + Math.sin(a) * r), w * roll(0.006, 0.035), roll);
  }
};

/** Where the ceiling fell in: night between the broken laths. */
const hole: Draw = (g, w, h) => {
  const roll = dice(51);
  g.beginPath();
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const r = i % 2 ? roll(0.36, 0.43) : roll(0.42, 0.49);
    g.lineTo(w * (0.5 + Math.cos(a) * r), h * (0.5 + Math.sin(a) * r));
  }
  g.closePath();
  g.clip();
  const sky = g.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#0b1524');
  sky.addColorStop(1, '#1b3044');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(222,234,255,${roll(0.3, 1)})`;
    dot(g, roll(0, w), roll(0, h), roll(0.5, 1.7));
  }
};

/** Moonlight on the floor, with bars across it, and somebody's washing. */
const moonlight: Draw = (g, w, h) => {
  const light = 'rgba(120,165,195,0.075)';
  g.filter = `blur(${w * 0.012}px)`;
  g.fillStyle = light;
  g.beginPath();
  for (const [x, y] of [[0.12, 0.06], [0.88, 0.06], [0.98, 0.94], [0.02, 0.94]] as const) g.lineTo(w * x, h * y);
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  for (let i = 1; i < 5; i++) {
    g.beginPath();
    for (const [t, y] of [[-0.008, 0], [0.008, 0], [0.014, 1], [-0.014, 1]] as const) g.lineTo(w * (0.5 + (i / 5 - 0.5) * (y ? 0.96 : 0.76) + t), h * y);
    g.fill();
  }
  // A line of nightgowns, somewhere out there.
  g.fillRect(0, h * 0.3, w, h * 0.012);
  for (const x of [0.28, 0.52, 0.76]) {
    g.beginPath();
    for (const [dx, y] of [[-0.09, 0.31], [0.09, 0.31], [0.1, 0.42], [0.05, 0.4], [0.08, 0.72], [-0.08, 0.7], [-0.05, 0.4], [-0.1, 0.42]] as const) g.lineTo(w * (x + dx), h * y);
    g.fill();
  }
  g.filter = 'none';
  g.globalCompositeOperation = 'source-over';
};

const eyes: Draw = (g, w, h) => {
  sheet(g, w, h, '#aeac9b', 61);
  const rows = ['E', 'F P', 'T O Z', 'L P E D', 'P E C F D', 'E D F C Z P'];
  let y = 0.14;
  rows.forEach((row, i) => {
    const size = [0.2, 0.13, 0.095, 0.07, 0.05, 0.038][i]!;
    say(g, w, h, DARK, TYPED, [[row, y, size]]);
    y += size * 0.62 + ([0.13, 0.095, 0.07, 0.05, 0.038, 0][i + 1] ?? 0) * 0.62 + 0.035;
  });
  g.fillStyle = '#9c2a20';
  g.fillRect(w * 0.2, h * 0.72, w * 0.6, h * 0.01);
  say(g, w, h, '#9c2a20', TYPED, [['Look at the letters.', 0.8, 0.042], ['Do not look at the doctor.', 0.87, 0.042]]);
};

const diploma = (seed: number): Draw => (g, w, h) => {
  g.fillStyle = '#1c120a';
  g.fillRect(0, 0, w, h);
  const [ix, iy] = [w * 0.07, w * 0.07];
  g.save();
  g.translate(ix, iy);
  sheet(g, w - 2 * ix, h - 2 * iy, '#d9cfae', seed);
  say(g, w - 2 * ix, h - 2 * iy, DARK, TYPED, [['Silas Harrow', 0.3, 0.13]]);
  scribble(g, w - 2 * ix, h - 2 * iy, 0.42, 0.75, 4, undefined, seed);
  g.fillStyle = '#8c2018';
  dot(g, (w - 2 * ix) * 0.78, (h - 2 * iy) * 0.84, h * 0.055);
  g.restore();
  // The glass is broken.
  g.strokeStyle = 'rgba(235,240,240,0.5)';
  g.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.moveTo(w * 0.36, h * 0.3);
    g.lineTo(w * (0.36 + Math.cos(i * 0.9 + seed) * 0.6), h * (0.3 + Math.sin(i * 0.9 + seed) * 0.7));
    g.stroke();
  }
};

const arrow = (g: Pen, w: number, h: number): void => {
  g.fillStyle = '#8c2a20';
  g.fillRect(w * 0.2, h * 0.86, w * 0.5, h * 0.025);
  g.beginPath();
  g.moveTo(w * 0.7, h * 0.835);
  g.lineTo(w * 0.82, h * 0.8725);
  g.lineTo(w * 0.7, h * 0.91);
  g.fill();
};

/** Papers thrown about a floor, never under the furniture along the walls. */
const thrown = (seed: number, count: number, x: [number, number], z: [number, number], y = 0.006): Spot[] => {
  const roll = dice(seed);
  return Array.from({ length: count }, (_, i): Spot => ({ at: [roll(...x), y + i * 0.0012, roll(...z)], face: 'up', turn: roll(0, 6.28), curl: roll(0, 0.03), scale: roll(0.85, 1.1) }));
};

const beds: [number, -1 | 1, number][] = [[1, -1, -4], [3, -1, -1], [2, -1, 2], [4, 1, 2], [5, 1, -1], [6, 1, -3.4]];
const wall = (side: -1 | 1): 'e' | 'w' => (side < 0 ? 'e' : 'w');
const BLOOD = 'rgba(92,14,10,0.88)';

export const wardSigns: Sign[] = [
  ...beds.map(([n, side, z]): Sign => ({ size: [0.24, 0.24], draw: plate(String(n), 0.75), spots: [{ at: [side * 4.985, 1.53, z], face: wall(side) }] })),
  ...Array.from({ length: 9 }, (_, i): Sign => ({
    size: [0.068, 0.1], sharp: 700, draw: plate(String(i + 1), 0.85),
    spots: [{ at: [5.5 + (i % 3), 1.7 - Math.floor(i / 3) * 0.6, -7.268], face: 's' }],
  })),

  // Doors.
  { size: [1.5, 0.36], draw: plate('WARD NINE', 0.62, '#1f3a31', '#dfe6d8'), spots: [{ at: [0, 2.86, 7.985], face: 'n' }] },
  { size: [1.1, 0.26], draw: plate('TREATMENT', 0.62), spots: [{ at: [-4.985, 2.66, 3.65], face: 'e' }] },
  { size: [1.1, 0.26], draw: plate('MORTUARY', 0.62), spots: [{ at: [4.98, 2.72, -5.5], face: 'w' }] },
  { size: [0.8, 0.26], draw: plate('LINEN', 0.62), spots: [{ at: [-4.985, 2.66, -5.9], face: 'e' }] },
  { size: [0.9, 0.26], draw: plate('RECORDS', 0.62), spots: [{ at: [2.6, 2.66, -7.985], face: 's' }] },
  { size: [0.8, 0.26], draw: plate('OFFICE', 0.62), spots: [{ at: [4.985, 2.66, 3.5], face: 'w' }] },
  {
    size: [0.46, 0.2], sharp: 420,
    draw: (g, w, h) => {
      plate('', 0.5, '#6d5a2c', '#17110a')(g, w, h);
      say(g, w, h, '#17110a', TYPED, [['DR S. HARROW', 0.4, 0.27], ['PRIVATE', 0.72, 0.2]]);
    },
    spots: [{ at: [4.985, 1.68, 4.4], face: 'w' }],
  },

  // Notices.
  {
    size: [0.5, 0.34], sharp: 420, hideIf: 'open:exit',
    draw: notice([['This door will be', 0.26, 0.14], ['opened when the', 0.46, 0.14], ['record is complete.', 0.66, 0.14]], 3),
    spots: [{ at: [0, 1.68, 8.025], face: 'n', turn: -0.03 }],
  },
  {
    size: [0.44, 0.6], sharp: 420,
    draw: (g, w, h) => {
      notice([['FIRE DRILL', 0.13, 0.1], ['1. Stay in your bed.', 0.3, 0.058], ['2. Do not call out.', 0.42, 0.058], ['3. Doctor will come', 0.54, 0.058], ['to you in turn.', 0.62, 0.058], ['THIS WAY OUT', 0.77, 0.07]], 5)(g, w, h);
      arrow(g, w, h);
    },
    spots: [{ at: [1.3, 1.65, 7.985], face: 'n', turn: 0.02 }],
  },
  {
    size: [0.5, 0.62], sharp: 400,
    draw: notice([['VISITING HOURS', 0.13, 0.085], ['Sunday', 0.32, 0.075], ['2.00 to 2.15', 0.44, 0.075], ['Ward Nine:', 0.65, 0.075], ['none', 0.78, 0.1]], 7),
    spots: [{ at: [-1.35, 1.68, 7.985], face: 'n', turn: -0.02 }, { at: [4.985, 1.75, 5.3], face: 'w', turn: 0.03 }],
  },
  { size: [0.5, 0.34], sharp: 400, draw: notice([['QUIET', 0.36, 0.34], ['They can hear you.', 0.74, 0.13]], 9), spots: [{ at: [-4.985, 1.75, 4.45], face: 'e', turn: 0.02 }, { at: [-1.75, 1.8, -7.985], face: 's', turn: -0.03 }] },
  { size: [0.6, 0.95], sharp: 330, draw: eyes, spots: [{ at: [-10.985, 1.75, 5], face: 'e' }] },
  { size: [0.55, 0.36], sharp: 380, draw: notice([['PATIENTS WILL NOT', 0.3, 0.15], ['SPEAK UNLESS', 0.5, 0.15], ['SPOKEN TO', 0.7, 0.15]], 13), spots: [{ at: [-9.35, 1.85, 7.985], face: 'n', turn: 0.01 }] },
  { size: [0.5, 0.3], sharp: 380, draw: plate('NO LIGHT WITHOUT CAUSE', 0.17), spots: [{ at: [-5.25, 1.75, 4.75], face: 'w' }] },
  { size: [0.6, 0.3], sharp: 380, draw: plate('WASH DOWN AFTER USE', 0.17), spots: [{ at: [8.985, 1.9, -6.7], face: 'w' }] },
  { size: [0.46, 0.36], sharp: 420, draw: diploma(2), spots: [{ at: [7.05, 1.85, 5.985], face: 'n', turn: 0.03 }] },
  { size: [0.4, 0.32], sharp: 420, draw: diploma(5), spots: [{ at: [7.65, 1.8, 5.985], face: 'n', turn: -0.05 }, { at: [6.3, 1.8, 1.115], face: 's' }] },
  {
    // The porter's card, on its nail.
    size: [0.17, 0.24], sharp: 600,
    draw: (g, w, h) => {
      sheet(g, w, h, '#b9ad86', 71);
      scribble(g, w, h, 0.14, 0.92, 8, 'rgba(28,26,24,0.75)', 72);
      g.fillStyle = '#0d0c0a';
      dot(g, w / 2, h * 0.06, w * 0.035);
      g.fillStyle = 'rgba(20,16,10,0.35)';
      dot(g, w * 0.8, h * 0.8, w * 0.13, h * 0.12);
    },
    spots: [{ at: [-4.971, 1.5, 1.12], face: 'e' }],
  },
  {
    size: [0.22, 0.31], sharp: 450, hideIf: 'clue:fire-report',
    draw: (g, w, h) => {
      notice([['REPORT', 0.13, 0.09]], 17, true)(g, w, h);
      const heat = g.createLinearGradient(0, 0, w * 0.35, 0);
      heat.addColorStop(0, '#0d0704');
      heat.addColorStop(1, 'rgba(70,35,10,0)');
      g.fillStyle = heat;
      g.fillRect(0, 0, w, h);
    },
    spots: [{ at: [4.3, 2.215, 7.3], face: 'up', turn: 1.3, curl: 0.02 }],
  },

  // What was written on the walls, by hand and by nail.
  { size: [2.5, 0.5], sharp: 260, hideIf: 'night', draw: smear('HE WROTE IT DOWN', 0.62, BLOOD, 4), spots: [{ at: [0, 1.82, -7.982], face: 's' }] },
  { size: [2.5, 0.7], sharp: 260, showIf: 'night', draw: smear('HE WROTE IT DOWN', 0.44, 'rgba(120,14,8,0.95)', 4, true), spots: [{ at: [0, 1.86, -7.982], face: 's' }] },
  { size: [1.7, 0.42], sharp: 260, showIf: 'rounds', draw: smear('AND SO DID I', 0.62, BLOOD, 9), spots: [{ at: [0.1, 1.52, -7.98], face: 's', scale: 0.85 }] },
  { size: [1.7, 0.34], sharp: 260, showIf: 'rounds', draw: smear('stand up straight', 0.7, 'rgba(24,20,16,0.8)', 19), spots: [{ at: [4.984, 1.62, 1.12], face: 'w', scale: 0.55 }] },
  { size: [0.42, 0.5], draw: scratches(6, 3), spots: [{ at: [4.984, 1, 2.7], face: 'w' }, { at: [-5.206, 1.3, -5.14], face: 'w', scale: 0.62 }, { at: [-5.206, 0.92, -5.14], face: 'w', scale: 0.62, turn: 0.1 }, { at: [-5.206, 0.52, -5.14], face: 'w', scale: 0.62, turn: -0.1 }] },
  { size: [0.42, 0.42], draw: tally, spots: [{ at: [4.984, 0.62, 1.35], face: 'w' }, { at: [-4.984, 0.72, -3.42], face: 'e' }] },
  {
    size: [0.2, 0.24], sharp: 400, showIf: 'night', draw: hand,
    spots: ([[1.55, -5.13, 0.1], [1.24, -5.02, -0.2], [0.86, -5.1, 0.25], [0.44, -4.98, -0.5], [1.42, -6.68, 0.2], [1.02, -6.78, -0.1], [2.5, -6.2, 0.6]] as const).map(([y, z, turn]): Spot => ({ at: [-4.982, y, z], face: 'e', turn })),
  },
  { size: [0.2, 0.24], sharp: 200, showIf: 'night', draw: hand, spots: [{ at: [1.8, 1.4, -7.98], face: 's', turn: 0.3 }, { at: [1.72, 1.05, -7.98], face: 's', turn: -0.2 }, { at: [3.42, 1.3, -7.98], face: 's' }, { at: [-0.98, 1.2, 7.982], face: 'n', turn: 0.2 }, { at: [1, 0.8, 7.982], face: 'n', turn: -0.3 }] },

  // Damp, cracks and water.
  { size: [1, 1.3], sharp: 200, draw: crack(3), spots: [{ at: [-3.4, 2.72, -7.984], face: 's' }, { at: [4.984, 2.75, -2], face: 'w' }, { at: [-4.984, 2.75, 1.9], face: 'e' }, { at: [2.6, 2.75, 7.984], face: 'n' }, { at: [-1, 3.392, 4], face: 'down', scale: 1.6 }] },
  { size: [1, 1.3], sharp: 200, draw: crack(8), spots: [{ at: [4.984, 2.75, 7], face: 'w' }, { at: [-4.984, 2.8, -0.4], face: 'e' }, { at: [1.6, 3.392, -5], face: 'down', turn: 1, scale: 1.8 }, { at: [8.984, 2.7, 1.9], face: 'w' }] },
  {
    size: [1.8, 1.8], sharp: 120, draw: stain,
    spots: [{ at: [-3.4, 3.394, -6], face: 'down', scale: 1.3 }, { at: [2.4, 3.394, -1.2], face: 'down', turn: 1 }, { at: [-2.3, 3.394, 1.6], face: 'down', turn: 2.4 }, { at: [3.2, 3.394, 5.4], face: 'down', turn: 4 }, { at: [6.3, 3.394, 4.6], face: 'down', turn: 2 }, { at: [7.6, 3.394, -4.4], face: 'down', turn: 3 }],
  },
  {
    size: [1.5, 1.1], sharp: 150, draw: puddle,
    spots: [{ at: [-1.9, 0.006, -5.6], face: 'up' }, { at: [2.3, 0.006, -1.1], face: 'up', turn: 1.4, scale: 0.8 }, { at: [-2.1, 0.006, 1.7], face: 'up', turn: 2.7, scale: 1.1 }, { at: [6.2, 0.006, -3.9], face: 'up', turn: 0.6, scale: 0.9 }, { at: [-7.3, 0.006, 3.6], face: 'up', turn: 2, scale: 0.7 }],
  },

  // The records office.
  { size: [0.21, 0.3], sharp: 330, draw: burnt(3), spots: [...thrown(6, 12, [-3.2, 3.4], [-12.1, -8.6]), ...thrown(7, 3, [1.7, 3.3], [-7.7, -7])] },
  { size: [0.21, 0.3], sharp: 330, draw: burnt(4), spots: thrown(16, 11, [-3.2, 3.4], [-12.1, -8.6], 0.007) },
  { size: [0.21, 0.3], sharp: 330, draw: burnt(12), spots: [...thrown(26, 10, [-3.2, 3.4], [-12.1, -8.6], 0.008), ...thrown(9, 2, [6.2, 8.3], [2, 3.2])] },
  { size: [1.2, 1.2], sharp: 150, draw: ash, spots: ([[0.8, -11.7], [-2.6, -9.7], [2.9, -10.9], [2.6, -8.7], [-0.6, -10.6]] as const).map(([x, z], i): Spot => ({ at: [x, 0.004, z], face: 'up', turn: i, scale: 1.2 })) },
  { size: [2.1, 2.1], sharp: 230, glow: true, draw: hole, spots: [{ at: [-0.05, 3.44, -9.75], face: 'down' }] },

  // Windows.
  { size: [1.2, 0.8], sharp: 260, glow: true, hideIf: 'night', draw: pane(false, 2), spots: [{ at: [-4.985, 2.45, -2.5], face: 'e' }, { at: [8.985, 2.05, 4.1], face: 'w', scale: 0.8 }] },
  { size: [1.2, 0.8], sharp: 260, glow: true, hideIf: 'night', draw: pane(false, 4), spots: [{ at: [4.985, 2.45, 0.5], face: 'w' }] },
  { size: [1.2, 0.8], sharp: 260, glow: true, showIf: 'night', draw: pane(true, 2), spots: [{ at: [-4.985, 2.45, -2.5], face: 'e' }, { at: [4.985, 2.45, 0.5], face: 'w' }, { at: [8.985, 2.05, 4.1], face: 'w', scale: 0.8 }] },
  { size: [1.7, 2], sharp: 120, glow: true, hideIf: 'night', draw: moonlight, spots: [{ at: [-1.9, 0.009, -2.5], face: 'up', turn: Math.PI / 2 }, { at: [1.9, 0.009, 0.5], face: 'up', turn: -Math.PI / 2 }] },
];
