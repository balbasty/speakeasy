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
