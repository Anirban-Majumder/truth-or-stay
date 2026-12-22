/** Set by vite.config.ts, which also writes it to dist/build.txt. */
declare const __BUILD__: string;

/** Whether the server has a newer game than the one in this tab. An open tab keeps its old scripts until it is reloaded. */
export async function updated(): Promise<boolean> {
  if (import.meta.env.DEV) return false;
  try {
    const answer = await fetch('/build.txt', { cache: 'no-store' });
    return answer.ok && (await answer.text()).trim() !== __BUILD__;
  } catch {
    return false;
  }
}
