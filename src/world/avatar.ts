import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { Character } from './characters.ts';
import { beam, label } from './fx.ts';

export const PLAYER_COLOURS = [0xe8a317, 0x3fa7d6, 0xd1495b, 0x59cd90, 0xb388eb, 0xf4f1de];

const STANDING = 1.95;
const hand = new THREE.Vector3();

/** Another player: where the server last said they are, approached smoothly. */
export class Avatar {
  readonly root = new THREE.Group();
  private body: Character;
  private tag: THREE.Sprite;
  private torch: THREE.Group | null = null;
  private glow = uniform(0.16);
  private goal = new THREE.Vector3();
  private heading = 0;
  private pace = 0;
  private walked = 0;
  crouched = false;
  private placed = false;

  constructor(name: string, colour: number, torch: boolean) {
    const hex = PLAYER_COLOURS[colour % PLAYER_COLOURS.length]!;
    this.body = new Character(colour % 2 ? 'casual-f' : 'casual', 'player', hex);
    this.tag = label(name, `#${hex.toString(16).padStart(6, '0')}`, true);
    this.root.add(this.body.root, this.tag);
    if (torch) this.root.add((this.torch = this.makeTorch()));
    this.root.visible = false;
    void this.body.load();
  }

  /** The casing, a bright lens, and a faint beam that shows even without one of the real lights. */
  private makeTorch(): THREE.Group {
    const torch = new THREE.Group();
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.4, metalness: 0.5 }));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8f0ff).multiplyScalar(3) }));
    casing.rotation.x = Math.PI / 2;
    lens.position.z = 0.102;
    torch.add(casing, lens, beam(new THREE.Vector3(0, 0, 0.1), new THREE.Vector3(0, -0.35, 3.6), 1, 0xcfdcf0, this.glow));
    return torch;
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }

  get yaw(): number {
    return this.heading;
  }

  moveTo(x: number, y: number, z: number, yaw: number, crouched: boolean): void {
    this.goal.set(x, y, z);
    this.heading = yaw;
    this.crouched = crouched;
    // A jump of several metres is a teleport, not a run.
    if (!this.placed || this.goal.distanceTo(this.root.position) > 4) this.root.position.copy(this.goal);
    this.placed = true;
  }

  update(seconds: number, online: boolean, camera: THREE.Camera, idle: boolean): void {
    this.root.visible = online && this.placed;
    if (!this.root.visible) return;
    const { position } = this.root;
    const [x, z] = [position.x, position.z];
    const climbing = Math.abs(this.goal.y - position.y) > 0.14;
    position.lerp(this.goal, 1 - Math.exp(-seconds * 11));
    const speed = seconds > 0 ? Math.hypot(position.x - x, position.z - z) / seconds : 0;
    this.pace += (speed - this.pace) * Math.min(1, seconds * 8);
    this.walked += speed * seconds;

    // Cameras face -z at yaw 0, models face +z.
    const body = this.body.root;
    const gap = this.heading + Math.PI - body.rotation.y;
    body.rotation.y += Math.atan2(Math.sin(gap), Math.cos(gap)) * Math.min(1, seconds * 12);

    if (this.crouched) {
      this.body.hold('SitDown', 1);
      // No clip for creeping: a little rise and roll with each step.
      const creep = Math.min(1, this.pace / 1.2);
      body.position.y = Math.abs(Math.sin(this.walked * 5)) * 0.035 * creep;
      body.rotation.z = Math.sin(this.walked * 5) * 0.05 * creep;
    } else {
      this.body.play(climbing ? 'Jump' : this.pace > 0.5 ? 'Run' : 'Idle');
      body.position.y = body.rotation.z = 0;
    }
    this.body.update(seconds, idle);

    const distance = camera.position.distanceTo(position);
    this.tag.visible = distance < 11;
    this.tag.material.opacity = THREE.MathUtils.clamp((11 - distance) / 5, 0, 1);
    this.tag.position.y += ((this.crouched ? 1.62 : STANDING) - this.tag.position.y) * Math.min(1, seconds * 10);
    if (this.torch) this.aim();
  }

  private aim(): void {
    const torch = this.torch!;
    const fist = this.body.bone('Fist.R');
    if (fist) this.root.worldToLocal(fist.getWorldPosition(hand));
    else hand.set(0, this.crouched ? 0.6 : 0.9, 0);
    torch.position.copy(hand);
    torch.rotation.y = this.heading + Math.PI;
  }

  dispose(): void {
    this.tag.material.map?.dispose();
    this.tag.material.dispose();
  }
}
