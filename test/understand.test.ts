import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkExamples } from '../scripts/check-examples.ts';
import { exportState } from '../src/app/lib/backup.ts';
import { PREFIX, Store } from '../src/app/lib/store.ts';
import type { Exam, Line } from '../src/app/lib/types.ts';
import { followUpOrder } from '../src/understand/answer.ts';
import { Chooser, lineFor, parts, textsOf } from '../src/understand/choose.ts';
import type { Examples, Understood } from '../src/understand/choose.ts';
import { ModelFailed } from '../src/errors.ts';
import { Understanding } from '../src/understand/engine.ts';
import type { ExampleFile, Model } from '../src/understand/engine.ts';
import { SafeExaminer } from '../src/understand/examiner.ts';
import { readDevice, savedWay, saveWay, WAY_KEY } from '../src/app/examiner/choice.ts';
import type { Examiner, Say } from '../src/understand/examiner.ts';
import type { Role, Speech } from '../src/understand/models.ts';
import { LONGEST, pieces } from '../src/understand/pieces.ts';
import { asksAgain, asksBack, isQuestion, sentences } from '../src/understand/text.ts';

const json = (f: string) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const exam: Required<Exam> = json('content/gese-7.json'), file: ExampleFile = json('content/understand/gese-7.json'), dog = exam.interactive.tasks[0]!, examples = file.tasks[dog.id]!;

