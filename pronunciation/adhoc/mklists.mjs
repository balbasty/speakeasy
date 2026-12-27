import fs from 'node:fs'; import {execFileSync} from 'node:child_process';
const R='REPO'; const {linesOf}=await import(R+'/scripts/exam-lines.mjs'); const W=process.cwd();
const spoken=JSON.parse(fs.readFileSync(R+'/scripts/audio-gese-7.json')).spoken;
const l=linesOf(JSON.parse(fs.readFileSync(R+'/content/gese-7.json')));
for(const x of l) if(!fs.existsSync(`exam/${x.id}.wav`)) execFileSync('ffmpeg',['-loglevel','error','-y','-threads','1','-i',`${R}/public/audio/gese-7/${x.id}.mp3`,'-ar','16000','-ac','1',`exam/${x.id}.wav`]);
fs.writeFileSync('exam.json',JSON.stringify(l.map(x=>({file:`${W}/exam/${x.id}.wav`,text:x.text}))));
for (const g of ['southe','french']){ const t=new Map(JSON.parse(fs.readFileSync('real/edacc.json')).filter(x=>x.file.includes('edacc-'+g)).map(x=>[x.file,x.text])); fs.writeFileSync(`edacc-${g}.json`,JSON.stringify([...t].map(([f,text])=>({file:`${W}/real/${f}`,text})))); console.log(g,t.size); }
console.log(l.length, Object.keys(spoken).length);
