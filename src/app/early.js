// The panel that shows while the app loads. The build puts this behind public/look.js in one file, which runs before the page is drawn, so that the
// panel is in the very first picture. The app takes the panel away when it is ready: see lib/early.ts.
(() => {
  // The drawings of the entrances, closed: each tag once, and for each entrance the numbers of its tags. See scripts/drawings.ts.
  const { tags, ways } = __DRAWINGS__;
  const root = document.documentElement, is = q => matchMedia(q).matches, meta = name => document.querySelector(`meta[name=${name}]`)?.content ?? '';
  const read = (box, key) => { try { return box().getItem(key); } catch { return null; } };
  const been = read(() => localStorage, 'speakeasy:been') !== null; // what is stored is read only here, in the first moment: see boot.ts about the address
  let s = null;
  try { s = JSON.parse(read(() => localStorage, 'speakeasy:state')); } catch { /* as if nothing were saved */ }

  // Which files the first page needs is known here, so they are all fetched side by side with the app's main file. The app imports them itself, whatever happens here.
  const parts = meta('parts').split(' ').map(p => p.split(':')), sizes = new Map(), home = /^#?\/?(home\/?)?$/.test(location.hash); // name, file, bytes
  const ask = (name, link) => { for (const [n, file, size] of parts) if (n === name) { if (link) document.head.append(Object.assign(document.createElement('link'), { href: `./${file}`, ...link })); if (link?.as !== 'font') sizes.set(file, Number(size)); } };
  const soon = name => ask(name, { rel: 'modulepreload', crossOrigin: '' });
  ask('start');
  if (typeof s?.exam === 'string') soon(`exam-${s.exam}`);
  if (!home) soon('rest'); else if (Array.isArray(s?.general) && s.general.some(m => m?.step > 0 && m.due <= Date.now())) soon('general');
  if (read(() => localStorage, 'speakeasy:sync') !== null) soon('sync');
  // The fonts come after the app over the network, because that opens the page sooner. When they are stored on the device, there is nothing to wait for.
  if (navigator.serviceWorker?.controller) ask('font', { rel: 'preload', as: 'font', type: 'font/woff2', crossOrigin: '' });

  // A new version of the app is stored only after this one has opened: the worker waits until this lock is free.
  const over = new Promise(done => { for (const e of ['speakeasy:open', 'speakeasy:lost']) addEventListener(e, () => setTimeout(done, 1000)); });
  try { void navigator.locks?.request('speakeasy:opening', { mode: 'shared' }, () => over).catch(() => {}); } catch { /* then it does not wait */ }

  let panel = null, trouble = null;
  const show = () => {
    if (!panel || !trouble) return;
    panel.dataset.trouble = trouble;
    if (trouble === 'slow') panel.querySelector('.trouble').prepend(panel.querySelector('progress'));
    else panel.querySelector('.trouble p').textContent = 'Speakeasy could not be loaded. Check your connection, then try again.';
  };
  const failed = () => { trouble = 'lost'; show(); };

  // The bar counts the bytes of the files that have come, once the browser says so. Until the first one, it only shows that something is happening.
  let got = 0, all = 0;
  const fill = () => { const bar = panel?.querySelector('progress'); if (bar && got) { bar.max = all; bar.value = got; } };
  const told = document.createElement('link').relList?.supports?.('modulepreload') ?? false;
  document.addEventListener('load', e => { // such an event of an element does not get as far as the window
    const at = e.target, file = (at.getAttribute?.('href') ?? at.getAttribute?.('src') ?? '').replace('./', '');
    if (!sizes.has(file) || !told) return;
    all ||= [...sizes.values()].reduce((a, b) => a + b, 0); got += sizes.get(file); sizes.delete(file); fill();
  }, true);
  // The app's main file did not come, or it stopped before it was ready.
  addEventListener('error', e => { if (panel?.isConnected === false) return; if (e.target?.type === 'module' || (e.filename ?? '').startsWith(new URL('./assets/', document.baseURI).href)) dispatchEvent(new Event('speakeasy:lost')); }, true);
  addEventListener('speakeasy:lost', failed);
  setTimeout(() => { trouble ??= 'slow'; show(); }, 8000);

  /** A plain reload brings the stored version again. If that is the one that does not work, it goes, and the site sends the app afresh. The progress and the sounds stay. */
  async function again() {
    const own = document.querySelector('script[type=module]')?.getAttribute('src')?.replace('./', ''), workers = navigator.serviceWorker, in_ = ms => new Promise(r => setTimeout(r, ms));
    if (trouble === 'lost' && workers?.controller) {
      const files = await Promise.race([new Promise(r => { workers.addEventListener('message', e => { if (e.data?.app) r(e.data.app.files); }); workers.startMessages?.(); workers.controller.postMessage({ app: 'which' }); }), in_(1500)]);
      const online = await Promise.race([fetch('./sw.js', { cache: 'no-store' }).then(r => r.ok, () => false), in_(8000)]);
      if (online && (!files || files.includes(own))) {
        for (const r of await workers.getRegistrations()) if (r.scope === new URL('./', document.baseURI).href) await r.unregister();
        for (const k of await caches.keys()) if (k.startsWith('speakeasy:app-')) await caches.delete(k);
      }
    }
    location.reload();
  }

  const draw = found => {
    panel = found;
    const { entrance } = root.dataset;
    // The same choice as in lib/look.ts. Whoever wants less movement, or no opening, gets a plain panel, and only if loading takes a moment.
    if (entrance && ways[entrance] && !is('(prefers-reduced-motion: reduce)') && !is('(forced-colors: active)')) {
      panel.className = `early entrance ${been && s?.settings?.opening !== 'full' ? 'again' : 'first'} ${entrance}`;
      panel.dataset.step = 'shut';
      panel.querySelector('.walk').innerHTML = ways[entrance].map(i => tags[i]).join('');
    }
    panel.addEventListener('click', e => {
      if (!e.target.closest('a')) { panel.dataset.tapped = ''; return; }
      e.preventDefault(); e.target.textContent = 'Trying again…'; void again().catch(() => location.reload());
    });
    fill(); show();
  };
  const look = () => { const found = document.getElementById('early'); if (found) { seen.disconnect(); draw(found); } }, seen = new MutationObserver(look);
  seen.observe(root, { childList: true, subtree: true });
})();
