from long import LONG
from multi import MULTI
from extend import LADD,MADD,IADD
from lib import *
def ins(t,frag,new,ctx):
    s=proof(frag,t,ctx); assert t.count(s)==1; return t.replace(s,s+' '+new)
for l in LONG:
    for i,f,n in LADD[l['id']]: l['paras'][i]=ins(l['paras'][i],f,n,l['id'])
for m in MULTI:
    for i,f,n in MADD[m['id']]: m['texts'][i]['body']=ins(m['texts'][i]['body'],f,n,m['id'])
    for t in m['texts']:
        if 'info' in t:
            t['info'][1].append(IADD[m['id']])
            t['body']=info_text(t['title'],t['info'])
if __name__=='__main__':
    for l in LONG: print(l['id'],sum(map(words,l['paras'])),[words(p) for p in l['paras']])
    for m in MULTI: ts=[words(t['body']) for t in m['texts']]; print(m['id'],ts,sum(ts))
