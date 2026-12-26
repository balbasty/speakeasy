import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkGeneral, checkGeneralAudio, isPair } from '../scripts/check-general.ts';
import { phonemesOf, spokenClips } from '../scripts/general-clips.ts';
import { dueOf, everything, hearRound, inTurn, opening, phraseRound, repeat, reviewRound, sayRound, sentenceRound } from '../src/app/general/choose.ts';
import { general } from '../src/app/general/content.ts';
import { noteOf, topicOf } from '../src/app/general/pages.tsx';
import { STEPS, after, dayFrom, isDue, type Memory } from '../src/app/general/schedule.ts';
import { clipsOf, groupsOf, plain, voicesOf } from '../src/app/general/types.ts';
import { exportState, openFile } from '../src/app/lib/backup.ts';
import { GOLDEN } from './fixture/golden.ts';
import { of } from './fixture/states.ts';
import { MAX_GENERAL, NewerVersionError, StateError, addResult, combineWith, erase, isBlank, mergeStates, newState, parseState, replaceWith, type State } from '../src/app/lib/state.ts';

const noon = (day: number, hour = 12) => new Date(2027, 2, day, hour).getTime();
/** Chance that is the same every time. */
const dice = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const known = everything(general);

describe('when something comes back', () => {
  it('is the next day after a mistake, then later and later, and then no more', () => {
    let m = after(undefined, 'say/ship', false, noon(1, 23)), now = m.due;
    expect(m).toEqual({ id: 'say/ship', at: noon(1, 23), times: 1, missed: 1, step: 1, due: dayFrom(noon(1), 1) }); expect(isDue(m, noon(1, 23))).toBe(false); expect(isDue(m, noon(2, 0))).toBe(true);
    for (const days of STEPS.slice(1)) { m = after(m, m.id, true, now); expect(m.due).toBe(dayFrom(now, days)); now = m.due; }
    m = after(m, m.id, true, now); expect([m.step, m.due, m.times, m.missed]).toEqual([0, 0, 5, 1]); expect(isDue(m, now + 1e12)).toBe(false);
  });
  it('starts again after another mistake', () => { let m = after(undefined, 'x', false, noon(1)); m = after(m, 'x', true, noon(2)); expect(m.step).toBe(2); m = after(m, 'x', false, noon(3)); expect([m.step, m.due]).toEqual([1, dayFrom(noon(4), 0)]); });
  it('does not change when it goes well before its day', () => { const m = after(undefined, 'x', false, noon(1)), n = after(m, 'x', true, noon(1, 13)); expect([n.step, n.due, n.times]).toEqual([1, m.due, 2]); });
  it('never happens to what went well from the start', () => { const m = after(undefined, 'x', true, noon(1)); expect([m.step, m.due]).toEqual([0, 0]); });
  it('waits as long as it must, and keeps the order of tries when the clock goes back', () => { const m = after(undefined, 'x', false, noon(1)); expect(isDue(m, noon(300))).toBe(true); expect(after(m, 'x', true, noon(1) - 5e8).at).toBe(m.at + 1); });
});

