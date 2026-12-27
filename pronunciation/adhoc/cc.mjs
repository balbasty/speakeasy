import {rows,separation,clear,fitEar} from 'REPO/scripts/sounds/stats.ts';
const clean=rows('syn.jsonl','checks.json').filter(x=>x.set==='carrier'&&/^(cori|aru_03)/.test(x.voice)); const ch=rows('cc.jsonl','checks.json');
const ids=new Set(ch.map(x=>x.pair)); 
for(const k of ['clean','echo','noise','phone']){ const x=(k==='clean'?clean:ch.filter(y=>y.change===k)).filter(y=>ids.has(y.pair)); let ok=0,n=0; const bad={}; for(const y of x){ n++; if(y.margin<0){ok++; const key=y.pair+'/'+y.said; bad[key]=(bad[key]??0)+1;} }
 console.log(k,'n',n,'margin below 0',ok,(100*ok/n).toFixed(1)+'%','unclear',x.filter(y=>!clear(y)).length, JSON.stringify(bad)); }
