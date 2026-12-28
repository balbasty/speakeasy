/** `blocked`: the browser wants a tap first. `missing`: there is no sound, so the words are shown instead. */
export type Sound = 'idle' | 'loading' | 'playing' | 'blocked' | 'missing';

/**
 * Plays lines and recordings, one at a time and always through the same audio element: once a tap has started it, iPhones
 * let it play again without one. The files are fetched whole, so a missing one is noticed and stored ones work offline.
 */
export class Player {
  private readonly audio = new Audio();
  private readonly files = new Map<string, Promise<string | null>>();
  private turn = 0;
  private ended: (() => void) | null = null;
  private readonly loading = new Set<AbortController>();
  private closed = false;
  private sounding = false;
  /** `onCut`: something outside the page has stopped the sound, such as a phone call. */
  constructor(private readonly folder: string, private readonly onChange: (s: Sound, at: number) => void, onCut?: () => void) {
    this.audio.addEventListener('ended', () => this.ended?.());
    this.audio.addEventListener('pause', () => { if (this.sounding && this.audio.paused && !this.audio.ended) { this.sounding = false; onCut?.(); } });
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
  /** The same, a few at a time, for a slow connection. Says how many have been tried, and in the end how many did not come. */
  async load(ids: readonly string[], tell: (tried: number) => void): Promise<number> {
    const left = [...new Set(ids)];
    let tried = 0, lost = 0;
    const one = async () => { for (let id = left.shift(); id !== undefined && !this.closed; id = left.shift()) { if (!await this.file(id)) lost++; tell(++tried); } };
    await Promise.all(Array.from({ length: 6 }, one));
    return lost;
  }
  /** Which of these have a sound. */
  async have(ids: readonly string[]): Promise<string[]> { return (await Promise.all(ids.map(async id => ((await this.file(id)) ? [id] : [])))).flat(); }
  private file(id: string): Promise<string | null> {
    let f = this.files.get(id);
    if (!f) {
      this.files.set(id, f = this.get(id));
      void f.then(url => { if (!url) this.files.delete(id); else if (this.closed) URL.revokeObjectURL(url); }); // try again next time
    }
    return f;
  }
  /** Plays these one after the other: lines by their id, and recordings, which are let go as soon as they have been heard. */
  async play(...list: (string | Blob)[]): Promise<void> {
    const mine = ++this.turn;
    this.sounding = false; this.audio.pause(); this.ended?.(); // what was playing before lets go of its recording
    for (const [at, x] of list.entries()) {
      const say = (s: Sound) => { if (mine === this.turn) this.onChange(s, at); };
      say('loading');
      const url = typeof x === 'string' ? await this.file(x) : URL.createObjectURL(x), done = () => { if (url && typeof x !== 'string') URL.revokeObjectURL(url); };
      if (mine !== this.turn) return done();
      if (!url) return say('missing');
      const over = new Promise<void>(r => { this.ended = r; });
      this.audio.src = url;
      try { await this.audio.play(); this.sounding = mine === this.turn; say('playing'); } catch (e) { say((e as Error).name === 'NotAllowedError' ? 'blocked' : 'missing'); return done(); }
      await over;
      if (mine === this.turn) this.sounding = false;
      done();
      if (mine !== this.turn) return;
    }
    this.onChange('idle', 0);
  }
  stop(): void { this.turn++; this.sounding = false; this.audio.pause(); this.ended?.(); this.onChange('idle', 0); }
  /** Lets go of every file. */
  close(): void {
    this.turn++; this.sounding = false; this.audio.pause(); this.ended?.(); this.audio.removeAttribute('src');
    this.closed = true;
    for (const l of this.loading) l.abort();
    for (const f of this.files.values()) void f.then(url => { if (url) URL.revokeObjectURL(url); });
    this.files.clear();
  }
}