describe('the choice of exercises', () => {
  const topic = general.sounds[0]!, few = general.sounds.find(t => t.pairs.length < 5)!;
  it('asks about ten pairs, each voice different from the one before', () => {
    for (let seed = 1; seed < 40; seed++) {
      const round = hearRound(general, topic, [], noon(1), dice(seed)); expect(round).toHaveLength(10); expect(new Set(round.map(x => x.id)).size).toBe(topic.pairs.length);
      round.forEach((x, i) => { const y = round[i - 1]; if (x.kind === 'hear' && y?.kind === 'hear') expect(x.voice).not.toBe(y.voice); });
    }
    const words = new Set(Array.from({ length: 30 }, (_, i) => hearRound(general, topic, [], 0, dice(i + 1))[0]).map(x => x?.kind === 'hear' && x.target)); expect(words.size).toBe(2);
  });
  it('asks about the other word when a short list comes round again', () => {
    for (let seed = 1; seed < 40; seed++) {
      const round = hearRound(general, few, [], 0, dice(seed)); expect(round).toHaveLength(few.pairs.length * 2);
      for (const id of new Set(round.map(x => x.id))) expect(round.filter(x => x.id === id).map(x => x.kind === 'hear' && x.target).sort()).toEqual([0, 1]);
      round.forEach((x, i) => expect(x.id).not.toBe(round[i - 1]?.id));
    }
  });
  it('takes what has come back first, then what is new, then what was longest ago', () => {
    const xs = ['old', 'older', 'new', 'due'].map(id => ({ id })), m = (id: string, at: number, step = 0): Memory => ({ id, at, times: 1, missed: 0, step, due: step ? at : 0 });
    for (let s = 1; s < 9; s++) expect(inTurn(xs, [m('old', 5), m('older', 2), m('due', 9, 1)], 10, dice(s)).map(x => x.id)).toEqual(['due', 'new', 'older', 'old']);
  });
  it('gives short rounds of the other kinds', () => {
    expect(sayRound(general, topic, [], 0, dice()).every(x => x.kind === 'say')).toBe(true); expect(sentenceRound(general.sentences, [], 0, dice())).toHaveLength(6); expect(phraseRound([general.phrases[0]!], [], 0, dice()).map(x => x.id).sort()).toEqual(general.phrases[0]!.items.map(c => `phrase/${c.id}`).sort());
  });
  it('reviews only what is due and still exists, mixed, ten at most', () => {
    const ids = [...known.keys()].filter((_, i) => i % 40 === 0), all = [...ids, 'say/gone', 'phrase/constructor'].map((id, i): Memory => ({ id, at: i + 1, times: 1, missed: 1, step: 1, due: i + 2 }));
    expect(dueOf(known, all, 1e6).map(m => m.id)).toEqual(ids); const round = reviewRound(general, known, all, 1e6, dice()); expect(round).toHaveLength(10); expect(new Set(round.map(x => x.kind)).size).toBeGreaterThan(1); expect(round.map(x => x.id).sort()).toEqual(ids.slice(0, 10).sort());
    expect(reviewRound(general, known, all, 0, dice())).toEqual([]);
  });
  it('repeats each thing once', () => { const round = hearRound(general, few, [], 0, dice()); expect(repeat(general, round, dice()).map(x => x.id).sort()).toEqual([...new Set(round.map(x => x.id))].sort()); });
  it('opens every exercise with a sound that exists', () => { const clips = new Set(clipsOf(general).map(c => c.id)); for (const t of general.sounds) for (const x of [...hearRound(general, t, [], 0, dice()), ...sayRound(general, t, [], 0, dice())]) expect(clips).toContain(opening(x)); for (const x of [...sentenceRound(general.sentences, [], 0, dice()), ...phraseRound(general.phrases, [], 0, dice())]) expect(clips).toContain(opening(x)); });
  it('looks up addresses in its own lists only', () => { expect(topicOf('sounds', topic.id)?.name).toBe(topic.name); for (const x of ['', '__proto__', 'constructor', '../x', 'opinions']) expect(topicOf('sounds', x)).toBeNull(); });
  it('says in words what was practised', () => { const items = [...known.values()].slice(0, 3); expect(noteOf(items, [])).toBe('Not practised yet.'); expect(noteOf(items, [{ id: items[0]!.id, at: noon(1), times: 1, missed: 1, step: 1, due: 5 }])).toBe('1 to review. Last practised on 1 March 2027.'); });
});

