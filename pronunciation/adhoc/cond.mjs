import {rows,asTries,clear,percent,soundOf} from 'REPO/scripts/sounds/stats.ts'; import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('REPO/src/sounds/words.json')); 
const go=(name,clean,ch,mode)=>{ const key=x=>[x.pair,x.said,x.voice].join(); const sets=['echo','noise','phone'].map(k=>new Set(ch.filter(x=>x.change===k).map(key))); const keep=clean.map(key).filter(k=>sets.every(s=>s.has(k))); const K=new Set(keep);
 for(const k of ['clean','echo','noise','phone']){ const x=(k==='clean'?clean:ch.filter(y=>y.change===k)).filter(y=>K.has(key(y))); const o=x.filter(y=>clear(y)&&y.margin<0), n=x.filter(y=>!clear(y));
  const t=asTries(x,mode==='phrase').filter(y=>y.clear); let b=0,bn=0,m=0,mn=0; for(const y of t){const e=d.sounds.find(s=>s.id===y.sound)?.[mode]; if(!e)continue; const l=e.shift/e.slope; if(y.wrong){mn++; if(y.margin>l)m++;} else {bn++; if(y.margin<l)b++;}}
  const bad={}; for(const y of o) bad[y.pair+'/'+y.said]=(bad[y.pair+'/'+y.said]??0)+1;
  console.log(name,k,'n',x.length,'other',percent(o.length,x.length),'neither',percent(n.length,x.length),'| checked sounds: blamed',b+'/'+bn,'missed',m+'/'+mn, JSON.stringify(bad)); } };
const s=rows('syn.jsonl','checks.json').filter(x=>x.speed===1&&x.change==='clean');
go('alone',s.filter(x=>x.set==='alone'),rows('c.jsonl','checks.json'),'alone');
go('phrase',s.filter(x=>x.set==='carrier'),rows('cc.jsonl','checks.json'),'phrase');
