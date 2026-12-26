import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHECKED, TRUSTED, checkedWords, soundIn, soundsFor, trustedIn } from '../src/check/sounds.ts';
import { MARGIN, MOST_SAMPLES } from '../src/check/protocol.ts';
import { chooseBySound } from '../src/ctc.ts';
import { MOST_STOPS, readChoice } from '../src/app/check/choice.ts';
import { CAREFUL, nearerTo, remarkOn, verdictOf } from '../src/app/check/say.ts';
import { NO_HISS, hiss, samples } from '../src/app/check/sound.ts';
import { exportState, openFile } from '../src/app/lib/backup.ts';
import { StateError, addChecked, addTried, combineWith, erase, forgetTries, isBlank, mergeStates, newState, parseState, replaceWith, type State } from '../src/app/lib/state.ts';
import { MOST_TRIES, noTries, tried, triesOf, type Tried, type Tries } from '../src/app/lib/tries.ts';
import { general } from '../src/app/general/content.ts';
import { canCheck, checksIn, everything, reviewRound, sayRound } from '../src/app/general/choose.ts';
import { hardTopics } from '../src/app/general/mix.ts';
import { RULE } from '../src/sounds/difficulty.ts';

const NOW = Date.UTC(2027, 2, 10, 12), DAY = 86400e3;
const wordsOf = (id: string) => checkedWords(CHECKED.find(s => s.id === id)!);
const say = (id: string, margin: number, n: number, words = 4, clear = true): Tried[] => Array.from({ length: n }, (_, i) => tried(wordsOf(id)[i % words]!, NOW + i, margin, clear));
const saved = (...tries: Tried[]): Tries => addTried(newState(1), tries, NOW + DAY).tries;

describe('the words that are checked', () => {
  it('belong to one sound each, and all their symbols are known to the model', () => {
    const vocab = JSON.parse(readFileSync(new URL('./fixture/ipa-vocab.json', import.meta.url), 'utf8')) as Record<string, number>;
    const all = CHECKED.flatMap(checkedWords); expect(new Set(all).size).toBe(all.length);
    for (const w of all) { const [right, wrong, neither] = soundsFor(w); expect(right.length && wrong.length, w).toBeTruthy(); for (const x of [...right, ...wrong, ...neither]) for (const s of x.split(' ')) expect(Object.hasOwn(vocab, s), `${w}: ${s}`).toBe(true); expect(right.filter(x => wrong.includes(x) || neither.includes(x)), w).toEqual([]); expect(wrong.filter(x => neither.includes(x)), w).toEqual([]); }
  });
  it('are looked up in our own list only', () => { for (const w of ['', '__proto__', 'constructor', 'Fish', 'nonsense']) expect(soundIn(w)).toBeUndefined(); expect(() => soundsFor('nonsense')).toThrow(); });
  it('come up in the rounds', () => { const said = new Set(general.sounds.flatMap(t => t.again ?? [])); for (const s of CHECKED) expect(checkedWords(s).filter(w => said.has(w)).length, s.id).toBeGreaterThanOrEqual(3); });
  it('take the nearest of the likely mistakes, and nothing from an f in place of th', () => {
    const vocab = Object.fromEntries(['_', ...new Set(soundsFor('that').flat().concat(soundsFor('thirsty').flat()).join(' ').split(' '))].map((s, i) => [s, i])), size = Object.keys(vocab).length;
    const spoken = (text: string) => { const out: number[] = []; for (const s of ['_', ...text.split(' ').flatMap(x => [x, '_'])]) out.push(...Array.from({ length: size }, (_, k) => Math.log(k === vocab[s] ? 0.9 : 0.1 / (size - 1)))); return { data: Float32Array.from(out), count: out.length / size, size }; };
    const hear = (word: string, th: string) => { const [a, b, c] = soundsFor(word), as = a.find(x => x.includes('θ') || x.includes('ð'))!.replace(/[θð]/, th); return chooseBySound(spoken(as), [{ text: '', sounds: a }, { text: '', sounds: b }], vocab, 0, c).heard; };
    expect(hear('thirsty', 'θ')).toBe(0); for (const x of ['s', 't', 'z']) expect(hear('thirsty', x), x).toBe(1); expect(hear('thirsty', 'f')).toBeNull();
    expect(hear('that', 'ð')).toBe(0); for (const x of ['z', 'd', 't', 's']) expect(hear('that', x), x).toBe(1); expect(hear('that', 'v')).toBeNull();
  });
});

