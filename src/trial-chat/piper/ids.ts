/** The number of each sound in the voice, from its settings file (en_GB-vctk-medium.onnx.json). Only the signs that eSpeak NG writes for British English. */
const IDS: Record<string, number> = {
  ' ': 3, '!': 4, ',': 8, '.': 10, ':': 11, '?': 13, b: 15, d: 17, f: 19, h: 20, i: 21, j: 22, k: 23, l: 24, m: 25, n: 26, p: 28, s: 31, t: 32, u: 33, v: 34, w: 35, z: 38, e: 18, a: 14, æ: 39, ð: 41, ŋ: 44, ɐ: 50, ɑ: 51, ɒ: 52, ɔ: 54, ə: 59, ɛ: 61, ɜ: 62, ɡ: 66, ';': 12, '̩': 144, x: 36, ɬ: 76, ʔ: 109, ɾ: 92, '̃': 141,
  ɪ: 74, ɹ: 88, ʃ: 96, ʊ: 100, ʌ: 102, ʒ: 108, ʲ: 119, 'ˈ': 120, 'ˌ': 121, 'ː': 122, θ: 126, aɪ: 161, aʊ: 162, ɔɪ: 163, eɪ: 164,
};
const GAP = 0, START = 1, END = 2;
/** What the voice takes in: a beginning, each sound with a gap after it, and an end. */
export function ids(sounds: string): number[] {
  const out = [START, GAP];
  for (const [s] of sounds.matchAll(/aɪ|aʊ|ɔɪ|eɪ|./gu)) { const id = IDS[s]; if (id !== undefined) out.push(id, GAP); }
  return [...out, END];
}
