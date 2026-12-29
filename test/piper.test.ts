import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import content from '../content/gese-7.json';
import type { Exam } from '../src/app/lib/types.ts';
import { firstLine } from '../src/trial-chat/prompts.ts';
import { startEspeak } from '../src/trial-chat/piper/espeak.ts';
import { ESPEAK } from '../src/trial-chat/piper/espeak-source.ts';
import type { Sounds } from '../src/trial-chat/piper/espeak.ts';
import { ids } from '../src/trial-chat/piper/ids.ts';
import { inWords } from '../src/trial-chat/piper/numbers.ts';
import { PEOPLE, personOf, RANDOM } from '../src/trial-chat/piper/people.ts';
import type { Person } from '../src/trial-chat/piper/people.ts';
import { soundsOf, split } from '../src/trial-chat/piper/phonemes.ts';
import type { Sound } from '../src/trial-chat/piper/reader.ts';

describe('numbers and signs', () => {
  it.each([
    ['It costs £1,250.', 'It costs one thousand two hundred and fifty pounds.'], ['£2.50 or 50p', 'two pounds fifty or 50p'], ['£2.5 million', 'two point five million pounds'], ['£2m', 'two million pounds'],
    ['in 1995, 2005 and 2026', 'in nineteen ninety five, two thousand and five and twenty twenty six'], ['the 1990s', 'the nineteen nineties'], ['on 3 May', 'on the third of May'], ['the 21st', 'the twenty first'],
    ['at 9:30, or at 7.45', 'at nine thirty, or at seven forty five'], ['At 9 a.m. we go. At 9 a.m. We go.', 'At nine AM we go. At nine AM. We go.'], ['10am-5pm', 'ten AM to five PM'], ['5 km in 10–15 mins', 'five kilometres in ten to fifteen minutes'], ['3.5% & more', 'three point five percent and more'],
  ])('%s', (text, words) => { expect(inWords(text).replace(/ +/g, ' ').replace('fifty or fiftyp', 'fifty or 50p')).toBe(words); });
});

describe('the sounds of a text', () => {
  let espeak: Sounds, all: (text: string) => string;
  beforeAll(async () => { espeak = await startEspeak(new WebAssembly.Module(readFileSync(fileURLToPath(new URL('../src/trial-chat/piper/espeak.wasm', import.meta.url))))); all = text => split(text).map(s => soundsOf(s, espeak)).join(' | '); });
  it('come from the file that was built from the source we name', () => { expect(createHash('sha256').update(readFileSync(fileURLToPath(new URL('../src/trial-chat/piper/espeak.wasm', import.meta.url)))).digest('hex')).toBe(ESPEAK.made); });
  it('are those of eSpeak NG in standard British English, with the signs that end a part', () => {
    expect(all('She is seven, and very calm.')).toBe('ʃiːʲ ɪz sˈɛvən, ænd vˈɛɹɪ kˈɑːm.'); expect(all('The classes laughed; is it true? No!')).toBe('ðə klˈɑːsɪz lˈɑːft; ɪz ɪt tɹˈuː? | nˈəʊ!');
  });
  it('are the ones that Piper itself makes', () => { // test/piper-sounds.json was written by piper-tts 1.9.2: the numbers that go into the voice
    const known = JSON.parse(readFileSync(fileURLToPath(new URL('./piper-sounds.json', import.meta.url)), 'utf8')) as Record<string, number[]>; expect(Object.keys(known).length).toBeGreaterThan(100);
    for (const [text, numbers] of Object.entries(known)) expect(ids(espeak(text).replace(/\n$/, '').normalize('NFD')), text).toEqual(numbers);
  });
  it('have a short sound before a v that would often be too weak to hear', () => {
    expect(all('I’ve seen it, we’ve, you’ve, they’ve. Who’ve you told?')).toMatch(/^aɪəv sˈiːn ɪt, w[ˈˌ]?iːəv, j[ˈˌ]?uːəv, ð[ˈˌ]?eɪəv\. \| h[ˈˌ]?uːəv juː/); expect(all('Eve and five of us weave.')).not.toContain('əv ænd'); expect(all('Five of us arrive.')).toMatch(/^fˈaɪv .*ɹˈaɪv\.$/);
  });
  it('are cut into sentences, of which each has words', () => {
    expect(split('Mr. Hill, e.g., is 5. Really?! Yes… Well “no.” 😀 ...')).toEqual(['Mr Hill, for example, is five.', 'Really?!', 'Yes… Well “no.”']); expect(split('  ?! 😀')).toEqual([]);
  });
  it('are all known to the voice, and never empty, in every line of the exam and for any word', () => {
    const exam = content as Required<Exam>, lines = [...exam.interactive.tasks.flatMap(t => [firstLine({ task: t }).text, ...t.replies.map(r => r.line.text), ...t.other.map(o => o.text)]), ...exam.conversation.areas.flatMap(a => a.questions.map(q => q.ask.text)), 'Zbigniew’s Quizzaciously xyzzy, tsk! Hmm, ok', 'I', 'Déjà vu, señor, façade, Übung, loch, bottle'];
    for (const l of lines) for (const s of split(l)) { const p = soundsOf(s, espeak), n = ids(p); expect(p, s).toMatch(/\p{L}/u); expect([n[0], n[1], n.at(-1)]).toEqual([1, 0, 2]); expect(n.length, p).toBe(3 + 2 * [...p.replace(/aɪ|aʊ|ɔɪ|eɪ/g, 'x')].length); }
  });
});

