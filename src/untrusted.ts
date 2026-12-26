// Checks for data that anything may have written. The app and the trial pages use them. Nothing here may touch the storage or the address: src/app/boot.ts comes first.
export const is = <T,>(options: readonly T[]) => (x: unknown): x is T => options.includes(x as T);
export const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
export const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
export const list = <T,>(x: unknown, read: (o: Record<string, unknown>) => T | undefined, most = 5000): T[] =>
  (Array.isArray(x) ? x.slice(-most) : []).flatMap(o => { const v = isObject(o) ? read(o) : undefined; return v === undefined ? [] : [v]; });
export const quietly = <T,>(f: () => T): T | undefined => { try { return f(); } catch { return undefined; } }; // storage may be blocked or full
