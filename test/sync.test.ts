import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOOGLE_CLIENT_ID } from '../src/config.ts';
import { exportState, openFile, readFile } from '../src/app/lib/backup.ts';
import { MAX_PRACTICES, NewerVersionError, StateError, VERSION, addPractice as addFor, addResult, addTried, allPractices, changeDate, changeSettings, changeTopic as changeFor, combineWith, erase, forgetTries, isBlank, keyOf, newState, parseState, prepOf, replaceWith, type Practice, type State } from '../src/app/lib/state.ts';
import { NewerVersionError as Newer4, addPractice as add4, changeTopic as topic4, mergeStates as merge4, newState as new4, parseState as parse4, type State as State4 } from './fixture/state-4.ts';
import { readAccount, sameAccount } from '../src/app/sync/account.ts';
import { PENDING_KEY, SCOPE, TokenBox, beginSignIn, takeReply, validClientId } from '../src/app/sync/auth.ts';
import { acceptErase, isAhead, lost, openCopy, setRight, sharedText, staysAfter, toShared, topicMark, topicText, writeCopy, type Odd } from '../src/app/sync/copy.ts';
import { Drive, DriveError, type RemoteFile } from '../src/app/sync/drive.ts';
import { findEarlier } from '../src/app/sync/earlier.ts';
import { CannotKeep, DatesAhead, EraseAhead, OtherCopy, Unseen, deleteCopies, dropAside, holdsCopy, setCopiesAside, syncOnce, type Consent, type Kept, type Local, type Plan } from '../src/app/sync/engine.ts';
import { MOST, TOPICS_KEY, dropTopic, keepTopics, olderTopics, unreadTopics } from '../src/app/sync/topics.ts';
import { GOLDEN } from './fixture/golden.ts';
import { G7, addPractice, changeTopic, of, put, setDate } from './fixture/states.ts';

const root = fileURLToPath(new URL('..', import.meta.url)), DAY = 864e5;
function rng(seed: number) { return (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) % n; }; }
/** The one of today, one to come, and one with a name that every object has. */
const EXAMS = [G7, 'ielts-life-b1', 'constructor'] as const;
let made = 0;
const practice = (id = `p-${++made}`, at = Date.now()): Practice => ({ id, at, phase: 'topic', about: ['x.y'], secs: 60, turns: 2, ticked: [], missed: [], markedAt: 0 });
const withPractice = (...ids: string[]) => ids.reduce((s, id) => addPractice(s, practice(id)), newState());
const ids = (d: { s: State }) => allPractices(d.s).map(p => p.id).sort();

class Box { data = new Map<string, string>(); full = false; getItem(k: string) { return this.data.get(k) ?? null; } setItem(k: string, v: string) { if (this.full) throw new Error('full'); this.data.set(k, v); } removeItem(k: string) { this.data.delete(k); } }
describe('signing in', () => {
  const start = (box: Box, o: object = {}) => new URL(beginSignIn({ clientId: GOOGLE_CLIENT_ID, redirectUri: 'https://x.example/', box, route: '#/settings', then: 'sync', now: 1000, ...o }));
  const back = (box: Box, hash: string, o: { search?: string; now?: number } = {}) => { const seen: string[] = [], r = takeReply({ hash, search: o.search ?? '', pathname: '/' }, p => seen.push(p), () => box, o.now ?? 2000); return { r, seen }; };
  const good = (state: string) => `#state=${state}&access_token=ya29.tokentokentoken&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(SCOPE)}`;

  it('has a client ID of the right shape, and no secret anywhere', () => {
    expect(validClientId(GOOGLE_CLIENT_ID)).toBe(true);
    for (const x of ['', 'GOCSPX-secret', '1-a.apps.googleusercontent.com.evil.test', `${GOOGLE_CLIENT_ID}\n`]) expect(validClientId(x)).toBe(false);
    expect(readFileSync(join(root, 'src/config.ts'), 'utf8')).not.toMatch(/GOCSPX|client_secret/);
  });
  it('asks for one permission and nothing lasting', () => {
    const u = start(new Box()), q = u.searchParams;
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth'); expect(SCOPE).toBe('https://www.googleapis.com/auth/drive.appdata');
    expect(Object.fromEntries(q)).toEqual({ client_id: GOOGLE_CLIENT_ID, scope: SCOPE, response_type: 'token', include_granted_scopes: 'false', redirect_uri: 'https://x.example/', state: q.get('state') });
    expect(q.get('state')).toMatch(/^[0-9a-f]{64}$/); expect(start(new Box()).searchParams.get('state')).not.toBe(q.get('state'));
    expect(start(new Box(), { hint: 'a@x.org' }).searchParams.get('login_hint')).toBe('a@x.org'); expect(start(new Box(), { hint: 'a@x.org', choose: true }).searchParams.has('login_hint')).toBe(false);
  });
  it('accepts its own reply once', () => {
    const box = new Box(), s = start(box).searchParams.get('state')!, { r, seen } = back(box, good(s));
    expect(r).toEqual({ kind: 'token', token: 'ya29.tokentokentoken', expiresAt: 2000 + 3599e3, then: 'sync' }); expect(seen).toEqual(['/', '/#/settings']); expect(box.data.size).toBe(0);
    expect(back(box, good(s))).toEqual({ r: { kind: 'stray' }, seen: ['/'] });
  });
  it('cleans up and ignores a reply that nobody asked for', () => {
    for (const h of [good('0'.repeat(64)), '#error=access_denied', '#access_token=x', '#state=%zz&access_token=%', `#access_token=${'x'.repeat(1e5)}`]) expect(back(new Box(), h)).toEqual({ r: { kind: 'stray' }, seen: ['/'] });
  });
  it('says nothing about a link with ?state= or ?code=, which no sign-in here ever uses, and stays on its page', () => {
    for (const search of ['?state=1', '?code=abc', '?code=abc&state=1', '?error=x']) { expect(back(new Box(), '#/progress', { search })).toEqual({ r: null, seen: ['/#/progress'] }); expect(back(new Box(), '', { search })).toEqual({ r: null, seen: ['/'] }); }
    const box = new Box(); start(box); expect(back(box, '', { search: '?code=abc&state=1' }).r).toEqual({ kind: 'failed', reason: 'mismatch' }); // but somebody who is on the way back hears that it failed
  });
  it('leaves ordinary addresses alone', () => { const box = new Box(); start(box); for (const h of ['', '#/progress', '#/general/state=1&error=2', '#top']) expect(back(box, h)).toEqual({ r: null, seen: [] }); expect(box.data.size).toBe(1); });
  it.each<[string, (h: string) => string, string, number?]>([
    ['a forged state', h => h.replace(/state=\w+/, `state=${'a'.repeat(64)}`), 'mismatch'], ['no state', h => h.replace(/state=\w+&/, ''), 'mismatch'], ['two states', h => `${h}&state=${'a'.repeat(64)}`, 'mismatch'],
    ['no scope', h => h.replace(/&scope=.*/, ''), 'scope'], ['another scope', h => h.replace('drive.appdata', 'drive'), 'scope'], ['a longer scope', h => `${h}.evil`, 'scope'], ['a refusal', h => h.replace(/access_token=[^&]+/, 'error=access_denied'), 'denied'], ['a refusal with a token', h => `${h}&error=x`, 'other'],
    ['markup for a token', h => h.replace('ya29.', '<b>'), 'other'], ['a line break in the token', h => h.replace('ya29.', 'ya%0d%0a29'), 'other'], ['two tokens', h => `${h}&access_token=ya29.otherother`, 'other'], ['another kind of token', h => h.replace('Bearer', 'MAC'), 'other'], ['no expiry', h => h.replace('3599', 'soon'), 'other'], ['an endless token', h => h.replace('3599', '1e9'), 'other'],
    ['a late reply', h => h, 'mismatch', 1000 + 11 * 60e3], ['a reply from before the question', h => h, 'mismatch', 500],
  ])('refuses %s', (_, spoil, reason, now) => {
    const box = new Box(), s = start(box).searchParams.get('state')!, { r, seen } = back(box, spoil(good(s)), { now });
    expect(r).toEqual({ kind: 'failed', reason }); expect(seen[0]).toBe('/'); expect(seen.join()).not.toMatch(/ya29|token/); expect(box.data.size).toBe(0);
  });
  it('goes back only to a page of the app', () => { for (const route of ['https://evil.test', '#//evil.test/<b>', 'javascript:1', '', `#/${'x'.repeat(400)}`]) { const box = new Box(); start(box, { route }); expect(JSON.parse(box.data.get(PENDING_KEY)!).route).toBe('#/settings'); } });
  it('drops the token a minute early, and keeps it out of any printout', () => {
    vi.useFakeTimers(); const gone = vi.fn(), t = new TokenBox(gone);
    t.set('secret-token', Date.now() + 120e3); expect(t.get()).toBe('secret-token'); expect(JSON.stringify(t)).not.toContain('secret');
    vi.advanceTimersByTime(61e3); expect(t.get()).toBeNull(); expect(gone).toHaveBeenCalledOnce(); vi.useRealTimers();
  });
  it('is taken out of the address before any other module of the app runs', () => {
    const imports = [...readFileSync(join(root, 'src/app/main.tsx'), 'utf8').matchAll(/^import (?:.* from )?'([^']+)'/gm)].map(m => m[1]!);
    expect(imports.filter(i => i.startsWith('.') && !i.endsWith('.css'))[0]).toBe('./boot.ts');
    // The one script before it, for the entrance, does not take a reply for the home page.
    const look = readFileSync(join(root, 'public/look.js'), 'utf8'), home = /\/(\^[^\n]*?)\/\.test\(location\.hash\)/.exec(look); expect(home).not.toBeNull();
    for (const h of [good('0'.repeat(64)), '#error=access_denied&state=x']) expect(new RegExp(home![1]!).test(h)).toBe(false);
  });
});