describe('what is said about one word', () => {
  const of = (word: string, margin: number, clear = true) => verdictOf(tried(word, 1, margin, clear));
  it('needs strong evidence before a word is named', () => { for (const s of TRUSTED) { const w = checkedWords(s)[0]!; expect(of(w, s.strong), s.id).toBe('again'); expect(of(w, s.strong + 0.01), s.id).toBe('fine'); expect(of(w, -40, false), s.id).toBe('unclear'); expect(s.strong).toBeLessThanOrEqual(-2.5); } });
  it('never happens for sounds without such a limit', () => { const others = CHECKED.filter(s => s.strong === null); expect(others.map(s => s.id)).toEqual(['th-think', 'th-this']); for (const w of others.flatMap(checkedWords)) { expect(trustedIn(w)).toBeUndefined(); expect(of(w, -40)).toBe('fine'); } });
  it('says what it sounded nearer to', () => {
    const wrong = (w: string, has: string) => soundsFor(w)[1].find(x => x.includes(has))!;
    expect(nearerTo('foot', undefined)).toBe('long oo, as in food'); expect(nearerTo('helped', wrong('helped', 'p ɪ d'))).toBe('the word with one syllable more'); expect(nearerTo('helped', wrong('helped', 'l p ɐ'))).toBe('the word without its ending');
    expect(nearerTo('chair', wrong('chair', 'ʃ'))).toBe('sh, as in shop'); expect(nearerTo('chair', wrong('chair', 'eɪ s'))).toBe('s, as in sun'); for (const w of TRUSTED.flatMap(checkedWords)) for (const way of soundsFor(w)[1]) expect(nearerTo(w, way), w).toBeTruthy();
  });
});

describe('what is said about a sound', () => {
  const sure = 'h-start';
  it('is nothing without tries, or when all went well', () => { expect(remarkOn(noTries(), [])).toBeNull(); const t = say(sure, 6, 6); expect(remarkOn(saved(...t), t)).toBeNull(); });
  it('is nothing after a few tries or with one or two words, however bad', () => {
    for (let n = 1; n < RULE.tries; n++) { const t = say(sure, -9, n); expect(remarkOn(saved(...t), t), `${n}`).toBeNull(); }
    for (const words of [1, 2]) { const t = say(sure, -9, 12, words); expect(remarkOn(saved(...t), t)).toBeNull(); }
  });
  it('is nothing from tries that were not clear', () => { const t = say(sure, -9, 12, 4, false); expect(remarkOn(saved(...t), t)).toBeNull(); const mixed = [...say(sure, -9, 2), ...t.map(x => ({ ...x, at: x.at + 50 }))]; expect(remarkOn(saved(...mixed), mixed)).toBeNull(); });
  it('names a sound that often goes wrong, without a number', () => { const t = say(sure, -6, 8), r = remarkOn(saved(...t), t)!; expect(r).toBe('H at the start, as in house: this sound may need practice.'); expect(r).not.toMatch(/\d|%/); });
  it('looks at earlier rounds, but only at sounds that were just practised', () => {
    const before = say(sure, -6, 8), t = [tried(wordsOf(sure)[4]!, NOW + 50, -6, true)], other = say('ch-chair', 6, 1); expect(remarkOn(saved(...before, ...t), t)).toMatch(/^H at the start/); expect(remarkOn(saved(...before, ...other), other)).toBeNull();
  });
  it('is never said about some sounds', () => { for (const id of CAREFUL) { const t = say(id, -20, 20, 6); expect(remarkOn(saved(...t), t), id).toBeNull(); } });
  it('is one sentence at most', () => { const t = [...say('long-ee', -20, 9, 6), ...say(sure, -6, 8), ...say('ch-chair', -6, 8)]; expect(remarkOn(saved(...t), t)!.match(/\./g)).toHaveLength(1); });
});

