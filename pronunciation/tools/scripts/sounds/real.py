"""Turns real recordings into the same kind of test as the synthetic words: for each place where a sound could be confused, the sounds of the whole
recording with the expected sound and with the other one. Reads local copies only; no recording is kept in this project. Sources and licences: docs/PRONUNCIATION.md.

  python real.py --vocab vocab.json --out FOLDER [--wiktionary wikpick.json FOLDER_OF_MP3] [--edacc FOLDER] [--so762 FOLDER]
  python real.py --vocab vocab.json --out FOLDER --sentences FOLDER/sentences     the synthetic sentences, checked in one word each"""
import argparse, collections, glob, io, json, os, random, re, subprocess
import numpy as np

# expected sound -> the ways to write it, and per confusable sound the ways to write that one
WAYS = {'ɪ': ['ɪ'], 'iː': ['iː', 'i'], 'ʊ': ['ʊ'], 'uː': ['uː', 'u'], 'æ': ['æ', 'a'], 'ʌ': ['ʌ', 'ɐ', 'ə'], 'ɛ': ['ɛ', 'e'], 'ɜː': ['ɜː', 'ɜ', 'ɚ'], 'ɔː': ['ɔː', 'ɔ', 'oː', 'ɔːɹ'], 'oʊ': ['oʊ', 'əʊ', 'o'],
        'θ': ['θ'], 's': ['s'], 'ð': ['ð'], 'z': ['z'], 'd': ['d'], 't': ['t'], 'f': ['f'], 'h': ['h'], 'ŋ': ['ŋ'], 'n': ['n'], 'tʃ': ['tʃ'], 'ʃ': ['ʃ'], '': ['']}
SWAPS = {'ɪ': ['iː'], 'iː': ['ɪ'], 'ʊ': ['uː'], 'uː': ['ʊ'], 'æ': ['ʌ', 'ɛ'], 'ʌ': ['æ'], 'ɛ': ['æ'], 'ɜː': ['ɔː'], 'ɔː': ['ɜː', 'oʊ'], 'oʊ': ['ɔː'], 'θ': ['s', 'f', 't'], 'ð': ['z', 'd'], 'h': [''], 'ŋ': ['n'], 'n': ['ŋ'], 'tʃ': ['ʃ'], 'ʃ': ['tʃ'], 's': ['θ', ''], 'z': ['s', ''], 't': [''], 'd': ['']}
VOWELS = {'ɪ', 'iː', 'ʊ', 'uː', 'æ', 'ʌ', 'ɛ', 'ɜː', 'ɔː', 'oʊ'}
random.seed(5)

def splitter(vocab):
    marks = sorted((k for k in vocab if not k.startswith('<') and k != '??'), key=len, reverse=True)
    def split(s):
        """[(sound, stressed, first in its word, last in its word)]"""
        out = []
        for w in re.sub(r'[^\w\sˈˌːᵻ̩]', '', s).replace('_', '').split():
            word, stress, i = [], False, 0
            while i < len(w):
                if w[i] in 'ˈˌ': stress = w[i] == 'ˈ'; i += 1; continue
                m = next((k for k in marks if w.startswith(k, i)), None)
                if m is None: i += 1; continue
                word.append([m, stress, False, False]); stress = False if m[0] in 'iɪeɛæaʌɒɔɑʊuɜəɐo' else stress; i += len(m)
            if word: word[0][2] = word[-1][3] = True; out += word
        return [tuple(x) for x in out]
    return split

def tests(units, vocab, wanted=None):
    """Every place where one sound can be exchanged for another."""
    symbols = [u[0] for u in units]
    for i, (s, stress, first, last) in enumerate(units):
        base = 'oʊ' if s == 'əʊ' else 'ɔː' if s == 'ɔːɹ' else s
        if base not in SWAPS or (wanted is not None and i not in wanted): continue
        if wanted is None:
            if base in VOWELS and not stress: continue
            if base in VOWELS and i + 1 < len(units) and symbols[i + 1] in ('ɹ', 'r', 'ə'): continue
            if base == 'h' and not first: continue
            if base in 'nŋszdt' and not last: continue
            if base == 'n' and not (i and symbols[i - 1] in VOWELS): continue
        for other in SWAPS[base]:
            if other == '' and len(units) == 1: continue
            if base in 'szdt' and base != '' and not last and other == '': continue
            put = lambda ways: [symbols[:i] + ([x] if x else []) + symbols[i + 1:] for x in ways if not x or x in vocab]
            right = put(WAYS[base] + (['ɔː'] if s == 'ɔːɹ' else []))
            wrong = put(WAYS[other])
            yield {'sound': base, 'other': other, 'at': i, 'right': right, 'wrong': wrong}

