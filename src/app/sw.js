// Filled in at build time by vite.config.ts.
const VERSION = '__VERSION__';
const FILES = __FILES__; // the app itself. The trial page is not among them: it needs a connection
// The sounds, as path to fingerprint (the start of its SHA-256), and the bytes they take up: the examiner's voice of each exam under its id, and
// under `more` the general practice. The page stores the voice of the chosen exam by itself. The general practice has many more sounds: each is kept
// once it has been played, and all of them are stored only when asked for. An update keeps what belongs to any of the sets, so that nobody who
// changes the exam loses the other one.
const SETS = __SETS__;
const SOUNDS = Object.assign({}, ...Object.values(SETS).map(s => s.of));
const ALIAS = { 'gese-7': 'sounds' }; // what the set was called when there was one exam. For pages of that version that are still open: to be removed after one release
const APP = 'speakeasy:app-', CACHE = APP + VERSION, SOUND_CACHE = 'speakeasy:sounds';
const urlOf = path => new URL(`./${path}`, location.href).href;
// The worker of the sound check follows the policy that comes with its file. A copy that this script builds has none, so it is only ever passed on
// as it came, and never without exactly this policy.
const CHECK = urlOf('check/'), POLICY = __CHECK_POLICY__, closed = r => r?.headers.get('content-security-policy') === POLICY;
const HOME = urlOf(''), PATHS = new Map(Object.keys(SOUNDS).map(p => [urlOf(p), p])), OWN = new Set(FILES.map(urlOf));

// Every version is stored whole or not at all, so the stored page always matches its scripts.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(urlOf(f), { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(APP) && k !== CACHE).map(k => caches.delete(k)))).then(sweep).then(() => self.clients.claim()));
});

// Sounds are kept under a name that includes their fingerprint, so that an update keeps the unchanged ones.
const keyFor = path => `${urlOf(path)}?${SOUNDS[path]}`;
// Notes that somebody has asked for the whole general practice. It lies among the sounds, so an update finds it and gets only what is new.
const WANTED = urlOf('wanted/more');
async function sweep() {
  const kept = await caches.open(SOUND_CACHE), current = new Set([WANTED, ...Object.keys(SOUNDS).map(keyFor)]);
  await Promise.all((await kept.keys()).filter(r => !current.has(r.url)).map(r => kept.delete(r)));
}
/** Keeps a sound only if it is the one this version expects: while a new version is being published, the site can still send the old one. */
async function store(path, bytes) {
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (!hash.startsWith(SOUNDS[path])) return false;
  await (await caches.open(SOUND_CACHE)).put(keyFor(path), new Response(bytes, { headers: { 'content-type': 'audio/mpeg' } }));
  return true;
}
async function sound(path, keep) {
  const kept = await (await caches.open(SOUND_CACHE)).match(keyFor(path));
  if (kept) return kept;
  const r = await fetch(urlOf(path), { cache: 'no-cache' });
  if (r.ok) keep(r.clone().arrayBuffer().then(b => store(path, b)).catch(() => { /* no room: it still plays */ }));
  return r;
}

