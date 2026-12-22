import { asset } from '../assets.ts';

type Entry = {
  /** As downloaded. A recording is unpacked, to ten times the size, the first time it is played. */
  bytes?: ArrayBuffer;
  buffer?: AudioBuffer;
  coming?: Promise<ArrayBuffer | null>;
  unpacking?: Promise<AudioBuffer | null>;
  failedAt?: number;
};

const AT_ONCE = 3;
const TRY_AGAIN = 20_000;

/** Fetches recordings in the background, a few at a time, and unpacks them when they are needed. Never throws. */
export class Files {
  private entries = new Map<string, Entry>();
  private queue: { path: string; done: (bytes: ArrayBuffer | null) => void }[] = [];
  private busy = 0;
  private context: BaseAudioContext;

  constructor(context: BaseAudioContext) {
    this.context = context;
  }

  private entry(path: string): Entry {
    let entry = this.entries.get(path);
    if (!entry) this.entries.set(path, (entry = {}));
    return entry;
  }

  /** Puts files in the queue, behind what is there already. */
  fetch(paths: string[]): void {
    for (const path of paths) void this.download(path);
  }

  /** Lets go of everything whose address does not start with one of these. */
  keep(prefixes: string[]): void {
    const kept = (path: string) => prefixes.some((prefix) => path.startsWith(prefix));
    this.queue = this.queue.filter(({ path, done }) => {
      if (kept(path)) return true;
      done(null);
      return false;
    });
    for (const path of this.entries.keys()) if (!kept(path)) this.entries.delete(path);
  }

  ready(path: string): AudioBuffer | undefined {
    return this.entries.get(path)?.buffer;
  }

  /** Here, though perhaps still packed. */
  here(path: string): boolean {
    const entry = this.entries.get(path);
    return !!entry && !entry.failedAt && !!(entry.buffer || entry.bytes || entry.unpacking);
  }

  /** The recording, once it is here, or null if it cannot be had. */
  async get(path: string): Promise<AudioBuffer | null> {
    const entry = this.entry(path);
    if (entry.buffer) return entry.buffer;
    entry.unpacking ??= this.unpack(path, entry);
    return entry.unpacking;
  }

  private async unpack(path: string, entry: Entry): Promise<AudioBuffer | null> {
    try {
      const bytes = entry.bytes ?? (await this.download(path));
      if (!bytes) return null;
      // Takes the bytes away with it.
      delete entry.bytes;
      return (entry.buffer = await this.context.decodeAudioData(bytes));
    } catch {
      entry.failedAt = Date.now();
      return null;
    } finally {
      delete entry.unpacking;
      delete entry.coming;
    }
  }

  private download(path: string): Promise<ArrayBuffer | null> {
    const entry = this.entry(path);
    if (entry.bytes) return Promise.resolve(entry.bytes);
    if (entry.buffer || (entry.failedAt && Date.now() - entry.failedAt < TRY_AGAIN)) return Promise.resolve(null);
    delete entry.failedAt;
    entry.coming ??= new Promise<ArrayBuffer | null>((done) => {
      this.queue.push({ path, done });
      this.next();
    }).then((bytes) => {
      delete entry.coming;
      if (bytes) entry.bytes = bytes;
      else entry.failedAt = Date.now();
      return bytes;
    });
    return entry.coming;
  }

  private next(): void {
    if (this.busy >= AT_ONCE) return;
    const job = this.queue.shift();
    if (!job) return;
    this.busy++;
    void fetch(asset(job.path))
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .catch(() => null)
      .then((bytes) => {
        this.busy--;
        job.done(bytes);
        this.next();
      });
  }
}
