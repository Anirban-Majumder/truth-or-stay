import type { StoryId } from '../../src/shared/protocol.ts';
import type { Vec3 } from '../../src/shared/layout.ts';

type Camera = { at: Vec3; see: Vec3; fov?: number };
export type Shot = {
  name: string;
  room: StoryId;
  seconds: number;
  from: Camera;
  to: Camera;
  flags?: string;
  /** Seconds the room runs before the camera does. */
  wait?: number;
  /** How far into his round the walker is, in milliseconds. */
  patrol?: number;
  /** Where the other players are after so many seconds: x, y, z, yaw, crouched. */
  others?: (seconds: number) => number[][];
  steady?: boolean;
};

// Nothing here may give a room away: no answers, no conclusions, and nobody who is still hidden when a game begins.
export const SHOTS: Shot[] = [
  { name: 'ring', room: 'circus', seconds: 4.6, flags: 'open:ring,lights:wire', from: { at: [0.6, 1.1, -6.9], see: [0, 2.3, -16], fov: 62 }, to: { at: [0, 1.9, -9.6], see: [0, 2.6, -18], fov: 58 } },
  { name: 'pip', room: 'circus', seconds: 3.4, from: { at: [-2.7, 1.5, -1.9], see: [-4.2, 1.45, -5.2], fov: 50 }, to: { at: [-3.7, 1.6, -3.1], see: [-4.35, 1.55, -5.2], fov: 46 } },
  {
    name: 'friends', room: 'circus', seconds: 3.6,
    from: { at: [0.7, 1.05, -0.4], see: [0, 1.15, 4], fov: 54 }, to: { at: [0.35, 1.2, -3.4], see: [0, 1.2, 2], fov: 54 },
    others: (s) => [[-0.05, 0, 2.6 - s * 1.05, 0, 0], [-1.25, 0, 3.1 - s * 1.08, -5, 0], [1.05, 0, 3.3 - s * 1.08, 6, 0]],
  },
  { name: 'wire', room: 'circus', seconds: 3.6, flags: 'open:ring,lights:wire,open:steps', from: { at: [5.6, 4.75, -15], see: [-2, 2.4, -15], fov: 74 }, to: { at: [2.4, 4.75, -15], see: [-5, 2.1, -15], fov: 74 } },
  { name: 'caravan', room: 'circus', seconds: 2.8, flags: 'open:hatch', from: { at: [-7.9, 1.45, 0.7], see: [-12, 1.05, -0.4], fov: 64 }, to: { at: [-8.9, 1.4, 0.35], see: [-12, 1.05, -0.5], fov: 60 } },
  { name: 'fire', room: 'ward', seconds: 3.2, flags: 'open:records,night', from: { at: [2.2, 1.5, -9.5], see: [-1.2, 1.2, -13], fov: 66 }, to: { at: [1.5, 1.45, -10.1], see: [-1.6, 1.2, -13], fov: 62 } },
  { name: 'corridor', room: 'ward', seconds: 4, from: { at: [0.2, 1.6, 7], see: [0, 1.3, -8], fov: 60 }, to: { at: [0, 1.55, 3.6], see: [0, 1.35, -8], fov: 56 } },
  { name: 'agnes', room: 'ward', seconds: 3.4, from: { at: [-1.6, 1.55, 3.6], see: [-3.3, 1.3, 6.8], fov: 52 }, to: { at: [-2.4, 1.55, 4.5], see: [-3.4, 1.4, 6.8], fov: 48 } },
  { name: 'mortuary', room: 'ward', seconds: 2.4, flags: 'open:vent', from: { at: [8.5, 1.6, -3.4], see: [6, 0.9, -7.5], fov: 62 }, to: { at: [7.9, 1.5, -4], see: [5.8, 0.95, -7.5], fov: 58 } },
  { name: 'chair', room: 'ward', seconds: 2.4, flags: 'power', from: { at: [-6, 1.5, 3.4], see: [-9, 1, 6.4], fov: 58 }, to: { at: [-6.7, 1.45, 4.1], see: [-9, 1, 6.4], fov: 52 } },
  {
    name: 'round', room: 'ward', seconds: 5, patrol: 2400, wait: 1.2,
    from: { at: [0.7, 0.75, 4.4], see: [0, 0.95, -6], fov: 54 }, to: { at: [0.35, 0.7, 3.7], see: [0, 1.05, -6], fov: 50 },
    others: () => [[-1.9, 0, 1.6, 20, 1], [2.2, 0, 0.9, -15, 1]],
  },
  { name: 'harrow', room: 'ward', seconds: 1.7, patrol: 8000, wait: 1.5, from: { at: [0.1, 1.5, 3], see: [0, 1.6, -2], fov: 46 }, to: { at: [0.02, 1.58, 2.75], see: [0, 1.68, -2], fov: 40 } },
];

