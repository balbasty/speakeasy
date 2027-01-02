// Filled in at build time by vite.config.ts.
const VERSION = '__VERSION__';
const FILES = __FILES__; // the app itself. The trial pages are not among them: they need a connection
const PRINTS = __PRINTS__; // the fingerprint of each, but of the page itself, which carries the number of its version: see `ours`
// The sounds, as path to fingerprint (the start of its SHA-256), and the bytes they take up: the examiner's voice of each exam under its id, and
// under `more` the general practice. The page stores the voice of the chosen exam by itself. The general practice has many more sounds: each is kept
// once it has been played, and all of them are stored only when asked for. An update keeps what belongs to any of the sets, so that nobody who
// changes the exam loses the other one.
const SETS = __SETS__;
// Other people who can be the examiner of an exam: a set for each, such as `gese-5/callum`. Nobody has one who has not asked for it. The list holds only
// the fingerprints, in the order of the exam's own sounds, with spaces where the person has none: see packOf in scripts/worker.ts. With `away`, the build could
// not get these sounds, so the site does not have them and the app does not offer them. What is stored of them stays, for when they are back.
// `mark` and FAMILIES say in which file of the site a sound is: it has no single ones of these.
const PACKS = __PACKS__, FAMILIES = __FAMILIES__, PRINT = 8;
for (const [name, { size, prints }] of Object.entries(PACKS)) {
  const [exam, person] = name.split('/');
  SETS[name] = { size, of: Object.fromEntries(Object.keys(SETS[exam].of).map((path, n) => [path.replace('audio/', `audio/people/${person}/`), prints.slice(n * PRINT, (n + 1) * PRINT).trim()]).filter(([, p]) => p)) };
}
/* lib/bundle.js */
const AWAY = new Set(Object.keys(PACKS).filter(name => PACKS[name].away));
const EXTRA = ['more', ...Object.keys(PACKS)]; // what somebody has to ask for, and can let go again
const SOUNDS = Object.assign({}, ...Object.values(SETS).map(s => s.of));
const ALIAS = { 'gese-7': 'sounds' }; // what the set was called when there was one exam. For pages of that version that are still open: to be removed after one release
const APP = 'speakeasy:app-', CACHE = APP + VERSION, SOUND_CACHE = 'speakeasy:sounds';
const urlOf = path => new URL(`./${path}`, location.href).href;
// The workers of the sound check and of the examiner that listens follow the policy that comes with their file. A copy that this script builds has none, so
// they are only ever passed on as they came, and never without exactly this policy.
const CLOSED = ['check/', 'examiner/'].map(urlOf), inside = at => CLOSED.some(c => at.startsWith(c)), POLICY = __CHECK_POLICY__, closed = r => r?.headers.get('content-security-policy') === POLICY;
const HOME = urlOf(''), ASSETS = urlOf('assets/'), OWN = new Set(FILES.map(urlOf));
/** The sound that an address names, if there is one. */
const soundAt = at => { const path = at.slice(HOME.length); return at.startsWith(HOME) && Object.hasOwn(SOUNDS, path) ? path : null; };

/**
 * How a new version reaches people:
 * - An opening shows the stored page at once. Its scripts have names of their own, so a page never meets those of another version.
 * - Meanwhile the browser finds the new worker, which stores its version whole and takes charge. The open page goes on as it was. It changes at the next
 *   opening, on coming back to it, or on request: see lib/update.ts. What it still needs of its own version stays stored until no page needs it (`tidy`).
 * - Should that not have worked by the next opening, the page comes from the network then, as long as it answers (`NEWEST`). So nobody stays on an old version.
 * - Storage can be full or damaged. Then every look into it finds nothing, and the app comes from the site as if there were no worker.
 */
