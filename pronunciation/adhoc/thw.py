from th import *
for sound,opts in (('th-think',{'A':(['θ'],['f','s','z','t','tʃ','d','v']),'B':(['θ','f'],['s','z','t','tʃ','d'])}),('th-this',{'A':(['ð'],['z','s','d','v','t','f']),'B':(['ð','v'],['z','s','d','t'])})):
  for n,(a,b) in opts.items():
    for key in('word','voice'):
      d=collections.defaultdict(lambda:[0,0,0,0])
      for r in R:
        if r['sound']!=sound: continue
        x,_=m(r,a,b); k=d[r[key]]
        if r['said']=='' : k[0]+=x<0;k[1]+=1
        elif r['said']!='f' and r['said']!='v': k[2]+=x>0;k[3]+=1
      print(sound,n,key,' '.join(f"{w}:{v[0]}/{v[1]}|miss {v[2]}/{v[3]}" for w,v in sorted(d.items(),key=lambda t:-t[1][0])))
  print([ (r['voice'],r['word'],r['text']) for r in R if r['sound']==sound and r['said']=='' and m(r,*opts['A'])[0]<0][:40])
