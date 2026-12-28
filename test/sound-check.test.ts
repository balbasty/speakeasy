import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHECKED, EXPERIMENTAL, TRUSTED, checkedWords, experimentalIn, limitedIn, soundIn, soundsFor, trustedIn } from '../src/check/sounds.ts';
import { MARGIN, MOST_SAMPLES } from '../src/check/protocol.ts';
import { chooseBySound } from '../src/ctc.ts';
import { MOST_STOPS, choice, isOn, possible, readChoice } from '../src/app/check/choice.ts';
import { SOUND_CHECK } from '../src/config.ts';
import { withAnswers, withCheck } from '../scripts/check-parts.ts';
import { levelOf, mistakeIn, remarkOn, verdictOf } from '../src/app/check/say.ts';
import { askedOf, levelIn } from '../src/app/check/asked.ts';
import { nowOf, type Understood } from '../src/app/check/CheckIt.tsx';
import { swapsOf } from '../src/app/general/swaps.ts';
import { LIMITS, between } from '../src/sounds/single.ts';
import { SOUNDS } from '../src/sounds/words.ts';
import { NO_HISS, hiss, needsHiss, samples } from '../src/app/check/sound.ts';
import { exportState, openFile } from '../src/app/lib/backup.ts';
import { StateError, addChecked, addPractised, addTried, combineWith, erase, forgetTries, isBlank, mergeStates, newState, parseState, replaceWith, type State } from '../src/app/lib/state.ts';
import { MOST_TRIES, noTries, tried, triesOf, type Tried, type Tries } from '../src/app/lib/tries.ts';
import { general } from '../src/app/general/content.ts';
import { clipsOf, isAgain, wordsOf as allIn } from '../src/app/general/types.ts';
import { everything, reviewRound, sayRound } from '../src/app/general/choose.ts';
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
  it('comes in two kinds: sounds that may change what comes back, and experimental ones', () => {
    expect(TRUSTED.map(s => s.id)).toEqual(['long-ee', 'h-start', 'no-h', 's-end', 'ch-chair']); expect(EXPERIMENTAL.map(s => s.id)).toEqual(['short-i', 'short-u', 'a-hat', 'u-cup', 'er-work', 'o-boat', 'th-think', 'th-this', 'ed-t', 'ed-d']);
    for (const w of ['fish', 'foot', 'early', 'washed', 'called', 'bank', 'country', 'soap', 'thirsty', 'mother']) { expect(experimentalIn(w), w).toBeDefined(); expect(trustedIn(w), w).toBeUndefined(); } expect(trustedIn('green')).toBeDefined(); expect(experimentalIn('green')).toBeUndefined(); for (const w of ['girl', 'helped', 'month', 'clothes', 'job', 'constructor']) expect(limitedIn(w), w).toBeUndefined();
  });
  it('needs strong evidence before another word is named, and some before the word itself', () => { for (const s of [...TRUSTED, ...EXPERIMENTAL]) { const w = Object.keys(s.words).find(w => limitedIn(w) === s)!; expect(of(w, s.strong), s.id).toBe('again'); expect(of(w, s.strong + 0.01), s.id).toBe('unclear'); expect(of(w, 1.01), s.id).toBe('fine'); expect(of(w, 0.01), s.id).toBe(s.id === 'short-u' ? 'fine' : 'unclear'); expect(of(w, -40, false), s.id).toBe('unclear'); expect(s.strong).toBeLessThanOrEqual(s.experimental ? -0.5 : -2.5); } });
  it('has no limit in the phrase for j', () => { const others = SOUNDS.filter(s => s.strong === null); expect(others.map(s => s.id)).toEqual(['j-job']); for (const w of others.flatMap(s => Object.keys(s.words))) { expect(limitedIn(w)).toBeUndefined(); expect(trustedIn(w)).toBeUndefined(); } });
  const wrong = (w: string, has: string) => askedOf(w)!.sounds[1].find(x => x.includes(has))!, said = (w: string, has: string) => { const m = mistakeIn(w, wrong(w, has)); return `${m.name ?? `${w} ${m.as}`} | ${m.what}`; };
  it('names the other word, or what was different where there is no such word', () => {
    expect(said('green', 'ɪ')).toBe('grin | Your vowel sounded like the short i in “grin”.'); expect(said('milk', 'iː')).toBe('milk with a long ee | Your vowel sounded like the long ee in “sheep”.'); expect(said('foot', 'uː')).toMatch(/^foot with a long oo/);
    expect(said('washed', 'ʃ ɪ d')).toBe('washed with an extra syllable at the end | You said the e of -ed.'); expect(said('washed', 'ʃ ɐ')).toBe('wash | We did not hear the t at the end.'); expect(said('arm', 'h')).toMatch(/^harm \| .*as in “harm”/); expect(said('chair', 'ʃ')).toMatch(/^share/); expect(said('chips', 's ɪ')).toMatch(/^sips/);
    for (const [w, x, says] of [['bank', 'b ɛ', 'bed'], ['bank', 'b ɑː', 'heart'], ['bank', 'b ʌ', 'bunk'], ['bus', 'b uː', 'food'], ['bus', 'b æ', 'hat'], ['soap', 's ɔː p', 'walk'], ['bath', 'ɑː t ', 'tree'], ['bath', 'ɑː s', 'sick'], ['that', 'eɪ d', 'day'], ['that', 'eɪ z', 'zoo']] as const) expect(said(w, x), `${w} ${x}`).toContain(`“${says}”`);
  });
  it('has something to say about every mistake it can hear, with a tip and no loose ends', () => {
    const clips = new Set(clipsOf(general).map(c => c.id));
    for (const w of [...TRUSTED, ...EXPERIMENTAL].flatMap(s => Object.keys(s.words)).filter(limitedIn)) for (const way of [...soundsFor(w)[1].filter((_, i) => i % 7 === 0), undefined]) { const m = mistakeIn(w, way); expect(m.name, w).not.toBe(w); expect(m.tip && m.right.includes(w), w).toBeTruthy(); expect(`${m.what}${m.right}${m.tip}`, w).not.toMatch(/[{}]|correct|wrong|score|French/i); if (m.hear) expect(clips.has(m.hear.clip), m.hear.clip).toBe(true); }
  });
});

