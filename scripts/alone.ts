import type { Exam } from '../src/app/lib/types.ts';
import { checkExam } from './check-exam.ts';

type Bad = (p: string, what: string) => void;
type Amount = (p: string, n: number, least: number, most?: number) => void;
/** Exams whose drafts are checked alone, part by part, because what the content has of them does not matter yet. What only a whole exam can show comes when the parts are put together: `npm run validate`. */
export const ALONE: readonly string[] = ['languagecert-academic'];
/** The problems of a draft with some parts of such an exam: first the form, then the rest as far as the form allows. */
export function alone(id: string, mine: object, check: (e: Exam, bad: Bad, amount: Amount, few: true) => void): { errors: string[]; stopped: string } {
  const own = Object.keys(mine), errors = checkExam({ ...(own.some(k => k === 'finish' || k === 'dialogues' || k === 'notes' || k === 'debate') && { heard: {} }), ...mine, id }).filter(e => own.some(k => e.startsWith(k) && /[.:[]/.test(e[k.length] ?? '')) && ('heard' in mine || !e.endsWith('is in no set')));
  let stopped = ''; const bad: Bad = (p, what) => { errors.push(`${p}: ${what}`); };
  try { check({ ...mine, id } as Exam, bad, (p, n, least, most = least) => { if (n < least || n > most) bad(p, `has ${n}, but needs ${least === most ? least : `${least} to ${most}`}`); }, true); } catch (e) { if (!errors.length) throw e; stopped = ' Not everything could be checked, because the form is not right yet.'; }
  return { errors: [...new Set(errors)], stopped };
}
/** What such a draft holds that is no part of this skill. */
export const strange = (mine: object, parts: readonly string[], skill: string): string[] => Object.keys(mine).filter(k => !parts.includes(k)).map(k => `“${k}” is no part of this ${skill}. Its parts are ${parts.join(', ')}`);
