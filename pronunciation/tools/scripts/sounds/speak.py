"""Makes the synthetic words for the benchmark. Needs onnxruntime, numpy, scipy and piper-tts in a separate Python environment.

  python speak.py --out FOLDER --kokoro FOLDER --piper FOLDER [--set alone|speeds|carrier|french|lists|lists-alone|sentences] [--words a,b] [--voices a,b]

alone, speeds, french: the words of pairs.json by themselves. carrier: the same in “Say … again.”
lists: the words of src/sounds/words.json in that phrase, each said right and with its other sound (word~sound). lists-alone: the same without the phrase.
sentences: the sentences of that file, right (3.wav) and with the other sound in one word (3~.wav).

Every engine gets the sounds of pairs.json directly, so no engine can choose a wrong pronunciation from the spelling.
A second run only makes what is missing."""
import argparse, json, os, re
import numpy as np, onnxruntime as ort
from functools import reduce
from scipy.io import wavfile
from scipy.signal import resample_poly

KOKORO_GB = ['bf_alice', 'bf_emma', 'bf_isabella', 'bf_lily', 'bm_daniel', 'bm_fable', 'bm_george', 'bm_lewis']
KOKORO_US = ['af_heart']
# vctk: speakers from the south of England only.
VCTK = ['p225', 'p226', 'p228', 'p232', 'p268']

VOWEL = set('iɪeæʌɒɔɑʊuɜəaɐœøyɛ')
def stressed(sounds):
    """Marks the first vowel as stressed when no stress is given."""
    out = sounds.split(' ')
    if not any(t.startswith("'") for t in out):
        i = next(i for i, t in enumerate(out) if t[0] in VOWEL); out[i] = "'" + out[i]
    return out

GB = {'eɪ': 'A', 'aɪ': 'I', 'aʊ': 'W', 'əʊ': 'Q', 'tʃ': 'ʧ', 'dʒ': 'ʤ', 'æ': 'a', 'e': 'ɛ', 'r': 'ɹ', 'eə': 'ɛː', 'ɔːr': 'ɔː', 'ɑːr': 'ɑː'}
US = {**GB, 'əʊ': 'O', 'æ': 'æ', 'ɒ': 'ɑ', 'iː': 'i', 'uː': 'u', 'ɔː': 'ɔ', 'ɜː': 'ɜɹ', 'ɪə': 'ɪɹ', 'eə': 'ɛɹ', 'ɔːr': 'ɔɹ', 'ɑːr': 'ɑɹ', 'ɑː': 'æ'}
RP = {'r': 'ɹ', 'e': 'ɛ', 'ɪə': 'iə', 'eə': 'eə', 'ɔːr': 'ɔː', 'ɑːr': 'ɑː'}
# How a strong French accent might say the English sounds, with French ones.
FR = {'ɪ': 'i', 'iː': 'i', 'ʊ': 'u', 'uː': 'u', 'æ': 'a', 'ʌ': 'œ', 'ɑː': 'a', 'ɑːr': 'aʁ', 'ɒ': 'ɔ', 'ɔː': 'ɔ', 'ɔːr': 'ɔʁ', 'ɜː': 'œʁ', 'ə': 'ə', 'e': 'ɛ', 'əʊ': 'o', 'eɪ': 'e', 'aɪ': 'aj', 'aʊ': 'au',
      'ɪə': 'iʁ', 'eə': 'ɛʁ', 'θ': 's', 'ð': 'z', 'h': '', 'r': 'ʁ', 'ŋ': 'n'}
KOKORO_FROM_ESPEAK = [('eɪ', 'A'), ('aɪ', 'I'), ('aʊ', 'W'), ('əʊ', 'Q'), ('tʃ', 'ʧ'), ('dʒ', 'ʤ'), ('eə', 'ɛː'), ('iə', 'ɪə'), ('æ', 'a'), ('ɐ', 'ə')]
def ipa(sounds, table): return ''.join(('ˈ' if t[0] == "'" else '') + table.get(t.lstrip("'"), t.lstrip("'")) for t in stressed(sounds))

def swapped(sounds, wrong, right):
    """[right, wrong] for a word of src/sounds/words.json, where _ marks the sound."""
    t = sounds.split(' '); i = next(i for i, x in enumerate(t) if x[0] == '_'); x = t[i][1:]
    return [' '.join(t[:i] + y + t[i + 1:]) for y in ([x], [wrong, x] if not right else [wrong] if wrong else [])]

def rows_of(more):
    """[text, word, right sound, other sound] of each sentence."""
    of = {s['id']: s for s in more['sounds']}
    return [[x['text'], x['target'], of[x['sound']]['right'], x.get('wrong', of[x['sound']]['wrong'])] for x in more['sentences']]

def sentences(rows):
    """Whole sentences come from espeak-ng, with the wanted sound exchanged in one word."""
    from piper_tts.phonemize_espeak import EspeakPhonemizer
    espeak = EspeakPhonemizer(); say = lambda t: ''.join(''.join(x) for x in espeak.phonemize('en-gb-x-rp', t))
    out = {}
    for n, (text, target, right, wrong) in enumerate(rows):
        whole, word = say(text), {'live': 'lɪv', 'They': 'ðeɪ'}.get(target) or re.sub('[ˈˌ.]', '', say(target))
        a, b = [x if x != 'r' else 'ɹ' for x in (right, wrong.replace(' ', ''))]
        # the word inside the sentence, whatever its stress marks
        m = re.search('(?<![^ ])' + '[ˈˌ]?'.join(['', *map(re.escape, word)]) + '(?=ɹ? |[.?])', whole)
        if not m: raise ValueError(f'{target} is not in {whole}')
        w = m[0]; i = w.rfind(a) if target.endswith('ed') or target.endswith('books') else w.find(a)
        if not a: i = 0
        out[str(n)], out[f'{n}~'] = whole, whole[:m.start()] + w[:i] + b + w[i + len(a):] + whole[m.end():]
    return out

