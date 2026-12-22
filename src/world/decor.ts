import type * as THREE from 'three/webgpu';
import type { StoryId } from '../shared/protocol.ts';
import { circusDecor } from './decor/circus.ts';
import { wardDecor } from './decor/ward.ts';

/** Scenery that nobody touches or bumps into. What depends on a flag says so in `userData.showIf` or `hideIf`. */
export function buildDecor(story: StoryId): THREE.Object3D[] {
  return story === 'circus' ? circusDecor() : wardDecor();
}
