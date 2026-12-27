import json,itertools,sys,collections
R=[json.loads(l) for l in open('parts3.jsonl')]
def m(r,right,wrong):
    s=r['scores']; a=max((s[x] for x in right if x in s),key=lambda t:t[0]); b=max((s[x] for x in wrong if x in s),key=lambda t:t[0])
    w=a if a[0]>=b[0] else b
    return a[0]-b[0], min(0,(w[0]-r['free'])/w[1])
def table(sound,opts,cuts=(0,-1,-2)):
    rs=[r for r in R if r['sound']==sound]; saids=sorted({r['said'] for r in rs})
    print('##',sound,'voices',len({r['voice'] for r in rs}))
    for name,(right,wrong) in opts.items():
        print(name)
        for said in saids:
            xs=[m(r,right,wrong) for r in rs if r['said']==said]; c=[x for x,f in xs if f>=-4]; c.sort()
            q=lambda p:c[int(p*(len(c)-1))]
            print(f"   said {said or 'RIGHT':6} n={len(xs)} unclear={len(xs)-len(c)}  "+' '.join(f"<{k}:{100*sum(x<k for x in c)/len(c):.0f}%" for k in cuts)+f"  q05 {q(.05):.1f} q25 {q(.25):.1f} med {q(.5):.1f} q75 {q(.75):.1f} q95 {q(.95):.1f}")
if __name__=='__main__':
    table('th-think',{'now':(['θ','f'],['s','z']),'A θ/all':(['θ'],['f','s','z','t','tʃ','d','v']),'B θf/rest':(['θ','f'],['s','z','t','tʃ','d']),'C θð/all':(['θ','ð'],['f','s','z','t','tʃ','d','v'])})
    table('th-this',{'now':(['ð'],['z','s']),'A ð/all':(['ð'],['z','s','d','v','t','f']),'B ðv':(['ð','v'],['z','s','d','t']),'C ðθ/all':(['ð','θ'],['z','s','d','v','t','f'])})
