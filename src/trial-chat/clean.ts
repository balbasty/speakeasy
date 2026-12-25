/**
 * Nobody is trusted here: not what is typed, not what was heard (it may be another person's voice), and not what a model makes of it.
 * All of it goes through `clean`, which keeps only what plain spoken English needs. What is left cannot be markup, an address, a
 * special token of the model (they all have “<”, “[” or the like), an invisible character, or the start of another person's turn.
 */
const ALLOWED = /[^\p{Script=Latin}0-9 .,!?'\-£€$%&:]/gu;
export function clean(raw: string, most: number): string {
  const t = raw.slice(0, 20_000).normalize('NFKC')
    .replace(/[\p{Cf}\p{M}\p{Cs}\p{Co}\p{Cn}]/gu, '') // invisible, turning the text round, or piled up on a letter. A word stays whole without them
    .replace(/[‘’‛´`]/g, "'").replace(/["“”„«»*]/g, '').replace(/[–—]/g, ' - ').replace(/;/g, ',')
    .replace(ALLOWED, ' ')
    .replace(/(?<!\d):|:(?!\d)/g, ' ') // only as in 9:30. “Examiner:” would look like a turn
    .replace(/([.,!?'\-£€$%&:])\1{3,}/g, '$1$1$1').replace(/\s+/g, ' ').replace(/ ([.,!?])/g, '$1').trim();
  return t.length <= most ? t : t.slice(0, most).replace(/\s+\S*$/, '');
}
/** A minute of quick speech is about 200 words. */
export const LONGEST_TURN = 1000;

/** What to show of an error, whatever was thrown. A worker that cannot start gives an event without a message. */
export function readable(e: unknown): string {
  const { message, type } = (e ?? {}) as { message?: unknown; type?: unknown };
  for (const x of [e, message]) if (typeof x === 'string' && x && !x.includes('[object')) return x.slice(0, 300);
  return typeof type === 'string' ? `The browser stopped a part of the engine without saying why (${type.slice(0, 40)}).` : 'Something went wrong, and the browser did not say what.';
}
