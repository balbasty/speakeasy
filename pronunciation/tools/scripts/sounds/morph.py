"""Makes sounds in between the two words of a pair, for the same synthetic voice: 0.wav is the first word, 8.wav the second. Needs numpy and scipy.
The two words are aligned in time, then the shape of the mouth sound (line spectral frequencies of a linear prediction filter), the loudness and the
length move step by step from one to the other. The voice source is mixed in the same way.

  python morph.py --wav FOLDER/alone --out FOLDER --voices bf_emma,cori_0 --pairs ship-sheep,sit-seat"""
import argparse, os
import numpy as np
from scipy.io import wavfile
from scipy.linalg import solve_toeplitz
from scipy.signal import lfilter

RATE, SIZE, HOP, ORDER, STEPS = 16000, 400, 80, 18, 8
WINDOW = np.hanning(SIZE + 1)[:-1]

def lsf(a):
    p, q = np.r_[a, 0] + np.r_[0, a[::-1]], np.r_[a, 0] - np.r_[0, a[::-1]]
    p, q = np.polydiv(p, [1, 1])[0], np.polydiv(q, [1, -1])[0]
    return np.sort([x for r in (np.roots(p), np.roots(q)) for x in np.angle(r) if x > 0])
def unlsf(w):
    poly = lambda ws: np.real(np.poly(np.exp(1j * np.r_[ws, -ws])))
    p, q = np.convolve(poly(w[::2]), [1, 1]), np.convolve(poly(w[1::2]), [1, -1])
    return ((p + q) / 2)[:-1]

def take_apart(x):
    x = np.r_[np.zeros(SIZE), x, np.zeros(SIZE)] + 1e-5 * np.random.default_rng(1).standard_normal(len(x) + 2 * SIZE)
    x = np.r_[x[0], x[1:] - 0.95 * x[:-1]]; out = []
    for i in range(0, len(x) - SIZE, HOP):
        f = x[i:i + SIZE] * WINDOW; r = np.correlate(f, f, 'full')[SIZE - 1:SIZE + ORDER]; r[0] *= 1.0001
        a = np.r_[1, -solve_toeplitz(r[:-1], r[1:])]; e = lfilter(a, 1, x[i:i + SIZE]); g = np.sqrt(np.mean((e * WINDOW) ** 2)) + 1e-9
        out.append((lsf(a), np.log(g), e / g, np.log(np.abs(np.fft.rfft(f, 512))[:200:4] + 1e-3)))
    return out

def align(a, b):
    A, B = np.array([f[3] for f in a]), np.array([f[3] for f in b]); d = np.linalg.norm(A[:, None] - B[None], axis=2); D = np.full((len(a) + 1, len(b) + 1), np.inf); D[0, 0] = 0
    for i in range(len(a)):
        for j in range(len(b)): D[i + 1, j + 1] = d[i, j] + min(D[i, j], D[i, j + 1] + 6, D[i + 1, j] + 6)
    i, j, path = len(a), len(b), []
    while i and j:
        path.append((i - 1, j - 1)); k = np.argmin([D[i - 1, j - 1], D[i - 1, j] + 6, D[i, j - 1] + 6]); i, j = i - (k != 2), j - (k != 1)
    return np.array(path[::-1], float)

def between(a, b, path, s):
    place = (1 - s) * path[:, 0] + s * path[:, 1]; n = int(place[-1]) + 1; keep = np.r_[True, np.diff(place) > 0]; out = np.zeros(n * HOP + SIZE)
    for t in range(n):
        i, j = (int(round(np.interp(t, place[keep], path[keep, k]))) for k in (0, 1)); fa, fb = a[i], b[j]
        filt = unlsf((1 - s) * fa[0] + s * fb[0]); gain = np.exp((1 - s) * fa[1] + s * fb[1]); source = fa[2] if s < 0.5 else fb[2]
        out[t * HOP:t * HOP + SIZE] += lfilter([1], filt, source * gain) * WINDOW * WINDOW # near enough: short frames, smooth filters
    return lfilter([1], [1, -0.95], out)

p = argparse.ArgumentParser(); [p.add_argument(f'--{x}', required=True) for x in ('wav', 'out', 'voices', 'pairs')]; o = p.parse_args()
for v in o.voices.split(','):
    for pair in o.pairs.split(','):
        def load(w):
            x = wavfile.read(f'{o.wav}/{v}/1.0/{w}.wav')[1] / 32768; on = np.flatnonzero(np.abs(x) > 0.01); return x[max(0, on[0] - 800):on[-1] + 800]
        a, b = (take_apart(load(w)) for w in pair.split('-')); path = align(a, b)
        for s in range(STEPS + 1):
            x = between(a, b, path, s / STEPS); os.makedirs(f'{o.out}/{v}/{pair}', exist_ok=True)
            wavfile.write(f'{o.out}/{v}/{pair}/{s}.wav', RATE, (np.r_[np.zeros(8000), x / np.abs(x).max() * 0.7, np.zeros(8000)] * 32767).astype(np.int16))
