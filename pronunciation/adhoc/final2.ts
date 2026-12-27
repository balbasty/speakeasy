import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { CHECKED, checkedWords, soundsFor } from 'REPO/src/check/sounds.ts';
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
for(const s of CHECKED){ const words=checkedWords(s), get=(dir:(v:string)=>string,m:string)=>{const o:any[]=[]; for(const v of readdirSync('lp3')) for(const w of words){const f=`${dir(v)}/${s.id}/${w}~${m}.lp`; if(!existsSync(f))continue; const [a,b,c]=soundsFor(w),h=chooseBySound(kept(f,N),[{text:'',sounds:a},{text:'',sounds:b}],V,0,c); o.push({m:h.margin,ok:h.heard!==null,w,v});} return o;};
  const clean=get(v=>`lp3/${v}`,''), echo=get(v=>`lpc/echo/${v}/echo`,''), noise=get(v=>`lpc/noise/${v}/noise`,''), n=nat(s.id,s), wr=MIST[s.id].map((m:string)=>[m,get(v=>`lp3/${v}`,m)]);
  const T=(s as any).strong??({'th-think':-5.5,'th-this':-5} as any)[s.id];
  const perword=(xs:any[])=>{const w:any={};for(const x of xs){(w[x.w]??=[0,0]);w[x.w][1]++;if(x.ok&&x.m<=T)w[x.w][0]++;}return Object.entries(w).filter(([,v]:any)=>v[0]/v[1]>=.1).map(([k,v]:any)=>`${k} ${v[0]}/${v[1]}`).join(', ')};
  console.log(`${s.id} T ${T}: clean ${rate(clean,T+1e-6)} echo ${rate(echo,T+1e-6)} noise ${rate(noise,T+1e-6)} native ${rate(n,T+1e-6)} | missed ${wr.map(([m,x]:any)=>`${m} ${x.length-x.filter((y:any)=>y.ok&&y.m<=T).length}/${x.length}`).join(' ')} | words>=10%: ${perword([...clean,...echo,...noise])}`); }
