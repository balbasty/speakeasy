import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { SOUNDS, phraseWith } from 'REPO/src/sounds/words.ts';
import { ctcDecode, ctcScore } from 'REPO/src/ctc.ts';
import { kept } from 'REPO/scripts/sounds/kept.ts';
const V=JSON.parse(readFileSync('../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json','utf8')),N=Object.keys(V).length;
const has=(l:string)=>l.split('|').filter(x=>x.split(' ').every(y=>y in V));
const VOWS=has('æ|a|aː|ʌ|ɐ|ɑː|ɑ|ɛ|e|ə|ɔ|ɔː|ɒ|ɒː|ʊ|ɪ|oʊ|əʊ|o|oː|ɔːɹ|oːɹ|ɜː|uː|u|ʉ|y|yː|œ|ø|øː|œː|aʊ|ɐ ʊ|ə ʊ|ɛ ʊ|ʌ ʊ|əɨ|ɵ|ɛː|eɪ|aɪ'),CON=has('θ|ð|f|v|s|z|t|d|ʃ|tʃ|dʒ|h|l|n|b|p|ɾ|ʒ|d ð|t θ|s̪|t̪|d̪'),J=has('dʒ|d ʒ|tʃ|t ʃ|dʑ|tɕ|ʒ|ʃ|z|s|j|d|t|ʑ|d z|t s|ɟ|ʝ|ɡ|ts|dz');
console.log(VOWS.join(' '),'/',CON.join(' '),'/',J.join('|'));
const SET:any={'a-hat':[VOWS,'æ'],'u-cup':[VOWS,'ʌ'],'o-boat':[VOWS,'oʊ'],'th-think':[CON,'θ'],'th-this':[CON,'ð'],'j-job':[J,'dʒ']};
const out:any[]=[];
const add=(o:any,fr:any,al:string[],ways:(x:string)=>string[])=>{const d=ctcDecode(fr,0);if(!d.length)return;o.free=ctcScore(fr,d,0);o.s={};for(const x of al){let b=[-1e9,1];for(const p of ways(x)){const y=p.split(' ').filter(Boolean),z=ctcScore(fr,y.map(q=>V[q]),0);if(z>b[0]!)b=[z,y.length];}o.s[x]=b.map(z=>+z.toFixed(2));}out.push(o);};
if(process.argv[2]==='native'){const tests=JSON.parse(readFileSync('real/wiktionary.json','utf8')),seen=new Set();
 for(const [id,[al,snd]] of Object.entries(SET) as any)for(const t of tests)for(const w of [t.right[0]])w.forEach((z:string,at:number)=>{if(z!==snd)return;if(id==='o-boat'&&t.sound!=='oʊ'&&0)return;const k=t.file+at+id;if(seen.has(k))return;seen.add(k);const f=`lpreal/${t.file.replace('.wav','.lp')}`;if(!existsSync(f))return;add({id,native:1,who:t.speaker,w:t.text,m:''},kept(f,N),al,x=>[...new Set(tests.filter((u:any)=>u.file===t.file).flatMap((u:any)=>u.right.map((r:string[])=>r.map((q,i)=>i===at?x:q).join(' ')))) as any]);});
}else for(const [id,[al]] of Object.entries(SET) as any){const s=SOUNDS.find(x=>x.id===id)!,th=id.startsWith('th');for(const [ch,root] of [['clean',th?'lp3':'lp4'],['echo',th?'lpc/echo':'lpc4/echo'],['noise',th?'lpc/noise':'lpc4/noise']])for(const v of existsSync(root)?readdirSync(root):[]){const dir=ch==='clean'?`${root}/${v}/${id}`:`${root}/${v}/${ch}/${id}`;if(!existsSync(dir))continue;for(const f of readdirSync(dir)){const [w,m]=f.replace('.lp','').split('~');add({id,v,ch,w,m},kept(`${dir}/${f}`,N),al,x=>phraseWith(s,w!,[x]));}}}
writeFileSync(`feats-${process.argv[2]}.json`,JSON.stringify(out));console.log(out.length);
