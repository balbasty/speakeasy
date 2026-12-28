import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Exam } from '../src/app/lib/types.ts';
import { duo, fixture, led, scripted, skilled } from './fixture/content.ts';
import { courseOf } from './fixture/courses.ts';

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')), before = read('./fixture/courses.json') as Record<string, string[]>;
const now: Record<string, () => Exam> = { ...Object.fromEntries(['gese-5', 'gese-7', 'languagecert-b1', 'ise-2', 'ielts-life-b1'].map(id => [id, () => read(`../content/${id}.json`) as Exam])), 'fake gese-7': fixture, 'fake gese-5': led, 'fake languagecert-b1': scripted, 'fake ise-2': skilled, 'fake ielts-life-b1': duo };

/**
 * An exam goes on as it did before the parts with a partner came: the same lines, in the same order, with the same times. The prints were made with the code of commit 6e9eebb, and those of IELTS Life Skills B1 with that of 10a3fce, before the part to read aloud came.
 * Whoever changes the content of one of these exams on purpose replaces its prints with those that this test shows.
 */
it.each(Object.keys(before))('%s: every script and all its times are as they were', id => { expect(courseOf(now[id]!())).toEqual(before[id]); });