describe('every word of the general practice', () => {
  const words = Object.keys(general.words), alone = words.filter(w => !isAgain(general, w)), vocab = JSON.parse(readFileSync(new URL('./fixture/ipa-vocab.json', import.meta.url), 'utf8')) as Record<string, number>;
  const said = (w: string, swap: string) => { const s = askedOf(w)!.slips.find(s => s.swap?.swap === swap)!, m = mistakeIn(w, [...s.ways][0]); return `${m.name ?? `${w} ${m.as}`} | ${m.what}`; };
  it('can be checked, with symbols that the model knows and never the same for right and wrong', () => {
    for (const w of new Set(general.sounds.flatMap(allIn))) { const [right, wrong, neither] = askedOf(w)!.sounds; expect(right.length && wrong.length, w).toBeTruthy(); expect(right.length + wrong.length + neither.length, w).toBeLessThan(600); for (const x of [...right, ...wrong, ...neither]) for (const s of x.split(' ')) expect(Object.hasOwn(vocab, s), `${w}: ${s}`).toBe(true); expect(right.filter(x => wrong.includes(x) || neither.includes(x)), w).toEqual([]); expect(wrong.filter(x => neither.includes(x)), w).toEqual([]); for (const s of askedOf(w)!.slips) expect(s.ways.size, w).toBeGreaterThan(0); }
    for (const w of ['', '__proto__', 'constructor', 'nonsense']) expect(askedOf(w)).toBeNull();
  });
  it('is compared with its close words in every topic', () => {
    for (const t of general.sounds) for (const [a, b] of t.pairs) for (const [x, y] of [[a, b], [b, a]] as const) { const s = between(general.words[x]!.sounds, general.words[y]!.sounds); expect(LIMITS[s.swap], `${x}-${y}`).toBeDefined(); if (!isAgain(general, x)) expect(said(x, s.swap), x).toMatch(new RegExp(`^${y} \\|`)); }
    expect(swapsOf(general, 'cheap').map(s => s.swap)).toEqual(['iː>ɪ', 'tʃ>ʃ', 'tʃ>dʒ']); expect(swapsOf(general, 'decided').map(s => s.swap)).toEqual(['ɪ d>']);
  });
  it('names the other word, or what was different', () => {
    expect(said('ship', 'ɪ>iː')).toBe('sheep | Your vowel sounded like the long ee in “sheep”.'); expect(said('three', 'θ>t')).toMatch(/^tree \| Your th sounded like the t in “tree”/); expect(said('job', 'dʒ>ʒ')).toBe('job with a softer j | Your j sounded like the soft sound in “measure”.'); expect(said('ear', '>h')).toMatch(/^hear/); expect(said('worked', 't>')).toBe('work | We did not hear the t at the end.'); expect(said('good', 'ʊ>uː')).toBe('good with a long oo | Your vowel sounded like the long oo in “food”.'); expect(said('believe', 'v>f')).toMatch(/^belief/);
  });
  it('has something to say about every mistake, with a tip and no loose ends', () => {
    const clips = new Set(clipsOf(general).map(c => c.id));
    for (const w of words) for (const s of askedOf(w)!.slips) { const m = mistakeIn(w, [...s.ways][0]); expect(m.name, w).not.toBe(w); expect(m.tip && m.right.includes(w), w).toBeTruthy(); expect(`${m.what}${m.right}${m.tip}`.replace(`“${w}”`, ''), w).not.toMatch(/[{}]|undefined|correct|wrong|score|French/i); if (!isAgain(general, w)) expect(m.tip, w).not.toMatch(/\bagain\b/); if (m.hear) expect(clips.has(m.hear.clip), m.hear.clip).toBe(true); expect(general.sounds.find(t => t.id === s.topic), w).toBeDefined(); }
  });
  it('has one of three levels, and the weakest where the model was hardly measured or often wrong', () => {
    const count = (l: string) => alone.filter(w => levelIn(w) === l).length; expect(count('reliable') + count('experimental') + count('weak')).toBe(alone.length); for (const l of ['reliable', 'experimental', 'weak']) expect(count(l), l).toBeGreaterThan(30);
    for (const w of ['walk', 'heart', 'worked', 'trees']) expect(levelIn(w), w).toBe('reliable'); for (const w of ['ship', 'big', 'think', 'watch']) expect(levelIn(w), w).toBe('experimental'); for (const w of ['job', 'hat', 'cup', 'thing', 'three', 'believe', 'girl', 'month', 'helped', 'nonsense']) expect(levelIn(w), w).toBe('weak');
    for (const [k, { strong, sure }] of Object.entries(LIMITS)) { expect(strong, k).toBeLessThanOrEqual(-0.5); expect(sure, k).toBeGreaterThanOrEqual(0); }
  });
  it('never trusts a word more than any topic with it allows, whichever topic it is practised in', () => {
    const order = ['reliable', 'experimental', 'weak'], lower: string[] = [];
    for (const w of words) {
      const { level, slips } = askedOf(w)!, home = slips[0]!.topic;
      for (const t of general.sounds.filter(t => allIn(t).includes(w))) for (const s of slips.filter(s => s.topic === t.id)) expect(order.indexOf(level), `${w} in ${t.id}`).toBeGreaterThanOrEqual(order.indexOf(s.level));
      expect(levelOf(tried(w, 1, 20, true)), w).toBe(level); expect(levelOf(tried(w, 1, 0, false)), w).toBe(level); // understood, and not sure
      if (isAgain(general, w) && level !== slips[0]!.level) { lower.push(w); expect(general.sounds.some(t => t.id !== home && allIn(t).includes(w)), w).toBe(true); expect(levelOf(tried(w, 1, -20, true), [...slips[0]!.ways][0]), w).toBe(slips[0]!.level); }
    }
    expect(lower.sort()).toEqual(['always', 'birthday', 'called', 'evening', 'help', 'ice', 'joke', 'love', 'road', 'street', 'this', 'uncle', 'weather']);
    // The number about the h is kept all the same, and only that.
    const now = (way?: string, margin = 5) => nowOf('uncle', { is: 'done', tried: tried('uncle', NOW, margin, true), way }) as Understood, [h, vowel] = askedOf('uncle')!.slips;
    expect(now()).toMatchObject({ verdict: 'fine', level: 'weak', counts: true }); expect(now([...h!.ways][0], -9)).toMatchObject({ verdict: 'again', level: 'reliable', counts: true }); expect(now([...vowel!.ways][0], -9)).toMatchObject({ verdict: 'again', level: 'weak', counts: false });
    expect(nowOf('road', { is: 'done', tried: tried('road', NOW, 5, true) })).toMatchObject({ counts: false });
  });
  it('trusts what it says about a mistake as far as that comparison, not the others of the word', () => {
    const { slips } = askedOf('hall')!, way = (swap: string) => [...slips.find(s => s.swap?.swap === swap)!.ways][0]!, t = tried('hall', 1, -9, true); expect(levelOf(t, way('h>'))).toBe('reliable'); expect(levelOf(t, way('ɔː>əʊ'))).toBe('weak'); expect(levelOf({ ...t, margin: 9 })).toBe('weak');
    expect(verdictOf(tried('ship', 1, -2, true), [...askedOf('ship')!.slips[0]!.ways][0])).toBe('again'); expect(verdictOf(tried('ship', 1, -1.9, true), [...askedOf('ship')!.slips[0]!.ways][0])).toBe('unclear'); expect(verdictOf(tried('ship', 1, -9, false))).toBe('unclear');
  });
  it('saves no numbers for words said alone, nor about a second sound in the phrase', () => {
    const now = (w: string, margin: number, way?: string) => nowOf(w, { is: 'done', tried: tried(w, NOW, margin, true), way }) as Understood;
    for (const w of alone) expect(saved(now(w, -9).tried).lists, w).toEqual([]);
    const [main, extra] = askedOf('help')!.slips; expect(now('help', -9, [...main!.ways][0])).toMatchObject({ verdict: 'again', level: 'reliable', tried: { clear: true } }); expect(now('help', -9, [...extra!.ways][0])).toMatchObject({ verdict: 'again', level: 'weak', tried: { clear: false } });
  });
  it('needs high sounds in the recording only for th, s and z', () => { for (const [w, yes] of [['think', true], ['sink', true], ['prize', true], ['trees', true], ['mother', true], ['cats', true], ['ship', false], ['job', false], ['tree', true], ['walk', false], ['cat', false]] as const) expect(needsHiss(askedOf(w)!), w).toBe(yes); });
});

