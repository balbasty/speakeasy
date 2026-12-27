import json,sys
sys.path.insert(0,'SCRATCH/llm/src')
from check import tidy,reject
for l in open(sys.argv[1]):
    r=json.loads(l); k='I' if r['id'][0]=='I' else 'C'; t=tidy(r['text'],k)
    print(r['id'],r['k'],round(r['ms']/1000),'|',r['user'][:70],'|',t,'|',reject(t,r['user'],k))
