from tune2 import *
import math
D=['dʒ','d ʒ','dʑ']
F={'a-hat':((['æ','a','aː'],['ʌ','ɐ','ɑː','ɑ','ɔ','ɛ','e'],[]),-1.5),'u-cup':((['ʌ','ɐ','a','aː','ɑ','ɑː','ɔ'],['æ','ɛ','uː','u','ʉ','y','yː'],[]),-.5),
'o-boat':(C['o-boat']['wide'],-1),'th-think':(C['th-think']['now'],-3),'th-this':(C['th-this']['now'],-3),'j-job':((D,['ʒ','ʃ','ʑ','tʃ','tɕ'],[]),-1)}
if __name__=='__main__':
  for part in (0,1):
    print('TUNING' if part==0 else 'HELD BACK')
    for i,(l,T) in F.items():
      s,n=items(i,part)
      out=[f"{ch} {'%d/%d'%rate([x for x in s if x['m']=='' and x['ch']==ch],l,T)}" for ch in('clean','echo','noise')]
      out+=['native %d/%d'%rate(n,l,T)]+[f"named {m}: {'%d/%d'%rate([x for x in s if x['m']==m],l,T)}" for m in sorted({x['m'] for x in s if x['m']})]
      print(i,T,'; '.join(out),'voices',sorted({x['v'] for x in s}))