describe('what is saved of it', () => {
  const s = addResult(addResult(newState(1), 'say/Thursday', false, noon(1)), 'hear/ship-sheep', true, noon(1) + 1);
  it('comes back from a copy', () => { expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(openFile(exportState(s), noon(1))).toEqual(s); expect(isBlank(s)).toBe(false); });
  it('starts empty for progress saved before it existed, on the device and in a file', () => {
    const old = JSON.parse(GOLDEN[1]!); old.practices.length = 1;
    const now = parseState(old); expect(parseState({ ...old, v: 2, general: [{ id: 'say/ship', at: 5, times: 1, missed: 0, step: 0, due: 0 }] }).general).toHaveLength(1); expect([now.v, now.general, of(now).practices.length]).toEqual([5, [], 1]); expect(of(openFile(JSON.stringify({ app: 'speakeasy-progress', format: 1, state: old }))).practices).toHaveLength(1);
    expect(parseState({ ...old, general: [{ evil: 1 }] }).general).toEqual([]); expect(() => parseState({ ...s, v: 6 })).toThrow(NewerVersionError);
  });
  const hostile: [string, (g: any[], s: any) => void][] = [
    ['no list', (_, x) => { delete x.general; }], ['not a list', (_, x) => { x.general = { length: 1 }; }], ['too many', (g, x) => { x.general = Array.from({ length: MAX_GENERAL + 1 }, (_, i) => ({ ...g[0], id: `say/w${i}` })); }], ['the same twice', g => { g.push(g[0]); }],
    ['an unknown kind', g => { g[0].id = 'sing/ship'; }], ['markup', g => { g[0].id = 'say/<img src=x>'; }], ['a path', g => { g[0].id = 'say/../x'; }], ['a special name', g => { g[0].id = '__proto__'; }], ['a line break', g => { g[0].id = 'say/ship\n'; }], ['a list as id', g => { g[0].id = ['say/ship']; }], ['a long id', g => { g[0].id = `say/${'a'.repeat(62)}`; }],
    ['a time that is text', g => { g[0].at = '1'; }], ['no number', g => { g[0].at = null; }], ['a time before 1970', g => { g[0].at = -1; }], ['a time too late', g => { g[0].at = 9e15; }], ['a step too far', g => { g[0].step = STEPS.length + 1; }], ['half a step', g => { g[0].step = 0.5; }],
    ['more mistakes than tries', g => { g[0].missed = 9; }], ['no try', g => { g[0].times = 0; g[0].missed = 0; }], ['a day without a step', g => { g[0].step = 0; }], ['a step without a day', g => { g[0].due = 0; }], ['a day far away', g => { g[0].due = g[0].at + 30 * 86400e3; }], ['nothing', g => { g[0] = null; }],
  ];
  it.each(hostile)('is refused with %s', (_, change) => { const x = JSON.parse(JSON.stringify(s)); change(x.general, x); expect(() => parseState(x)).toThrow(StateError); expect(() => openFile(JSON.stringify({ app: 'speakeasy-progress', format: 1, state: x }))).toThrow(StateError); });
  it('refuses an unknown field as newer, instead of deleting it from every copy, and drops one up to version 4', () => {
    const x = JSON.parse(JSON.stringify(s)); x.general[0].hint = 'x'; expect(() => parseState(x)).toThrow(NewerVersionError);
    const old = JSON.parse(GOLDEN[4]!), was = parseState(old); old.general[0].hint = 'x'; expect(parseState(old)).toEqual(was);
  });
  const part = (x: State) => x.general;
  it('merges thing by thing: the last try counts, in any order and however often', () => {
    const a = addResult(s, 'say/Thursday', true, noon(2)), b = addResult(addResult(s, 'say/Thursday', false, noon(4)), 'phrase/ask-why', true, noon(3)), c = addResult(newState(1), 'sentence/tea-not-coffee', false, noon(5));
    const ab = mergeStates(a, b); expect(part(ab)).toEqual(part(mergeStates(b, a))); expect(mergeStates(ab, ab)).toEqual(ab); expect(part(mergeStates(mergeStates(a, b), c))).toEqual(part(mergeStates(a, mergeStates(b, c))));
    expect(ab.general.find(m => m.id === 'say/Thursday')).toEqual(b.general.find(m => m.id === 'say/Thursday')); expect(part(mergeStates(a, b)).map(m => m.id).sort()).toEqual(['hear/ship-sheep', 'phrase/ask-why', 'say/Thursday']);
  });
  it('is deleted with everything else, and does not return from an old copy', () => { const gone = erase(s); expect(gone.general).toEqual([]); for (const m of [mergeStates(gone, s), mergeStates(s, gone)]) expect(m.general).toEqual([]); });
  it('comes with a file, joined or in place of what is here', () => { const file = addResult(newState(1), 'phrase/ask-why', false, noon(1)); expect(part(combineWith(s, file))).toHaveLength(3); expect(part(replaceWith(s, file)).map(m => m.id)).toEqual(['phrase/ask-why']); });
  it('stays readable for anything that the exercises can note down', () => { let x = newState(1); for (const [i, id] of [...known.keys()].entries()) x = { ...x, general: [...x.general, after(undefined, id, i % 2 === 0, noon(1))] }; expect(known.size).toBeLessThan(MAX_GENERAL / 2); expect(parseState(x).general).toHaveLength(known.size); });
});

