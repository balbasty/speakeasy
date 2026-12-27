"""th and other sounds, each word in the phrase: right and with every likely replacement. speak3.py OUT VOICES sound,sound"""
import sys, os, json, numpy as np, onnxruntime as ort
src=open('REPO/scripts/sounds/speak.py').read().rsplit('\nmain()',1)[0]
exec(compile(src,'speak','exec'))
OTHERS={'a-hat':['ʌ','ɑː','e'],'u-cup':['æ','ɒ','uː'],'o-boat':['ɔː','ɒ'],'j-job':['ʒ','tʃ'],'th-think':['s','f','t'],'th-this':['z','d','v','t'],'er-work':['ɔː','ɑː','e'],'h-start':[''],'no-h':['h'],'ch-chair':['ʃ','t','s'],'short-i':['iː','e'],'long-ee':['ɪ','e'],'short-u':['uː','ʌ'],'ed-t':['','ɪ d'],'ed-d':['','ɪ d'],'s-end':['']}
out,voices,sounds=sys.argv[1],sys.argv[2].split(','),sys.argv[3].split(',')
W=json.load(open('REPO/src/sounds/words.json'))['sounds']
lines={}
for s in W:
    if s['id'] not in sounds: continue
    for w,m in s['words'].items():
        t=m.split(' '); i=next(i for i,x in enumerate(t) if x[0]=='_'); x=t[i][1:]
        put=lambda y:' '.join(z for z in t[:i]+y+t[i+1:] if z)
        lines[f"{s['id']}/{w}~"]=put([x])
        for o in OTHERS[s['id']]: lines[f"{s['id']}/{w}~{o.replace(' ','') or 'none'}"]=put([o,x] if not s['right'] else [o])
k=None
for v in voices:
    piper='_' in v and v.rsplit('_',1)[0] in ('cori','southern_english_female','aru','vctk')
    if piper:
        from piper import PiperVoice, SynthesisConfig
        name,sp=v.rsplit('_',1); voice=PiperVoice.load(f'piper/{name}.onnx'); voice.session=ort.InferenceSession(f'piper/{name}.onnx',one_core(),providers=['CPUExecutionProvider']); ids=voice.config.speaker_id_map or {'0':0}
        if sp not in ids: print(name,list(ids)); continue
    else: k=k or Kokoro('kokoro')
    np.random.seed(1)
    for w,snd in lines.items():
        f=f'{out}/{v}/{w}.wav'
        if os.path.exists(f): continue
        if piper:
            x=ipa(snd,RP); c=voice.phoneme_ids_to_audio(voice.phonemes_to_ids(list(f'sˈeɪ {x} ɐɡˈɛn.')),SynthesisConfig(speaker_id=ids[sp] if len(ids)>1 else None,length_scale=voice.config.length_scale))
            save(f,np.asarray(c[0] if isinstance(c,tuple) else c,np.float32).squeeze(),voice.config.sample_rate)
        else: save(f,k(f'sˈA {ipa(snd,GB)} əɡˈɛn.',v,1.0),k.rate)
    print(v,flush=True)
