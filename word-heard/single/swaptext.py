import json,re
P='/home/user/speakeasy-single/content/general.json'
raw=open(P).read(); G=json.loads(raw)
R={'ɪ':'it is the short i','iː':'it is the long ee','æ':'it is the short a','ʌ':'it is the short u','e':'it is the short e','ʊ':'it is the short oo','uː':'it is the long oo','ɔː':'it is the long aw','ɜː':'it is the long er','əʊ':'the vowel moves: it starts relaxed and ends round',
 'θ':'it is th, without your voice','ð':'it is th, with your voice','s':'it is s, without your voice','z':'it is z, with your voice','t':'it is t, without your voice','d':'it is d, with your voice','f':'it is f, without your voice','k':'it is k, without your voice','ɡ':'it is g, with your voice','b':'it is b, with your voice','v':'it is v, with your voice','tʃ':'it is ch, which starts with a t','ʃ':'it is sh, which has no t','dʒ':'it is j, which starts with a d','n':'it is n','ŋ':'it is ng'}
N={'ɪ':('a short i','short i'),'iː':('a long ee','long ee'),'æ':('a short a','short a'),'ʌ':('a short u','short u'),'e':('a short e','short e'),'ʊ':('a short oo','short oo'),'uː':('a long oo','long oo'),'ɔː':('a long aw','long aw'),'ɜː':('a long er','long er'),'əʊ':('a long o','long o'),
 'θ':('a th','th'),'ð':('a th','th'),'s':('an s','s'),'z':('a z','z'),'t':('a t','t'),'d':('a d','d'),'f':('an f','f'),'k':('a k','k'),'ɡ':('a g','g'),'p':('a p','p'),'tʃ':('a ch','ch'),'ʃ':('an sh','sh'),'dʒ':('a j','j'),'ʒ':('a soft j','soft sound in the middle'),'n':('an n','n'),'ŋ':('an ng','ng')}
OWN={'θ':'th','ð':'th','s':'s','z':'z','t':'t','d':'d','f':'f','k':'k','ɡ':'g','b':'b','v':'v','tʃ':'ch','ʃ':'sh','dʒ':'j','n':'n','ŋ':'ng'}
LONGER='Make the vowel before it longer, and let your voice go on to the end.'
SHORTER='Make the vowel before it shorter, and stop your voice before the last sound.'
T={ # swap: like, tip, words
'ɪ>iː':('sheep','Do not smile. Relax your lips, let your tongue drop a little, and make the sound short.',{}),
'iː>ɪ':('ship','Smile a little, push your tongue up and forward, and hold the sound longer.',{}),
'æ>ʌ':('cup','Open your mouth wider and keep your tongue forward, behind your bottom teeth.',{}),
'ʌ>æ':('hat','Open your mouth less, relax your tongue, and keep the sound short.',{}),
'æ>e':('bed','Drop your jaw and open your mouth wider.',{}),
'e>æ':('hat','Open your mouth less, and spread your lips a little.',{'many':'Manny','letter':'latter'}),
'ʊ>uː':('food','Do not push your lips forward. Relax them, and make the sound short.',{}),
'uː>ʊ':('book','Push your lips forward, make them round, and hold the sound longer.',{}),
'ɔː>ɜː':('work','Push your lips forward and make them round. Pull your tongue back.',{}),
'ɜː>ɔː':('walk','Do not round your lips. Keep them flat and your tongue still in the middle of your mouth. Do not say the r.',{'learn':'lawn'}),
'əʊ>ɔː':('walk','Start with relaxed lips, then slowly make them round. You should feel your lips move.',{}),
'ɔː>əʊ':('boat','Make your lips round at once, and keep them still until the end of the sound.',{'talk':'toke'}),
'θ>s':('sick','Bring the tip of your tongue forward until it is just between your teeth. Then blow gently.',{'north':'Norse','through':None}),
'θ>t':('tree','Do not stop the air. Put the tip of your tongue lightly between your teeth, and let the air go on.',{'through':'true','path':'part','tenth':'tent'}),
'θ>f':('free','Do not use your lip. Put the tip of your tongue just between your teeth, and blow gently.',{}),
's>θ':('think','Keep your tongue behind your teeth, and let the air hiss.',{}),
't>θ':('think','Put the tip of your tongue behind your top teeth, not between them. Stop the air, then let it go.',{}),
'f>θ':('think','Keep your tongue back. Put your top teeth on your bottom lip, and blow.',{}),
'ð>d':('day','Do not stop the air. Put the tip of your tongue lightly against your top teeth, and let your voice go on.',{}),
'ð>z':('zoo','Bring the tip of your tongue forward until it touches your top teeth. Keep your voice on.',{'then':'Zen'}),
'd>ð':('they','Put the tip of your tongue behind your top teeth, not between them. Stop the air, then let it go.',{}),
'z>ð':('they','Keep your tongue behind your teeth, and let it buzz.',{}),
'tʃ>ʃ':('ship','Stop the air first with the tip of your tongue, as for a t. Then let it go.',{}),
'ʃ>tʃ':('chip','Do not stop the air. Push your lips forward, and let the sound go on.',{}),
'dʒ>tʃ':('chip','Keep your voice on while you say it. Put your hand on your throat: you should feel it.',{'June':None}),
'dʒ>ʒ':('measure','Stop the air first with the tip of your tongue, as for a d. Then let it go.',{}),
'tʃ>dʒ':('job','Do not use your voice for this sound. Let more air out.',{}),
'n>ŋ':('sing','Finish with the tip of your tongue behind your top teeth.',{}),
'ŋ>n':('sun','Keep the tip of your tongue down, and lift the back of it. Do not add a g.',{'long':None}),
'ɡ>k':('back',LONGER,{}),'k>ɡ':('bag',SHORTER,{}),'z>s':('ice',LONGER,{}),'s>z':('eyes',SHORTER,{}),'d>t':('bet',LONGER,{'found':'fount'}),'t>d':('bed',SHORTER,{}),
'b>p':('shop',LONGER,{}),'v>f':('deaf',LONGER,{'believe':'belief'}),
}
out={}
for s,(like,tip,words) in T.items():
    a,b=s.split('>'); v=a in 'ɪ iː æ ʌ e ʊ uː ɔː ɜː əʊ'.split()
    e={'right':f'In “{{word}}”, {R[a]}.','with':f'with {N[b][0]}','what':(f'Your vowel sounded like the {N[b][1]} in “{{like}}”.' if v else f'Your {OWN[a]} sounded like the {N[b][1]} in “{{like}}”.'),'like':like,'tip':tip}
    if s=='dʒ>ʒ': e['with']='with a softer j'; e['what']='Your j sounded like the soft sound in “{like}”.'
    w={k:x for k,x in words.items() if x}
    if w: e['words']=w
    out[s]=e
