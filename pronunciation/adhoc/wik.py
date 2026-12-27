import json,sys,collections
W="ship sheep sit seat fill feel full fool pull pool hat hut cat cut bad bed walk work think sink then zen three tree mouth mouse hear ear hold old heat eat chip thin thing worked ask asks play played need needed live leave bit beat fit feet slip sleep rich reach hill heel will wheel pan pen man men bag bug cap cup match much cheap jeep caught coat ball bowl bought boat not note hot hat pot port".split()
c=collections.defaultdict(list)
for l in open(sys.argv[1]):
    d=json.loads(l)
    w=d.get('word') or d.get('text')
    if w in W: c[w].append(d['audio_url'].split('/')[-1])
for w in W: print(w,len(set(c[w])),sorted(set(c[w]))[:14])
