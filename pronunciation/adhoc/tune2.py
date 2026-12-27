import json,sys,collections
from tune import b,flag,half,N
S=json.load(open('feats-synth.json'))
TV={'bf_emma','bm_daniel','aru_01','vctk_p225','cori_0'}
vs=sorted({x['v'] for x in S})
extra=[v for v in vs if v not in TV and v not in {'bf_isabella','bm_lewis','aru_06','vctk_p226','vctk_p232'}]
TV|=set(extra[::2])
LISTEN={'th-think':['month','health','north','something'],'th-this':['clothes']}
def items(i,part): # part 0 tune 1 test
  s=[x for x in S if x['id']==i and x['w'] not in LISTEN.get(i,[]) and (x['v'] in TV)==(part==0)]
  n=[x for x in N if x['id']==i and half(x['w'])==part]
  return s,n
AW=['ɔː','ɔ','oː','ɔːɹ','oːɹ']
C={
 'a-hat':{'old':(['æ'],['ʌ','ɐ'],[]),'a right':(['æ','a','aː'],['ʌ','ɐ'],[]),'+ar':(['æ','a','aː'],['ʌ','ɐ','ɑː','ɑ'],[]),'+ar+e':(['æ','a','aː'],['ʌ','ɐ','ɑː','ɑ','ɛ','e'],[]),'+ar+e+ɔ':(['æ','a','aː'],['ʌ','ɐ','ɑː','ɑ','ɔ','ɛ','e'],[])},
 'u-cup':{'old':(['ʌ','ɐ'],['æ'],[]),'a right':(['ʌ','ɐ','a','aː','ɑ','ɑː','ɔ'],['æ'],[]),'+oo':(['ʌ','ɐ','a','aː','ɑ','ɑː','ɔ'],['æ','uː','u','ʉ','y','yː'],[]),'+oo+e':(['ʌ','ɐ','a','aː','ɑ','ɑː','ɔ'],['æ','uː','u','ʉ','y','yː','ɛ'],[]),'a wrong':(['ʌ','ɐ'],['æ','a','uː','u','ʉ','y','yː'],[])},
 'o-boat':{'old':(['oʊ','əʊ','ɐ ʊ','əɨ'],AW+['o'],[]),'wide':(['oʊ','əʊ','ɐ ʊ','ə ʊ','ʌ ʊ','ɛ ʊ','əɨ','aʊ','ʌ','a','ə','ɛ'],AW+['o'],[]),'wide-o':(['oʊ','əʊ','ɐ ʊ','ə ʊ','ʌ ʊ','ɛ ʊ','əɨ','aʊ','o'],AW,[]),'wide,oː right':(['oʊ','əʊ','ɐ ʊ','ə ʊ','ʌ ʊ','ɛ ʊ','əɨ','aʊ','o','oː'],['ɔː','ɔ','ɔːɹ','oːɹ'],[]),'wide2':(['oʊ','əʊ','ɐ ʊ','ə ʊ','ʌ ʊ','ɛ ʊ','əɨ','aʊ'],AW+['o'],[])},
 'th-think':{'now':(['θ'],['s','z','t','tʃ','d'],['f','v'])},
 'th-this':{'now':(['ð','θ'],['z','s','d','t'],['v','f'])},
 'j-job':{'old':(['dʒ','d ʒ','tʃ'],['ʒ','ʃ'],[]),'+z':(['dʒ','d ʒ','dʑ'],['ʒ','ʃ','z','ʑ','j'],['tʃ','tɕ']),'strict':(['dʒ','d ʒ','dʑ'],['ʒ','ʑ'],[])},
}
def rate(xs,l,T):
  k=[flag(x,*l) if False else flag(x,l[0],l[1],l[2],T) for x in xs]; f=sum(o and m<=T for o,m in k); return f,len(k)
def show(part,which=None,Ts=(0,-.5,-1,-1.5,-2,-3,-4)):
  for i,cs in C.items():
    if which and i not in which: continue
    s,n=items(i,part)
    for name,l in cs.items():
      print(f'\n{i} [{name}]')
      for T in Ts:
        out=[f"right {'%d/%d'%rate([x for x in s if x['m']=='' and x['ch']==ch],l,T)}({ch})" for ch in('clean','echo','noise') if any(x['ch']==ch for x in s)]
        out+=['native %d/%d'%rate(n,l,T)]
        for m in sorted({x['m'] for x in s if x['m']}): out.append(f"{m} {'%d/%d'%rate([x for x in s if x['m']==m],l,T)}")
        print(f'  {T}: ',' '.join(out))
if __name__=='__main__': print(sorted(TV)); show(int(sys.argv[1]))
