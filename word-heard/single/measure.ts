// Scores saved outputs of the model (no new runs) against every swap: the word said right, and another word said in its place.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { V, read, trie, scoreAll, free, textOf } from '/tmp/claude-0/s/483668363621/scratchpad/heard/rank.ts';
const R='/home/user/speakeasy-single/', S='/tmp/claude-0/s/483668363621/scratchpad/';
const { apartIn, swapsIn, swapped, LIMITS }=await import(R+'src/sounds/single.ts') as any;
const { swapsOf }=await import(R+'src/app/general/swaps.ts') as any;
const g=JSON.parse(readFileSync(R+'content/general.json','utf8')), again=new Set(g.sounds.flatMap((t:any)=>t.again??[]));
const clean=(x:string)=>x.replaceAll('ˈ','');
const B=JSON.parse(readFileSync(S+'heard/british.json','utf8'));
const SY=['tʃ','dʒ','iː','uː','ɔː','ɜː','ɑː','əʊ','eɪ','aɪ','aʊ','ɔɪ','ɪə','eə','ʊə','ɪ','i','e','æ','ʌ','ɒ','ʊ','ə','p','b','t','d','k','ɡ','f','v','θ','ð','s','z','ʃ','ʒ','h','m','n','ŋ','l','r','j','w'];
const sym=(ipa:string):string|null=>{let x=ipa.normalize('NFD').replace(/\([^)]*\)|[̯̩̃͡ː]*̩/g,'').replace(/[ˈˌ.\/\[\]‿͡]/g,'').replaceAll('ɹ','r').replaceAll('g','ɡ').replaceAll('ɛː','eə').replaceAll('ɛə','eə').replaceAll('ɛ','e').replaceAll('ɫ','l').replaceAll('ɚ','ə').replaceAll('oʊ','əʊ').replaceAll('a','æ').replaceAll('æɪ','aɪ').replaceAll('æʊ','aʊ').replaceAll('ɑɪ','aɪ').replaceAll('ɐ','ʌ').replaceAll('ʰ','');const o:string[]=[];while(x){const s=SY.find(s=>x.startsWith(s));if(!s)return null;o.push(s);x=x.slice(s.length);}return o.join(' ');};
type Tok={src:string,word:string,sounds:string,f:string,who:string};
const toks:Tok[]=[];
for(const v of readdirSync(S+'heard/lp-alone')) for(const f of readdirSync(`${S}heard/lp-alone/${v}`)){ const w=f.slice(0,-3); if(g.words[w]&&!(v==='aru_06')) toks.push({src:'syn',word:w,sounds:clean(g.words[w].sounds),f:`${S}heard/lp-alone/${v}/${f}`,who:v}); else if(g.words[w]) toks.push({src:'syn',word:w,sounds:clean(g.words[w].sounds),f:`${S}heard/lp-alone/${v}/${f}`,who:v}); }
let bad=0; const badw:string[]=[];
for(const [d,p] of [['real',S+'sounds/lpreal/wiktionary/'],['real',S+'heard/lp-british/']]) for(const f of readdirSync(p!)){ const b=B[f.slice(0,-3)]; if(!b)continue; const s=g.words[b.word]?clean(g.words[b.word].sounds):sym(b.ipa); if(!s){bad++;badw.push(b.ipa);continue} toks.push({src:d!,word:b.word,sounds:s,f:p+f,who:'r'}); }
console.log('tokens',toks.length,'unmapped',bad,badw.slice(0,20).join(' '));
const all=Object.keys(LIMITS), rev=(s:string)=>s.split('>').reverse().join('>');
const out:any[]=[]; const heads=Object.entries(g.words).filter(([w])=>1).map(([w,x]:any)=>({w,sounds:clean(x.sounds),swaps:swapsOf(g,w)}));
for(const k of toks){ const fr=read(k.f); if(!fr.count)continue; const fi=free(fr);
  // targets: the word itself with all generic swaps + its own; and words that turn into this one
  const T:{t:string,sounds:string,s:any,said:0|1,own:boolean}[]=[]; const seen=new Set<string>();
  const add=(t:string,sounds:string,s:any,said:0|1,own:boolean)=>{const key=sounds+s.swap+s.at+said;if(seen.has(key))return;seen.add(key);T.push({t,sounds,s,said,own});};
  const me=heads.find(h=>h.w===k.word); if(me)for(const s of me.swaps)add(k.word,k.sounds,s,0,true);
  for(const h of heads)for(const s of h.swaps)if(swapped(h.sounds,s)===k.sounds)add(h.w,h.sounds,s,1,true);
  for(const s of swapsIn(k.sounds,all.filter(x=>x!=='>h'||/^[aeiouæɑɒɔəɛɜɪʊʌ]/.test(k.sounds)).filter(x=>x[0]!=='>'||x==='>h')))add(k.word,k.sounds,s,0,false);
  // reversed: the learner was asked for the other sound
  for(const x of all){ const r=rev(x); if(!all.includes(r)||x[0]==='>'||x.endsWith('>'))continue; for(const s of swapsIn(k.sounds,[r])){ const target=swapped(k.sounds,s); add('~'+k.word,target,{swap:x,at:s.at,long:x.split('>')[0]!.split(' ').length},1,false);} }
  // endings, on any word: said without one when there is none, and when there should have been one
  { const x=k.sounds.split(' '), z=x.at(-1)!, no=/^(p|k|f|s|ʃ|tʃ|θ|t)$/.test(z), sib=/^(s|z|ʃ|ʒ|tʃ|dʒ)$/.test(z), e=[z==='t'||z==='d'?'ɪ d':no?'t':'d', sib?'ɪ z':no?'s':'z']; if(x.length>1&&!/^[ɪeæʌɒʊ]$/.test(z)) for(const q of e){ add(k.word,k.sounds,{swap:'>'+q,at:x.length,long:0},0,false); add('~'+k.word,k.sounds+' '+q,{swap:q+'>',at:x.length,long:q.split(' ').length},1,false); } }
  const lists:string[][]=[]; for(const t of T){const a=apartIn(t.sounds,t.s);lists.push(a.right,a.wrong,a.neither);} lists.push([fi.length?textOf(fi):'ə']);
  const sc=scoreAll(fr,trie(lists),lists.length), fs=sc[sc.length-1]!, L=fi.length;
  T.forEach((t,i)=>{ out.push({src:k.src,who:k.who,word:k.word,t:t.t,snd:t.sounds.split(' ').length,swap:t.s.swap,at:t.s.at,said:t.said,own:t.own,r:+(sc[i*3]!-fs).toFixed(2),x:+(sc[i*3+1]!-fs).toFixed(2),n:lists[i*3+2]!.length?+(sc[i*3+2]!-fs).toFixed(2):null,f:k.f.split('/').at(-1),text:textOf(fi)}); });
}
writeFileSync('rows.jsonl',out.map(o=>JSON.stringify(o)).join('\n')); console.log(out.length);
