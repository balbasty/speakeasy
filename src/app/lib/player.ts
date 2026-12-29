import { EVERY, look, verdict, watch } from './still.ts';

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
  private played = false; // whether any sound has begun yet
  private begun = 0; // the turn whose sound has begun and has not ended
  private place = 0; // where it stood when it was stopped from outside, or held
  private stuck = 0; // how often the sound of this turn has stood still
  /** `onCut`: something outside the page has stopped the sound, such as a phone call. A file may take ten seconds. With `patience` it may take longer, as long as it goes on arriving: this is how long nothing may come, in milliseconds. `guarded`: a sound that stands still by itself is cut too. */
  constructor(private readonly folder: string, private readonly onChange: (s: Sound, at: number) => void, private readonly onCut?: () => void, private readonly patience?: number, private readonly guarded = false) {
    this.audio.addEventListener('ended', () => this.ended?.());
    this.audio.addEventListener('pause', () => { if (this.sounding && this.audio.paused && !this.audio.ended) { this.sounding = false; this.place = this.audio.currentTime; onCut?.(); } });
  }
  /** Looks at the sound of this turn until it is over. One that never began is stopped, and begins later. */
  private guard(mine: number): () => void {
    if (!this.guarded) return () => {};
    let w = watch(performance.now());
    const { audio } = this, timer = setInterval(() => {
      if (mine !== this.turn) return clearInterval(timer);
      const fresh = this.begun !== mine, seen = { at: audio.currentTime, length: audio.duration, meant: !document.hidden && (this.sounding || fresh) }; w = look(w, performance.now(), seen); const is = verdict(w, seen); if (!is) return;
      w = watch(performance.now()); this.sounding = false; this.place = audio.currentTime;
      if (is === 'over') return this.ended?.();
      this.stuck++; this.onCut?.(); if (fresh) this.stop(); else audio.pause();
    }, EVERY);
    return () => clearInterval(timer);
  }
  private async get(id: string): Promise<string | null> {
    const stop = new AbortController(), begin = () => setTimeout(() => stop.abort(), this.patience ?? 10_000); let timer = begin();
    this.loading.add(stop);
    try {
      const r = await fetch(`${this.folder}${id}.mp3`, { signal: stop.signal });
      if (!r.ok || !/^audio\//.test(r.headers.get('content-type') ?? '')) return null; // some servers send a page in place of a missing file
      if (this.patience === undefined || !r.body) return URL.createObjectURL(await r.blob());
      const parts: Uint8Array<ArrayBuffer>[] = [], from = r.body.getReader();
      for (let x = await from.read(); !x.done; x = await from.read()) { parts.push(x.value); clearTimeout(timer); timer = begin(); }
      return URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' }));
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
    // Safari lets this element play later without a tap only if a tap has started or loaded it. The first sound may be missing, and then nothing would start it. So the tap loads it, still empty.
    if (!this.played) this.audio.load();
    for (const [at, x] of list.entries()) {
      const say = (s: Sound) => { if (mine === this.turn) this.onChange(s, at); };
      say('loading');
      const url = typeof x === 'string' ? await this.file(x) : URL.createObjectURL(x), done = () => { if (url && typeof x !== 'string') URL.revokeObjectURL(url); };
      if (mine !== this.turn) return done();
      if (!url) return say('missing');
      const over = new Promise<void>(r => { this.ended = r; });
      this.audio.src = url; this.stuck = 0; const enough = this.guard(mine);
      try { await this.audio.play(); this.played = true; this.sounding = mine === this.turn; this.begun = mine; say('playing'); } catch (e) { enough(); say((e as Error).name === 'NotAllowedError' ? 'blocked' : 'missing'); return done(); }
      await over; enough();
      if (mine === this.turn) { this.sounding = false; this.begun = 0; }
      done();
      if (mine !== this.turn) return;
    }
    this.onChange('idle', 0);
  }
  /** Stops the sound for a moment, without `onCut`. False: nothing was to be heard yet, so there is nothing to go on with. */
  hold(): boolean { if (!this.sounding) return false; this.sounding = false; this.place = this.audio.currentTime; this.audio.pause(); return true; }
  /** On from where the sound was held, or stopped from outside. False: the device no longer has it, so it must be played again from its beginning. */
  async goOn(): Promise<boolean> {
    const mine = this.turn, { audio } = this;
    if (this.sounding) return true;
    if (!mine || this.begun !== mine || audio.ended || audio.error || audio.currentTime < this.place - 1) return false; // some phones go back to the start of a sound that they have dropped
    if (this.stuck > 1) { audio.load(); audio.currentTime = this.place; } // going on was not enough the last time
    try { await audio.play(); if (mine !== this.turn) return false; this.sounding = true; return true; } catch { return false; }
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
