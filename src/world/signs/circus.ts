import { dice } from '../decor/kit.ts';
import { blob, dot, frame, HAND, pane, RYE, say, scribble, sheet, starAt, stencil, type Draw, type Pen, type Sign, type Spot } from './draw.ts';

const RED = '#8c1f1c';
const INK = '#2b1c14';
const GOLD = '#d9a520';

type Lines = [string, number, number][];

/** A printed bill: a double frame, big words above and below, and a picture between them. */
const bill = (paper: string, colour: string, top: Lines, bottom: Lines, picture: (g: Pen, x: number, y: number, s: number) => void, seed: number): Draw => (g, w, h) => {
  sheet(g, w, h, paper, seed);
  frame(g, w, h, colour, 0.035, 0.018);
  frame(g, w, h, colour, 0.065, 0.006);
  g.fillStyle = 'rgba(190,130,40,0.32)';
  starAt(g, w / 2, h * 0.53, w * 0.42, 18, 0.7);
  picture(g, w / 2, h * 0.53, w);
  say(g, w, h, colour, RYE, top);
  say(g, w, h, INK, RYE, bottom);
  // Torn off corner.
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.moveTo(w, h);
  g.lineTo(w, h - w * 0.09);
  g.lineTo(w - w * 0.04, h - w * 0.05);
  g.lineTo(w - w * 0.11, h);
  g.fill();
  g.globalCompositeOperation = 'source-over';
};

/** Barnaby Vane, as he likes to be seen: hat, collar, moustache. */
function vane(g: Pen, x: number, y: number, s: number): void {
  g.fillStyle = '#7d1616';
  g.beginPath();
  g.moveTo(x - s * 0.26, y + s * 0.34);
  g.quadraticCurveTo(x - s * 0.24, y + s * 0.13, x, y + s * 0.12);
  g.quadraticCurveTo(x + s * 0.24, y + s * 0.13, x + s * 0.26, y + s * 0.34);
  g.fill();
  g.fillStyle = '#efe6cf';
  g.beginPath();
  g.moveTo(x - s * 0.07, y + s * 0.11);
  g.lineTo(x + s * 0.07, y + s * 0.11);
  g.lineTo(x, y + s * 0.34);
  g.fill();
  g.fillStyle = '#d9a077';
  dot(g, x, y, s * 0.105, s * 0.14);
  g.fillStyle = '#17120f';
  g.fillRect(x - s * 0.105, y - s * 0.35, s * 0.21, s * 0.25);
  dot(g, x, y - s * 0.1, s * 0.18, s * 0.028);
  g.fillStyle = RED;
  g.fillRect(x - s * 0.105, y - s * 0.15, s * 0.21, s * 0.035);
  g.fillStyle = '#17120f';
  for (const k of [-1, 1]) {
    dot(g, x + k * s * 0.042, y - s * 0.02, s * 0.011, s * 0.015);
    dot(g, x + k * s * 0.045, y + s * 0.055, s * 0.05, s * 0.016, k * 0.25);
    g.strokeStyle = '#17120f';
    g.lineWidth = s * 0.012;
    g.beginPath();
    g.arc(x + k * s * 0.1, y + s * 0.045, s * 0.022, k > 0 ? 1.5 : 1.6, k > 0 ? 5.6 : -2.4, k < 0);
    g.stroke();
  }
  dot(g, x - s * 0.03, y + s * 0.16, s * 0.032, s * 0.02, 0.4);
  dot(g, x + s * 0.03, y + s * 0.16, s * 0.032, s * 0.02, -0.4);
}

function strongman(g: Pen, x: number, y: number, s: number): void {
  g.strokeStyle = g.fillStyle = '#d3976c';
  g.lineCap = 'round';
  g.lineWidth = s * 0.075;
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + k * s * 0.09, y + s * 0.04);
    g.lineTo(x + k * s * 0.23, y - s * 0.03);
    g.lineTo(x + k * s * 0.19, y - s * 0.21);
    g.stroke();
  }
  dot(g, x, y - s * 0.06, s * 0.062, s * 0.076);
  g.fillRect(x - s * 0.11, y + s * 0.01, s * 0.22, s * 0.1);
  g.fillStyle = '#7a4a22';
  g.beginPath();
  g.moveTo(x - s * 0.12, y + s * 0.02);
  g.lineTo(x + s * 0.11, y + s * 0.12);
  g.lineTo(x + s * 0.1, y + s * 0.3);
  g.lineTo(x - s * 0.1, y + s * 0.3);
  g.fill();
  g.fillStyle = INK;
  g.fillRect(x - s * 0.34, y - s * 0.262, s * 0.68, s * 0.022);
  for (const k of [-1, 1]) dot(g, x + k * s * 0.33, y - s * 0.25, s * 0.085);
  dot(g, x, y - s * 0.035, s * 0.045, s * 0.013);
}

