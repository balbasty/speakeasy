# Checks the four JSON files. Run: python3 -B check.py. Exit code 1 if something is wrong.
import json,os,re,sys
from collections import Counter
here=os.path.dirname(os.path.abspath(__file__))
R,W,L,S=[json.load(open(f'{here}/{n}.json')) for n in ('reading','writing','listening','speaking')]
bad=[]
def need(ok,msg):
    if not ok: bad.append(msg)
def words(t): return len([w for w in t.split() if re.search(r'\w',w)])
def flat(t): return re.sub(r'\s+',' ',t)
def has(text,q,ctx): need(q and flat(q) in flat(text),f'{ctx}: proof is not in its text: {q}')
# ids
ids=Counter()
def walk(x):
    if isinstance(x,dict):
        if 'id' in x: ids[x['id']]+=1
        for v in x.values(): walk(v)
    elif isinstance(x,list):
        for v in x: walk(v)
for d in (R,W,L,S): walk(d)
for i,n in ids.items(): need(n==1,f'id used {n} times: {i}')
# reading
need(len(R['long'])==6 and len(R['multi'])==6,'6 long readings and 6 sets')
titles,false,which,unused=Counter(),Counter(),Counter(),Counter()
def norm(s): return re.sub(r'\W+',' ',s.lower()).strip()
def gaps(id,items,textof):
    need(len(items)==5,f'{id}: 5 gaps')
    for g in items:
        need(g['sentence'].count('___')==1,f"{g['id']}: one gap")
        need(g['answer'] in g['accept'],f"{g['id']}: answer not in accept")
        for a in g['accept']: need(1<=len(a.split())<=3,f"{g['id']}: more than 3 words: {a}")
        has(textof(g),g['proof'],g['id']); need(g['answer'].lower() in g['proof'].lower(),f"{g['id']}: the answer is not in the proof")
        need(not re.search(r'\b'+re.escape(g['answer'].lower())+r'\b',g['sentence'].lower()),f"{g['id']}: the sentence gives the answer")
def states(q,textof):
    o=q['options']; need(len(o)==8 and sum(x['correct'] for x in o)==5,q['items'][0]['id']+': 5 of 8 true')
    need([x['letter'] for x in o if x['correct']]==[i['answer'] for i in q['items']],q['items'][0]['id']+': answers')
    for x in o:
        need(x['why'],'why missing'); has(textof(x),x['proof'],q['items'][0]['id']+x['letter'])
        if not x['correct']: false[x['letter']]+=1
for r in R['long']+R['multi']:
    texts=[p['text'] for p in r.get('paragraphs',r.get('texts'))]; n=sum(map(words,texts)); print(f"{r['id']}: {n} words")
    need(470<=n<=530,f"{r['id']}: {n} words")
    a,b,c=r['questions']; nums=[i['n'] for i in a['items']]+b['numbers']
    if r['kind']=='long':
        need(len(texts)==5,r['id']+': 5 paragraphs'); need(len(a['options'])==6 and len({o['text'] for o in a['options']})==6,r['id']+': 6 titles')
        ans=[i['answer'] for i in a['items']]; need(len(set(ans))==5 and a['unused']['letter'] not in ans,r['id']+': each title once'); titles.update(ans); unused[a['unused']['letter']]+=1
        for i in a['items']: has(texts[i['paragraph']-1],i['proof'],i['id']); need(i['why'],i['id'])
        full='\n\n'.join(texts); states(b,lambda x:full); g=c['items']; gaps(r['id'],g,lambda x:full); want=range(1,16)
    else:
        need(len(texts)==4 and sum('infographic' in t for t in r['texts'])==1,r['id']+': 4 texts, 1 infographic')
        by={t['letter']:t['text'] for t in r['texts']}
        for i in a['items']: which[i['answer']]+=1; has(by[i['answer']],i['proof'],i['id']); need(i['why'],i['id'])
        states(b,lambda x:by[x['proofText']]); g=[i for q in c['groups'] for i in q['items']]; gaps(r['id'],g,lambda x:by[x['proofText']]); want=range(16,31)
        for t in r['texts']:
            if 'infographic' in t:
                for s in t['infographic']['sections']:
                    for row in s['rows']: has(t['text'],f"{row['label']}: {row['value']}",r['id'])
                    v=[row['value'] for row in s['rows']]
                    if all(re.fullmatch(r'\d+%',x) for x in v): need(sum(int(x[:-1]) for x in v)==100,r['id']+': percentages '+s['heading'])
    need(nums+[i['n'] for i in g]==list(want),r['id']+': 15 numbered questions')
