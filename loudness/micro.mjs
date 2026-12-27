import { readdirSync, readFileSync } from 'node:fs';
const R='REPO/e2e/';
const { both, wait, webkit } = await import(R+'both.mjs'), { serve } = await import(R+'serve.mjs'); const place=serve();
const page=()=>{const all=new Map(readdirSync('/proc').filter(x=>/^\d+$/.test(x)).flatMap(pid=>{try{const s=readFileSync(`/proc/${pid}/status`,'utf8');return[[+pid,{pid:+pid,pp:+/PPid:\s+(\d+)/.exec(s)[1],rss:+(/VmRSS:\s+(\d+)/.exec(s)?.[1]??0),th:+/Threads:\s+(\d+)/.exec(s)[1],cmd:readFileSync(`/proc/${pid}/cmdline`,'utf8')}]]}catch{return[]}}));const f=[process.pid];for(const p of f)for(const[x,{pp}]of all)if(pp===p)f.push(x);return f.map(p=>all.get(p)).filter(Boolean).filter(x=>webkit?/WebKitWebProcess/.test(x.cmd):/type=renderer/.test(x.cmd)).sort((a,b)=>b.th-a.th)[0]};
const names=()=>{const t=page(),c={};for(const x of readdirSync(`/proc/${t.pid}/task`))try{const n=readFileSync(`/proc/${t.pid}/task/${x}/comm`,'utf8').trim().replace(/[\d:]+/g,'#');c[n]=(c[n]??0)+1}catch{}return `${t.th} threads, worklet ${c['e# AudioWorklet']??c['AudioWorklet thr']??0}, audiosrc ${c['audiosrc#src']??0}, queue ${c['queue#src']??0}`};
const V=process.env.V?.split(',')??['A','B','C','E'];
const {step,finish}=both(place,{clip:'""',reset(){},more:()=>({})});
for(const v of V) await step('variant '+v,async p=>{
  await p.go('#/settings'); await p.says('Settings'); await wait(1500); console.log(v,'start',names());
  await p.js(`(()=>{window.refs=[];window.one=async v=>{
    const m=new AudioContext(),to=m.createMediaStreamDestination(),o=m.createOscillator();o.connect(to);o.start();
    const a=new AudioContext();window.refs.push(new WeakRef(a));await a.resume();let node,got=0;
    if(v!=='C'){await a.audioWorklet.addModule(new URL(v>='E'?'./turn-recorder-2.js':'./turn-recorder.js',document.baseURI).href);node=new AudioWorkletNode(a,'turn-recorder',{channelCount:1,channelCountMode:'explicit'});node.port.onmessage=()=>{got++;void a.state};}
    else node=a.createGain();
    const s=a.createMediaStreamSource(to.stream);s.connect(node);node.connect(a.destination);await new Promise(r=>setTimeout(r,600));
    if(v==='E'||v==='F'){node.port.postMessage(0);await new Promise(r=>setTimeout(r,50));}
    if(v==='G'){node.port.postMessage(0);node.port.onmessage=null;node.port.close();}
    if(v==='H'){node.port.onmessage=null;node.port.close();} if(v==='I'){node.port.onmessage=null;node.port.postMessage(0);}
    s.disconnect();node.disconnect();
    if(v==='B'||v==='F'){node.port.onmessage=null;node.port.close();}
    to.stream.getTracks().forEach(t=>t.stop());await a.close();o.stop();await m.close();return got;};})()`);
  await p.js(`(()=>{const b=document.createElement('button');b.textContent='go now';b.style='position:fixed;top:0;left:0;z-index:9999;width:99px;height:60px';b.onclick=()=>{window.ok=0;window.one('${v}').then(g=>{window.ok=1+g},e=>{window.ok='bad '+e})};document.body.append(b);})()`);
  for(let i=0;i<10;i++){await p.tap('go now');const g=await p.until('one','window.ok',20e3);if(i===0)console.log('got',g)}
  const left=()=>p.js("window.refs.filter(r=>r.deref()).length");
  console.log(v,'after 10',names(),'uncollected',await left()); await wait(8000); console.log(v,'8 s later',names(),'uncollected',await left());
  await p.js("(()=>{let k=[];for(let i=0;i<60;i++){k.push(new Array(3e5).fill(0).map((_,j)=>({j})));if(k.length>3)k.shift()}})()"); await wait(4000); console.log(v,'after garbage',names(),'uncollected',await left());
});
finish();
