import { describe, expect, it } from 'vitest';
import { checkCharts, figuresForm, fromFigures, notShown } from '../scripts/check-charts.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { academicFrom, only } from '../scripts/skills.ts';
import { isAhead, numbersIn, sayAs, ticksFor, whenOf, type Figure } from '../src/app/lib/figures.ts';
import { chosenFor, noWork, practiceOn, sheetOf } from '../src/app/lib/paper.ts';
import { mockOf } from '../src/app/lib/phases.ts';
import { differs, helpOf, inModule, partsHere, phasesOf, sittingsOf, totalOf, type Exam } from '../src/app/lib/types.ts';
import { asTable } from '../src/app/ui/Figures.tsx';
import { complete, studied, twofold } from './fixture/content.ts';
import { FIGURES } from './fixture/figures.ts';

const e = twofold(), study = inModule(e, 'academic'), figure = (t: Figure['type']) => e.chart!.tasks.flatMap(x => x.figures!).find(f => f.type === t)!;
const form = (change: (tasks: any[]) => void) => { const x: any = structuredClone(e); change(x.chart.tasks); return checkExam(x).join('\n'); };
const lengths = (change: (tasks: any[]) => void, few = true) => { const x: any = structuredClone(e), out: string[] = []; change(x.chart.tasks); checkCharts(x, (p, what) => { out.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) out.push(`${p}: ${n}`); }, few); return out.join('\n'); };

describe('the first writing task of IELTS Academic', () => {
  it('has the right form, with every kind of figure', () => { expect(checkExam(e)).toEqual([]); expect(lengths(() => {}, false)).toBe(''); expect(new Set(e.chart!.tasks.flatMap(t => t.figures!.map(f => f.type))).size).toBe(5); });
  it.each<[string, (t: any[]) => void, string]>([
    ['a line with too few values', t => { t[0].figures[0].series[0].values.pop(); }, 'values'], ['too many lines', t => { t[1].figures[0].series.push({ name: 'x', values: Array(8).fill(1) }); }, 'series'],
    ['a value below zero', t => { t[0].figures[0].series[0].values[0] = -1; }, 'must be a number from 0'], ['two decimals', t => { t[0].figures[0].series[0].values[0] = 1.25; }, 'one decimal'], ['words for a value', t => { t[0].figures[0].series[0].values[0] = '20'; }, 'must be a number'], ['more than all', t => { t[0].figures[0].series[0].values[0] = 120; }, 'more than 100%'],
    ['a pie that is not whole', t => { t[4].figures[0].parts[0].value = 41; }, 'must make 100'], ['a row without a cell', t => { t[5].figures[0].rows[0].pop(); }, 'rows[0]'], ['a long name', t => { t[0].figures[0].series[0].name = 'x'.repeat(23); }, 'at most 22'], ['two lines with one name', t => { t[0].figures[0].series[1].name = 'Green'; }, 'same name twice'],
    ['a step without a full stop', t => { t[6].figures[0].steps[0].text = 'Wash it'; }, 'full stop'], ['another kind', t => { t[0].figures[0].type = 'map'; }, 'must be “line”'], ['no figure', t => { t[0].figures = []; }, 'figures'], ['a proof of its own', t => { t[0].features[0].proof = 'nowhere'; }, 'not in the model answer'], ['another genre', t => { t[0].genre = 'letter'; }, 'report'], ['another id', t => { t[0].id = 'graph-1'; }, 'chart-'],
  ])('is refused with %s', (_, change, says) => { expect(form(change)).toContain(says); });
  it.each<[string, (t: any[]) => void, string]>([
    ['a number that nobody can see', t => { t[0].model += ' It was 37.'; }, 'has 37'], ['an opinion', t => { t[0].model += ' I like it.'; }, 'opinion'], ['a short form', t => { t[0].model += " It didn't."; }, 'short form'], ['words of the task', t => { t[0].model += ' Describe what matters most in it, and compare.'; }, 'copies'], ['a list', t => { t[0].model += '\n- one'; }, 'list'],
    ['the subject of a letter', t => { t[0].subject = e.sources!.tasks[0]!.subject; }, 'like letter-1'], ['no overview first', t => { t[0].features[0].point = 'the first of all'; }, 'overview'], ['how long it must be', t => { t[0].prompt += ' Write 150 words.'; }, 'how many words'],
  ])('is sent back with %s', (_, change, says) => { expect(lengths(change)).toContain(says); });
  it('needs a whole set only in the app', () => { const one = (t: any[]) => { t.splice(1); }; expect(lengths(one)).toBe(''); expect(lengths(one, false)).toContain('chart.tasks: 1'); });
  it('may add and compare what the figures show', () => { const f = figure('line'); expect(notShown('In 2005 it was 20 and 60, together 80, and 40 apart.', [f])).toEqual([]); expect(notShown('It was 21, in 1999.', [f])).toEqual([21, 1999]); });
});

