// "Say ... again.": which of these was it? [the word right | each mistake | says nothing | other words]. On the kept outputs, no model runs.
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'; import { limitedIn } from 'REPO/src/check/sounds.ts'; import { phraseWays, phraseWith } from 'REPO/src/sounds/words.ts'; import { waysOf } from 'REPO/src/sounds/notation.ts'; import { read, V, trie, scoreAll, free, add, N } from './rank.ts'; import { ctcScore } from 'REPO/src/ctc.ts';
const S='SCRATCH/sounds/', part=+process.argv[2]!; const rows:any[]=[];
export const ALT:Record<string,Record<string,string[]>>={'short-i':{'iː':['iː','i']},'long-ee':{'ɪ':['ɪ','e','ɛ']},'short-u':{'uː':['uː','u','ʉ','y','yː']},'er-work':{'ɔː':['ɔː','ɔ','oː','ɔːɹ','oːɹ']},'h-start':{none:['']},'no-h':{h:['h','x','ç']},'s-end':{none:['']},'ed-t':{none:[''],'ɪd':['ᵻ d','ɪ d','ə d','ɛ d','ɪ t','ə t','ɛ t','ᵻ t']},'ed-d':{none:[''],'ɪd':['ᵻ d','ɪ d','ə d','ɛ d','ɪ t','ə t','ɛ t','ᵻ t']},'a-hat':{e:['ɛ','e'],'ɑː':['ɑː','ɑ','ɔ'],'ʌ':['ʌ','ɐ']},'u-cup':{'uː':['uː','u','ʉ','y','yː'],e:['ɛ'],'æ':['æ']},'o-boat':{'ɔː':['ɔː','ɔ','oː','ɔːɹ','oːɹ','o']},'th-think':{t:['t','tʃ','d'],s:['s','z']},'th-this':{d:['d','t'],z:['z','s']},'ch-chair':{s:['s'],'ʃ':['ʃ']}};
const g=JSON.parse(readFileSync('REPO/content/general.json','utf8')).words, common=JSON.parse(readFileSync('common.json','utf8'));
const uw=(s:string)=>{const x=s.replace(/ˈ/g,'').split(' '); return waysOf(x.map((y,i)=>i===0?'_'+y:y).join(' '),'zz','zz')&&x;};
// usual ways for a whole word: waysOf leaves the unmarked sounds as usual, so mark nothing by using a dummy
const usual=(s:string)=>waysOf(s.replace(/ˈ/g,'')+' _#','#','zz')[0].map(x=>x.replace(/ ?#$/,''));
const wide:[string,string][]=[]; const seen=new Set<string>(); for(const [w,s] of [...Object.entries(g).map(([w,x]:any)=>[w,x.sounds.replace(/ˈ/g,'')]),...Object.entries(common)] as [string,string][]) if(!seen.has(s)){seen.add(s);wide.push([w,s]);}
const wideTrie=trie(wide.map(([,s])=>usual(s).map(x=>`s eɪ ${x}`)));
const PRE='s eɪ', SUF=['ɐ ɡ ɛ n','ɐ ɡ eɪ n','ə ɡ ɛ n','ə ɡ eɪ n'].map(s=>s.split(' ').map(x=>V[x]!));
// score of prefix words followed by the suffix, by joining forward and backward passes
function wideScores(fr:any){ const T=fr.count,D=fr.data,Z=N; const G=SUF.map(suf=>{ // G[u]: the suffix, starting exactly at u
   const path=suf.flatMap((s,i)=>i?[0,s]:[s]).concat(0),P=path.length; let next=new Float64Array(P).fill(-Infinity); const out=new Float64Array(T+1).fill(-Infinity);
   for(let t=T-1;t>=0;t--){const now=new Float64Array(P); for(let j=0;j<P;j++){ const e=D[t*Z+path[j]!]!; let v=t===T-1?(j>=P-2?0:-Infinity):next[j]!; if(t<T-1){ if(j+1<P)v=add(v,next[j+1]!); if(path[j]!==0&&j+2<P&&path[j+2]!==path[j])v=add(v,next[j+2]!); } now[j]=v+e; } out[t]=now[0]!; next=now; } return out; });
  const score=new Float64Array(wide.length).fill(-1e9); const rb=new Float64Array(T),rn=new Float64Array(T).fill(-Infinity);let s=0;for(let t=0;t<T;t++){s+=D[t*Z];rb[t]=s;}
  const walk=(node:any,pb:Float64Array,pn:Float64Array,first:boolean)=>{for(const k of node.kids.values()){const b=new Float64Array(T),q=new Float64Array(T);let lb=-Infinity,ln=-Infinity;const same=k.sym===node.sym;
     for(let t=0;t<T;t++){const e=D[t*Z+k.sym],z=D[t*Z];const from=t===0?(first?0:-Infinity):same?pb[t-1]!:add(pb[t-1]!,pn[t-1]!);const nn=add(ln,from)+e,nb=add(lb,ln)+z;q[t]=ln=nn;b[t]=lb=nb;}
     if(k.words.length)SUF.forEach((suf,i)=>{let tot=-Infinity;const eq=suf[0]===k.sym;for(let t=0;t<T-1;t++)tot=add(tot,(eq?b[t]!:add(b[t]!,q[t]!))+G[i]![t+1]!);for(const w of k.words)if(tot>score[w]!)score[w]=tot;}); walk(k,b,q,false);}}; walk(wideTrie,rb,rn,true); return score; }
const cache=new Map<string,any>(); let i=0; const t0=Date.now(); let wt=0,wn=0;
for(const [root,cond] of [['lp3','clean'],['lp4','clean'],['lpc/echo','echo'],['lpc/noise','noise'],['lpc4/echo','echo'],['lpc4/noise','noise']] as const) for(const v of readdirSync(S+root)){ const base=cond==='clean'?`${S}${root}/${v}`:`${S}${root}/${v}/${cond}`; if(!existsSync(base))continue;
 for(const id of readdirSync(base)) for(const f of readdirSync(`${base}/${id}`)){ const [w,m]=f.slice(0,-3).split('~') as [string,string], s=limitedIn(w); if(!s||s.id!==id)continue; if(cond!=='clean'&&m)continue; if(i++%2!==part)continue;
  let c=cache.get(w); if(!c){ const p=phraseWays(s,w), alts=Object.entries(ALT[id]!); const L=[p.right,p.wrong,p.neither,...alts.map(([,x])=>phraseWith(s,w,x))]; cache.set(w,c={L,names:alts.map(x=>x[0]),t:trie(L)}); }
  const fr=read(`${base}/${id}/${f}`), sc=scoreAll(fr,c.t,c.L.length), fs=free(fr), fsc=ctcScore(fr as any,fs,0); const top=Math.max(sc[0]!,sc[1]!);
  const r:any={v,id,w,m,cond,right:+(sc[0]!-fsc).toFixed(2),wrong:+(sc[1]!-fsc).toFixed(2),neither:c.L[2].length?+(sc[2]!-fsc).toFixed(2):null,fit:+Math.min(0,(top-fsc)/(5+w.length)).toFixed(2),alts:Object.fromEntries(c.names.map((n:string,k:number)=>[n,+(sc[3+k]!-fsc).toFixed(2)]))};
  if((i>>1)%4===0){ const t=performance.now(), ws=wideScores(fr); wt+=performance.now()-t; wn++; const o=[...ws.keys()].sort((a,b)=>ws[b]!-ws[a]!).slice(0,8); r.wide=o.map(k=>[wide[k]![0],+(ws[k]!-fsc).toFixed(2)]); }
  rows.push(r); } }
writeFileSync(`phr-${part}.json`,JSON.stringify(rows)); console.log(rows.length,(Date.now()-t0)/1000,'wide ms',wt/wn);