describe('a round with the check on', () => {
  it('is made of phrases that can be checked, and nothing else', () => {
    for (const t of general.sounds) for (let i = 0; i < 20; i++) { const all = sayRound(general, t, [], 0, Math.random, true), can = (t.again ?? []).some(w => trustedIn(w)); expect(all.every(checksIn(t)), t.id).toBe(can); if (can) expect(all.every(canCheck)).toBe(true); expect(all.length, t.id).toBeGreaterThanOrEqual(can ? 9 : 8); }
  });
  it('leads from a marked word in a mix to the topic whose sound was checked', () => {
    const say = (word: string) => ({ id: `say/${word}`, kind: 'say' as const, word, again: true }), did = ['uncle', 'foot'].map(say); expect(hardTopics(general, did, [], [did[0]!]).map(t => t.id)).toEqual(['h']); expect(hardTopics(general, did, [], did).map(t => t.id).sort()).toEqual(['h', 'u-oo']); expect(hardTopics(general, did, [])).toEqual([]);
  });
  it('knows what cannot be checked', () => { const say = (word: string, again: boolean) => ({ id: `say/${word}`, kind: 'say' as const, word, again }); expect([say('foot', true), say('foot', false), say('month', true), say('thirsty', true), say('nonsense', true)].map(canCheck)).toEqual([true, false, false, false, false]); });
  it('brings back what is worth another go, moves on what is not, and leaves the rest', () => {
    const id = (w: string) => `say/${w}`, old = [id('foot'), id('put'), id('cook')].map((x, i) => ({ id: x, at: NOW - 9e7, times: 1, missed: 1, step: 1, due: NOW - i })), t = (word: string, margin: number, clear = true) => ({ tried: tried(word, NOW, margin, clear), id: id(word), again: verdictOf(tried(word, NOW, margin, clear)) === 'again' });
    const s = addChecked({ ...newState(1), general: old }, [t('foot', -6), t('put', 3), t('cook', -9, false), t('push', -6), t('took', -9, false)], NOW), by = Object.fromEntries(s.general.map(m => [m.id, m]));
    expect(by[id('foot')]).toMatchObject({ step: 1, times: 2, missed: 2 }); expect(by[id('foot')]!.due).toBeGreaterThan(NOW); expect(by[id('put')]).toMatchObject({ step: 2, missed: 1 }); expect(by[id('cook')]).toEqual(old[2]); expect(by[id('push')]).toMatchObject({ step: 1, missed: 1 }); expect(by[id('took')]).toBeUndefined();
    expect(triesOf(s.tries, 'short-u')).toHaveLength(5); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(reviewRound(general, everything(general), s.general, NOW, Math.random).map(x => x.id)).toEqual([id('cook')]);
  });
});

