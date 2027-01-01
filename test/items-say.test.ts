import { describe, expect, it } from 'vitest';
import { added, converted, SETTINGS } from '../scripts/add-items.ts';
import { examClips, unready } from '../scripts/audio-lines.ts';
import { checkItems, unheardIn } from '../scripts/check-items.ts';
import { FORMS } from '../src/app/items/forms.ts';
import { poolOf, usesIn } from '../src/app/items/run.ts';
import * as say from '../src/app/items/say.ts';
import { BRIEF, SPOKEN, answersOf, isBrief, isSpoken, spokenIn, timesOf, turnsOf, type Spoken, type Turn } from '../src/app/items/say.ts';
import { hadIt, practiceOfTalk, ticksOf, type Told } from '../src/app/items/told.ts';
import type { Item, ItemOf } from '../src/app/items/types.ts';
import { addPractice, keyOf, newState, parseState } from '../src/app/lib/state.ts';
import { banked } from './fixture/bank.ts';

/** Those of PTE Academic. A story with questions is in items-story.test.ts, and a picture in items-forms.test.ts. */
const SAID = SPOKEN.filter(k => k !== 'hear-answer' && k !== 'picture');
const { bank } = banked(), first = <K extends Spoken['kind']>(kind: K) => structuredClone(bank.find(i => i.kind === kind)) as unknown as ItemOf<K>, none = () => 0, F = FORMS['pte-academic']!, E = (bank: readonly Item[]) => ({ id: 'pte-academic', bank });
const P = 'pte-academic', turns = (kind: Spoken['kind'] | 'speaking', n = 5) => turnsOf(E(bank), kind, n, none), spoke = (ts: readonly Turn[], secs: number, more: Partial<Told> = {}): Record<string, Told> => Object.fromEntries(ts.map(t => [t.item.id, { secs, ticked: [], missed: [], ...more }]));

describe('the kinds to speak', () => {
  it('are offered when there are enough, and never come into the other mixes', () => {
    expect(spokenIn(E(bank))).toEqual([...SAID]); expect(spokenIn(E(bank.filter(i => i.kind !== 'intro')))).not.toContain('intro'); for (const of of ['all', 'sound', 'no-sound'] as const) expect(poolOf(E(bank), of).some(isSpoken)).toBe(false);
  });
  it('have the times of the test', () => expect(SAID.map(k => Object.values(timesOf(F, k)).slice(-2))).toEqual([[25, 30], [35, 40], [0, 15], [25, 40], [10, 40], [0, 10], [10, 120], [10, 40]]));
  it('come in rounds when they are short, and alone when they are long', () => {
    for (const k of SAID) { const ids = turns(k, 5).map(t => t.item.id); expect(ids, k).toHaveLength(isBrief(k) ? 5 : 1); expect(new Set(ids).size).toBe(ids.length); expect(turns(k, 5).every(t => t.item.kind === k)).toBe(true); }
    expect([turns('repeat', 1).length, turns('repeat', 99).length]).toEqual([3, 10]);
    const mix = turns('speaking', 10).map(t => t.item.kind), at = mix.map(k => (BRIEF as readonly string[]).indexOf(k)); expect(mix).toHaveLength(10); expect(at).toEqual([...at].sort((a, b) => a - b)); expect(at).not.toContain(-1);
  });
  it('begin with what was used least, or with the one that was chosen', () => { const seen = (id: string) => (id === 'rt-9002' ? 0 : 1); expect(turnsOf(E(bank), 'retell', 1, seen)[0]!.item.id).toBe('rt-9002'); expect(turnsOf(E(bank), 'retell', 1, seen, 'rt-9003').map(t => t.item.id)).toEqual(['rt-9003']); });
  it('show an answer in plain words, without “a” and without figures', () => { expect(answersOf(first('short-answer'))).toEqual(['correct', 'correct one']); expect(answersOf({ ...first('short-answer'), accept: ['spring', 'the spring', 'An egg'] })).toEqual(['spring', 'egg']); expect(answersOf({ ...first('short-answer'), accept: ['7'] })).toEqual(['7']); });
});