describe('the drawings', () => {
  it('have round steps from nothing to a little more than the most', () => { expect([60, 100, 2900, 0.7, 7].map(ticksFor)).toEqual([[0, 20, 40, 60], [0, 20, 40, 60, 80, 100], [0, 1000, 2000, 3000], [0, 0.2, 0.4, 0.6, 0.8], [0, 2, 4, 6, 8]]); for (let n = 0.1; n < 5e6; n *= 1.7) { const t = ticksFor(n); expect(t.at(-1)! >= n && t.length > 2 && t.length < 8, String(n)).toBe(true); } expect(ticksFor(0)).toEqual([0, 1]); });
  it('write numbers as people do', () => { expect([sayAs(1250), sayAs(1234567.5), sayAs(12.5, '%'), sayAs(999)]).toEqual(['1,250', '1,234,567.5', '12.5%', '999']); expect(numbersIn('1,250 in 2005, and 12.5%, not 3, 4')).toEqual([1250, 2005, 12.5, 3, 4]); });
  it('have every figure in a table too', () => { for (const t of ['line', 'bar', 'pie'] as const) { const f = figure(t) as Extract<Figure, { type: 'line' | 'bar' | 'pie' }>, { head, rows } = asTable(f); expect(rows.every(r => r.length === head.length)).toBe(true); expect(rows.length).toBe(f.type === 'pie' ? f.parts.length : f.across.length); } expect(asTable(figure('line') as never).rows[0]).toEqual(['2005', '20%', '60%']); });
});