describe('what is said about a sound', () => {
  const sure = 'h-start';
  it('is nothing without tries, or when all went well', () => { expect(remarkOn(noTries(), [])).toBeNull(); const t = say(sure, 6, 6); expect(remarkOn(saved(...t), t)).toBeNull(); });
  it('is nothing after a few tries or with one or two words, however bad', () => {
    for (let n = 1; n < RULE.tries; n++) { const t = say(sure, -9, n); expect(remarkOn(saved(...t), t), `${n}`).toBeNull(); }
    for (const words of [1, 2]) { const t = say(sure, -9, 12, words); expect(remarkOn(saved(...t), t)).toBeNull(); }
  });
  it('is nothing from tries that were not clear', () => { const t = say(sure, -9, 12, 4, false); expect(remarkOn(saved(...t), t)).toBeNull(); const mixed = [...say(sure, -9, 2), ...t.map(x => ({ ...x, at: x.at + 50 }))]; expect(remarkOn(saved(...mixed), mixed)).toBeNull(); });
  it('names a sound that often goes wrong, without a number', () => { const t = say(sure, -6, 8), r = remarkOn(saved(...t), t)!; expect(r).toBe('In your last rounds, we often misunderstood this sound: the h at the start, as in house.'); expect(r).not.toMatch(/\d|%/); });
  it('looks at earlier rounds, but only at sounds that were just practised', () => {
    const before = say(sure, -6, 8), t = [tried(wordsOf(sure)[4]!, NOW + 50, -6, true)], other = say('ch-chair', 6, 1); expect(remarkOn(saved(...before, ...t), t)).toMatch(/the h at the start/); expect(remarkOn(saved(...before, ...other), other)).toBeNull();
  });
  it('is never said about experimental sounds, and nothing about them is saved', () => { for (const { id, words } of EXPERIMENTAL) { const t = Array.from({ length: 20 }, (_, i) => tried(Object.keys(words)[i % 5]!, NOW + i, -20, true)); expect(remarkOn(saved(...t), t), id).toBeNull(); expect(saved(...t).lists, id).toEqual([]); } });
  it('is one sentence at most', () => { const t = [...say('long-ee', -20, 9, 6), ...say(sure, -6, 8), ...say('ch-chair', -6, 8)]; expect(remarkOn(saved(...t), t)!.match(/\./g)).toHaveLength(1); });
});

