/** Time used so far. It stands still while `since` is null. All times are in milliseconds. */
export interface Clock { used: number; since: number | null }
export const newClock = (): Clock => ({ used: 0, since: null });
export const elapsed = (c: Clock, now: number) => c.used + (c.since === null ? 0 : Math.max(0, now - c.since));
export const run = (c: Clock, now: number): Clock => (c.since === null ? { ...c, since: now } : c);
export const pause = (c: Clock, now: number): Clock => ({ used: elapsed(c, now), since: null });

/** Minutes and seconds, such as 4:05. */
export function minutes(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
/** The same in words, for screen readers and summaries. */
export function inWords(secs: number): string {
  const s = Math.max(0, Math.round(secs)), m = Math.floor(s / 60), r = s % 60, some = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  return [m && some(m, 'minute'), (r || !m) && some(r, 'second')].filter(Boolean).join(' ');
}
/** After the time is up there is a moment to finish the sentence. */
export const GRACE = 15;
/** What to say out loud as time passes: only twice, so that it does not disturb. */
export const notice = (left: number): string => (left <= 0 ? 'Time is up. Finish your sentence.' : left <= 60_000 ? 'One minute left.' : '');
