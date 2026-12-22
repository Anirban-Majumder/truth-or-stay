import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { SavedRoom } from './room.ts';

/** Reads the rooms of the last run. A file that makes no sense is moved aside, so it can be looked at later. */
export function loadRooms(path: string): SavedRoom[] {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return [];
  }
  try {
    const saved: unknown = JSON.parse(text);
    if (!Array.isArray(saved)) throw new Error('not a list');
    return saved as SavedRoom[];
  } catch (error) {
    setAside(path, error);
    return [];
  }
}

export function setAside(path: string, error: unknown): void {
  const bad = `${path}.bad-${Date.now()}`;
  console.error(`Could not use ${path} (${String(error)}). Moving it to ${bad}.`);
  try {
    renameSync(path, bad);
  } catch (failure) {
    console.error(String(failure));
  }
}

/** Written beside the file and moved into place, so a crash half way never leaves half a file. */
export function writeRooms(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  // Holds the tokens that seats are reclaimed with.
  writeFileSync(`${path}.tmp`, text, { mode: 0o600 });
  renameSync(`${path}.tmp`, path);
}
