import json,collections
R=[json.loads(l) for l in open('REPO/pronunciation/results/syn2.jsonl')]
print(collections.Counter((r['set'],r['change']) for r in R)); print(len({r['voice'] for r in R}))
P=collections.defaultdict(list)
for r in R:
    if r['set']=='alone' and r['change']=='clean' and '~' not in r['pair']: P[r['pair']].append(r)
g=json.load(open('REPO/content/general.json')); app={'-'.join(p):s['id'] for s in g['sounds'] for p in s['pairs']}
for k,v in P.items():
    out=[]
    for said in (0,1):
        x=[r for r in v if r['said']==said]; s=1-2*said; n=len(x)
        for lim in (0,1,2): out.append('%d/%d/%d'%(sum(r['heard'] is not None and r['margin']*s>lim for r in x),sum(r['heard'] is not None and r['margin']*s<-lim for r in x),n))
    print(k,app.get(k) or app.get('-'.join(reversed(k.split('-')))),out)