describe('getting ready and speaking', () => {
  const start = say.ready(25, 0), asked = say.open(start), on = say.speaks(asked, 1, 40, 25_000);
  it('has a time to get ready, and then a time to speak', () => { expect(say.leftOf(start, 5000)).toBe(20_000); expect(say.isDue(start, 24_999)).toBe(false); expect(say.isDue(start, 25_000)).toBe(true); expect(asked).toMatchObject({ is: 'opening', turn: 1 }); expect(say.leftOf(asked, 9)).toBeNull(); expect(say.isDue(asked, 99_999)).toBe(false); expect(say.leftOf(on, 35_000)).toBe(30_000); expect(say.isDue(on, 65_000)).toBe(true); expect(say.over(on).is).toBe('over'); });
  it('opens once, and a late microphone changes nothing', () => { expect(say.open(asked)).toBe(asked); expect(say.open(on)).toBe(on); const b = say.open(say.holdOn(asked)); expect(b.turn).toBe(2); expect(say.speaks(b, 1, 40, 0)).toBe(b); expect(say.speaks(b, 2, 40, 0).is).toBe('speaking'); expect(say.holdOn(on)).toBe(on); expect(say.over(asked)).toBe(asked); });
  it('counts what is said without a recording only while the page can be seen, and the time of the test goes on', () => {
    expect(say.spokenFor(on, 40, 35_000)).toBe(10); const gone = say.unseen(on, 35_000), back = say.seen(gone, 55_000); expect(say.spokenFor(gone, 40, 50_000)).toBe(10); expect(say.leftOf(gone, 50_000)).toBe(15_000); expect(say.spokenFor(back, 40, 60_000)).toBe(15); expect(say.spokenFor(on, 40, 999_000)).toBe(40);
    expect(say.spokenFor(say.unseen(on, 25_000), 40, 65_000), 'hidden all the time').toBe(0); for (const x of [start, asked, say.over(on)]) { expect(say.unseen(x, 1)).toBe(x); expect(say.seen(x, 1)).toBe(x); }
  });
  it('has no clock in one’s own time', () => { const own = say.ready(null, 0); expect(say.leftOf(own, 9e9)).toBeNull(); expect(say.isDue(own, 9e9)).toBe(false); expect(say.isDue(say.speaks(say.open(own), 1, null, 0), 9e9)).toBe(false); });
  it('stands still while the page is hidden, but only before somebody speaks', () => { const o = say.away(start, 5000); expect(say.leftOf(o, 90_000)).toBe(20_000); expect(say.isDue(o, 90_000)).toBe(false); expect(say.leftOf(say.back(o, 90_000), 91_000)).toBe(19_000); expect(say.away(on, 1)).toBe(on); expect(say.back(on, 1)).toBe(on); });
});

describe('what is stored', () => {
  const kept = (p: NonNullable<ReturnType<typeof practiceOfTalk>>) => { const s = addPractice({ ...newState(1), exam: P, examAt: 1 }, P, p); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); return s; };
  it('is the time and the ticks of a long one, and no recording and no score', () => {
    const ts = turns('retell'), i = ts[0]!.item, ticks = ticksOf(i, [say.pointsOf(i)[1]!]), p = practiceOfTalk('retell', ts, spoke(ts, 38.4, ticks), null, 9)!; expect(p).toEqual({ id: p.id, at: 9, phase: 'retell', about: [i.id], secs: 38, turns: 1, ticked: [keyOf('retell', 'This is the made-up point 2.')], missed: [1, 3].map(n => keyOf('retell', `This is the made-up point ${n}.`)), markedAt: 9 }); kept(p); expect(usesIn([p])(i.id)).toBe(1);
    expect(practiceOfTalk('retell', ts, spoke(ts, 4.9))).toBeNull(); expect(practiceOfTalk('intro', turns('intro'), spoke(turns('intro'), 5))).not.toBeNull(); expect(practiceOfTalk('retell', ts, {})).toBeNull();
  });
  it('takes the place of the practice before it, so that a tick is not lost and nothing counts twice', () => { const ts = turns('figure'), a = practiceOfTalk('figure', ts, spoke(ts, 20), null, 9)!, b = practiceOfTalk('figure', ts, spoke(ts, 20, ticksOf(ts[0]!.item, [...say.pointsOf(ts[0]!.item)])), a, 50)!, s = addPractice(kept(a), P, b); expect(b).toMatchObject({ id: a.id, at: 9 }); expect(b.secs).toBeGreaterThan(a.secs); expect(b.ticked).toHaveLength(3); expect(JSON.stringify(s)).toContain(b.ticked[0]!); expect(JSON.stringify(s).split(a.id)).toHaveLength(2); });
  it('is a round from the third item on, without what came again', () => {
    const ts = turns('short-answer', 5), told = { ...spoke(ts.slice(0, 3), 2), [ts[0]!.item.id]: { secs: 2, ...hadIt(ts[0]!.item, true) }, [ts[1]!.item.id]: { secs: 2, ...hadIt(ts[1]!.item, false) } }, all: Turn[] = [...ts, { item: ts[1]!.item, again: true }], p = practiceOfTalk('short-answer', all, told)!;
    expect(p.about).toEqual(ts.slice(0, 3).map(t => t.item.id)); expect([p.secs, p.turns, p.ticked.length, p.missed.length]).toEqual([6, 3, 1, 1]); kept(p); expect(practiceOfTalk('short-answer', ts, spoke(ts.slice(0, 2), 9))).toBeNull(); expect(practiceOfTalk('short-answer', ts, { ...spoke(ts.slice(0, 2), 9), ...spoke(ts.slice(2, 3), 0) })).toBeNull();
    const mix = turns('speaking', 10); kept(practiceOfTalk('mixed', mix, spoke(mix, 30))!);
  });
});

