import json,collections
R=[json.loads(l) for l in open('/home/user/speakeasy-bench/pronunciation/results/syn2.jsonl') if '"alone"' in l]
L=json.load(open('/home/user/speakeasy-single/src/sounds/single.json'))['swaps']; SW=json.load(open('swaps.json')); G=json.load(open('/home/user/speakeasy-single/content/general.json'))['words']
import sys
def between(a,b):
    x=G[a]['sounds'].replace('ˈ','').split();y=G[b]['sounds'].replace('ˈ','').split();i=0;e=0
    while i<min(len(x),len(y)) and x[i]==y[i]:i+=1
    while e<min(len(x),len(y))-i and x[-1-e]==y[-1-e]:e+=1
    return ' '.join(x[i:len(x)-e])+'>'+' '.join(y[i:len(y)-e])
seen=set()
for r in R:
    if r['change']!='clean': continue
    p=r['pair'].split('-')
    if len(p)!=2 or p[0] not in G or p[1] not in G: continue
    seen.add(tuple(p))
for a,b in sorted(seen):
    for w,o,i in ((a,b,0),(b,a,1)):
        l=L.get(between(w,o)); 
        if not l: print('?',w,o,between(w,o)); continue
        ok=lambda r:r['heard'] is not None
        g=[(r['margin'],ok(r)) for r in R if r['pair']==f'{a}-{b}' and r['change']=='clean' and r['said']==i]
        m=[(-r['margin'],ok(r)) for r in R if r['pair']==f'{a}-{b}' and r['change']=='clean' and r['said']==1-i]
        n=sum(c and x<=l['strong'] for x,c in g); f=sum(c and x<=l['strong'] for x,c in m); p=sum(c and x>l['sure'] for x,c in m); okk=sum(c and x>l['sure'] for x,c in g)
        flag=' <<<' if n>=.15*len(g) or f<.4*len(m) or p>=.3*len(m) else ''
        print(f"{w:9s} vs {o:9s} {l['level'][:4]} good n{len(g)} named {n} ok {okk} | mistakes n{len(m)} found {f} passed {p}{flag}")
