import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { SOUNDS, phraseWith } from 'REPO/src/sounds/words.ts';
import { ctcScore } from 'REPO/src/ctc.ts';
import { kept } from 'REPO/scripts/sounds/kept.ts';
const V=JSON.parse(readFileSync('../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json','utf8')),N=Object.keys(V).length;
const VOWS='æ a ʌ ɐ ɑː ɑ ɛ e ə ɔ ɔː ɒ ʊ ɪ aɪ oʊ əʊ o oː aː ɜː uː u eɪ aʊ ɐː ɵ ʉ'.split(' ').filter(x=>x in V), CON='θ ð f v s z t d ʃ tʃ h l n b p ɹ ɾ dʒ x'.split(' ').filter(x=>x in V);
const tests=JSON.parse(readFileSync('real/wiktionary.json','utf8'));
const S=(fr:any,p:string)=>ctcScore(fr,p.split(' ').filter(Boolean).map((q:string)=>V[q]),0);
const show=(m:Map<string,number>)=>[...m].sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}:${v}`).join(' ');
const who:any={};
for(const [snd,id,al] of [['æ','a-hat',VOWS],['ʌ','u-cup',VOWS],['oʊ','o-boat',VOWS],['θ','th-think',CON],['ð','th-this',CON]] as any){
  const c=new Map<string,number>(),ex:string[]=[],sp:any={};const seen=new Set();
  for(const t of tests.filter((t:any)=>t.sound===snd)){const k=t.file+t.at;if(seen.has(k))continue;seen.add(k);const f=`lpreal/${t.file.replace('.wav','.lp')}`;if(!existsSync(f))continue;const fr=kept(f,N);
   const r=al.map((x:string)=>[x,Math.max(...t.right.map((w:string[])=>S(fr,w.map((z,i)=>i===t.at?x:z).join(' '))))]).sort((a:any,b:any)=>b[1]-a[1]);c.set(r[0][0],(c.get(r[0][0])??0)+1);(sp[t.speaker]??=[]).push(r[0][0]);ex.push(`${t.text}:${r[0][0]}`);}
  console.log('\n'+snd,'native',show(c));for(const s in sp)console.log('   ',decodeURIComponent(s).slice(0,24),sp[s].length,sp[s].join(' ').slice(0,160)); console.log('  ',ex.slice(0,60).join(' '));
  const s=SOUNDS.find(x=>x.id===id)!;const root=id.startsWith('th')?'lp3':'lp4';const by:any={};
  for(const v of readdirSync(root)){if(!existsSync(`${root}/${v}/${id}`))continue;for(const f of readdirSync(`${root}/${v}/${id}`)){const [w,m]=f.replace('.lp','').split('~');const fr=kept(`${root}/${v}/${id}/${f}`,N);const b=al.map((x:string)=>[x,Math.max(...phraseWith(s,w!,[x]).map(p=>S(fr,p)))]).sort((a:any,b:any)=>b[1]-a[1])[0][0];const q=by[m||'right']??=new Map();q.set(b,(q.get(b)??0)+1);}}
  for(const m in by)console.log('  synth',m,show(by[m]));
}