const print = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
const appCaches = async () => (await caches.keys()).filter(k => k.startsWith(APP) && k !== CACHE).reverse(); // the newest first
/** What a cache holds for an address. Nothing, too, if the browser cannot say. */
const look = async (at, cacheName = CACHE) => { try { return await caches.match(at, { cacheName }); } catch { return undefined; } };
/** Whether a page is the app, of any version, and not for example the sign-in of a wireless network. */
const isApp = html => /<script[^>]* src="\.\/assets\/[^"]+"/.test(html);
/** Whether it belongs to this version. The build stamps the number into it. Its bytes are not compared, because a host may add something to a page. */
const ours = html => isApp(html) && html.match(/<meta name="version" content="(\w+)"/)?.[1] === VERSION;

/** Is there for as long as nobody has seen a newer version on the site. It goes then, rather than coming, because that works in a full storage too. */
const NEWEST = urlOf('newest');

/** One file, from an earlier version if it is the same there, and otherwise from the site. Only what belongs to this version is ever stored. */
async function bring(f, store, earlier) {
  const url = urlOf(f);
  if (await store.match(url)) return; // from an attempt that was cut short
  // A copied file keeps the headers that it came with. For the files under assets/ they mean nothing now. Before a script of a worker is ever added there,
  // this must compare the headers too, because such a script follows the policy that comes with it.
  if (f) for (const c of earlier) {
    const r = await c.match(url);
    if (r && (!inside(url) || closed(r)) && (await print(await r.clone().arrayBuffer())).startsWith(PRINTS[f])) return store.put(url, r);
  }
  const r = await fetch(url, { cache: 'reload', priority: 'low' });
  if (!r.ok || r.redirected || !(f ? (await print(await r.clone().arrayBuffer())).startsWith(PRINTS[f]) : ours(await r.clone().text()))) throw new Error(`${f || 'the page'} is not the one of this version`);
  await store.put(url, r);
}
/** Until the page that is just opening has opened: it holds a lock meanwhile (early.js). But not for ever. */
const calm = async () => (self.navigator.locks ? Promise.race([self.navigator.locks.request('speakeasy:opening', () => {}).catch(() => {}), new Promise(r => setTimeout(r, 15000))]) : null);
/** Stores what is missing of this version. The page itself comes last: where it is, everything else is too. */
async function complete(go = () => true) {
  const store = await caches.open(CACHE), earlier = await Promise.all((await appCaches()).map(k => caches.open(k))), files = FILES.filter(f => f);
  for (let n = 0; n < files.length; n += 6) { if (!go()) return; await Promise.all(files.slice(n, n + 6).map(f => bring(f, store, earlier))); }
  await bring('', store, earlier);
}
async function install() {
  await calm();
  await complete(); await complete(); // the second time finds everything there, unless the version before was just tidying up
  await (await caches.open(CACHE)).put(NEWEST, new Response(''));
  await self.skipWaiting();
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim())); // no more than this, because pages wait for it

/** Lets earlier versions go, once a page of this one is open and no other page is. If others are, the last three stay for them. */
async function tidy(files) {
  if (self.registration.installing || self.registration.waiting || !files.every(f => OWN.has(f))) return;
  const alone = (await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })).length <= 1;
  await Promise.all((await appCaches()).slice(alone ? 0 : 3).map(k => caches.delete(k)));
  if (alone) await sweep();
}

// Sounds are kept under a name that includes their fingerprint, so that an update keeps the unchanged ones.
const keyFor = path => `${urlOf(path)}?${SOUNDS[path]}`;
// Notes that somebody has asked for all of a set, such as the general practice. It lies among the sounds, so an update finds it and gets only what is new.
const wantedAt = set => urlOf(`wanted/${set}`);
async function sweep() {
  const kept = await caches.open(SOUND_CACHE), current = new Set([...EXTRA.map(wantedAt), ...Object.keys(SOUNDS).map(keyFor)]);
  await Promise.all((await kept.keys()).filter(r => !current.has(r.url)).map(r => kept.delete(r)));
}
/** Keeps a sound only if it is the one this version expects: while a new version is being published, the site can still send the old one. And only if it is still wanted. */
async function store(path, bytes, wanted = () => true) {
  if (!(await print(bytes)).startsWith(SOUNDS[path]) || !wanted()) return false;
  await (await caches.open(SOUND_CACHE)).put(keyFor(path), new Response(bytes, { headers: { 'content-type': 'audio/mpeg' } }));
  return true;
}
async function sound(path, keep) {
  const kept = await look(keyFor(path), SOUND_CACHE);
  if (kept) return kept;
  if (OTHERS.test(path)) return new Response(null, { status: 204 }); // the page gets its bundle then. One of a version that knows of none takes the usual voice
  const r = await fetch(urlOf(path), { cache: 'no-cache' });
  if (r.ok) keep(r.clone().arrayBuffer().then(b => store(path, b)).catch(() => { /* no room: it still plays */ }));
  return r;
}

