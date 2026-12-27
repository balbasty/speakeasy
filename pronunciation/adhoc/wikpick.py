import json,re,random,collections
random.seed(3)
rows={}
for l in open('dl/wik/dataset.jsonl'):
    d=json.loads(l); t=set(d['audio_tags']); f=d['audio_filename']
    if not t&{'UK','Southern-England','Received-Pronunciation'}: continue
    if not re.fullmatch(r"[a-z]{2,9}",d['word']): continue
    m=re.match(r'LL-Q1860_%28eng%29-(.+?)-',f); sp=m[1] if m else ('En-uk' if f.lower().startswith(('en-uk','en-gb')) else 'other')
    if re.search(r'(?i)en-uk-(a|to|the)_',f): continue
    if d['pos'] in('character','symbol','name','phrase','prefix','suffix'): continue
    if d['audio_id'] not in rows: rows[d['audio_id']]=dict(id=d['audio_id'],word=d['word'],ipa=d['ipa'],speaker=sp,audio=d['audio'],file=f)
r=list(rows.values()); print(len(r),collections.Counter(x['speaker'] for x in r).most_common(20))
V='iɪeɛæaʌɒɔɑʊuɜəaɐ'
syll=lambda s:len(re.findall(r'(?:aɪə|aʊə|eɪ|aɪ|ɔɪ|aʊ|əʊ|oʊ|ɪə|eə|ɛə|ʊə|[iɪeɛæaʌɒɔɑʊuɜəɐ]ː?)',s))
c={'ih':r'ɪ(?!ə)','iy':r'iː','uh':r'(?<![aəo])ʊ(?!ə)','uw':r'uː','ae':r'[æa](?![ɪʊː])','ah':r'ʌ','eh':r'(?:e|ɛ)(?![ɪəː])','er':r'ɜː','ao':r'ɔː','ow':r'əʊ','th':r'θ','dh':r'ð','s':r'^s|s$','z':r'z$','h':r'^ˈ?h','v0':r'^ˈ?[iɪeɛæaʌɒɔɑʊuəɜ]','ng':r'ŋ$','n':r'n$','ch':r'^ˈ?(?:tʃ|t͡ʃ)|(?:tʃ|t͡ʃ)$','sh':r'^ˈ?ʃ|ʃ$','cd':r'[ptkfsʃvzbɡmnlŋ][td]$','cs':r'[ptkbdɡnmŋl][sz]$'}
pick={}
for k,p in c.items():
    m=[x for x in r if re.search(p,x['ipa']) and syll(x['ipa'])<=(1 if k not in('dh','th','ow') else 2)]
    random.shuffle(m); by=collections.defaultdict(list)
    for x in m: by[x['speaker']].append(x)
    out=[]
    # one speaker recorded most of the words, so at most half come from that voice
    for lim,sel in ((22,[s for s in by if s!='Vealhurl']),(45,['Vealhurl'])):
        q=[y for i in range(60) for s in sel for y in by[s][i:i+1]]
        out+=q[:lim if lim==22 else 45-len(out)]
    for x in out: pick[x['id']]=x
    print(k,len(m),len(out),collections.Counter(x['speaker'] for x in out).most_common(4))
json.dump(list(pick.values()),open('wikpick.json','w'),ensure_ascii=False); print(len(pick))
with open('wik.curl','w') as f:
    for x in pick.values(): f.write(f'url = "https://huggingface.co/datasets/Reza2kn/wiktionary-ipa-audio-en/resolve/main/{x["audio"]}"\noutput = "dl/wik/mp3/{x["id"]}.mp3"\n')
