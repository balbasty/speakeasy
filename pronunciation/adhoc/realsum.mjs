import fs from 'node:fs';
const r=process.argv.slice(2).flatMap(f=>fs.readFileSync(f,'utf8').trim().split('\n').map(JSON.parse)); const g=new Map();
for(const x of r){const k=`${x.source}|${x.sound}>${x.other}`; g.set(k,[...(g.get(k)??[]),x]);}
const q=(a,p)=>a[Math.floor(a.length*p)];
for(const [k,x] of [...g].sort((a,b)=>a[0].split('|')[1]<b[0].split('|')[1]?-1:1)){ const m=x.map(y=>y.margin).sort((a,b)=>a-b); console.log(k.padEnd(44),`n=${x.length}`.padEnd(7),'other',`${Math.round(100*m.filter(v=>v<0).length/m.length)}%`.padEnd(5),'margins 5/25/50/75%',[.05,.25,.5,.75].map(p=>q(m,p).toFixed(1)).join(' ')); }
