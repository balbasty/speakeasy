# Makes the four JSON files from src/. Run: python3 -B build.py
import json,random,sys,os
here=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,here+'/src')
from apply import LONG,MULTI
from lib import *
import writing_src as W, listening_src as L, speaking_src as S
R=random.Random(20261227)
NOTE="Original practice content. Unofficial: not made or approved by Trinity College London. The people, places, surveys and figures in it are invented unless the text says otherwise."
def norm(x):
    if isinstance(x,str): return x.replace('’',"'")
    if isinstance(x,list): return [norm(i) for i in x]
    if isinstance(x,tuple): return [norm(i) for i in x]
    if isinstance(x,dict): return {k:norm(v) for k,v in x.items()}
    return x
def save(n,d): open(f'{here}/{n}','w').write(json.dumps(norm(d),ensure_ascii=False,indent=1)+'\n')

# positions of the three false statements for the 12 sets: every position is used 4 or 5 times
def false_positions():
    while True:
        sets=[tuple(sorted(R.sample(range(8),3))) for _ in range(12)]
        c=[sum(p in s for s in sets) for p in range(8)]
        if set(c)<={4,5} and len(set(sets))==12 and all(s[2]-s[0]>2 for s in sets): return sets
FP=false_positions()
def statements(id,n0,true,false,full,where,k):
    t,f=true[:],false[:]; R.shuffle(t); R.shuffle(f); opts=[]
    for p in range(8):
        ok=p not in FP[k]; s,why,frag=(t if ok else f).pop()
        q=proof(frag,full,id+' '+s); o=dict(letter='ABCDEFGH'[p],text=s,correct=ok,why=why,proof=q)
        if where: o['proofText']=where(q)
        opts.append(o)
    ans=[o['letter'] for o in opts if o['correct']]
    return dict(type='true-statements',numbers=list(range(n0,n0+5)),choose=5,items=[dict(id=f'{id}-q{n0+i}',n=n0+i,answer=a) for i,a in enumerate(ans)],options=opts)
def gap(id,n,g,full,where):
    q=proof(g[4] if len(g)>4 else g[1],full,id+' '+g[0])
    o=dict(id=f'{id}-q{n}',n=n,sentence=g[0],answer=g[1],accept=g[2],why=g[3],proof=q)
    if where: o['proofText']=where(q)
    return o
long=[]
extra=list(range(6)); R.shuffle(extra)
for k,l in enumerate(LONG):
    id=l['id']; full='\n\n'.join(l['paras']); e=extra[k]
    while True:
        pos=[p for p in range(6) if p!=e]; R.shuffle(pos)
        if sum(p==i for i,p in enumerate(pos))<=1 and pos!=sorted(pos): break
    opts=[None]*6; opts[e]=l['extra'][0]
    items=[]
    for i,(t,w,f) in enumerate(l['titles']):
        opts[pos[i]]=t; items.append(dict(id=f'{id}-q{i+1}',n=i+1,paragraph=i+1,answer='ABCDEF'[pos[i]],why=w,proof=proof(f,l['paras'][i],id)))
    long.append(dict(id=id,kind='long',subject=l['subject'],title=l['title'],textType=l['kind'],minutes=20,
      paragraphs=[dict(n=i+1,text=p) for i,p in enumerate(l['paras'])],
      questions=[dict(type='paragraph-titles',options=[dict(letter='ABCDEF'[i],text=o) for i,o in enumerate(opts)],items=items,unused=dict(letter='ABCDEF'[e],why=l['extra'][1])),
        statements(id,6,l['true'],l['false'],full,None,k),
        dict(type='gaps',maxWords=3,items=[gap(id,11+i,g,full,None) for i,g in enumerate(l['gaps'])])]))
multi=[]
for k,m in enumerate(MULTI):
    id=m['id']; T=m['texts']; full='\n\n'.join(t['body'] for t in T)
    def where(q,T=T):
        h=['ABCD'[i] for i,t in enumerate(T) if q in t['body']]; assert len(h)==1,(q,h); return h[0]
    texts=[]
    for i,t in enumerate(T):
        o=dict(letter='ABCD'[i],textType=t['kind'],title=t['title'])
        if 'info' in t: o['infographic']=dict(source=t['info'][0],sections=[dict(heading=h,rows=[dict(label=a,value=b) for a,b in it]) for h,it in t['info'][1]])
        o['text']=t['body']; texts.append(o)
    n=26; notes=[]
    for h,gs in m['notes']:
        its=[]
        for g in gs: its.append(gap(id,n,g,full,where)); n+=1
        notes.append(dict(heading=h,items=its))
    multi.append(dict(id=id,kind='multi',subject=m['subject'],title=m['title'],minutes=20,texts=texts,
      questions=[dict(type='which-text',items=[dict(id=f'{id}-q{16+i}',n=16+i,text=q,answer=a,why=w,proof=proof(f,T['ABCD'.index(a)]['body'],id)) for i,(q,a,w,f) in enumerate(m['match'])]),
        statements(id,21,m['true'],m['false'],full,where,6+k),
        dict(type='summary-notes',maxWords=3,groups=notes)]))