describe('what the check saves', () => {
  const t = say('h-start', -1.234, 5), s = addTried(newState(1), t, NOW);
  it('is rounded, kept within limits, and comes back', () => { expect(triesOf(s.tries, 'h-start')[0]!.margin).toBe(-1.23); expect(tried('house', 1, 1e9, true).margin).toBe(MARGIN); expect(Object.is(tried('house', 1, -0.001, true).margin, 0)).toBe(true); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(isBlank(s)).toBe(false); expect(openFile(exportState(s), NOW + 60)).toEqual(s); });
  it('starts empty for state from before', () => { const { tries: _, ...old } = newState(1); expect(parseState({ ...old, v: 3 }).tries).toEqual(noTries()); expect(parseState({ ...old, v: 3, tries: { evil: 1 } }).tries).toEqual(noTries()); expect(() => parseState(old)).toThrow(StateError); });
  const broken: [string, (x: any) => void][] = [
    ['nothing', x => { x.tries = null; }], ['a list', x => { x.tries = []; }], ['no date', x => { delete x.tries.forgotAt; }], ['a date that never ends', x => { x.tries.forgotAt = 9e15; }], ['a negative date', x => { x.tries.forgotAt = -1; }], ['no lists', x => { x.tries.lists = {}; }], ['many lists', x => { x.tries.lists = Array(101).fill(x.tries.lists[0]); }],
    ['the same sound twice', x => { x.tries.lists.push(x.tries.lists[0]); }], ['an odd id', x => { x.tries.lists[0].id = '__proto__'; }], ['a set that is text', x => { x.tries.lists[0].set = '1'; }], ['too many tries', x => { x.tries.lists[0].tries = Array(MOST_TRIES + 1).fill(x.tries.lists[0].tries[0]); }],
    ['markup', x => { x.tries.lists[0].tries[0].word = '<img src=x>'; }], ['an object as word', x => { x.tries.lists[0].tries[0].word = {}; }], ['a huge margin', x => { x.tries.lists[0].tries[0].margin = 1e300; }], ['no margin', x => { x.tries.lists[0].tries[0].margin = null; }], ['clear as text', x => { x.tries.lists[0].tries[0].clear = 'yes'; }], ['a date after all dates', x => { x.tries.lists[0].tries[0].at = 8.64e15; }],
  ];
  it.each(broken)('refuses %s', (_, change) => { const x = JSON.parse(JSON.stringify(s)); change(x); expect(() => parseState(x)).toThrow(StateError); });
  it('drops what it no longer checks, and lists with other limits, unread', () => {
    const x = JSON.parse(JSON.stringify(s)); x.tries.lists[0].tries.push({ word: 'nonsense', at: 1, margin: 1, clear: true }, { word: 'fish', at: 1, margin: 1, clear: true }); expect(parseState(x).tries).toEqual(s.tries);
    x.tries.lists.push({ id: 'gone', set: 1, tries: 'what?' }); expect(parseState(x).tries).toEqual(s.tries); for (const set of [0, 2, 999]) { x.tries.lists[0].set = set; expect(parseState(x).tries.lists).toEqual([]); }
  });
  it('does not take dates in the future from a file', () => { const file = openFile(exportState(addTried(newState(1), t.map(x => ({ ...x, at: x.at + 9 * DAY })), NOW + 10 * DAY)), NOW + 60); expect(file.tries.lists).toEqual([]); });
  it('stays forgotten: no older copy or file brings it back, and later tries count', () => {
    const gone = forgetTries(s); expect(gone.tries.lists).toEqual([]);
    for (const m of [mergeStates(gone, s), mergeStates(s, gone), combineWith(gone, s), replaceWith(gone, s)]) expect(m.tries).toEqual(gone.tries);
    const late = tried('house', gone.tries.forgotAt + 1, -1, true); expect(triesOf(addTried(gone, [late], late.at).tries, 'h-start')).toEqual([late]);
  });
  it('a file cannot make this device forget', () => { const file: State = { ...newState(1), tries: { forgotAt: NOW + 5 * DAY, lists: [] } }; expect(combineWith(s, file).tries).toEqual(s.tries); expect(replaceWith(s, file).tries.forgotAt).toBe(0); });
  it('goes with “Delete everything”, also from copies', () => { const gone = erase(s); expect(isBlank(gone)).toBe(true); for (const m of [mergeStates(gone, s), mergeStates(s, gone)]) expect(isBlank(m)).toBe(true); });
});

describe('the choice of this device', () => {
  it('is off for everything it cannot read', () => { for (const x of [null, undefined, '', 'x', '[]', 'null', '5', '{"on":"true","got":1,"stops":"2"}', '{"stops":-1}', '{"stops":1.5}']) expect(readChoice(x)).toEqual({ on: false, got: false, no: false, stops: 0 }); expect(readChoice('{"on":true,"got":true,"stops":99,"x":1}')).toEqual({ on: true, got: true, no: false, stops: MOST_STOPS }); });
  it('is not part of a saved copy', () => { expect(exportState(newState(1))).not.toMatch(/"on"|"got"|"stops"/); });
});

describe('the recording', () => {
  const wave = (parts: [hz: number, loud: number][]) => Float32Array.from({ length: 16000 }, (_, i) => parts.reduce((n, [hz, loud]) => n + loud * Math.sin((2 * Math.PI * hz * i) / 16000), 0));
  it('needs sound above 4 kHz for th and s', () => { expect(hiss(wave([[200, 0.5]]))).toBeLessThan(NO_HISS); expect(hiss(wave([[200, 0.5], [6000, 0.05]]))).toBeGreaterThan(NO_HISS); expect(hiss(new Float32Array(16000))).toBe(-Infinity); expect(hiss(new Float32Array(3))).toBe(-Infinity); });
  it('is read from our own WAV files', async () => { const pcm = Int16Array.of(0, 16384, -32768), x = await samples(new Blob([new Uint8Array(44), pcm])); expect([...x]).toEqual([0, 0.5, -1]); expect(MOST_SAMPLES).toBeGreaterThan(16000); });
});