function clown(g: Pen, x: number, y: number, s: number): void {
  g.fillStyle = '#d2541e';
  for (const k of [-1, 1]) {
    dot(g, x + k * s * 0.19, y - s * 0.03, s * 0.1);
    dot(g, x + k * s * 0.17, y - s * 0.13, s * 0.08);
  }
  g.fillStyle = '#f3ead6';
  dot(g, x, y, s * 0.18, s * 0.21);
  g.fillStyle = '#27458a';
  for (const k of [-1, 1]) starAt(g, x + k * s * 0.075, y - s * 0.055, s * 0.05, 4, 0.35);
  g.fillStyle = RED;
  dot(g, x, y + s * 0.03, s * 0.045);
  g.strokeStyle = RED;
  g.lineWidth = s * 0.022;
  g.beginPath();
  g.arc(x, y + s * 0.03, s * 0.12, 0.45, Math.PI - 0.45);
  g.stroke();
  g.fillStyle = '#27458a';
  g.beginPath();
  g.moveTo(x - s * 0.07, y - s * 0.19);
  g.lineTo(x + s * 0.03, y - s * 0.4);
  g.lineTo(x + s * 0.09, y - s * 0.18);
  g.fill();
  g.fillStyle = GOLD;
  dot(g, x + s * 0.03, y - s * 0.4, s * 0.03);
}

const elsa: Draw = (g, w, h) => {
  sheet(g, w, h, '#e7d5a8', 5);
  frame(g, w, h, RED, 0.03, 0.022);
  say(g, w, h, RED, RYE, [['THE', 0.1, 0.075], ['FLYING', 0.2, 0.12], ['ELSA', 0.345, 0.19]]);
  say(g, w, h, INK, RYE, [['one night only', 0.735, 0.055], ['Saturday 14th October', 0.82, 0.052]]);
  g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = w * 0.01;
  const line = (...points: [number, number][]): void => {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(w * x, h * y);
    g.stroke();
  };
  line([0.06, 0.672], [0.94, 0.655]);
  line([0.22, 0.555], [0.78, 0.53]); // her balancing pole
  line([0.44, 0.662], [0.49, 0.61], [0.56, 0.66]);
  line([0.4, 0.55], [0.5, 0.52], [0.6, 0.545]);
  g.fillStyle = RED;
  g.beginPath();
  for (const [x, y] of [[0.47, 0.515], [0.53, 0.515], [0.585, 0.612], [0.415, 0.615]] as const) g.lineTo(w * x, h * y);
  g.fill();
  g.fillStyle = INK;
  dot(g, w * 0.5, h * 0.488, w * 0.036);
  // The red pencil.
  g.strokeStyle = '#c01810';
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.82, w * 0.45, h * 0.045, -0.03, 0.3, Math.PI * 2 + 0.6);
  g.stroke();
  say(g, w, h, '#c01810', HAND, [['one year', 0.92, 0.1]]);
};

const painted = (words: string, ground: string, colour: string): Draw => (g, w, h) => {
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);
  frame(g, w, h, GOLD, 0.02, 0.012);
  say(g, w, h, colour, RYE, [[words, 0.55, 0.52]]);
};

const chalk = (words: Lines, turn = 0): Draw => (g, w, h) => {
  g.translate(w / 2, h / 2);
  g.rotate(turn);
  g.translate(-w / 2, -h / 2);
  say(g, w, h, 'rgba(236,230,214,0.85)', HAND, words);
};

/** A shoe much too long for anybody. */
const footprint: Draw = (g, w, h) => {
  g.fillStyle = 'rgba(226,220,204,0.5)';
  dot(g, w * 0.5, h * 0.3, w * 0.45, h * 0.27);
  dot(g, w * 0.5, h * 0.83, w * 0.3, h * 0.13);
  g.globalCompositeOperation = 'destination-out';
  const roll = dice(8);
  for (let i = 0; i < 12; i++) blob(g, roll(0, w), roll(0, h), w * roll(0.04, 0.12), roll);
};

