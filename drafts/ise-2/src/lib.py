import re
def sentences(t):
    out=[]
    for block in re.split(r'\n+',t):
        out+=[s.strip() for s in re.split(r'(?:(?<=[.?!])|(?<=[.?!][”"]))\s+(?=[A-Z“"£I])',block) if s.strip()]
    return out
def proof(frag,t,ctx=''):
    hits=[s for s in sentences(t) if frag.lower() in s.lower()]
    if len(hits)!=1: raise SystemExit(f'{ctx}: "{frag}" found in {len(hits)} sentences')
    return hits[0]
def words(t): return len([w for w in re.findall(r"\S+",t) if re.search(r'\w',w)])
def info_text(title,info):
    L=[info[0]]
    for h,items in info[1]:
        L.append(h); L+= [f'{a}: {b}' for a,b in items]
    return '\n'.join(L)
