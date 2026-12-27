export function median(xs: number[]): number {
  const s = xs.toSorted((a, b) => a - b), m = s.length >> 1;
  return !s.length ? 0 : s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
