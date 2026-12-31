import { gapsOf, wordCount } from '../src/app/lib/paper.ts';
import { TWICE, blocksOf, inStretches, isOnce, type Block, type Exam, type TwicePart } from '../src/app/lib/types.ts';
import { LETTERS, saidIn, type Tools } from './check-heard.ts';
import { blocksFormat, has, openly, recordingFormat, shownIn } from './check-once.ts';

type Obj = Record<string, unknown>;
interface Section { kind: Block['type']; from: number; to: number; look?: number }
/** Each part: who speaks, the words of a recording, or of both sections together, and the questions of each section. `look`: the seconds to read them. All from the specification of the exam. */
const PART: Record<TwicePart, { speakers: [least: number, most: number]; words: [least: number, most: number]; sections: Section[] }> = {
  clips: { speakers: [1, 2], words: [60, 90], sections: Array.from({ length: 10 }, (_, i) => ({ kind: 'choose', from: i + 1, to: i + 1 })) },
  exchange: { speakers: [2, 3], words: [650, 800], sections: [{ kind: 'gaps', from: 1, to: 3, look: 20 }, { kind: 'choose', from: 4, to: 10, look: 40 }] },
  account: { speakers: [1, 1], words: [460, 600], sections: [{ kind: 'gaps', from: 1, to: 10, look: 60 }] },
};
const MANY = 1000, READ = 60, CHECK = 30, AT_LEAST = 4; // `AT_LEAST`: short recordings of one person in a set, and of two

/** Checks the form of a listening made of stretches where everything is heard twice: docs/CONTENT.md. `rule`: the minutes of the parts, and of all of it. */
export function twiceFormat(e: Obj, tools: Tools, rule: { minutes: readonly number[]; whole: number }) {
  const { bad, obj, text, line, texts, list, exercise } = tools, known = new Map<TwicePart, Map<string, { from: number; to: number; kind: string; look: unknown; who: string; subject: string; people: number }>>(), subjects = new Map<string, string>();
  for (const phase of TWICE) {
    const led = phase !== 'clips', own = new Map(); known.set(phase, own);
    list(obj(e[phase], phase, ['items']).items, `${phase}.items`, 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'subject', ...(led ? ['context', 'look'] : []), 'recording', 'questions']); exercise(k.id, `${p}.id`); const title = text(k.title, `${p}.title`), subject = text(k.subject, `${p}.subject`); if (led) line(k.context, `${p}.context`);
      if (/[.]$/.test(title)) bad(`${p}.title`, 'must have no full stop');
      const { said, people } = recordingFormat(k.recording, `${p}.recording`, PART[phase].speakers, tools), { numbers, kinds } = blocksFormat(k.questions, `${p}.questions`, said, ['gaps', 'choose'], tools, true);
      if (kinds.length > 1) bad(`${p}.questions`, 'must be of one kind');
      if (Array.isArray(k.questions)) for (const q of k.questions as Obj[]) if (q?.type === 'gaps') { const l = q.limit as Obj | undefined; if (l?.words !== 2 || l.number !== true) bad(`${p}.questions[0].limit`, 'must be two words and a number'); }
      own.set(String(k.id), { from: Number(numbers[0]), to: Number(numbers.at(-1)), kind: String(kinds[0]), look: k.look, who: JSON.stringify(people), subject, people: people.length });
    });
  }

  const h = obj(e.heard, 'heard', ['plays', 'minutes', 'parts', 'sets', 'pauses', 'lines']); if (h.plays !== 2) bad('heard.plays', 'must be 2'); if (h.minutes !== rule.whole) bad('heard.minutes', `must be ${rule.whole}`);
  list(h.parts, 'heard.parts', TWICE.length, TWICE.length, (x, p) => { const i = Number(/\d+/.exec(p)), o = obj(x, p, ['phase', 'minutes', ...['here', 'name'].filter(f => has(x, f))]); if (o.phase !== TWICE[i]) bad(`${p}.phase`, `must be “${TWICE[i]}”`); if (o.minutes !== rule.minutes[i]) bad(`${p}.minutes`, `must be ${rule.minutes[i]}`); if (o.here !== undefined && !(Number.isInteger(o.here) && Number(o.here) > 0 && Math.abs(Number(o.here) - Number(o.minutes)) <= 3)) bad(`${p}.here`, 'must be whole minutes, near those of the exam'); if (o.name !== undefined) text(o.name, `${p}.name`); });
  const secs = (x: unknown, p: string) => { if (!(Number.isInteger(x) && Number(x) > 0 && Number(x) <= 60)) bad(p, 'must be seconds, 60 at most'); return Number(x); }, three = (x: unknown, p: string) => list(x, p, TWICE.length, TWICE.length, secs);
  const pauses = obj(h.pauses, 'heard.pauses', ['start', 'read', 'own', 'between', 'after', 'check']); for (const f of ['start', 'read', 'own']) secs(pauses[f], `heard.pauses.${f}`); for (const f of ['between', 'after']) three(pauses[f], `heard.pauses.${f}`);
  if (pauses.read !== READ) bad('heard.pauses.read', `must be ${READ}, as in the exam`); if (three(pauses.check, 'heard.pauses.check').at(-1) !== CHECK) bad('heard.pauses.check', `must end with ${CHECK}, as in the exam`);
  const l = obj(h.lines, 'heard.lines', ['opening', 'clips', 'ends', 'over']); list(l.opening, 'heard.lines.opening', 1, 3, line); const first = line(l.clips, 'heard.lines.clips'); if (first && !first.startsWith('Part 1. ')) bad('heard.lines.clips', 'must begin with “Part 1.”'); list(l.ends, 'heard.lines.ends', TWICE.length, TWICE.length, line); line(l.over, 'heard.lines.over');
  const used = new Map<string, string>();
  list(h.sets, 'heard.sets', 1, MANY, (x, p) => {
    const o = obj(x, p, ['id', ...TWICE]); exercise(o.id, `${p}.id`);
    for (const phase of TWICE) {
      const { sections } = PART[phase], own = texts(o[phase], `${p}.${phase}`, sections.length, sections.length).flatMap(y => { const it = known.get(phase)!.get(y); if (!it) bad(`${p}.${phase}`, `there is no “${y}”`); if (used.has(y)) bad(`${p}.${phase}`, `“${y}” is already in ${used.get(y)}`); used.set(y, String(o.id)); return it ? [{ ...it, id: y }] : []; });
      own.forEach((y, i) => {
        const s = sections[i]!; if (y.from !== s.from || y.to !== s.to) bad(y.id, `must have ${s.from === s.to ? `question ${s.from}` : `questions ${s.from} to ${s.to}`}`); if (y.kind !== s.kind) bad(y.id, `must have “${s.kind}”`); if (y.look !== s.look) bad(y.id, `must have “look”: ${s.look}`);
        if (phase === 'exchange' && i && (y.who !== own[0]!.who || y.subject !== own[0]!.subject)) bad(y.id, `must have the speakers and the subject of ${own[0]!.id}`);
        if (phase === 'exchange' && i) return; const about = y.subject.toLowerCase(); if (subjects.has(about)) bad(y.id, `is about “${about}”, like ${subjects.get(about)}`); subjects.set(about, y.id);
      });
      if (phase === 'clips') { const two = own.filter(y => y.people > 1).length; if (two < AT_LEAST || own.length - two < AT_LEAST) bad(`${p}.clips`, `has ${two} with two people and ${own.length - two} with one, and needs at least ${AT_LEAST} of each`); }
    }
  });
  for (const [phase, all] of known) for (const y of all.keys()) if (!used.has(y)) bad(`${phase}.items`, `“${y}” is in no set`);
}

