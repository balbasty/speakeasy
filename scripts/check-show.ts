import { wordsOf } from './check-content.ts';
import type { Exam } from '../src/app/lib/types.ts';

/** How much there is to tap and to look at: see `Scripted` in check-content.ts. */
interface Much { pictures: number; cards: number; asks: [picture: number, card: number]; look: number; questions: number; chats: number }
type Bad = (p: string, what: string) => void;
/** The letters must not cover each other, also on a phone that is 320 wide: there a picture is about 288 wide, and a thing to tap 44. In units of a picture that is 400 wide. */
const APART = 60, EDGE = 30;
const SMALL = new Set('a an and are at can comes do does for find from has have he her his i in is it its me next now number of on or point room she show some that the there they this to under what where which who with you picture'.split(' '));
const UNITS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** A number from 1 to 99 as it is said. */
export const spelt = (n: number): string => (n < 20 ? UNITS[n]! : `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${UNITS[n % 10]}` : ''}`);

const FIRSTS: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
/** A day of the month as it is said: “twenty-first”. */
export const nth = (n: number): string => spelt(n).replace(/[a-z]+$/, w => FIRSTS[w] ?? (w.endsWith('y') ? `${w.slice(0, -1)}ieth` : `${w}th`));
/** What is said for what stands on a card: “13”, “7:45”, “21st” or “3 May”. Nothing for a word, which a request may also describe. */
export function saidFor(name: string): string | null {
  const time = /^(\d{1,2}):(00|15|30|45)$/.exec(name), day = /^(\d{1,2})(?:st|nd|rd|th)$/.exec(name), date = /^(\d{1,2}) ([A-Z][a-z]+)$/.exec(name);
  if (time) { const h = Number(time[1]); return { '00': `${spelt(h)} o'clock`, 15: `quarter past ${spelt(h)}`, 30: `half past ${spelt(h)}`, 45: `quarter to ${spelt((h % 12) + 1)}` }[time[2]!]!; }
  return day ? nth(Number(day[1])) : date ? `${nth(Number(date[1]))} of ${date[2]}` : /^\d+$/.test(name) ? spelt(Number(name)) : null;
}
/** Words that say where something is. On a map they are what a request asks for, so what is told of the right place says it in another way, whatever is told of the others. */
const WHERE = new Set('near opposite behind front along across between end past'.split(' '));

/** The parts of an easy conversation: things to tap, questions about a picture, and questions for the examiner. */
export function checkShow(exam: Exam, much: Much | undefined, bad: Bad, amount: (p: string, n: number, least: number, most?: number) => void, words: (p: string, text: string, range: [number, number]) => void, model: [number, number]): void {
  const sets = exam.show?.sets ?? [], m = much ?? { pictures: 0, cards: 0, asks: [0, 0], look: 0, questions: 0, chats: 0 };
  amount('show pictures', sets.filter(s => s.scene).length, m.pictures); amount('show cards', sets.filter(s => !s.scene).length, m.cards);
  for (const s of sets) {
    amount(s.id, s.asks.length, m.asks[s.scene ? 0 : 1]);
    if (s.spots.length < s.asks.length + 2) bad(s.id, 'needs two more things to tap than requests, or the last ones are found by leaving out the others');
    for (const { ask, answer } of s.asks) {
      const right = s.spots.find(o => o.name === answer); if (!right) continue;
      if (/\d/.test(ask.text)) bad(ask.id, 'has a number in figures');
      if (!right.tell) { // a card. What is said is what stands there, or the request needs something else than hearing it
        const said = saidFor(answer), says = (what: string) => new RegExp(`(?<![-\\w])${what}(?![-\\w])`, 'i').test(ask.text); if (said && !says(said)) bad(ask.id, `does not say “${said}”`);
        for (const o of s.spots) { const other = saidFor(o.name); if (o.name !== answer && (other ? says(other) : ask.text.includes(`to ${o.name}.`))) bad(ask.id, `names “${o.name}”, which is wrong`); }
        continue;
      }
      // Whoever cannot see the picture hears what each letter stands at. A word of the request there would give it away, unless another letter has it too.
      const own = wordsOf(right.tell), hour = (name: string, tell = '') => (/^\d/.test(tell) ? saidFor(tell.split('.')[0]!) : null) ?? name;
      for (const w of new Set(wordsOf(ask.text))) if (WHERE.has(w) && own.includes(w)) bad(ask.id, `“${w}” is told of ${answer} too`);
      if (/o'clock|half past|quarter (?:past|to)/.test(ask.text) && /^\d/.test(right.tell) && !ask.text.includes(hour(answer, right.tell))) bad(ask.id, `says another time than ${answer} has`);
      for (const w of new Set(wordsOf(ask.text))) if (!SMALL.has(w) && own.some(x => x === w || x === `${w}s` || `${x}s` === w) && !s.spots.some(o => o !== right && wordsOf(o.tell ?? '').includes(w))) bad(ask.id, `“${w}” stands only in what is told of ${answer}, so nobody needs to understand it`);
    }
    if (s.scene) for (const [i, a] of s.spots.entries()) {
      const at = (o: typeof a) => [o.x! * 4, o.y! * 3] as const, [x, y] = at(a); if (x < EDGE || x > 400 - EDGE || y < EDGE || y > 300 - EDGE) bad(s.id, `${a.name} is too near the edge`);
      for (const b of s.spots.slice(i + 1)) { const [u, v] = at(b); if (Math.hypot(x - u, y - v) < APART) bad(s.id, `${a.name} and ${b.name} are too near each other: ${Math.round(Math.hypot(x - u, y - v))}, but ${APART} is the least`); }
    }
  }
  const pictures = exam.look?.pictures ?? []; amount('look.pictures', pictures.length, m.look);
  for (const p of pictures) { amount(p.id, p.questions.length, m.questions); for (const q of p.questions) { if (!q.ask.text.endsWith('?')) bad(q.ask.id, 'is not a question'); words(`${q.id} model`, q.model, model); } }
  const chats = exam.question?.chats ?? []; amount('question.chats', chats.length, m.chats);
  for (const c of chats) {
    const said = new Set([...c.replies.map(r => r.line), ...exam.question!.other].map(l => l.text)); if (!c.prompt.text.endsWith('?')) bad(c.prompt.id, 'does not invite a question');
    for (const r of c.replies) if (r.line.text.includes('?')) bad(r.line.id, 'asks something back, and nobody answers');
    c.model.forEach((t, i) => { if (t.who !== (i % 2 ? 'examiner' : 'you')) bad(`${c.id} turn ${i + 1}`, 'is the wrong speaker’s'); if (t.who === 'examiner' && !said.has(t.text)) bad(c.id, `the examiner never says “${t.text}”`); if (t.who === 'you' && !t.text.endsWith('?')) bad(c.id, `“${t.text}” is not a question`); });
  }
}
