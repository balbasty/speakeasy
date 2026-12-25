/**
 * Licence files break their lines after about 75 letters, which reads badly on a phone. This joins the lines of a paragraph
 * and drops the spaces before them, so that the screen decides where lines end. It changes no word.
 */
export function reflow(text: string): string {
  let out = '', before = '';
  for (const line of text.split('\n').map(l => l.trim())) {
    const goesOn = before.length >= 50 && line && !/^([-*•#=_>|]|\(?\w{1,3}[.)]\s|copyright\b|https?:)/i.test(line) && !/^[-=*_#]+$/.test(before);
    out += !out ? line : goesOn ? ` ${line}` : `\n${line}`;
    before = line;
  }
  return out;
}
