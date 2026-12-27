import fs from 'node:fs';
const R='REPO/'; const {ctcScore,ctcDecode}=await import(R+'src/ctc.ts'); const {kept}=await import(R+'scripts/sounds/kept.ts'); const {separation}=await import(R+'scripts/sounds/stats.ts');
const vocab=JSON.parse(fs.readFileSync('../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json')); const inv=Object.fromEntries(Object.entries(vocab).map(([a,b])=>[b,a]));
const bad=new Set(JSON.parse(fs.readFileSync('checks.json')).faults.map(f=>f.voice+f.word));
const voices=fs.readdirSync('lp/alone');
const S={ 'ɪ/iː':{pairs:'s,t sit seat;ʃ,p ship sheep;b,t bit beat;f,t fit feet;l,v live leave;tʃ,p chip cheap',A:[['ɪ'],['ɪ','e'],['ɪ','e','ɛ'],['ɪ','ᵻ'],['ɪ','e','ᵻ','ə']],B:[['iː','i'],['iː'],['iː','i','iː1']],w:['ɪ','iː']},
'ʊ/uː':{pairs:'f,l full fool;p,l pull pool;l,k look Luke',A:[['ʊ'],['ʊ','ə'],['ʊ','ə','ɔ','o'],['ʊ','ə','ɔ','o','ʌ'],['ʊ','ə','ɔ','o','oʊ']],B:[['uː','u'],['uː'],['uː','u','ʉ','y','yː'],['uː','u','ʉ','y','yː','iː']],w:['ʊ','uː']},
'æ/ʌ':{pairs:'h,t hat hut;k,t cat cut;k,p cap cup;m,tʃ match much;f,n fan fun',A:[['æ','a'],['æ'],['æ','ɛ'],['æ','a','ɛ']],B:[['ʌ','ɐ'],['ʌ','ɐ','a'],['ʌ','ɐ','ɑ','ɑː'],['ʌ','ɐ','a','ɑ','ɑː'],['ʌ','ɐ','a','ɑ','ɑː','ə']],w:['æ','ʌ']},
'æ/e':{pairs:'b,d bad bed;m,n man men;h,d had head',A:[['æ','a'],['æ'],['a']],B:[['ɛ','e'],['ɛ'],['ɛ','e','ɪ']],w:['æ','ɛ']},
'əʊ/ɔː':{pairs:'b,t boat bought;k,t coat caught',A:[['oʊ','əʊ','o'],['oʊ','əʊ'],['oʊ','əʊ','o','ɐ ʊ','əɨ']],B:[['ɔː','ɔ','oː','ɑː'],['ɔː','ɔ','oː'],['ɔː','ɔ','oː','ɔːɹ','oːɹ'],['ɔː','ɔ','oː','ɑː','ɔːɹ','oːɹ','ʊ']],w:['oʊ','ɔː']},
'ɜː/ɔː':{pairs:'w,k work walk;b,d bird bored;ʃ,t shirt short;f,s,t first forced',A:[['ɜː','ɜ','ɚ','əː1'],['ɜː','ɜ','ɚ','əː1','ə','ɛ'],['ɜː','ɜ','ɚ','əː1','ə','ɛ','œ','ø','ʊ','ɐ']],B:[['ɔː','ɔ','oː','ɑː'],['ɔː','ɔ','oː','ɔːɹ','oːɹ'],['ɔː','ɔ','oː','ɔːɹ','oːɹ','ɑː','oʊ']],w:['ɜː','ɔː']},
};
const wk=JSON.parse(fs.readFileSync('real/wiktionary.json'));
const cache=new Map(); const fr=f=>{ if(!cache.has(f)) cache.set(f,kept(f,392)); return cache.get(f); };
const sc=(f,seqs)=>Math.max(...seqs.map(s=>ctcScore(f,s.map(x=>vocab[x]),0)));
for(const [n,s] of Object.entries(S)){ console.log('##',n); const P=s.pairs.split(';').map(p=>{const [c,a,b]=p.split(' ');return {c:c.split(','),a,b};});
 // what the model writes there
 for(const side of [0,1]){ const c={}; for(const v of voices) for(const p of P){ const w=[p.a,p.b][side]; const f=`lp/alone/${v}/1.0/${w}.lp`; if(bad.has(v+w)||!fs.existsSync(f)) continue; const d=ctcDecode(fr(f),0).map(i=>inv[i]); const m=d.filter(x=>/[iɪeɛæaʌɒɔɑʊuɜəɐoyøœɚʉɨᵻ]/.test(x)).join(''); c[m]=(c[m]??0)+1;} console.log(side?'  second':'  first ',Object.entries(c).sort((x,y)=>y[1]-x[1]).slice(0,14).map(x=>x.join(' ')).join(', ')); }
 for(const A of s.A) for(const B of s.B){ const put=(c,X)=>X.map(x=>[c[0],...x.split(' '),...c.slice(1)]); const mm=[[],[]];
  for(const v of voices) for(const p of P) for(const i of [0,1]){ const w=[p.a,p.b][i]; const f=`lp/alone/${v}/1.0/${w}.lp`; if(bad.has(v+w)||!fs.existsSync(f)) continue; mm[i].push(sc(fr(f),put(p.c,A))-sc(fr(f),put(p.c,B))); }
  const rr=[[],[]]; for(const t of wk){ const i=s.w.indexOf(t.sound); if(i<0||t.other!==s.w[1-i]) continue; const f=`lpr/${t.file.replace('.wav','.lp')}`; if(!fs.existsSync(f)) continue; const seq=X=>X.map(x=>{const r=[...t.right[0]]; r.splice(t.at,1,...x.split(' ')); return r;}); rr[i].push(sc(fr(f),seq(A))-sc(fr(f),seq(B))); }
  const med=x=>x.sort((a,b)=>a-b)[x.length>>1]?.toFixed(1); console.log(`  ${A.join(' ')} | ${B.join(' ')}`.padEnd(48),'synthetic',separation(...mm).toFixed(2),med(mm[0]),med(mm[1]),' real',separation(...rr).toFixed(2),med(rr[0]),med(rr[1])); } }