need(max(titles.values())-min(titles[x] for x in 'ABCDEF')<=2,f'titles {titles}'); need(len(unused)==6,'unused title always in another place')
need(all(4<=false[x]<=5 for x in 'ABCDEFGH'),f'false {false}'); need(all(5<=which[x]<=10 for x in 'ABCD'),f'which {which}')
print('titles',sorted(titles.items()),'\nunused title',sorted(unused.items()),'\nfalse statements',sorted(false.items()),'\nwhich text',sorted(which.items()))
# writing
need(len(W['readingIntoWriting'])==6 and len(W['extended'])==12,'6 and 12 writing tasks')
genres=Counter(); sets={r['id']:r for r in R['multi']}
def grams(t,n=7): w=re.findall(r"[\w']+",t.lower()); return {' '.join(w[i:i+n]) for i in range(len(w)-n+1)}
for w in W['readingIntoWriting']+W['extended']:
    n=words(w['model']); genres[w['genre']]+=1
    need(150<=n<=180,f"{w['id']}: model has {n} words"); need(len(w['checklist'])>=5,w['id']+': checklist')
    if 'essay' in w['genre'] or w['genre'].startswith('formal') or w['genre']=='report':
        c=re.findall(r"\b\w+(?:n't|'ve|'ll|'re|'m|'d)\b",w['model']); need(not c,f"{w['id']}: contractions {c}")
    if 'readingSet' in w:
        r=sets[w['readingSet']]; by={t['letter']:t['text'] for t in r['texts']}; need(len({p['text'] for p in w['points']})>=3,w['id']+': points from 3 texts')
        for p in w['points']: has(by[p['text']],p['proof'],w['id'])
        same=grams(w['model'])&set().union(*[grams(t) for t in by.values()]); need(not same,f"{w['id']}: copied {same}")
print('genres',dict(genres))
# listening: 150 to 175 words a minute for 2:30 to 2:45
need(len(L['recordings'])==8,'8 recordings')
for r in L['recordings']:
    n=words(r['transcript']); m=words(r['model']); p=[i for g in r['points'] for i in g['items']]; print(f"{r['id']}: {n} words, {n/160*60:.0f} s at 160 words a minute, model {m}")
    need(400<=n<=440,f"{r['id']}: {n} words"); need(110<=m<=150,f"{r['id']}: model {m}"); need(6<=len(p)<=10,f"{r['id']}: {len(p)} points")
    for i in p: has(r['transcript'],i['proof'],i['id'])
# speaking
T=S['collaborative']['tasks']; need(len(T)==16,'16 tasks')
for t in T:
    need(len(t['replies'])==8 and len(t['fallback'])==3,t['id']+': replies'); need(words(t['prompt']['text'])<=45,t['id']+': prompt')
    for r in t['replies']: need(len(r['asks'])>=2 and all(a.endswith('?') for a in r['asks']) and words(r['line']['text'])<=40,r['line']['id'])
need(len(S['conversation']['subjects'])==5 and all(len(s['questions'])==10 for s in S['conversation']['subjects']),'5 subjects, 10 questions')
print(f"{sum(ids.values())} ids, collaborative kinds {dict(Counter(t['kind'] for t in T))}")
print('\n'.join('WRONG '+b for b in bad) or 'All good'); sys.exit(bool(bad))
