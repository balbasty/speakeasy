/** Numbers and signs as words, the British way, as eSpeak NG would say “pound four point five zero” and “three km”: “1,250” is “one thousand two hundred and fifty”, “1995” is “nineteen ninety five”, “£2.50” is “two pounds fifty”. */
const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export function cardinal(n: number): string {
  if (n < 20) return SMALL[n]!;
  if (n < 100) return TENS[Math.floor(n / 10) - 2]! + (n % 10 ? ` ${SMALL[n % 10]}` : '');
  if (n < 1000) return `${SMALL[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${cardinal(n % 100)}` : ''}`;
  for (const [size, name] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']] as const) if (n >= size) { const rest = n % size; return `${cardinal(Math.floor(n / size))} ${name}${rest ? ` ${rest < 100 ? 'and ' : ''}${cardinal(rest)}` : ''}`; }
  return '';
}
const ODD: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const last = (words: string, change: (w: string) => string) => words.replace(/[a-z]+$/, change);
export const ordinal = (n: number) => last(cardinal(n), w => ODD[w] ?? (w.endsWith('y') ? `${w.slice(0, -1)}ieth` : `${w}th`));
export function year(n: number): string {
  const [a, b] = [Math.floor(n / 100), n % 100];
  if (n < 1100 || n > 2099 || (n >= 2000 && n < 2010)) return cardinal(n);
  return `${cardinal(a)} ${b === 0 ? 'hundred' : b < 10 ? `oh ${cardinal(b)}` : cardinal(b)}`;
}
const whole = (t: string) => { const d = t.replace(/,/g, ''); return d.length > 12 || /^0\d/.test(d) ? digits(d) : cardinal(Number(d)); }, digits = (t: string) => [...t].map(d => SMALL[Number(d)]).join(' ');
const plural = (words: string) => last(words, w => (w.endsWith('y') ? `${w.slice(0, -1)}ies` : /[sx]$/.test(w) ? `${w}es` : `${w}s`));
const MONEY: Record<string, [string, string, string]> = { '£': ['pound', 'pounds', 'pence'], '$': ['dollar', 'dollars', 'cents'], '€': ['euro', 'euros', 'cents'] };
const SHORT = { m: ' million', bn: ' billion', k: ' thousand' }, UNITS: Record<string, string> = { km: 'kilometres', cm: 'centimetres', mm: 'millimetres', kg: 'kilos', '°C': 'degrees', '°': 'degrees', mins: 'minutes', hrs: 'hours', mph: 'miles an hour', GB: 'gigabytes' };
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';

export function inWords(text: string): string {
  const N = String.raw`\d{1,3}(?:,\d{3})+|\d+`;
  return text
    .replace(/(?<=[£$€]\d[\d,.]*)(m|bn|k)\b/g, (_, s: 'm' | 'bn' | 'k') => SHORT[s])
    .replace(/([£$€])(\d+\.\d+) (thousand|million|billion)/g, (_, sign: string, a, more) => `${a} ${more} ${MONEY[sign]![1]}`)
    .replace(new RegExp(String.raw`(?<=\d ?)(?:${Object.keys(UNITS).join('|')})\b(?!')`, 'g'), u => ` ${UNITS[u]}`).replace(/\bNo\. ?(?=\d)/g, 'number ')
    .replace(/(\d ?[ap]\.?m\b\.?) ?[-–] ?(?=\d)/gi, '$1 to ')
    .replace(new RegExp(String.raw`([£$€])(${N})(?:\.(\d\d))?(?!\d)(?: (hundred|thousand|million|billion))?`, 'g'), (_, sign: string, a: string, b?: string, more?: string) => {
      const [one, many, small] = MONEY[sign]!, n = whole(a), left = b && Number(b) ? cardinal(Number(b)) : '';
      return more ? `${n} ${more} ${many}` : n === 'zero' && left ? `${left} ${small}` : `${n} ${n === 'one' ? one : many}${left && ` ${left}`}`;
    })
    .replace(/\b(\d{1,2})[:.](\d\d)(?= ?(?:am|pm|a\.m|p\.m|o'clock)\b)|\b(\d{1,2}):(\d\d)\b/gi, (_, a, b, c, d) => clock(Number(a ?? c), Number(b ?? d)))
    .replace(/(?<=\b(?:at|by|until|till|before|after|from|about|around|past|to) )(\d|1[0-2])\.([0-5]\d)(?![\d%]| (?:million|per|percent|metres|miles|kilos|hours))/gi, (_, a, b) => clock(Number(a), Number(b)))
    .replace(/\b(\d{1,2})\s?([apAP])(?:[mM]\b|\.[mM]\b(?:\.(?= [a-z]|[,;:?!]))?)/g, (_, a: string, h: string) => `${cardinal(Number(a))} ${h.toUpperCase()}M`)
    .replace(/(?<=\w )([ap])(?:m\b|\.m\b(?:\.(?= [a-z]|[,;:?!]))?)(?<!\bam)/g, (_, h: string) => `${h.toUpperCase()}M`)
    .replace(new RegExp(String.raw`\b(\d{1,2})(?:st|nd|rd|th)? (?=${MONTH}\b)`, 'g'), (_, a) => `the ${ordinal(Number(a))} of `).replace(/\bthe the /g, 'the ')
    .replace(/\b(\d+)(?:st|nd|rd|th)\b/g, (_, a) => ordinal(Number(a)))
    .replace(/\b(1[1-9]\d\d|20\d\d)(s?)\b(?!,\d)/g, (_, a, s) => { const y = year(Number(a)); return s ? plural(y) : y; })
    .replace(/(?<![\d.])'?(\d0)'?s\b/g, (_, a) => plural(cardinal(Number(a))))
    .replace(new RegExp(String.raw`(${N})\.(\d+)`, 'g'), (_, a, b) => `${whole(a)} point ${digits(b)}`)
    .replace(/(\d) ?[-–] ?(?=\d)/g, '$1 to ').replace(new RegExp(N, 'g'), whole)
    .replace(/(?<=\d)\/(?=\d)/g, ' ').replace(/%/g, ' percent').replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/@/g, ' at ');
}
const clock = (h: number, m: number) => `${cardinal(h)}${m ? ` ${m < 10 ? 'oh ' : ''}${cardinal(m)}` : " o'clock"}`;