// The sounds of other people come in bundles, but each is checked and kept by itself, under the same name as when it was a file of its own.
const OTHERS = /^audio\/people\/.+\.mp3$/, coming = {}, storing = {}, busy = new Set(), drops = {};
/** One bundle, once for everybody who wants it at the same time. Each gets a copy that arrives as the file does. */
function bundle(at, priority = 'auto') {
  if (!coming[at]) {
    coming[at] = fetch(urlOf(at), { cache: 'no-cache', priority, signal: AbortSignal.timeout?.(240e3) });
    coming[at].then(r => r.clone().arrayBuffer()).catch(() => { /* whoever asked hears of it */ }).then(() => { delete coming[at]; });
  }
  return coming[at].then(r => r.clone());
}
/** The bundle that a sound of a set is in. */
const homeOf = (set, path) => bundleAt(...set.split('/'), PACKS[set].mark, groupOf(path.slice(path.lastIndexOf('/') + 1, -4), FAMILIES[set.split('/')[0]]));
/** The set of a bundle, if it is one of this version. */
const setAt = at => { const [, person, exam, mark] = /^audio\/people\/([^/]+)\/([^/]+)\/([^/]+)\/[^/]+\.bin$/.exec(at) ?? [], set = `${exam}/${person}`; return mark && Object.hasOwn(PACKS, set) && PACKS[set].mark === mark ? set : null; };
/** False from the moment that the set is let go: what is on its way then is not stored. */
const since = set => { const n = drops[set]; return () => drops[set] === n; };
/** Stores these sounds out of a bundle, and says for each how that went. */
async function unpack(paths, answer, wanted) {
  const got = {}; let bytes;
  try { const r = await answer; if (!r.ok) return paths.map(() => (r.status === 404 ? 'stale' : 'failed')); bytes = new Uint8Array(await r.arrayBuffer()); } catch { return paths.map(() => 'failed'); }
  try { cutter((id, sound) => { got[id] = sound; })(bytes); } catch { /* it is damaged, so nothing is found in it */ }
  return Promise.all(paths.map(async p => { const mine = got[p.slice(p.lastIndexOf('/') + 1, -4)]; try { return mine && await store(p, mine, wanted) ? 'stored' : 'stale'; } catch { return 'full'; } }));
}
/** A bundle that the page has asked for: what was not here yet is stored. */
function keep(set, at) { const p = storing[at] = keepFrom(set, at, bundle(at)); busy.add(p); return p.then(() => { busy.delete(p); }); }
async function keepFrom(set, at, answer, wanted = since(set)) {
  answer.catch(() => { /* the page hears of it */ });
  try { const paths = (await missing(set)).filter(p => homeOf(set, p) === at); if (paths.length) await unpack(paths, answer, wanted); } catch { /* the store cannot be read: it still plays */ }
}

