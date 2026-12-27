# The limit above which the target word counts as understood: looked at on half the voices, reported on the other half.
import json
exec(open('phr2.py').read().split("print('target understood")[0])
V=sorted({r['v'] for r in R}); A=set(V[::2]); print('voices',len(V),'choice',sorted(A))
TR=[i for i in S if S[i]['strong'] is not None and not S[i].get('experimental')]
for name,ids_ in (('reliable',TR),('experimental',[i for i in ids if i not in TR])):
    for half,inA in (('choice',True),('report',False)):
        for up in (0,1,2,3):
            x=[r for r in R if r['id'] in ids_ and (r['v'] in A)==inA]; g=[ans(r,(0 if r['id']=='short-u' else up)) for r in x if not r['m']]; m=[ans(r,(0 if r['id']=='short-u' else up)) for r in x if r['m']]
            f=lambda y:' '.join(f"{k} {100*y.count(k)/len(y):.1f}" for k in 'TM?')
            print(name,half,'limit',up,'| good (clean, echo, noise)',len(g),f(g),'| mistakes',len(m),f(m))
