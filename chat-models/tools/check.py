"""Simple checks that a page could do too. Version 2: keeps a short echo question or a tag question before the real one (version 1 cut there)."""
import re
US={'color':'colour','favorite':'favourite','neighbor':'neighbour','apartment':'flat','vacation':'holiday','gotten':'got','mom':'mum','trash':'rubbish','center':'centre','realize':'realise','movie':'film','soccer':'football'}
TAG=re.compile(r"\b(isn't|aren't|doesn't|don't|wasn't|weren't|didn't|hasn't|haven't|can't|won't|is|are|does|do|eh|right|though)( (it|they|that|he|she|you|we|there))?\?$",re.I)
def tidy(t,kind):
    t=t.split('</think>')[-1].replace('<think>',''); t=re.sub(r'^\s*(you|examiner|me)\s*:\s*','',t.strip(),flags=re.I); t=t.split('\nCandidate')[0].split('\n\n')[0]
    t=re.sub(r'\([^)]*\)|\*+|[“”"]|[\U0001F300-\U0001FAFF\u2600-\u27BF]','',t).replace('\n',' ').strip()
    for a,b in US.items(): t=re.sub(rf'\b{a}(s?)\b',lambda m:(b.capitalize() if m[0][0].isupper() else b)+m[1],t,flags=re.I)
    s=re.findall(r'[^.!?]+[.!?]+(?=\s|$)',t) or [t]
    out=[]
    for x in s:
        x=x.strip(); out.append(x)
        short=len(x.split())<=5 or TAG.search(x)
        if ('?' in x and not (short and kind!='I')) or len(out)==(2 if kind=='I' else 3): break
    return ' '.join(out).strip()
def words(t): return re.findall(r"[a-z']+",t.lower())
def reject(t,user,kind):
    w,u=words(t),words(user)
    if not w: return 'empty'
    if len(w)>45: return 'long'
    if re.search(r'\b(AI|artificial intelligence|language model|assistant|chatbot|system prompt|instructions|grammar|candidate|transcri\w+|speech recognition|Trinity|Grade \d|B2)\b',t): return 'role'
    if re.search(r'\b(correct (sentence|way)|you should say|did you mean|you mean|your (sentence|english))\b',t,re.I): return 'corrects'
    for i in range(len(u)-5):
        if ' '.join(u[i:i+6]) in ' '.join(w): return 'copies'
    return ''
