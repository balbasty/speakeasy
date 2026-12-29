/** Whose voice an exam has by itself: somebody who is named for it, and otherwise the first of the list. In a file without imports, because the scripts need it too. */
export const usualAmong = <P extends { usualFor?: readonly string[] }>(people: readonly P[], exam: string): P => people.find(p => p.usualFor?.includes(exam)) ?? people[0]!;