def put(s,right,with_,what,tip,like=None,words=None):
    out[s]={'right':right,'with':with_,'what':what,**({'like':like} if like else {}),'tip':tip,**({'words':words} if words else {})}
put('h>','The word “{word}” has an h.','without its h','We did not hear the h.','Breathe out before the vowel, as if you clean a window with your breath.')
put('>h','The word “{word}” has no h.','with an h','We heard an h before the first vowel, as in “{like}”.','Do not breathe out first. Start with your voice.','house')
put('t>','The word “{word}” ends with a t.','without its ending','We did not hear the t at the end.','Finish with a small, clear t.',None,{'next':'necks'})
put('d>','The word “{word}” ends with a d.','without its ending','We did not hear the d at the end.','Finish with a small, soft d. Your tongue touches the place behind your top teeth.',None)
put('ɪ d>','The word “{word}” ends with a syllable of its own: id.','without its last syllable','We did not hear the -ed at the end.','Add one short syllable, “id”, after the t or d.',None,{'decided':'decide'})
put('s>','The word “{word}” ends with an s, and it is never silent.','without its s','We did not hear the s at the end.','Let the air hiss for a moment at the end.')
put('z>','The word “{word}” ends with a z sound, and it is never silent.','without its s','We did not hear the s at the end.','Let your voice buzz for a moment at the end.',None,{'goes':'go'})
put('ɪ z>','The word “{word}” ends with a syllable of its own: iz.','without its last syllable','We did not hear the -es at the end.','Add one short syllable, “iz”, at the end.',None,{'houses':'house'})
END='Stop after the last sound of the word. Add nothing.'
for k,x in (('>t','a t'),('>d','a d'),('>ɪ d','one more syllable, as in “needed”,')): put(k,'The word “{word}” has no -ed.','with -ed at the end',f'We heard {x} at the end.',END)
for k,x in (('>s','an s'),('>z','an s'),('>ɪ z','one more syllable, as in “buses”,')): put(k,'The word “{word}” has no s at the end.','with an s at the end',f'We heard {x} at the end.',END)
G2=json.loads(raw); items=list(G2.items()); n={}
for k,x in items:
    if k=='swaps': continue
    n[k]=x
    if k=='slips': n['swaps']=out
ids=set(json.load(open('/home/user/speakeasy-single/src/sounds/single.json'))['swaps']); print('missing',ids-set(out),'extra',set(out)-ids)
# keep the file's own layout: put the new part in as text
line=raw.index('"slips"'); 
block='"swaps": {\n'+',\n'.join('    '+json.dumps(k,ensure_ascii=False)+': '+json.dumps(x,ensure_ascii=False) for k,x in out.items())+'\n  },\n  '
raw=re.sub(r'"swaps": \{\n.*?\n  \},\n  ','',raw,flags=re.S); at=raw.index('"sentences": [') ; raw=raw[:at]+block+raw[at:]
assert json.loads(raw)['swaps']==out; open(P,'w').write(raw)
