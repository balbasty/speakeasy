/** Cuts the silence at both ends, but keeps a short margin so that no sound is clipped. */
export function trim(samples: Float32Array, rate: number): Float32Array {
  const step = Math.round(rate / 100);
  const level: number[] = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j++) sum += samples[j]! ** 2;
    level.push(Math.sqrt(sum / step));
  }
  const floor = Math.max(...level) * 0.01;
  const start = Math.max(0, level.findIndex((v) => v > floor) - 8) * step;
  const end = Math.min(samples.length, (level.findLastIndex((v) => v > floor) + 16) * step);
  return samples.slice(start, end);
}

/** A text is made in pieces of a few sentences, with a short rest between them, and a longer one before a new paragraph. */
export const LONG = 330; // letters
const REST = 0.35, PARAGRAPH = 0.7; // seconds
export function pieces(text: string): { input: string; rest: number }[] {
  const out: { input: string; rest: number }[] = [];
  for (const paragraph of text.split('\n\n')) {
    let rest = PARAGRAPH;
    for (const s of paragraph.split(/(?<=[.!?]"?) /)) {
      if (rest !== PARAGRAPH && out.at(-1)!.input.length + s.length < LONG - 60) out.at(-1)!.input += ` ${s}`; else out.push({ input: s, rest });
      rest = REST;
    }
  }
  return out;
}

/** `rests`: the seconds before each part, apart from the first. `lead`: the seconds of silence before everything. `starts`: where each part begins, in seconds. */
export function joined(parts: readonly Float32Array[], rests: readonly number[], rate: number, lead = 0): { all: Float32Array; starts: number[] } {
  const gaps = parts.map((_, i) => Math.round(rate * (i ? rests[i] ?? 0 : lead))), all = new Float32Array(parts.reduce((n, p, i) => n + gaps[i]! + p.length, 0)), starts: number[] = [];
  let at = 0;
  parts.forEach((p, i) => { at += gaps[i]!; starts.push(at / rate); all.set(p, at); at += p.length; });
  return { all, starts };
}

/** Brings each voice to the same loudness, so that no speaker is louder than another. All turns of one voice get the same gain: what is said more quietly stays so. */
export function evened(turns: readonly { voice: string; sound: Float32Array }[], target: number, rate: number, loudnessOf: (sound: Float32Array) => number): Float32Array[] {
  const gains = new Map([...new Set(turns.map((t) => t.voice))].map((voice) =>
    [voice, 10 ** ((target - loudnessOf(joined(turns.filter((t) => t.voice === voice).map((t) => t.sound), [], rate).all)) / 20)]));
  return turns.map((t) => t.sound.map((x) => x * gains.get(t.voice)!));
}

/** A plain tone. It comes and goes in 10 ms, because a tone that is cut off clicks. */
export function toneOf({ hz, secs, loud = 1 }: { hz: number; secs: number; loud?: number }, rate: number): Float32Array {
  const length = Math.round(secs * rate), soft = rate / 100;
  return Float32Array.from({ length }, (_, i) => 0.3 * loud * Math.sin((2 * Math.PI * hz * i) / rate) * Math.min(1, i / soft, (length - 1 - i) / soft));
}