/** Drive in memory, with a hook to let something else happen in between. */
class Cloud {
  files = new Map<string, string>(); set = new Map<string, string>(); past = new Map<string, string[]>(); n = 0; calls: string[] = []; before: Record<string, (() => unknown) | undefined> = {};
  private async step(k: string) { this.calls.push(k); const f = this.before[k]; if (f) { this.before[k] = undefined; await f(); } }
  put(text: string) { const id = `file${String(++this.n).padStart(3, '0')}`; this.files.set(id, text); this.past.set(id, [text]); return id; }
  async list(aside = false): Promise<RemoteFile[]> { await this.step('list'); return [...this.files, ...(aside ? this.set : [])].map(([id, t]) => ({ id, sum: t, created: id, size: Buffer.byteLength(t) })); }
  async read(id: string) { await this.step('read'); const t = this.files.get(id) ?? this.set.get(id); if (t === undefined) throw new DriveError('gone'); return t; }
  async update(id: string, t: string) { await this.step('write'); if (!this.files.has(id)) throw new DriveError('gone'); this.files.set(id, t); this.past.get(id)!.push(t); return { id, sum: t }; }
  async create(t: string) { await this.step('write'); return { id: this.put(t), sum: t }; }
  async remove(id: string) { await this.step('remove'); this.files.delete(id); this.set.delete(id); this.past.delete(id); }
  async setAside(id: string) { this.set.set(id, this.files.get(id)!); this.files.delete(id); }
  async revisions(id: string) { return this.past.get(id)!.map((t, i) => ({ id: String(i), sum: t, at: i + 1, size: t.length })); }
  async readRevision(id: string, r: string) { return this.past.get(id)![Number(r)]!; }
  get all() { return [...this.files.values()]; }
  get state() { expect(this.files.size).toBe(1); return openCopy(this.all[0]!).state; }
}
interface Device { s: State; copies: string[]; topics: string[]; consent: Consent | null; kept: Kept[]; room: boolean; local: Local }
const device = (s: State = newState()): Device => {
  const d: Device = { s, copies: [], topics: [], consent: null, kept: [], room: true, local: null as unknown as Local };
  d.local = { get: () => d.s, merge: f => { d.s = f(d.s); }, still: () => {}, consent: () => d.consent, keep: t => { if (!d.room) return false; d.kept.push(...t); return true; } };
  return d;
};
const run = async (c: Cloud, d: Device, plan: Partial<Plan> = {}) => {
  const done = await syncOnce(c as unknown as Drive, d.local, { expect: [], rejoin: null, copies: d.copies, topics: d.topics, ...plan });
  d.copies = done.copies; d.topics = done.topics; if (d.consent && d.consent.mark <= done.mark) d.consent = null; return done;
};
/** Runs a sync that must stop with a question, and checks that nothing has changed on either side. */
async function stops<E>(type: new (...a: never[]) => E, c: Cloud, d: Device, plan: Partial<Plan> = {}): Promise<E> {
  const was = d.s, files = [...c.files], n = c.calls.length, e: unknown = await run(c, d, plan).then(() => 'no question', x => x);
  expect(e).toBeInstanceOf(type); expect(d.s).toBe(was); expect([...c.files]).toEqual(files); expect(c.calls.slice(n)).not.toContain('write'); expect(c.calls.slice(n)).not.toContain('remove'); return e as E;
}
const deleteAll = (d: Device, everywhere: boolean) => { d.s = erase(d.s); d.consent = everywhere ? { mark: d.s.resetAt, at: Date.now(), all: false } : null; };
const agree = async (c: Cloud, d: Device) => { const e = await stops(EraseAhead, c, d); expect(e.here).toBe(true); d.s = acceptErase(d.s, e.mark); await run(c, d); };

