import fs from 'node:fs'; import {REAL_NAMES,fitEar,separation} from 'REPO/scripts/sounds/stats.ts';
const r=fs.readFileSync('so.jsonl','utf8').trim().split('\n').map(JSON.parse); const g=new Map();
for(const x of r){ if(x.margin==null) continue; const k=`${x.sound}>${x.other}`; const o=g.get(k)??{good:[],bad:[]}; if(x.accuracy>=1.8) o.good.push(x.margin); else if(x.said===x.other) o.bad.push(x.margin); g.set(k,o);}
const med=a=>a.sort((p,q)=>p-q)[a.length>>1]?.toFixed(1);
let G=[],B=[]; for(const [k,o] of [...g].sort((a,b)=>b[1].bad.length-a[1].bad.length)) if(o.bad.length>1){ console.log(k.padEnd(8),'good',o.good.length,'median',med(o.good),`below 0: ${Math.round(100*o.good.filter(x=>x<0).length/o.good.length)}%`,'| said the other',o.bad.length,'median',med(o.bad),`below 0: ${Math.round(100*o.bad.filter(x=>x<0).length/o.bad.length)}%`,'separation',separation(o.good,o.bad).toFixed(2)); G.push(...o.good);B.push(...o.bad);}
console.log('all',G.length,B.length,separation(G,B).toFixed(2));
