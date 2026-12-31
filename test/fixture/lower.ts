import type { Exam, Passage, Questions, ReadingPaper } from '../../src/app/lib/types.ts';
import { asker, filled, talk, times } from './sections.ts';
import { withTiers } from './tiers.ts';

/** The made-up Skills for English at B1: ten short texts with one question each, shorter texts after them, sentences that are completed with words from a list, and other times and lengths. */
const several = (s: number): ReadingPaper => {
  const id = `ten-${s}`, { said, choose } = asker(id, s), right = ['bacabcacbb', 'cabbcabaca'][s - 1]!, KIND = ['text message', 'sign', 'notice', 'advert', 'email'];
  const questions = times(10, (t): Questions => ({ ...choose(t, right[t - 1]!, 'abc'), from: String(t) }));
  return { id, title: `Fake ten texts ${s}`, subject: `fake ten ${s}`, questions, texts: times(10, (t): Passage => ({ letter: String(t), kind: KIND[t % 5]!, title: `Fake note ${s}.${t}`, text: filled(`${said.get(t)} ${talk}`, 50) })) };
};
const letters = [...'ABCDE'], where = ['CAEBC', 'DBEAC'];
const about = (said: Map<number, string>, s: number, first: number, more: number, each: number) => letters.map((l, i) => filled([...[...where[s - 1]!].flatMap((x, k) => (x === l ? [said.get(first + k)] : [])), said.get(more + i), talk].join(' '), each)).join('\n\n');
const inform = (s: number): ReadingPaper => {
  const id = `sheet-${s}`, { said, agree, choose, match } = asker(id, s), verdicts = agree(1, ['tfxtx', 'xtfft'][s - 1]!);
  const second = s === 1 ? choose(6, 'cabac', 'abc') : match(6, [...where[1]!], 'Which paragraph is about this?', letters.map(letter => ({ letter })), n => `a fake example of number ${n}`);
  const text = s === 1 ? times(5, i => filled(`# Fake step ${i}\n${said.get(i)} ${said.get(5 + i)} ${talk}`, 68)).join('\n\n') : about(said, s, 6, 1, 65);
  return { id, title: `Fake sheet ${s}`, subject: `fake sheet ${s}`, texts: [{ kind: 'leaflet', title: `Fake sheet ${s}`, ...(s === 2 && { lettered: true }), text }], questions: [verdicts, second] };
};
/** In the order of the alphabet, and the first five are right. */
const BOX = ['bridge', 'carpet', 'dragon', 'engine', 'feather', 'grandmother', 'honey', 'island', 'jacket', 'kettle', 'lighthouse', 'mountain'];
const extended = (s: number): ReadingPaper => {
  const id = `tale-${s}`, { said, choose, match } = asker(id, s), picks = ['F', 'B', 'K', 'D', 'H'], word = (l: string) => BOX[l.charCodeAt(0) - 65]!;
  const first = s === 1 ? match(1, picks, 'Which word completes each sentence?', BOX.map((text, i) => ({ letter: String.fromCharCode(65 + i), text })), n => `Fake sentence number ${n} is about a ___.`, true) : match(1, [...where[0]!], 'Which paragraph has this information?', letters.map(letter => ({ letter })), n => `a fake example of number ${n}`);
  if (s === 1) first.items.forEach((i, k) => { i.proof = `Somebody has seen the ${word(picks[k]!)} on day ${k + 1}.`; said.set(k + 1, i.proof); });
  const second = choose(6, ['cabac', 'bcacb'][s - 1]!, 'abc'), text = s === 1 ? times(5, i => filled(`${said.get(i)} ${said.get(5 + i)} ${i === 1 ? `There was talk of ${BOX.join(', ')}.` : talk}`, 125)).join('\n\n') : about(said, 1, 1, 6, 125);
  return { id, title: `Fake tale ${s}`, subject: `fake tale ${s}`, texts: [{ title: `Fake tale ${s}`, ...(s === 2 && { lettered: true }), text }], questions: [first, second] };
};
const cut = (text: string, most: number) => { const [hello, body, end] = text.split('\n\n') as [string, string, string]; let b = body; while (`${hello} ${b} ${end}`.split(/\s+/).length > most) b = b.replace(/ So we go on, bit by bit\.$/, ''); return [hello, b, end].join('\n\n'); };
/** The same exam at B1, with its speaking, its reading and its writing. */
export const lowered = (b2: Exam): Exam => {
  const e = withTiers(b2), { personal, talk: card, mock, sources, writing } = e as Required<Exam>;
  return { ...e, id: 'skills-b1', name: 'Fake exam at a computer, lower', level: 'B1', partly: { ...e.partly!, minutes: 174 },
    mock: { ...mock, minutes: 14, parts: mock.parts.map(p => ({ ...p, minutes: p.phase === 'talk' ? 6 : 8 })) }, personal: { ...personal, every: { ...personal.every!, secs: [20, 20, 20, 20, 20] } }, talk: { ...card, most: 240 },
    paper: { minutes: 120, each: true, parts: [{ phase: 'several', minutes: 20, name: 'Ten short texts' }, { phase: 'inform', minutes: 20 }, { phase: 'extended', minutes: 20 }, ...e.paper!.parts.slice(3)] },
    several: { papers: times(2, several) }, inform: { papers: times(2, inform) }, extended: { papers: times(2, extended) },
    sources: { tasks: sources.tasks.map(t => ({ ...t, words: [70, 100], model: cut(t.model, 100) })) }, writing: { tasks: writing.tasks.map(t => ({ ...t, words: [110, 130], model: cut(t.model, 130) })) } };
};
