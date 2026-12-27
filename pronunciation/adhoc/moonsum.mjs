import fs from 'node:fs';
for (const f of process.argv.slice(2)) { if(!fs.existsSync(f)||!fs.statSync(f).size) continue;
 const r=fs.readFileSync(f,'utf8').trim().split('\n').map(JSON.parse); const n=new Map(), bad=new Map(); let ins=0,sent=0;
 for(const x of r){ if(x.wrong.length) sent++; for(const w of x.text.normalize('NFKC').toLowerCase().replace(/[’']/g,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean)) n.set(w,(n.get(w)??0)+1); for(const [a,b] of x.wrong){ if(!a){ins++;continue;} const m=bad.get(a)??[]; m.push(b||'∅'); bad.set(a,m);} }
 const tot=[...n.values()].reduce((a,b)=>a+b,0), b=[...bad.values()].reduce((a,b)=>a+b.length,0);
 console.log(`\n${f}: ${r.length} sentences, ${tot} words, words wrong ${b} (${(100*b/tot).toFixed(1)}%), added ${ins}, sentences with an error ${sent}`);
 console.log([...bad].sort((x,y)=>y[1].length-x[1].length).slice(0,40).map(([w,m])=>`${w} ${m.length}/${n.get(w)}→${[...new Set(m)].slice(0,3).join(',')}`).join('; ')); }
