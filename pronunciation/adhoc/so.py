import pyarrow.parquet as pq, collections
c=collections.Counter(); n=0; canon=collections.Counter(); sec=0
for f in ('test','train'):
    for r in pq.read_table(f'dl/so762/{f}.parquet',columns=['words','text','age']).to_pylist():
        n+=1
        for w in r['words']:
            for p,a in zip(w['phones'],w['phones-accuracy']): canon[p.rstrip('012')]+= a>=1.8
            for m in w['mispronunciations'] or []: c[(m['canonical-phone'],m['pronounced-phone'])]+=1
for a,b in [('IH','IY'),('IY','IH'),('UH','UW'),('UW','UH'),('AE','AH'),('AE','EH'),('AH','AE'),('ER','AO'),('AO','OW'),('OW','AO'),('TH','S'),('TH','F'),('TH','T'),('DH','D'),('DH','Z'),('HH','<DEL>'),('NG','N'),('N','NG'),('CH','SH'),('SH','CH'),('Z','S'),('D','T'),('S','<DEL>'),('T','<DEL>'),('D','<DEL>'),('S','TH')]: print(a,b,c[(a,b)],end='; ')
