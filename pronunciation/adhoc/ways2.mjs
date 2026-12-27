import fs from 'node:fs';
const R='REPO/'; const {ctcScore,ctcDecode}=await import(R+'src/ctc.ts'); const {kept}=await import(R+'scripts/sounds/kept.ts'); const {separation}=await import(R+'scripts/sounds/stats.ts');
const vocab=JSON.parse(fs.readFileSync('../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json')); const inv=Object.fromEntries(Object.entries(vocab).map(([a,b])=>[b,a]));
const bad=new Set(JSON.parse(fs.readFileSync('checks.json')).faults.map(f=>f.voice+f.word));
const voices=fs.readdirSync('lp/alone');
const S={
'əʊ/ɔː':{pairs:'b,t boat bought;k,t coat caught',A:[['oʊ','əʊ'],['oʊ','əʊ','ɐ ʊ','əɨ'],['oʊ','əʊ','ɐ ʊ','əɨ','o']],B:[['ɔː','ɔ','oː','o','ɔːɹ','oːɹ'],['ɔː','ɔ','oː','ɔːɹ','oːɹ']],w:['oʊ','ɔː']},
'θ-/s-':{pairs:'=,ɪ,ŋ,k think sink;=,ɪ,k thick sick;=,æ,ŋ,k thank sank',A:[['θ'],['θ','f'],['θ','f','t','ð'],['θ','f','t','ð','h']],B:[['s'],['s','z']],w:['θ','s']},
'-θ/-s':{pairs:'m,aʊ,= mouth mouse;p,ɑː,= path pass;w,ɜː,= worth worse',A:[['θ'],['θ','f'],['θ','f','t','ð'],['θ','f','t','ð','v']],B:[['s'],['s','z']],w:['θ','s']},
'ð/z':{pairs:'=,ɛ,n then zen;b,ɹ,iː,= breathe breeze',A:[['ð'],['ð','d'],['ð','d','v','θ']],B:[['z'],['z','s']],w:['ð','z']},
'ð/d':{pairs:'=,eɪ they day;=,ɛɹ there dare',A:[['ð'],['ð','v','z']],B:[['d']],w:['ð','d']},
'h/':{pairs:'=,iː,t heat eat;=,oʊ,l,d hold old;=,ɑː,t heart art;=,aɪ high eye;=,æ,n,d hand and;=,ɪ,l hill ill;=,ɪɹ hear ear',A:[['h'],['h','x','ç'],['h','x','ç','k','p','f']],B:[[''],['','ʔ'],['','ʔ','j','w']],w:['h','']},
'ŋ/n':{pairs:'θ,ɪ,= thing thin;s,ɪ,= sing sin;w,ɪ,= wing win',A:[['ŋ'],['ŋ','ŋ ɡ','ŋ k'],['ŋ','ŋ ɡ','ŋ k','m']],B:[['n'],['n','n d']],w:['ŋ','n']},
'tʃ-/ʃ-':{pairs:'=,ɪ,p chip ship;=,iː,p cheap sheep',A:[['tʃ'],['tʃ','t ʃ','tɕ','tʃʰ'],['tʃ','t ʃ','tɕ','tʃʰ','dʒ','t']],B:[['ʃ'],['ʃ','s','ɕ']],w:['tʃ','ʃ']},
'-tʃ/-ʃ':{pairs:'w,ɔ,= watch wash;k,æ,= catch cash',A:[['tʃ'],['tʃ','t ʃ','tɕ','tʃʰ'],['tʃ','t ʃ','tɕ','tʃʰ','dʒ','t','k']],B:[['ʃ'],['ʃ','s','ɕ']],w:['tʃ','ʃ']},
'-t ed/':{pairs:'w,ɜː,k,= worked work;l,aɪ,k,= liked like;l,ʊ,k,= looked look',A:[['t'],['t','d'],['t','d','θ']],B:[['']],w:['t','']},
'-d ed/':{pairs:'p,l,eɪ,= played play;s,t,eɪ,= stayed stay;l,ɪ,v,= lived live',A:[['d'],['t','d'],['t','d','θ','ð']],B:[['']],w:['d','']},
'-s/':{pairs:'b,ʊ,k,= books book;w,iː,k,= weeks week;ɑː,s,k,= asks ask',A:[['s'],['s','z'],['s','z','θ']],B:[['']],w:['s','']},
'-z/-s':{pairs:'aɪ,= eyes ice;p,l,eɪ,= plays place',A:[['z']],B:[['s']],w:['z','s']},
'-g/-k':{pairs:'b,æ,= bag back',A:[['ɡ']],B:[['k']],w:['?','?']},
};
const wk=JSON.parse(fs.readFileSync('real/wiktionary.json'));
const cache=new Map(); const fr=f=>{ if(!cache.has(f)) cache.set(f,kept(f,392)); return cache.get(f); };
const sc=(f,seqs)=>Math.max(...seqs.map(s=>ctcScore(f,s.map(x=>vocab[x]),0)));
for(const [n,s] of Object.entries(S)){ console.log('##',n); const P=s.pairs.split(';').map(p=>{const [c,a,b]=p.split(' ');return {c:c.split(','),a,b};});
 // what the model writes there
 for(const side of [0,1]){ const c={}; for(const v of voices) for(const p of P){ const w=[p.a,p.b][side]; const f=`lp/alone/${v}/1.0/${w}.lp`; if(bad.has(v+w)||!fs.existsSync(f)) continue; const d=ctcDecode(fr(f),0).map(i=>inv[i]); const m=d.filter(x=>(P[0].c.includes('=')||/[iɪeɛæaʌɒɔɑʊuɜəɐoyøœɚʉɨᵻ]/.test(x))).join(''); c[m]=(c[m]??0)+1;} console.log(side?'  second':'  first ',Object.entries(c).sort((x,y)=>y[1]-x[1]).slice(0,14).map(x=>x.join(' ')).join(', ')); }
 for(const A of s.A) for(const B of s.B){ const put=(c,X)=>X.map(x=>{const h=c.includes('=')?c.flatMap(y=>y==='='?x.split(' ').filter(Boolean):[y]):[c[0],...x.split(' '),...c.slice(1)];return h;}); const mm=[[],[]];
  for(const v of voices) for(const p of P) for(const i of [0,1]){ const w=[p.a,p.b][i]; const f=`lp/alone/${v}/1.0/${w}.lp`; if(bad.has(v+w)||!fs.existsSync(f)) continue; mm[i].push(sc(fr(f),put(p.c,A))-sc(fr(f),put(p.c,B))); }
  const rr=[[],[]]; for(const t of wk){ const i=s.w.indexOf(t.sound); if(i<0||t.other!==s.w[1-i]) continue; const f=`lpr/${t.file.replace('.wav','.lp')}`; if(!fs.existsSync(f)) continue; const seq=X=>X.map(x=>{const r=[...t.right[0]]; r.splice(t.at,1,...x.split(' ').filter(Boolean)); return r;}); rr[i].push(sc(fr(f),seq(A))-sc(fr(f),seq(B))); }
  const med=x=>x.sort((a,b)=>a-b)[x.length>>1]?.toFixed(1); console.log(`  ${A.join(' ')} | ${B.join(' ')}`.padEnd(48),'synthetic',separation(...mm).toFixed(2),med(mm[0]),med(mm[1]),' real',separation(...rr).toFixed(2),med(rr[0]),med(rr[1])); } }
