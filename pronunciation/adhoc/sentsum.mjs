import fs from 'node:fs';
const r=fs.readFileSync('sent.jsonl','utf8').trim().split('\n').map(JSON.parse); const g=new Map(); for(const x of r){g.set(x.text,[...(g.get(x.text)??[]),x]);}
let R=[],W=[]; for(const [k,x] of g){const f=s=>x.filter(y=>y.said===s).map(y=>y.margin).sort((p,q)=>p-q),a=f(false),b=f(true); let w=0; for(const p of a)for(const q of b)w+=p>q?1:p===q?.5:0; R.push(...a);W.push(...b); console.log(k.padEnd(48),(w/a.length/b.length).toFixed(2),'right',a.map(x=>x.toFixed(1)).join(' '),' | wrong',b.map(x=>x.toFixed(1)).join(' '))}
let w=0; for(const p of R)for(const q of W)w+=p>q?1:p===q?.5:0; console.log('all',(w/R.length/W.length).toFixed(3),'right<0',R.filter(x=>x<0).length/R.length,'wrong>0',W.filter(x=>x>0).length/W.length);
