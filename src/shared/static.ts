import type { Box, Layout, Prop } from './layout.ts';

/** Whether a prop never moves, changes or disappears, so that it can be merged with others and have its light baked. */
export function isStatic(prop: Prop, layout: Layout): boolean {
  if (prop.showIf || prop.hideIf) return false;
  return !prop.id || !layout.motions.some((motion) => motion.prop === prop.id) && !MOVED_BY_CODE.has(prop.model);
}

/** The same for a box. Fire is drawn as flames, and boxes without a material are collision only. */
export const isStaticBox = (box: Box): boolean => !!box.mat && box.mat !== 'fire' && !box.showIf && !box.hideIf;

/** Models the client changes without a motion: the lightbox starts to glow. */
const MOVED_BY_CODE = new Set(['lightbox']);
