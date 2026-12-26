import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportState, readFile } from '../src/app/lib/backup.ts';
import { addPractice, erase, newState, replaceWith, type Practice, type State } from '../src/app/lib/state.ts';

/** The whole of sync on one device, but for the pages: src/app/sync/index.ts with a Drive made of `fetch`. */
vi.mock('../src/app/boot.ts', () => ({ claimReply: () => ({ kind: 'token', token: 'ya29.token', expiresAt: Date.now() + 3e6, then: 'sync' }) }));
const DAY = 864e5, SYNC = 'https://www.googleapis.com', practice = (id: string, at = Date.now()): Practice => ({ id, at, phase: 'topic', about: [], secs: 60, turns: 1, ticked: [], missed: [], markedAt: 0 });
const label = 'a'.repeat(32), copy = (s: State) => exportState(s, { copies: [label], topics: [] });
let files: Map<string, string>, fail = false, n = 0;
const ids = (s: State) => s.practices.map(p => p.id).sort(), drive = () => { expect(files.size).toBe(1); return readFile([...files.values()][0]!).state; };

beforeEach(() => {
  vi.resetModules(); files = new Map(); fail = false;
  const data: Record<string, string> = {}, box = Object.defineProperties(data, Object.fromEntries(Object.entries({ getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; }, removeItem: (k: string) => { delete data[k]; } }).map(([k, value]) => [k, { value }])));
  vi.stubGlobal('localStorage', box); vi.stubGlobal('sessionStorage', box); vi.stubGlobal('window', { localStorage: box, addEventListener: () => {} }); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('document', { addEventListener: () => {}, querySelector: () => null }); vi.stubGlobal('caches', { keys: async () => [] }); vi.stubGlobal('dispatchEvent', () => true);
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const u = new URL(url), id = u.pathname.split('/files/')[1], json = (x: unknown) => new Response(JSON.stringify(x)); expect(u.origin).toBe(SYNC);
    if (fail) return new Response('{}', { status: 400 });
    if (u.pathname.endsWith('/about')) return json({ user: { displayName: 'Ada', emailAddress: 'ada@example.org' } });
    if (init.method === 'POST') { const key = `file${++n}`, text = String(init.body).split('\r\n\r\n')[2]!.split('\r\n--')[0]!; files.set(key, text); return json({ id: key, md5Checksum: text }); }
    if (init.method === 'PATCH') { files.set(id!, String(init.body)); return json({ id, md5Checksum: String(init.body) }); }
    if (init.method === 'DELETE') { files.delete(id!); return new Response(null, { status: 204 }); }
    return id ? new Response(files.get(id)) : json({ files: [...files].map(([k, t]) => ({ id: k, md5Checksum: t, createdTime: k, size: String(t.length) })) });
  });
});
afterEach(() => vi.unstubAllGlobals());
/** A device that has synced once. */
async function device(s: State) {
  const { store } = await import('../src/app/lib/store.ts'), sync = await import('../src/app/sync/index.ts');
  store.update(() => s); const settled = () => vi.waitFor(() => expect(sync.now()).toMatchObject({ busy: false })); files.set('file0', copy(s));
  sync.resume(); await settled(); expect(sync.now().problem).toBeNull(); expect(sync.now().lastAt).not.toBeNull();
  return { store, sync, tap: async () => { sync.syncNow(); await settled(); }, settled };
}

