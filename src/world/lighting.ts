import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { prefs } from '../preferences.ts';
import type { Layout } from '../shared/layout.ts';
import { SHADOW_LAYER, type BakedInfo } from './baked.ts';
import { Bulbs, LampPool, sourceOf, type Source } from './lights.ts';
import type { Settings } from './quality.ts';

/**
 * Where the one shadow light hangs: over the backstage tent, or over the ring once the wire is lit. It stays faint there,
 * because the floor was kept dark that night. The lamps light the wire.
 */
const TENT = { at: new THREE.Vector3(0.6, 5.6, 0.4), aim: new THREE.Vector3(0, 0, 0), power: 55, reach: 18 };
const RING = { at: new THREE.Vector3(0, 8.2, -13.4), aim: new THREE.Vector3(0, 1.5, -15), power: 16, reach: 20 };

/** Every light in the room, and what the story does to them. */
export class Lighting {
  /** Everything the scene is lit by. */
  private all: THREE.Light[] = [];
  /** Those that still matter to surfaces with baked light. */
  readonly live: THREE.Light[] = [];
  /** How much of the baked light is left while the lamps fail or burn low. */
  readonly level = uniform(1);
  /** The player's own torch, then the two nearest others'. Empty at the circus. */
  readonly torches: THREE.SpotLight[] = [];
  private scene: THREE.Scene;
  private dark: boolean;
  private baked = false;
  private lamps: { source: Source; showIf?: string; hideIf?: string }[] = [];
  private pools: LampPool[] = [];
  private bulbs: Bulbs;
  private sky: THREE.HemisphereLight;
  private skyBaked: THREE.HemisphereLight | null = null;
  private calmSky: { top: THREE.Color; ground: THREE.Color; power: number };
  private calmFog: THREE.Color;
  private key: THREE.SpotLight | null = null;
  private elapsed = 0;
  /** Seconds of failing light left. */
  private failing = 0;
  private sunk = 0;
  private night = 0;
  private flags: ReadonlySet<string> = new Set();
  private first = true;
  private frame = 0;
  private thrift: boolean;

  constructor(scene: THREE.Scene, layout: Layout, settings: Settings, baked: BakedInfo | null, extra: Source[]) {
    this.scene = scene;
    this.dark = layout.id === 'ward';
    this.thrift = settings.quality !== 'high';
    const fog = new THREE.Color(this.dark ? 0x04090a : 0x1a0e16);
    this.calmFog = fog.clone();
    scene.background = new THREE.Color(this.dark ? 0x030506 : 0x0d0710);
    scene.fog = this.dark ? new THREE.FogExp2(fog, 0.062) : new THREE.Fog(fog, 9, 38);
    this.sky = this.dark ? new THREE.HemisphereLight(0x54788a, 0x0c100e, 0.7) : new THREE.HemisphereLight(0x9a7a90, 0x3a2414, 0.9);
    this.calmSky = { top: this.sky.color.clone(), ground: this.sky.groundColor.clone(), power: this.sky.intensity };
    this.all.push(this.sky);
    this.baked = !!baked;
    if (baked) {
      this.skyBaked = this.sky.clone();
      this.live.push(this.skyBaked);
    } else this.live.push(this.sky);

    this.lamps = layout.lamps.map((lamp, i) => ({
      source: sourceOf(lamp, i, !!baked?.lamps?.includes(i)),
      ...(lamp.showIf && { showIf: lamp.showIf }),
      ...(lamp.hideIf && { hideIf: lamp.hideIf }),
    }));
    const sources = [...this.lamps.map((l) => l.source), ...extra];
    const still = sources.filter((s) => s.baked);
    const live = sources.filter((s) => !s.baked);
    // Baked lamps only have the few moving things left to light, so they share a small pool of their own.
    const forBaked = still.length ? Math.max(1, Math.floor(settings.lights / 2)) : 0;
    this.pool(settings.lights - forBaked, live, true);
    if (forBaked) this.pool(forBaked, still, false);
    this.bulbs = new Bulbs(sources);
    scene.add(this.bulbs.mesh);

    if (this.dark) {
      for (let i = 0; i < 3; i++) this.torch(settings.shadows && i === 0);
    } else {
      const key = new THREE.SpotLight(0xffd3a0, 0, 18, 1.15, 0.6, 1.4);
      this.cast(key, settings.shadows);
      this.key = key;
      this.all.push(key);
      if (!baked?.key) this.live.push(key);
      scene.add(key.target);
    }
    for (const light of new Set([...this.all, ...this.live])) scene.add(light);
    // Lights for baked surfaces alone must not count twice for everything else.
    if (this.skyBaked) this.skyBaked.visible = false;
  }

  private pool(size: number, sources: Source[], everywhere: boolean): void {
    const pool = new LampPool(size, sources, everywhere && this.baked);
    this.pools.push(pool);
    this.all.push(...pool.lights);
    if (everywhere) this.live.push(...pool.lights);
  }