/** What is written on two of the cards belongs to those who find them. */
const SECRET = '.pin:is([data-id="ledger"], [data-id="photo"], .insight) .card-face > * { filter: blur(3px); }';

/** Panels of the game: see src/ui/gallery.ts. */
export const SCREENS: { name: string; gallery: string; css?: string }[] = [
  { name: 'board', gallery: 'board-linked', css: `${SECRET} .cork > svg, .pin.insight, .pin[data-id="ledger"] { visibility: hidden; }` },
  { name: 'board-tied', gallery: 'board-linked', css: SECRET },
  { name: 'clock', gallery: 'lock-clock&story=circus', css: '.hud { display: none; }' },
  { name: 'hud', gallery: 'hud-ward-patrol-low', css: 'html, body { background: transparent !important; } .hud > :not(.top, .danger) { display: none !important; }' },
];

const caption = (font: string, text: string, colour: string) =>
  `<div style="position:fixed;inset:auto 0 0;padding:90px 0 56px;text-align:center;background:linear-gradient(transparent,rgb(0 0 0 / 0.72))"><span data-font="${font}" style="font:${font === 'Rye' ? 42 : 38}px '${font}';color:${colour};text-shadow:0 2px 3px #000,0 0 18px #000,0 0 40px #000">${text}</span></div>`;
const circus = (name: string, text: string) => ({ name, html: caption('Rye', text, '#ffdf9e') });
const ward = (name: string, text: string) => ({ name, html: caption('Special Elite', text, '#d3efe2') });

export const CARDS: { name: string; html: string }[] = [
  circus('t-ring', 'Closing night at the Marigold Circus'),
  circus('t-pip', 'The ringmaster has vanished'),
  circus('t-friends', 'and you are the suspects'),
  circus('t-search', 'Climb, crawl, and search everything'),
  circus('t-board', 'Tie the clues together'),
  circus('t-clock', 'A lucky guess opens nothing'),
  ward('t-fire', 'In 1962 the sanatorium burned'),
  ward('t-corridor', 'One ward did not'),
  ward('t-agnes', 'The night nurse is still on duty'),
  ward('t-round', 'When the bell rings, get down'),
  {
    name: 'title',
    html: `<div style="position:fixed;inset:0;display:grid;place-content:center;text-align:center;gap:26px;background:linear-gradient(100deg,#5a1d17 0,#1c0d0b 46%,#0a1211 54%,#1d3a33 100%)">
      <div style="font-size:104px;color:#f4ecd9;text-shadow:0 4px 24px #000"><span data-font="Rye" style="font-family:'Rye'">Truth or</span> <span data-font="Special Elite" style="font-family:'Special Elite'">Stay</span></div>
      <div data-font="Alegreya Sans" style="font:34px 'Alegreya Sans';color:#efe8da">Prove what really happened, or never leave.</div>
      <div data-font="Alegreya Sans" style="font:24px 'Alegreya Sans';color:#efe8dab8">Two rooms. One to six friends. Free and open source, in your browser.</div></div>`,
  },
];
