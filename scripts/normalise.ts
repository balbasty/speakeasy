/** The words of a text, without capitals, marks and apostrophes. */
export const normalise = (text: string): string[] =>
  text.normalize('NFKC').toLowerCase().replace(/[’']/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
