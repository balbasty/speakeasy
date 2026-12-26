import type { Read } from './apart.ts';

/** The version of the engine whose way of asking for weights was tried. The build stops with any other: run test/trial-check.test.ts and measure the memory again first. */
export const ENGINE_VERSION = '1.31.0-dev.20260914-8d85527a0';

/**
 * Looks like one long array, but holds nothing: each piece is read when the engine asks for it.
 * The engine only uses the length, `subarray` and `slice` of external data. If a later one did more, it would find an empty array and fail at once.
 */
export function lazyFile(size: number, read: Read): Uint8Array {
  let last: Uint8Array | null = null;
  // The engine copies a piece at once. So when it asks for the next one, the last can go, without waiting for the browser to tidy up.
  const piece = { value: (from = 0, to = size) => { if (last) release(last); return last = read(from, to); } };
  return Object.defineProperties(new Uint8Array(0), { byteLength: { value: size }, length: { value: size }, subarray: piece, slice: piece });
}

/** Gives the memory back now. The array is empty afterwards. */
export const release = ({ buffer }: Uint8Array) => { structuredClone(buffer, { transfer: [buffer as ArrayBuffer] }); };