def one_core():
    o = ort.SessionOptions(); o.intra_op_num_threads = 1; o.inter_op_num_threads = 1; return o

class Kokoro:
    rate = 24000
    def __init__(self, folder):
        self.net = ort.InferenceSession(f'{folder}/model.onnx', one_core(), providers=['CPUExecutionProvider'])
        self.vocab, self.folder = json.load(open(f'{folder}/tokenizer.json'))['model']['vocab'], f'{folder}/voices'
    def __call__(self, text, voice, speed):
        ids = [self.vocab[c] for c in text]
        style = np.fromfile(f'{self.folder}/{voice}.bin', np.float32).reshape(-1, 1, 256)[len(ids)]
        return self.net.run(None, {'input_ids': np.array([[0, *ids, 0]], np.int64), 'style': style, 'speed': np.array([speed], np.float32)})[0].squeeze()

def save(path, audio, rate, target=16000):
    a = audio if rate == target else resample_poly(audio, *{24000: (2, 3), 22050: (320, 441)}[rate])
    a = np.concatenate([np.zeros(target // 2), a * 0.7 / max(1e-6, np.abs(a).max()), np.zeros(target // 2)]) # silence, as in a recording
    os.makedirs(os.path.dirname(path), exist_ok=True)
    wavfile.write(path, target, (a * 32767).astype(np.int16))

def main():
    p = argparse.ArgumentParser()
    for x in ('out', 'kokoro', 'piper'): p.add_argument(f'--{x}', required=True)
    p.add_argument('--set', default='alone'); p.add_argument('--words'); p.add_argument('--voices')
    a = p.parse_args(); kind = a.set; here = os.path.dirname(os.path.abspath(__file__))
    words = json.load(open(f'{here}/pairs.json'))['words']; more = json.load(open(f'{here}/../../src/sounds/words.json'))
    if kind in ('lists', 'lists-alone'): words = {w + (f'~{s["id"]}' if i else ''): x for s in more['sounds'] for w, m in s['words'].items() for i, x in enumerate(swapped(m, s['wrong'], s['right']))}
    if kind == 'sentences': words = sentences(rows_of(more))
    words = {w: s for w, s in words.items() if not a.words or w in a.words.split(',')}
    speeds = [0.8, 1.25] if kind == 'speeds' else [1.0]
    few = kind in ('speeds', 'carrier', 'lists', 'lists-alone', 'sentences')
    def line(sounds, table): # the carrier phrase is "Say … again."
        if kind == 'sentences': return sounds if table is RP else reduce(lambda t, k: t.replace(*k), KOKORO_FROM_ESPEAK, sounds)
        x = ipa(sounds, table)
        return x + '.' if kind not in ('carrier', 'lists') else f'sˈeɪ {x} ɐɡˈɛn.' if table is RP else f'sˈA {x} əɡˈɛn.'

    kokoro = Kokoro(a.kokoro)
    jobs = [(v, GB) for v in (['bf_emma', 'bm_george'] if few and kind != 'lists-alone' else [] if few else KOKORO_GB)] + [(v, US) for v in ([] if few else KOKORO_US)]
    if kind == 'french': jobs = [('ff_siwis', FR), ('ff_siwis', GB), ('bf_emma', FR), ('bm_george', FR)]
    wanted = lambda v: not a.voices or v in a.voices.split(',')
    for v, table in jobs:
        if not wanted(v): continue
        for s in speeds:
            for w, sounds in words.items():
                f = f'{a.out}/{kind}/{v}{"-fr" if table is FR else ""}/{s}/{w}.wav'
                if not os.path.exists(f): save(f, kokoro(line(sounds, table), v, s), kokoro.rate)
    if kind == 'french': return

    from piper_tts import PiperVoice, SynthesisConfig
    np.random.seed(1)
    for name in ('cori', 'southern_english_female', 'aru', 'vctk'):
        voice = PiperVoice.load(f'{a.piper}/{name}.onnx')
        voice.session = ort.InferenceSession(f'{a.piper}/{name}.onnx', one_core(), providers=['CPUExecutionProvider'])
        ids = voice.config.speaker_id_map or {'0': 0}
        pick = VCTK if name == 'vctk' else list(ids)[:4]
        for k in pick[:1] if kind in ('speeds', 'carrier', 'lists', 'lists-alone') else pick[:2] if few else pick:
            if not wanted(f'{name}_{k}'): continue
            for s in speeds:
                for w, sounds in words.items():
                    f = f'{a.out}/{kind}/{name}_{k}/{s}/{w}.wav'
                    if os.path.exists(f): continue
                    chunk = voice.phoneme_ids_to_audio(voice.phonemes_to_ids(list(line(sounds, RP))), SynthesisConfig(speaker_id=ids[k] if len(ids) > 1 else None, length_scale=voice.config.length_scale / s))
                    save(f, np.asarray(chunk[0] if isinstance(chunk, tuple) else chunk, np.float32).squeeze(), voice.config.sample_rate)

main()
