/** Checks files that come in parts. In a file of its own, because the app uses it too, and no file of the app holds the address of another site. */
import { PART } from './models.ts';
import type { FileCheck } from './models.ts';
import { PARTS } from './parts.ts';

export type Bytes = Uint8Array<ArrayBuffer>;
export async function hashIs(bytes: Bytes, sha256: string): Promise<boolean> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash].map(b => b.toString(16).padStart(2, '0')).join('') === sha256;
}
export const matches = async (bytes: Bytes, [size, sha256]: FileCheck) => bytes.length === size && hashIs(bytes, sha256);

/** The hash of each part. Hashing and saving copy their input, so they only ever get one part at a time. */
export const partHashes = ([size, sha256]: FileCheck): string[] => (size <= PART ? [sha256] : PARTS[sha256]!);
