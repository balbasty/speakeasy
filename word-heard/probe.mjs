// Time and memory of "Check it" in the app with the real model, one word after the other. REPO: a checkout of the app.
//   REPO=… MODE=keep|each WORDS=20 node probe.mjs --dist <build with models> [--browser webkit]   (WebKit under xvfb-run -a)
import { readdirSync, readFileSync } from 'node:fs';
const { both, wait, webkit } = await import(`${process.env.REPO}/e2e/both.mjs`), { serve } = await import(`${process.env.REPO}/e2e/serve.mjs`);
const place = serve(), WORDS = +(process.env.WORDS ?? 20), EACH = process.env.MODE === 'each';
const page = () => { const all = new Map(readdirSync('/proc').filter(x => /^\d+$/.test(x)).flatMap(pid => { try { const s = readFileSync(`/proc/${pid}/status`, 'utf8'); return [[+pid, { pp: +/PPid:\s+(\d+)/.exec(s)[1], rss: +(/VmRSS:\s+(\d+)/.exec(s)?.[1] ?? 0) / 1024, cmd: readFileSync(`/proc/${pid}/cmdline`, 'utf8') }]]; } catch { return []; } })), f = [process.pid]; for (const p of f) for (const [x, { pp }] of all) if (pp === p) f.push(x); return Math.max(0, ...f.map(p => all.get(p)).filter(x => x && (webkit ? /WebKitWebProcess/ : /type=renderer/).test(x.cmd)).map(x => x.rss)); };
let top = 0; setInterval(() => { top = Math.max(top, page()); }, 200);
const { step, finish } = both(place, { clip: "document.querySelector('h1.word b').textContent", reset() {}, more: () => ({}) });
await step(`probe ${EACH ? 'each' : 'keep'}`, async p => {
  await p.go('#/settings'); await p.says('Check my sounds'); await p.tap('Download ('); await p.says('Show “Check it”', 180e3); if (!process.env.SAME) { await p.go('?fresh#/settings'); await p.says('Show “Check it”', 60e3); await p.pretend(); await p.js("location.hash = '#/practise/sounds/h'"); await p.tap('Say the words'); const from = Date.now(); while (page() > 700 && Date.now() - from < 180e3) await wait(2000); console.log('   waited', Date.now() - from, 'ms for the browser to take back what the download left'); await p.js("location.hash = '#/practise'"); await wait(500); } await p.pretend();
  if (EACH) await p.js(`localStorage.setItem('speakeasy:check', '{"on":true,"got":true,"each":true}')`);
  await p.js("(() => { const Real = Worker; window.log = []; window.Worker = class extends Real { constructor(...a) { super(...a); window.log.push(['new', performance.now()]); this.addEventListener('message', ({ data: d }) => window.log.push([d.type, performance.now()])); } postMessage(m, t) { window.log.push(['>' + m.type, performance.now()]); super.postMessage(m, t); } }; })()");
  let said = 0; const rows = []; console.log('   page before', Math.round(page()), 'MB');
  while (said < WORDS) {
    if (await p.js("document.body.innerText.includes('End of the round')")) await p.tap('Another round'); else if (!said) { await p.js("location.hash = '#/practise/sounds/h'"); await p.tap('Say the words'); }
    for (let n = 1; n <= 10 && said < WORDS; n++) {
      await p.says(`${n} of 10`); await p.js('window.spoken = false'); await p.tap('Record'); await p.until('clip', 'window.spoken === true', 20e3); await wait(250); await p.tap('Stop'); await p.says('Check it'); await wait(300);
      const before = page(); top = before; await p.js("(window.log.length = 0, window.t0 = 0, addEventListener('click', () => { window.t0 = performance.now(); }, { capture: true, once: true }), true)"); await p.tap('Check it'); await p.until('the answer', "!!document.querySelector('.answer, .drill .msg')", 120e3);
      const log = await p.js('window.log'), t0 = await p.js('window.t0'), at = k => log.find(e => e[0] === k)?.[1], ms = Math.round(at('answer') - t0), run = Math.round(at('answer') - at('>run')); await wait(1000); said++;
      rows.push({ said, ms, run, before: Math.round(before), peak: Math.round(top), after: Math.round(page()) }); await p.tap('Next');
    }
  }
  for (const r of rows) console.log('  ', JSON.stringify(r));
  const med = k => rows.slice(1).map(r => r[k]).sort((a, b) => a - b)[rows.length >> 1]; console.log(`   SUMMARY ${webkit ? 'webkit' : 'chromium'} ${EACH ? 'each' : 'keep'}: first ${rows[0].ms} ms, then ${med('ms')} ms (median), model ${med('run')} ms; peak at the first word ${rows[0].peak} MB, highest ever ${Math.max(...rows.map(r => r.peak))} MB, after the last ${rows.at(-1).after} MB`);
});
finish();