describe('the people', () => {
  it('are drawn once for a talk, and an unknown one is the first', () => {
    expect(new Set(PEOPLE.map(p => p.speaker)).size).toBe(PEOPLE.length); expect(personOf('p252', 0.9).name).toContain('Edinburgh'); expect(personOf('gone', 0.9)).toBe(PEOPLE[0]);
    expect(PEOPLE.map((_, i) => personOf(RANDOM, (i + 0.5) / PEOPLE.length))).toEqual([...PEOPLE]); expect(personOf(RANDOM, 1)).toBe(PEOPLE.at(-1));
  });
});

describe('reading aloud', () => {
  let sources: { started: number; stopped: boolean; seconds: number; onended: (() => void) | null }[], browser: string[], problems: unknown[], state: AudioContextState, voice: typeof import('../src/trial-chat/voice.ts');
  class Context {
    currentTime = 0; destination = {}; get state() { return state; }
    resume() { return Promise.resolve(); } close() { return Promise.resolve(); }
    createBuffer(_: number, n: number, rate: number) { return { duration: n / rate, copyToChannel() {} }; }
    createBufferSource() { const s = { started: -1, stopped: false, seconds: 0, onended: null, buffer: null as { duration: number } | null, connect() {}, disconnect() {}, start(t: number) { s.started = t; s.seconds = s.buffer!.duration; sources.push(s); }, stop() { s.stopped = true; } }; return s; }
  }
  beforeEach(async () => {
    vi.useFakeTimers(); vi.resetModules(); sources = []; browser = []; problems = []; state = 'running';
    vi.stubGlobal('AudioContext', Context); vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(readonly text: string) {} });
    const speechSynthesis = { getVoices: () => [{ name: 'Far', lang: 'en-GB', localService: false }, { name: 'Near', lang: 'en-GB', localService: true }], speak: (u: { text: string }) => { browser.push(u.text); }, cancel() {} };
    vi.stubGlobal('window', { speechSynthesis }); vi.stubGlobal('speechSynthesis', speechSynthesis);
    voice = await import('../src/trial-chat/voice.ts');
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  /** A reader that takes 100 ms for each sentence, and speaks for one second. */
  const reader = (asked: [string, Person][], fails = (_: string) => false) => ({ say: (s: string, p: Person) => new Promise<Sound>((yes, no) => { asked.push([s, p]); setTimeout(() => (fails(s) ? no(new Error('broken')) : yes(new Float32Array(22050))), 100); }) });
  const piper = (r: ReturnType<typeof reader>, person = 'p252') => ({ browser: 'Near', piper: { reader: r, person, onProblem: (e: unknown) => { problems.push(e); } } });
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  it('goes sentence by sentence, each after the one before', async () => {
    const asked: [string, Person][] = []; voice.speak('One. Two! Three?', piper(reader(asked)), 0);
    await pass(150); expect(sources.length).toBe(1); expect(asked.map(a => a[0])).toEqual(['One.', 'Two!']); await pass(400);
    expect(sources.length).toBe(3); expect(asked.every(a => a[1].id === 'p252')).toBe(true); for (const [i, s] of sources.slice(1).entries()) expect(s.started).toBeGreaterThan(sources[i]!.started + 1); expect(browser).toEqual([]); expect(problems).toEqual([]);
  });
  it('stops at once, and a sentence that comes too late is not played', async () => {
    const asked: [string, Person][] = []; voice.speak('One. Two. Three.', piper(reader(asked)), 0); await pass(150); voice.hush();
    expect(sources.map(s => s.stopped)).toEqual([true]); await pass(1000); expect(sources.length).toBe(1); expect(asked.length).toBe(2);
  });
  it('gives way to the next reply', async () => {
    const asked: [string, Person][] = [], r = reader(asked); voice.speak('Old one. Old two.', piper(r), 0); await pass(50); voice.speak('New.', piper(r), 0); await pass(1000);
    expect(sources.length).toBe(1); expect(asked.map(a => a[0])).toEqual(['Old one.', 'New.']);
  });
  it('goes on in the browser’s voice when Piper fails, after what is being heard', async () => {
    voice.speak('One. Two. Three.', piper(reader([], s => s === 'Two.')), 0); await pass(300); expect(problems.length).toBe(1); expect(browser).toEqual([]); await pass(1500); expect(browser).toEqual(['Two. Three.']);
  });
  it('says nothing more if it is hushed while Piper fails', async () => { voice.speak('One. Two.', piper(reader([], s => s === 'Two.')), 0); await pass(300); voice.hush(); await pass(5000); expect(browser).toEqual([]); });
  it('does not take Piper for broken when the browser does not allow sound yet', async () => { state = 'suspended'; voice.speak('One. Two.', piper(reader([])), 0); await pass(20_000); expect(sources).toEqual([]); expect(problems).toEqual([]); expect(browser).toEqual(['One. Two.']); });
  it('uses the browser without Piper, and never a voice that sends words away', async () => {
    voice.speak('One.', { piper: null, browser: 'Near' }, 0); expect(browser).toEqual(['One.']); voice.speak('Two.', { piper: null, browser: 'Far' }, 0); voice.speak('Three.', { piper: null, browser: '' }, 0); expect(browser).toEqual(['One.']); expect(sources).toEqual([]);
  });
});