/** A pretend sentence model: it only counts words, each in its own place. */
const SIZE = 512, vector = (text: string) => { const v = new Float32Array(SIZE); for (const w of text.toLowerCase().match(/[a-z']+/g) ?? []) { let h = 7; for (const c of w) h = (h * 31 + c.charCodeAt(0)) % SIZE; v[h]! += 1; } const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

describe('rules about speech', () => {
  it('know a question, also without its mark', () => {
    for (const s of ['How long would it be alone.', 'And do you have a garden.', 'It is far?', "What's the price."]) expect(isQuestion(s), s).toBe(true);
    for (const s of ['When I was a child, we had a dog.', 'What I like is the sea.', 'It is far.', 'You could wait.']) expect(isQuestion(s), s).toBe(false);
  });
  it('know when the learner wants to hear it again', () => {
    for (const s of ['Sorry, could you repeat that?', "I didn't understand.", 'Can you say it again, please?', 'Pardon?', 'What did you say?']) expect(asksAgain(s), s).toBe(true);
    for (const s of ['What did you say when he asked you?', "I'd never do it again.", 'Did he repeat a year at school?', "She didn't understand why he left so early in the morning."]) expect(asksAgain(s), s).toBe(false);
  });
  it('know a question asked back', () => {
    for (const s of ['I liked history. And you?', 'It was maths, what about you.', 'We eat pancakes. Is it the same here?', 'Yes. Have you ever tried it?']) expect(asksBack(s), s).toBe(true);
    for (const s of ["It's strange, isn't it?", 'It was cold, you know what I mean?', 'How do you say, a pocket knife?', 'Who knows? Maybe robots.', 'You have to say hello first.']) expect(asksBack(s), s).toBe(false);
  });
  it('split a text into sentences', () => expect(sentences(' Well. How old is it?  ... Fine')).toEqual(['Well.', 'How old is it?', 'Fine']));
});

describe('the chooser', () => {
  const vectors = (t: string) => vector(t), chooser = new Chooser(dog, examples, vectors);
  it('gives the reply that a known question asks for', () => {
    for (const r of dog.replies) expect(chooser.shares(examples.replies[r.line.id]![0]!, vectors)[0]!.about).toBe(r.about);
    const all = chooser.shares('How long would the dog be on its own?', vectors);
    expect(all.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1);
    expect(all.map(x => x.share)).toEqual(all.map(x => x.share).toSorted((a, b) => b - a));
  });
  it('offers guesses when unsure, but none that has been said', () => {
    const u = chooser.understand('Blue bananas.', vectors);
    expect(u.kind).toBe('unsure');
    const guesses = (u as { guesses: string[] }).guesses, first = dog.replies.find(r => r.about === guesses[0])!;
    expect(guesses).toHaveLength(3);
    expect((chooser.understand('Blue bananas.', vectors, [first.line.id]) as { guesses: string[] }).guesses).not.toContain(guesses[0]);
    expect(chooser.understand(' ... ', vectors)).toEqual({ kind: 'nothing' });
  });
  it('compares the whole turn and each sentence, and lets questions count most', () => expect(parts('A dog is nice. How old is it?')).toEqual([{ text: 'a dog is nice how old is it', weight: 0.95 }, { text: 'a dog is nice', weight: 0.8 }, { text: 'how old is it', weight: 1 }]));
  it('turns a choice into a line', () => {
    const [one, two, three] = dog.other as [Line, Line, Line], say = (u: Understood, said: string[] = []) => lineFor(dog, u, said, () => 0)?.id;
    expect(say({ kind: 'reply', about: dog.replies[2]!.about })).toBe(dog.replies[2]!.line.id);
    expect(say({ kind: 'reply', about: dog.replies[2]!.about }, [dog.replies[2]!.line.id])).toMatch(/other/); // asked twice
    expect(say({ kind: 'general', to: 'question' })).toBe(one.id);
    expect([two.id, three.id]).toContain(say({ kind: 'general', to: 'comment' }));
    expect(say({ kind: 'general', to: 'comment' }, [two.id, three.id])).toBe(one.id);
    expect(say({ kind: 'again' })).toBe(dog.prompt.id);
    expect([say({ kind: 'unsure', guesses: [] }), say({ kind: 'nothing' })]).toEqual([undefined, undefined]);
  });
});

it('asks last the follow-up that was already answered, whatever the learner asks back', () => {
  const left = [{ id: 'a', text: 'How old were you?' }, { id: 'b', text: 'Who came with you?' }];
  expect(followUpOrder(['I was three years old.', 'Who came with you?'], left, vector).map(l => l.id)).toEqual(['b', 'a']);
});

describe('cutting a long recording', () => {
  const RATE = 16000, tone = (s: number) => Int16Array.from({ length: s * RATE }, (_, i) => Math.sin(i / 9) * 8000), quiet = (s: number) => new Int16Array(s * RATE);
  const put = (...xs: Int16Array[]) => { const out = new Int16Array(xs.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of xs) { out.set(x, at); at += x.length; } return out; };
  it('leaves silence out and keeps a margin', () => {
    expect(pieces(quiet(3))).toEqual([]);
    const [[from, to]] = pieces(put(quiet(2), tone(3), quiet(2))) as [[number, number]];
    expect([from / RATE, to / RATE]).toEqual([1.8, 5.2]);
  });
  it('cuts in the pauses, and covers all of the voice', () => {
    const cuts = pieces(put(tone(9), quiet(1), tone(12), quiet(1), tone(10), quiet(1), tone(14)));
    expect(cuts.length).toBeGreaterThan(3);
    for (const [a, b] of cuts) expect((b - a) / RATE).toBeLessThanOrEqual(LONGEST + 0.5);
    expect(cuts.some(([, b]) => b >= 9 * RATE && b <= 10 * RATE)).toBe(true);
    const inside = (s: number) => cuts.some(([a, b]) => a <= s * RATE && b >= s * RATE);
    for (const s of [0.1, 8.9, 10.1, 21.9, 23.1, 32.9, 34.1, 47.9]) expect(inside(s), `${s}`).toBe(true);
  });
  it('cuts a voice that never stops', () => { const cuts = pieces(tone(50)); expect(cuts.length).toBeGreaterThan(2); expect(cuts[0]![1]).toBe(cuts[1]![0]); });
});

describe('the engine', () => {
  /** Pretend models: the recording holds the number of a text. */
  function setup(together = false, texts: string[] = []) {
    const log: string[] = [], steps: string[] = [];
    let alive = 0, most = 0;
    const start = (roles: Role[], _: Speech, onProgress: (n: number | 'starting') => void): Model => {
      const role = roles.join('+');
      log.push(`start ${role}`); most = Math.max(most, ++alive);
      onProgress(1000);
      let ended = false;
      return { ready: Promise.resolve(), stop: async () => { if (!ended) { ended = true; alive--; log.push(`stop ${role}`); } }, hear: async a => texts[a[0]!]!, vectors: async xs => { log.push(`read ${xs.length}`); return xs.map(vector); } };
    };
    return { log, most: () => most, u: new Understanding(start, file, { together, random: () => 0, onStep: (s, r) => steps.push(s ? `${s} ${r.join('+')}` : '.') }), steps };
  }
  const SO = { said: [] }, q = exam.conversation.areas[0]!.questions[0]!;
  const recording = (n: number) => [Int16Array.of(n), Int16Array.of(0, 0)];
  it('hears a turn, chooses the reply, and swaps the two models', async () => {
    const { u, log, most } = setup(false, ['How long would the dog be on its own?', '', 'Can you repeat, please?']);
    expect(await u.turn(dog, recording(0), SO)).toMatchObject({ heard: 'How long would the dog be on its own?', understood: { kind: 'reply', about: 'your working hours' }, say: { line: { id: 'dog-reply-1' } } });
    expect(log).toEqual(['start hear', 'stop hear', 'start match', `read ${textsOf(examples).length}`]);
    u.warm();
    expect(await u.turn(dog, recording(0), SO)).toMatchObject({ say: { line: { id: 'dog-reply-1' } } });
    expect(log.at(-1)).toBe('read 1'); // the examples are learnt once
    u.warm(exam.interactive.tasks[1]); await u.turn(dog, 'Pardon?', SO);
    expect(log.slice(-4)).toEqual([`read ${textsOf(file.tasks.retired!).length}`, 'stop match', 'start hear'].toSpliced(0, 0, 'read 1'));
    expect((await u.turn(dog, recording(1), SO)).understood.kind).toBe('nothing');
    expect((await u.turn(dog, recording(2), SO)).say).toEqual({ line: dog.prompt });
    expect(most()).toBe(1);
  });
  it('can keep both models in one worker', async () => {
    const { u, log } = setup(true, ['Have you got a garden?']);
    await u.prepare(); await u.turn(dog, recording(0), SO); await u.turn(dog, recording(0), SO);
    expect(log.filter(l => l.startsWith('st'))).toEqual(['start hear+match']);
    await u.stop();
    expect(log.at(-1)).toBe('stop hear+match');
  });
  it('says what it is doing, and how sure it is', async () => {
    const { u, steps } = setup(false, ['Have you got a garden?']), turn = await u.turn(dog, recording(0), SO);
    expect(steps).toEqual(['load hear', '.', 'hear hear', '.', 'load match', '.', 'learn match', '.']);
    expect(turn.shares).toHaveLength(dog.replies.length + 1); expect(turn.shares!.reduce((n, s) => n + s.share, 0)).toBeCloseTo(1);
    steps.length = 0; await u.turn(dog, 'Have you got a garden?', SO); expect(steps).toEqual(['match match', '.']);
  });
  it('loads nothing for work that was waiting when it was stopped', async () => {
    const { u, log } = setup(true), first = u.turn(dog, 'Have you got a garden?', SO), second = u.turn(dog, 'Have you got a garden?', SO);
    u.warm(exam.interactive.tasks[1]);
    await Promise.all([u.stop(), expect(first).rejects.toThrow('stopped'), expect(second).rejects.toThrow('stopped')]);
    await new Promise(r => setTimeout(r, 20)); expect(log).toEqual([]);
    expect(await u.turn(dog, 'Have you got a garden?', SO)).toMatchObject({ heard: 'Have you got a garden?' });
  });
  describe('starts again in a simpler mode when the engine fails', () => {
    const broken = (stage: 'engine' | 'run' | 'download') => new ModelFailed('broken', stage, 2);
    /** `works` decides which engine works. The others fail when they start, or with their first recording. */
    function fragile(works: (threads: number, together: boolean) => boolean, when: 'start' | 'use', stage: 'engine' | 'run' | 'download' = 'engine') {
      const news: string[] = [], got: number[] = [];
      const start = (roles: Role[], _: Speech, __: unknown, threads: number): Model => {
        const ok = works(threads, roles.length > 1), go = async <T>(x: T) => { if (!ok && when === 'use') throw broken(stage); return x; };
        return { ready: !ok && when === 'start' ? Promise.reject(broken(stage)) : Promise.resolve(), stop: async () => {}, hear: a => { got.push(a.length); structuredClone(a.buffer, { transfer: [a.buffer] }); return go('How long would the dog be on its own?'); }, vectors: xs => go(xs.map(vector)) };
      };
      const u = new Understanding(start, file, { together: true, threads: 2, random: () => 0, onNews: n => news.push(n.is === 'failed' ? `failed, then ${n.next ? `${n.next.threads} ${n.next.together}` : 'nothing'}` : n.is === 'start' ? `start ${n.mode.threads} ${n.roles.join('+')}` : 'works') });
      return { u, news, got };
    }
    it.each(['start', 'use'] as const)('with one thread, at the first %s', async when => {
      const { u, news, got } = fragile(threads => threads === 1, when), turn = await u.turn(dog, [new Int16Array(50)], SO);
      expect(turn.say).toEqual({ line: dog.replies[0]!.line }); expect(news.slice(0, 4)).toEqual(['start 2 hear+match', 'failed, then 1 true', 'start 1 hear+match', 'works']); expect(got).toEqual(when === 'use' ? [50, 50] : [50]);
    });
    it.each(['start', 'use'] as const)('then with one model at a time, at the first %s', async when => {
      const { u, news } = fragile((_, together) => !together, when); await u.prepare(); expect((await u.turn(dog, [new Int16Array(50)], SO)).say).toEqual({ line: dog.replies[0]!.line });
      expect(news.filter(n => n.startsWith('failed'))).toEqual(['failed, then 1 true', 'failed, then 1 false']);
    });
    it('but at most twice', async () => { const { u, news } = fragile(() => false, 'start'); await expect(u.prepare()).rejects.toThrow('broken'); expect(news.filter(n => n.startsWith('start'))).toHaveLength(3); expect(news.at(-1)).toBe('failed, then nothing'); });
    it('and not when a download failed', async () => { const { u, news } = fragile(() => false, 'start', 'download'); await expect(u.prepare()).rejects.toThrow('broken'); expect(news).toEqual(['start 2 hear+match', 'failed, then nothing']); });
  });
  it('reports progress up to the end', async () => { const { u } = setup(), seen: number[] = []; await u.prepare(s => seen.push(s)); expect(seen).toEqual(seen.toSorted((a, b) => a - b)); expect(seen.at(-1)).toBe(1); });
  it('understands an answer in the conversation', async () => {
    const { u } = setup(), left = [{ id: 'a', text: 'How old were you?' }, { id: 'b', text: 'Who came with you?' }];
    expect(await u.answer(q, 'I was three years old. And you?', left)).toMatchObject({ askedBack: true, again: false, next: [{ id: 'b' }, { id: 'a' }] });
    expect(await u.answer(q, 'Sorry, can you repeat the question?', left)).toMatchObject({ askedBack: false, again: true, next: left });
    expect(await u.answer(q, '', left)).toMatchObject({ again: false, askedBack: false, next: left });
  });
  it('fails, and works again, when a model cannot start', async () => {
    let broken = true;
    const u = new Understanding(() => ({ ready: broken ? Promise.reject(new Error('no memory')) : Promise.resolve(), stop: async () => {}, hear: async () => '', vectors: async xs => xs.map(vector) }), file, { together: true });
    await expect(u.turn(dog, 'Have you got a garden?', SO)).rejects.toThrow('no memory');
    broken = false;
    expect((await u.turn(dog, 'Have you got a garden?', SO)).say).not.toBeUndefined();
  });
});

describe('any examiner', () => {
  const q = exam.conversation.areas[0]!.questions[0]!, SO = { said: [], talk: [{ who: 'examiner' as const, text: dog.prompt.text }] };
  /** Another way to make the reply, such as a chat model would be. */
  const other = (say: Say | Error | 'never'): Examiner & { stopped: number } => {
    const give = <T>(x: T) => (say === 'never' ? new Promise<T>(() => {}) : say instanceof Error ? Promise.reject<T>(say) : Promise.resolve(x));
    return { stopped: 0, prepare: async () => {}, warm: () => { throw new Error('x'); }, async stop() { this.stopped++; }, turn: () => give({ heard: 'Hi.', understood: { kind: 'general', to: 'comment' }, say: say as Say }), answer: () => give({ heard: 'Hi.', again: false, askedBack: false, next: [], say: say as Say }) };
  };
  it('can make its own words, but only plain and short ones', async () => {
    expect((await new SafeExaminer(other({ text: ' She is seven,\n and very calm. ' })).turn(dog, 'x', SO)).say).toEqual({ text: 'She is seven, and very calm.' });
    for (const text of ['', '...', 'long '.repeat(80), '<b>Hello</b>', '**Hello**']) expect((await new SafeExaminer(other({ text })).turn(dog, 'x', SO)).say).toBeNull();
  });
  it('falls back to tapping and to the prepared lines', async () => {
    const tap = { understood: { kind: 'unsure', guesses: [] }, say: null }, slow = other('never');
    expect(await new SafeExaminer(null).turn(dog, 'x', SO)).toEqual({ heard: '', ...tap });
    expect(await new SafeExaminer(other(new Error('no memory'))).turn(dog, 'x', SO)).toMatchObject({ ...tap, problem: 'no memory' });
    expect(await new SafeExaminer(slow, 5).turn(dog, 'x', SO)).toMatchObject({ ...tap, problem: 'The model took too long.' });
    expect(slow.stopped).toBe(1);
    expect(await new SafeExaminer(other(new Error('no memory'))).answer(q, 'x', q.followUps, SO)).toMatchObject({ next: q.followUps, askedBack: false, say: null });
    expect(() => new SafeExaminer(other(null)).warm(dog)).not.toThrow();
  });
  it('is chosen on this device only', () => {
    const kept = new Map<string, string>(), disk = () => ({ get length() { return kept.size; }, key: () => null, clear: () => kept.clear(), getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } }) as Storage;
    expect(savedWay(disk)).toBe('tap');
    expect(saveWay('listen', disk)).toBe(true);
    expect(savedWay(disk)).toBe('listen');
    const s = new Store(disk); s.update(x => x);
    expect(WAY_KEY.startsWith(PREFIX)).toBe(true); // so “delete everything” takes it too
    expect(exportState(s.state)).not.toContain('listen');
    for (const x of ['constructor', 'match', 'chat', '']) { kept.set(WAY_KEY, x); expect(savedWay(disk, false)).toBe('tap'); }
    for (const x of [null, '', '[]', '7', 'null', '{"more":1,"asked":"yes"}', '{']) expect(readDevice(x)).toEqual({ more: false, asked: false }); expect(readDevice('{"more":true,"asked":true}')).toEqual({ more: true, asked: true });
    const broken = () => { throw new Error('refused'); };
    expect([savedWay(broken), saveWay('listen', broken)]).toEqual(['tap', false]);
  });
});

describe('the examples', () => {
  it('fit the exam', () => expect(checkExamples(file, exam)).toEqual([]));
  const change = (f: (e: { exam: string; tasks: Record<string, Examples> }) => void) => { const e = structuredClone(file); f(e); return checkExamples(e, exam).join('\n'); };
  it('are checked', () => {
    expect(change(e => { delete e.tasks.dog; })).toMatch(/“dog” is missing/);
    expect(change(e => { delete e.tasks.dog!.replies['dog-reply-1']; })).toMatch(/“dog-reply-1” is missing/);
    expect(change(e => { e.tasks.dog!.replies['dog-reply-9'] = []; })).toMatch(/unknown/);
    expect(change(e => { e.tasks.dog!.replies['dog-reply-1']!.length = 2; })).toMatch(/has 2, but needs/);
    expect(change(e => { e.tasks.dog!.question[0] = e.tasks.dog!.comment[0]!; })).toMatch(/appears twice/);
    expect(checkExamples(null, exam).length).toBeGreaterThan(0);
  });
});