describe('the check of what is spoken', () => {
  const says = (i: unknown) => checkItems({ ...banked(), course: undefined, bank: [i] }).join('\n'), spoil = <K extends Spoken['kind']>(kind: K, f: (i: ItemOf<K>) => unknown) => { const i = first(kind); f(i); return says(i); };
  it('takes them as they are', () => { for (const k of SAID) expect(says(first(k)), k).toBe(''); });
  it.each<[string, string]>([
    ['“accept” is missing', spoil('short-answer', i => delete (i as Partial<typeof i>).accept)], ['unknown field “model”', spoil('repeat', i => Object.assign(i, { model: 'x' }))], ['the title gives “correct” away', spoil('short-answer', i => { i.title = 'Correct it'; })], ['two answers', spoil('short-answer', i => { i.accept = ['egg', 'Egg']; })],
    ['words in the recording', spoil('repeat', i => { i.recording.turns[0]!.text = 'Too short.'; })], ['has no end', spoil('repeat', i => { i.recording.turns[0]!.text = i.recording.turns[0]!.text.slice(0, -1); })], ['words in the text: 21', spoil('read-aloud', i => { i.text = i.text.slice(0, i.text.indexOf('. ') + 1); })], ['words in the question', spoil('intro', i => { i.prompt = 'Who are you?'; })],
    ['needs three people', spoil('discussion', i => { i.recording.speakers.pop(); i.recording.turns = i.recording.turns.filter(t => t.by < 2); })], ['not all of them women or men', spoil('discussion', i => { i.recording.speakers[1]!.sex = 'f'; })], ['one person speaks', spoil('retell', i => { i.recording.speakers.push({ sex: 'm' }); i.recording.turns.push({ by: 1, text: 'Yes.' }); })],
    ['main points: 2', spoil('retell', i => { (i as { points: string[] }).points = i.points.slice(1); })], ['a full stop', spoil('figure', i => { (i as { points: string[] }).points = ['no', ...i.points.slice(1)]; })], ['words in the model', spoil('situation', i => { i.model = 'Sorry.'; })], ['is not what is said', spoil('situation', i => { i.text = i.text.replace('made-up', 'invented'); })],
    ['which the figures do not show', spoil('figure', i => { i.model += ' It was 77.'; })], ['must make 100', says({ ...bank.filter(i => i.kind === 'figure')[1], figure: { type: 'pie', title: 'Shares', unit: '%', parts: [{ name: 'a', value: 50 }, { name: 'b', value: 30 }, { name: 'c', value: 10 }] } })], ['must be “line”', spoil('figure', i => { (i.figure as { type: string }).type = 'map'; })],
  ])('says: %s', (what, found) => { expect(found).toContain(what); });
  it('has no words that decide for a machine that listens', () => { for (const k of ['repeat', 'retell', 'discussion'] as const) expect(unheardIn(first(k), '')).toEqual([]); });
  it('takes a draft, with the voice of each speaker and small sounds', () => {
    const exam = banked(), text = first('situation').text, draft = { ...first('situation'), id: 'si-x', said: { who: 'man-2' as const, text } } as Partial<ItemOf<'situation'>>; delete draft.recording; const { item, casts } = converted(draft as never); expect(item).toMatchObject({ kind: 'situation', recording: { id: 'si-x', speakers: [{ sex: 'm' }], turns: [{ by: 0, text }] } }); expect(item).not.toHaveProperty('said'); expect(casts).toEqual({ 'si-x': ['bm_lewis'] }); expect(says({ ...item, title: 'Another one' })).toBe('');
    const talk = { id: 'ds-x', kind: 'discussion', recording: { turns: [{ who: 'woman-1' as const, text: 'Yes.' }, { who: 'man-1' as const, text: 'No.' }, { who: 'woman-2' as const, text: 'Well.' }] } }, { exam: e, made } = added({ ...exam, bank: [] as Item[] }, SETTINGS, [talk]); expect(made.casts!['ds-x']).toEqual(['bf_lily', 'bm_george', 'bf_isabella']); expect(made.bitrates).toEqual({ 'ds-x': 40 }); expect(examClips(e, made)[0]).toMatchObject({ id: 'ds-x', bitrate: 40 }); expect(unready(e, made)).toEqual([]);
  });
});
