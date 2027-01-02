import { cutter } from './bundle.js';

/** Sounds that come many in one file. Each is there as soon as its own bytes have arrived, and nobody waits for the whole file. A file that several lines or players want is fetched once. */
interface Coming { sound: (id: string) => Promise<Blob | null>; users: Set<object>; stop: AbortController; go: () => void }
const all = new Map<string, Coming>(), queue: Coming[] = [], ATONCE = 2; // more at once would only make the first line wait for the others
let running = 0;
const more = () => { while (running < ATONCE && queue.length) { running++; queue.shift()!.go(); } };

/** `patience`: how long nothing may arrive, in milliseconds. */
function open(at: string, patience: number): Coming {
  const got = new Map<string, Blob>(), ears = new Map<string, ((b: Blob | null) => void)[]>(), stop = new AbortController(); let over = false;
  const tell = (id: string, b: Blob | null) => { for (const hear of ears.get(id) ?? []) hear(b); ears.delete(id); };
  const end = () => { if (over) return; over = true; for (const id of [...ears.keys()]) tell(id, null); };
  async function go() {
    let timer: ReturnType<typeof setTimeout> | undefined, whole = false; const wait = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), patience); };
    wait();
    try {
      const r = await fetch(at, { signal: stop.signal }), cut = cutter((id, bytes) => { const b = new Blob([bytes], { type: 'audio/mpeg' }); got.set(id, b); tell(id, b); });
      if (r.ok && r.headers.get('content-type')?.startsWith('application/octet-stream')) { // some servers send a page in place of a missing file
        if (r.body) { const from = r.body.getReader(); for (let x = await from.read(); !x.done; x = await from.read()) { wait(); cut(x.value); } } else cut(new Uint8Array(await r.arrayBuffer()));
        whole = true;
      }
    } catch { /* what has arrived can be heard, and the rest is missing */ }
    clearTimeout(timer); end(); if (!whole && all.get(at) === coming) all.delete(at); // try again next time
    running--; more();
  }
  const coming: Coming = { users: new Set(), stop, go: () => void go(), sound: id => (over || got.has(id) ? Promise.resolve(got.get(id) ?? null) : new Promise(r => { ears.set(id, [...(ears.get(id) ?? []), r]); })) };
  stop.signal.addEventListener('abort', end);
  return coming;
}
export const isComing = (at: string): boolean => all.has(at);
/** One sound out of a bundle, or null if it does not come. What has come stays in memory for as long as somebody uses the bundle, so the lines after it need no connection. */
export function fromBundle(at: string, id: string, user: object, patience: number): Promise<Blob | null> {
  let b = all.get(at);
  if (!b) { all.set(at, b = open(at, patience)); queue.push(b); }
  b.users.add(user); more();
  return b.sound(id);
}
/** Somebody needs no bundle any more. What nobody needs stops coming, and goes. */
export function letGo(user: object): void {
  for (const [at, b] of all) if (b.users.delete(user) && !b.users.size) { all.delete(at); const n = queue.indexOf(b); if (n >= 0) queue.splice(n, 1); b.stop.abort(); }
}
