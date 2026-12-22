/** Filled in by scripts/assets.ts when the game is built. */
declare const __ASSETS__: Record<string, string> | undefined;
const known: Record<string, string> = typeof __ASSETS__ === 'undefined' ? {} : __ASSETS__;

/** The address of a file in `public`: in a build it carries a mark of its content, so browsers can keep the file for good. */
export const asset = (path: string): string => known[path] ?? path;
