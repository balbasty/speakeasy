import files from '#content';
import type { Area, Exam, Task } from './types.ts';

/** The exam, or null while its content is missing. scripts/validate.ts checks the file before every build. */
export const exam: Exam | null = files.find(e => e.id === 'gese-7') ?? null;
export const SOUNDS = './audio/gese-7/';

/** What a practice was about, in words, from the ids stored with it. Ids that no longer exist are left out. */
export function aboutNames(ids: readonly string[]): string[] {
  if (!exam) return [];
  const names = new Map<string, string>([...exam.interactive.tasks, ...exam.conversation.areas].map((x: Task | Area) => [x.id, x.title]));
  return ids.flatMap(id => names.get(id) ?? []);
}
