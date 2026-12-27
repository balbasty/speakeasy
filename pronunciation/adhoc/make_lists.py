import json
L=[
("short-i","ɪ","iː","big b _ɪ ɡ|fish f _ɪ ʃ|milk m _ɪ l k|give ɡ _ɪ v|six s _ɪ k s|dinner d _ɪ n ə|listen l _ɪ s ə n|busy b _ɪ z i|minute m _ɪ n ɪ t|window w _ɪ n d əʊ|city s _ɪ t i|finish f _ɪ n ɪ ʃ|kitchen k _ɪ tʃ ɪ n|swim s w _ɪ m|this ð _ɪ s"),
("long-ee","iː","ɪ","green ɡ r _iː n|read r _iː d|meet m _iː t|people p _iː p ə l|cheese tʃ _iː z|street s t r _iː t|teacher t _iː tʃ ə|easy _iː z i|reason r _iː z ə n|beach b _iː tʃ|clean k l _iː n|evening _iː v n ɪ ŋ|speak s p _iː k|these ð _iː z"),
("short-u","ʊ","uː","good ɡ _ʊ d|foot f _ʊ t|cook k _ʊ k|put p _ʊ t|push p _ʊ ʃ|sugar ʃ _ʊ ɡ ə|woman w _ʊ m ə n|took t _ʊ k|football f _ʊ t b ɔː l|wood w _ʊ d|cushion k _ʊ ʃ ə n|butcher b _ʊ tʃ ə"),
("a-hat","æ","ʌ","black b l _æ k|family f _æ m l i|happy h _æ p i|map m _æ p|jacket dʒ _æ k ɪ t|bank b _æ ŋ k|travel t r _æ v ə l|apple _æ p ə l|traffic t r _æ f ɪ k|sandwich s _æ n w ɪ dʒ|thanks θ _æ ŋ k s|taxi t _æ k s i"),
("u-cup","ʌ","æ","bus b _ʌ s|lunch l _ʌ n tʃ|run r _ʌ n|money m _ʌ n i|love l _ʌ v|summer s _ʌ m ə|colour k _ʌ l ə|young j _ʌ ŋ|Monday m _ʌ n d eɪ|sunny s _ʌ n i|butter b _ʌ t ə|country k _ʌ n t r i"),
("er-work","ɜː","ɔː","word w _ɜː d|girl ɡ _ɜː l|learn l _ɜː n|early _ɜː l i|nurse n _ɜː s|person p _ɜː s ə n|world w _ɜː l d|thirty θ _ɜː t i|turn t _ɜː n|burger b _ɜː ɡ ə|circle s _ɜː k ə l|birthday b _ɜː θ d eɪ"),
("o-boat","əʊ","ɔː","home h _əʊ m|phone f _əʊ n|snow s n _əʊ|road r _əʊ d|slow s l _əʊ|open _əʊ p ə n|cold k _əʊ l d|joke dʒ _əʊ k|soap s _əʊ p|going ɡ _əʊ ɪ ŋ|photo f _əʊ t əʊ|motorway m _əʊ t ə w eɪ"),
("th-think","θ","s","thirsty _θ ɜː s t i|month m ʌ n _θ|bath b ɑː _θ|health h e l _θ|Thursday _θ ɜː z d eɪ|tooth t uː _θ|north n ɔː _θ|fourth f ɔː _θ|theatre _θ ɪə t ə|thousand _θ aʊ z ə n d|something s ʌ m _θ ɪ ŋ|bathroom b ɑː _θ r uː m"),
("th-this","ð","z","that _ð æ t|those _ð əʊ z|them _ð e m|though _ð əʊ|mother m ʌ _ð ə|father f ɑː _ð ə|brother b r ʌ _ð ə|weather w e _ð ə|together t ə ɡ 'e _ð ə|another ə n 'ʌ _ð ə|clothes k l əʊ _ð z|leather l e _ð ə"),
("h-start","h","","house _h aʊ s|hotel _h əʊ t 'e l|help _h e l p|hungry _h ʌ ŋ ɡ r i|holiday _h ɒ l ɪ d eɪ|hospital _h ɒ s p ɪ t ə l|half _h ɑː f|heavy _h e v i|behind b ɪ _h 'aɪ n d|horse _h ɔː s|healthy _h e l θ i|husband _h ʌ z b ə n d"),
("no-h","","h","orange _ɒ r ɪ n dʒ|arm _ɑː m|uncle _ʌ ŋ k ə l|eight _eɪ t|office _ɒ f ɪ s|end _e n d|always _ɔː l w eɪ z|island _aɪ l ə n d|animal _æ n ɪ m ə l|aunt _ɑː n t|ice _aɪ s|over _əʊ v ə"),
("ed-t","t","","asked ɑː s k _t|helped h e l p _t|washed w ɒ ʃ _t|stopped s t ɒ p _t|watched w ɒ tʃ _t|finished f ɪ n ɪ ʃ _t|missed m ɪ s _t|cooked k ʊ k _t|danced d ɑː n s _t|dressed d r e s _t"),
("ed-d","d","","called k ɔː l _d|opened əʊ p ə n _d|moved m uː v _d|loved l ʌ v _d|changed tʃ eɪ n dʒ _d|enjoyed ɪ n dʒ 'ɔɪ _d|arrived ə r 'aɪ v _d|cleaned k l iː n _d|closed k l əʊ z _d|tried t r aɪ _d"),
("s-end","s","","shops ʃ ɒ p _s|cats k æ t _s|maps m æ p _s|likes l aɪ k _s|streets s t r iː t _s|tickets t ɪ k ɪ t _s|cakes k eɪ k _s|parents p eə r ə n t _s|sports s p ɔː t _s|lights l aɪ t _s"),
("ch-chair","tʃ","ʃ","chair _tʃ eə|chicken _tʃ ɪ k ɪ n|church _tʃ ɜː tʃ|chips _tʃ ɪ p s|children _tʃ ɪ l d r ə n|which w ɪ _tʃ|March m ɑː _tʃ|question k w e s _tʃ ə n|future f j uː _tʃ ə|picture p ɪ k _tʃ ə|chocolate _tʃ ɒ k l ə t|cheaper _tʃ iː p ə"),
("j-job","dʒ","ʒ","job _dʒ ɒ b|juice _dʒ uː s|June _dʒ uː n|July _dʒ ʊ l 'aɪ|enjoy ɪ n _dʒ 'ɔɪ|engine e n _dʒ ɪ n|bridge b r ɪ _dʒ|village v ɪ l ɪ _dʒ|language l æ ŋ ɡ w ɪ _dʒ|jam _dʒ æ m|gym _dʒ ɪ m|manager m æ n ɪ _dʒ ə"),
]
S="""I can see a ship.|ship|ɪ|iː
Please sit next to me.|sit|ɪ|iː
We live in a small town.|live|ɪ|iː
Is this your big bag?|big|ɪ|iː
We need some fresh fish.|fish|ɪ|iː
I need a cheap ticket.|cheap|iː|ɪ
They sleep until nine.|sleep|iː|ɪ
Turn left at the next street.|street|iː|ɪ
It was a good film.|good|ʊ|uː
The bus is full today.|full|ʊ|uː
My hat is on the chair.|hat|æ|ʌ
The black dog is friendly.|black|æ|ʌ
We had lunch at one.|lunch|ʌ|æ
I walk to work every day.|work|ɜː|ɔː
That was my first job.|first|ɜː|ɔː
My shirt is still wet.|shirt|ɜː|ɔː
She has a warm coat.|coat|əʊ|ɔː
I want to go home.|home|əʊ|ɔː
I think it will rain.|think|θ|s
We have three children.|three|θ|t
Thank you for the tea.|Thank|θ|s
My mother is a nurse.|mother|ð|z
They are at the station.|They|ð|z
I can hear some music.|hear|h|
This is my new house.|house|h|
We stayed in an old hotel.|old||h
I worked in a shop.|worked|t|
They played in the garden.|played|d|
She looked at the map.|looked|t|ɪd
I bought some books on Monday.|books|s|"""
sounds=[]
for i,a,b,ws in L:
    w={}
    for x in ws.split('|'):
        k,*p=x.split(' ')
        q=[]
        for t in p: q.append(t)
        w[k]=' '.join(q); assert sum(t.startswith('_') for t in q)==1,(k,q)
        t=[t for t in q if t.startswith('_')][0][1:].lstrip("'"); assert a=='' or t==a,(k,t,a)
    sounds.append(dict(id=i,right=a,wrong=b,words=w))
out='{\n  "sounds": [\n'+',\n'.join('    '+json.dumps(s,ensure_ascii=False) for s in sounds)+'\n  ],\n  "sentences": [\n'+',\n'.join('    '+json.dumps(s.split('|'),ensure_ascii=False) for s in S.split('\n'))+'\n  ]\n}\n'
open('REPO/scripts/sounds/lists.json','w').write(out)
# words for speak.py: every word right and with the other sound
words={}
for s in sounds:
    for k,q in s['words'].items():
        t=q.split(' '); i=next(i for i,x in enumerate(t) if x.startswith('_')); x=t[i][1:]
        words[k]=' '.join(t[:i]+[x]+t[i+1:]).replace('_','')
        st="'" if x.startswith("'") else ''
        new=['h',x] if s['id']=='no-h' else ([st+s['wrong']] if s['wrong'] else [])
        words[f'{k}~{s["id"]}']=' '.join(t[:i]+new+t[i+1:])
json.dump({'words':words},open('listwords.json','w'),ensure_ascii=False); print(len(words))
