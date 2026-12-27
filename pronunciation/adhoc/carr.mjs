import {rows,separation,clear,soundOf} from 'REPO/scripts/sounds/stats.ts';
const r=rows('syn.jsonl','checks.json').filter(x=>!/^ff_|-fr$/.test(x.voice)); const vs=new Set(r.filter(x=>x.set==='carrier').map(x=>x.voice)); console.log([...vs].join(' '));
const ids=[...new Set(r.filter(x=>x.set==='carrier').map(x=>x.pair))]; const T={alone:[[],[]],carrier:[[],[]]}; const q=(a,p)=>a.sort((x,y)=>x-y)[Math.floor(a.length*p)]?.toFixed(1);
for(const id of ids){ const o=[id.padEnd(14)]; for(const s of ['alone','carrier']){ const x=r.filter(y=>y.pair===id&&y.set===s&&vs.has(y.voice)&&y.speed===1&&y.change==='clean'); const a=x.filter(y=>!y.said).map(y=>y.margin),b=x.filter(y=>y.said).map(y=>-y.margin); T[s][0].push(...a);T[s][1].push(...b); o.push(s,separation(a,b).toFixed(2),'1st',q(a,0),q(a,.5),'2nd',q(b,.5),q(b,.999),'unclear',x.filter(y=>!clear(y)).length+'/'+x.length); } console.log(o.join(' ')); }
for(const s in T) console.log(s,separation(...T[s]).toFixed(3));
