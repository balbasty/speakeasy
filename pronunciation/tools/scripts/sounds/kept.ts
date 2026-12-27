/** Reads the answers that listen.ts kept. */
import { readFileSync } from 'node:fs';
import type { Frames } from '../../src/ctc.ts';

export function kept(file: string, size: number): Frames {
  const b = readFileSync(file), x = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  return { count: x[0]!, size, data: Float32Array.from(x.subarray(1), v => v / 1000) };
}
