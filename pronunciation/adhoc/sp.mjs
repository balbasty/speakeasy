import {rows,clear,percent} from 'REPO/scripts/sounds/stats.ts';
const r=rows('syn2.jsonl','checks.json').filter(x=>x.change==='clean'&&['alone','speeds'].includes(x.set)); const v=new Set(r.filter(x=>x.set==='speeds').map(x=>x.voice)); const ps=new Set(r.filter(x=>x.set==='speeds').map(x=>x.pair)); console.log([...v]);
for(const s of [0.8,1,1.25]){const x=r.filter(y=>v.has(y.voice)&&ps.has(y.pair)&&y.speed===s); const o=x.filter(y=>clear(y)&&y.margin<0).length,n=x.filter(y=>!clear(y)).length; console.log(s,x.length,percent(o,x.length),percent(n,x.length));}
