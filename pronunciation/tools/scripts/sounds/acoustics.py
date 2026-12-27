"""Checks the synthetic words themselves, without the sound model: vowel formants and length, “h”, and “th” against “s”. Needs praat-parselmouth and numpy.

  python acoustics.py --wav FOLDER/alone --out checks.json     (FOLDER/alone/<voice>/<speed>/<word>.wav)

A word is dropped when its vowel is closer to the voice's own average for the other vowel of the pair than to the right one, or when the voice
keeps the two vowels less than 40% as far apart as British speakers do (Deterding 1997). Consonants: see fault()."""
import argparse, collections, glob, json, os
import numpy as np, parselmouth
from parselmouth.praat import call

# Average F1, F2 in Hz, Southern British broadcasters: Deterding, D. (1997), JIPA 27, 47-55.
MALE = {'iː': (280, 2249), 'ɪ': (367, 1757), 'e': (494, 1650), 'æ': (690, 1550), 'ʌ': (644, 1259), 'ɑː': (646, 1155), 'ɒ': (558, 1047), 'ɔː': (415, 828), 'ʊ': (379, 1173), 'uː': (316, 1191), 'ɜː': (478, 1436)}
FEMALE = {'iː': (303, 2654), 'ɪ': (384, 2174), 'e': (719, 2063), 'æ': (1018, 1799), 'ʌ': (914, 1459), 'ɑː': (910, 1316), 'ɒ': (751, 1215), 'ɔː': (389, 888), 'ʊ': (410, 1340), 'uː': (328, 1437), 'ɜː': (606, 1695)}
bark = lambda f: 26.81 / (1 + 1960 / np.asarray(f, float)) - 0.53
SAME = {'ɔːr': 'ɔː', 'ɑːr': 'ɑː'}