// Storing every sound of a set. The page asks once it is idle; nothing here holds up installing or a request from the page.
const GROUP = 6, filling = {}, progress = {}, totalOf = set => Object.keys(SETS[set].of).length;
async function missing(set) {
  const kept = new Set((await (await caches.open(SOUND_CACHE)).keys()).map(r => r.url));
  return Object.keys(SETS[set].of).filter(p => !kept.has(keyFor(p)));
}
const isWanted = async set => !!await (await caches.open(SOUND_CACHE)).match(wantedAt(set)).catch(() => null);
async function report(set, have, state, why) {
  const now = { have, total: totalOf(set), state, why, ...(EXTRA.includes(set) ? { size: SETS[set].size, wanted: await isWanted(set).catch(() => false) } : {}) };
  return { [set]: now, ...(ALIAS[set] && { [ALIAS[set]]: now }) };
}
async function tell(message) { for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) c.postMessage(message); }
/** Resolves with what went wrong, or undefined. Everything stored up to that point stays, so the next try starts from there. */
async function fill(set, paths) {
  const signal = AbortSignal.timeout?.(240e3), inBundles = !!PACKS[set]?.mark, wanted = since(set), jobs = new Map(), many = inBundles ? 2 : GROUP;
  for (const p of paths) { const at = inBundles ? homeOf(set, p) : p; jobs.set(at, [...(jobs.get(at) ?? []), p]); }
  let have = totalOf(set) - paths.length, stale = false;
  const say = async () => tell(progress[set] = await report(set, have, 'busy'));
  await say();
  const room = await self.navigator.storage?.estimate?.().catch(() => null);
  if (room?.quota && room.quota - room.usage < SETS[set].size * paths.length / totalOf(set)) return 'full';
  for (let i = 0; i < jobs.size; i += many) {
    while (busy.size) await Promise.all(busy); // somebody is waiting for what the page asks for, and for this nobody is
    if (dropping[set]) return 'replaced';
    if (self.registration.waiting) return 'replaced'; // a newer version is ready and carries on from here
    if (inBundles && signal?.aborted) return 'failed';
    const done = (await Promise.all([...jobs].slice(i, i + many).map(async ([p, mine]) => {
      if (inBundles) {
        await storing[p]; // the page may be bringing it, or have brought it
        const here = await Promise.all(mine.map(m => look(keyFor(m), SOUND_CACHE))), left = mine.filter((_, n) => !here[n]);
        return [...here.filter(Boolean).map(() => 'stored'), ...(left.length ? await unpack(left, bundle(p, 'low'), wanted) : [])];
      }
      let bytes;
      try {
        const r = await fetch(urlOf(p), { cache: 'no-cache', priority: 'low', signal });
        if (!r.ok) return r.status === 404 ? 'stale' : 'failed';
        bytes = await r.arrayBuffer();
      } catch { return 'failed'; }
      try { return await store(p, bytes) ? 'stored' : 'stale'; } catch { return 'full'; }
    }))).flat();
    have += done.filter(d => d === 'stored').length;
    stale ||= done.includes('stale');
    await say();
    const why = done.find(d => d === 'failed' || d === 'full');
    if (why) return why;
  }
  return stale ? 'stale' : undefined;
}
async function fillOnce(set) {
  let why;
  await dropping[set]; // asked for again while it is being let go
  if (EXTRA.includes(set)) await caches.open(SOUND_CACHE).then(c => c.put(wantedAt(set), new Response(''))).catch(() => { /* no room: said below */ });
  try { const paths = await missing(set); if (paths.length) why = await fill(set, paths); } catch { why = 'full'; } // the store itself cannot be opened or listed
  const left = await missing(set).then(m => m.length, () => totalOf(set));
  progress[set] = null; filling[set] = null;
  if (!dropping[set]) await tell(await report(set, totalOf(set) - left, left ? 'part' : 'done', left ? why : undefined));
}
/** Lets the general practice go again, or another person's voice. The usual voice of the examiner stays. */
const dropping = {};
async function drop(set) {
  drops[set] = (drops[set] ?? 0) + 1;
  await filling[set];
  try { const kept = await caches.open(SOUND_CACHE), mine = new Set([wantedAt(set), ...Object.keys(SETS[set].of).map(keyFor)]); await Promise.all((await kept.keys()).filter(r => mine.has(r.url)).map(r => kept.delete(r))); } catch { /* what is left is counted below */ }
  dropping[set] = null;
  if (filling[set]) return; // it is wanted again, and that says how it goes
  const left = (await missing(set).catch(() => [])).length;
  await tell(await report(set, totalOf(set) - left, left ? 'part' : 'done'));
}
self.addEventListener('message', e => {
  if (e.data?.app === 'which') e.source?.postMessage({ app: { version: VERSION, files: FILES } }); // an open page finds out whether it is still the current one
  if (Array.isArray(e.data?.tidy)) e.waitUntil(tidy(e.data.tidy).catch(() => { /* next time */ }));
  for (const set of Object.keys(SETS)) {
    const ask = e.data?.[set] ?? e.data?.[ALIAS[set]];
    if (ask === 'drop' && EXTRA.includes(set)) e.waitUntil(dropping[set] ??= drop(set));
    if (ask === 'fill' && !AWAY.has(set)) e.waitUntil(filling[set] ??= fillOnce(set));
    if (ask === 'look' || (ask === 'fill' && AWAY.has(set))) e.waitUntil((async () => { // a page of an earlier version may still ask for what is away: it hears that the app has changed
      const left = progress[set] ? null : (await missing(set).catch(() => Object.keys(SETS[set].of))).length;
      e.source?.postMessage(progress[set] ?? await report(set, totalOf(set) - left, left ? 'part' : 'done', left && AWAY.has(set) ? 'stale' : undefined));
    })());
  }
});

