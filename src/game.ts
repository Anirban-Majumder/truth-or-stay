import * as THREE from 'three/webgpu';
import { float, hash, pass, screenCoordinate, screenUV, smoothstep, time, vec3 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { playNote, setListener, setNight, sfx } from './audio.ts';
import { viewAngle } from './feel.ts';
import { Walker, type Input } from './physics.ts';
import { means, onPref, prefs, type Action } from './preferences.ts';
import { PLAYER, STEP } from './shared/constants.ts';
import type { Layout, Vec3 } from './shared/layout.ts';
import type { PlayerInfo, ServerMessage, Stance } from './shared/protocol.ts';
import { Avatar, PLAYER_COLOURS } from './world/avatar.ts';
import { input, isFinger, onInputChange } from './touch.ts';
import { SETTINGS, sharpness, type Quality, type Settings } from './world/quality.ts';
import { Resolution } from './world/resolution.ts';
import { Meter } from './world/stats.ts';
import { World, type Pointed } from './world/world.ts';

export type { Quality } from './world/quality.ts';
export const quality = (): Quality => {
  const chosen = localStorage.getItem('mr:quality');
  return chosen === 'low' || chosen === 'high' ? chosen : 'medium';
};

type Hooks = {
  /** The thing under the crosshair changed. */
  point(target: Pointed | null): void;
  use(target: Pointed): void;
  move(stance: Stance): void;
  lockChanged(locked: boolean): void;
  /** Something was tapped that cannot be used from here. */
  missed?(target: Pointed): void;
  /** The graphics chip let go of the picture, and nothing more will be drawn. */
  lost?(): void;
  /** The crouch button was switched on or off. */
  low?(on: boolean): void;
};
type Fx = Extract<ServerMessage, { t: 'fx' }>;

const MOVE_EVERY = 1 / 15;
/** Looking for what is under the crosshair, at most this often. */
const LOOK_EVERY = 1 / 20;
const LOOK_SPEED = 0.0022;
/** The same for a thumb, in radians for each CSS pixel. */
const THUMB_SPEED = 0.0046;
/** A fingertip covers more than a point: how far around it a tap still finds something, in CSS pixels. */
const FINGERTIP = 16;
/** Metres between two footfalls. */
const STRIDE = 0.78;
const BLACKOUT = 2.1;
/** As far up or down as a neck goes, in radians. */
const NECK = 1.45;
/** Seconds a player pushes against something before it counts as being in the way. */
const STUCK = 0.35;
/** Metres a jump gets the feet up. */
const LEAP = 0.64;
/** Everyone's torch: my own, and the glow of the others. */
const MY_TORCH = 19;
const THEIR_TORCH = 11;

/** What each floor sounds like underfoot. */
const FLOORS: [RegExp, string][] = [
  [/sawdust|ground|grass|sand/, 'step-sawdust'],
  [/plank|wood|pole|wagon|caravan|door/, 'step-wood'],
  [/tile|checker|stone/, 'step-tile'],
  [/duct|steel|metal|enamel/, 'step-duct'],
  [/burnt/, 'step-sawdust'],
];

export class Game {
  readonly world: World;
  readonly camera = new THREE.PerspectiveCamera(prefs.fov, 1, 0.05, 90);
  private renderer: THREE.WebGPURenderer;
  private pipeline: THREE.RenderPipeline | null = null;
  private scenePass: ReturnType<typeof pass> | null = null;
  private walker: Walker;
  private avatars = new Map<string, { avatar: Avatar; online: boolean }>();
  private hooks: Hooks;
  private settings: Settings;
  private resolution: Resolution;
  /** Screenshots and tests need the same picture every time. */
  private adaptive = !new URLSearchParams(location.search).has('webgl');
  private meter: Meter;
  private keys = new Set<string>();
  private yaw: number;
  private pitch = 0;
  private eye: number = PLAYER.eye;
  /** Height the view still has to make up after a step, so that stairs do not jolt. */
  private jolt = 0;
  private backlog = 0;
  private sendIn = 0;
  private lookIn = 0;
  private sent = '';
  private stepIn = STRIDE;
  private bob = 0;
  private swing = 0;
  private falling = 0;
  private last = performance.now();
  private pointed: Pointed | null = null;
  private cleanup = new AbortController();
  /** False while a panel is open: the body stands still and the mouse is free. */
  private controlling = true;
  /** False while the room waits behind the lobby, whose buttons need the keys. */
  private entered = false;
  private jumpHeld = false;
  /** The jump button of a phone or a controller is down. */
  private leaping = false;
  /** The crouch keys really held down, also while a panel is open. */
  private crouchKeys = new Set<string>();
  private stayDown = false;
  /** Crouching by the button on a touch screen, which stays on until it is tapped again. */
  private low = false;
  /** The thumb stick: to the right and forward, at most 1 long. */
  private stick = { x: 0, y: 0 };
  private host: HTMLElement;
  private torchOn = true;
  private shroud: HTMLElement;
  private black = 0;
  private forward = new THREE.Vector3();
  private right = new THREE.Vector3();
  private torchAim = new THREE.Vector3();
  private near: { avatar: Avatar; distance: number }[] = [];
  /** For the performance numbers. */
  private about: string;

  private constructor(host: HTMLElement, renderer: THREE.WebGPURenderer, layout: Layout, world: World, hooks: Hooks, settings: Settings) {
    this.renderer = renderer;
    this.host = host;
    this.world = world;
    this.hooks = hooks;
    this.settings = settings;
    const { min, max, start } = settings.scale;
    // Phones start a little below their best and work their way up, so that a weak one does not stutter first.
    this.resolution = new Resolution(min, max, devicePixelRatio > 2 ? start * 0.8 : start);
    this.meter = new Meter(host);
    const gpu = 'isWebGPUBackend' in renderer.backend ? 'WebGPU' : 'WebGL 2';
    this.about = `${settings.quality} graphics, ${gpu}`;
    this.walker = new Walker(layout);
    this.yaw = layout.spawn.yaw;
    this.camera.rotation.order = 'YXZ';
    world.scene.add(this.camera);
    this.shroud = document.createElement('div');
    this.shroud.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;display:none';
    host.append(this.shroud);
  }

  static async create(host: HTMLElement, layout: Layout, hooks: Hooks): Promise<Game> {
    const settings = SETTINGS[quality()];
    const params = new URLSearchParams(location.search);
    // Uses WebGPU and falls back to WebGL 2. scripts/shot.ts passes ?webgl.
    const renderer = new THREE.WebGPURenderer({
      antialias: settings.antialias,
      forceWebGL: params.has('webgl'),
      powerPreference: 'high-performance',
    });
    await renderer.init();
    // Phones take the graphics memory back when another app wants it.
    const stop = renderer.onDeviceLost;
    renderer.onDeviceLost = (info) => {
      stop.call(renderer, info);
      hooks.lost?.();
    };
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = settings.shadows;
    host.append(renderer.domElement);
    const world = await new World(layout, settings).load(renderer);
    const game = new Game(host, renderer, layout, world, hooks, settings);
    renderer.toneMappingExposure = world.dark ? 1.25 : 1.05;
    if (settings.bloom) game.effects(settings.bloom);
    game.listen();
    game.resize();
    if (!params.has("cold")) await world.warm(() => (game.scenePass ? game.scenePass.compileAsync(renderer) : renderer.compileAsync(world.scene, game.camera)));
    return game;
  }

  /** Glow around flames and bulbs, darkened corners, and in the ward a little film grain. */
  private effects(size: number): void {
    this.pipeline = new THREE.RenderPipeline(this.renderer);
    this.scenePass = pass(this.world.scene, this.camera);
    const colour = this.scenePass.getTextureNode('output');
    // Capped, or a lamp close by would drown its own shape and the wall behind it.
    const glow = bloom(colour.min(1.5), 0.26, 0.4, 0.92);
    glow.setResolutionScale(size);
    const dark = this.world.dark;
    const vignette = smoothstep(0.92, 0.3, screenUV.sub(0.5).length()).mul(dark ? 0.6 : 0.35).add(dark ? 0.4 : 0.65);
    let out = colour.add(glow).rgb.mul(vignette);
    if (dark) {
      const grain = hash(screenCoordinate.x.add(screenCoordinate.y.mul(4096)).add(time.mul(60).floor().mul(7919)));
      out = out.add(vec3(grain.sub(0.5).mul(float(0.014))));
    }
    this.pipeline.outputNode = out;
  }

  private listen(): void {
    const { signal } = this.cleanup;
    const canvas = this.renderer.domElement;
    const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

    window.addEventListener('resize', () => this.resize(), { signal });
    // A phone that is turned tells its new size late, and the bars of its browser come and go without a word.
    const watch = new ResizeObserver(() => {
      const { aspect } = this.camera;
      if (this.host.clientHeight && Math.abs(this.host.clientWidth / this.host.clientHeight - aspect) > 1e-4) this.resize();
    });
    watch.observe(this.host);
    signal.addEventListener('abort', () => watch.disconnect());
    const stop = onInputChange((touch) => {
      this.stick.x = this.stick.y = 0;
      this.leaping = false;
      if (touch && document.pointerLockElement) document.exitPointerLock();
    });
    signal.addEventListener('abort', stop);
    signal.addEventListener('abort', onPref((name) => name === 'fov' && this.resize()));
    window.addEventListener(
      'keydown',
      (e) => {
        if (means(e.code, 'crouch') && !typing(e)) this.crouchKeys.add(e.code);
        if (typing(e) || !this.entered || !this.controlling || e.ctrlKey || e.metaKey) return;
        this.keys.add(e.code);
        // Space and the arrows would scroll, and a quotation mark opens the search of some browsers.
        if (e.code !== 'Escape' && !e.altKey && !/^F\d/.test(e.code)) e.preventDefault();
        if (e.repeat) return;
        if (means(e.code, 'jump')) this.jumpHeld = true;
        if (means(e.code, 'use')) this.use();
      },
      { signal },
    );
    window.addEventListener(
      'keyup',
      (e) => {
        this.keys.delete(e.code);
        // Whoever changed from fingers to keys expects to stand up on letting go.
        if (this.crouchKeys.delete(e.code)) this.setLow(false);
      },
      { signal },
    );
    window.addEventListener(
      'blur',
      () => {
        this.keys.clear();
        this.crouchKeys.clear();
      },
      { signal },
    );

    let dragging = false;
    let travelled = 0;
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        // Fingers are followed in thumbs.ts.
        if (isFinger(e)) return;
        dragging = true;
        travelled = 0;
      },
      { signal },
    );
    window.addEventListener(
      'pointerup',
      (e) => {
        if (!dragging || isFinger(e)) return;
        dragging = false;
        if (!this.controlling || travelled > 6) return;
        if (document.pointerLockElement === canvas) this.use();
        else void this.capture();
      },
      { signal },
    );
    window.addEventListener(
      'pointermove',
      (e) => {
        const locked = document.pointerLockElement === canvas;
        if (!this.controlling || (!locked && !dragging) || isFinger(e)) return;
        travelled += Math.abs(e.movementX) + Math.abs(e.movementY);
        const speed = LOOK_SPEED * prefs.lookMouse;
        this.lookBy(-e.movementX * speed, -e.movementY * speed * (prefs.invertY ? -1 : 1));
      },
      { signal },
    );
    document.addEventListener('pointerlockchange', () => this.hooks.lockChanged(document.pointerLockElement === canvas), { signal });
  }

  /** Hides the cursor and turns the mouse into looking. Some browsers refuse; dragging still works then. */
  async capture(): Promise<void> {
    // Only a click or a key may ask for it.
    if (input() !== 'keys') return;
    try {
      await this.renderer.domElement.requestPointerLock();
    } catch {
      // Refused, for instance right after Esc.
    }
  }

  /** Off while a panel is open. Whoever was crouching stays down: standing up could get them caught. */
  setControlling(on: boolean): void {
    if (!on && this.controlling) this.stayDown = this.walker.crouched;
    this.controlling = on;
    this.keys.clear();
    // Still holding the key when the panel closes counts as holding it.
    if (on) for (const code of this.crouchKeys) this.keys.add(code);
    this.jumpHeld = this.leaping = false;
    this.stick.x = this.stick.y = 0;
    if (!on && document.pointerLockElement) document.exitPointerLock();
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.fov = viewAngle(prefs.fov, width / height);
    this.camera.updateProjectionMatrix();
    // A window dragged to another screen may have changed its pixel ratio too.
    const fine = sharpness(this.settings, width, height, devicePixelRatio);
    // On a slow phone the picture may still get as coarse as one pixel for a CSS pixel.
    this.resolution.min = Math.min(this.settings.scale.min, 1 / fine);
    this.renderer.setPixelRatio(fine * this.resolution.scale);
    this.renderer.setSize(width, height);
  }

  // Fingers and controllers: see thumbs.ts and pad.ts

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** False while a panel is open. */
  get awake(): boolean {
    return this.controlling;
  }

  /** `x` to the right and `y` forward, together at most 1 long. */
  push(x: number, y: number): void {
    if (this.controlling) this.stick = { x, y };
  }

  /** Turns the view by a drag of so many CSS pixels. */
  turn(dx: number, dy: number): void {
    if (!this.controlling) return;
    const speed = THUMB_SPEED * prefs.lookTouch;
    this.lookBy(-dx * speed, -dy * speed * 0.85 * (prefs.invertY ? -1 : 1));
  }

  /** Turns the view by radians: to the left, and up. */
  lookBy(yaw: number, pitch: number): void {
    this.yaw += yaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitch, -NECK, NECK);
  }

  /** Something under the crosshair can be used from here. */
  get aimed(): boolean {
    return this.pointed?.reach === 'ok';
  }

  jump(held: boolean): void {
    this.leaping = held && this.controlling;
    if (this.leaping) this.jumpHeld = true;
  }

  get crouching(): boolean {
    return this.low;
  }

  setLow(on: boolean): void {
    if (on === this.low) return;
    this.low = on;
    this.hooks.low?.(on);
  }

  /** Uses whatever was tapped at this place in the window, by the same rules as the crosshair. */
  useAt(x: number, y: number): void {
    if (this.black > 0 || !this.controlling) return;
    const box = this.canvas.getBoundingClientRect();
    const stance = this.stance();
    const eye = this.eyePoint();
    const find = (dx: number, dy: number): Pointed | null => {
      const at = new THREE.Vector3(((x + dx - box.left) / box.width) * 2 - 1, 1 - ((y + dy - box.top) / box.height) * 2, 0.5);
      return this.world.pointed(eye, at.unproject(this.camera).sub(this.camera.position).normalize().toArray() as Vec3, stance);
    };
    let found = find(0, 0);
    for (let i = 0; i < 8 && !found; i++) found = find(Math.cos((i * Math.PI) / 4) * FINGERTIP, Math.sin((i * Math.PI) / 4) * FINGERTIP);
    if (!found) return;
    if (found.reach !== 'ok') this.hooks.missed?.(found);
    this.hooks.move(stance);
    this.hooks.use(found);
  }

  toggleTorch(): void {
    if (!this.world.dark) return;
    this.torchOn = !this.torchOn;
    sfx('switch', { gain: 0.6 });
  }

  start(): void {
    this.entered = true;
    this.last = performance.now();
    void this.renderer.setAnimationLoop(() => this.frame());
  }

  dispose(): void {
    this.cleanup.abort();
    void this.renderer.setAnimationLoop(null);
    if (document.pointerLockElement) document.exitPointerLock();
    this.renderer.domElement.remove();
    this.shroud.remove();
    this.meter.dispose();
    this.walker.dispose();
    this.renderer.dispose();
  }

  // What the server says

  place(stance: Stance): void {
    this.walker.teleport(stance.p, stance.crouch);
    this.yaw = stance.yaw;
    this.eye = stance.crouch ? PLAYER.crouchEye : PLAYER.eye;
    this.jolt = 0;
    this.sent = '';
  }

  setFlags(flags: string[], instant = false): void {
    if (flags.includes('night')) setNight();
    this.world.setFlags(flags, instant);
    this.walker.setFlags(new Set(flags));
  }

  setPlayers(players: PlayerInfo[], self: string): void {
    const others = players.filter((p) => p.id !== self);
    for (const player of others) {
      let entry = this.avatars.get(player.id);
      if (!entry) {
        entry = { avatar: new Avatar(player.name, player.color, this.world.dark), online: player.online };
        this.avatars.set(player.id, entry);
        this.world.scene.add(entry.avatar.root);
      }
      entry.online = player.online;
    }
    for (const [id, { avatar }] of this.avatars) {
      if (others.some((p) => p.id === id)) continue;
      this.world.scene.remove(avatar.root);
      avatar.dispose();
      this.avatars.delete(id);
    }
  }

  snapshot(players: Extract<ServerMessage, { t: 'snap' }>['players']): void {
    for (const [id, x, y, z, yaw, crouched] of players) this.avatars.get(id)?.avatar.moveTo(x, y, z, yaw, crouched === 1);
  }

  /** Sights and sounds that everybody gets. Names it does not know do nothing. */
  fx({ name, npc, to, at, notes }: Fx): void {
    const { actors, lighting } = this.world;
    switch (name) {
      case 'lead':
        if (npc && to) actors.lead(npc, to);
        return;
      case 'tune':
        notes?.forEach((note, i) => playNote(note, { delay: i * 0.42, ...(at && { at }) }));
        return;
      case 'haunt':
        actors.haunt(at, this.camera.position);
        lighting.flicker(3.2);
        sfx('haunt');
        return;
      case 'power':
        lighting.flicker(1.8);
        break;
      case 'chill':
        lighting.flicker(0.9);
        break;
      case 'agnes':
        lighting.flicker(0.5);
        break;
      case 'boom':
        lighting.flicker(0.7);
        this.shake = 0.7;
        break;
    }
    sfx(name, at ? { at, gain: 1.5 } : {});
  }
  private shake = 0;

  /** The round: a bell, then somebody walks. `elapsed` is how long ago this phase began. */
  patrol(phase: 'bell' | 'walk' | 'gone', elapsed: number): void {
    const { world } = this;
    world.belling = phase === 'bell';
    if (phase === 'bell' && elapsed < 3000) {
      const from = world.layout.patrol?.path[0];
      sfx('bell', from ? { at: [from[0], 1.4, from[2]], gain: 3 } : {});
    }
    world.actors.patrol(phase, elapsed);
  }

  /** He saw you: everything goes black, and you come to somewhere else. */
  caught(stance: Stance): void {
    this.black = BLACKOUT;
    sfx('haunt');
    sfx('gasp', { gain: 1.2 });
    this.place(stance);
    this.pitch = 0;
    this.keys.clear();
  }

  /** A mark that everybody sees for a few seconds. `colour` is a player's colour number. */
  ping(at: Vec3, colour: number, name: string): void {
    this.world.pings.add(at, PLAYER_COLOURS[colour % PLAYER_COLOURS.length]!, name);
  }

  /** Where the crosshair meets the room, for a ping. */
  aimPoint(): Vec3 | null {
    this.camera.getWorldDirection(this.forward);
    const eye = this.eyePoint();
    const way = this.forward.toArray() as Vec3;
    const distance = this.walker.ray(eye, way, 30);
    // A little short of the wall, so the mark does not sink into it.
    return distance === null ? null : (eye.map((v, i) => v + way[i]! * Math.max(0.1, distance - 0.04)) as Vec3);
  }

  // The loop

  private holds(action: Action): boolean {
    for (const code of this.keys) if (means(code, action)) return true;
    return false;
  }

  private input(): Input {
    const forward = Number(this.holds('forward')) - Number(this.holds('back'));
    const right = Number(this.holds('right')) - Number(this.holds('left'));
    const length = Math.hypot(forward, right) || 1;
    // A stick pushed halfway walks at half speed.
    const ahead = forward / length || this.stick.y;
    const aside = right / length || this.stick.x;
    const over = Math.max(1, Math.hypot(ahead, aside));
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    return {
      x: (-sin * ahead + cos * aside) / over,
      z: (-cos * ahead - sin * aside) / over,
      jump: this.jumpHeld || this.leaping || this.holds('jump'),
      crouch: this.controlling ? this.low || this.holds('crouch') : this.stayDown,
    };
  }

  private frame(): void {
    const now = performance.now();
    const passed = now - this.last;
    const seconds = Math.min(passed / 1000, 0.1);
    this.last = now;
    if (this.adaptive && !document.hidden && this.resolution.sample(passed)) this.resize();
    this.advance(seconds);
    this.draw(seconds);
    this.meter.count(this.renderer, passed, performance.now() - now, this.resolution.scale, this.about);
  }

  /** Shows or hides the numbers for frame rate, sharpness and drawing. */
  showStats(on: boolean): void {
    this.meter.show(on);
  }

  /** Moves the player on by `seconds` in fixed steps, and tells the server. */
  private advance(seconds: number): void {
    const { walker } = this;
    this.backlog += seconds;
    const input = this.input();
    if (this.black > BLACKOUT * 0.4) input.x = input.z = 0;
    while (this.backlog >= STEP) {
      const flying = !walker.grounded;
      walker.step(input);
      // The controller asks for a press, and remembers it for a moment itself. Holding the key jumps again on landing.
      this.jumpHeld = false;
      input.jump = (this.leaping || this.holds('jump')) && walker.grounded;
      this.backlog -= STEP;
      this.tread(flying);
    }
    this.feelAhead(input, seconds);
    this.sendIn -= seconds;
    if (this.sendIn <= 0) {
      this.sendIn = MOVE_EVERY;
      const stance = this.stance();
      const text = `${stance.p.map((v) => v.toFixed(2))} ${stance.yaw.toFixed(2)} ${stance.crouch}`;
      if (text !== this.sent) {
        this.sent = text;
        this.hooks.move(stance);
      }
    }
  }

  /** What the player pushes against and could get past: a gap to crawl into, or an edge to climb. */
  ahead: 'low' | 'high' | null = null;
  private pushing = 0;

  private feelAhead({ x, z }: Input, seconds: number): void {
    const { walker } = this;
    const [px, y, pz] = walker.feet;
    const push = Math.hypot(x, z);
    const slow = Math.hypot(px - walker.before[0], pz - walker.before[2]) < 0.004;
    this.pushing = push > 0.5 && slow && walker.grounded && !walker.crouched ? this.pushing + seconds : 0;
    if (this.pushing < STUCK) return void (this.ahead = null);
    if (this.ahead) return;
    const at = (far: number, up: number): Vec3 => [px + (x / push) * far, y + up, pz + (z / push) * far];
    if (walker.fits(at(0.45, 0), PLAYER.crouchHeight) && !walker.fits(at(0.45, 0), PLAYER.height)) this.ahead = 'low';
    // Not over a fence with nothing behind it: there has to be something to stand on.
    else if (walker.fits(at(0.45, LEAP), PLAYER.height) && (walker.ray(at(0.45, LEAP), [0, -1, 0], LEAP - 0.2) ?? 0) > 0) this.ahead = 'high';
  }

  /** Footfalls, landings, and the sway of walking. */
  private tread(flying: boolean): void {
    const { walker } = this;
    const [x, y, z] = walker.feet;
    const travelled = Math.hypot(x - walker.before[0], z - walker.before[2]);
    const rise = y - walker.before[1];
    if (walker.grounded && !flying && Math.abs(rise) > 0.03) this.jolt = THREE.MathUtils.clamp(this.jolt - rise, -0.4, 0.4);
    if (!walker.grounded) {
      this.falling = Math.max(this.falling, -rise / STEP);
      return;
    }
    if (flying && this.falling > 1.5) {
      sfx('land', { gain: Math.min(0.6, this.falling / 10) });
      if (!prefs.calm) this.jolt = Math.max(this.jolt, Math.min(0.12, this.falling * 0.02));
      this.stepIn = STRIDE / 2;
    }
    this.falling = 0;
    if (travelled < 0.005) return;
    this.bob += travelled;
    this.stepIn -= travelled;
    if (this.stepIn > 0) return;
    const cramped = walker.crouched && walker.underfoot() === 'duct';
    this.stepIn = walker.crouched ? STRIDE * 0.7 : STRIDE;
    sfx(this.floorSound(), { gain: cramped ? 0.4 : walker.crouched ? 0.12 : 0.3 });
  }

  private floorSound(): string {
    // Furniture is drawn by a model and has no material of its own: wood at the circus, linen and iron in the ward.
    const mat = this.walker.underfoot() ?? (this.world.dark ? 'soft' : 'wood');
    return FLOORS.find(([pattern]) => pattern.test(mat))?.[1] ?? 'step-soft';
  }

  stance(): Stance {
    return { p: [...this.walker.feet], yaw: this.yaw, crouch: this.walker.crouched };
  }

  private draw(seconds: number): void {
    const { walker, camera, world } = this;
    const target = walker.crouched ? PLAYER.crouchEye : PLAYER.eye;
    this.eye += (target - this.eye) * (1 - Math.exp(-seconds * 13));
    this.jolt *= Math.exp(-seconds * 12);
    // Between two steps of the simulation, or the view would stutter on screens that are not at 60 Hz.
    const t = Math.min(1, this.backlog / STEP);
    const [ax, ay, az] = walker.before;
    const [bx, by, bz] = walker.feet;
    const moving = !prefs.calm && walker.grounded && Math.hypot(bx - ax, bz - az) > 0.008 ? 1 : 0;
    this.swing += (moving - this.swing) * Math.min(1, seconds * 8);
    const phase = (this.bob / STRIDE) * Math.PI;
    this.shake = Math.max(0, this.shake - seconds);
    const quake = prefs.calm ? 0 : this.shake * this.shake * 0.05;
    camera.position.set(ax + (bx - ax) * t, ay + (by - ay) * t + this.eye + this.jolt + Math.cos(phase * 2) * 0.014 * this.swing, az + (bz - az) * t);
    camera.position.x += Math.sin(this.last * 0.09) * quake;
    camera.position.y += Math.sin(this.last * 0.11) * quake;
    camera.rotation.set(this.pitch, this.yaw, Math.sin(phase) * 0.0022 * this.swing);
    camera.updateMatrixWorld();
    camera.getWorldDirection(this.forward);
    setListener(camera.position.x, camera.position.y, camera.position.z, this.forward.x, this.forward.y, this.forward.z);

    for (const { avatar, online } of this.avatars.values()) avatar.update(seconds, online, camera, world.idle(avatar.position));
    world.update(seconds, camera);
    if (world.dark) this.torchlight(seconds);
    this.lookIn -= seconds;
    if (this.lookIn <= 0) this.look();
    this.blackout(seconds);

    if (this.pipeline) this.pipeline.render();
    else this.renderer.render(world.scene, camera);
    document.documentElement.dataset.ready = ''; // scripts/shot.ts waits for this
  }

  private blackout(seconds: number): void {
    if (this.black <= 0) return;
    this.black = Math.max(0, this.black - seconds);
    this.shroud.style.display = this.black ? 'block' : 'none';
    this.shroud.style.opacity = String(Math.min(1, this.black / (BLACKOUT * 0.45)));
  }

  /** Metres to whatever the player faces. */
  private facing = 3;

  private torchlight(seconds: number): void {
    const [mine, ...others] = this.world.lighting.torches;
    if (!mine) return;
    const { camera } = this;
    // Eyes adjust: a page held up to the lamp should be readable, not a white patch.
    const goal = this.torchOn ? MY_TORCH * THREE.MathUtils.clamp(this.facing / 3.2, 0.2, 1) : 0;
    // Lit from the first frame; after that it follows.
    const pace = this.torchAim.lengthSq() === 0 ? 1 : Math.min(1, seconds * (this.torchOn ? 7 : 25));
    mine.intensity += (goal - mine.intensity) * pace;
    // The hand follows the eye a moment later.
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    if (this.torchAim.lengthSq() === 0) this.torchAim.copy(this.forward);
    this.torchAim.lerp(this.forward, 1 - Math.exp(-seconds * 16)).normalize();
    mine.position.copy(camera.position).addScaledVector(this.right, 0.2);
    mine.position.y -= 0.17;
    mine.target.position.copy(camera.position).addScaledVector(this.torchAim, 6);

    this.near.length = 0;
    for (const { avatar, online } of this.avatars.values()) if (online) this.near.push({ avatar, distance: avatar.position.distanceToSquared(camera.position) });
    this.near.sort((a, b) => a.distance - b.distance);
    others.forEach((torch, i) => {
      const entry = this.near[i];
      torch.intensity += ((entry ? THEIR_TORCH : 0) - torch.intensity) * Math.min(1, seconds * 6);
      if (!entry) return;
      const { position, yaw, crouched } = entry.avatar;
      const [fx, fz] = [-Math.sin(yaw), -Math.cos(yaw)];
      torch.position.set(position.x + fx * 0.35, position.y + (crouched ? 0.6 : 1.1), position.z + fz * 0.35);
      torch.target.position.set(position.x + fx * 5, position.y + 0.55, position.z + fz * 5);
    });
  }

  private eyePoint(): Vec3 {
    const [x, y, z] = this.walker.feet;
    return [x, y + (this.walker.crouched ? PLAYER.crouchEye : PLAYER.eye), z];
  }

  private look(): void {
    this.lookIn = LOOK_EVERY;
    const level = Math.cos(this.pitch);
    const direction: Vec3 = [-Math.sin(this.yaw) * level, Math.sin(this.pitch), -Math.cos(this.yaw) * level];
    if (this.world.dark) this.facing = this.walker.ray(this.eyePoint(), direction, 6) ?? 6;
    const found = this.controlling ? this.world.pointed(this.eyePoint(), direction, this.stance()) : null;
    const same = found?.id === this.pointed?.id && found?.reach === this.pointed?.reach;
    this.pointed = found;
    if (!same) this.hooks.point(found);
  }

  use(): void {
    if (this.black > 0) return;
    this.look();
    if (!this.pointed) return;
    // Make sure the server knows where we are before it judges the reach.
    this.hooks.move(this.stance());
    this.hooks.use(this.pointed);
  }

  /** Lets tests and screenshots drive the game without real time or a mouse. */
  readonly debug = {
    hold: (keys: string[]) => void (this.keys = new Set(keys)),
    step: (seconds: number, keys: string[] = []) => {
      this.keys = new Set(keys);
      this.jumpHeld = this.holds('jump');
      for (let t = 0; t < seconds; t += 0.1) this.advance(Math.min(0.1, seconds - t));
      this.keys.clear();
    },
    look: (yawDegrees: number, pitchDegrees: number) => {
      this.yaw = THREE.MathUtils.degToRad(yawDegrees);
      this.torchAim.set(0, 0, 0);
      this.pitch = THREE.MathUtils.degToRad(pitchDegrees);
    },
    teleport: (p: Vec3, crouch = false) => {
      this.walker.teleport(p, crouch);
      this.eye = crouch ? PLAYER.crouchEye : PLAYER.eye;
    },
    stance: () => this.stance(),
    pointed: () => this.pointed,
    use: () => this.use(),
    draw: () => {
      this.draw(1 / 30);
      this.meter.count(this.renderer, 1000 / 30, 0, this.resolution.scale);
    },
    /** Lets the world run on without drawing or walking: doors, ghosts, the round. */
    live: (seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 30) this.world.update(1 / 30, this.camera);
    },
  };
}
