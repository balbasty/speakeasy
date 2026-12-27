import re
n=lambda s:set(re.findall(r"[a-z']+",s.lower()))
ex=[];t=''
for l in open('ex.txt'):
    l=l.strip()
    if l[0]=='#':t=l[2:];continue
    k,r=l.split(' ',1);ex+=[(t,k,x) for x in r.split(' | ')]
for l in open('REPO/test/understand/turns-held-out.txt'):
    l=l.strip()
    if l[0]=='#':t=l[2:];continue
    k,x=l.split(' | ',1)
    for s in re.findall(r'[^.!?]+[.!?]',x):
        for (T,K,e) in ex:
            a,b=n(s),n(e)
            if T==t and len(a)>2 and len(a&b)/len(a|b)>=.7: print(t,k,K,s.strip(),'==',e)
