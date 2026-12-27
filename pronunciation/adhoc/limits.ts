import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { sim } from './thsim.ts';
import { ctcDecode, ctcScore } from 'REPO/src/ctc.ts';
import { kept } from 'REPO/scripts/sounds/kept.ts';
const V = JSON.parse(readFileSync('../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json','utf8')), N=Object.keys(V).length;
const AW=['ɔː','ɔ','oː','ɔːɹ','oːɹ'], ED=['ᵻ d','ɪ d','ə d','ɛ d','ɪ t','ə t','ɛ t','ᵻ t'];
export const SETS: Record<string, any> = {
 'er-work': ['ɜː',{right:['ɜː','ɜ','ɚ','əː1','ə'],wrong:AW,neutral:['ɛ','e','ɑː','ɑ','ɑːɹ','æ','a']},['ɔː']],
 'er-old': ['ɜː',{right:['ɜː','ɜ','ɚ','əː1','ə','ɛ'],wrong:AW},['ɔː']],
 'ch-chair': ['tʃ',{right:['tʃ','t ʃ','tɕ','tʃʰ'],wrong:['ʃ','s'],neutral:['t','ts','t s']},['ʃ','s']],
 'ch-old': ['tʃ',{right:['tʃ','t ʃ','tɕ','tʃʰ'],wrong:['ʃ']},['ʃ']],
 'ed-t': ['t',{right:['t','d'],wrong:['',...ED]},['none','ɪd']], 'ed-d': ['d',{right:['d','t'],wrong:['',...ED]},['none','ɪd']],
 'th-think': ['θ',{right:['θ'],wrong:['s','z','t','tʃ','d'],neutral:['f','v']},['s','t']],
 'th-this': ['ð',{right:['ð','θ'],wrong:['z','s','d','t'],neutral:['v','f']},['z','d','t']],
};
const tests = JSON.parse(readFileSync('real/wiktionary.json','utf8'));
export const native = (id: string) => { const [snd,s]=SETS[id], seen=new Set<string>(), out: Record<string,any[]> = {}; 
  for (const t of tests) { if (t.sound!==snd) continue; const k=t.file+t.at; if (seen.has(k)) continue; seen.add(k); if (id.startsWith('ed') && (t.at!==t.right[0].length-1 || !/ed$/.test(t.text))) continue;
    const f=`lpreal/${t.file.replace('.wav','.lp')}`; if(!existsSync(f)) continue; const fr=kept(f,N), free=ctcScore(fr,ctcDecode(fr,0),0);
    const b=(xs:string[])=>Math.max(-1e9,...xs.map(x=>ctcScore(fr,t.right[0].flatMap((y:string,i:number)=>i!==t.at?[y]:x.split(' ').filter(Boolean)).map((q:string)=>V[q]),0)));
    const r=b(s.right),w=b(s.wrong),n=b(s.neutral??[]),top=Math.max(r,w); const names=Object.fromEntries(Object.entries(V).map(([a,c])=>[c,a]));
    (out[t.speaker]??=[]).push({word:t.text,margin:r-w,clear:(top-free)/t.right[0].length>=-4&&top>=n,heard:ctcDecode(fr,0).map(i=>names[i]).join(' ')}); }
  return out; };
if (process.argv[1]!.endsWith('limits.ts')) for (const [id,[,s,mist]] of Object.entries(SETS)) { if(id.startsWith('th'))continue; const skip=({'th-think':[],'er-work':['learn','thirty','turn'],'er-old':['learn','thirty','turn'],'ch-chair':['question','picture'],'ch-old':['question','picture'],'ed-t':['asked'],'ed-d':['arrived'],'th-this':['clothes']} as any)[id]??[]; const n=native(id), all=Object.values(n).flat(), c=all.filter(t=>t.clear);
  console.log('\n### NATIVE',id,'n',all.length,'clear',c.length,'margin<0',c.filter(t=>t.margin<0).length,'<-1',c.filter(t=>t.margin<-1).length, c.filter(t=>t.margin<0).map(t=>`${t.word}[${t.heard}]${t.margin.toFixed(1)}`).slice(0,14).join(' | '));
  sim(id.replace('ch-old','ch-chair').replace('er-old','er-work'),s,mist,skip,Object.fromEntries(Object.entries(n).filter(([,t])=>t.length>=5))); }
