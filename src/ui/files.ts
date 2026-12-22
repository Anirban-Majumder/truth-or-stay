import { DefaultLoadingManager } from 'three/webgpu';

/**
 * Follows the models and textures of a room. three.js finds out about more files as it goes, so the part that is done
 * can fall back; `all` says how many are known. `idle` is called whenever nothing is on its way.
 */
export function followFiles(progress: (done: number, all: number) => void, idle: () => void): () => void {
  const { onStart, onProgress, onLoad } = DefaultLoadingManager;
  DefaultLoadingManager.onStart = (_, done, all) => progress(done, all);
  DefaultLoadingManager.onProgress = (_, done, all) => progress(done, all);
  DefaultLoadingManager.onLoad = idle;
  return () => void Object.assign(DefaultLoadingManager, { onStart, onProgress, onLoad });
}