  private torch(shadow: boolean): void {
    const torch = new THREE.SpotLight(0xe8f0ff, 0, 17, 0.52, 0.6, 0.85);
    this.cast(torch, shadow);
    this.torches.push(torch);
    this.all.push(torch);
    this.live.push(torch);
    this.scene.add(torch.target);
  }

  private cast(light: THREE.SpotLight, shadow: boolean): void {
    light.castShadow = shadow;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.bias = -0.002;
    light.shadow.normalBias = 0.02;
    light.shadow.camera.near = 0.15;
    light.shadow.camera.layers.enable(SHADOW_LAYER);
  }

  setFlags(flags: ReadonlySet<string>, instant: boolean): void {
    this.flags = flags;
    for (const { source, showIf, hideIf } of this.lamps) source.on = (!showIf || flags.has(showIf)) && !(hideIf && flags.has(hideIf));
    if (instant) {
      this.first = true;
      this.night = flags.has('night') ? 1 : 0;
    }
  }

  flicker(seconds: number): void {
    this.failing = Math.max(this.failing, seconds);
  }

  /** While somebody walks his round the lamps burn low. */
  sink(on: boolean): void {
    this.sinking = on;
  }
  private sinking = false;

  update(seconds: number, eye: THREE.Vector3): void {
    this.elapsed += seconds;
    this.failing = Math.max(0, this.failing - seconds);
    this.sunk += ((this.sinking ? 1 : 0) - this.sunk) * Math.min(1, seconds * 1.6);
    // Whoever asked for no flashes gets one even dip.
    const failing = this.failing > 0 && prefs.calm ? 1 - 0.45 * Math.min(1, this.failing * 2) : this.failing > 0 ? (Math.sin(this.elapsed * 47) + Math.sin(this.elapsed * 31) > 0.3 ? 0.06 : 0.5) : 1;
    const dim = failing * (1 - this.sunk * 0.82);
    for (const pool of this.pools) pool.update(seconds, eye, this.elapsed, dim, this.first);
    this.bulbs.update(dim);
    this.level.value = (0.45 + 0.55 * failing) * (1 - this.sunk * 0.4);
    this.weather(seconds, failing);
    if (this.key) this.overhead(this.key, seconds, eye, failing);
    this.first = false;
  }

  /** The night of the fire: everything turns red and breathes. */
  private weather(seconds: number, failing: number): void {
    const goal = this.flags.has('night') && this.dark ? 1 : 0;
    this.night += (goal - this.night) * Math.min(1, seconds * 0.7);
    const pulse = prefs.calm ? 0.85 : 0.72 + 0.28 * Math.sin(this.elapsed * 2.4);
    const { top, ground, power } = this.calmSky;
    this.sky.color.copy(top).lerp(RED_SKY, this.night);
    this.sky.groundColor.copy(ground).lerp(RED_GROUND, this.night);
    this.sky.intensity = power * (1 - this.sunk * 0.45) * (0.75 + 0.25 * failing) * (1 + this.night * (1.5 * pulse - 0.2));
    if (this.skyBaked) {
      this.skyBaked.color.copy(this.sky.color);
      this.skyBaked.groundColor.copy(this.sky.groundColor);
      // Red light is not in the texture, so it falls on baked walls in full.
      this.skyBaked.intensity = this.sky.intensity * (this.bakedAmbient + (1 - this.bakedAmbient) * this.night);
    }
    const fog = this.scene.fog as THREE.Fog | THREE.FogExp2;
    fog.color.copy(this.calmFog).lerp(RED_FOG, this.night * pulse);
    if ('density' in fog) fog.density = 0.062 + this.night * 0.012;
  }
  bakedAmbient = 0.25;

  private overhead(key: THREE.SpotLight, seconds: number, eye: THREE.Vector3, failing: number): void {
    const inRing = eye.z < -6.4;
    const place = inRing ? RING : TENT;
    const power = inRing && !this.flags.has('lights:wire') ? 0 : place.power;
    if (key.position.distanceToSquared(place.at) > 0.01) {
      // Out here, on again over there: one shadow map serves both rooms.
      if (key.intensity > 1 && !this.first) {
        key.intensity = Math.max(0, key.intensity - seconds * 260);
        return;
      }
      key.position.copy(place.at);
      key.target.position.copy(place.aim);
      key.distance = place.reach;
      key.angle = inRing ? 0.85 : 1.15;
      key.color.setHex(inRing ? 0xfff0d8 : 0xffd3a0);
      key.intensity = 0;
    }
    const ease = this.first ? 1 : Math.min(1, seconds * 4);
    key.intensity += (power - key.intensity) * ease;
    if (failing < 1) key.intensity = power * failing;
    // Nothing up there moves fast. Every third frame is enough for the shadows, except in the best setting.
    if (key.castShadow && this.thrift) {
      key.shadow.autoUpdate = false;
      if (this.frame++ % 3 === 0) key.shadow.needsUpdate = true;
    }
  }
}

const RED_SKY = new THREE.Color(0xd0432a);
const RED_GROUND = new THREE.Color(0x3a0c06);
const RED_FOG = new THREE.Color(0x2c0a06);