save('reading.json',dict(exam='ise-2',level='B2',note=NOTE,long=long,multi=multi))

byid={m['id']:m for m in MULTI}
into=[dict(id=w['id'],kind='reading-into-writing',readingSet=w['set'],subject=byid[w['set']]['subject'],genre=w['genre'],title=w['title'],minutes=40,words=[150,180],prompt=w['prompt'],
  points=[dict(point=p,text='ABCD'[i],proof=proof(f,byid[w['set']]['texts'][i]['body'],w['id'])) for p,i,f in w['points']],
  checklist=w['checks']+W.INTO_COMMON+W.common(w['genre'])+W.ALL,model=w['model']) for w in W.INTO]
ext=[dict(id=w['id'],kind='extended-writing',subject=w['subject'],genre=w['genre'],title=w['title'],minutes=40,words=[150,180],prompt=w['prompt'],checklist=w['checks']+W.common(w['genre'])+W.ALL,model=w['model']) for w in W.EXT]
save('writing.json',dict(exam='ise-2',level='B2',note=NOTE,readingIntoWriting=into,extended=ext))

rec=[dict(id=w['id'],subject=w['subject'],title=w['title'],speaker=w['speaker'],plays=2,answerSeconds=60,words=words(w['text']),
  firstTask="Listen once. Then say in one or two sentences what the speaker was talking about.",gist=w['gist'],secondTask=w['instruction'],
  points=[dict(heading=h,items=[dict(id=f"{w['id']}-p{i+1}-{j+1}",point=p,proof=proof(f,w['text'],w['id'])) for j,(p,f) in enumerate(ps)]) for i,(h,ps) in enumerate(w['groups'])],
  transcript=w['text'],model=w['model']) for w in L.LISTEN]
save('listening.json',dict(exam='ise-2',level='B2',note=NOTE,recordings=rec))

def ph(l): return [dict(text=a,use=b) for a,b in l]
T=dict(S.TOPIC); T['phrases']=ph(T['phrases']); T['followUps']=[dict(id=f'topic-follow-{i+1}',text=x) for i,x in enumerate(T['followUps'])]
ea=T['examinerAnswers']; T['examinerAnswers']=dict(note=ea['note'],**{k:[dict(id=f'topic-answer-{k}-{i+1}',text=x) for i,x in enumerate(ea[k])] for k in ('experience','opinion','other')})
tasks=[dict(id=t['id'],title=t['title'],kind=t['kind'],functions=t['functions'],prompt=dict(id=t['id']+'-prompt',text=t['prompt']),
  replies=[dict(about=a,asks=q,line=dict(id=f"{t['id']}-reply-{i+1}",text=x)) for i,(a,q,x) in enumerate(t['replies'])],
  fallback=[dict(after=a,id=f"{t['id']}-other-{i+1}",text=x) for i,(a,x) in enumerate(zip(('question','suggestion','comment'),t['other']))]) for t in S.C]
subs=[dict(id=s['id'],title=s['title'],questions=[dict(id=f"{s['id']}-{i+1}",ask=dict(id=f"{s['id']}-{i+1}-ask",text=q),followUp=dict(id=f"{s['id']}-{i+1}-follow",text=f),back=dict(id=f"{s['id']}-{i+1}-back",text=b)) for i,(q,f,b) in enumerate(s['qs'])]) for s in S.S]
save('speaking.json',dict(exam='ise-2',level='B2',note=NOTE,topic=T,
  collaborative=dict(minutes=4,tasks=tasks,phrases=ph(S.PHRASES['collaborative']),checklist=S.CHECK['collaborative']),
  conversation=dict(minutes=2,subjectsAsked=1,subjects=subs,phrases=ph(S.PHRASES['conversation']),checklist=S.CHECK['conversation'])))
print('built')
