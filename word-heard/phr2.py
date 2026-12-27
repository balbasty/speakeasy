import json,collections
R=json.load(open('phr-0.json'))+json.load(open('phr-1.json')); S={s['id']:s for s in json.load(open('REPO/src/sounds/words.json'))['sounds']}
ids=[i for i in S if S[i]['strong'] is not None]
R=[r for r in R if r['w'] not in S[r['id']]['listen']]
# the same check as in the app: neither (a sound that says nothing) wins -> not clear
CNT={}
def ans(r,up,st=None):
    top=max(r['right'],r['wrong']); m=r['right']-r['wrong']
    n=len(S[r['id']]['words'][r['w']].split())+5
    if top/n<-4 or (r['neither'] is not None and r['neither']>top): return '?'
    return 'T' if m>up else 'M' if m<=(st if st is not None else S[r['id']]['strong']) else '?'
def rate(x,up): 
    c=collections.Counter(ans(r,up) for r in x); n=len(x) or 1; return '/'.join('%3d'%round(100*c[k]/n) for k in 'TM?')+' (%d)'%len(x)
print('target understood / mistake named / not sure, in 100')
for up in (0,1,2):
    print('--- limit for the target',up)
    for i in ids:
        q=lambda c,m=None:[r for r in R if r['id']==i and r['cond']==c and (r['m']==m if m is not None else not r['m'])]
        ms=sorted({r['m'] for r in R if r['id']==i and r['m']})
        print(f"{i:9s} good {rate(q('clean'),up)} echo {rate(q('echo'),up)} noise {rate(q('noise'),up)} | "+' '.join(f"{m}: {rate(q('clean',m),up)}" for m in ms))
print('--- the kind of mistake, when one is named')
for i in ids:
    c=collections.Counter()
    for r in R:
        if r['id']==i and r['m'] and ans(r,1)=='M' and r['m'] in r['alts']: c[(r['m'],max(r['alts'],key=r['alts'].get))]+=1
    print(i,dict(c))
print('--- a longer list: some other word beats the best of the two by more than 2, and what then')
W=[r for r in R if 'wide' in r]
for name,x in (('good',[r for r in W if not r['m'] and r['cond']=='clean']),('noise/echo',[r for r in W if r['cond']!='clean']),('mistake',[r for r in W if r['m']])):
    for g in (0,1,2,4):
        c=collections.Counter()
        for r in x:
            a=ans(r,1); o=[w for w in r['wide'] if w[0].lower()!=r['w'].lower()]; best=o[0]; beats=best[1]>max(r['right'],r['wrong'])+g
            c[(a,'other word first' if beats else '-')]+=1
        print(name,len(x),'gap',g,{k:round(100*v/len(x),1) for k,v in sorted(c.items())})
ex=[(r['w'],r['m'],ans(r,1),r['wide'][:3],round(max(r['right'],r['wrong']),1)) for r in W if r['m'] and [w for w in r['wide'] if w[0].lower()!=r['w'].lower()][0][1]>max(r['right'],r['wrong'])+1][:25]
for e in ex: print(e)
