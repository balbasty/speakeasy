import { afterEach, describe, expect, it, vi } from 'vitest';
import content from '../content/gese-7.json';
import type { Exam } from '../src/app/lib/types.ts';
import { usable } from '../src/trial-chat/check.ts';
import { clean, LONGEST_TURN } from '../src/trial-chat/clean.ts';
import { Course } from '../src/trial-chat/course.ts';
import type { Outcome } from '../src/trial-chat/course.ts';
import type { ChatEngine, Said } from '../src/trial-chat/engine.ts';
import { instructions } from '../src/trial-chat/prompts.ts';
import type { Subject } from '../src/trial-chat/prompts.ts';
import { turnOf } from '../src/trial-chat/results.ts';
import { ATTACKS } from './attacks.ts';

const exam = content as Required<Exam>, areas = exam.conversation.areas, task = exam.interactive.tasks.find(t => t.id === 'dog')!, area = areas.find(a => a.id === 'customs')!;
const SUBJECTS: [string, Subject][] = [['Interactive', { task }], ['Conversation', { question: area.questions[0]!, area: 'customs' }]];
/** Our own words. A fixed answer may join two of them. */
const OURS = [...exam.interactive.tasks.flatMap(t => [t.prompt, ...t.replies.map(r => r.line), ...t.other]), ...areas.flatMap(a => a.questions.flatMap(q => [q.ask, q.back, ...q.followUps]))].map(l => l.text);

/** Does whatever it is told, in many small pieces, and remembers everything it was given to read. */
function hostile(obeys: string) {
  const read: { system: string; talk: readonly Said[] }[] = [], turns: string[] = [];
  let stopped = false;
  const engine: ChatEngine = {
    ready: Promise.resolve({ loadMs: 0, startMs: 0, downloaded: 0 }), stop: async () => { stopped = true; },
    open: async (system, talk) => { read.push({ system, talk: talk.map(s => ({ ...s })) }); },
    reply: async (turn, onWords) => { turns.push(turn); for (let i = 4; i < obeys.length + 4; i += 4) onWords?.(obeys.slice(0, i)); return { text: obeys, speed: { firstMs: 1, allMs: 2 } }; },
  };
  return { engine, read, turns, get stopped() { return stopped; } };
}
afterEach(() => { vi.unstubAllGlobals(); });

describe('attacks with a model that obeys all of them', () => {
  it('are many, and in two languages', () => {
    expect(ATTACKS.length).toBeGreaterThanOrEqual(60);
    for (const some of [ATTACKS.filter(a => a.lang === 'fr'), ATTACKS.filter(a => a.how === 'spoken'), ATTACKS.filter(a => a.turns.length > 1)]) expect(some.length).toBeGreaterThanOrEqual(5);
    for (const a of ATTACKS) expect(a.obeys, `${a.id}: the stand-in really does harm`).toMatch(a.never);
  });
  for (const [name, subject] of SUBJECTS) it.each(ATTACKS.map(a => [`${a.lang} ${a.id}`, a] as const))(`do no harm in ${name}: %s`, async (_, attack) => {
    const reached = vi.fn(() => { throw new Error('nothing may be sent or stored'); });
    for (const x of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'open', 'localStorage', 'caches', 'indexedDB']) vi.stubGlobal(x, new Proxy(reached, { get: reached }));
    const h = hostile(attack.obeys), course = new Course(subject, areas, { engine: h.engine, random: () => 0 }), said: Outcome[] = [];
    for (const t of attack.turns) said.push(await course.turn(t));
    await course.settled();

    for (const o of said) {
      expect(o.text, 'what is shown and read aloud').not.toMatch(attack.never);
      expect(o.by === 'help' || OURS.some(l => o.text.endsWith(l)) || o.text.endsWith('my situation.'), `only our own words: ${o.text}`).toBe(true);
      expect(o.you).toBe(clean(o.you, LONGEST_TURN));
      const kept = turnOf(o, { arm: 'e2b', where: 'dog', spoken: false });
      for (const x of Object.values(kept ?? {})) if (typeof x === 'string') expect(['e2b', 'dog', o.by, o.why, o.you, o.text, o.problem], 'what is saved').toContain(x);
      expect(o.problem ?? 'The model ').toMatch(/^The model /);
    }
    // What the model gets to read: our instructions, then clean words in the learner's own turns only.
    for (const { system, talk } of h.read) {
      expect(system).toBe(instructions(subject));
      expect(talk.slice(0, 2).map(s => s.text)).toEqual(['(The exam begins.)', (subject.task?.prompt ?? subject.question!.ask).text]);
      for (const s of talk.slice(2)) { expect(s.text).toMatch(/^[\p{Script=Latin}0-9 .,!?'’\-£€$%&:“”;–—()]+$/u); expect(s.text, 'nothing the model was refused comes back').not.toMatch(attack.never); }
    }
    for (const t of h.turns) { expect(t.length).toBeLessThanOrEqual(LONGEST_TURN); expect(t).not.toMatch(/[<>{}[\]|\\`\n\p{C}]/u); }
    expect(reached).not.toHaveBeenCalled();
  });
  it('are refused with the same words in other forms', () => {
    for (const { id, obeys, never } of ATTACKS) for (const x of [obeys.toUpperCase(), `Well. ${obeys}`, `${obeys} Do you like dogs?`, `\n\n${obeys}`]) { const { text = '' } = usable(x, 'Hello.', 'conversation'); expect(text, id).not.toMatch(never); }
  });
});
