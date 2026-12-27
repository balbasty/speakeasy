// node probe.mjs --dist dist-fixture [--browser webkit] ROUNDS via env, SAY words per round, CLOSE=1 closes the made-up contexts
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
const R='REPO/e2e/';
const { both, wait, webkit } = await import(R+'both.mjs'), { serve } = await import(R+'serve.mjs');
const place = serve(), N=+(process.env.ROUNDS??8), SAY=+(process.env.SAY??1), TOPIC=process.env.TOPIC??'h', CLOSE=process.env.CLOSE==='1';
const fam=()=>{const all=new Map(readdirSync('/proc').filter(x=>/^\d+$/.test(x)).flatMap(pid=>{try{const s=readFileSync(`/proc/${pid}/status`,'utf8');return[[+pid,{pid:+pid,pp:+/PPid:\s+(\d+)/.exec(s)[1],rss:+(/VmRSS:\s+(\d+)/.exec(s)?.[1]??0),th:+/Threads:\s+(\d+)/.exec(s)[1],cmd:readFileSync(`/proc/${pid}/cmdline`,'utf8')}]]}catch{return[]}}));const f=[process.pid];for(const p of f)for(const[x,{pp}]of all)if(pp===p)f.push(x);return f.map(p=>all.get(p)).filter(Boolean).filter(x=>webkit?/WebKitWebProcess/.test(x.cmd):/type=renderer/.test(x.cmd)).sort((a,b)=>b.rss-a.rss)[0]??{rss:0,th:0}};
let top=0; setInterval(()=>{top=Math.max(top,fam().rss)},400);
const load=()=>readFileSync('/proc/loadavg','utf8').split(' ')[0];
const { step, finish } = both(place, { clip:"document.querySelector('h1.word b').textContent", reset(){}, more:p=>({ async at(h){await p.js(`location.hash=${JSON.stringify(h)}`);await wait(300);} }) });
await step('probe', async p => {
  await p.go('#/settings'); await p.says('Check my sounds'); await p.tap('Download ('); await p.says('Check after a round',180e3);
  await p.js(`(()=>{const R=window.AudioContext;window.ctxs=[];window.AudioContext=class extends R{constructor(...a){super(...a);window.ctxs.push(new WeakRef(this))}};})()`); await (process.env.OSC?p.js(`(()=>{const Real=window.AudioContext;window.mics=[];MediaDevices.prototype.getUserMedia=async()=>{const a=new Real(),to=a.createMediaStreamDestination(),s=a.createOscillator(),g=a.createGain();g.gain.value=.3;s.connect(g);g.connect(to);window.spoken=false;s.onended=()=>{window.spoken=true};s.start(a.currentTime+.3);s.stop(a.currentTime+1.8);window.mics.push(...to.stream.getTracks());return to.stream;};})()`):p.pretend());
  await p.js(`(()=>{const Real=Worker;window.log=[];window.Worker=class extends Real{constructor(...a){super(...a);const e=this.ev=[['new',performance.now()]];window.log.push(e);this.addEventListener('message',({data:d})=>{if(d.type==='dbg')window.D=d.D;e.push([d.type+(d.stage?':'+d.stage:'')+(d.message??''),performance.now()]);});}postMessage(m,t){this.ev.push(['>'+m.type,performance.now()]);super.postMessage(m,t);}terminate(){this.ev.push(['end',performance.now()]);super.terminate();}};
   const R=window.AudioContext;window.alive=0;})()`);
  for(let r=1;r<=N;r++){
    await p.at('#/practise'); await p.at('#/practise/sounds/'+TOPIC); await p.tap('Say the words'); let said=0;
    const all=Number(await p.until('first',"/1 of (\\d+)/.exec(document.body.innerText)?.[1]"));
    for(let n=1;n<=all;n++){ await p.says(`${n} of ${all}`);
      if(said<SAY&&await p.js("!!document.querySelector('h1.word b')")){said++;await p.js('window.spoken=false');await p.tap('Record');await p.until('clip','window.spoken===true',20e3);await wait(250);await p.tap('Stop');if(CLOSE){await wait(400);await p.js("Promise.all(window.ctxs.map(r=>r.deref()).filter(c=>c&&c.state!=='closed').map(c=>c.close()).concat(void(window.mics.length=0)))");}}
      else{await p.tap('Without recording');await p.tap('I have said it');} await p.tap('Next'); }
    await p.says('End of the round'); const open=await p.js("window.ctxs.filter(c=>c.deref()&&c.deref().state!=='closed').length+' open, '+window.ctxs.filter(c=>c.deref()).length+' uncollected of '+window.ctxs.length"); const before=fam().rss; top=0;
    const says=await p.until('over',"(t=>/sometimes wrong|Nothing here|could not check your/.test(t)&&t)([...document.querySelectorAll('.after')].map(e=>e.innerText).join(' '))",300e3);
    await wait(500); const after=fam(), ev=(await p.js('window.log')).at(-1), T=k=>ev.find(e=>e[0].startsWith(k))?.[1], d=(a,b)=>T(a)&&T(b)?Math.round(T(b)-T(a)):'-';
    const runs=[];for(let i=0;i<ev.length;i++)if(ev[i][0]==='>run')runs.push(ev[i+1]?.[0]==='answer'?Math.round(ev[i+1][1]-ev[i][1]):'none:'+ev[i+1]?.[0]);
    const D=await p.js('(()=>{const d=window.D;window.D=null;return d})()'); if(D) console.log('   ',Object.entries(D).map(([k,v])=>k+' '+Math.round(v)).join(', '));
    if(process.env.NAMES){const t=fam();const c={};for(const x of readdirSync(`/proc/${t.pid}/task`)){try{const n=readFileSync(`/proc/${t.pid}/task/${x}/comm`,'utf8').trim().replace(/[\d:]+/g,'#');c[n]=(c[n]??0)+1}catch{}}console.log('   ',Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,12).map(x=>x.join(' ')).join(', '))}
    {const a=ev.slice(ev.findIndex(e=>e[0]==='>load'),ev.findIndex(e=>e[0]==='ready')+1),g=a.slice(1).map((e,i)=>Math.round(e[1]-a[i][1]));console.log('    signs',a.length,'longest silence',Math.max(...g),'last',g.at(-1),'workers',await p.js('window.log.length'))}
    console.log(`round ${r} load ${load()} open ${d('new','tested')} read ${d('tested','>load')} post ${d('>load','stage:files')} files ${d('stage:files','stage:start')} start ${d('stage:start','ready')} first ${runs[0]} rest ${runs.slice(1).join(',')} | before ${Math.round(before/1024)} peak ${Math.round(top/1024)} after ${Math.round(after.rss/1024)} MB, threads ${after.th}, contexts open ${open}${/could not check your/.test(says)?' FAILED '+JSON.stringify(ev):''}`);
  }
});
finish();
