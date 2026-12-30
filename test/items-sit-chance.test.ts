import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { isPlayed, markOf } from '../src/app/items/mark.ts';
import { isSpoken } from '../src/app/items/say.ts';
import * as sit from '../src/app/items/sit.ts';
import type { Item } from '../src/app/items/types.ts';
import { addPractice, newState, parseState, prepOf } from '../src/app/lib/state.ts';
import type { Exam } from '../src/app/lib/types.ts';

/** Many sittings by chance: answers, calls, reloads, hidden pages, and times that run out, in any order. Whatever happens, nothing is counted twice, no clock gets longer, and the note is always understood. */
const exam = JSON.parse(readFileSync(new URL('../content/pte-academic.json', import.meta.url), 'utf8')) as Exam;
it.each([1, 2, 3, 4, 5, 6])('a mock exam holds together, whatever happens (%i)', first => {
  let seed = first; const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, problems = new Set<string>(), bad = (m: string) => { problems.add(m); };
  for (let run = 0; run < 60; run++) {
    let now = 1_800_000_000_000 + Math.floor(random() * 1e6), state = newState(), mem: string | null = null;
    const disk = () => ({ getItem: () => mem, setItem: (_: string, v: string) => { mem = v; }, removeItem: () => { mem = null; } });
    const practices = () => prepOf(state, exam.id).practices;
    const mode = random() < 0.5 ? 'test' : 'section', of = (['speaking-writing', 'reading', 'listening'] as const)[Math.floor(random() * 3)]!;
    const items = mode === 'test' ? sit.testOf(exam, () => 0, random) : sit.sectionOf(exam, of, () => 0, random);
    let s = sit.sit(exam, mode, items, now), lastLeft = s.left; const settledBy = new Map<string, number>();
    const put = (x: sit.Sit) => { s = x; if (x.is === 'over') mem = null; else sit.writeRun(sit.noteOf(x, exam.id, now), disk);
      if (x.left.some((l, k) => l > lastLeft[k]!)) bad('left grew'); lastLeft = x.left; };
    const settle = (x: sit.Sit, got: sit.Got | null): sit.Sit => { const i = x.items[x.at]!, before = sit.goingOn(practices(), x), p = got && sit.practiceWith(before, i, got, now); if (!p || p === before) return x;
      settledBy.set(i.id, (settledBy.get(i.id) ?? 0) + 1); const next = addPractice(state, exam.id, p); try { parseState(next); } catch (e) { bad('state refused ' + String(e).slice(0, 80)); } state = next; return { ...x, pid: p.id }; };
    const gotFor = (i: Item): sit.Got => isPlayed(i) ? { mark: markOf(i, {}), secs: random() * 60 } : isSpoken(i) ? { secs: random() < 0.3 ? 0 : random() * 40 } : { secs: random() * 600, words: random() < 0.3 ? 0 : 60 };
    const lost = (x: sit.Sit) => { const i = x.items[x.at]!, y = settle(x, sit.lostOf(i)); put(y); return sit.past(y, now); };
    put(sit.begin(s, now));
    for (let step = 0; step < 400 && s.is !== 'over'; step++) {
      now += Math.floor(random() * 400_000); if (now - s.since > sit.OLDEST) break; const r = random();
      if (r < 0.08) { // reload
        const x = sit.readRun(exam, now, disk); if (!x) { bad(`note refused in state ${s.is} after ${Math.round((now - s.since)/60000)} min`); break; }
        if (x.at !== s.at || x.cuts !== s.cuts || x.is !== (s.is === 'break' || s.is === 'held' ? s.is : 'ready')) bad('note state');
        s = x; lastLeft = x.left; if (random() < 0.3) continue; // reload again before the tap
        if (x.is !== 'ready') { put(sit.begin(x, now)); continue; }
        const y = lost(x); if (y.is === 'ready') put(sit.begin(y, now)); else put(y); continue;
      }
      if (s.is === 'break') { put(sit.begin(s, now)); continue; }
      if (s.is === 'held') { put(sit.looks(s, now)); continue; }
      if (s.is === 'ready') { const y = lost(s); if (y.is === 'ready') put(sit.begin(y, now)); else put(y); continue; }
      const i = sit.itemOf(s)!;
      if (sit.isUp(s, now)) { if (!isPlayed(i)) bad('up on unplayed'); put(sit.up(settle(s, gotFor(i)), now)); continue; }
      if (r < 0.12) { put(sit.cut(s)); continue; }
      if (r < 0.14) { put(sit.stop(s, now)); continue; }
      const seen = isPlayed(i) ? true : random() > 0.2, got = random() < 0.05 ? null : gotFor(i);
      put(sit.done(settle(s, got), s.at, now, seen));
    }
    for (const n of settledBy.values()) if (n > 1) bad('item settled twice');
    const all = practices().flatMap(p => p.about); if (new Set(all).size !== all.length) bad('item in two practices');
    const kinds = practices().map(p => p.phase); if (new Set(kinds).size !== kinds.length) bad('two practices of one kind');
    expect(() => sit.resultsOf(practices(), s)).not.toThrow();
  }
  expect([...problems]).toEqual([]);
}, 30_000);