describe('a figure with a forecast and with events', () => {
  /** What the form of a report with these figures is refused for. */
  const faults = (figures: unknown) => form(t => { t[0].figures = figures; }).replace(/.*is not in the model.*\n?/g, ''), change = (which: number, f: (x: any) => void) => { const x: any = structuredClone(FIGURES[which]![0]); f(x); return faults([x]); };
  it('has the right form, also when it is as large as it may be', () => { for (const figures of FIGURES) expect(faults(figures)).toBe(''); });
  it.each<[string, number, (f: any) => void, string]>([
    ['a forecast from the first label', 0, f => { f.from = 0; }, 'from: must be a whole number from 2 to 5'], ['a line with only one point before it', 0, f => { f.from = 1; }, 'from 2 to 5'], ['a forecast from the last label', 0, f => { f.from = 6; }, 'from 2 to 5'], ['a forecast from half a label', 0, f => { f.from = 2.5; }, 'whole number'], ['words for it', 0, f => { f.from = '2030'; }, 'whole number'],
    ['bars from the first label', 4, f => { f.from = 0; }, 'from 1 to 1'], ['bars from the last label', 4, f => { f.from = 2; }, 'from 1 to 1'], ['two bars', 4, f => { f.across.pop(); f.series[0].values.pop(); }, 'too few labels'],
    ['an event before the first label', 0, f => { f.events[0].at = -0.5; }, 'events[0].at: must be the index'], ['one after the last', 0, f => { f.events[1].at = 6.5; }, 'events[1].at: must be the index'], ['one in no place', 0, f => { f.events[0].at = 1.2; }, 'the half between two'], ['one without a place', 0, f => { delete f.events[0].at; }, 'at'], ['two in the same place', 0, f => { f.events[1].at = 1.5; }, 'at least 1 after'], ['events in the wrong order', 0, f => { f.events.reverse(); }, 'at least 1 after'],
    ['no events in the list', 0, f => { f.events = []; }, 'events'], ['a full stop', 0, f => { f.events[0].text += '.'; }, 'no full stop'], ['a long text', 0, f => { f.events[0].text = 'x'.repeat(71); }, 'at most 70'], ['one more thing', 0, f => { f.now = 3; }, 'now'],
  ])('is refused with %s', (_, which, f, says) => { expect(change(which, f)).toContain(says); });
  it('has no forecast or events in other kinds', () => { expect(faults([{ ...FIGURES[0]![1]!, from: 1 }])).toContain('from'); });
  it('says in the table what is a forecast', () => { expect(asTable(FIGURES[1]![0] as never).rows.map(r => r[0])).toEqual(['2015', '2020', '2025', '2030 (forecast)', '2035 (forecast)']); expect([4, 5, 6].map(k => isAhead(FIGURES[0]![0] as never, k))).toEqual([false, true, true]); expect(isAhead({}, 0)).toBe(false); });
  it('says when an event was', () => { expect([whenOf(['2015', '2020'], 1), whenOf(['2015', '2020'], 0.5)]).toEqual(['2020', 'between 2015 and 2020']); });
  it('gives the checks of reports and talks one form and one rule for numbers', () => {
    const out: string[] = [], bad = (p: string, what: string) => { out.push(`${p}: ${what}`); }, tools = { bad, obj: (x: any) => x, text: String, list: (x: any, p: string, least: number, most: number, f: any) => { if (x.length < least || x.length > most) bad(p, 'length'); return x.map((y: any, i: number) => f(y, `${p}[${i}]`)); } } as never, { figures, features } = figuresForm(tools);
    figures(FIGURES[0], 'talk'); figures([FIGURES[1]![0], FIGURES[1]![0]], 'twice'); features([1, 2, 3].map(n => ({ point: `p${n}`, proof: `word ${n}` })), 'features', 'word 1 word 2 word 3'); expect(out).toEqual(['twice: has the same name twice']); out.length = 0;
    const f = structuredClone(FIGURES[0]!); (f[0] as { events: { text: string }[] }).events[0]!.text = 'The fake post office closes in 2011 for ever'; fromFigures('talk-1', { prompt: 'About fake letters.', model: 'I think it may be because of 2011. We had 900.' }, f, bad); expect(out).toEqual([]);
    fromFigures('talk-1', { prompt: 'All 7.', model: 'It was 901, and the fake post office closes in 2011.' }, f, bad); expect(out.join()).toMatch(/model: has 901.*prompt: has 7.*copies “the fake post office closes in 2011”/s);
  });
});

describe('Academic with its writing', () => {
  it('has its own first text, and the same essay', () => {
    expect(differs(e)).toEqual(['reading', 'writing']); expect(academicFrom([e])).toEqual({ 'ielts-ukvi': ['reading', 'writing'] }); expect(partsHere(study).map(p => p.phase).slice(-2)).toEqual(['chart', 'writing']); expect(partsHere(e).map(p => p.phase).slice(-2)).toEqual(['sources', 'writing']); expect([...phasesOf(study)].sort()).toEqual([...phasesOf(e)].sort()); expect(new Set(phasesOf(e)).size).toBe(phasesOf(e).length); expect(totalOf(study)).toBe(totalOf(e));
    expect(sittingsOf(study).map(s => [s.minutes, mockOf(study, s)])).toEqual([[60, { name: 'Mock exam: Academic reading', path: 'paper/reading' }], [60, { name: 'Mock exam: Academic writing', path: 'paper/writing' }]]);
  });
  it('can also come alone, or not at all', () => { const alone: Exam = only(e, ['speaking', 'writing'], 165); expect([differs(alone), checkExam(alone)]).toEqual([['writing'], []]); const none = only(e, ['speaking', 'reading'], 165); expect(none).not.toHaveProperty('chart'); expect([differs(none), checkExam(none)]).toEqual([['reading'], []]); expect(checkExam(studied())).toEqual([]); expect('chart' in complete()).toBe(false); });
  it('is chosen, and counted by its words only', () => { const id = chosenFor(study, () => 0).chart!, s = sheetOf(study, 'chart', id)!; expect([s.minutes, s.task!.id, s.texts]).toEqual([20, id, []]); const p = practiceOn(s, { ...noWork(), written: { [id]: 'one two three four five six seven eight nine ten secret' } })!; expect(p).toMatchObject({ phase: 'chart', about: [id], words: 11 }); expect(JSON.stringify(p)).not.toContain('secret'); expect(helpOf(study, 'chart').checklist.length).toBeGreaterThan(4); });
});
