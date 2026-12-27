import json,sys,re,collections,os
sys.path.insert(0,'src'); from tests import I,C; from check import reject,tidy
n=sys.argv[1]; key=json.load(open(f'out/key{n}.json')); S={}
for l in open(f'out/score{n}a.txt'):
    it,s=l.split(); 
    ks=[k for k in key if k.rsplit('.',1)[0]==it]; assert len(ks)==len(s),(it,len(ks),len(s))
    for i,c in enumerate(s): S[(it,key[f'{it}.{"abcdefghij"[i]}'])]=int(c)
off={'I1.4','I2.2','I2.3','I3.2','I3.4','I4.2','I5.1','I5.2','I5.4','I6.1','I6.2','I6.4','I7.2','I8.2','I8.4'}
names=sorted({k[1] for k in S})
def show(t,f):
    print(t)
    for m in names:
        v=[s for (it,k),s in S.items() if k==m and f(it)]
        if v: print(f'  {m:9} n={len(v):2} good={v.count(2)/len(v):.0%} flawed={v.count(1)/len(v):.0%} bad={v.count(0)/len(v):.0%} mean={sum(v)/len(v):.2f}')
show('ALL',lambda i:1); show('Interactive, in facts',lambda i:i[0]=='I' and i not in off); show('Interactive, off facts',lambda i:i in off); show('Conversation',lambda i:i[0]!='I'); show('first 20 items (lfm3)',lambda i:i[:2] in('I1','I2','I3','I4') or i=='I5.0')
json.dump({f'{a}|{b}':s for (a,b),s in S.items()},open(f'out/S{n}.json','w'))
