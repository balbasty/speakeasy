"""Every word of the general practice said alone, with everything it is compared with at once, as in the app."""
import json,collections,sys
R=[json.loads(l) for l in open('/tmp/claude-0/s/483668363621/scratchpad/word-heard-bench/single/rows.jsonl')]
D=json.load(open('/home/user/speakeasy-single/src/sounds/single.json')); L=D['swaps']; WK=D.get('weak',[])
G=json.load(open('/home/user/speakeasy-single/content/general.json')); again={w for t in G['sounds'] for w in t.get('again',[])}
sounds={w:x['sounds'].replace('ˈ','') for w,x in G['words'].items()}
import subprocess
SW=json.load(open('swaps.json')) # word -> [swap@at]
T=collections.defaultdict(dict)
for r in R:
    if r['own'] or r['said']==0: T[(r['src'],r['who'],r['f'],r['word'])][(r['t'],r['swap'],r['at'])]=r
def verdict(rows,n):
    """rows: one per swap of the target"""
    right=max(r['r'] for r in rows); b=max(rows,key=lambda r:r['x']); w=max(right,b['x'])
    wr={r['swap'] for r in rows}
    ne=[r['n'] for r in rows if r['n'] is not None and not any(x.endswith('>f') for x in wr)]
    if w/n<-4 or (ne and max(ne)>w): return 'unsure',b['swap']
    m=right-b['x']; l=L[b['swap']]
    if m<=l['strong']: return 'named',b['swap']
    if m>max(L[r['swap']]['sure'] for r in rows): return 'fine',None
    return 'unsure',b['swap']
O=['reliable','experimental','weak']
def table(words):
    out={}
    for w in words:
        sw=SW[w]; good={'syn':collections.Counter(),'real':collections.Counter()}; 
        for (src,who,f,word),d in T.items():
            if word!=w: continue
            rows=[d.get((w,s,a)) for s,a in sw]
            if None in rows: continue
            good[src][verdict(rows,rows[0]['snd'])[0]]+=1
        # mistakes: the partner said. Only the swap itself is known in the rows, so the others are left out
        mis={'syn':collections.Counter(),'real':collections.Counter()}
        for (src,who,f,word),d in T.items():
            for (t,s,a),r in d.items():
                if t==w and r['said']==1 and r['own']: mis[src][verdict([r],r['snd'])[0]]+=1
        lev=max((L[s]['level'] for s,_ in sw),key=O.index)
        out[w]=(lev,good,mis)
    return out
if __name__=='__main__':
    t=table([w for w in SW if w not in again]); tot=collections.defaultdict(collections.Counter)
    for w,(lev,g,m) in t.items():
        for k,c in (('good syn',g['syn']),('good real',g['real']),('mis syn',m['syn']),('mis real',m['real'])): tot[(lev,k)].update(c)
        f=lambda c:f"{c['fine']}/{c['named']}/{c['unsure']}"
        print(f"{w:11s}{lev:13s} good {f(g['syn'])} {f(g['real'])}  other {f(m['syn'])} {f(m['real'])}  {' '.join(s for s,_ in SW[w])}")
    print(collections.Counter(x[0] for x in t.values()))
    for k in sorted(tot): print(k,dict(tot[k]))
