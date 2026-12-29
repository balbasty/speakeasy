/** A place to get files from. It remembers what it answers, so that a place that refuses or does not work is not asked again and again. */
export interface Host { name: string; /** The seconds before each further try. */ waits: readonly number[]; /** The seconds one try may take. */ patience: number; refusals?: number; /** How many files in a row it may fail to give, each after all its tries, before it is not asked any more. One, if nothing is said: for a few large files. */ lives?: number; failures?: number; /** Why it is not asked any more. */ off?: string }
export interface How {
  /** Whether these are the expected bytes. */ ok: (b: Uint8Array) => boolean;
  /** The moment after which no new try begins, and a running one ends. */ until: number;
  log?: (message: string) => void; get?: typeof fetch; wait?: (ms: number) => Promise<unknown>; now?: () => number;
}
/** Says what went wrong in a few words that can be published: no address, no header and no text from elsewhere. */
export class NoFile extends Error {}

/** Gets a file, trying again when the host is busy, slow or sends something else. Rejects with a NoFile about the last try. */
export async function download(host: Host, url: string, { ok, until, log = () => {}, get = fetch, wait = ms => new Promise(r => setTimeout(r, ms)), now = Date.now }: How): Promise<Uint8Array> {
  for (let n = 0; ; n++) {
    if (host.off) throw new NoFile(host.off); // also when another file has found that out meanwhile
    let problem: string, asked = 0, works = false; // works: the host answers, but this file is not there or not right
    const left = until - now();
    if (left <= 0) throw new NoFile('out of time');
    try {
      const response = await get(url, { signal: AbortSignal.timeout(Math.min(host.patience * 1000, left)) }), { status } = response;
      if (response.ok) {
        const bytes = new Uint8Array(await response.arrayBuffer());
        host.failures = 0; if (host.lives) host.refusals = 0; // it works
        if (ok(bytes)) return bytes;
        problem = 'not the expected file'; works = true;
      } else {
        problem = `status ${status}`;
        asked = Number(response.headers.get('retry-after')) || 0;
        response.body?.cancel().catch(() => {});
        if (status === 404) throw new NoFile(problem); // normal for a file that was never put there
        if (status === 429 || status === 403) host.refusals = (host.refusals ?? 0) + 1;
      }
    } catch (e) {
      if (e instanceof NoFile) throw e;
      const { name, cause } = e as Error, code = (cause as { code?: unknown } | undefined)?.code;
      problem = name === 'TimeoutError' ? 'too slow' : `no connection${typeof code === 'string' && /^[A-Z_]{3,40}$/.test(code) ? ` (${code})` : ''}`;
    }
    const pause = Math.max(host.waits[n] ?? 0, asked) * 1000;
    const refused = (host.refusals ?? 0) >= 2;
    if (refused || n >= host.waits.length || now() + pause >= until) {
      if (!works && (refused || (host.failures = (host.failures ?? 0) + 1) >= (host.lives ?? 1))) { host.off = problem; log(`${host.name}: ${problem}. It is not asked again in this build.`); } else log(`${host.name}: ${problem}.`);
      throw new NoFile(problem);
    }
    log(`${host.name}: ${problem}. Trying again in ${pause / 1000} s.`);
    await wait(pause);
  }
}
