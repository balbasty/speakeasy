import json,glob,collections,math
P='SCRATCH/later/'
R=[json.loads(l) for g in glob.glob(P+'lv-[012].jsonl') for l in open(g)]; skip=[r for r in R if r.get('skip')]; R=[r for r in R if not r.get('skip')]
K=collections.defaultdict(dict)
for r in R: K[(r['f'],r['id'],r['kind'],r['word'])][(r['at'],r['loud'])]=r
K={k:v for k,v in K.items() if len(v)==4}; print(len(K),'recordings complete;',len(skip),'without speech')
def mc(a,b): # exact two-sided sign test
    n=a+b; return 1.0 if n==0 else min(1,2*sum(math.comb(n,i) for i in range(min(a,b)+1))/2**n)
C=[(-20,False),(-20,True),(-40,False),(-40,True)]
for grp,sel in (('trusted',lambda r:not r['exp']),('experimental',lambda r:r['exp'])):
  for kind in ('good','british','mistake'):
    v=[x for k,x in K.items() if k[2]==kind and sel(x[C[0]])]; n=len(v)
    print(f'\n{grp} {kind} n={n}')
    for c in C:
      print('  ',c,'named',sum(x[c].get('named',False) for x in v),'| not clear',sum(x[c]['gate']=='run' and not x[c]['ok'] for x in v),'| no voice',sum(x[c]['gate']=='nothing' for x in v),'| no hiss',sum(x[c]['gate']=='nohiss' for x in v))
    for at in (-20,-40):
      a,b=(at,False),(at,True); on=sum(x[b].get('named',False) and not x[a].get('named',False) for x in v); off=sum(x[a].get('named',False) and not x[b].get('named',False) for x in v)
      d=sorted(x[b]['margin']-x[a]['margin'] for x in v if x[a].get('ok') and x[b].get('ok'))
      print(f'   at {at}: only with loudness {on}, only without {off}, p={mc(on,off):.2f}; margin change: median {d[len(d)//2]:+.3f}, mean {sum(d)/len(d):+.3f}, 5-95% {d[len(d)//20]:+.2f}..{d[-len(d)//20]:+.2f}')
