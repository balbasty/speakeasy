export const RATE = 16000;

/** Changes the sample rate with a windowed-sinc low-pass filter, so high sounds do not fold back as noise. */
export function resample(input: Float32Array, from: number, to = RATE): Float32Array {
  if (from === to) return input.slice();
  const out = new Float32Array(Math.floor((input.length * to) / from));
  const cut = Math.min(1, to / from) * 0.95;
  const reach = Math.ceil(16 / cut);
  for (let i = 0; i < out.length; i++) {
    const centre = (i * from) / to;
    const first = Math.ceil(centre - reach), last = Math.floor(centre + reach);
    let sum = 0, weight = 0;
    for (let j = first; j <= last; j++) {
      const x = j - centre;
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x * cut) / (Math.PI * x * cut);
      const k = sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / reach));
      weight += k;
      if (j >= 0 && j < input.length) sum += input[j]! * k;
    }
    out[i] = sum / weight;
  }
  return out;
}

export function join(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Cuts silence before and after the voice, keeping a short margin so quiet first and last sounds stay. Null if there is no voice.
    The margin matters: with 0.7 s of silence Moonshine writes nothing at all for a single word. */
export function trim(audio: Float32Array, rate = RATE, margin = 0.2): Float32Array | null {
  const step = Math.round(rate / 50);
  const levels: number[] = [];
  for (let i = 0; i + step <= audio.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j++) sum += audio[j]! ** 2;
    levels.push(Math.sqrt(sum / step));
  }
  const peak = Math.max(0, ...levels);
  if (peak < 0.004) return null;
  // Quiet sounds such as “th” and “s” are far below the peak, so the limit follows the room noise when it can.
  const room = levels.toSorted((a, b) => a - b)[Math.floor(levels.length / 10)]!;
  const limit = Math.min(peak * 0.3, Math.max(peak * 0.03, room * 3));
  const loud = (l: number) => l > limit;
  const first = levels.findIndex(loud), last = levels.findLastIndex(loud);
  return audio.slice(Math.max(0, first * step - Math.round(margin * rate)), Math.min(audio.length, (last + 1) * step + Math.round(margin * rate)));
}

/** A 16-bit WAV file, which every browser can play. */
export function wav(audio: Float32Array, rate = RATE): ArrayBuffer {
  const view = new DataView(new ArrayBuffer(44 + audio.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + audio.length * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, audio.length * 2, true);
  audio.forEach((x, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return view.buffer;
}