// Storing every sound of a set. The page asks once it is idle; nothing here holds up installing or a request from the page.
const GROUP = 6, filling = {}, progress = {}, totalOf = set => Object.keys(SETS[set].of).length;
async function missing(set) {
  const kept = new Set((await (await caches.open(SOUND_CACHE)).keys()).map(r => r.url));
  return Object.keys(SETS[set].of).filter(p => !kept.has(keyFor(p)));
}
const isWanted = async () => !!await (await caches.open(SOUND_CACHE)).match(WANTED).catch(() => null);
async function report(set, have, state, why) {
  const now = { have, total: totalOf(set), state, why, ...(set === 'more' ? { size: SETS.more.size, wanted: await isWanted().catch(() => false) } : {}) };
  return { [set]: now, ...(ALIAS[set] && { [ALIAS[set]]: now }) };
}
async function tell(message) { for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) c.postMessage(message); }
/** Resolves with what went wrong, or undefined. Everything stored up to that point stays, so the next try starts from there. */
async function fill(set, paths) {
  const signal = AbortSignal.timeout?.(240e3);
  let have = totalOf(set) - paths.length, stale = false;
  const say = async () => tell(progress[set] = await report(set, have, 'busy'));
  await say();
  const room = await self.navigator.storage?.estimate?.().catch(() => null);
  if (room?.quota && room.quota - room.usage < SETS[set].size * paths.length / totalOf(set)) return 'full';
  for (let i = 0; i < paths.length; i += GROUP) {
    if (dropping) return 'replaced';
    if (self.registration.waiting) return 'replaced'; // a newer version is ready and carries on from here
    const done = await Promise.all(paths.slice(i, i + GROUP).map(async p => {
      let bytes;
      try {
        const r = await fetch(urlOf(p), { cache: 'no-cache', priority: 'low', signal });
        if (!r.ok) return r.status === 404 ? 'stale' : 'failed';
        bytes = await r.arrayBuffer();
      } catch { return 'failed'; }
      try { return await store(p, bytes) ? 'stored' : 'stale'; } catch { return 'full'; }
    }));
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
  if (set === 'more') await caches.open(SOUND_CACHE).then(c => c.put(WANTED, new Response(''))).catch(() => { /* no room: said below */ });
  try { const paths = await missing(set); if (paths.length) why = await fill(set, paths); } catch { why = 'full'; } // the store itself cannot be opened or listed
  const left = await missing(set).then(m => m.length, () => totalOf(set));
  progress[set] = null; filling[set] = null;
  if (!dropping) await tell(await report(set, totalOf(set) - left, left ? 'part' : 'done', left ? why : undefined));
}
/** Lets the general practice go again. The examiner's voice stays. */
let dropping = null;
async function drop() {
  await filling.more;
  try { const kept = await caches.open(SOUND_CACHE), mine = new Set([WANTED, ...Object.keys(SETS.more.of).map(keyFor)]); await Promise.all((await kept.keys()).filter(r => mine.has(r.url)).map(r => kept.delete(r))); } catch { /* what is left is counted below */ }
  dropping = null;
  const left = (await missing('more').catch(() => [])).length;
  await tell(await report('more', totalOf('more') - left, left ? 'part' : 'done'));
}
self.addEventListener('message', e => {
  if (e.data?.app === 'which') e.source?.postMessage({ app: { version: VERSION, files: FILES } }); // an open page finds out whether it is still the current one
  for (const set of Object.keys(SETS)) {
    const ask = e.data?.[set] ?? e.data?.[ALIAS[set]];
    if (ask === 'drop' && set === 'more') e.waitUntil(dropping ??= drop());
    if (ask === 'fill') e.waitUntil(filling[set] ??= fillOnce(set));
    if (ask === 'look') e.waitUntil((async () => {
      const left = progress[set] ? null : (await missing(set).catch(() => Object.keys(SETS[set].of))).length;
      e.source?.postMessage(progress[set] ?? await report(set, totalOf(set) - left, left ? 'part' : 'done'));
    })());
  }
});

// Only the app's own files are answered here. The trial page, its engine and other sites go straight to the network.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), at = url.origin + url.pathname;
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    if (at !== HOME && at !== `${HOME}index.html`) return;
    // Network first: anyone online gets the current page. Offline, or after 4 slow seconds, the stored one.
    const stored = () => caches.match(HOME, { cacheName: CACHE });
    const net = fetch(HOME, { cache: 'no-cache' }).then(r => (r.ok ? r : Promise.reject(new Error(String(r.status)))));
    const slow = new Promise((resolve, reject) => setTimeout(() => stored().then(r => (r ? resolve(r) : reject(new Error('not stored')))), 4000));
    e.respondWith(Promise.any([net, slow]).catch(() => stored().then(r => r ?? Response.error())));
  } else if (PATHS.has(at) && !e.request.headers.has('range')) e.respondWith(sound(PATHS.get(at), p => e.waitUntil(p)).catch(() => Response.error()));
  else if (at.startsWith(CHECK)) e.respondWith(caches.match(at, { cacheName: CACHE }).then(r => (closed(r) ? r : fetch(e.request))).then(r => (closed(r) ? r : Response.error())));
  else if (OWN.has(at)) e.respondWith(caches.match(at, { cacheName: CACHE }).then(r => r ?? fetch(e.request)));
});
