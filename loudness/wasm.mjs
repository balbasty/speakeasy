import { spawnSync } from 'node:child_process'; import { readdirSync } from 'node:fs';
const R='REPO/e2e/', MIN=+(process.env.MIN??9), WASM=process.env.WASM;
const { both } = await import(R+'both.mjs'), { serve } = await import(R+'serve.mjs'); const place=serve();
const {step,finish}=both(place,{clip:'""',reset(){},more:()=>({})}); const until=Date.now()+MIN*60e3; let compiled=0,hangs=0,page=0;
while(Date.now()<until&&hangs<3){page++;await step('page '+page,async p=>{ await p.go('#/settings'); await p.says('Settings');
  await p.js(`(()=>{window.n=0;const go=()=>{const w=new Worker(new URL('./wasm-worker.js',document.baseURI).href);w.onmessage=e=>{if(String(e.data).startsWith('bad')){window.err=e.data;return}if(e.data==='end'){w.terminate();go();}else window.n++;};w.onerror=e=>{window.err=String(e.message)};w.postMessage(new URL('${WASM}',document.baseURI).href);};go();
   window.k=[];setInterval(()=>{window.k.push(new Array(1e5).fill(0).map((_,j)=>({j})));if(window.k.length>6)window.k=[];},60);})()`);
  let n=0; try{for(let i=0;i<30&&Date.now()<until;i++){await new Promise(r=>setTimeout(r,2000));n=await p.js('window.n');const e=await p.js('window.err');if(e)console.log('ERR',e);} compiled+=n;}catch(e){hangs++;compiled+=n;console.log('HANG page',page,'after',compiled,'compilations:',e.message.slice(0,120));throw e;}
});}
console.log(`RESULT ${compiled} compilations without any recording, ${page} pages, ${hangs} hangs`);finish();
