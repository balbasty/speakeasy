import { readFileSync } from 'node:fs';
const R='/home/user/speakeasy-single/';
const { swapsOf, otherWord }=await import(R+'src/app/general/swaps.ts') as any, { apartIn, LIMITS }=await import(R+'src/sounds/single.ts') as any;
const g=JSON.parse(readFileSync(R+'content/general.json','utf8')); const again=new Set(g.sounds.flatMap((t:any)=>t.again??[]));
const V=JSON.parse(readFileSync(R+'test/fixture/ipa-vocab.json','utf8'));
let most=0; for(const w of Object.keys(g.words)){ const s=swapsOf(g,w); if(!again.has(w)||s.length>0) console.log((again.has(w)?'*':'')+w, s.map((x:any)=>x.swap+'@'+x.at+(otherWord(g,w,x)?'='+otherWord(g,w,x):'')).join('  '), s.length?'':'NONE');
 if(!again.has(w)){let n=0; for(const x of s){ if(!LIMITS[x.swap]) console.log('!! no',x.swap,w); else {const a=apartIn(g.words[w].sounds,x); n+=a.right.length+a.wrong.length+a.neither.length; for(const y of [...a.right,...a.wrong,...a.neither]) for(const z of y.split(' ')) if(!(z in V)) console.log('!! sym',z,w);} } most=Math.max(most,n);} }
console.log('most ways',most);
