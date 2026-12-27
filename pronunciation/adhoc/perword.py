from th import *
AW=['ɔː','ɔ','oː','ɔːɹ','oːɹ']; EE=['iː','i']; I=['ɪ','e','ɛ']; ED=['','ᵻ d','ɪ d','ə d','ɛ d','ɪ t','ə t','ɛ t','ᵻ t']
S={'er-work':(['ɜː','ɜ','ɚ','əː1','ə'],AW,['ɛ','e','ɑː','ɑ','ɑːɹ','æ','a'],-1.63),'ch-chair':(['tʃ','t ʃ','tɕ','tʃʰ'],['ʃ','s'],['t','ts','t s'],0),'ed-t':(['t','d'],ED,[],0),'ed-d':(['t','d'],ED,[],0),'h-start':(['h','x','ç'],[''],[],0),'no-h':([''],['h','x','ç'],[],-1.65),'short-i':(I,EE,[],-.15),'long-ee':(EE,I,[],0),'short-u':(['ʊ','ə','ɔ','o','ʌ'],['uː','u','ʉ','y','yː'],[],-.75),'s-end':(['s','z'],[''],[],-.5),'th-think':(['θ'],['s','z','t','tʃ','d'],['f','v'],0),'th-this':(['ð','θ'],['z','s','d','t'],['v','f'],0)}
for s,(a,b,n,lim) in S.items():
  d=collections.defaultdict(lambda:[0,0,0,0,0])
  for r in R:
    if r['sound']!=s: continue
    x,f=m(r,a,b); sc=r['scores']; top=max(sc[q][0] for q in a+b if q in sc); nn=max([sc[q][0] for q in n if q in sc] or [-1e9]); ok=f>=-4 and top>=nn; k=d[r['word']]
    if r['said']=='': k[1]+=1; k[0]+=ok and x<lim; k[4]+=not ok
    elif not(r['said'] in('e','ʌ','f','v') and s!='long-ee') and not (s=='er-work' and r['said']!='ɔː') and not (s=='ch-chair' and r['said']=='t'): k[3]+=1; k[2]+=ok and x>=lim
  print(s,'  '.join(f"{w} {v[0]}/{v[1]}(-{v[4]}) miss {v[2]}/{v[3]}" for w,v in d.items()))
