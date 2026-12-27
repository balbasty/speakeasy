from tune2 import *
D=['dʒ','d ʒ','dʑ']
for name,l in {'+ch':(D,['ʒ','ʃ','ʑ','tʃ','tɕ'],[]),'+ch+z+j':(D,['ʒ','ʃ','ʑ','z','j','tʃ','tɕ'],[]),}.items():
  C.clear(); C['j-job']={name:l}; show(0,None,(0,-.5,-1,-1.5,-2,-2.5,-3))
s,n=items('a-hat',0); A=(['æ','a','aː'],['ʌ','ɐ','ɑː','ɑ','ɔ','ɛ','e'],[])
print([(x['v'],x['w'],round(flag(x,*A,0)[1],1),max(x['s'],key=lambda k:x['s'][k][0])) for x in s if x['m']=='' and x['ch']=='clean' and flag(x,*A,0)[0] and flag(x,*A,0)[1]<0])
