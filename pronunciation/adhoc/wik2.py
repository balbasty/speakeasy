import json,sys,collections
c=collections.Counter(); ex=collections.defaultdict(list)
for l in open(sys.argv[1]):
    d=json.loads(l); f=d['audio_filename']; t=','.join(d['audio_tags'])
    k=(f.split('-')[0]+'-'+f.split('-')[1] if '-' in f else f[:5], f.split('-')[2] if f.startswith('LL') and f.count('-')>2 else '', t)
    c[k]+=1; ex[k].append(d['word'])
for k,n in c.most_common(45): print(n,k,ex[k][:4])
