/**
 * A page of public/ as it should be with or without a part of the app that a build can leave out. What belongs to the part is in an element with its mark: a paragraph, a
 * point of a list, or a span for less. `words`: what no page may say without it.
 */
function withPart(html: string, mark: string, on: boolean, name: string, words: RegExp): string {
  const out = html.replace(new RegExp(String.raw`(\s*)<(p|li|span) ${mark}>([\s\S]*?)</\2>`, 'g'), (_, gap: string, tag: string, body: string) => (tag === 'span' ? gap + (on ? body : '') : on ? `${gap}<${tag}>${body}</${tag}>` : ''));
  if (out.includes(mark)) throw new Error(`A part for ${name} could not be read`);
  if (!on && words.test(out)) throw new Error(`A notice speaks of ${name}, which is off`);
  return out;
}
export const withCheck = (html: string, on: boolean) => withPart(html, 'data-check', on, 'the check of sounds', /check my sounds|forget my sounds/i);
/** The listening with marked answers. A notice of it would be ahead of the app where the content has none. */
export const withListening = (html: string, on: boolean) => withPart(html, 'data-listening', on, 'the listening with marked answers', /for (reading, )?listening/i);
export const withAcademic = (html: string, on: boolean) => withPart(html, 'data-academic', on, 'IELTS Academic', /Academic/);
export const withAnswers = (html: string, on: boolean) => withPart(html, 'data-answers', on, 'the examiner that answers', /answers what you ask/i);
