export interface How {
  /** Whether these are the expected bytes. */ ok: (b: Uint8Array) => boolean;
  /** The moment after which no new try begins, and a running one ends. */ until: number;
  log?: (message: string) => void; get?: typeof fetch; wait?: (ms: number) => Promise<unknown>;
}
const WAITS = [3, 10, 20, 40, 60]; // seconds between tries
/** Gets a file, trying again when the site is busy, slow or sends something else. Rejects with the last problem. */
export async function download(url: string, { ok, until, log = () => {}, get = fetch, wait = ms => new Promise(r => setTimeout(r, ms)) }: How): Promise<Uint8Array> {
  for (let n = 0; ; n++) {
    let problem: string, asked = 0;
    try {
      const response = await get(url, { signal: AbortSignal.timeout(Math.max(1, Math.min(90_000, until - Date.now()))) });
      if (response.ok) {
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (ok(bytes)) return bytes;
        problem = `not the expected file (${bytes.length} bytes)`;
      } else {
        problem = `status ${response.status}`;
        asked = Number(response.headers.get('retry-after')) || 0;
        await response.body?.cancel();
      }
    } catch (e) { const { message, cause } = e as Error; problem = cause instanceof Error ? `${message} (${cause.message})` : message; }
    const pause = Math.max(WAITS[n] ?? 0, asked) * 1000;
    if (n >= WAITS.length || Date.now() + pause >= until) throw new Error(`${url}\n${problem}, after ${n + 1} ${n ? 'tries' : 'try'}`);
    log(`${problem}. Trying again in ${pause / 1000} s.`);
    await wait(pause);
  }
}
