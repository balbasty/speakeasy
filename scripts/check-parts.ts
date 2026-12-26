/** A page of public/ as it should be with or without the check of sounds. What belongs to the check is in an element with data-check: a paragraph, a point of a list, or a span for less. */
export function withCheck(html: string, on: boolean): string {
  const out = html.replace(/(\s*)<(p|li|span) data-check>([\s\S]*?)<\/\2>/g, (_, gap: string, tag: string, body: string) => (tag === 'span' ? gap + (on ? body : '') : on ? `${gap}<${tag}>${body}</${tag}>` : ''));
  if (out.includes('data-check')) throw new Error('A part for the check of sounds could not be read');
  if (!on && /check my sounds|forget my sounds/i.test(out)) throw new Error('The privacy notice speaks of the check of sounds, which is off');
  return out;
}
