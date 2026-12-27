// the app's own lists and limits, end to end, over all twelve sounds: how often a speaker without a difficulty hears something
import { readFileSync } from 'node:fs';
import { CHECKED, checkedWords, soundsFor } from 'REPO/src/check/sounds.ts';
import { remarkOn, UNSURE } from 'REPO/src/app/check/say.ts';
import { chooseBySound } from 'REPO/src/ctc.ts';
import { kept } from 'REPO/scripts/sounds/kept.ts';
import { existsSync, readdirSync } from 'node:fs';
import { random } from 'REPO/scripts/sounds/sound.ts';
const V=JSON.parse(readFileSync('../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json','utf8')),N=Object.keys(V).length;
const MIST:any={'short-i':['iː'],'long-ee':['ɪ','e'],'short-u':['uː'],'er-work':['ɔː'],'th-think':['s','t'],'th-this':['z','d','t'],'h-start':['none'],'no-h':['h'],'ed-t':['none','ɪd'],'ed-d':['none','ɪd'],'s-end':['none'],'ch-chair':['ʃ','s']};
const pick=<X>(xs:X[],r:()=>number)=>xs[Math.floor(r()*xs.length)]!;
for (const s of CHECKED) { const words=checkedWords(s), get:Record<string,any>={}; const vs=readdirSync('lp3').filter(v=>existsSync(`lp3/${v}/${s.id}`));
  for(const v of vs) for(const w of words) for(const m of ['',...MIST[s.id]]) { const f=`lp3/${v}/${s.id}/${w}~${m}.lp`; if(!existsSync(f)) continue; const [a,b,c]=soundsFor(w), h=chooseBySound(kept(f,N),[{text:'',sounds:a},{text:'',sounds:b}],V,0,c); get[`${v}/${w}/${m}`]={word:w,margin:h.margin,clear:h.heard!==null}; }
  const ok=vs.filter(v=>words.every(w=>get[`${v}/${w}/`])), row:string[]=[]; for (const rate of [0,.1,.5,.8]) { let p=0,u=0,n=0; for(const v of ok) for(let l=0;l<60;l++){ const r=random(`${s.id}${v}${rate}${l}`), t:any[]=[], mm=pick<string>(MIST[s.id],r); let a=false,b=false; for(let i=0;i<20;i++){ const w=pick(words,r); t.push({...(get[`${v}/${w}/${r()<rate?mm:''}`]??get[`${v}/${w}/`]),at:i+1}); if(i%4===3){ const x=remarkOn({forgotAt:0,lists:[{id:s.id,set:1,tries:t}]},t.slice(-4)); if(x&&x.text===UNSURE)b=true; else if(x)a=true; } } n++; p+=+a; u+=+(b||a);} row.push(`${rate}: named ${(100*p/n).toFixed(1)}% any ${(100*u/n).toFixed(1)}%`); }
  console.log(s.id,ok.length,'voices |',row.join(' | ')); }
