import { describe, expect, it } from 'vitest';
import { AGREED, decideNext, linesInScript, scriptOf } from '../src/app/lib/script.ts';
import { linesOf, type Exam, type Line } from '../src/app/lib/types.ts';
import { scripted } from './fixture/content.ts';

const none = () => 0, partner = (id: string): Line => ({ id, text: `Fake partner line ${id}.`, by: 'partner' });

describe('what an exam for two changes in the kinds that other exams have', () => {
  const e = scripted(), two: Exam = { ...e, partner: { name: 'Fake name' }, talk: { ...e.talk!, prepare: 60 }, decide: { ...e.decide!, tasks: e.decide!.tasks.map(t => ({ ...t, options: t.options.slice(0, 3), points: [1, 2, 3].map(n => ({ name: `Fake point ${n}`, line: partner(`${t.id}-point-${n}`) })) })) } };
  it('takes the time for notes from the content, and half a minute without it', () => { const secs = (x: Exam) => scriptOf(x, 'talk', none, none)!.moves[0]!.secs; expect([secs(e), secs(two)]).toEqual([30, 60]); });
  it('answers about a choice, and about what there is to plan after it', () => {
    const s = scriptOf(two, 'decide', none, none, 'plan-1')!, next = (about: string, said: string[] = []) => decideNext(s.plan!, about, said, 0.6, none);
    expect(s.plan!.options).toHaveLength(3); expect(next('Fake idea 2').lines[0]!.id).toBe('plan-1-2'); expect(next('Fake point 3')).toMatchObject({ lines: [{ id: 'plan-1-point-3', by: 'partner' }], about: ['Fake point 3'], then: 'answer' });
    expect(next('Fake point 3', ['plan-1-point-3']).lines[0]!.id).toMatch(/^plan-other-/); expect(next(AGREED).then).toBe('go');
    const ids = linesInScript(s).map(l => l.id), all = linesOf(two).map(l => l.id); expect(ids).toContain('plan-1-point-1'); for (const id of ids) expect(all).toContain(id);
  });
});
