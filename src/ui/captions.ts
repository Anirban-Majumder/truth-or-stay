import { bearing, whence } from '../feel.ts';
import { prefs } from '../preferences.ts';
import type { Vec3 } from '../shared/layout.ts';
import { drawing, h } from './dom.ts';

/** Sounds that mean something, by the name sfx() knows them by. Footfalls, creaks and drips stay out: they only set the mood. */
const HEARD: Record<string, string> = {
  bell: 'a bell',
  handbell: 'a handbell',
  steps: 'his footsteps',
  footsteps: 'slow footsteps',
  thump: 'a thump',
  ring: 'a telephone rings',
  recording: 'a crackling voice',
  whistle: 'a train whistle, far off',
  firebell: 'a fire bell',
  chime: 'a clock strikes',
  tune: 'organ notes',
  scratch: 'fingernails on wood',
  whisper: 'whispering',
  sob: 'somebody sobs',
  clang: 'metal clangs',
  boom: 'a deep boom',
  power: 'the lamps hum',
  reveal: 'something swings open',
  barks: 'a dog barks',
  unlock: 'a lock opens',
  refused: 'the lock refuses',
  gasp: 'a gasp',
  haunt: 'a cold breath, very near',
};

type Ear = { p: Vec3; yaw: number };
type Line = { root: HTMLElement; arrow: SVGSVGElement | null; at: Vec3 | null; until: number };

const LASTS = 4200;
const MOST = 3;

/** Writes the sounds that matter on the screen, with an arrow that keeps pointing to where they came from. */
export class Captions {
  readonly root = h('div', { className: 'sounds', role: 'log', 'aria-label': 'Sounds' });
  private lines = new Map<string, Line>();
  private ear: () => Ear | null;
  private timer = 0;

  constructor(ear: () => Ear | null) {
    this.ear = ear;
  }

  hear(name: string, at: Vec3 | null = null): void {
    const says = HEARD[name];
    if (!prefs.captions || !says) return;
    // The same sound again moves the line that is there.
    this.drop(name);
    const ear = at && this.ear();
    const from = ear ? `, ${whence(ear.p, at)}` : '';
    const arrow = ear && from !== ', close by' ? drawing('0 0 24 24', '<path d="M12 2l8 11h-5v9H9v-9H4z"/>') : null;
    const root = h('p', {}, arrow, `[${says}${from}]`);
    this.lines.set(name, { root, arrow, at, until: performance.now() + LASTS });
    this.root.append(root);
    for (const old of this.lines.keys()) {
      if (this.lines.size <= MOST) break;
      this.drop(old);
    }
    this.turn();
    if (!this.timer) this.timer = window.setInterval(() => this.turn(), 100);
  }

  dispose(): void {
    clearInterval(this.timer);
    this.timer = 0;
    this.root.remove();
  }

  private drop(name: string): void {
    this.lines.get(name)?.root.remove();
    this.lines.delete(name);
  }

  /** Points the arrows, and takes away what has been read. */
  private turn(): void {
    const now = performance.now();
    const ear = this.ear();
    for (const [name, { arrow, at, until }] of this.lines) {
      if (now > until) this.drop(name);
      else if (arrow && at && ear) arrow.style.rotate = `${bearing(ear.p, ear.yaw, at)}rad`;
    }
    if (this.lines.size) return;
    clearInterval(this.timer);
    this.timer = 0;
  }
}