describe('the copy', () => {
  const full = (): State => { const s = addResult(changeTopic(changeSettings(setDate(withPractice('p-1'), '2027-03-04'), { theme: 'dark', text: 'larger', opening: 'off' }), 'My topic', ['One', 'Two']), 'say/x', true); return { ...s, backupAt: 5, exams: put(s, { practices: [{ ...of(s).practices[0]!, ticked: ['0123abcd'] }] }).exams }; };
  it('holds these fields and no others', () => {
    const paths = new Set<string>(), walk = (x: unknown, p: string) => { if (Array.isArray(x)) for (const y of x) walk(y, `${p}[]`); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, p ? `${p}.${k}` : k); else paths.add(p); };
    const s = parseState(full());
    walk(JSON.parse(writeCopy(toShared(s), ['0'.repeat(32)], ['0123abcd'])), '');
    // A new part of the state must be added here by hand, and to the privacy notice.
    const allowed = ['app', 'format', 'exportedAt', 'copies[]', 'topics[]', 'state.v', 'state.createdAt', 'state.updatedAt', 'state.backupAt', 'state.resetAt', 'state.exam', 'state.examAt', 'state.exams.gese-7.examDate', 'state.exams.gese-7.dateAt', ...['id', 'at', 'phase', 'about[]', 'secs', 'turns', 'ticked[]', 'markedAt'].map(k => `state.exams.gese-7.practices[].${k}`), ...['title', 'points[]', 'at'].map(k => `state.exams.gese-7.topic.${k}`), ...['id', 'at', 'times', 'missed', 'step', 'due'].map(k => `state.general[].${k}`), ...['theme', 'text', 'opening'].map(k => `state.settings.${k}`),
      ...['forgotAt', 'lists[].id', 'lists[].set', ...['word', 'at', 'margin', 'clear'].map(k => `lists[].tries[].${k}`)].map(k => `state.tries.${k}`)]; // version 4 of the state: how often a sound was heard, as numbers
    expect([...paths].filter(p => !allowed.includes(p))).toEqual([]);
  });
  it('leaves out what belongs to the device', () => { expect(toShared(full())).toMatchObject({ backupAt: null, settings: newState().settings }); expect(sharedText(full())).not.toMatch(/dark|larger|"off"/); });
  it('cannot take a recording: the types refuse it', () => {
    type With<T> = State & { extra: T }; type Plain<T> = [Odd<T>] extends [never] ? true : false;
    const yes: [Plain<State>, Plain<With<string[]>>] = [true, true], no: [Plain<With<Blob>>, Plain<With<Float32Array[]>>, Plain<With<{ a: ArrayBuffer }>>, Plain<With<() => void>>] = [false, false, false, false];
    expect([...yes, ...no]).toHaveLength(6);
    // @ts-expect-error Only toShared makes something that can be written.
    const wrong = () => writeCopy(newState(), [], []); expect(wrong).toBeTypeOf('function');
  });
  it('is made by code that knows nothing of recordings, models or transcripts', () => {
    const dir = join(root, 'src/app/sync'), seen = new Map<string, string[]>(), files: string[] = [];
    for (const f of readdirSync(dir)) { files.push(join(dir, f)); seen.set(f, [...readFileSync(join(dir, f), 'utf8').matchAll(/(?:from|import\()\s*'([^']+)'/g)].map(m => m[1]!)); }
    const inner = ['auth.ts', 'account.ts', 'copy.ts', 'drive.ts', 'earlier.ts', 'engine.ts', 'topics.ts', 'index.ts', 'start.ts', 'Sync.tsx']; expect([...seen.keys()].sort()).toEqual([...inner].sort());
    const outside = new Set([...seen.values()].flat().filter(i => i.startsWith('..')).map(i => relative(join(root, 'src'), join(dir, i))));
    expect([...outside].sort()).toEqual(['app/boot.ts', 'app/lib/backup.ts', 'app/lib/exams.ts', 'app/lib/part.ts', 'app/lib/state.ts', 'app/lib/store.ts', 'app/ui/GetNew.tsx', 'app/ui/bits.tsx', 'config.ts']);
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/AudioBuffer|MediaRecorder|getUserMedia|Float32Array|transcript/i);
    // And no page or exercise hands anything to it: only these files know it at all.
    const users = execFileSync('grep', ['-rlE', "from '\\.\\.?/(\\.\\./)?sync/", 'src'], { cwd: root, encoding: 'utf8' }).trim().split('\n').sort();
    expect(users).toEqual(['src/app/boot.ts', 'src/app/main.tsx', 'src/app/screens/MyTopic.tsx', 'src/app/screens/Settings.tsx', 'src/app/ui/Frame.tsx', 'src/app/ui/GetNew.tsx']);
  });
  it('is read as strictly as a file, labels included', () => {
    const text = (change: (x: { [k: string]: unknown; state: Record<string, unknown> }) => void) => { const x = JSON.parse(exportState(full(), { copies: ['0'.repeat(32)], topics: ['0123abcd', '<b>'] })); change(x); return JSON.stringify(x); };
    expect(openCopy(text(() => {}))).toMatchObject({ ids: ['0'.repeat(32)], topics: ['0123abcd'] });
    for (const bad of ['x', [1], [{}], ['<b>'], ['0'.repeat(33)], Array(101).fill('0'.repeat(32)), { length: 1 }]) expect(openCopy(text(x => { x.copies = bad; })).ids).toEqual([]);
    for (const [change, type] of [[(x: { state: Record<string, unknown> }) => { x.state.topic = 'x'; }, StateError], [(x: { state: Record<string, unknown> }) => { x.state.exams = { 'gese-7': { practices: [{ id: 1 }] } }; }, StateError], [(x: { state: Record<string, unknown> }) => { x.state.v = 99; }, NewerVersionError]] as const) expect(() => openCopy(text(change))).toThrow(type);
    expect(() => openCopy(text(x => { x.sealed = {}; }))).toThrow(NewerVersionError); expect(() => openCopy(text(x => { x.format = 2; }))).toThrow(NewerVersionError); expect(() => openCopy(text(x => { x.app = 'life'; }))).toThrow(StateError);
    expect(readFile(exportState(full())).copies).toBeUndefined(); expect(of(openFile(exportState(full()))).topic.title).toBe('My topic');
    expect(openCopy(text(x => { x.state.updatedAt = 8e15; })).state.updatedAt).toBeLessThan(Date.now() + 2 * DAY);
  });
});

describe('syncing', () => {
  it('brings two devices together, then writes nothing more', async () => {
    const c = new Cloud(), a = device(withPractice('a')), b = device(withPractice('b'));
    expect((await run(c, a)).first).toBe(true); expect((await run(c, b)).first).toBe(false); await run(c, a);
    expect(ids(a)).toEqual(['a', 'b']); expect(sharedText(a.s)).toBe(sharedText(b.s)); expect(c.files.size).toBe(1);
    c.calls = []; await run(c, a); await run(c, b); expect(c.calls).not.toContain('write');
  });
  it('leaves look and backup date to each device', async () => {
    const c = new Cloud(), a = device(changeSettings(setDate(withPractice('a'), '2027-01-02'), { theme: 'dark' })), b = device({ ...changeSettings(newState(), { text: 'larger' }), backupAt: 7 });
    await run(c, a); await run(c, b); await run(c, a); expect(b.s.settings).toEqual({ ...newState().settings, text: 'larger' }); expect(of(b.s).examDate).toBe('2027-01-02'); expect(b.s.backupAt).toBe(7); expect(a.s.settings.theme).toBe('dark'); expect(c.all[0]).not.toMatch(/dark|larger/);
  });
  it('folds several first copies into one, and deletes only after writing', async () => {
    const two = () => { const c = new Cloud(); for (const x of ['a', 'b']) c.put(exportState(withPractice(x))); return c; };
    const c = two(), d = device(); c.before.write = () => expect(c.files.size).toBe(2); await run(c, d); expect(of(c.state).practices).toHaveLength(2);
    const e = two(); e.before.write = () => { throw new DriveError('full'); }; await expect(run(e, device())).rejects.toMatchObject({ kind: 'full' }); expect(e.files.size).toBe(2);
    const f = two(), g = device(); f.before.remove = () => { throw new DriveError('offline'); }; await expect(run(f, g)).rejects.toMatchObject({ kind: 'offline' }); expect(ids(g)).toEqual(['a', 'b']); await run(f, g); expect(of(f.state).practices).toHaveLength(2);
  });
  it('looks again after writing, and takes in what another device wrote meanwhile', async () => {
    // Both make their first copy at once.
    const c = new Cloud(), a = device(withPractice('a')), b = device(withPractice('b')); c.before.write = () => { c.put(writeCopy(toShared(b.s), ['b'.repeat(32)], [])); };
    expect((await run(c, a)).first).toBe(true); expect(ids(a)).toEqual(['a', 'b']); expect(of(c.state).practices).toHaveLength(2);
    // Another device writes over ours before we have looked.
    b.s = a.s; b.copies = a.copies; a.s = addPractice(a.s, practice('a2')); b.s = addPractice(b.s, practice('b2')); const update = c.update.bind(c); let once = true;
    c.update = async (id, t) => { const w = await update(id, t); if (once) { once = false; c.files.set(id, writeCopy(toShared(b.s), b.copies, [])); } return w; };
    await run(c, a); expect(ids(a)).toEqual(['a', 'a2', 'b', 'b2']); expect(of(c.state).practices).toHaveLength(4);
    // If that never ends, it says so. A list that is a little behind is no reason to start again.
    let n = 0; c.update = async (id, t) => { const w = await update(id, t); c.files.set(id, exportState(withPractice(`n${++n}`), { copies: a.copies, topics: [] })); return w; };
    a.s = addPractice(a.s, practice('a3')); await expect(run(c, a)).rejects.toMatchObject({ kind: 'busy' }); expect(n).toBe(4); expect(ids(a)).toContain('n3');
    const d = new Cloud(), e = device(withPractice('e')); d.create = async t => { const w = { id: d.put(t), sum: t }, list = d.list; d.list = async () => []; void list; return w; }; await run(d, e); expect(d.files.size).toBe(1);
  });
  it('starts again when another device writes meanwhile, and gives up if that never ends', async () => {
    const c = new Cloud(), id = c.put(exportState(withPractice('a'))), d = device(withPractice('b'));
    c.before.read = () => { c.before.list = () => { c.files.set(id, exportState(withPractice('c'))); }; };
    await run(c, d); expect(of(c.state).practices.map(p => p.id).sort()).toEqual(['a', 'b', 'c']);
    let n = 0; const list = c.list.bind(c); c.list = async () => { c.files.set(id, exportState(withPractice(`n${++n}`))); return list(); }; await expect(run(c, d)).rejects.toMatchObject({ kind: 'busy' }); expect(n).toBeLessThan(12);
  });
  it('brings back what a write at the same moment covered, at the next sync', async () => {
    const c = new Cloud(), a = device(withPractice('a')), b = device(withPractice('b')); await run(c, a); await run(c, b);
    a.s = addPractice(a.s, practice('a2')); b.s = addPractice(b.s, practice('b2'));
    c.before.write = async () => { await run(c, b); }; await run(c, a); expect(of(c.state).practices.some(p => p.id === 'b2')).toBe(false);
    await run(c, b); await run(c, a); expect(ids(a)).toEqual(['a', 'a2', 'b', 'b2']); expect(ids(b)).toEqual(ids(a));
  });
  it('keeps what is practised while a sync is under way', async () => {
    const c = new Cloud(), d = device(withPractice('b')); c.put(exportState(withPractice('a'))); c.before.write = () => { d.s = addPractice(d.s, practice('c')); };
    await run(c, d); expect(ids(d)).toEqual(['a', 'b', 'c']); await run(c, d); expect(of(c.state).practices).toHaveLength(3);
  });
  it.each<[string, () => string, new (...a: never[]) => Error]>([
    ['a damaged copy', () => '{"app":', StateError], ['an empty copy', () => '', StateError], ['a foreign copy', () => '{"app":"x"}', StateError], ['a newer state', () => exportState(newState()).replace(/"v":\d+/, '"v":99'), NewerVersionError], ['a newer file', () => exportState(newState()).replace('"format":1', '"format":2'), NewerVersionError],
    ['a copy with a damaged part', () => exportState(withPractice('a')).replace('"secs":60', '"secs":-1'), StateError], ['a copy that is too large', () => 'x'.repeat(2 ** 21 + 1), DriveError],
  ])('leaves %s alone', async (_, text, type) => { const c = new Cloud(); c.put(exportState(withPractice('a'))); c.put(text()); await stops(type, c, device(withPractice('b'))); });
  it('stops if this device signs out at the last moment', async () => {
    const c = new Cloud(), d = device(withPractice('a')); c.put(exportState(withPractice('b'))); const was = c.all; d.local.still = () => { throw new Error('signed out'); };
    await expect(run(c, d)).rejects.toThrow('signed out'); expect(c.all).toEqual(was); expect(c.calls).not.toContain('write');
  });
  it('writes nothing if this device did not take in the merged progress', async () => { const c = new Cloud(), d = device(withPractice('a')); c.put(exportState(withPractice('b'))); d.local.merge = f => { f(d.s); }; await expect(run(c, d)).rejects.toThrow('not taken in'); expect(c.calls).not.toContain('write'); });
  it('copes with a full list', async () => {
    const many = (x: string, from: number) => put(newState(), { practices: Array.from({ length: MAX_PRACTICES }, (_, i) => practice(`${x}${i}`, from + i * 2)) }), c = new Cloud(), a = device(many('a', 1000)), b = device(many('b', 1001));
    await run(c, a); await run(c, b); await run(c, a); expect(of(a.s).practices).toHaveLength(MAX_PRACTICES); expect(sharedText(a.s)).toBe(sharedText(b.s)); c.calls = []; await run(c, b); expect(c.calls).not.toContain('write');
  });
});

describe('two and three devices, at random', { timeout: 60e3 }, () => { // a few seconds each, and more on a busy machine
  /** What the learner did, without deletions. Nothing of it may ever go missing. */
  it('end up the same in any order, and lose nothing', async () => {
    for (let seed = 1; seed <= 150; seed++) {
      const r = rng(seed), c = new Cloud(), all = Array.from({ length: 2 + r(2) }, () => device()), done = new Set<string>(), things = new Set<string>(), topics = new Set<string>(); let clock = Date.now() - 5 * DAY;
      const now = vi.spyOn(Date, 'now').mockImplementation(() => (clock += 1 + r(3)));
      for (let step = 0; step < 40; step++) {
        const d = all[r(all.length)]!, k = r(7);
        if (k < 2) { const p = practice(`s${seed}-${step}`, clock - r(5000)); d.s = addFor(d.s, EXAMS[r(3)]!, p); done.add(p.id); }
        else if (k === 2) { const id = `say/w${r(6)}`; d.s = addResult(d.s, id, !r(2), clock); things.add(id); }
        else if (k === 3) { const e = EXAMS[r(3)]!, was = topicText(prepOf(d.s, e).topic); topics.delete(was); d.s = changeFor(d.s, e, `Topic ${seed}-${step}`, ['p']); topics.add(topicText(prepOf(d.s, e).topic)); }
        else if (k === 4) d.s = changeDate(d.s, EXAMS[r(3)]!, `2027-0${1 + r(9)}-01`);
        else { if (!r(4)) c.before.write = () => { throw new DriveError('offline'); }; else if (!r(4)) { const o = all[r(all.length)]!; if (o !== d) c.before.write = async () => { await run(c, o); }; } await run(c, d).catch(e => { if (!(e instanceof DriveError)) throw e; }); c.before = {}; }
      }
      for (const d of [...all, ...all].sort(() => r(3) - 1)) await run(c, d); for (const d of all) await run(c, d); for (const d of all) await run(c, d);
      now.mockRestore();
      for (const d of all) { expect(sharedText(d.s)).toBe(sharedText(all[0]!.s)); expect(ids(d)).toEqual([...done].sort()); expect(d.s.general.map(m => m.id).sort()).toEqual([...things].sort()); }
      // Every topic that nobody has changed or replaced knowingly is in use, or set aside on some device.
      const safe = new Set(all.flatMap(d => [...EXAMS.map(e => topicText(prepOf(d.s, e).topic)), ...d.kept.map(k => topicText(k.topic))])); expect([...topics].filter(t => !safe.has(t)), `seed ${seed}`).toEqual([]);
    }
  });
  it('never lose anything to a deletion that nobody agreed to', async () => {
    for (let seed = 1; seed <= 150; seed++) {
      const r = rng(1000 + seed), c = new Cloud(), all = Array.from({ length: 3 }, () => device()), alive = new Map<string, Device>(); let clock = Date.now() - 5 * DAY;
      const now = vi.spyOn(Date, 'now').mockImplementation(() => (clock += 1 + r(3)));
      const sync = async (d: Device) => { const before = ids(d); await run(c, d).catch(e => { if (!(e instanceof EraseAhead)) throw e; expect(ids(d)).toEqual(before); }); for (const id of before) expect(ids(d)).toContain(id); };
      for (let step = 0; step < 40; step++) {
        const d = all[r(3)]!, k = r(8);
        if (k < 3) { const p = practice(`s${step}`, clock); d.s = addPractice(d.s, p); alive.set(p.id, d); }
        else if (k === 3) { if (!r(3)) { for (const id of ids(d)) alive.delete(id); deleteAll(d, false); } }
        else { const was = c.files.size ? c.state : null; await sync(d); if (was) expect(lost(was, c.state)).toBe(false); }
      }
      for (const [id, d] of alive) expect(ids(d)).toContain(id); // what each device did since its own last deletion is still there
      now.mockRestore();
    }
  });
  /** With deletions everywhere, both answers, and syncs that break off half way. `topics = []` is what index.ts does to its own note; test/sync-jobs.test.ts holds index.ts itself to it. */
  const gone = async (seed: number) => {
    const r = rng(seed), c = new Cloud(), all = Array.from({ length: 3 }, () => device()), made = new Set<string>(), over = new Set<string>(), edited = new Set<string>(), off = () => { throw new DriveError('offline'); }; let clock = 1.79e12;
    const asks = new Map<Device, EraseAhead>(), rejoin = new Map<Device, Plan['rejoin']>(), things = (d: { s: State }, kept: Kept[] = []) => [...allPractices(d.s).map(p => p.id), ...[...EXAMS.map(e => prepOf(d.s, e).topic), ...kept.map(k => k.topic)].map(topicText)];
    const now = vi.spyOn(Date, 'now').mockImplementation(() => (clock += 1 + r(3))), name = vi.spyOn(crypto, 'randomUUID').mockImplementation(() => `${String(++clock).padStart(8, '0').slice(-8)}-0000-4000-8000-000000000000`);
    const sync = async (d: Device) => { try { await run(c, d, { rejoin: rejoin.get(d) ?? null }); rejoin.delete(d); } catch (e) { if (e instanceof EraseAhead) asks.set(d, e); else if (!(e instanceof DriveError)) throw e; } c.before = {}; };
    const answer = (d: Device, keep: boolean) => {
      const e = asks.get(d)!; asks.delete(d); d.topics = [];
      // What somebody keeps must survive, whatever others have deleted before.
      if (keep) { rejoin.set(d, { at: Math.max(clock, e.upTo), mark: d.s.resetAt }); d.consent = null; for (const x of things(d, d.kept)) over.delete(x); }
      else if (e.here) { for (const x of things(d)) over.add(x); d.s = acceptErase(d.s, e.mark); }
      else { for (const x of things({ s: e.gone })) over.add(x); d.consent = { mark: e.mark, at: e.last, all: true }; }
    };
    const missing = () => { const have = new Set([...all.flatMap(d => things(d, d.kept)), ...c.all.flatMap(t => things({ s: openCopy(t).state }))]); return [...made].filter(x => !over.has(x) && !edited.has(x) && !have.has(x)); };
    try {
      for (let step = 0; step < 100; step++) {
        const d = all[r(3)]!, k = r(20);
        if (asks.has(d) && r(3)) { answer(d, !r(2)); if (r(2)) await sync(d); }
        else if (k < 5) { d.s = addFor(d.s, EXAMS[r(3)]!, practice(`s${step}`, clock)); made.add(`s${step}`); }
        else if (k < 8) { const x = EXAMS[r(3)]!; edited.add(topicText(prepOf(d.s, x).topic)); d.s = changeFor(d.s, x, `Topic ${step}`, []); made.add(topicText(prepOf(d.s, x).topic)); }
        else if (k < 10) { for (const x of things(d, d.kept)) over.add(x); deleteAll(d, true); d.kept = []; d.topics = []; asks.delete(d); rejoin.delete(d); if (r(3)) { if (r(2)) c.before.remove = off; await sync(d); } }
        else { const f = r(8); if (f === 0) c.before.write = off; else if (f === 1) c.before.remove = off; else if (f === 2) c.before.write = () => { c.before.list = off; }; await sync(d); }
        const x = missing(); if (x.length) return x;
      }
      for (let i = 0; i < 6; i++) for (const d of all) { await sync(d); if (asks.has(d)) { answer(d, true); await sync(d); } const x = missing(); if (x.length) return x; }
      for (const d of all) expect(sharedText(d.s), `seed ${seed}`).toBe(sharedText(all[0]!.s));
      return [];
    } finally { now.mockRestore(); name.mockRestore(); }
  };
  it('lose nothing that somebody kept after a deletion', async () => {
    // The last three lose a topic if a device goes on counting it as seen after a deletion.
    for (const seed of [...Array(120).keys(), 1037, 1134, 1391]) expect(await gone(2000 + seed), `seed ${2000 + seed}`).toEqual([]);
  }, 20e3);
});

describe('deleting everything', () => {
  it('reaches Drive only with consent, and each other device only after its own answer', async () => {
    const c = new Cloud(), a = device(withPractice('a')), b = device(withPractice('b')); await run(c, a); await run(c, b); const file = [...c.files.keys()][0]!;
    deleteAll(a, true); await run(c, a); expect(isBlank(c.state)).toBe(true); expect(c.files.has(file)).toBe(false); expect(c.past.size).toBe(1); // a new file, so that no earlier version holds the old progress
    await agree(c, b); expect(isBlank(b.s)).toBe(true); await run(c, a); await run(c, b); expect(isBlank(a.s)).toBe(true);
    b.s = addPractice(b.s, practice('new')); await run(c, b); await run(c, a); expect(ids(a)).toEqual(['new']); // and life goes on
  });
  it('asks before a deletion made here without that choice, or a file loaded in place of everything, reaches Drive', async () => {
    const c = new Cloud(), a = device(withPractice('a')); await run(c, a); deleteAll(a, false); expect((await stops(EraseAhead, c, a)).here).toBe(false);
    const b = device(withPractice('a')); await run(c, b); b.s = replaceWith(b.s, withPractice('z')); const e = await stops(EraseAhead, c, b); expect(e.here).toBe(false); expect(ids({ s: e.gone })).toEqual(['a']);
    b.consent = { mark: e.mark, at: e.last, all: true }; await run(c, b); expect(of(c.state).practices.map(p => p.id)).toEqual(['z']);
  });
  it('asks again about what came to Drive after the person agreed', async () => {
    const c = new Cloud(), a = device(withPractice('a')), b = device(); await run(c, a); await run(c, b); deleteAll(a, true); a.consent!.at -= 1000; b.s = addPractice(b.s, practice('later', Date.now() + 1)); await run(c, b);
    const e = await stops(EraseAhead, c, a); expect(e.here).toBe(false); expect(ids({ s: e.gone })).toContain('later');
  });
  it('does not count for a copy that this device has never seen, unless the person says so', async () => {
    const c = new Cloud(), a = device(withPractice('a')), other = device(withPractice('o')); await run(c, a); deleteAll(a, true); c.files.clear(); await run(c, other); expect((await stops(EraseAhead, c, a)).here).toBe(false);
  });
  it('can be answered with “keep” on either side, and everything comes back', async () => {
    for (const side of ['here', 'there']) {
      const c = new Cloud(), a = device(withPractice('a')), b = device(); await run(c, a); await run(c, b); a.s = addPractice(a.s, practice('a2')); deleteAll(b, true); await run(c, b);
      if (side === 'here') { const e = await stops(EraseAhead, c, a); await run(c, a, { rejoin: { at: Math.max(Date.now(), e.mark), mark: a.s.resetAt } }); await run(c, a); expect(ids(a)).toEqual(['a', 'a2']); await run(c, b); expect(ids(b)).toEqual(['a', 'a2']); }
      else { const d = device(withPractice('d')), e = new Cloud(); await run(e, d); deleteAll(d, false); const q = await stops(EraseAhead, e, d); await run(e, d, { rejoin: { at: Math.max(Date.now(), q.mark), mark: d.s.resetAt } }); expect(ids(d)).toEqual(['d']); await run(e, d); expect(ids(d)).toEqual(['d']); }
    }
  });
  it('sets aside the topic of whoever keeps their progress, also if Drive counts it as replaced', async () => {
    const c = new Cloud(), topic = { title: 'T', points: [], at: 1000 }, a = device(put(withPractice('a'), { topic })), b = device(); await run(c, a); await run(c, b);
    b.s = changeTopic(b.s, 'Newer', []); await run(c, b); deleteAll(b, true); c.before.remove = () => { throw new DriveError('offline'); }; await expect(run(c, b)).rejects.toThrow(); expect(c.files.size).toBe(2); // the copy with the newer topic is still there
    const e = await stops(EraseAhead, c, a); a.topics = []; await run(c, a, { rejoin: { at: Math.max(Date.now(), e.upTo), mark: a.s.resetAt } }); expect(of(a.s).topic.title).toBe('Newer'); expect(a.kept).toEqual([{ exam: G7, topic }]);
  });
  it('an old deletion is not taken for a new one when histories first meet', async () => {
    for (const [mark, copyMark] of [[0, 100], [100, 0]] as const) {
      const c = new Cloud(), old = device({ ...withPractice('a'), resetAt: copyMark }), fresh = device({ ...withPractice('b'), resetAt: mark }); await run(c, old); old.s = addPractice(old.s, practice('c'));
      await run(c, fresh); expect(ids(fresh)).toEqual(['a', 'b']); await run(c, old); await run(c, fresh); expect(ids(old)).toEqual(['a', 'b', 'c']); expect(ids(fresh)).toEqual(ids(old));
      deleteAll(fresh, true); await run(c, fresh); await agree(c, old); // from here on it counts
    }
  });
  it('an exam date that only one side has survives the first meeting', async () => { const c = new Cloud(), a = device(erase(withPractice('a'))), b = device(setDate(withPractice('b'), '2027-02-03')); b.s = put(b.s, { dateAt: 5 }); await run(c, a); await run(c, b); await run(c, a); expect(of(a.s).examDate).toBe('2027-02-03'); });
  it('asks about each file, also when two share a label because a deletion was cut short', async () => {
    const half = async () => { const c = new Cloud(), a = device(withPractice('a')), z = device(); await run(c, a); await run(c, z); const [old] = c.all; deleteAll(a, true); await run(c, a); c.files.clear(); c.put(old!); a.s = erase(withPractice('x')); a.s = { ...a.s, resetAt: a.s.resetAt + 5 }; c.put(writeCopy(toShared(a.s), a.copies, [])); return { c, a, z }; };
    for (const fresh of [true, false]) {
      const { c, z } = await half(); const d = fresh ? device() : z; if (!fresh) d.s = newState();
      const e = await stops(EraseAhead, c, d); expect(e.here).toBe(false); expect(ids({ s: e.gone })).toEqual(['a']);
      await run(c, d, { rejoin: { at: Math.max(Date.now(), e.mark) + 1000, mark: d.s.resetAt } }); expect(ids(d)).toEqual(['a']); expect(of(c.state).practices).toHaveLength(1); await run(c, d); expect(ids(d)).toEqual(['a']); // “keep” ends the question
    }
    const { c, z } = await half(), e = await stops(EraseAhead, c, z); expect(e.here).toBe(true); z.s = acceptErase(z.s, e.mark); // its own first, then what Drive still holds
    const f = await stops(EraseAhead, c, z); expect(f.here).toBe(false); z.consent = { mark: f.mark, at: f.last, all: true }; await run(c, z); expect(isBlank(c.state)).toBe(true); expect(c.files.size).toBe(1);
  });
  it('keeps an exam date that was set after a deletion elsewhere, without a question, and brings it to every device', async () => {
    const c = new Cloud(), a = device(withPractice('a')), b = device(), z = device(); for (const d of [a, b, z]) await run(c, d); b.s = newState(); deleteAll(a, true); a.consent!.at += 10; await run(c, a); b.s = put(setDate(b.s, '2027-06-07'), { dateAt: a.s.resetAt + 5 }); // B had nothing left to ask about
    await run(c, b); await run(c, a); for (const s of [a.s, b.s, c.state]) { expect(of(s).examDate).toBe('2027-06-07'); expect(isBlank(s)).toBe(true); } await agree(c, z); expect(of(z.s).examDate).toBe('2027-06-07'); expect(ids(z)).toEqual([]);
  });
  it('keeps a date that was set after the deletion for whoever answers “Delete it here too”, and says so, also when Drive has it already', async () => {
    const s = put(setDate(withPractice('a'), '2027-06-07'), { dateAt: 500 }), g = acceptErase(s, 400); expect([g.resetAt, prepOf(g, G7).practices, prepOf(g, G7).examDate, staysAfter(s, 400)]).toEqual([400, [], '2027-06-07', true]);
    const old = acceptErase(s, 600); expect([old.exams, staysAfter(s, 600), staysAfter(put(s, { examDate: null }), 400)]).toEqual([{}, false, false]);
    const drive = { ...newState(), resetAt: 400, exams: g.exams }; expect(combineWith(g, drive).exams).toEqual(g.exams); // what the question said is what the next sync leaves
  });
  it('keeps the topic of a device that keeps its progress, although a new one was written after the deletion', async () => {
    for (const more of [[], ['a']]) {
      const c = new Cloud(), a = device(put(withPractice(...more), { topic: { title: 'Old', points: [], at: Date.now() - 1000 } })), b = device(); await run(c, a); await run(c, b); deleteAll(b, true); b.consent!.at += 10; b.s = changeTopic(b.s, 'New', []); await run(c, b);
      if (more.length) { const e = await stops(EraseAhead, c, a); await run(c, a, { rejoin: { at: Math.max(Date.now(), e.upTo), mark: a.s.resetAt } }); } else await run(c, a); // a newer topic alone is no question
      expect([of(a.s).topic.title, ...a.kept.map(t => t.topic.title)]).toEqual(['New', 'Old']);
    }
  });
  it('does not set aside a topic that was deleted on purpose when the deletion was cut short', async () => {
    const c = new Cloud(), a = device(changeTopic(withPractice('a'), 'Old', [])), b = device(); await run(c, a); await run(c, b); b.s = changeTopic(b.s, 'Newer', []); await run(c, b); deleteAll(a, true); a.consent!.at += 10; c.before.remove = () => { throw new DriveError('offline'); }; await expect(run(c, a)).rejects.toMatchObject({ kind: 'offline' }); await run(c, a); expect(a.kept).toEqual([]); expect(isBlank(c.state)).toBe(true);
  });
  it('survives an interruption at any step', async () => {
    for (const step of ['write', 'remove']) { const c = new Cloud(), a = device(withPractice('a')), b = device(); await run(c, a); await run(c, b); deleteAll(a, true); const consent = a.consent; c.before[step] = () => { throw new DriveError('offline'); }; await expect(run(c, a)).rejects.toMatchObject({ kind: 'offline' }); expect(a.consent).toBe(consent); await run(c, a); expect(isBlank(c.state)).toBe(true); expect(c.files.size).toBe(1); await agree(c, b); }
  });
});

describe('topics', () => {
  it('keeps the older one when two devices changed it, and only then', async () => {
    const c = new Cloud(), a = device(changeTopic(newState(), 'Old', ['x'])), b = device(); await run(c, a); await run(c, b); b.s = changeTopic(b.s, 'Newer', []); await run(c, b); await run(c, a); expect([...a.kept, ...b.kept]).toEqual([]);
    a.s = changeTopic(a.s, 'Mine', ['m']); b.s = changeTopic(b.s, 'Yours', ['y']); await run(c, a); await run(c, b); await run(c, a); expect(of(a.s).topic.title).toBe('Yours'); expect([...a.kept, ...b.kept].map(t => t.topic.title)).toEqual(['Mine']);
  });
  it('changes nothing if the older one cannot be kept', async () => { const c = new Cloud(), a = device(changeTopic(newState(), 'Mine', [])); c.put(exportState(changeTopic(put(newState(), { topic: of(a.s).topic }), 'Yours', []))); a.room = false; await stops(CannotKeep, c, a); });
  describe('on the disk', () => {
    let box: Box; beforeEach(() => { box = new Box(); vi.stubGlobal('localStorage', box); }); afterEach(() => vi.unstubAllGlobals());
    const t = (title: string, exam = G7): Kept => ({ exam, topic: { title, points: [], at: 1 } });
    const titles = () => olderTopics().map(x => x.topic.title);
    it('are never pushed out: a full list takes in no more, and says so', () => {
      const all = Array.from({ length: MOST }, (_, i) => `t${i}`); for (const x of all) expect(keepTopics([t(x)])).toBe(true); expect(titles()).toEqual([...all].reverse());
      expect(keepTopics([t('one more')])).toBe(false); expect(titles()).toEqual([...all].reverse()); expect(keepTopics([t('t3')])).toBe(true); expect(titles()).toHaveLength(MOST); // one that is there needs no room
      dropTopic(t('t0')); expect(keepTopics([t('one more')])).toBe(true);
    });
    it('can be taken back from a full list, and none is lost', async () => {
      vi.stubGlobal('window', { localStorage: box, addEventListener: () => {} }); vi.resetModules(); const { store } = await import('../src/app/lib/store.ts'), topics = await import('../src/app/sync/topics.ts');
      const all = Array.from({ length: topics.MOST }, (_, i) => `t${i}`); for (const x of all) topics.keepTopics([t(x)]); store.update(s => changeTopic(s, 'Current', []));
      expect(topics.takeBack(t('t5'))).toBe(true); expect(of(store.state).topic.title).toBe('t5'); expect(titles().sort()).toEqual(['Current', ...all.filter(x => x !== 't5')].sort());
      const was = titles(); box.full = true; expect(topics.takeBack(t('t6'))).toBe(false); expect(titles()).toEqual(was); expect(of(store.state).topic.title).toBe('t5');
    });
    it('take over those from when there was one exam, once', () => {
      box.data.set('speakeasy:older-topics', JSON.stringify([t('a').topic, { title: 1 }, t('b').topic])); expect(olderTopics()).toEqual([t('a'), t('b')]); expect(keepTopics([t('b', 'tomorrows-exam')])).toBe(true);
      expect(olderTopics()).toEqual([t('b', 'tomorrows-exam'), t('a'), t('b')]); expect(box.data.has('speakeasy:older-topics')).toBe(false); dropTopic(t('b')); expect(olderTopics()).toEqual([t('b', 'tomorrows-exam'), t('a')]); // the same words for another exam are another topic
    });
    it('stay when this version cannot read them, take no room, and are said to be there', () => {
      const newer = { exam: G7, topic: { title: 'Newer', points: [], at: 1, level: 'B2' } }; box.data.set(TOPICS_KEY, JSON.stringify([newer, t('a'), 7])); box.data.set('speakeasy:older-topics', JSON.stringify([{ title: 1 }]));
      const stored = () => JSON.parse(box.data.get(TOPICS_KEY)!) as unknown[], old = { exam: G7, topic: { title: 1 } }; expect(titles()).toEqual(['a']); expect(unreadTopics()).toBe(3); expect(dropTopic(t('a'))).toBe(true); expect(stored()).toEqual([newer, 7, old]); expect(titles()).toEqual([]);
      expect(keepTopics(Array.from({ length: MOST }, (_, i) => t(`t${i}`)))).toBe(true); expect(stored()).toHaveLength(MOST + 3); expect(stored()).toContainEqual(newer); expect(keepTopics([t('more')])).toBe(false);
      for (const bad of ['{"list":[]}', '{', '']) { box.data.set(TOPICS_KEY, bad); expect(titles()).toEqual([]); expect(unreadTopics()).toBe(1); keepTopics([t('b')]); dropTopic(t('b')); expect(stored()).toEqual([bad]); }
    });
    it('are kept once, newest first, and read strictly', () => {
      expect(keepTopics([t('a')])).toBe(true); keepTopics([t('b')]); keepTopics([t('a')]); expect(titles()).toEqual(['a', 'b']);
      dropTopic(t('a')); expect(titles()).toEqual(['b']); box.full = true; expect(keepTopics([t('z')])).toBe(false);
      for (const bad of ['{', '{}', '[1]', '[{"exam":"gese-7","topic":{"title":1,"points":[],"at":1}}]', JSON.stringify([t('x'.repeat(101))]), JSON.stringify([t('a', '__proto__')]), JSON.stringify([{ topic: t('a').topic }])]) { box.data.set(TOPICS_KEY, bad); expect(olderTopics()).toEqual([]); }
    });
  });
});

describe('dates that lie ahead', () => {
  it.each(['resetAt', 'examAt', 'dateAt', 'topic', 'practice', 'general'])('leaves a copy with a future %s alone until it is put right, and loses nothing', async part => {
    for (const ahead of [Date.UTC(2100, 0, 1), Date.now() + 3 * DAY]) {
      let s = withPractice('a'); s = part === 'topic' ? put(s, { topic: { title: 'T', points: [], at: ahead } }) : part === 'practice' ? addPractice(s, practice('f', ahead)) : part === 'general' ? addResult(s, 'say/x', true, ahead) : part === 'dateAt' ? put(setDate(s, '2027-02-03'), { dateAt: ahead }) : { ...s, ...(part === 'examAt' ? { exam: 'gese-5' } : {}), [part]: ahead };
      const c = new Cloud(), b = device(withPractice('b')); c.put(exportState(s)); await stops(DatesAhead, c, b); await run(c, b, { repair: true });
      expect(ids(b)).toEqual(part === 'practice' ? ['a', 'b', 'f'] : ['a', 'b']); expect(of(b.s).topic.title).toBe(part === 'topic' ? 'T' : ''); expect(b.s.general).toHaveLength(part === 'general' ? 1 : 0); expect(isAhead(c.state)).toBe(false); expect(isAhead(b.s)).toBe(false); await run(c, b);
    }
  });
  it('says so for dates on this device as well, and does not write them to Drive', async () => { const c = new Cloud(), a = device({ ...withPractice('a'), resetAt: Date.now() + 9 * DAY }); await stops(DatesAhead, c, a); await run(c, a, { repair: true }); expect(ids(a)).toEqual(['a']); expect(isAhead(a.s)).toBe(false); });
  it('a copy that was put right is met afresh by the others, so its deletion removes nothing', async () => {
    const c = new Cloud(), a = device(withPractice('a')), b = device(); await run(c, a); await run(c, b); const [id, text] = [...c.files][0]!, x = JSON.parse(text); x.state = { ...newState(), resetAt: Date.now() + 9 * DAY }; c.files.set(id, JSON.stringify(x));
    await run(c, b, { repair: true }); await run(c, a); expect(ids(a)).toEqual(['a']); await run(c, b); expect(ids(b)).toEqual(['a']);
  });
  it('a small difference between clocks is no reason to stop', async () => { const c = new Cloud(); c.put(exportState(addPractice(newState(), practice('a', Date.now() + 3600e3)))); const b = device(); await run(c, b); expect(ids(b)).toEqual(['a']); expect(setRight(b.s)).toBe(b.s); });
});

describe('several exams', () => {
  const B = 'tomorrows-exam', later = (s: State): State => { const next = addFor(changeFor(s, B, 'Their topic', ['x']), B, { ...practice('r-1', 5000), phase: 'reading', score: [7, 10] }); return { ...changeDate(addFor(next, B, { ...practice('w-1', 6000), phase: 'constructor', words: 180 }), 'constructor', '2028-01-01'), exam: B, examAt: 9 }; };
  it('carries exams, parts, scores and words that this app cannot show, and writes them back whole', async () => {
    const c = new Cloud(), theirs = later(newState(1)); c.put(exportState(theirs)); const d = device(withPractice('mine')); await run(c, d);
    for (const s of [d.s, c.state]) { for (const id of [B, 'constructor']) expect(JSON.stringify(prepOf(s, id))).toBe(JSON.stringify(prepOf(theirs, id))); expect(s.exam).toBe(B); expect(of(s).practices.map(p => p.id)).toEqual(['mine']); }
    expect(sharedText(parseState(JSON.parse(JSON.stringify(theirs))))).toBe(sharedText(theirs)); const other = device(); await run(c, other); expect(sharedText(other.s)).toBe(sharedText(d.s)); c.calls = []; await run(c, d); expect(c.calls).not.toContain('write');
  });
  it('leaves a copy alone that has a field it does not know', async () => {
    for (const at of [(s: any) => s, (s: any) => s.exams[B], (s: any) => s.exams[B].topic, (s: any) => s.exams[B].practices[0]]) { const x = JSON.parse(exportState(later(newState(1)))); at(x.state).level = 'B2'; const c = new Cloud(); c.put(JSON.stringify(x)); await stops(NewerVersionError, c, device(withPractice('mine'))); }
  });
  it('changes nothing on either side when both together are more than the app can hold', async () => {
    const side = (x: string, n: number): State => parseState({ ...newState(1), exams: Object.fromEntries(Array.from({ length: n }, (_, i) => [`${x}${i}`, { practices: [], topic: { title: `${x}${i}`, points: [], at: 1 }, examDate: null, dateAt: 0 }])) });
    for (const label of [[], ['a'.repeat(32)]]) { const c = new Cloud(); c.put(exportState(side('a', 33), { copies: label, topics: [] })); const d = device(side('b', 32)); d.copies = label; await stops(StateError, c, d); expect(d.kept).toEqual([]); }
    const fat = (x: string): State => put(newState(1), { practices: Array.from({ length: 700 }, (_, i) => ({ ...practice(`${x}${i}`, i + 1), about: Array.from({ length: 30 }, (_, n) => `${'long'.repeat(14)}${n}`) })) });
    for (const label of [[], ['a'.repeat(32)]]) { const c = new Cloud(); c.put(exportState(fat('a'), { copies: label, topics: [] })); const d = device(fat('b')); d.copies = label; await stops(StateError, c, d); }
  });
  it('sets aside the older topic of each exam, and asks once', async () => {
    const c = new Cloud(), a = device(changeFor(changeTopic(newState(), 'Bees', []), B, 'Boats', [])), b = device(); await run(c, a); await run(c, b); expect(a.topics).toHaveLength(2);
    for (const [d, x] of [[a, 'A'], [b, 'B']] as const) { d.s = changeFor(changeTopic(d.s, `Bees ${x}`, []), B, `Boats ${x}`, []); await run(c, d); } await run(c, a);
    expect([...a.kept, ...b.kept].map(k => [k.exam, k.topic.title])).toEqual([[G7, 'Bees A'], [B, 'Boats A']]); expect([of(a.s), prepOf(a.s, B)].map(e => e.topic.title)).toEqual(['Bees B', 'Boats B']);
  });
  it('keeps the date of each exam that only one side has, and the choice, when histories first meet', async () => {
    const c = new Cloud(), dates = (s: State, d: string, e: string) => put(put(s, { examDate: d, dateAt: 5 }), { examDate: e, dateAt: 5 }, B), a = device({ ...dates(withPractice('a'), '2027-02-03', '2027-03-04'), exam: B, examAt: 5 });
    const b = device({ ...changeDate(setDate(withPractice('b'), null), B, null), exam: null, examAt: 9 }); await run(c, a); await run(c, b); await run(c, a); // taken away later there, but in another history
    for (const d of [a, b]) { expect(of(d.s).examDate).toBe('2027-02-03'); expect(prepOf(d.s, B).examDate).toBe('2027-03-04'); expect(d.s.exam).toBe(B); }
  });
  it('marks a topic of Grade 7 as before, for the copies that hold such marks, and others with their exam', () => {
    const t = { title: ' Bees ', points: ['hives', '', 'honey “2”'], at: 1800000006000 }; expect(topicMark(G7, t)).toBe('79226fa3'); expect(topicMark(B, t)).toBe(keyOf('topic', `${B}:1800000006000:["Bees",["hives","honey “2”"]]`)); expect(new Set([G7, B, 'constructor'].map(e => topicMark(e, t))).size).toBe(3);
  });
});

describe('a device with version 4 beside one with the current version', { timeout: 60e3 }, () => {
  const label = 'a'.repeat(32), old4 = (id: string) => ({ ...practice(id, 1), phase: 'topic' as const });
  /** What the app of version 4 does with Drive: it reads everything first, and stops at what is newer. */
  class Old {
    s = topic4(new4(), 'Old', []); refused = 0; kept: string[] = []; n = 0;
    practise() { this.s = add4(this.s, old4(`old-${++this.n}`)); }
    sync(c: Cloud) {
      const was = [...c.files], read = (): State4 | null => { let s = this.s; for (const [, text] of was) { const x = JSON.parse(text); s = merge4(s, parse4(x.state)); } return s; };
      try {
        const next = read()!, before = this.s.topic.title; this.s = next; if (before && next.topic.title !== before) this.kept.push(before);
        const text = JSON.stringify({ app: 'speakeasy-progress', format: 1, exportedAt: 'x', copies: [label], topics: [], state: { ...next, backupAt: null } }); if (was.length) c.files.set(was[0]![0], text); else c.put(text);
      } catch (e) { if (!(e instanceof Newer4)) throw e; this.refused++; expect([...c.files]).toEqual(was); }
    }
  }
  it('leaves Drive as it is once the newer one has written, whatever came first, and nothing is lost when it is updated', async () => {
    const steps = ['old', 'new', 'old practises', 'new practises'] as const; let refused = 0;
    for (let code = 0; code < 4 ** 5; code++) {
      const c = new Cloud(), old = new Old(), d = device(changeFor(newState(), 'tomorrows-exam', 'Mine', [])); let n = 0, wrote = false;
      for (let i = 0, x = code; i < 5; i++, x = x >> 2) { const step = steps[x & 3]!;
        if (step === 'old') { const was = old.refused; old.sync(c); if (wrote) expect(old.refused).toBe(was + 1); } else if (step === 'old practises') old.practise(); else if (step === 'new practises') d.s = addFor(d.s, 'tomorrows-exam', practice(`new-${++n}`, 2));
        else { await run(c, d); wrote = c.all[0]!.includes('"v":5'); } }
      const updated = device(parseState(JSON.parse(JSON.stringify(old.s)))); updated.copies = [label]; await run(c, updated); await run(c, d); await run(c, updated); refused += old.refused;
      expect(sharedText(updated.s)).toBe(sharedText(d.s)); expect(ids(d)).toEqual([...Array.from({ length: n }, (_, i) => `new-${i + 1}`), ...Array.from({ length: old.n }, (_, i) => `old-${i + 1}`)].sort()); expect([of(d.s).topic.title, prepOf(d.s, 'tomorrows-exam').topic.title]).toEqual(['Old', 'Mine']);
    }
    expect(refused).toBeGreaterThan(300);
  });
  it('a copy of version 4 stays as it is while there is nothing new to say', async () => {
    const c = new Cloud(), old = new Old(); old.practise(); old.sync(c); const was = c.all, d = device(); d.copies = [label]; await run(c, d); expect(c.all).toEqual(was); expect(c.calls).not.toContain('write'); expect(ids(d)).toEqual(['old-1']);
  });
});

describe('the numbers of the sound check', () => {
  const heard = (s: State, at: number, word = 'green'): State => addTried(s, [{ word, at, margin: 1, clear: true }], at), count = (s: State) => s.tries.lists.flatMap(l => l.tries).length;
  it('go everywhere, and “Forget my sounds” takes them away everywhere, without a question', async () => {
    const then = Date.now() - 5000, c = new Cloud(), a = device(heard(withPractice('a'), then)), b = device(heard(withPractice('b'), then + 1)); await run(c, a); await run(c, b); await run(c, a); expect([a.s, b.s, c.state].map(count)).toEqual([2, 2, 2]);
    a.s = forgetTries(a.s); await run(c, a); expect(count(c.state)).toBe(0);
    // Not even a device that joins now, or one that comes back later, brings older ones back.
    const late = device(heard(withPractice('late'), then + 2)); await run(c, late); expect(count(c.state)).toBe(0); await run(c, b); expect([late.s, b.s, c.state].map(count)).toEqual([0, 0, 0]); expect(ids(b)).toEqual(['a', 'b', 'late']);
    b.s = heard(b.s, Date.now() + 1000); await run(c, b); await run(c, a); expect(count(a.s)).toBe(1); // new ones count again
  });
  it('are added to a copy from before the check, which loses nothing', async () => {
    const old = JSON.parse(exportState(changeTopic(addResult(withPractice('old'), 'say/x', true), 'T', ['p']), { copies: ['0'.repeat(32)], topics: [] })); old.state = { ...JSON.parse(GOLDEN[3]!), prefsAt: 5, practices: old.state.exams[G7].practices, topic: old.state.exams[G7].topic, general: old.state.general };
    const c = new Cloud(); c.put(JSON.stringify(old)); const d = device(heard(withPractice('new'), Date.now() - 5000)); await run(c, d); expect(ids(d)).toEqual(['new', 'old']); expect([of(d.s).topic.title, d.s.general.length, count(d.s)]).toEqual(['T', 1, 1]);
    expect(JSON.parse(c.all[0]!).state.v).toBe(VERSION); expect(sharedText(c.state)).toBe(sharedText(d.s)); // from now on, a device with the older app leaves it alone and asks for an update
  });
  it('come only from the general practice: the exam and its mock never offer the check', () => { // the lock and the checked files belong to every model
    const users = execFileSync('grep', ['-rlP', "'(\\.\\./|\\./)+check/(?!alone|files)", 'src/app'], { cwd: root, encoding: 'utf8' }).trim().split('\n').filter(f => !f.startsWith('src/app/check/')).sort();
    expect(users).toEqual(['src/app/general/Mix.tsx', 'src/app/general/Round.tsx', 'src/app/general/Speak.tsx', 'src/app/general/pages.tsx', 'src/app/lib/state.ts', 'src/app/lib/tries.ts', 'src/app/screens/Settings.tsx']);
  });
});

describe('putting dates right', () => {
  // Version 4 of the state brings the tries of the sound check.
  it.runIf('tries' in newState())('keeps every try, also one dated a few hours ahead', async () => {
    const { addTried } = await import('../src/app/lib/state.ts') as unknown as { addTried: (s: State, more: object[], now: number) => State }, { TRUSTED, trustedIn } = await import(/* @vite-ignore */ `../src/check/${'sounds.ts'}`) as { TRUSTED: unknown[]; trustedIn: (w: string) => unknown };
    const word = [...new Set(readFileSync(join(root, 'content/general.json'), 'utf8').match(/[a-z]{2,12}/g))].find(w => { try { return trustedIn(w); } catch { return false; } })!, now = Date.now(); expect(TRUSTED.length).toBeGreaterThan(0);
    const s = addTried(put(withPractice('a'), { topic: { title: 'T', points: [], at: now + 9 * DAY } }), [{ word, at: now + 3 * 3600e3, margin: 1, clear: true }, { word, at: now + 9 * DAY, margin: 2, clear: true }], now + 10 * DAY), count = (x: State) => (x as unknown as { tries: { lists: { tries: unknown[] }[] } }).tries.lists.flatMap(l => l.tries).length;
    expect(count(s)).toBe(2); expect(count(setRight(s, now))).toBe(2); expect(isAhead(setRight(s, now), now)).toBe(false);
  });
  it('moves what comes back later along with its date', () => { const now = Date.now(), s = addResult(newState(), 'say/x', false, now + 9 * DAY), m = setRight(s, now).general[0]!; expect(m.at).toBe(now); expect(m.due).toBeLessThanOrEqual(now + (s.general[0]!.due - s.general[0]!.at)); });
});

describe('whose Drive it is', () => {
  it('stops before anything is combined if the known copy is not there', async () => {
    const mine = new Cloud(), theirs = new Cloud(), a = device(withPractice('a')), o = device(withPractice('o')); await run(mine, a); await run(theirs, o);
    await stops(OtherCopy, theirs, a, { expect: a.copies }); await stops(OtherCopy, new Cloud(), a, { expect: a.copies }); await run(mine, a, { expect: a.copies });
    await run(theirs, a, { expect: [] }); expect(ids(a)).toEqual(['a', 'o']); // the person said that it is theirs
    expect(await holdsCopy(mine as unknown as Drive, a.copies)).toBe(false); expect(await holdsCopy(theirs as unknown as Drive, a.copies)).toBe(true);
  });
  it('reads a name and address as plain text, and compares addresses', () => {
    expect(readAccount('Ada', 'ada@x.org')).toEqual({ name: 'Ada', email: 'ada@x.org' }); for (const [n, e] of [['Ada', 'nobody'], ['Ada', 5], [null, null]]) expect(readAccount(n, e)).toBeNull();
    expect(sameAccount({ name: 'A', email: 'A@x.org' }, { name: 'B', email: 'a@X.org' })).toBe(true); expect(sameAccount({ name: 'A', email: 'a@x.org' }, { name: 'A', email: 'b@x.org' })).toBe(false);
  });
});

describe('deleting the copy', () => {
  const drop = (c: Cloud, d: Device, agreed: string | null = null, begin = () => {}) => deleteCopies(c as unknown as Drive, d.local, agreed, begin);
  it('goes ahead when this device has all of it, and takes the ones set aside along', async () => { const c = new Cloud(), a = device(withPractice('a')); await run(c, a); await setCopiesAside(c as unknown as Drive); await run(c, a); expect([c.files.size, c.set.size]).toEqual([1, 1]); await drop(c, a); expect([c.files.size, c.set.size]).toEqual([0, 0]); });
  it('asks first if something would be lost, and then deletes exactly those files', async () => {
    const c = new Cloud(), a = device(withPractice('a')), b = device(withPractice('b')); await run(c, a); await run(c, b); c.put('not json'); const begin = vi.fn(), e = await drop(c, a, null, begin).catch(x => x);
    expect(e).toBeInstanceOf(Unseen); expect(e.shut).toBe(1); expect(ids({ s: e.gone })).toEqual(['a', 'b']); expect(c.files.size).toBe(2); expect(begin).not.toHaveBeenCalled();
    b.s = addPractice(b.s, practice('b2')); c.files.set([...c.files.keys()][0]!, exportState(b.s)); await expect(drop(c, a, e.files)).rejects.toBeInstanceOf(Unseen); const again = await drop(c, a).catch(x => x); await drop(c, a, again.files, begin); expect(c.files.size).toBe(0); expect(begin).toHaveBeenCalledOnce();
  });
  it('takes only the ones set aside after everything was deleted', async () => { const c = new Cloud(), a = device(withPractice('a')); c.put('not json'); await setCopiesAside(c as unknown as Drive); await run(c, a); const kept = [...c.files.keys()]; await dropAside(c as unknown as Drive); expect([...c.files.keys()]).toEqual(kept); expect(c.set.size).toBe(0); });
  it('does not delete what it could not read for now', async () => { const c = new Cloud(), a = device(); c.put(exportState(newState())); c.before.read = () => { throw new DriveError('offline'); }; await expect(drop(c, a)).rejects.toMatchObject({ kind: 'offline' }); expect(c.files.size).toBe(1); });
});

describe('earlier versions', () => {
  it('are found, newest first, each once, and only read', async () => {
    const c = new Cloud(), a = device(withPractice('a')); await run(c, a); a.s = addPractice(a.s, practice('b')); await run(c, a); const id = [...c.files.keys()][0]!; c.past.get(id)!.splice(1, 0, 'not json'); c.calls = [];
    const { versions, skipped } = await findEarlier(c as unknown as Drive); expect(versions.map(v => of(v.state).practices.length).sort()).toEqual([1, 2]); expect(skipped).toBe(1); expect(c.calls).not.toContain('write'); expect(c.calls).not.toContain('remove');
  });
  it('can bring back what a deletion took, by joining', () => { const old = withPractice('a'), now = erase(old); expect(lost(old, now)).toBe(true); const s = combineWith(now, old); expect(of(s).practices).toHaveLength(1); expect(lost(old, s)).toBe(false); });
});

describe('calls to Drive', () => {
  const calls: { url: string; init: RequestInit }[] = []; let answers: (() => Response)[] = [];
  const json = (body: unknown, status = 200) => () => new Response(JSON.stringify(body), { status }), refused = vi.fn();
  const drive = () => new Drive(() => 'ya29.secret', refused, new AbortController().signal, async () => {});
  beforeEach(() => { calls.length = 0; answers = []; refused.mockClear(); vi.stubGlobal('fetch', async (url: string, init: RequestInit) => { calls.push({ url, init }); const a = answers.shift(); if (!a) throw new TypeError('no net'); return a(); }); });
  afterEach(() => vi.unstubAllGlobals());
  const file = { id: 'abcde', md5Checksum: 'x', createdTime: '2026-01-01', size: '5' };

  it('go to the hidden folder only, with the token in a header and nowhere else', async () => {
    answers = [json({ files: [file] }), json({ id: 'abcde', md5Checksum: 'y' }), json({ id: 'fghij', md5Checksum: 'z' }), () => new Response(null, { status: 204 }), json({ user: { displayName: 'Ada', emailAddress: 'ada@x.org' } })]; const d = drive();
    expect(await d.list()).toHaveLength(1); expect(await d.update('abcde', '{}')).toEqual({ id: 'abcde', sum: 'y' }); expect(await d.create('{}')).toEqual({ id: 'fghij', sum: 'z' }); await d.remove('abcde'); expect(await d.about()).toEqual({ name: 'Ada', email: 'ada@x.org' });
    expect(new URL(calls[0]!.url).searchParams.get('spaces')).toBe('appDataFolder'); expect(calls[0]!.url).toContain('speakeasy-progress.json'); expect(String(calls[2]!.init.body)).toContain('"parents":["appDataFolder"]');
    for (const { url, init } of calls) { expect(new URL(url).origin).toBe('https://www.googleapis.com'); expect(url).not.toContain('ya29'); expect(init).toMatchObject({ credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { Authorization: 'Bearer ya29.secret' } }); }
  });
  it.each<[string, () => Response, string, number]>([
    ['401', json({}, 401), 'signed-out', 1], ['429', json({}, 429), 'busy', 2], ['500', json({}, 500), 'busy', 2], ['404', json({}, 404), 'gone', 1], ['a full Drive', json({ error: { errors: [{ reason: 'storageQuotaExceeded' }] } }, 403), 'full', 1], ['Drive not switched on', json({ error: { errors: [{ reason: 'accessNotConfigured' }] } }, 403), 'off', 1], ['403', json({}, 403), 'other', 1], ['a page in place of an answer', () => new Response('<html>'), 'other', 1],
  ])('understand %s', async (_, answer, kind, n) => { answers = [answer, answer]; const e = await drive().list().catch(x => x); expect(e).toBeInstanceOf(DriveError); expect(e.kind).toBe(kind); expect(String(e)).not.toContain('ya29'); expect(calls).toHaveLength(n); expect(refused).toHaveBeenCalledTimes(kind === 'signed-out' ? 1 : 0); });
  it('refuse odd lists and files that never end', async () => {
    for (const body of [{}, { files: 'x' }, { files: [{ ...file, id: '../x' }] }, { files: [{ ...file, md5Checksum: 5 }] }, { files: [file], nextPageToken: 'x' }]) { answers = [json(body)]; await expect(drive().list()).rejects.toMatchObject({ kind: 'other' }); }
    answers = [() => new Response(new ReadableStream({ pull: s => s.enqueue(new Uint8Array(3e5)) }))]; await expect(drive().read('abcde')).rejects.toMatchObject({ kind: 'large' });
    answers = [json({ id: 'a/b', md5Checksum: 'x' })]; await expect(drive().create('{}')).rejects.toMatchObject({ kind: 'other' }); answers = [json({ id: 'abcde' })]; await expect(drive().create('{}')).rejects.toMatchObject({ kind: 'other' });
  });
  it('never ask Google for anything after signing out', async () => { const stop = new AbortController(), d = new Drive(() => 'ya29.secret', refused, stop.signal); stop.abort(); await expect(d.list()).rejects.toThrow(); expect(calls).toHaveLength(0); await expect(new Drive(() => null, refused, new AbortController().signal).list()).rejects.toMatchObject({ kind: 'signed-out' }); expect(calls).toHaveLength(0); });
});

describe('the pages for Google', () => {
  const page = (n: string) => readFileSync(join(root, 'public', n), 'utf8');
  it('give the contact without an address that a robot could read, and nothing else does', () => {
    for (const n of ['privacy.html', 'terms.html']) { const t = page(n); expect(t).not.toMatch(/[\w.]+@[\w.]+/); expect(t).not.toContain('mailto:'); expect(t).toContain('balbasty.web <i>at</i> gmail.com (with @ in place of <i>at</i>)'); expect(t).toContain('https://github.com/balbasty/speakeasy/issues'); expect(t).not.toMatch(/<script|<!--|licen[cs]e/i); }
    const others = execFileSync('sh', ['-c', "git ls-files -co --exclude-standard | grep -vE '^(public/(privacy|terms)\\.html|test/sync\\.test\\.ts)$' | xargs -d '\\n' grep -liE 'balbasty\\.web|Yael' || true"], { cwd: root, encoding: 'utf8' }).trim(); expect(others).toBe('');
  });
  it('name the scope of the data, the Limited Use rule and how to delete', () => { const t = page('privacy.html'); for (const x of ['Limited Use', 'hidden folder', 'myaccount.google.com/permissions', 'Delete everything', 'Cloudflare', 'Information Commissioner']) expect(t).toContain(x); });
});