def measure(path):
    s = parselmouth.Sound(path); pitch = s.to_pitch(0.005, 75, 500)
    f0 = pitch.selected_array['frequency']; t = pitch.xs(); voiced = f0 > 0
    level = s.to_intensity(75, 0.005); db = np.array([call(level, 'Get value at time', x, 'cubic') for x in t]); db = np.nan_to_num(db, nan=0)
    top = db.max(); on = voiced & (db > top - 20)
    if on.sum() < 8: return None
    runs, start = [], None
    for i, v in enumerate([*on, False]):
        if v and start is None: start = i
        if not v and start is not None: runs.append((start, i)); start = None
    a, b = max(runs, key=lambda r: r[1] - r[0]); f = float(np.median(f0[a:b])); female = f > 160
    top_hz = [5000, 5300, 5600, 5900, 6200, 6500] if female else [4500, 4750, 5000, 5250, 5500]
    forms = [s.to_formant_burg(0.005, 5, c, 0.025) for c in top_hz]
    def at(lo, hi): # one measurement per limit; the best limit is chosen later, per voice and vowel (Escudero et al. 2009)
        ts = np.linspace(t[a] + lo * (t[b - 1] - t[a]), t[a] + hi * (t[b - 1] - t[a]), 12)
        return [[float(np.nanmedian([form.get_value_at_time(k, x) for x in ts])) for k in (1, 2)] for form in forms]
    loud = t[(db > top - 45)]
    x, sr = s.values[0], s.sampling_frequency
    before = x[int(max(0, t[a] - 0.25) * sr):int(t[a] * sr)]
    def high(y): # loudness above 2 kHz, in dB, of the loudest 40 ms
        if len(y) < 800: return -90.0
        n = int(0.04 * sr); best = -90.0
        for i in range(0, len(y) - n, n // 2):
            p = np.abs(np.fft.rfft(y[i:i + n] * np.hanning(n))) ** 2; best = max(best, 10 * np.log10(p[int(2000 * n / sr):].sum() + 1e-9))
        return float(best)
    vowel = high(x[int(t[a] * sr):int(t[b - 1] * sr)]); after = x[int(t[b - 1] * sr):int((t[b - 1] + 0.35) * sr)]
    noisy = (~voiced[:a]) & (db[:a] > top - 40)
    return {'f0': round(f), 'female': female, 'ms': round(1000 * float(t[b - 1] - t[a])), 'mid': at(.35, .6), 'early': at(.25, .45), 'breath_ms': int(5 * noisy[-60:].sum()), 'first_db': round(high(before) - vowel, 1), 'last_db': round(high(after) - vowel, 1)}

def choose(m, vowel, female):
    """Keeps, per vowel, the measuring limit at which this voice's words agree best."""
    m_ = {w: r for w, r in m.items() if len(r['mid']) == (6 if female else 5) and isinstance(r['mid'][0], list)}
    for w in set(m) - set(m_): m.pop(w)
    for v in set(vowel.values()):
        ws = [w for w in m_ if vowel.get(w) == v]
        if not ws: continue
        spread = [sum(np.median(np.abs(np.log(x) - np.median(np.log(x)))) for x in np.array([m_[w]['mid'][i] for w in ws]).T) for i in range(len(m_[ws[0]]['mid']))]
        i = int(np.nanargmin(spread)) if np.isfinite(spread).any() else 2
        for w in ws: m[w].update(mid=m[w]['mid'][i], early=m[w]['early'][i])
    for r in m.values():
        if isinstance(r['mid'][0], list): r.update(mid=r['mid'][2], early=r['early'][2])

def main():
    p = argparse.ArgumentParser(); p.add_argument('--wav', required=True); p.add_argument('--out', required=True); a = p.parse_args()
    lists = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pairs.json'))); words = lists['words']
    vowel = {}
    for w, s in words.items():
        v = [SAME.get(x.lstrip("'"), x.lstrip("'")) for x in s.split(' ')]; v = [x for x in v if x in MALE]
        if len(v) == 1: vowel[w] = v[0]
    pairs = [(g, x, y) for g, x, y in lists['candidates']] + [(None, *k.split('-')) for k in 'ship-sheep sit-seat fill-feel full-fool pull-pool hat-hut cat-cut bad-bed walk-work think-sink three-tree mouth-mouse hear-ear hold-old heat-eat thin-thing'.split()]
    faults, summary, values = [], {}, {}
    old = json.load(open(a.out))['values'] if os.path.exists(a.out) else {} # delete the file to measure again
    for voice in sorted(os.listdir(a.wav)):
        if voice.endswith('-fr') or voice.startswith('ff_'): continue
        m = old.get(voice, {})
        for f in [] if m else glob.glob(f'{a.wav}/{voice}/1.0/*.wav'):
            try: r = measure(f)
            except Exception as e: r = None
            if r: m[os.path.basename(f)[:-4]] = r
        values[voice] = m; female = np.median([r['f0'] for r in m.values()]) > 160; ref = FEMALE if female else MALE
        if voice not in old: choose(m, vowel, female)
        groups = collections.defaultdict(list)
        for w, v in vowel.items():
            if w in m and not words[w].endswith((' l', 'ŋ', ' n', ' m')) and not words[w].startswith(('w ', 'r ')) and np.isfinite(m[w]['mid']).all(): groups[v].append([*bark(m[w]['mid']), np.log(m[w]['ms'])])
        centre = {v: np.median(x, 0) for v, x in groups.items()}
        apart = {}
        for x, y in (('ɪ', 'iː'), ('ʊ', 'uː'), ('æ', 'ʌ'), ('æ', 'e'), ('ɜː', 'ɔː')):
            if x in centre and y in centre: apart[f'{x}/{y}'] = round(float(np.linalg.norm(centre[x][:2] - centre[y][:2]) / np.linalg.norm(bark(ref[x]) - bark(ref[y]))), 2)
        summary[voice] = {'f0': int(np.median([r['f0'] for r in m.values()])), 'apart': apart, 'vowels': {v: [int(1960 / (26.81 / (z + 0.53) - 1)) for z in c[:2]] + [int(np.exp(c[2]))] for v, c in centre.items()}}
        for g, x, y in pairs:
            if x not in m or y not in m: continue
            for w, o in ((x, y), (y, x)):
                why = None; vw, vo = vowel.get(w), vowel.get(o); sw, so = words[w].split(' '), words[o].split(' ')
                if vw and vo and vw != vo and vw in centre and vo in centre and 'əʊ' not in words[w] + words[o]:
                    key = f'{vw}/{vo}' if f'{vw}/{vo}' in apart else f'{vo}/{vw}'
                    here = lambda q: bark(m[q]['early' if words[q].endswith(' l') else 'mid'])
                    if words[w].endswith(' l') or words[w][0] in 'wr' or (words[w].endswith('k') and vw in ('ʊ', 'uː', 'ɔː', 'ɜː')): # these neighbours move the vowel: compare the two words with each other instead
                        gap = np.linalg.norm(here(w) - here(o)); need = 0.4 * np.linalg.norm(bark(ref[vw]) - bark(ref[vo]))
                        if gap < need and abs(np.log(m[w]['ms'] / m[o]['ms'])) < 0.25: why = 'the two words are nearly the same'
                    elif apart.get(key, 1) < 0.4: why = 'the voice hardly separates these vowels'
                    elif np.linalg.norm(here(w) - centre[vo][:2]) + 0.0 < np.linalg.norm(here(w) - centre[vw][:2]) - 0.3: why = 'the vowel is closer to the other one'
                elif (sw[0] == 'h' and sw[1:] == so) or (so[0] == 'h' and so[1:] == sw):
                    h, bare = (w, o) if sw[0] == 'h' and sw[1:] == so else (o, w)
                    if m[h]['first_db'] - m[bare]['first_db'] < 3: # no more breath with “h” than without: which one is wrong?
                        if w == h and m[h]['first_db'] < -12: why = 'no breath before the vowel'
                        if w == bare and m[bare]['first_db'] > -20: why = 'breath before the vowel'
                elif {sw[0], so[0]} == {'θ', 's'}:
                    if m[x if words[x][0] == 's' else y]['first_db'] - m[x if words[x][0] == 'θ' else y]['first_db'] < 3: why = '“th” is as loud as “s”'
                elif {sw[-1], so[-1]} == {'θ', 's'}:
                    if m[x if words[x][-1] == 's' else y]['last_db'] - m[x if words[x][-1] == 'θ' else y]['last_db'] < 3: why = '“th” is as loud as “s”'
                if why: faults.append({'voice': voice, 'pair': f'{x}-{y}', 'word': w, 'why': why})
        print(voice, summary[voice]['f0'], apart)
    json.dump({'voices': summary, 'faults': faults, 'values': values}, open(a.out, 'w'), ensure_ascii=False)
    print(len(faults), 'faults', collections.Counter((f['pair'], f['why']) for f in faults).most_common(40))

main()