describe('a round with the check on', () => {
  it('is the same as without it: words alone, then phrases', () => { for (const t of general.sounds) for (let i = 0; i < 20; i++) { const all = sayRound(general, t, [], 0, Math.random); expect(all.every(x => x.kind === 'say' && !!askedOf(x.word)), t.id).toBe(true); expect(all.some(x => x.kind === 'say' && !x.again), t.id).toBe(true); } });
  it('leads from a marked word in a mix to the topic whose sound was checked', () => {
    const say = (word: string) => ({ id: `say/${word}`, kind: 'say' as const, word, again: true }), did = ['uncle', 'foot'].map(say), marked = (word: string, topic: string) => ({ item: say(word), topic }); expect(hardTopics(general, did, [], [marked('uncle', 'h')]).map(t => t.id)).toEqual(['h']); expect(hardTopics(general, did, [], [marked('uncle', 'h'), marked('foot', 'u-oo')]).map(t => t.id).sort()).toEqual(['h', 'u-oo']); expect(hardTopics(general, did, [])).toEqual([]);
  });
  const id = (w: string) => `say/${w}`, of = (s: State, w: string) => s.general.find(m => m.id === id(w));
  const t = (word: string, margin: number, clear = true) => ({ tried: tried(word, NOW, margin, clear), id: id(word), again: verdictOf(tried(word, NOW, margin, clear)) === 'again' });
  it('counts a word at once, and what is due stays due', () => {
    const old = [id('hotel'), id('arm')].map(x => ({ id: x, at: NOW - 9e7, times: 1, missed: 1, step: 1, due: NOW - 1 })), s = ['hotel', 'house'].reduce((s, w) => addPractised(s, id(w), NOW), { ...newState(1), general: old });
    expect(of(s, 'hotel')).toEqual({ ...old[0], at: NOW, times: 2 }); expect(of(s, 'house')).toEqual({ id: id('house'), at: NOW, times: 1, missed: 0, step: 0, due: 0 }); expect(of(s, 'arm')).toEqual(old[1]); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(reviewRound(general, everything(general), s.general, NOW, Math.random)).toHaveLength(2);
  });
  it('then brings back what is worth another go, moves on what is due, and leaves the rest', () => {
    const old = [id('hotel'), id('house'), id('horse')].map((x, i) => ({ id: x, at: NOW - 9e7, times: 1, missed: 1, step: 1, due: NOW - i })), words = [t('hotel', -9), t('house', 3), t('horse', -9, false), t('half', -9), t('heavy', 3), t('arm', -9, false)];
    const before = words.reduce((s, w) => addPractised(s, w.id, NOW), { ...newState(1), general: old } as State), s = addChecked(before, words, NOW);
    expect(of(s, 'hotel')).toMatchObject({ step: 1, times: 2, missed: 2 }); expect(of(s, 'hotel')!.due).toBeGreaterThan(NOW); expect(of(s, 'house')).toMatchObject({ step: 2, times: 2, missed: 1 }); expect(of(s, 'half')).toMatchObject({ step: 1, times: 1, missed: 1 }); for (const w of ['horse', 'heavy', 'arm']) expect(of(s, w), w).toEqual(of(before, w));
    expect(triesOf(s.tries, 'h-start')).toHaveLength(5); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(reviewRound(general, everything(general), s.general, NOW, Math.random).map(x => x.id)).toEqual([id('horse')]);
    expect(of(addChecked(newState(1), [t('hotel', -9)], NOW), 'hotel')).toMatchObject({ step: 1, times: 1, missed: 1 }); // everything was deleted meanwhile
  });
  it('never calls a word known: it keeps coming back, every three weeks at most', () => {
    let s: State = { ...newState(1), general: [{ id: id('hotel'), at: NOW, times: 1, missed: 1, step: 1, due: NOW }] }, now = NOW; const steps = [];
    for (let i = 0; i < 6; i++) { s = addChecked(addPractised(s, id('hotel'), now), [t('hotel', 5)], now); steps.push(of(s, 'hotel')!.step); now = of(s, 'hotel')!.due; } expect(steps).toEqual([2, 3, 4, 4, 4, 4]);
  });
});

