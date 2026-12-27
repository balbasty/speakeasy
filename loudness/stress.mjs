// Only the end of recordings, very often, with garbage. V=old: as before. V=new: as in the app now. V=none: no worklet. How often does WebKit hang?
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process';
const R='REPO/e2e/', V=process.env.V, MIN=+(process.env.MIN??8), OUT=process.env.OUT;
const { both, wait } = await import(R+'both.mjs'), { serve } = await import(R+'serve.mjs'); const place=serve();
const mine=()=>{const all=new Map(readdirSync('/proc').filter(x=>/^\d+$/.test(x)).flatMap(pid=>{try{const s=readFileSync(`/proc/${pid}/status`,'utf8');return[[+pid,{pid:+pid,pp:+/PPid:\s+(\d+)/.exec(s)[1],th:+/Threads:\s+(\d+)/.exec(s)[1],cmd:readFileSync(`/proc/${pid}/cmdline`,'utf8')}]]}catch{return[]}}));const f=[process.pid];for(const p of f)for(const[x,{pp}]of all)if(pp===p)f.push(x);return f.map(p=>all.get(p)).filter(x=>x&&/WebKitWebProcess/.test(x.cmd)).sort((a,b)=>b.th-a.th)};
const {step,finish}=both(place,{clip:'""',reset(){},more:()=>({})}); const until=Date.now()+MIN*60e3; let workers=0,total=0,hangs=0,errors=0,page=0;
while(Date.now()<until) { page++; await step(`${V} page ${page}`,async p=>{
  await p.go('#/settings'); await p.says('Settings');
  await p.js(`(()=>{const V='${V}';window.one=async()=>{
    const m=new AudioContext(),to=m.createMediaStreamDestination(),o=m.createOscillator();o.connect(to);o.start();
    const a=new AudioContext();await a.resume();let node;
    if(V==='none')node=a.createGain();else{await a.audioWorklet.addModule(new URL(V==='old'?'./turn-recorder-old.js':'./turn-recorder.js',document.baseURI).href);node=new AudioWorkletNode(a,'turn-recorder',{channelCount:1,channelCountMode:'explicit'});node.port.onmessage=()=>{};}
    const s=a.createMediaStreamSource(to.stream);s.connect(node);node.connect(a.destination);await new Promise(r=>setTimeout(r,150+Math.random()*100));
    s.disconnect();to.stream.getTracks().forEach(t=>t.stop());
    if(V==='new'){const {port}=node;await new Promise(r=>{port.onmessage=e=>{if(!e.data)r()};port.postMessage(0);setTimeout(r,300)});port.onmessage=null;port.close();}
    node.disconnect();await a.close();o.stop();await m.close();};
    window.n=0;window.bad=0;const b=document.createElement('button');b.textContent='go now';b.style='position:fixed;top:0;left:0;z-index:9999;width:99px;height:60px';
    b.onclick=()=>{window.ok=0;window.w=window.w??0;for(let i=0;i<2;i++){const w=new Worker(new URL('./busy-worker.js',document.baseURI).href);w.onmessage=()=>{window.w++;setTimeout(()=>w.terminate(),200+Math.random()*400)};}Promise.allSettled([1,2,3,4].map(()=>window.one())).then(r=>{for(const x of r)x.status==='fulfilled'?window.n++:window.bad++;let k=[];for(let i=0;i<6;i++)k.push(new Array(2e5).fill(0).map((_,j)=>({j})));window.ok=1})};document.body.append(b);})()`);
  try { for(let i=0;i<15&&Date.now()<until;i++){await p.tap('go now');await p.until('four','window.ok',60e3);total+=4;} const b=await p.js('window.bad'); workers+=await p.js('window.w'); errors+=b; console.log('threads',mine()[0]?.th,'bad',b); }
  catch(e){ hangs++; console.log('HANG after',total,e.message.slice(0,200)); for(const x of mine()){const r=spawnSync('gdb',['-batch','-iex','set debuginfod enabled off','-p',String(x.pid),'-ex','thread apply all bt'],{encoding:'utf8',timeout:120e3});writeFileSync(`${OUT}-${hangs}-${x.pid}.txt`,r.stdout??'')} throw e; }
}); }
console.log(`RESULT ${V}: ${total} recordings, ${workers} busy workers ended, ${page} pages, ${hangs} hangs, ${errors} errors`); finish();
