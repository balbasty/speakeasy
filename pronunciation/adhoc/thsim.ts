import { readFileSync } from 'node:fs';
import { advice, difficulty } from 'REPO/src/sounds/difficulty.ts';
import { fair, family, fitEar } from 'REPO/scripts/sounds/stats.ts';
import { random } from 'REPO/scripts/sounds/sound.ts';
const R = readFileSync('parts3.jsonl','utf8').split('\n').map(l=>JSON.parse(l));
type T = { word: string; margin: number; clear: boolean };
type Set3 = { right: string[]; wrong: string[]; neutral?: string[] };
export const measure = (r: any, s: Set3): T => { const b = (xs: string[]) => xs.filter(x=>r.scores[x]).map(x=>r.scores[x]).reduce((a: any,c: any)=>c[0]>a[0]?c:a,[-1e9,1]); const a=b(s.right), w=b(s.wrong), n=b(s.neutral??[]), top=a[0]>=w[0]?a:w; const fit=(top[0]-r.free)/top[1]; return { word: r.word, margin: a[0]-w[0], clear: fit>=-4 && top[0]>=n[0] }; };
const pick=<X>(xs:X[],r:()=>number)=>xs[Math.floor(r()*xs.length)]!;
export const says = (ear: any, t: T[]) => { const c=t.filter(x=>x.clear); return c.length<3||new Set(c.map(x=>x.word)).size<2?'quiet':advice(ear,t); };
export function sim(sound: string, s: Set3, mistakes: string[], skip: string[], real: Record<string,T[]>, L=40) {
  const all = R.filter(r=>r.sound===sound&&!skip.includes(r.word)).map(r=>({...r,t:measure(r,s)})), voices=[...new Set(all.map(r=>r.voice))];
  const fit=(xs:any[])=>fair(fitEar(xs.filter(r=>r.said===''&&r.t.clear).map(r=>r.t.margin),xs.filter(r=>mistakes.includes(r.said)&&r.t.clear).map(r=>r.t.margin)));
  const whole=fit(all); console.log(sound,JSON.stringify(s),'ear',JSON.stringify(whole),'limit',(whole.shift/whole.slope).toFixed(2));
  for (const m of ['',...mistakes]) { const x=all.filter(r=>r.said===m), c=x.filter(r=>r.t.clear); console.log('  said',m||'RIGHT','clear',c.length,'/',x.length,'below limit',c.filter(r=>r.t.margin<whole.shift/whole.slope).length); }
  for (const [name,fams] of [['by other family',true],['whole',false]] as const) for (const rate of [0,.1,.3,.5,.8,1]) { const n={5:[0,0],10:[0,0],20:[0,0]} as any; let tot=0;
    for (const v of voices) { const ear=fams?fit(all.filter(r=>family(r.voice).split(' ')[0]!==family(v).split(' ')[0])):whole; const mine=all.filter(r=>r.voice===v), words=[...new Set(mine.map(r=>r.word))];
      for (let l=0;l<L;l++) { tot++; const r=random(`${sound}${v}${rate}${l}`), t:T[]=[]; const hit=[false,false]; const mm=pick(mistakes,r);
        for (let i=1;i<=20;i++){ const w=pick(words,r), wrong=r()<rate; t.push(mine.find(x=>x.word===w&&x.said===(wrong?mm:''))!.t); const a=says(ear,t); if(a==='practise')hit[0]=true; if(a!=='quiet')hit[1]=true; if(n[i]){n[i][0]+=+hit[0];n[i][1]+=+hit[1];} } } }
    console.log(`  ${name} rate ${rate}`, [5,10,20].map(k=>`by ${k}: practise ${(100*n[k][0]/tot).toFixed(1)}% any ${(100*n[k][1]/tot).toFixed(1)}%`).join(' | ')); }
  for (const [who,t] of Object.entries(real)) { const h=[0,0,0,0]; for(let l=0;l<200;l++){const r=random(who+l),o=t.map(x=>[r(),x] as const).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); let p=false,a=false; for(let i=1;i<=Math.min(20,o.length);i++){const x=says(whole,o.slice(0,i)); p||=x==='practise';a||=x!=='quiet'; if(i===Math.min(10,o.length)){h[0]+=+p;h[1]+=+a;}} h[2]+=+p;h[3]+=+a;} console.log(`  real ${who} n=${t.length}`, `by 10 practise ${h[0]/2}% any ${h[1]/2}% | by 20 ${h[2]/2}% ${h[3]/2}%`); }
}
const real = (sound: string, others: string[], neutral?: string) => { const g: Record<string, any> = {}; for (const l of readFileSync('realall.jsonl','utf8').split('\n').filter(Boolean)) { const r=JSON.parse(l); if(r.sound!==sound||r.source==='so762')continue; (g[`${r.source}|${r.speaker}|${r.file}|${r.at}|${r.text}`]??={})[r.other]=r; }
  const out: Record<string,T[]> = {}; for (const [k,v] of Object.entries(g)) { const [src,sp,,,text]=k.split('|') as string[]; const m=Math.min(...others.map(o=>v[o].margin)), fit=Math.max(...Object.values(v).map((x:any)=>x.fit)); (out[`${src!.replace('Southern British English','GB')} ${sp}`]??=[]).push({word:text!+k.split('|')[3],margin:m,clear:fit>=-4&&!(neutral&&v[neutral].margin<0&&m>0)}); }
  return Object.fromEntries(Object.entries(out).filter(([,t])=>t.length>=5)); };
if (process.argv[1]!.endsWith('thsim.ts')) {
sim('th-think',{right:['θ'],wrong:['s','z','t','tʃ','d'],neutral:['f','v']},['s','t'],[],real('θ',['s','t'],'f'));
sim('th-think',{right:['θ'],wrong:['f','s','z','t','tʃ','d','v']},['s','f','t'],[],real('θ',['s','t','f']));
sim('th-this',{right:['ð','θ'],wrong:['z','s','d','t'],neutral:['v','f']},['z','d','t'],['clothes'],real('ð',['z','d']));
}