describe('what the check saves', () => {
  const t = say('h-start', -1.234, 5), s = addTried(newState(1), t, NOW);
  it('is rounded, kept within limits, and comes back', () => { expect(triesOf(s.tries, 'h-start')[0]!.margin).toBe(-1.23); expect(tried('house', 1, 1e9, true).margin).toBe(MARGIN); expect(Object.is(tried('house', 1, -0.001, true).margin, 0)).toBe(true); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(isBlank(s)).toBe(false); expect(openFile(exportState(s), NOW + 60)).toEqual(s); });
  it('starts empty for state from before', () => { const { v: _, tries: _t, exams: _e, ...rest } = newState(1), old = { ...rest, prefsAt: 0, practices: [], topic: { title: '', points: [], at: 0 }, settings: { ...rest.settings, examDate: null } }; expect(parseState({ ...old, v: 3 }).tries).toEqual(noTries()); expect(parseState({ ...old, v: 3, tries: { evil: 1 } }).tries).toEqual(noTries()); expect(() => parseState({ ...old, v: 4 })).toThrow(StateError); expect(() => parseState({ ...newState(1), tries: undefined })).toThrow(StateError); });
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
    const gone = forgetTries(s, NOW); expect(gone.tries.lists).toEqual([]);
    for (const m of [mergeStates(gone, s), mergeStates(s, gone), combineWith(gone, s), replaceWith(gone, s)]) expect(m.tries).toEqual(gone.tries);
    const late = tried('house', gone.tries.forgotAt + 1, -1, true); expect(triesOf(addTried(gone, [late], late.at).tries, 'h-start')).toEqual([late]);
  });
  it('is forgotten up to tomorrow at most, so a wrong clock cannot stop the check for years', () => { const far = { ...s, tries: { forgotAt: NOW + 900 * DAY, lists: [{ id: 'h-start', set: 1, tries: [tried('house', NOW + 800 * DAY, 1, true)] }] } }; expect(forgetTries(far, NOW).tries).toEqual({ forgotAt: NOW + DAY, lists: [] }); });
  it('a file cannot make this device forget', () => { const file: State = { ...newState(1), tries: { forgotAt: NOW + 5 * DAY, lists: [] } }; expect(combineWith(s, file).tries).toEqual(s.tries); expect(replaceWith(s, file).tries.forgotAt).toBe(0); });
  it('goes with “Delete everything”, also from copies', () => { const gone = erase(s); expect(isBlank(gone)).toBe(true); for (const m of [mergeStates(gone, s), mergeStates(s, gone)]) expect(isBlank(m)).toBe(true); });
});

