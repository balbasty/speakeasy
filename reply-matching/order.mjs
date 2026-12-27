import { launch } from 'REPO/e2e/serve.mjs';
const b = await launch(), p = await b.newPage(); await p.goto('about:blank');
console.log(await p.evaluate(() => new Promise(done => {
  const src = `addEventListener('error', e => { e.preventDefault(); postMessage('error seen'); }); addEventListener('message', async () => { await null; postMessage('work starts'); const t = performance.now(); while (performance.now() - t < 300); postMessage('answer'); });
    setTimeout(() => addEventListener('message', () => { const w = new Worker(URL.createObjectURL(new Blob(['']))); w.onerror = e => { throw e; }; w.dispatchEvent(new ErrorEvent('error', { message: 'x' })); postMessage('listener done'); }, true), 50);`;
  const w = new Worker(URL.createObjectURL(new Blob([src])), { type: 'module' }), got = []; w.onmessage = e => got.push(e.data); setTimeout(() => w.postMessage(1), 500); setTimeout(() => done(got), 2000);
})));
await b.close();
