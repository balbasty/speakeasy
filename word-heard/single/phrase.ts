// The words that are said in “Say … again.” and now have a second comparison: saved outputs of good words, and of the mistakes made on purpose
import { readdirSync, existsSync, writeFileSync } from 'node:fs'; import { V, read, free, textOf, trie, scoreAll } from '/tmp/claude-0/s/483668363621/scratchpad/heard/rank.ts';
const R='/home/user/speakeasy-single/', S='/tmp/claude-0/s/483668363621/scratchpad/sounds/'; const { askedOf }=await import(R+'src/app/check/asked.ts') as any, { soundsFor, limitedIn }=await import(R+'src/check/sounds.ts') as any, { general }=await import(R+'src/app/general/content.ts') as any, { isAgain }=await import(R+'src/app/general/types.ts') as any;
const dirs=[...['lp3','lp4'].flatMap(d=>readdirSync(S+d).map(v=>`${S}${d}/${v}`)),...['lpc','lpc4'].flatMap(d=>['echo','noise'].flatMap(c=>readdirSync(`${S}${d}/${c}`).map(v=>`${S}${d}/${c}/${v}/${c}`)))];
for(const w of Object.keys(general.words)){ if(!isAgain(general,w))continue; const a=askedOf(w), old=limitedIn(w)?soundsFor(w):null; if(a.slips.length<2&&a.level!=='weak')continue;
 const run=(ws:any,fr:any)=>{const fi=free(fr),sc=scoreAll(fr,trie([ws[0],ws[1],ws[2],[textOf(fi)]]),4),n=ws[0][0].split(' ').length,win=Math.max(sc[0]!,sc[1]!);return {clear:(win-sc[3]!)/n>=-4&&!(ws[2].length&&sc[2]!>win),m:sc[0]!-sc[1]!};};
 const cnt:any={good:[0,0,0,0],bad:[0,0,0,0],goodOld:[0,0,0],badOld:[0,0,0]};
 for(const d of dirs)for(const snd of readdirSync(d))for(const f of readdirSync(`${d}/${snd}`)){ if(!f.startsWith(w+'~'))continue; const good=f===w+'~.lp', fr=read(`${d}/${snd}/${f}`), x=run(a.sounds,fr);
   let extra=false; if(x.clear&&x.m<0){ // which slip
     const fi=free(fr),lists=a.slips.map((s:any)=>[...s.ways]),sc=scoreAll(fr,trie(lists),lists.length); const i=sc.indexOf(Math.max(...sc)); extra=i>0; cnt[good?'good':'bad'][x.m<=a.slips[i].strong?(extra?3:1):2]++; } else cnt[good?'good':'bad'][x.clear&&x.m>a.sure?0:2]++;
   if(old){const y=run(old,fr),st=limitedIn(w).strong; cnt[good?'goodOld':'badOld'][!y.clear?2:y.m<=st?1:y.m>a.sure?0:2]++;} }
 console.log(w,a.level,a.slips.map((s:any)=>(s.sound?.id??s.swap.swap)+s.strong+s.level[0]).join(' '),'good ok/named/unsure/byextra',cnt.good.join('/'),'before',cnt.goodOld.join('/'),' mistakes',cnt.bad.join('/'),'before',cnt.badOld.join('/'),'ways',a.sounds.map((x:any)=>x.length).join('+')); }