describe('the choice of this device', () => {
  it('is off for everything it cannot read', () => { for (const x of [null, undefined, '', 'x', '[]', 'null', '5', '{"on":"true","got":1,"stops":"2"}', '{"stops":-1}', '{"stops":1.5}']) expect(readChoice(x)).toEqual({ on: false, got: false, no: false, told: false, each: false, stops: 0 }); expect(readChoice('{"on":true,"got":true,"stops":99,"x":1}')).toEqual({ on: true, got: true, no: false, told: false, each: false, stops: MOST_STOPS }); });
  it('is not part of a saved copy', () => { expect(exportState(newState(1))).not.toMatch(/"on"|"got"|"stops"/); });
});

describe('the recording', () => {
  const wave = (parts: [hz: number, loud: number][]) => Float32Array.from({ length: 16000 }, (_, i) => parts.reduce((n, [hz, loud]) => n + loud * Math.sin((2 * Math.PI * hz * i) / 16000), 0));
  it('needs sound above 4 kHz for th and s', () => { expect(hiss(wave([[200, 0.5]]))).toBeLessThan(NO_HISS); expect(hiss(wave([[200, 0.5], [6000, 0.05]]))).toBeGreaterThan(NO_HISS); expect(hiss(new Float32Array(16000))).toBe(-Infinity); expect(hiss(new Float32Array(3))).toBe(-Infinity); });
  it('is read from our own WAV files', async () => { const pcm = Int16Array.of(0, 16384, -32768), x = await samples(new Blob([new Uint8Array(44), pcm])); expect([...x]).toEqual([0, 0.5, -1]); expect(MOST_SAMPLES).toBeGreaterThan(16000); });
});