describe('“Delete everything” that has not reached Drive yet', () => {
  const pending = async () => { const d = await device(addPractice(newState(), practice('x'))); fail = true; await d.sync.eraseEverywhere(); fail = false; expect(d.sync.now()).toMatchObject({ erasing: true, connected: true }); return d; };
  it('signs out once nothing is left', async () => { const d = await pending(); await d.tap(); expect(d.sync.now()).toMatchObject({ connected: false, note: expect.stringMatching(/deleted here and in Google Drive/) }); expect(ids(drive())).toEqual([]); });
  it('does not claim so when another device has deleted later and made new progress: that comes here, and it stays signed in', async () => {
    const d = await pending(), y = addPractice({ ...erase(newState()), resetAt: d.store.state.resetAt + 1 }, practice('y')); files.set('file0', copy(y)); await d.tap();
    expect(ids(d.store.state)).toEqual(['y']); expect(d.sync.now()).toMatchObject({ connected: true, erasing: false, note: expect.stringMatching(/another device has saved newer progress/) }); expect(ids(drive())).toEqual(['y']);
    await d.tap(); expect(d.sync.now()).toMatchObject({ connected: true, note: null });
  });
  it('stays signed in when the learner has practised here since', async () => { const d = await pending(); d.store.update(s => addPractice(s, practice('after'))); await d.tap(); expect(ids(drive())).toEqual(['after']); expect(d.sync.now()).toMatchObject({ connected: true, erasing: false, note: expect.stringMatching(/What you did after that is saved/) }); });
  it('stays a deletion when its date is put right, but asks again', async () => {
    const d = await pending(), ahead = Date.now() + 30 * DAY; d.store.update(s => ({ ...s, resetAt: ahead, prefsAt: ahead })); const c = JSON.parse(localStorage.getItem('speakeasy:sync')!); c.erase.mark = c.erase.at = ahead; localStorage.setItem('speakeasy:sync', JSON.stringify(c)); vi.resetModules();
    const { store } = await import('../src/app/lib/store.ts'), sync = await import('../src/app/sync/index.ts'), done = () => vi.waitFor(() => expect(sync.now().busy).toBe(false)); sync.resume(); await done(); expect(sync.now().problem).toMatchObject({ repair: true });
    await sync.repair(); expect(sync.now().ask).toMatchObject({ kind: 'erase', here: false }); expect(ids(store.state)).toEqual([]); expect(ids(drive())).toEqual(['x']); // before: the progress came back, and the deletion waited for ever
    await sync.eraseToo(); expect(ids(drive())).toEqual([]); expect(sync.now()).toMatchObject({ connected: false, erasing: false, note: expect.stringMatching(/deleted here and in Google Drive/) });
  });
});
it('“delete it there too” covers only what the question showed', async () => {
  const d = await device(addPractice(newState(), practice('x', Date.now() - 5000))); d.store.update(s => replaceWith(s, addPractice(newState(), practice('file')))); await d.tap(); expect(d.sync.now().ask).toMatchObject({ kind: 'erase', here: false });
  files.set('file0', copy(addPractice(addPractice(newState(), practice('x', Date.now() - 5000)), practice('meanwhile')))); await d.sync.eraseToo(); expect(d.sync.now().ask).toMatchObject({ kind: 'erase', here: false }); expect(ids(drive())).toEqual(['meanwhile', 'x']);
  await d.sync.eraseToo(); expect(ids(drive())).toEqual(['file']);
});
it('one answer is enough when dates have to be put right as well', async () => {
  const d = await device(addPractice(newState(), practice('x'))); d.store.update(s => replaceWith(s, addPractice(newState(), practice('file')))); files.set('file0', copy(addPractice(newState(), practice('ahead', Date.now() + 30 * DAY)))); await d.tap(); expect(d.sync.now().problem).toMatchObject({ repair: true });
  await d.sync.repair(); expect(d.sync.now().ask).toMatchObject({ kind: 'erase', here: false }); await new Promise(r => setTimeout(r, 5)); await d.sync.eraseToo(); expect(d.sync.now()).toMatchObject({ ask: null, problem: null }); expect(ids(drive())).toEqual(['file']);
});
it('a file loaded in place of what is here does not bring back the copy in Drive unasked', async () => {
  const d = await device(addPractice(newState(), practice('x'))); d.store.update(s => replaceWith(s, addPractice(newState(), practice('file')))); await d.tap();
  expect(d.sync.now().ask).toMatchObject({ kind: 'erase', here: false }); expect(ids(d.store.state)).toEqual(['file']); await d.sync.eraseToo(); expect(ids(drive())).toEqual(['file']); expect(d.sync.now().connected).toBe(true);
});
it('an earlier version is not half brought back when its topic cannot be kept', async () => {
  const d = await device({ ...newState(), topic: { title: 'Now', points: [], at: Date.now() } }), { MOST, keepTopics } = await import('../src/app/sync/topics.ts'); keepTopics(Array.from({ length: MOST }, (_, i) => ({ title: `t${i}`, points: [], at: 1 })));
  expect(await d.sync.bringBack({ at: 1, state: { ...addPractice(newState(), practice('old')), topic: { title: 'Then', points: [], at: 5 } } })).toBe(false); expect(ids(d.store.state)).toEqual([]);
});
