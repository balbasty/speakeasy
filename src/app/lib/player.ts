import { fromBundle, isComing, letGo } from './bundles.ts';
import { EVERY, STILL, look, verdict, watch } from './still.ts';

/** `blocked`: the browser wants a tap first, or it has not begun the sound within eight seconds. `missing`: there is no sound, so the words are shown instead. */
export type Sound = 'idle' | 'loading' | 'playing' | 'blocked' | 'missing';
/** Whose sounds: a folder with a file for each line. `without`: the lines that are not in it. `bundle`: the site has no such files, but several lines in one, and this says where a line is. Then only the service worker has the single ones, as far as it has stored them. */
export interface Voice { folder: string; without?: ReadonlySet<string>; bundle?: ((id: string) => string) | undefined }
const SOON = 6000; // milliseconds: so long may a sound take that another voice can stand in for

/** WebKit refuses a good sound now and then: one start in four of a recording of two minutes, and one in four of the tries after that. So long it waits before each new try, in milliseconds, and all of it is well below the time of the guard. The address of the file in place of its bytes was never refused, but it needs the network. */
const AGAIN = [200, 400, 600, 800, 800, 800], LATE = 'TimeoutError';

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
  private readonly early = new Set<string>(); // the lines to have ready, whoever speaks
  private readonly late = new Map<string, () => void>(); // for a line that is on its way in a bundle: the next voice says it
  private voices: readonly Voice[];
  private closed = false;
  private sounding = false;
  private played = false; // whether any sound has begun yet
  private begun = 0; // the turn whose sound has begun and has not ended
  private holder = 0; // the turn whose sound the element has
  private place = 0; // where it stood when it was stopped from outside, or held
  private stuck = 0; // how often the sound of this turn has stood still
  private going: { turn: number; is: Promise<boolean> } | null = null; // on its way on from where it was held
  /** `onCut`: something outside the page has stopped the sound, such as a phone call. A file may take ten seconds. With `patience` it may take longer, as long as it goes on arriving: this is how long nothing may come, in milliseconds. `guarded`: a sound that stands still by itself is cut too.
   * With several voices, the first is the one to hear. A sound that it does not have, or that does not come, is heard in the next one. */
  constructor(voices: string | readonly Voice[], private readonly onChange: (s: Sound, at: number) => void, private readonly onCut?: () => void, private readonly patience?: number, private readonly guarded = false) {
    this.voices = typeof voices === 'string' ? [{ folder: voices }] : voices;
    const lost = () => { if (this.sounding) { this.sounding = false; this.place = this.audio.currentTime; onCut?.(); } };
    this.audio.addEventListener('ended', () => this.ended?.());
    this.audio.addEventListener('pause', () => { if (this.audio.paused && !this.audio.ended) lost(); });
    if (onCut) this.audio.addEventListener('error', lost); // it broke in the middle, and no end will come
  }
  /** Looks at the sound of this turn from its beginning until it is over. */
  private guard(mine: number): () => void {
    if (!this.guarded) return () => {};
    let w = watch(performance.now());
    const { audio } = this, timer = setInterval(() => {
      if (mine !== this.turn) return clearInterval(timer);
      const seen = { at: audio.currentTime, length: audio.duration, meant: !document.hidden && this.sounding }; w = look(w, performance.now(), seen); const is = verdict(w, seen); if (!is) return;
      w = watch(performance.now()); this.sounding = false; this.place = audio.currentTime;
      if (is === 'over') return this.ended?.();
      this.stuck++; this.onCut?.(); audio.pause();
    }, EVERY);
    return () => clearInterval(timer);
  }
  /** Asks the element to play, but nobody waits for ever for its answer: after eight seconds in which the page could be seen, it is told to be quiet. If the sound begins after all, it is stopped at once, unless the element has another one by then. */
  private ask(mine: number): Promise<void> {
    return new Promise((yes, no) => {
      const { audio } = this; let w = { ...watch(performance.now()), at: 0 }, late = false;
      const timer = setInterval(() => { w = look(w, performance.now(), { at: 0, length: 0, meant: !document.hidden }); if (w.for < STILL) return; late = true; clearInterval(timer); if (mine === this.turn) audio.pause(); no(new DOMException('', LATE)); }, EVERY);
      audio.play().then(() => { if ((late || mine !== this.turn) && this.holder === mine) audio.pause(); yes(); }, no).finally(() => clearInterval(timer));
    });
  }
  /** Starts what the element holds, always the same element, so that the learner's tap still counts. A refusal means that nothing was heard, so trying again repeats nothing. `fresh`: the file is opened again first, and goes on from `place`. Null: it plays. Otherwise the name of the error. */
  private async start(mine: number, place = 0, fresh = false): Promise<string | null> {
    const { audio } = this, there = () => { audio.currentTime = place; }; // not before the length is known: WebKit would stand still there
    for (let n = 0; ; n++) {
      if (fresh || n) { audio.load(); if (place) audio.addEventListener('loadedmetadata', there, { once: true }); }
      try { await this.ask(mine); return null; } catch (e) { const { name } = e as Error; if (mine !== this.turn || name === 'NotAllowedError' || name === 'AbortError' || name === LATE || n >= AGAIN.length) return name; } finally { audio.removeEventListener('loadedmetadata', there); }
      await new Promise(r => setTimeout(r, AGAIN[n])); if (mine !== this.turn) return 'AbortError';
    }
  }
  private async get(id: string): Promise<string | null> {
    const from = this.voices.filter(v => !v.without?.has(id)), whose = this.voices;
    for (const [n, v] of from.entries()) {
      const last = n === from.length - 1, limit = this.patience ?? (last ? 10_000 : SOON), at = v.bundle?.(id), gone = () => this.closed || this.voices !== whose;
      const late = at && !last ? new Promise<null>(r => { this.late.set(id, () => r(null)); }) : null;
      let url = !at || (!isComing(at) && navigator.serviceWorker?.controller) ? await this.fetch(`${v.folder}${id}.mp3`, limit) : null;
      if (!url && at && !gone()) url = await this.cut(at, id, limit, late);
      if (url || gone()) return url;
    }
    return null;
  }
  /** A bundle may take longer than a single sound, as long as it goes on arriving: the limit is for how long nothing comes. But nobody waits for a line that long: see `play`. */
  private async cut(at: string, id: string, patience: number, late: Promise<null> | null): Promise<string | null> {
    const comes = fromBundle(at, id, this, patience), b = await (late ? Promise.race([comes, late]) : comes); return b && URL.createObjectURL(b);
  }
  private async fetch(file: string, patience: number): Promise<string | null> {
    const stop = new AbortController(), begin = () => setTimeout(() => stop.abort(), patience); let timer = begin();
    this.loading.add(stop);
    try {
      const r = await fetch(file, { signal: stop.signal });
      if (!r.ok || !/^audio\//.test(r.headers.get('content-type') ?? '')) return null; // some servers send a page in place of a missing file
      if (this.patience === undefined || !r.body) return URL.createObjectURL(await r.blob());
      const parts: Uint8Array<ArrayBuffer>[] = [], from = r.body.getReader();
      for (let x = await from.read(); !x.done; x = await from.read()) { parts.push(x.value); clearTimeout(timer); timer = begin(); }
      return URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' }));
    } catch { return null; } finally { clearTimeout(timer); this.loading.delete(stop); }
  }
  /** Gets lines ready, so that they start at once. */
  prepare(ids: readonly string[]): void { for (const id of ids) { this.early.add(id); void this.file(id); } }
  /** Lets somebody else speak from now on, and gets the same lines ready again. Only while nothing plays. */
  use(voices: readonly Voice[]): void {
    if (voices.map(v => v.folder).join() === this.voices.map(v => v.folder).join()) return;
    this.voices = voices;
    for (const l of this.loading) l.abort();
    letGo(this);
    const old = [...this.files.values()]; this.files.clear();
    for (const f of old) void f.then(url => { if (url) URL.revokeObjectURL(url); });
    this.prepare([...this.early]);
  }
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
      const mine = f;
      void f.then(url => { if (this.files.get(id) === mine && !url) this.files.delete(id); else if (url && this.closed) URL.revokeObjectURL(url); }); // try again next time
    }
    return f;
  }
  /** Takes the tap of the learner, for a sound that comes later by itself: after a few seconds the tap would no longer count. */
  open(): void { if (!this.played) this.audio.load(); }
  /** Plays these one after the other: lines by their id, and recordings, which are let go as soon as they have been heard. */
  async play(...list: (string | Blob)[]): Promise<void> {
    const mine = ++this.turn;
    this.sounding = false; this.audio.pause(); this.ended?.(); // what was playing before lets go of its recording
    // Safari lets this element play later without a tap only if a tap has started or loaded it. The first sound may be missing, and then nothing would start it. So the tap loads it, still empty.
    this.open();
    for (const [at, x] of list.entries()) {
      const say = (s: Sound) => { if (mine === this.turn) this.onChange(s, at); };
      say('loading');
      const hurry = typeof x === 'string' ? setTimeout(() => this.late.get(x)?.(), SOON) : undefined;
      const url = typeof x === 'string' ? await this.file(x) : URL.createObjectURL(x), done = () => { if (url && typeof x !== 'string') URL.revokeObjectURL(url); };
      clearTimeout(hurry); if (mine !== this.turn) return done();
      if (!url) return say('missing');
      const over = new Promise<void>(r => { this.ended = r; });
      this.audio.src = url; this.holder = mine; this.stuck = 0; const enough = this.guard(mine);
      const no = await this.start(mine); if (no) { enough(); say(no === 'NotAllowedError' || no === LATE ? 'blocked' : 'missing'); return done(); }
      this.played = true; if (mine !== this.turn) { enough(); return done(); }
      this.sounding = true; this.begun = mine; say('playing');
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
  goOn(): Promise<boolean> {
    const mine = this.turn; if (this.going?.turn === mine) return this.going.is; // a second tap
    const is = this.again(mine).finally(() => { if (this.going?.is === is) this.going = null; }); this.going = { turn: mine, is }; return is;
  }
  private async again(mine: number): Promise<boolean> {
    const { audio } = this;
    if (this.sounding) return true;
    if (!mine || this.begun !== mine || audio.ended || !audio.error && audio.currentTime < this.place - 1) return false; // some phones go back to the start of a sound that they have dropped
    if (await this.start(mine, this.place, !!audio.error || this.stuck > 1) || mine !== this.turn) return false; // going on was not enough the last time
    return this.sounding = true;
  }
  stop(): void { this.turn++; this.sounding = false; this.audio.pause(); this.ended?.(); this.onChange('idle', 0); }
  /** Lets go of every file. */
  close(): void {
    this.turn++; this.sounding = false; this.audio.pause(); this.ended?.(); this.audio.removeAttribute('src');
    this.closed = true;
    for (const l of this.loading) l.abort();
    letGo(this);
    for (const f of this.files.values()) void f.then(url => { if (url) URL.revokeObjectURL(url); });
    this.files.clear();
  }
}