describe('the switch', () => {
  const notice = withAnswers(readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8'), false);
  it('is what the build was told, and what src/config.ts says otherwise', () => {
    const way = process.env.SOUND_CHECK, said = /\?\? (true|false);\n$/.exec(readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8'))![1];
    expect(SOUND_CHECK).toBe(way ? way === 'on' : said === 'true');
  });
  it('counts more than what a device has chosen, so nothing starts when it is off', () => {
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k.endsWith('check') ? '{"on":true,"got":true,"no":false,"stops":0,"told":false}' : null) }); vi.stubGlobal('caches', {}); vi.stubGlobal('navigator', { locks: { request() { /* never */ } } });
    expect([choice().on, possible(), isOn()]).toEqual([true, SOUND_CHECK, SOUND_CHECK]); vi.unstubAllGlobals();
  });
  it('takes everything about the check out of the privacy notice, and nothing else', () => {
    const on = withCheck(notice, true), off = withCheck(notice, false); expect(on).toBe(notice.replace(/<span data-check>([\s\S]*?)<\/span>/g, '$1').replaceAll(' data-check', ''));
    expect(on.match(/Check my sounds/g)!.length).toBeGreaterThan(4); expect(off).not.toMatch(/my sounds|the check|a model on your device/i); const lines = off.split('\n'); expect(lines.length).toBe(on.split('\n').length - 4); expect(lines.filter(l => !on.includes(l)).length).toBe(2);
    expect(off).toContain('and your exam date. It never holds recordings.'); expect(off).toContain('your name and email address there. The app keeps'); for (const x of ['p', 'li', 'ul', 'span']) expect(off.match(new RegExp(`<${x}[ >]`, 'g'))?.length, x).toBe(off.match(new RegExp(`</${x}>`, 'g'))?.length);
  });
  it('stops the build when something about the check is left', () => { expect(() => withCheck('<p>Check my sounds</p>', false)).toThrow(/speaks of/); expect(() => withCheck('<b data-check>x</b>', true)).toThrow(/could not be read/); });
});
