import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { CHECKED, checkedWords, soundsFor } from 'REPO/src/check/sounds.ts';
import { SOUNDS, phraseWays } from 'REPO/src/sounds/words.ts';
import { inPhrase } from 'REPO/src/sounds/notation.ts';
import { chooseBySound, ctcDecode, ctcScore } from 'REPO/src/ctc.ts';
import { kept } from 'REPO/scripts/sounds/kept.ts';
const V=JSON.parse(readFileSync('../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json','utf8')),N=Object.keys(V).length, names=Object.fromEntries(Object.entries(V).map(([a,c])=>[c,a]));
const MIST:any={'short-i':['iː'],'long-ee':['ɪ','e'],'short-u':['uː'],'er-work':['ɔː'],'th-think':['s','t'],'th-this':['z','d','t'],'h-start':['none'],'no-h':['h'],'ed-t':['none','ɪd'],'ed-d':['none','ɪd'],'s-end':['none'],'ch-chair':['ʃ','s']};
const SND:any={'short-i':'ɪ','long-ee':'iː','short-u':'ʊ','er-work':'ɜː','th-think':'θ','th-this':'ð','h-start':'h','no-h':'','ed-t':'t','ed-d':'d','s-end':'s','ch-chair':'tʃ'};
const tests=JSON.parse(readFileSync('real/wiktionary.json','utf8')); const VOW=/^[iɪeɛæaʌɒɔɑʊuɜəɐo]/;
const byFile=new Map<string,any>(); for(const t of tests) if(!byFile.has(t.file)) byFile.set(t.file,t);
const nat=(id:string,s:any)=>{ const out:any[]=[], done=new Set(); const {right,wrong,neither}=inPhrase(`_${s.right||'x'}`,s.right,s.wrong); // the bare lists
  const list= id==='no-h' ? [...byFile.values()].filter(t=>VOW.test(t.right[0][0])).map(t=>({...t,at:0,ins:true})) : tests.filter((t:any)=>t.sound===SND[id]);
  for(const t of list){ const k=t.file+t.at; if(done.has(k)) continue; done.add(k); const last=t.at===t.right[0].length-1;
    if(id.startsWith('ed')&&!(last&&/ed$/.test(t.text))) continue; if(id==='s-end'&&!last) continue; if(id==='h-start'&&t.at!==0) continue;
    const f=`lpreal/${t.file.replace('.wav','.lp')}`; if(!existsSync(f)) continue; const fr=kept(f,N), dec=ctcDecode(fr,0); if(!dec.length) continue; const free=ctcScore(fr,dec,0);
    const b=(xs:string[])=>Math.max(-1e9,...xs.map(x=>{const y=x.split(' ').filter(Boolean); const seq=t.ins?[...y,...t.right[0]]:t.right[0].flatMap((z:string,i:number)=>i!==t.at?[z]:y); return ctcScore(fr,seq.map((q:string)=>V[q]),0);}));
    const R=id==='no-h'?['']:right, W=id==='no-h'?['h','x','ç']:wrong; const r=b(R),w=b(W),n=neither.length?b(neither):-1e9,top=Math.max(r,w);
    out.push({m:r-w,ok:(top-free)/t.right[0].length>=-4&&top>=n,t:`${t.text}[${dec.map(i=>names[i]).join(' ')}]`}); }
  return out; };
const rate=(xs:any[],T:number)=>`${xs.filter(x=>x.ok&&x.m<T).length}/${xs.length}`;
const M:any={'a-hat':['ʌ','ɑː','e'],'u-cup':['æ','ɒ','uː'],'o-boat':['ɔː','ɒ'],'j-job':['ʒ','tʃ']},Q:any={'a-hat':'æ','u-cup':'ʌ','o-boat':'əʊ','j-job':'dʒ'};
for(const id in M){ SND[id]=Q[id]; const s=SOUNDS.find(x=>x.id===id)!; const get=(m:string)=>{const o:any[]=[];for(const v of readdirSync('lp4'))for(const w of Object.keys(s.words)){const f=`lp4/${v}/${id}/${w}~${m}.lp`;if(!existsSync(f))continue;const p=phraseWays(s,w),h=chooseBySound(kept(f,N),[{text:'',sounds:p.right},{text:'',sounds:p.wrong}],V,0,p.neither);o.push({m:h.margin,ok:h.heard!==null,w});}return o;};
 const c=get(''),n=nat(id,s),wr=M[id].map((m:string)=>[m,get(m)]); console.log(id,'compares',s.right,'/',s.wrong); for(const T of [0,-1,-2,-3,-4,-5]) console.log(`  T ${T}: right ${rate(c,T)} native ${rate(n,T)} found ${wr.map(([m,x]:any)=>`${m} ${rate(x,T)}`).join(' ')}`); }
