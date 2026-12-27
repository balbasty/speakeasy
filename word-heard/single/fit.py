"""Chooses the two limits and the level of every swap from the saved outputs. python3 -I fit.py [write]"""
import json,collections,sys,hashlib
R=[json.loads(l) for l in open('/tmp/claude-0/s/483668363621/scratchpad/word-heard-bench/single/rows.jsonl')]
def v(r):
    w=max(r['r'],r['x']); return min(0,w/r['snd'])>=-4 and not (r['n'] is not None and r['n']>w), r['r']-r['x']
# heard worse than others with the same sound: 4 of 20 voices named or 7 of 20 mistakes found at most (syn2.txt), or 2 of 7 (word.py)
WORSE='boat cheap coat dare free full look plays pull sick thank thick three will'.split()
half=lambda r: int(hashlib.md5((r['who'] if r['src']=='syn' else r['f']).encode()).hexdigest(),16)%2
G=collections.defaultdict(list)
for r in R: G[(r['swap'],r['said'],r['src'])].append((half(r),)+v(r))
named=lambda x,l: sum(c and m<=l for _,c,m in x)/len(x) if x else None
fine=lambda x,u: sum(c and m>u for _,c,m in x)/len(x) if x else None
ST=[-x/2 for x in range(1,11)]; SU=[0,.5,1,1.5,2,3]
def worst(xs,least=8): xs=[x for x,n in xs if x is not None and n>=least]; return xs
def choose(s,sel=None):
    d={k:[t for t in G.get((s,)+k,[]) if sel is None or t[0]==sel] for k in ((0,'real'),(0,'syn'),(1,'real'),(1,'syn'))}
    def stats(l,u):
        g=worst([(named(d[(0,a)],l),len(d[(0,a)])) for a in('real','syn')],5); f=worst([(named(d[(1,a)],l),len(d[(1,a)])) for a in('real','syn')]); p=worst([(fine(d[(1,a)],u),len(d[(1,a)])) for a in('real','syn')]); o=worst([(fine(d[(0,a)],u),len(d[(0,a)])) for a in('real','syn')],5)
        return max(g) if g else None, min(f) if f else None, max(p) if p else None, min(o) if o else None
    for level,mg,mf,mp,mo in (('reliable',.03,.6,.05,.6),('experimental',.08,.4,.15,.5),('weak',.12,0,1,0)):
        for l in ST:
            g,f,_,_=stats(l,0)
            if g is None or g>mg: continue
            if level!='weak' and (f is None or f<mf): break
            if level=='weak':
                return l,(1 if (stats(l,2)[2] or 0)>.4 else 2),level,d
            for u in SU:
                _,_,p,o=stats(l,u)
                if p is None or p<=(mp if level!='weak' else .15) : break
            if level!='weak' and (p>mp or o<mo): break
            if False: pass
            return l,u,level,d
    return -5,1,'weak',d
if __name__=='__main__':
    out={}
    for s in dict.fromkeys(r['swap'] for r in R):
        l,u,lev,d=choose(s)
        pc=lambda x:'   -' if x is None else f'{100*x:4.0f}'
        a,b=choose(s,0),choose(s,1); held=[]
        for (q,o) in ((a,b),(b,a)):
            dd=o[3]; held.append((sum(c and m<=q[0] for k in((0,'real'),(0,'syn')) for _,c,m in dd[k]),sum(len(dd[k]) for k in((0,'real'),(0,'syn')))))
        h=sum(x for x,_ in held),sum(n for _,n in held)
        if lev=='reliable' and (h[0]>.03*h[1] or 'weak' in (a[2],b[2]) or a[2]==b[2]=='experimental' or len(d[(0,'real')])<40): lev='experimental'
        if lev=='reliable': l=min(l,-1)
        out[s]={'strong':l,'sure':u,'level':lev}
        print(f'{s:8s} {lev:12s} {l:5} {u:4} | good real n{len(d[(0,"real")]):4} named{pc(named(d[(0,"real")],l))} ok{pc(fine(d[(0,"real")],u))} syn n{len(d[(0,"syn")]):4} named{pc(named(d[(0,"syn")],l))} ok{pc(fine(d[(0,"syn")],u))} | other real n{len(d[(1,"real")]):4} found{pc(named(d[(1,"real")],l))} passed{pc(fine(d[(1,"real")],u))} syn n{len(d[(1,"syn")]):4} found{pc(named(d[(1,"syn")],l))} passed{pc(fine(d[(1,"syn")],u))} | halves {a[2][:3]}{a[0]} {b[2][:3]}{b[0]} held {h[0]}/{h[1]}')
    if 'write' in sys.argv: open('/home/user/speakeasy-single/src/sounds/single.json','w').write('{\n  "swaps": {\n'+',\n'.join('    '+json.dumps(k,ensure_ascii=False)+': '+json.dumps(x) for k,x in out.items())+'\n  },\n  "words": '+json.dumps({w:'weak' for w in WORSE})+'\n}\n')
