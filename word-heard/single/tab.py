import json,collections,sys
R=[json.loads(l) for l in open('rows.jsonl')]
def v(r):
    w=max(r['r'],r['x']); fit=min(0,w/r['snd'])
    clear= fit>=-4 and not (r['n'] is not None and r['n']>w)
    return clear, r['r']-r['x']
G=collections.defaultdict(list)
for r in R: G[(r['swap'],r['said'],r['src'])].append(v(r))
def f(rows,strong): 
    return sum(c and m<=strong for c,m in rows)
def fine(rows,sure): return sum(c and m>sure for c,m in rows)
S=list(dict.fromkeys(r['swap'] for r in R))
Ls=[0,-1,-2,-3,-4,-5]
for s in S:
    print('==',s)
    for said in (0,1):
        for src in('real','syn'):
            x=G.get((s,said,src),[]); 
            if x: print('  ','good   ' if not said else 'mistake',src,'n',len(x),'named@0..-5',[f(x,l) for l in Ls],'fine@>0,1,2,3',[fine(x,u) for u in(0,1,2,3)])
