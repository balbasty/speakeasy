import {rows,asTries,clear} from 'REPO/scripts/sounds/stats.ts'; import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('REPO/src/sounds/words.json')); const ear=Object.fromEntries(d.sounds.map(s=>[s.id,s.alone]));
const all=rows('syn.jsonl','nochecks.json').filter(x=>x.set==='french'); console.log(all.length, [...new Set(all.map(x=>x.voice))]);
const t=asTries(all.map(x=>({...x,set:'alone'}))).filter(x=>!x.wrong); const vs=[...new Set(all.map(x=>x.voice))]; const ids=[...new Set(t.map(x=>x.sound))];
console.log('sound',vs.join(' | ')); for(const id of ids){ const l=ear[id]?Math.min(0,ear[id].shift/ear[id].slope):0; console.log(id, vs.map(v=>{const x=t.filter(y=>y.sound===id&&y.voice===v); return x.filter(y=>y.margin<l).length+'/'+x.length+' ('+x.map(y=>y.word.split('/')[0]+':'+y.margin.toFixed(1)+(y.clear?'':'?')).join(' ')+')'}).join(' | '));}
