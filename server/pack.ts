import { extname } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const squeeze = promisify(gzip);
/** Pictures, fonts and `.glbz` files are compressed already. */
const WORTH_IT = new Set(['.js', '.css', '.html', '.json', '.svg', '.glb', '.wasm']);
const packed = new Map<string, { tag: string; body: Promise<Uint8Array<ArrayBuffer>> }>();

/** The file gzipped, made once per version and kept in memory, or null when that would not help. */
export async function gzipped(path: string, tag: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!WORTH_IT.has(extname(path))) return null;
  let entry = packed.get(path);
  if (entry?.tag !== tag) {
    entry = { tag, body: Bun.file(path).bytes().then((bytes) => squeeze(bytes)).then((body) => new Uint8Array(body)) };
    packed.set(path, entry);
  }
  try {
    return await entry.body;
  } catch {
    packed.delete(path);
    return null;
  }
}
