import json,sys,random,os
sys.path.insert(0,'src')
from tests import TASK; from tests2 import I,C
from check import tidy,reject
rnd,names=sys.argv[1],sys.argv[2].split(',')
D={}
for n in names:
    if n=='prep':
        for s,(t,turns) in I.items():
            for k,(u,g,a) in enumerate(turns):
                D[(s,k,n)]=TASK[t]['other'][a]['text'] if isinstance(a,int) else [r['line']['text'] for r in TASK[t]['replies'] if r['about']==a][0]
        for s,(t,q,turns) in C.items():
            for k,x in enumerate(turns): D[(s,k,n)]=x[2]
    else:
        b,p=n.split(':'); f=next(f for f in (f'out/{b}.p{p}.h.full.jsonl',f'out/{b}.p{p}.h.sub.jsonl') if os.path.exists(f) and os.path.getsize(f))
        for l in open(f):
            r=json.loads(l); D[(r['id'],r['k'],n)]=tidy(r['text'],'I' if r['id'][0]=='I' else 'C')
R=random.Random(int(rnd)*977+5); key={}
for s in list(I)+list(C):
    turns=I[s][1] if s in I else C[s][2]
    print('##',s,'' if s in C else TASK[I[s][0]]['prompt']['text'][:60], '' if s in I else 'Q: '+C[s][1])
    for k,x in enumerate(turns):
        o=[(n,D[(s,k,n)]) for n in names if (s,k,n) in D]
        if not o: continue
        R.shuffle(o); print(f'{s}.{k} "{x[0]}" [{x[1]}]')
        for i,(n,t) in enumerate(o): key[f'{s}.{k}.{"abcdefghij"[i]}']=n; print('  ','abcdefghij'[i],t, '{%s}'%reject(t,x[0],'I') if reject(t,x[0],'I') else '')
json.dump(key,open(f'out/key{rnd}.json','w'))
