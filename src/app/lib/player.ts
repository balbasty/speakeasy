/** `blocked`: the browser wants a tap first. `missing`: there is no sound, so the words are shown instead. */
export type Sound = 'idle' | 'loading' | 'playing' | 'blocked' | 'missing';

/**
 * Plays the examiner's lines, one at a time and always through the same audio element: once a tap has started it, iPhones
 * let it play again without one. The files are fetched whole, so a missing one is noticed and stored ones work offline.
 */
export class Player {
  private readonly audio = new Audio();
  private readonly files = new Map<string, Promise<string | null>>();
  private turn = 0;
  private readonly loading = new Set<AbortController>();
  private closed = false;
  constructor(private readonly folder: string, private readonly onChange: (s: Sound) => void) {
    this.audio.addEventListener('ended', () => this.onChange('idle'));
  }
  private async get(id: string): Promise<string | null> {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10_000);
    this.loading.add(stop);
    try {
      const r = await fetch(`${this.folder}${id}.mp3`, { signal: stop.signal });
      if (!r.ok || !/^audio\//.test(r.headers.get('content-type') ?? '')) return null; // some servers send a page in place of a missing file
      return URL.createObjectURL(await r.blob());
    } catch { return null; } finally { clearTimeout(timer); this.loading.delete(stop); }
  }
  /** Gets lines ready, so that they start at once. */
  prepare(ids: readonly string[]): void { for (const id of ids) void this.file(id); }
  private file(id: string): Promise<string | null> {
    let f = this.files.get(id);
    if (!f) {
      this.files.set(id, f = this.get(id));
      void f.then(url => { if (!url) this.files.delete(id); else if (this.closed) URL.revokeObjectURL(url); }); // try again next time
    }
    return f;
  }
  async play(id: string): Promise<void> {
    const mine = ++this.turn, say = (s: Sound) => { if (mine === this.turn) this.onChange(s); };
    this.audio.pause();
    say('loading');
    const url = await this.file(id);
    if (mine !== this.turn) return;
    if (!url) return say('missing');
    this.audio.src = url;
    try { await this.audio.play(); say('playing'); } catch (e) { say((e as Error).name === 'NotAllowedError' ? 'blocked' : 'missing'); }
  }
  stop(): void { this.turn++; this.audio.pause(); this.onChange('idle'); }
  /** Lets go of every file. */
  close(): void {
    this.turn++; this.audio.pause(); this.audio.removeAttribute('src');
    this.closed = true;
    for (const l of this.loading) l.abort();
    for (const f of this.files.values()) void f.then(url => { if (url) URL.revokeObjectURL(url); });
    this.files.clear();
  }
}