describe('the content of the general practice', () => {
  const file = () => JSON.parse(readFileSync(new URL('../content/general.json', import.meta.url), 'utf8'));
  it('follows the format', () => expect(checkGeneral(file())).toEqual([]));
  const wrong: [string, (g: any) => void, RegExp][] = [
    ['two words that differ in more', g => { g.sounds[0].pairs[0] = ['ship', 'seat']; }, /differ in more than one sound/], ['an unknown word', g => { g.sounds[0].pairs[0][1] = 'sheap'; }, /not among the words/], ['an unused word', g => { g.words.zoo = { sounds: 'z uː' }; }, /used nowhere/], ['a wrong sound', g => { g.words.ship.sounds = 'sh ɪ p'; }, /unknown sound/],
    ['no stress', g => { g.words.Thursday.sounds = 'θ ɜː z d eɪ'; }, /needs one ˈ/], ['a pair without a common voice', g => { g.words.ship.without = ['emma', 'isabella']; g.words.sheep.without = ['lewis', 'fable']; }, /two voices/], ['open marks', g => { g.sentences[0].items[0].marked = 'Where [is it?'; }, /marks/], ['no main stress', g => { g.sentences[0].items[0].marked = '[Where] is it?'; }, /main stress/],
    ['a harder phrase before an easier one', g => { g.phrases[0].items[0].ways.reverse(); }, /the easiest must come first/],
    ['an id used twice', g => { g.phrases[1].items[0].id = g.phrases[0].items[0].id; }, /already used/], ['an id that is a path', g => { g.phrases[0].items[0].id = '../x'; }, /needs an id/], ['one way only', g => { g.phrases[0].items[0].ways.length = 1; }, /needs 2 to 3/], ['a wrong level', g => { g.phrases[0].items[0].ways[0].level = 'C1'; }, /B1 or B2/], ['markup', g => { g.phrases[0].items[0].task = '<b>x</b>'; }, /symbols/], ['another field', g => { g.author = 'x'; }, /unknown field/],
  ];
  it.each(wrong)('is refused with %s', (_, change, says) => { const g = file(); change(g); expect(checkGeneral(g).join('\n')).toMatch(says); });
  it('copes with anything', () => { for (const x of [null, [], 'x', {}, { words: null, sounds: [null], sentences: {}, phrases: [{ items: [1] }] }]) expect(checkGeneral(x).length).toBeGreaterThan(0); });
  it('knows a pair', () => { for (const [a, b] of [['ʃ ɪ p', 'ʃ iː p'], ['h ɪə', 'ɪə'], ['n iː d', 'ˈn iː d ɪ d'], ['b ʊ k', 'b ʊ k s']]) expect(isPair(a!, b!)).toBe(true); for (const [a, b] of [['f ʊ t', 'f uː d'], ['s ɪ t', 's ɪ t'], ['p l eɪ', 'l eɪ s']]) expect(isPair(a!, b!)).toBe(false); });
  it('needs one real sound for each clip, and no other', () => {
    const mp3 = new Uint8Array(2000).fill(255), all = new Map(clipsOf(general).map(c => [`${c.id}.mp3`, mp3])); expect(checkGeneralAudio(general, all)).toEqual([]);
    all.delete('cues/ask-why.mp3'); all.set('ways/ask-why-1.mp3', new Uint8Array(2000)); all.set('words/emma/zoo.mp3', mp3); expect(checkGeneralAudio(general, all)).toEqual(['audio cues/ask-why.mp3 is missing', 'audio ways/ask-why-1.mp3 is not an MP3 file of the usual size', 'audio words/emma/zoo.mp3 belongs to nothing']);
  });
  it('is said by several voices, the examiner never giving the answers', () => {
    const settings = JSON.parse(readFileSync(new URL('../scripts/audio-general.json', import.meta.url), 'utf8')), clips = spokenClips(general, settings);
    for (const [a, b] of general.sounds.flatMap(t => t.pairs)) expect(voicesOf(general, a).filter(v => voicesOf(general, b).includes(v)).length).toBeGreaterThan(1);
    for (const c of clips) if (c.kind === 'cue' || c.kind === 'way') expect(c.voice === 'bf_emma').toBe(c.kind === 'cue'); expect(phonemesOf('ə d ˈv aɪ s')).toBe('ədvˈIs.'); expect(phonemesOf('ʃ ɪ p')).toBe('ʃˈɪp.');
  });
  it('shows a sentence without its marks', () => { expect(plain('I [have]_an_[aunt] | in {Ire}land.')).toBe('I have an aunt in Ireland.'); expect(groupsOf('a [b] | {c}d')).toEqual([[{ text: 'a ', stress: '' }, { text: 'b', stress: 'strong' }], [{ text: 'c', stress: 'main' }, { text: 'd', stress: '' }]]); for (const x of ['[a', 'a]', '{a]', '[]', '[[a]]']) expect(groupsOf(x)).toBeNull(); });
});
