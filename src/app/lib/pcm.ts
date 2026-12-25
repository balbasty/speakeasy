import { RATE } from '../../audio.ts';

/**
 * Turns microphone sound into 16 kHz, 16-bit samples while it comes in, with the same filter as `resample` in src/audio.ts.
 * Five minutes then take 10 MB. The raw sound would take 60 MB, and twice that while it is put together.
 */
export class Downsampler {
  private kept = new Float32Array(0);
  private first = 0; // where `kept` begins in the whole recording
  private made = 0; // samples given back so far
  private readonly cut: number;
  private readonly reach: number;
  private readonly filters = new Map<number, Float32Array>(); // one for each place an output sample can fall between two input samples
  constructor(private readonly from: number, private readonly to = RATE) {
    this.cut = Math.min(1, to / from) * 0.95;
    this.reach = Math.ceil(16 / this.cut);
  }
  private filter(part: number): Float32Array {
    let f = this.filters.get(part);
    if (!f) {
      f = Float32Array.from({ length: 2 * this.reach + 1 }, (_, i) => {
        const x = i - this.reach - part / this.to;
        if (Math.abs(x) >= this.reach) return 0;
        return (x === 0 ? 1 : Math.sin(Math.PI * x * this.cut) / (Math.PI * x * this.cut)) * (0.5 + 0.5 * Math.cos((Math.PI * x) / this.reach));
      });
      const sum = f.reduce((a, b) => a + b, 0);
      this.filters.set(part, f = f.map(k => k / sum));
    }
    return f;
  }
  push(input: Float32Array, last = false): Int16Array<ArrayBuffer> {
    const all = new Float32Array(this.kept.length + input.length);
    all.set(this.kept); all.set(input, this.kept.length);
    const total = this.first + all.length, out: number[] = [];
    for (;;) {
      const at = this.made * this.from, whole = Math.floor(at / this.to);
      if (last ? whole >= total : whole + this.reach >= total) break;
      const f = this.filter(at - whole * this.to), start = whole - this.reach - this.first;
      let sum = 0;
      for (let i = Math.max(0, -start); i < f.length && start + i < all.length; i++) sum += all[start + i]! * f[i]!;
      out.push(Math.max(-1, Math.min(1, sum)) * 32767);
      this.made++;
    }
    const drop = Math.min(all.length, Math.max(0, Math.floor((this.made * this.from) / this.to) - this.reach - this.first));
    this.kept = all.slice(drop);
    this.first += drop;
    return Int16Array.from(out);
  }
  /** What is left when the recording ends. */
  end(): Int16Array<ArrayBuffer> { return this.push(new Float32Array(0), true); }
}

/** A 16-bit WAV file, which every browser can play. The samples are not copied. */
export function wavBlob(parts: Int16Array<ArrayBuffer>[], rate = RATE): Blob {
  const bytes = parts.reduce((n, p) => n + p.byteLength, 0), view = new DataView(new ArrayBuffer(44));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + bytes, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, bytes, true);
  return new Blob([view.buffer, ...parts], { type: 'audio/wav' });
}
