import { Game } from './game.ts';
import { initPhysics } from './physics.ts';
import { PLAYER } from './shared/constants.ts';
import { LAYOUTS } from './shared/layouts/index.ts';
import type { Layout, Look, NpcSpot, Vec3 } from './shared/layout.ts';
import { everybodyLoaded } from './world/characters.ts';

/** One picture of the film: where the camera is and looks (degrees), how wide it sees, and where the other players stand. */
export type Take = { at: Vec3; yaw: number; pitch: number; fov: number; others?: number[][] };
export type Film = { frame(take: Take): Promise<string> };

/**
 * Draws one picture at a time, each a thirtieth of a second after the last however long it took to draw. That is how a
 * machine without a graphics chip makes a smooth film.
 */
function film(game: Game): void {
  let now = performance.now();
  performance.now = () => now;
  const frame = async ({ at, yaw, pitch, fov, others }: Take): Promise<string> => {
    now += 1000 / 30;
    // three.js moves its own clock on once per browser frame.
    await new Promise(requestAnimationFrame);
    if (others) game.snapshot(others.map(([x = 0, y = 0, z = 0, turn = 0, low = 0], i) => [`p${i}`, x, y, z, (turn * Math.PI) / 180, low]));
    game.camera.fov = fov;
    game.camera.updateProjectionMatrix();
    game.debug.teleport([at[0], at[1] - PLAYER.eye, at[2]]);
    game.debug.look(yaw, pitch);
    game.debug.draw();
    return game.canvas.toDataURL('image/jpeg', 0.96);
  };
  (window as unknown as { film: Film }).film = { frame };
  document.documentElement.dataset.ready = '';
}

/**
 * ?view=circus|ward&at=x,y,z&look=yaw,pitch&flags=a,b&crouch=1
 * Stands a player at `at` (feet) looking `look` (degrees; yaw 0 is north, positive turns left).
 *
 * More: `cast=clown,teller:SitDown` lines up characters instead of the room's own (a step apart along x, around
 * `castat=x,y,z`, turned by `castrot`); `others=x,y,z,yaw,crouch;...` adds players; `patrol=ms` puts the walker that far
 * into his round; `fx=name` plays an effect; `ping=x,y,z` sets a mark; `wait=seconds` lets the room run on first;
 * `after=a,b` raises flags after the start, to see things open; `quality=low|medium|high`; `still` draws once and stops;
 * `cold` skips preparing the shaders, which is quicker for a single picture; `film` hands the camera to scripts/trailer.ts.
 */
export async function preview(stage: HTMLElement, ui: HTMLElement, params: URLSearchParams): Promise<void> {
  const id = params.get('view') === 'ward' ? 'ward' : 'circus';
  const numbers = (name: string, fallback: string) => (params.get(name) ?? fallback).split(',').map(Number);
  document.body.dataset.story = id;
  await initPhysics();
  await Promise.all(['Rye', 'Special Elite', 'Caveat', 'Alegreya Sans'].map((font) => document.fonts.load(`32px "${font}"`)));

  let layout: Layout = LAYOUTS[id];
  const cast = params.get('cast')?.split(',');
  if (cast) {
    const [x = 0, y = 0, z = 0] = numbers('castat', '0,0,0');
    const npcs = cast.map((entry, i): NpcSpot => {
      const [look, pose] = entry.split(':');
      return {
        id: `cast-${i}`, name: look!, model: 'casual', look: look as Look, rot: Number(params.get('castrot') ?? 0),
        at: [x + (i - (cast.length - 1) / 2) * 0.95, y, z], ...(pose === 'SitDown' && { pose }), ...(pose === 'lie' && { crouch: true }),
      };
    });
    layout = { ...layout, npcs };
  }

  if (params.has('quality')) localStorage.setItem('mr:quality', params.get('quality')!);
  const game = await Game.create(stage, layout, { point: () => {}, use: () => {}, move: () => {}, lockChanged: () => {} });
  const flags = params.get('flags')?.split(',') ?? [];
  game.setFlags(flags, true);
  game.debug.teleport(numbers('at', layout.spawn.at.join(',')) as Vec3, params.has('crouch'));
  const [yaw = 0, pitch = 0] = numbers('look', '0,0');
  game.debug.look(yaw, pitch);
  if (params.has('crouch')) game.debug.hold(['KeyC']);

  const others = params.get('others')?.split(';').map((o) => o.split(',').map(Number));
  if (others) {
    game.setPlayers(others.map((_, i) => ({ id: `p${i}`, name: ['Asha', 'Ben', 'Chloe', 'Dev', 'Esme'][i]!, color: i, online: true, host: false })), '');
    game.snapshot(others.map(([x = 0, y = 0, z = 0, turn = 0, low = 0], i) => [`p${i}`, x, y, z, (turn * Math.PI) / 180, low]));
  }
  if (params.has('patrol')) game.patrol('walk', Number(params.get('patrol')));
  if (params.has('fx')) game.fx({ t: 'fx', name: params.get('fx')! });
  if (params.has('ping')) game.ping(numbers('ping', '0,1,0') as Vec3, 1, 'Asha');
  game.debug.draw();
  if (others) await everybodyLoaded();
  if (params.has('after')) game.setFlags([...flags, ...params.get('after')!.split(',')]);
  game.debug.live(Number(params.get('wait') ?? 2));
  ui.replaceChildren();
  (window as unknown as { game: Game }).game = game;
  delete document.documentElement.dataset.ready;
  if (params.has('film')) return film(game);
  if (!params.has('still')) return game.start();
  // One good frame and no more: quick to take a picture of. three.js draws the scene only once per browser frame.
  for (let i = 0; i < (others ? 4 : 2); i++) {
    // Other players take their places while drawing.
    for (let k = 0; others && k < 5; k++) game.debug.draw();
    await new Promise(requestAnimationFrame);
  }
  game.debug.draw();
}
