import json,sys,collections,hashlib
N=json.load(open('feats-native.json'))
def b(it,l): return max([it['s'][x] for x in l if x in it['s']] or [[-1e9,1]],key=lambda z:z[0])
def flag(it,R,W,E,T):
    r,w,e=b(it,R),b(it,W),b(it,E); top=max(r,w,key=lambda z:z[0])
    ok=(top[0]-it['free'])/top[1]>=-4 and top[0]>=e[0]
    return ok, r[0]-w[0]
half=lambda w:int(hashlib.md5(w.encode()).hexdigest(),16)%2
if __name__=='__main__':
  for i in('j-job','o-boat'):
    c=collections.Counter(); 
    for n in N:
      if n['id']==i: k=max(n['s'],key=lambda x:n['s'][x][0]); c[k]+=1; print(n['w'],k,end='; ')
    print(i,c)
  print(collections.Counter(n['id'] for n in N))
