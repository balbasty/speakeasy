import fs from 'node:fs';
const R='REPO/'; const d=JSON.parse(fs.readFileSync(R+'src/sounds/words.json')); const {fitEar,separation}=await import(R+'scripts/sounds/stats.ts');
const r=fs.readFileSync('sent.jsonl','utf8').trim().split('\n').map(JSON.parse).filter(x=>x.margin!=null); const by={};
for(const x of r){const m=/^(.*) \[/.exec(x.text)[1]; const s=d.sentences.find(q=>q.text===m).sound; ((by[s]??=[[],[]])[x.said?1:0]).push(x.margin);}
for(const [s,[a,b]] of Object.entries(by)){const e=fitEar(a,b),l=e.shift/e.slope; console.log(s.padEnd(9),'sep',separation(a,b).toFixed(2),'limit',l.toFixed(1),'right below',a.filter(x=>x<l).length+'/'+a.length,'wrong above',b.filter(x=>x>l).length+'/'+b.length,'| at 0:',a.filter(x=>x<0).length,b.filter(x=>x>0).length);}
