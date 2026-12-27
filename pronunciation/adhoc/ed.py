import pyarrow.parquet as pq, collections, glob
c=collections.Counter(); sp=collections.defaultdict(set); dur=collections.Counter()
for f in sorted(glob.glob('dl/edacc/*.parquet')):
    t=pq.read_table(f,columns=['speaker','l1','accent','raw_accent','text','duration_sec','gender']).to_pylist()
    for r in t:
        if 'rench' in (r['l1'] or '')+r['accent']+r['raw_accent'] or 'British' in r['accent']:
            k=(r['l1'],r['accent'],r['raw_accent'],f.split('/')[-1][:5]); c[k]+=1; sp[k].add(r['speaker']+r['gender'][0]); dur[k]+=r['duration_sec']
for k,n in c.most_common(): print(n,round(dur[k]/60,1),k,sorted(sp[k]))