/** Lengths, and what would let somebody answer without listening: see docs/CONTENT.md. */
export function checkTwice(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void) {
  const { heard } = exam; if (!heard || !inStretches(heard) || isOnce(heard)) return;
  const { lines: l } = heard, stretches = TWICE.flatMap(p => exam[p]!.items), narrator = [...l.opening, l.clips, ...l.ends, l.over, ...stretches.flatMap(x => (x.context ? [x.context] : []))], texts = new Map<string, string>();
  for (const x of narrator) if (!/[.!?]$/.test(x.text)) bad(x.id, 'has no full stop at the end');
  for (const x of [...narrator, ...stretches.map(y => ({ id: y.recording.id, text: saidIn(y.recording) }))]) { const same = texts.get(x.text.toLowerCase()); if (same) bad(x.id, `says the same as ${same}`); texts.set(x.text.toLowerCase(), x.id); }
  for (const s of heard.sets) {
    TWICE.forEach((phase, k) => {
      const own = s[phase].map(id => exam[phase]!.items.find(x => x.id === id)!), page = own.flatMap(x => blocksOf(x).flatMap(shownIn)), answers = own.flatMap(x => blocksOf(x).flatMap(q => (q.type === 'gaps' ? gapsOf(q) : []))), { words, sections } = PART[phase];
      if (phase === 'clips') for (const x of own) amount(`${x.id}, in words`, wordCount(saidIn(x.recording)), ...words); else amount(`${s.id} ${phase}, in words`, own.reduce((n, x) => n + wordCount(saidIn(x.recording)), 0), ...words);
      own.forEach((x, i) => {
        openly(x, page, answers, bad, amount); if (!x.context) return; const { from, to } = sections[i]!;
        if (!x.context.text.includes(`questions ${from} to ${to}`)) bad(x.context.id, `must name questions ${from} to ${to}`); if (!i && !x.context.text.startsWith(`Part ${k + 1}. `)) bad(x.context.id, `must begin with “Part ${k + 1}.”`); if (/\b(?:seconds?|minutes?)\b/i.test(x.context.text)) bad(x.context.id, 'must not say how long the time to look is');
      });
      const asked = own.flatMap(x => blocksOf(x).flatMap(q => (q.type === 'choose' ? q.items : []))), right = asked.map(i => i.answer).join('');
      if (right) for (const y of LETTERS) amount(`${s.id} ${phase}: times that “${y}” is right`, [...right].filter(x => x === y).length, 2, phase === 'clips' ? 4 : 3); if (/(.)\1\1/.test(right)) bad(`${s.id} ${phase}`, `the same letter is right three times in a row: ${right}`);
      if (phase === 'exchange') for (const [what, n] of [['questions', asked.filter(i => i.ask?.endsWith('?')).length], ['sentences to finish', asked.filter(i => i.ask?.endsWith('…')).length]] as const) amount(`${s.id} ${phase}: ${what}`, n, 2, 5);
    });
  }
}