const steps: Spot[] = Array.from({ length: 13 }, (_, i): Spot => {
  // From the stool to the rug, and once round it.
  const side = i % 2 ? 0.13 : -0.13;
  if (i < 5) return { at: [-2.55 + i * 0.3 + side * 0.8, 0.009, -4.4 + i * 0.44 - side * 0.5], face: 'up', turn: Math.PI + 0.6 };
  const a = Math.PI * 1.22 - (i - 5) * 0.62;
  const r = 1.45 + side;
  return { at: [Math.cos(a) * r, 0.012, Math.sin(a) * r], face: 'up', turn: -a + Math.PI };
});

const rug: Draw = (g, w, h) => {
  const c = w / 2;
  for (const [r, colour] of [[0.5, '#3a0a0c'], [0.485, '#a8792a'], [0.465, '#5c1013'], [0.385, '#a8792a'], [0.375, '#1f2e55'], [0.27, '#a8792a'], [0.262, '#5c1013']] as const) {
    g.fillStyle = colour;
    dot(g, c, h / 2, r * w);
  }
  g.fillStyle = '#b98a36';
  starAt(g, c, h / 2, w * 0.235, 8, 0.45);
  g.fillStyle = '#5c1013';
  starAt(g, c, h / 2, w * 0.13, 8, 0.45);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.fillStyle = i % 2 ? '#c9b581' : '#a8792a';
    starAt(g, c + Math.cos(a) * w * 0.425, c + Math.sin(a) * w * 0.425, w * 0.026);
    if (i % 2) starAt(g, c + Math.cos(a) * w * 0.322, c + Math.sin(a) * w * 0.322, w * 0.03, 4, 0.3);
  }
  // Worn thin where people cross it.
  const roll = dice(12);
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(${i % 2 ? '30,18,12' : '150,125,90'},0.1)`;
    blob(g, roll(0, w), roll(0, h), w * roll(0.03, 0.14), roll);
  }
};

const portrait: Draw = (g, w, h) => {
  const back = g.createRadialGradient(w * 0.5, h * 0.4, w * 0.1, w * 0.5, h * 0.5, h * 0.7);
  back.addColorStop(0, '#8a6a34');
  back.addColorStop(1, '#1d1209');
  g.fillStyle = back;
  g.fillRect(0, 0, w, h);
  vane(g, w * 0.5, h * 0.55, w * 1.25);
  g.fillStyle = GOLD;
  for (const [x, y] of [[0.28, 0.84], [0.35, 0.87], [0.66, 0.86]] as const) starAt(g, w * x, h * y, w * 0.035);
};

/** One of his photographs: himself, shaking hands with himself. */
const photograph = (kind: number): Draw => (g, w, h) => {
  g.fillStyle = '#241408';
  g.fillRect(0, 0, w, h);
  frame(g, w, h, '#a57a30', 0.03, 0.03);
  g.save();
  g.filter = 'sepia(1) saturate(0.7)';
  const i = w * 0.11;
  g.fillStyle = '#6f5a38';
  g.fillRect(i, i, w - 2 * i, h - 2 * i);
  g.beginPath();
  g.rect(i, i, w - 2 * i, h - 2 * i);
  g.clip();
  if (kind === 0) for (const x of [0.32, 0.68]) vane(g, w * x, h * 0.5, w * 0.62);
  else if (kind === 1) vane(g, w * 0.5, h * 0.56, w * 0.95);
  else for (const x of [0.22, 0.5, 0.78]) vane(g, w * x, h * 0.5, w * 0.5);
  g.restore();
};

const label = (words: string, small: string, colour: string, seed: number): Draw => (g, w, h) => {
  sheet(g, w, h, '#d5c290', seed);
  frame(g, w, h, colour, 0.04, 0.02);
  say(g, w, h, colour, RYE, [[words, 0.45, 0.34], [small, 0.8, 0.15]]);
};

const KEYS = ['Bear', 'Horse', 'Lion', 'Moon', 'Seal', 'Star', 'Sun', 'Swallow'];
const COLOURS = ['#6b3b1c', '#7a2320', '#b06a14', '#27457c', '#33566b', '#a8791a', '#c0461c', '#1f3d74'];

const stamps: Spot[] = Array.from({ length: 5 }, (_, i): Spot => ({ at: [[-5.9, -5.2, -6.4, -7.6, -4.9][i]!, 0.007 + i * 0.0006, [0.4, -0.7, -0.9, -22.7, -8.8][i]!], face: 'up', turn: i * 1.3, scale: i === 3 ? 1.5 : 1 }));

const act = (draw: Draw, ...spots: Spot[]): Sign => ({ size: [0.9, 1.25], draw, spots });

export const circusSigns: Sign[] = [
  // Backstage.
  { size: [1, 1.4], draw: elsa, spots: [{ at: [-1.8, 2, -5.98], face: 's' }] },
  act(
    bill('#e2cf9c', '#27457c', [['THE GREAT', 0.105, 0.075], ['VANE', 0.225, 0.15]], [['Master of the Ring', 0.86, 0.055], ['(also the manager)', 0.92, 0.036]], vane, 2),
    { at: [3.9, 2.2, -5.98], face: 's', turn: -0.02 }, { at: [8.97, 2.3, -10.8], face: 'w', turn: 0.03, scale: 1.4 },
  ),
  act(
    bill('#e6d6ae', '#8c4a12', [['GOLIATH', 0.12, 0.115], ['lifts a horse', 0.215, 0.05]], [['twice daily', 0.87, 0.055], ['The horse is willing', 0.925, 0.036]], strongman, 3),
    { at: [3, 2.05, 5.98], face: 'n', turn: 0.015 }, { at: [-6.95, 2.7, -23.97], face: 's', turn: -0.03, scale: 1.3 },
  ),
  act(
    bill('#ead79f', RED, [['CAESAR', 0.12, 0.12], ['King of Lions', 0.215, 0.05]], [['He has never bitten', 0.865, 0.045], ['anyone important', 0.92, 0.045]], (g, x, y, s) => stencil(g, 'lion', x, y, s * 0.6, '#a8611a', '#2b1c14'), 4),
    { at: [6.98, 2.1, -3.7], face: 'w', turn: 0.02 }, { at: [-8.97, 2.2, -7.5], face: 'e', turn: 0.02, scale: 1.3 },
  ),
  act(
    bill('#e8dcb8', '#1e5a3e', [['PIP', 0.14, 0.16]], [['He falls down', 0.84, 0.055], ['so you need not', 0.905, 0.055]], clown, 6),
    { at: [6.98, 2.05, 4.6], face: 'w', turn: -0.02 }, { at: [6.95, 2.7, -23.97], face: 's', turn: 0.02, scale: 1.3 },
  ),
  {
    size: [0.62, 0.86],
    draw: (g, w, h) => {
      sheet(g, w, h, '#d8b23c', 7);
      frame(g, w, h, INK, 0.05, 0.02);
      say(g, w, h, INK, RYE, [['TONIGHT', 0.17, 0.15], ['closing night', 0.34, 0.09], ['LAST', 0.53, 0.19], ['PERFORMANCE', 0.69, 0.095], ['Marigold Circus', 0.85, 0.07]]);
    },
    spots: [
      { at: [5.42, 2.35, -5.98], face: 's', turn: 0.03 }, { at: [-8.97, 2.2, -16.2], face: 'e', turn: -0.03, scale: 1.4 },
      { at: [-6.98, 2.6, -4.75], face: 'e', turn: 0.04 }, { at: [1.75, 2.1, -6.42], face: 'n', turn: 0.05 },
    ],
  },
  {
    size: [0.62, 0.8],
    draw: (g, w, h) => {
      g.fillStyle = '#17323a';
      g.fillRect(0, 0, w, h);
      frame(g, w, h, GOLD, 0.04, 0.02);
      say(g, w, h, '#ecd9a2', RYE, [['ADMISSION', 0.14, 0.11], ['Ringside  2/6', 0.34, 0.085], ['Benches  1/-', 0.47, 0.085], ['Children  6d', 0.6, 0.085], ['Lions  free', 0.73, 0.085], ['No refunds. No exceptions.', 0.89, 0.05]]);
    },
    spots: [{ at: [-1.36, 1.85, 5.98], face: 'n', turn: -0.015 }],
  },
  { size: [0.7, 0.12], sharp: 420, draw: (g, w, h) => say(g, w, h, RED, RYE, [['TICKETS', 0.55, 0.85]]), spots: [{ at: [-2.4, 2, 4.891], face: 'n' }] },
  { size: [0.34, 0.12], sharp: 420, draw: (g, w, h) => say(g, w, h, INK, RYE, [['CLOSED', 0.55, 0.7]]), spots: [{ at: [-2.4, 1.62, 4.944], face: 'n', turn: -0.06 }] },
  { size: [1.9, 0.4], draw: painted('Stage door', '#2a1a12', '#f2cf6a'), spots: [{ at: [0, 2.82, 5.98], face: 'n' }] },
  { size: [0.72, 0.3], draw: (g, w, h) => say(g, w, h, '#e9c45e', RYE, [['Pip', 0.52, 0.8]]), spots: [{ at: [-3.85, 2.12, -5.98], face: 's', turn: 0.05 }] },
  { size: [0.72, 0.4], sharp: 420, draw: (g, w, h) => say(g, w, h, 'rgba(196,28,40,0.9)', HAND, [['Smile', 0.28, 0.5], ['anyway', 0.72, 0.5]]), spots: [{ at: [-3.27, 1.44, -5.742], face: 's', turn: 0.08 }] },
  {
    // Notes to himself, stuck round the glass.
    size: [0.15, 0.12], sharp: 700,
    draw: (g, w, h) => {
      sheet(g, w, h, '#efe3b8', 9);
      say(g, w, h, INK, HAND, [['new joke', 0.3, 0.3], ['(find one)', 0.7, 0.28]]);
    },
    spots: [{ at: [-3.55, 1.13, -5.735], face: 's', turn: 0.14 }],
  },
  {
    size: [0.17, 0.12], sharp: 700,
    draw: (g, w, h) => {
      g.fillStyle = '#d8cbaa';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#8d7750';
      g.fillRect(w * 0.06, h * 0.08, w * 0.88, h * 0.84);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i % 2 ? '#4a3820' : '#352614';
        dot(g, w * (0.17 + i * 0.11), h * 0.84, w * 0.065, h * 0.34);
        g.fillStyle = '#d6bd92';
        dot(g, w * (0.17 + i * 0.11), h * (0.42 + (i % 2) * 0.05), w * 0.035, h * 0.065);
      }
    },
    spots: [{ at: [-2.9, 1.08, -5.735], face: 's' }],
  },
  { size: [4.1, 4.1], sharp: 180, draw: rug, spots: [{ at: [0, 0.006, 0], face: 'up' }] },
  { size: [0.14, 0.36], sharp: 200, draw: footprint, spots: steps },
  { size: [0.8, 0.3], draw: chalk([['THIS WAY UP', 0.5, 0.6]], Math.PI), spots: [{ at: [5.89, 0.26, -1.6], face: 'w' }] },
  { size: [0.6, 0.36], draw: chalk([['not mine. G.', 0.5, 0.6]], -0.06), spots: [{ at: [5.89, 0.75, -0.55], face: 'w' }] },
  {
    size: [0.44, 0.36],
    draw: (g, w, h) => {
      chalk([['days dry', 0.82, 0.3]])(g, w, h);
      g.strokeStyle = 'rgba(236,230,214,0.85)';
      g.lineWidth = w * 0.018;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.moveTo(w * (i === 4 ? 0.14 : 0.22 + i * 0.13), h * (i === 4 ? 0.5 : 0.12));
        g.lineTo(w * (i === 4 ? 0.74 : 0.2 + i * 0.13), h * (i === 4 ? 0.2 : 0.56));
        g.stroke();
      }
    },
    spots: [{ at: [5.89, 1.25, 0.55], face: 'w' }],
  },
  {
    size: [0.9, 0.9], sharp: 130,
    draw: (g, w, h) => {
      const roll = dice(21);
      for (let i = 0; i < 260; i++) {
        const [a, r, t] = [roll(0, 6.28), Math.sqrt(roll()) * w * 0.4, roll(0, 3.14)];
        const [x, y, long] = [w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, w * roll(0.03, 0.09)];
        g.strokeStyle = ['#c9a558', '#9a7836', '#e0c47e'][i % 3]!;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x - Math.cos(t) * long, y - Math.sin(t) * long);
        g.lineTo(x + Math.cos(t) * long, y + Math.sin(t) * long);
        g.stroke();
      }
    },
    spots: stamps,
  },
  {
    size: [0.24, 0.3], sharp: 500, hideIf: 'clue:clipping',
    draw: (g, w, h) => {
      sheet(g, w, h, '#d9cda9', 11);
      g.fillStyle = 'rgba(40,32,26,0.85)';
      g.fillRect(w * 0.08, h * 0.07, w * 0.84, h * 0.06);
      g.fillRect(w * 0.08, h * 0.16, w * 0.6, h * 0.05);
      g.fillStyle = 'rgba(70,60,48,0.7)';
      g.fillRect(w * 0.52, h * 0.28, w * 0.4, h * 0.3);
      g.save();
      scribble(g, w * 0.55, h, 0.27, 0.95, 14);
      g.translate(w * 0.45, 0);
      scribble(g, w * 0.55, h, 0.62, 0.95, 7, undefined, 5);
      g.restore();
    },
    spots: [{ at: [6.5, 2.008, 2.6], face: 'up', turn: 0.4, curl: 0.02 }],
  },
  {
    size: [0.24, 0.17], sharp: 500, hideIf: 'clue:ribbons',
    draw: (g, w, h) => {
      sheet(g, w, h * 0.98, '#efe6cc', 13);
      // Knotted together, so that they are in no order at all.
      const ends = ['#b3302a', '#2f8a4e', '#2f62b0', '#e0b83a'];
      g.lineWidth = w * 0.03;
      ends.forEach((colour, i) => {
        g.strokeStyle = colour;
        const a = i * 1.57 + 0.5;
        g.beginPath();
        g.moveTo(w * (0.5 + Math.cos(a) * 0.42), h * (0.5 + Math.sin(a) * 0.46));
        g.quadraticCurveTo(w * (0.5 + Math.cos(a + 0.8) * 0.24), h * (0.5 + Math.sin(a + 0.8) * 0.24), w * 0.5, h * 0.5);
        g.quadraticCurveTo(w * (0.5 + Math.cos(a + 2.4) * 0.26), h * (0.5 + Math.sin(a + 2.4) * 0.3), w * (0.5 + Math.cos(a + 2) * 0.1), h * (0.5 + Math.sin(a + 2) * 0.1));
        g.stroke();
      });
    },
    spots: [{ at: [-6.2, 0.04, 0.7], face: 'up', turn: -0.7, curl: 0.012 }],
  },

  // The caravan.
  { size: [0.43, 0.58], sharp: 500, draw: portrait, spots: [{ at: [-11.83, 1.5, -0.1], face: 'e' }] },
  {
    size: [0.8, 1], sharp: 90,
    draw: (g, w, h) => {
      g.fillStyle = 'rgba(244,236,206,0.5)';
      g.fillRect(0, 0, w, h);
    },
    spots: [{ at: [-11.896, 1.48, -0.1], face: 'e' }],
  },
  {
    size: [0.09, 0.13], sharp: 700,
    draw: (g, w, h) => {
      sheet(g, w, h, '#efe3c2', 15);
      say(g, w, h, RED, RYE, [['BILL', 0.2, 0.2]]);
      scribble(g, w, h, 0.4, 0.95, 4);
    },
    spots: [{ at: [-11.822, 1.24, -0.32], face: 'e', turn: 0.1 }],
  },
  { size: [0.36, 0.28], sharp: 500, draw: photograph(0), spots: [{ at: [-10.35, 1.72, 1.594], face: 'n', turn: 0.02 }] },
  { size: [0.24, 0.3], sharp: 500, draw: photograph(1), spots: [{ at: [-10.72, 1.55, 1.594], face: 'n', turn: -0.03 }, { at: [-7.8, 1.66, -1.594], face: 's' }, { at: [-7.405, 1.55, 1.05], face: 'w', turn: 0.02 }] },
  { size: [0.42, 0.27], sharp: 500, draw: photograph(2), spots: [{ at: [-8.72, 1.76, -1.594], face: 's', turn: -0.02 }] },
  { size: [0.84, 0.52], sharp: 260, glow: true, draw: pane(false, 6), spots: [{ at: [-10.95, 1.5, -1.592], face: 's' }] },

  // The Big Top.
  ...KEYS.map((name, i): Sign => ({
    size: [0.112, 0.112], sharp: 700,
    draw: (g, w, h) => {
      g.fillStyle = '#eadcb6';
      g.fillRect(0, 0, w, h);
      frame(g, w, h, COLOURS[i]!, 0.04, 0.03);
      stencil(g, name, w / 2, h / 2, w * 0.76, COLOURS[i]!, '#eadcb6');
    },
    spots: [
      { at: [-0.4585 + i * 0.131, 0.98, -22.995], face: 'up', scale: 0.82 },
      { at: [-0.4585 + i * 0.131, 1.075, -23.178], face: 's', lean: -0.25 },
    ],
  })),
  {
    size: [0.52, 0.3], hideIf: 'open:steps',
    draw: (g, w, h) => {
      sheet(g, w, h, '#e3d3a4', 17);
      frame(g, w, h, RED, 0.03, 0.02);
      say(g, w, h, RED, RYE, [['STAND CLEAR', 0.33, 0.3]]);
      scribble(g, w, h, 0.55, 0.9, 2);
    },
    spots: [{ at: [6.6, 0.7, -10.795], face: 's' }],
  },
  {
    size: [1.3, 0.5], draw: (g, w, h) => {
      g.fillStyle = '#7d1c17';
      g.fillRect(0, 0, w, h);
      frame(g, w, h, GOLD, 0.02, 0.012);
      say(g, w, h, '#f0d58c', RYE, [['HOT SAUSAGES', 0.36, 0.32], ['hot until seven o\'clock', 0.74, 0.17]]);
    }, spots: [{ at: [-3.6, 2.85, -6.42], face: 'n' }],
  },
  {
    size: [0.8, 0.5], draw: (g, w, h) => {
      sheet(g, w, h, '#d9caa0', 19);
      frame(g, w, h, INK, 0.03, 0.015);
      say(g, w, h, INK, RYE, [['SILENCE', 0.33, 0.32], ['Somebody is up there', 0.72, 0.15]]);
    }, spots: [{ at: [4.55, 2.15, -6.42], face: 'n', turn: -0.02 }],
  },
  { size: [0.4, 0.26], draw: label('LEEDS', 'Marigold Circus', RED, 20), spots: [{ at: [7.79, 0.78, -22.75], face: 'w', turn: 0.08 }, { at: [8.1, 0.26, -22.39], face: 's', turn: -0.05 }] },
  { size: [0.4, 0.26], draw: label('HULL', 'by rail', '#27457c', 22), spots: [{ at: [7.79, 0.72, -23.1], face: 'w', turn: -0.12 }, { at: [8.45, 0.75, -22.39], face: 's', turn: 0.1 }] },
  { size: [0.4, 0.26], draw: label('WHITBY', 'this side up', '#1e5a3e', 24), spots: [{ at: [7.79, 0.27, -22.95], face: 'w', turn: 0.03 }, { at: [7.39, 0.27, -7.15], face: 'w', turn: -0.1 }] },
  {
    // Somebody rakes the sawdust under the wire, every evening.
    size: [2.4, 2.4], sharp: 150,
    draw: (g, w, h) => {
      const roll = dice(33);
      for (let r = 0.1; r < 0.48; r += 0.022) {
        for (let k = 0; k < 9; k++) {
          const from = roll(0, 6.28);
          g.strokeStyle = `rgba(60,38,18,${0.42 * (1 - r * 1.7)})`;
          g.lineWidth = w * 0.006;
          g.beginPath();
          g.arc(w / 2, h / 2, w * r, from, from + roll(0.5, 1.1));
          g.stroke();
        }
      }
    },
    spots: [{ at: [1.9, 0.008, -15.1], face: 'up' }],
  },
  {
    size: [1.1, 0.9], sharp: 90,
    draw: (g, w, h) => {
      const roll = dice(41);
      g.fillStyle = 'rgba(55,34,16,0.2)';
      for (let i = 0; i < 12; i++) blob(g, w * roll(0.25, 0.75), h * roll(0.25, 0.75), w * roll(0.08, 0.2), roll);
    },
    spots: [[0.3, -7.4], [-0.8, -8.6], [0.6, -9.6], [-0.4, -5.3], [2.9, -8]].map(([x, z], i): Spot => ({ at: [x!, 0.007, z!], face: 'up', turn: i, scale: 1.4 })),
  },
];
