// The app's own recorder in WebKit: many recordings of one word in one page, threads counted.
const R='REPO/e2e/'; import { readdirSync, readFileSync } from 'node:fs';
const { both, wait, webkit } = await import(R+'both.mjs'), { serve } = await import(R+'serve.mjs'); const place=serve(), N=+(process.env.N??10);
const page=()=>{const all=new Map(readdirSync('/proc').filter(x=>/^\d+$/.test(x)).flatMap(pid=>{try{const s=readFileSync(`/proc/${pid}/status`,'utf8');return[[+pid,{pid:+pid,pp:+/PPid:\s+(\d+)/.exec(s)[1],th:+/Threads:\s+(\d+)/.exec(s)[1],cmd:readFileSync(`/proc/${pid}/cmdline`,'utf8')}]]}catch{return[]}}));const f=[process.pid];for(const p of f)for(const[x,{pp}]of all)if(pp===p)f.push(x);return f.map(p=>all.get(p)).filter(Boolean).filter(x=>webkit?/WebKitWebProcess/.test(x.cmd):/type=renderer/.test(x.cmd)).sort((a,b)=>b.th-a.th)[0]};
const names=()=>{const t=page(),c={};for(const x of readdirSync(`/proc/${t.pid}/task`))try{const n=readFileSync(`/proc/${t.pid}/task/${x}/comm`,'utf8').trim().replace(/[\d:]+/g,'#');c[n]=(c[n]??0)+1}catch{}return `${t.th} threads, worklet ${c['e# AudioWorklet']??0}, audiosrc ${c['audiosrc#src']??0}, queue ${c['queue#src']??0}`};
const {step,finish}=both(place,{clip:"document.querySelector('h1.word b').textContent",reset(){},more:()=>({})});
await step('recorder',async p=>{ await p.go('#/practise/sounds/h'); await p.js(`(()=>{const g=window.AudioContext;window.closes=[];const c=g.prototype.close;g.prototype.close=function(){const t=performance.now();return c.call(this).then(x=>{window.closes.push(Math.round(t-(window.stopAt??t)));return x})};})()`); await p.pretend();
 await p.tap('Say the words'); for(let i=0;i<3;i++){await p.tap('Without recording');await p.tap('I have said it');await p.tap('Next');}
 console.log('start',names()); let first=true;
 for(let i=0;i<N;i++){await p.js('window.spoken=false');await p.tap(first?'Record':'Record again');first=false;await p.until('stop','window.spoken===true',20e3);await p.js('window.stopAt=performance.now()');await p.tap('Stop');await p.says('Example');await wait(500);}
 console.log(names(),'closed after ms',JSON.stringify(await p.js('window.closes'))); await p.js("(()=>{let k=[];for(let i=0;i<60;i++){k.push(new Array(3e5).fill(0).map((_,j)=>({j})));if(k.length>3)k.shift()}})()"); await wait(8000); console.log('after garbage',names());});
finish();
