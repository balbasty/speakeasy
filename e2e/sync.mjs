// Google Drive sync against a stand-in for Google: no request leaves this machine.
// Usage: npm run test:sync [-- --shots <folder>] [--size phone|tablet|laptop] [--dist <build made with --mode fixture>]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SYNC_HOSTS } from '../scripts/headers.ts';
import { DOOR, g7, launch, layoutFaults, option, serve } from './serve.mjs';

const { server, out, checks: checked, base } = serve(), browser = await launch(), shots = option('--shots');
const KEY = 'speakeasy:state', SCOPE = 'https://www.googleapis.com/auth/drive.appdata', CLIENT = '761091060227-t8c8832urd0ehu8d2h349snff0djnbrs.apps.googleusercontent.com';
const SIZES = [['phone', 375, 812], ['tablet', 768, 1024], ['laptop', 1280, 800]].filter(([n]) => !option('--size') || option('--size') === n);
let checks = 0;

/** Google, as far as this app can see it. */
class Google {
  files = new Map(); past = new Map(); aside = new Set(); tokens = new Set(); issued = []; n = 0; reply = 'ok'; fail = null; asked = []; calls = []; revoked = 0; surprises = []; person = { displayName: 'Ada Example', emailAddress: 'ada@example.org' };
  note(id, text, ago = 0) { this.past.set(id, [...(this.past.get(id) ?? []), { id: `${id}-r${(this.past.get(id)?.length ?? 0) + 1}`, at: Date.now() - ago * 864e5, text }]); }
  put(id, text) { this.files.set(id, text); this.note(id, text); }
  async attach(context) {
    await context.route(u => u.hostname !== 'localhost', async route => {
      const r = route.request(), u = new URL(r.url()), cors = { 'access-control-allow-origin': '*' };
      const json = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (u.hostname === 'accounts.google.com') {
        const q = Object.fromEntries(u.searchParams); this.asked.push(q);
        assert.equal(q.client_id, CLIENT); assert.equal(q.redirect_uri, base); assert.equal(q.scope, SCOPE); assert.equal(q.response_type, 'token');
        assert.equal(r.headers().referer, undefined, 'no referrer reaches Google');
        const token = `ya29.fake-${++this.n}-token`, good = { state: q.state, access_token: token, token_type: 'Bearer', expires_in: '3599', scope: SCOPE };
        const back = { ok: good, denied: { error: 'access_denied', state: q.state }, forged: { ...good, state: 'f'.repeat(64) }, noscope: { ...good, scope: '' } }[this.reply];
        this.tokens.add(token); this.issued.push(token);
        // As the real page: it closes itself off from the page that opened it, and nobody is through in no time. Chromium can give a page that comes back
        // within a few milliseconds the session storage of the visit before (2 of 80 times in the version before this one, 0 of 120 after 300 ms).
        return route.fulfill({ contentType: 'text/html', headers: { 'cross-origin-opener-policy': 'same-origin' }, body: `<script>setTimeout(() => location.replace(${JSON.stringify(`${q.redirect_uri}#${new URLSearchParams(back)}`)}), 300)</script>` });
      }
      if (u.href === 'https://oauth2.googleapis.com/revoke') { this.revoked++; this.tokens.delete(new URLSearchParams(r.postData()).get('token')); return json(200, {}); }
      if (u.origin !== SYNC_HOSTS[0]) { this.surprises.push(u.href); return route.abort(); }
      this.calls.push(`${r.method()} ${u.pathname}`);
      assert.ok(!this.issued.some(t => u.href.includes(t)), 'token never in an address');
      if (this.fail) { if (this.fail === 'offline') return route.abort('internetdisconnected'); return json(this.fail, {}); }
      if (!this.tokens.has((r.headers().authorization ?? '').replace('Bearer ', ''))) return json(401, {});
      if (u.pathname === '/drive/v3/about') { assert.equal(u.searchParams.get('fields'), 'user(displayName,emailAddress)'); return json(200, { user: this.person }); }
      const id = u.pathname.split('/files/')[1], sum = t => createHash('md5').update(t).digest('hex');
      if (r.method() === 'GET' && !id) { assert.equal(u.searchParams.get('spaces'), 'appDataFolder'); const q = u.searchParams.get('q'); assert.match(q, /name = 'speakeasy-progress\.json'/); return json(200, { files: [...this.files].filter(([k]) => q.includes('set-aside') || !this.aside.has(k)).map(([k, t]) => ({ id: k, md5Checksum: sum(t), createdTime: `2026-01-01T00:00:${k.slice(-2)}Z`, size: String(Buffer.byteLength(t)) })) }); }
      const [file, revision] = (id ?? '').split('/revisions');
      if (revision !== undefined) { const all = this.past.get(file) ?? []; if (!revision) return json(200, { revisions: all.map(v => ({ id: v.id, modifiedTime: new Date(v.at).toISOString(), size: String(v.text.length), md5Checksum: sum(v.text) })) }); return route.fulfill({ headers: cors, body: all.find(v => v.id === revision.slice(1)).text }); }
      if (r.method() === 'POST') { const parts = r.postData().split('\r\n\r\n'); assert.match(parts[1], /"name":"speakeasy-progress\.json".*"parents":\["appDataFolder"\]/); const k = `file${String(++this.n).padStart(2, '0')}`; this.put(k, parts[2].split('\r\n--')[0]); return json(200, { id: k, md5Checksum: sum(this.files.get(k)) }); }
      if (!this.files.has(id)) return json(404, {});
      if (r.method() === 'GET') return route.fulfill({ headers: cors, body: this.files.get(id) });
      if (r.method() === 'PATCH' && !u.pathname.startsWith('/upload')) { assert.deepEqual(JSON.parse(r.postData()), { name: 'speakeasy-progress-set-aside.json' }); this.aside.add(id); return json(200, { id }); }
      if (r.method() === 'PATCH') { this.put(id, r.postData()); return json(200, { id, md5Checksum: sum(r.postData()) }); }
      if (r.method() === 'DELETE') { this.files.delete(id); this.past.delete(id); this.aside.delete(id); return route.fulfill({ status: 204, headers: cors }); }
      return json(400, {});
    });
  }
  get only() { const shown = [...this.files].filter(([k]) => !this.aside.has(k)); assert.equal(shown.length, 1); return shown[0][1]; }
  get state() { return JSON.parse(this.only).state; }
}
const practice = (id, at = Date.now()) => ({ id, at, phase: 'topic', about: [], secs: 60, turns: 1, ticked: [], missed: [], markedAt: 0 });
const names = s => g7(s).practices.map(p => p.id).sort();

for (const [size, width, height] of SIZES) {
  const google = new Google(), problems = [], t0 = Date.now();
  process.once('uncaughtExceptionMonitor', () => console.error(`failed at ${size}`, problems, google.calls.slice(-8)));
  /** A separate device: its own storage, the same Google account. */
  const device = async (...ids) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: size !== 'laptop', isMobile: size === 'phone', acceptDownloads: true });
    await context.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', e => console.error(`POLICY ${e.violatedDirective} ${e.blockedURI}`));
      // Notes the address whenever the app reads its storage: by then the reply must be gone from it. Only look.js comes earlier: it runs before the page is drawn, and compares the address with that of the home page.
      const get = Storage.prototype.getItem; window.early = []; Storage.prototype.getItem = function (k) { if (k !== 'speakeasy:sign-in' && !document.currentScript) window.early.push(location.href); return get.call(this, k); };
    });
    await google.attach(context);
    const page = await context.newPage();
    page.on('pageerror', e => problems.push(String(e)));
    page.on('console', m => { const t = m.text(); if (google.issued.some(x => t.includes(x))) problems.push('token in the console'); if (/Content Security|Refused to|POLICY/.test(t)) problems.push(t); });
    const d = {
      context, page,
      state: () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY),
      config: () => page.evaluate(() => JSON.parse(localStorage.getItem('speakeasy:sync'))),
      edit: change => page.evaluate(([k, c]) => { const s = JSON.parse(localStorage.getItem(k)); const e = s.exams['gese-7'] ??= { practices: [], topic: { title: '', points: [], at: 0 }, examDate: null, dateAt: 0 }; e.practices.push(...c.practices ?? []); Object.assign(s.settings, c.settings); if (c.topic) e.topic = c.topic; if (c.date) Object.assign(e, { examDate: c.date, dateAt: 1 }); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, change]),
      practise: async (...x) => { await d.edit({ practices: x.map(i => practice(i)) }); await page.reload(); await page.locator('h1').first().waitFor(); },
      open: async r => { await page.goto(`${base}#/${r}`); await page.locator('h1').first().waitFor(); const door = page.locator(DOOR); if (await door.count()) { await d.press('Open'); await door.click({ position: { x: 5, y: 5 } }).catch(() => {}); await door.waitFor({ state: 'detached' }); } },
      go: r => page.evaluate(x => { location.hash = `#/${x}`; }, r),
      press: name => page.getByRole('button', { name, exact: true }).click(),
      see: text => page.getByText(text).first().waitFor({ timeout: 8000 }),
      connect: () => d.press('Sign in with Google'),
      out: () => page.getByRole('button', { name: 'Sign in with Google' }).waitFor(),
      has: (...x) => page.waitForFunction(([k, w]) => JSON.stringify((JSON.parse(localStorage.getItem(k)).exams['gese-7']?.practices ?? []).map(p => p.id).sort()) === w, [KEY, JSON.stringify(x.sort())]),
      synced: async () => { await page.waitForFunction(() => !document.querySelector('.sync[aria-busy=true]') && document.body?.innerText.includes('Last synced just now')); },
      sync: async () => { const n = google.calls.length; await d.press('Sync now'); await page.waitForFunction(() => !document.querySelector('.sync[aria-busy=true]')); for (let i = 0; google.calls.length === n && i < 50; i++) await page.waitForTimeout(20); await d.synced(); },
      look: async (name, themes = ['light']) => {
        assert.deepEqual(await layoutFaults(page), [], `${size} ${name}`); checks++;
        if (!shots) return;
        mkdirSync(shots, { recursive: true });
        const dialog = await page.locator('dialog[open]').count(), box = page.locator('.sync, .older').first();
        if (!dialog && await box.count()) await box.evaluate(e => e.scrollIntoView());
        for (const t of themes) { await page.evaluate(x => { document.documentElement.dataset.theme = x; }, t); await page.waitForTimeout(200); await page.screenshot({ path: `${shots}/${name}-${size}-${t}.png` }); }
        await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
      },
      /** The token must be nowhere a later visitor, script or page could find it. */
      clean: async () => {
        const cdp = await context.newCDPSession(page), { entries } = await cdp.send('Page.getNavigationHistory');
        const found = await page.evaluate(async () => {
          const out = [JSON.stringify(localStorage), JSON.stringify(sessionStorage), location.href, document.referrer, document.cookie, document.documentElement.outerHTML, JSON.stringify(history.state), window.name, ...window.early];
          for (const n of await caches.keys()) { const c = await caches.open(n); for (const r of await c.keys()) out.push(r.url); }
          out.push(...(await indexedDB.databases()).map(x => x.name));
          return out.join('\n');
        });
        // Chromium also keeps the address that a tab entry was first loaded with. No page can read or clear it: see docs/GOOGLE_SYNC.md.
        const all = found + JSON.stringify(entries.map(e => [e.url, e.title]));
        for (const t of [...google.issued, 'access_token', 'ya29.']) assert.ok(!all.includes(t), `${t} left behind`);
        assert.deepEqual(google.surprises, []); assert.deepEqual(problems, []); checks++;
        await cdp.detach();
      },
    };
    await d.open('settings');
    // What the version before left on the device, from when Grade 7 was the only exam. The first change writes it anew.
    await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, { v: 4, createdAt: Date.now(), updatedAt: Date.now(), backupAt: null, resetAt: 0, prefsAt: 0, practices: ids.map(i => practice(i)), topic: { title: '', points: [], at: 0 }, settings: { examDate: null, palette: 'a', theme: 'system', text: 'normal', opening: 'short' }, general: [], tries: { forgotAt: 0, lists: [] } }]);
    await page.reload(); await d.press('Large'); await d.press('Normal'); { const s = await d.state(); assert.equal(s.v, 5); assert.equal(s.exam, ids.length ? 'gese-7' : null); assert.deepEqual(names(s), ids); }
    return d;
  };

  // Not wanting to: nothing goes out, and saying no at Google changes nothing.
  const a = await device('a1');
  await a.see('Sync between devices'); await a.look('off', ['light', 'dark']); await a.open('home'); assert.equal(await a.page.locator('.syncline').count(), 0); assert.equal(google.asked.length + google.calls.length, 0);
  await a.open('settings');
  // Two quick taps are one sign-in.
  google.reply = 'denied'; for (const gap of [0, 20, 40]) {
    const n = google.asked.length; await a.page.evaluate(ms => new Promise(done => { const tap = () => [...document.querySelectorAll('.sync button')].find(b => b.textContent.includes('Sign in with Google')).click(); tap(); setTimeout(() => { tap(); done(); }, ms); }), gap).catch(() => { /* the page has already left: there was no second tap */ });
    await a.see(/You did not give the app access/); assert.equal(google.asked.length, n + 1, `two taps, ${gap} ms apart`); await a.page.reload(); await a.see('Sync between devices');
  }
  await a.connect(); await a.see(/You did not give the app access/); await a.look('denied'); assert.equal(new URL(a.page.url()).hash, '#/settings');
  google.reply = 'forged'; await a.connect(); await a.see(/could not match that sign-in/);
  google.reply = 'noscope'; await a.connect(); await a.see(/did not give the app access to its own folder/);
  assert.equal(google.calls.length, 0, 'no call without a good reply'); assert.equal(await a.config(), null); await a.clean();

  // A reply that nobody asked for, arriving fresh or in an open page.
  google.reply = 'ok';
  for (const h of ['#access_token=ya29.planted-token&token_type=Bearer&expires_in=3599&state=x', '#error=access_denied&state=x']) {
    await a.page.goto('about:blank'); await a.page.goto(base + h); await a.see(/This window did not ask to sign in/); assert.equal(a.page.url(), base); await a.look('stray');
    assert.ok((await a.page.evaluate(() => window.early)).every(x => !x.includes('state='))); await a.open('exam');
    await a.page.evaluate(x => { location.hash = x; }, h); await a.page.waitForTimeout(50); assert.equal(a.page.url(), base);
  }
  assert.equal(google.calls.length, 0);

  // Two devices end up the same. Look stays where it is, and nobody is named in the copy.
  await a.open('settings'); await a.connect(); await a.synced(); assert.equal(new URL(a.page.url()).hash, '#/settings'); await a.see('ada@example.org'); await a.look('on', ['light', 'dark']); await a.clean();
  assert.ok(!/example\.org|Ada|ya29/.test(google.only)); assert.deepEqual(names(google.state), ['a1']); assert.ok(!/ya29|example/.test(JSON.stringify(await a.state())));
  const b = await device('b1'); await b.edit({ settings: { theme: 'dark' }, date: '2027-05-06' }); await b.page.reload();
  await b.connect(); await b.synced(); await b.has('a1', 'b1'); assert.equal(google.state.settings.theme, 'system'); await a.sync(); await a.has('a1', 'b1'); assert.equal((await a.state()).settings.theme, 'system'); assert.equal(g7(await a.state()).examDate, '2027-05-06');

  // On other pages: one quiet line. It syncs by itself once a page with a change is left, while signed in, and never in an exercise.
  await a.go('home'); await a.page.locator('.syncline').waitFor(); await a.look('line', ['light', 'dark']);
  { const n = google.calls.length; await a.go('my-topic'); await a.page.locator('input[type=text]').first().fill('Bicycles'); await a.page.waitForTimeout(3600); assert.equal(google.calls.length, n); await a.go('progress'); await a.page.waitForTimeout(3600); assert.ok(google.calls.length > n, 'quiet sync'); assert.equal(g7(google.state).topic.title, 'Bicycles');
    const m = google.calls.length; await a.go('home'); await a.page.waitForTimeout(3600); assert.equal(google.calls.length, m, 'nothing has changed'); }

  // The topic, changed on two devices: the newer one counts, the older one stays on its device.
  await b.edit({ topic: { title: 'Trains', points: ['Old engines'], at: Date.now() - 60e3 } }); await b.page.reload(); await b.press('Sync now'); await b.synced(); await b.go('my-topic'); await b.see('Topics you replaced'); assert.equal(g7(await b.state()).topic.title, 'Bicycles'); await b.look('older', ['light', 'dark']);
  await b.press('Use this one'); assert.equal(g7(await b.state()).topic.title, 'Trains'); await b.see('Bicycles'); await b.press('Delete it'); await b.page.locator('.older').waitFor({ state: 'detached' });

  // An ended sign-in: nothing is lost, one tap signs in again and goes back to the same page.
  google.tokens.clear(); await a.go('settings'); await a.press('Sync now'); await a.see(/permission has ended/); await a.look('ended'); const asked = google.asked.length;
  await a.go('home'); await a.see('Open Settings'); await a.look('strip'); assert.equal(google.asked.length, asked, 'no visit to Google without a tap');
  await a.page.reload(); await a.page.locator('.syncline').getByRole('button').click(); await a.synced(); assert.equal(new URL(a.page.url()).hash, '#/home'); assert.equal(google.asked.at(-1).login_hint, 'ada@example.org');
  await a.go('settings'); for (const [fail, text] of [[503, /Google Drive is busy/], ['offline', /could not reach Google Drive/]]) { google.fail = fail; await a.press('Sync now'); await a.see(text); } google.fail = null;
  await a.context.setOffline(true); await a.page.reload(); await a.press('Sync now'); await a.see(/could not reach Google Drive/); await a.context.setOffline(false); await a.press('Sync now'); await a.synced();

  // The numbers of the sound check go along, and “Forget my sounds” takes them out of Drive and off the other device, without a question.
  { const visits = google.asked.length; await b.go('settings'); await b.press('Sync now'); // the app may have found out by itself just before: then this tap already goes to Google
    await b.see(/permission has ended|signed in for about an hour/); if (google.asked.length === visits) await b.press('Sync now');
    await b.see(/signed in for about an hour/); assert.equal(google.asked.length, visits + 1, 'one visit to Google'); }
  for (let n = -1; n !== google.calls.length;) { n = google.calls.length; await a.page.waitForTimeout(1000); } // both are back from Google, and those syncs are over
  { const [id, good] = [...google.files][0], x = JSON.parse(good), heard = (d, n) => d.page.waitForFunction(([k, n]) => JSON.parse(localStorage.getItem(k)).tries.lists.length === n, [KEY, n]); x.state.tries.lists = [{ id: 'long-ee', set: 1, tries: [{ word: 'green', at: Date.now() - 5000, margin: 1, clear: true }] }]; google.files.set(id, JSON.stringify(x));
    for (const d of [a, b]) { await d.go('settings'); await d.sync(); await heard(d, 1); }
    // Without the check in the app, the numbers go along all the same, through a change on each device, and nothing speaks of the check.
    if (!checked) { for (const [d, x] of [[a, 'Large'], [b, 'Normal']]) { await d.press(x); await d.press('Normal'); await d.sync(); await heard(d, 1); assert.equal(await d.page.getByText(/my sounds/i).count(), 0); } assert.deepEqual(google.state.tries.lists, x.state.tries.lists); }
    else {
    await a.press('Forget my sounds'); await a.see(/also removes them from Google Drive and your other devices, without a question/); await a.look('forget'); await a.press('Delete them'); await a.sync(); for (let i = 0; google.state.tries.lists.length && i < 100; i++) await a.page.waitForTimeout(50); assert.deepEqual(google.state.tries.lists, []);
    await b.sync(); await heard(b, 0); }
    assert.equal(await b.page.getByText('was deleted on another device').count(), 0); assert.deepEqual(names(google.state), ['a1', 'b1']); }

  // Files that the app cannot use are left exactly as they are.
  { const [id, good] = [...google.files][0];
    for (const [text, says] of [['{"app":"speakeasy-progress","format":1,"state":{"v":3}}', /could not read the copy/], ['not json', /could not read the copy/], [good.replace(/"v":\d+/, '"v":99'), /newer version of the app/]]) {
      google.files.set(id, text); const was = await a.state(); await a.press('Sync now'); await a.see(says); assert.equal(google.only, text); assert.deepEqual(await a.state(), was);
      if (/99/.test(text)) { await a.page.getByRole('button', { name: /(Reload|Update) and sync/ }).waitFor(); assert.equal(await a.page.getByRole('button', { name: 'Make a new copy' }).count(), 0); await a.look('newer'); }
      else if (text === 'not json') { await a.press('Make a new copy'); await a.look('again'); await a.press('Cancel'); }
    }
    google.files.set(id, 'not json'); await a.page.reload(); await a.press('Sync now'); await a.press('Make a new copy'); await a.page.locator('dialog').getByRole('button', { name: 'Make a new copy' }).click(); await a.synced(); assert.equal(google.files.size, 2); assert.deepEqual(names(google.state), ['a1', 'b1']); assert.ok(google.aside.has(id)); }

  // Dates from the future: left alone, explained, and put right without loss.
  { const [id, good] = [...google.files].find(([k]) => !google.aside.has(k)), x = JSON.parse(good); x.state.resetAt = Date.UTC(2100, 0, 1); google.files.set(id, JSON.stringify(x)); const was = await b.state(); await b.go('settings'); await b.page.reload();
    await b.press('Sync now'); await b.see(/a date in the future/); await b.look('future'); assert.equal(google.only, JSON.stringify(x)); assert.deepEqual(await b.state(), was);
    await b.press('Correct the dates'); await b.synced(); assert.equal(google.state.resetAt, 0); await b.has('a1', 'b1'); await a.sync(); await a.has('a1', 'b1'); }

  // “Delete everything”, first only here: Drive and the other device keep theirs, and signing in brings it back.
  { const p = a.page, box = p.locator('dialog'), was = google.only; await a.press('Delete everything'); await box.getByText('Only on this device').waitFor(); assert.ok(await box.getByRole('radio').first().isChecked()); await a.look('delete', ['light', 'dark']); await box.getByRole('button', { name: /^Delete/ }).click(); await a.out(); await a.has();
    assert.equal(google.only, was); assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('example.org')); await p.waitForTimeout(3300); assert.equal(google.only, was); await a.connect(); await a.synced(); await a.has('a1', 'b1');
    // Then everywhere. The copy gets a new file without the old versions, and the other device asks.
    const file = [...google.files.keys()].find(k => !google.aside.has(k)); await a.press('Delete everything'); await box.getByRole('radio').nth(1).check(); await box.getByRole('button', { name: /^Delete/ }).click(); await a.see(/deleted here and in Google Drive/); await a.out(); await a.look('deleted'); await a.has(); assert.deepEqual(names(google.state), []); assert.equal(g7(google.state).topic.title, ''); assert.ok(!google.files.has(file)); assert.equal(google.files.size, 1, 'nor the damaged copy that was set aside'); assert.deepEqual(JSON.parse(google.only).topics, []); assert.equal([...google.past.values()].flat().filter(v => /"a1"/.test(v.text)).length, 0); await a.clean();
    const mine = await b.state(), copy = google.only; await b.press('Sync now'); await b.see('Your progress was deleted on another device'); await b.look('ask-here', ['light', 'dark']); assert.deepEqual(await b.state(), mine); assert.equal(google.only, copy);
    await b.press('Keep my progress'); await b.synced(); await b.has('a1', 'b1'); assert.deepEqual(names(google.state), ['a1', 'b1']);
    await a.connect(); await a.synced(); await a.has('a1', 'b1');
    // Interrupted on the way: gone here at once, said plainly, and done with the next sync.
    google.fail = 'offline'; await a.press('Delete everything'); await box.getByRole('radio').nth(1).check(); await box.getByRole('button', { name: /^Delete/ }).click(); await a.has(); await a.see(/could not reach Google Drive/); await a.see(/still in Google Drive/); assert.equal(await p.getByText(/Your progress is safe/).count(), 0); await a.look('pending', ['light', 'dark']); google.fail = null; assert.deepEqual(names(google.state), ['a1', 'b1']);
    await p.reload(); await a.see(/still in Google Drive/); await a.press('Sync now'); await a.see(/deleted here and in Google Drive/); assert.deepEqual(names(google.state), []);
    // A date set after the deletion stays, and the question says so.
    await b.page.getByLabel(/^Exam date/).fill('2031-02-03'); await b.press('Sync now'); await b.see(/Your exam date stays, because you set it after that/); await b.look('ask-date'); await b.press('Delete it here too'); await b.synced(); await b.has(); assert.equal(g7(await b.state()).examDate, '2031-02-03'); await b.sync(); assert.equal(g7(google.state).examDate, '2031-02-03'); await b.page.getByLabel(/^Exam date/).fill(''); await b.sync(); }

  // Earlier versions: found, and brought back by joining.
  { const state = { ...await b.state(), resetAt: 0, exams: { 'gese-7': { ...g7(await b.state()), practices: [practice('e1', 5), practice('e2', 6)] } } }, id = [...google.files.keys()][0]; google.note(id, JSON.stringify({ app: 'speakeasy-progress', format: 1, state }), 3); google.note(id, 'broken', 2);
    await b.press('Look for earlier versions'); await b.see('Bring it back'); await b.see(/1 could not be read/); await b.look('earlier', ['light', 'dark']); await b.press(await b.page.getByRole('button', { name: /^Bring back/ }).first().getAttribute('aria-label')); await b.has('e1', 'e2'); await b.see(/It is combined/); await b.synced(); assert.deepEqual(names(google.state), ['e1', 'e2']); }

  // Somebody else's account: nothing is taken in or written before the person decides.
  { const mine = new Map(google.files), theirs = google.only.replace(/"copies":\[[^\]]*\]/, `"copies":["${'e'.repeat(32)}"]`).replaceAll('"e1"', '"z1"'), was = await b.state(); google.person = { displayName: '\u202e<img src=x onerror=alert(1)>' + 'W'.repeat(300), emailAddress: 'bob@example.org' }; google.files = new Map([['file90', theirs]]);
    await b.page.reload(); await b.press('Sync now'); await b.see('Is this the right account?'); await b.look('account', ['light', 'dark']); assert.equal(google.only, theirs); assert.deepEqual((await b.state()).exams, was.exams); assert.equal((await b.config()).account.email, 'ada@example.org'); assert.equal(await b.page.locator('img[src=x]').count(), 0);
    // Deleting by way of the wrong account deletes nothing.
    await b.press('Sign out'); await b.out(); assert.ok(!(await b.page.evaluate(() => JSON.stringify(localStorage))).includes('example.org')); await b.connect(); await b.see('Is this the right account?'); assert.equal(google.only, theirs);
    google.person = { displayName: 'Ada Example', emailAddress: 'ada@example.org' }; google.files = mine; await b.press('Choose another account'); await b.synced(); assert.equal(google.asked.at(-1).prompt, 'select_account'); assert.equal(google.asked.at(-1).login_hint, undefined);
    google.person = { displayName: 'Bob', emailAddress: 'bob@example.org' }; google.files = new Map([['file90', theirs]]); await b.page.reload(); await b.press('Sign out'); await b.press('Delete the copy and sign out everywhere'); await b.see(/Nothing was deleted/); assert.equal(google.only, theirs); assert.equal(google.revoked, 0);
    google.person = { displayName: 'Ada Example', emailAddress: 'ada@example.org' }; google.files = mine; }

  // Signing out everywhere asks first if the copy holds something that this device lacks.
  { const [id, good] = [...google.files][0], x = JSON.parse(good); g7(x.state).practices.push(practice('later')); google.files.set(id, JSON.stringify(x)); await b.page.reload(); await b.press('Sign out'); await b.look('out', ['light', 'dark']); await b.press('Delete the copy and sign out everywhere'); await b.see('Not everything in Google Drive is on this device'); await b.look('unseen', ['light', 'dark']); await b.press('Leave it in Google Drive'); assert.equal(google.files.size, 1); assert.equal(google.revoked, 0);
    await b.sync(); await b.has('e1', 'e2', 'later'); await b.press('Sign out'); await b.press('Delete the copy and sign out everywhere'); await b.see(/no longer use your Google account/); await b.out(); await b.look('gone'); assert.equal(google.files.size, 0); assert.equal(google.revoked, 1); await b.has('e1', 'e2', 'later'); await b.clean(); }

  // A new device with nothing: it says where it looked. Signing out in one tab ends it in the other.
  { const c = await device(); await c.connect(); await c.see(/There is no saved progress in ada@example\.org/); await c.look('nothing', ['light', 'dark']);
    const other = await c.context.newPage(); await other.goto(`${base}#/settings`); await other.getByRole('button', { name: 'Sync now' }).waitFor(); const n = google.calls.length; await other.getByRole('button', { name: 'Sign out', exact: true }).click(); await other.getByRole('button', { name: 'Sign out here' }).click(); await c.out(); await c.page.waitForTimeout(200); assert.equal(google.calls.length, n);
    if (size === 'phone') { for (const t of ['Large', 'Larger']) { await c.press(t); await c.look(`text-${t.toLowerCase()}`); } await c.page.setViewportSize({ width: 320, height: 640 }); await c.look('narrow'); }
    await c.context.close(); }

  // An exam that only a newer version of the app has: said so, kept whole, and everything else goes on.
  { const theirs = { practices: [{ ...practice('r1'), phase: 'reading', score: [7, 10] }], topic: { title: 'Trains', points: [], at: 5 }, examDate: '2028-01-02', dateAt: 5 };
    google.put('file91', JSON.stringify({ app: 'speakeasy-progress', format: 1, state: { ...await b.state(), exam: 'tomorrows-exam', examAt: 5, exams: { 'tomorrows-exam': theirs } } })); const c = await device('c1'); await c.connect(); await c.synced();
    assert.deepEqual(names(google.state), ['c1']); assert.deepEqual(google.state.exams['tomorrows-exam'], theirs); assert.equal((await c.state()).exam, 'tomorrows-exam'); assert.equal(await c.page.getByText('Exam date').count(), 0);
    for (const r of ['home', 'practise', 'my-topic', 'progress', 'exam', 'practise/topic', 'practise/mock']) { await c.go(r); await c.page.getByRole('heading', { name: 'Update the app to practise for this exam' }).waitFor(); await c.look(`unknown-${r.replace('/', '-')}`); }
    await c.see(/newest version that the app could find/); await c.page.reload(); await c.page.getByRole('heading', { name: 'Update the app to practise for this exam' }).waitFor(); await c.page.getByRole('button', { name: 'Reload' }).waitFor();
    // Older topics of any exam can be seen and deleted here: they share the room, and a full list stops the sync.
    const kept = [['gese-7', 'Bees'], ['tomorrows-exam', 'Ships']].map(([exam, title]) => ({ exam, topic: { title, points: ['One'], at: 1 } })), newer = { exam: 'gese-7', topic: { title: 'New', points: [], at: 1, level: 'B2' } }, left = () => c.page.evaluate(() => JSON.parse(localStorage.getItem('speakeasy:older-topics-2')));
    await c.page.evaluate(x => localStorage.setItem('speakeasy:older-topics-2', JSON.stringify(x)), [...kept, newer]); await c.go('my-topic'); await c.page.reload(); await c.see('For GESE Grade 7'); await c.see('For an exam that this version of the app does not have'); await c.see(/One older topic cannot be shown/); await c.look('older-any');
    assert.equal(await c.page.getByRole('button', { name: 'Use this one' }).count(), 0); for (let i = 0; i < 2; i++) await c.page.getByRole('button', { name: 'Delete it' }).first().click(); await c.page.getByText('Ships').waitFor({ state: 'detached' }); assert.deepEqual(await left(), [newer]);
    await c.go('practise/sounds'); await c.page.locator('h1').first().waitFor(); assert.equal(await c.page.getByText('Update the app to practise').count(), 0); assert.deepEqual((await c.state()).exams['tomorrows-exam'], theirs); await c.context.close(); }

  // Two devices for two exams: both hold everything, and the later choice of exam counts on both.
  { google.files = new Map(); const [c, d] = [await device('c1'), await device()], choose = async (x, name) => { await x.go('choose'); await x.page.getByRole('button', { name: new RegExp(name) }).click(); await x.page.waitForFunction(() => location.hash !== '#/choose'); await x.go('home'); await x.see(`Practise for ${name}`); }, five = { ...practice('d1'), phase: 'conversation' };
    await c.connect(); await c.synced(); await choose(d, 'GESE Grade 5'); await d.go('my-topic'); await d.page.getByLabel('Topic', { exact: true }).fill('Boats'); await d.page.evaluate(([k, x]) => { const s = JSON.parse(localStorage.getItem(k)); s.exams['gese-5'].practices = [x]; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, five]); await d.go('settings'); await d.page.reload(); await d.connect(); await d.synced();
    await c.sync(); for (const x of [c, d]) { const s = await x.state(); assert.equal(s.exam, 'gese-5'); assert.deepEqual(names(s), ['c1']); assert.deepEqual([s.exams['gese-5'].topic.title, s.exams['gese-5'].practices], ['Boats', [five]]); }
    await c.see(/GESE Grade 5/); await c.go('home'); await c.see('Practise for GESE Grade 5'); await c.see('1 practice.'); await choose(c, 'GESE Grade 7'); await c.go('settings'); await c.sync(); await d.sync(); await d.go('home'); await d.see('Practise for GESE Grade 7'); const [x, y] = [await c.state(), await d.state()]; assert.deepEqual(x.exams, y.exams); assert.deepEqual([x.exam, y.exam], ['gese-7', 'gese-7']); await c.look('two-exams'); await c.context.close(); await d.context.close(); }

  // The two pages for Google: answered where the form names them, without a script.
  { const page = await a.context.newPage(); for (const p of ['privacy', 'terms']) { const r = await page.goto(base + p); assert.equal(r.status(), 200); assert.equal(r.request().redirectedFrom(), null); assert.match(r.headers()['content-security-policy'], /default-src 'none'; style-src 'self'/); assert.equal(await page.locator('script').count(), 0); assert.deepEqual(await layoutFaults(page), []); assert.equal(await page.locator('main i').first().textContent(), 'at'); if (shots) await page.screenshot({ path: `${shots}/${p}-${size}.png`, fullPage: true }); }
    // The service worker is never asked about Google, and may not reach it either.
    const worker = readFileSync(join(out, 'sw.js'), 'utf8'); assert.ok(!/google/i.test(worker)); await a.clean(); }
  await a.context.close(); await b.context.close(); assert.deepEqual(problems, []); console.log(`ok ${size} (${Date.now() - t0} ms)`);
}
await browser.close(); server.close(); console.log(`${checks} checks passed`);
