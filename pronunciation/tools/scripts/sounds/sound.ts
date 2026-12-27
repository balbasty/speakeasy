/** Small audio helpers for the benchmark. */

export function readWav(file: Uint8Array): Float32Array {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let at = 12;
  while (view.getUint32(at) !== 0x64617461) at += 8 + view.getUint32(at + 4, true) + (view.getUint32(at + 4, true) % 2); // “data”
  const out = new Float32Array(Math.min(view.getUint32(at + 4, true), file.byteLength - at - 8) >> 1);
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(at + 8 + i * 2, true) / 32768;
  return out;
}

/** The same numbers every time for the same name. */
export function random(name: string): () => number {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), h | 1); h ^= h + Math.imul(h ^ (h >>> 7), h | 61); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; };
}
const normal = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export type Change = 'echo' | 'noise' | 'phone';
const RATE = 16000;
const power = (x: Float32Array) => x.reduce((s, v) => s + v * v, 0) / x.length;

/** echo: a live room (sound fades by 60 dB in 0.5 s, direct sound 3 dB above the echo). noise: 12 dB below the voice, more low than high. phone: 300 to 3400 Hz, uneven loudness flattened, a little noise. */
export function change(audio: Float32Array, kind: Change, name: string): Float32Array {
  const r = random(`${kind}/${name}`);
  const voice = power(audio.filter(x => Math.abs(x) > 0.01));
  if (kind === 'echo') {
    const tail = Float32Array.from({ length: RATE * 0.5 }, (_, i) => (i < 40 ? 0 : normal(r) * 10 ** ((-3 * i) / (RATE * 0.5))));
    const gain = Math.sqrt(0.5 / tail.reduce((s, v) => s + v * v, 0));
    const out = audio.slice();
    for (let i = 0; i < audio.length; i++) if (Math.abs(audio[i]!) > 1e-4) for (let j = 40; j < tail.length && i + j < out.length; j++) out[i + j]! += audio[i]! * tail[j]! * gain;
    return out;
  }
  const noise = new Float32Array(audio.length);
  for (let i = 1; i < noise.length; i++) noise[i] = 0.9 * noise[i - 1]! + normal(r);
  const add = (x: Float32Array, db: number) => { const g = Math.sqrt((voice / power(noise)) * 10 ** (-db / 10)); return x.map((v, i) => v + noise[i]! * g); };
  if (kind === 'noise') return add(audio, 12);
  const reach = 200, low = (hz: number, n: number) => (n === 0 ? (2 * hz) / RATE : Math.sin((2 * Math.PI * hz * n) / RATE) / (Math.PI * n)) * (0.5 + 0.5 * Math.cos((Math.PI * n) / reach));
  const filter = Float32Array.from({ length: 2 * reach + 1 }, (_, i) => low(3400, i - reach) - low(300, i - reach));
  const narrow = audio.map((_, i) => { let s = 0; for (let j = 0; j < filter.length; j++) s += (audio[i + j - reach] ?? 0) * filter[j]!; return s; });
  const peak = narrow.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-6);
  return add(narrow.map(x => (Math.sign(x) * Math.abs(x / peak) ** 0.8) / 2), 25);
}