def wav(data, out, start=None, length=None):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-threads', '1', '-i', '-' if isinstance(data, bytes) else data, *(['-ss', str(start), '-t', str(length)] if start is not None else []), '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', out], input=data if isinstance(data, bytes) else None, check=True)

def main():
    p = argparse.ArgumentParser()
    p.add_argument('--vocab', required=True); p.add_argument('--out', required=True); p.add_argument('--wiktionary', nargs=2); p.add_argument('--edacc'); p.add_argument('--so762'); p.add_argument('--sentences')
    a = p.parse_args(); vocab = json.load(open(a.vocab)); split = splitter(vocab)
    from piper_tts.phonemize_espeak import EspeakPhonemizer
    espeak = EspeakPhonemizer()
    say = lambda text, voice='en-us': ' '.join(''.join(s) for s in espeak.phonemize(voice, text))
    items = []
    def add(file, source, speaker, text, units, wanted=None):
        for t in tests(units, vocab, wanted): items.append({'file': file, 'source': source, 'speaker': speaker, 'text': text, **t}); yield items[-1]

    if a.wiktionary:
        for x in json.load(open(a.wiktionary[0])):
            f = f'wiktionary/{x["id"]}.wav'
            ipa = re.sub(r'[()./‿ ]', '', x['ipa']).replace('t͡ʃ', 'tʃ').replace('d͡ʒ', 'dʒ').replace('əʊ', 'oʊ').replace('ɒ', 'ɑː').replace('g', 'ɡ').replace('r', 'ɹ')
            ipa = re.sub(r'(?<!t)(?<!d)e(?!ɪ|ə)', 'ɛ', re.sub(r'a(?!ɪ|ʊ)', 'æ', ipa))
            if not re.search('ˈ', ipa): ipa = 'ˈ' + ipa
            units = split(ipa)
            if not units: continue
            if not os.path.exists(f'{a.out}/{f}'): wav(f'{a.wiktionary[1]}/{x["id"]}.mp3', f'{a.out}/{f}')
            list(add(f, 'wiktionary', x['speaker'], x['word'], units))
    if a.edacc:
        import pyarrow.parquet as pq
        pool = collections.defaultdict(list)
        for g in sorted(glob.glob(f'{a.edacc}/*.parquet')):
            for n, r in enumerate(pq.read_table(g, columns=['speaker', 'l1', 'text', 'duration_sec']).to_pylist()):
                t, french = r['text'], r['l1'] == 'French'
                if 'overlap' in t.lower() or ('<' in t and not french) or not 1.2 <= r['duration_sec'] <= (25 if french else 14) or re.search(r'\d', t): continue
                t = re.sub(r'<[^>]*>', '', t)
                if len(t.split()) < 4: continue
                if r['l1'] in ('French', 'Southern British English'): pool[(r['l1'], r['speaker'])].append((g, n, t))
        chosen = collections.defaultdict(dict)
        for (l1, sp), rows in pool.items():
            random.shuffle(rows)
            for g, n, t in rows[:80 if l1 == 'French' else 16]: chosen[g][n] = (l1, sp, t)
        for g, rows in chosen.items():
            at = 0
            for batch in pq.ParquetFile(g).iter_batches(16, columns=['audio']):
                for i in range(len(batch)):
                    if at + i in rows:
                        l1, sp, t = rows[at + i]; f = f'edacc-{l1[:6].strip().lower()}/{os.path.basename(g)[:14]}-{at + i}.wav'
                        if not os.path.exists(f'{a.out}/{f}'): wav(batch[0][i].as_py()['bytes'], f'{a.out}/{f}')
                        list(add(f, 'edacc-' + l1, sp, t, split(say(t))))
                at += len(batch)
    if a.so762:
        import pyarrow.parquet as pq
        ARPA = dict(AA='ɑː', AE='æ', AH='ʌ', AO='ɔː', AW='aʊ', AY='aɪ', B='b', CH='tʃ', D='d', DH='ð', EH='ɛ', ER='ɜː', EY='eɪ', F='f', G='ɡ', HH='h', IH='ɪ', IY='iː', JH='dʒ', K='k', L='l', M='m', N='n', NG='ŋ', OW='oʊ', OY='ɔɪ', P='p', R='ɹ', S='s', SH='ʃ', T='t', TH='θ', UH='ʊ', UW='uː', V='v', W='w', Y='j', Z='z', ZH='ʒ')
        said = {'<DEL>': '', **ARPA}
        for part in ('test', 'train'):
            g = f'{a.so762}/{part}.parquet'; rows = pq.read_table(g, columns=['words', 'speaker', 'text']).to_pylist(); need = {}
            for n, r in enumerate(rows):
                units, marks = [], {}
                for w in r['words']:
                    wrong = {m['index']: m['pronounced-phone'] for m in w['mispronunciations'] or []}
                    for i, (ph, ac) in enumerate(zip(w['phones'], w['phones-accuracy'])):
                        s = ARPA[ph.rstrip('012')]
                        if ph == 'AH0': s = 'ə'
                        if ph == 'ER0': s = 'ɚ'
                        marks[len(units)] = (ac, said.get(wrong.get(i, ''), wrong.get(i)))
                        units.append((s, ph[-1] == '1', i == 0, i == len(w['phones']) - 1))
                hits = [i for i, (ac, sd) in marks.items() if units[i][0] in SWAPS and ac < 1 and sd in SWAPS[units[i][0]] and (sd != '' or units[i][0] in 'hszdt')]
                if hits: need[n] = (r['speaker'], r['text'], units, marks)
            at = 0
            for batch in pq.ParquetFile(g).iter_batches(16, columns=['audio']):
                for i in range(len(batch)):
                    if at + i in need:
                        sp, t, units, marks = need[at + i]; f = f'so762/{part}-{at + i}.wav'
                        if not os.path.exists(f'{a.out}/{f}'): wav(batch[0][i].as_py()['bytes'], f'{a.out}/{f}')
                        good = {i for i, (ac, sd) in marks.items() if ac >= 1.8 or (ac < 1 and sd in SWAPS.get(units[i][0], []))}
                        for x in add(f, 'so762', sp, t, units, good): x['accuracy'], x['said'] = marks[x['at']]
                at += len(batch)
    if a.sentences:
        more = json.load(open(f'{os.path.dirname(os.path.abspath(__file__))}/../../src/sounds/words.json')); of = {s['id']: s for s in more['sounds']}
        rows = [[x['text'], x['target'], of[x['sound']]['right'], x.get('wrong', of[x['sound']]['wrong'])] for x in more['sentences']]
        said_as = {'live': 'lˈɪv'}
        for n, (text, target, right, wrong) in enumerate(rows):
            symbols = [u[0] for u in split(say(text))]; word = [u[0] for u in split(said_as.get(target) or say(target))]
            i = next(i for i in range(len(symbols)) if symbols[i:i + len(word)] == word)
            to = lambda s: {'əʊ': 'oʊ', 'e': 'ɛ'}.get(s, s)
            at = i if not right else i + (len(word) - 1 - word[::-1].index(to(right)) if target[-2:] == 'ed' or target == 'books' else next(k for k, x in enumerate(word) if x == to(right)))
            for v in sorted(os.listdir(a.sentences)):
                for wave in (f'{n}', f'{n}~'): items.append({'file': f'{v}/1.0/{wave}.wav', 'source': 'sentence', 'speaker': v, 'text': f'{text} [{target}]', 'sound': right, 'other': wrong, 'at': at, 'right': [symbols], 'wrong': [], 'said': wave[-1] == '~'})
    name = '-'.join(k for k in ('wiktionary', 'edacc', 'so762', 'sentences') if getattr(a, k))
    json.dump(items, open(f'{a.out}/{name}.json', 'w'), ensure_ascii=False)
    print(len({i['file'] for i in items}), 'recordings', len(items), 'tests'); print(collections.Counter((i['source'], i['sound'] + '>' + i['other']) for i in items).most_common(70))

main()
