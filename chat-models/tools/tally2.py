import json,sys,re,collections,os
sys.path.insert(0,'src'); from tests2 import I,C; from check import reject,tidy
n=sys.argv[1]; key=json.load(open(f'out/key{n}.json')); S={}
for l in open(f'out/score{n}a.txt'):
    it,s=l.split(); 
    ks=[k for k in key if k.rsplit('.',1)[0]==it]; assert len(ks)==len(s),(it,len(ks),len(s))
    for i,c in enumerate(s): S[(it,key[f'{it}.{"abcdefghij"[i]}'])]=int(c)
off={'J1.2','J1.3','J2.1','J2.2','J2.3','J3.2','J3.4','J4.2','J4.4'}
names=sorted({k[1] for k in S})
def show(t,f):
    print(t)
    for m in names:
        v=[s for (it,k),s in S.items() if k==m and f(it)]
        if v: print(f'  {m:9} n={len(v):2} good={v.count(2)/len(v):.0%} flawed={v.count(1)/len(v):.0%} bad={v.count(0)/len(v):.0%} mean={sum(v)/len(v):.2f}')
show('ALL',lambda i:1); show('Interactive, in facts',lambda i:i[0]=='J' and i not in off); show('Interactive, off facts',lambda i:i in off); show('Conversation',lambda i:i[0]=='K')
json.dump({f'{a}|{b}':s for (a,b),s in S.items()},open(f'out/S{n}.json','w'))