/** The page as the site has it now. Notes whether this version is still the newest, and stores this version again if the browser has lost it. */
async function newest(ms, later) {
  const r = await fetch(HOME, { cache: 'no-cache', signal: AbortSignal.timeout?.(ms) });
  if (!r.ok || r.redirected) throw new Error(String(r.status));
  const html = await r.clone().text();
  if (!isApp(html)) throw new Error('not our page');
  const mine = ours(html);
  if (!mine) void self.registration.update().catch(() => { /* the browser looks by itself too */ });
  // Whatever goes wrong in here, the page has arrived.
  try {
    const own = await caches.open(CACHE);
    if (!mine) await own.delete(NEWEST);
    else {
      if (!await own.match(NEWEST)) await own.put(NEWEST, new Response(''));
      if (!await own.match(HOME)) later(calm().then(() => complete(() => !self.registration.installing && !self.registration.waiting)).catch(() => { /* next time */ }));
    }
  } catch { /* noted next time */ }
  return r;
}
/** The stored page, at once. It comes from the site only if there is none, or if the last opening found a newer version and that is still not in charge. */
async function page(later) {
  const [mine, sure] = await Promise.all([look(HOME), look(NEWEST)]);
  if (mine && sure) { later(newest(10000, later).catch(() => { /* offline */ })); return mine; }
  const net = newest(30000, later);
  later(net.catch(() => {}));
  return mine ? Promise.race([net, new Promise(r => setTimeout(r, 3000, mine))]).catch(() => mine) : net;
}
/** A file of this version, or of an earlier one whose page is still open. */
async function own(at) {
  const r = await look(at);
  if (r) return r;
  for (const k of await appCaches().catch(() => [])) { const old = await look(at, k); if (old) return old; }
}

// Only the app's own files are answered here. The trial pages, their engines and other sites go straight to the network.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), at = url.origin + url.pathname, file = at.startsWith(HOME) ? at.slice(HOME.length) : '', set = setAt(file), one = soundAt(at) ?? (OTHERS.test(file) ? file : null);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    if (at !== HOME && at !== `${HOME}index.html`) return;
    e.respondWith(page(p => e.waitUntil(p)).catch(() => fetch(HOME, { cache: 'no-cache' })).catch(() => Response.error()));
  } else if (one && !e.request.headers.has('range')) e.respondWith(sound(one, p => e.waitUntil(p)).catch(() => Response.error()));
  else if (set) {
    e.respondWith(bundle(file).catch(() => Response.error()));
    e.waitUntil(keep(set, file));
  } else if (inside(at)) e.respondWith(own(at).then(r => (closed(r) ? r : fetch(e.request))).then(r => (closed(r) ? r : Response.error())).catch(() => Response.error()));
  else if (OWN.has(at) || at.startsWith(ASSETS)) e.respondWith(own(at).then(r => r ?? fetch(e.request)));
});
