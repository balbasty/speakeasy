import { useEffect, useRef, useState } from 'preact/hooks';
import { isObject, quietly } from '../../untrusted.ts';
import { soundsOf } from '../lib/exams.ts';
import { chosenVoice, isHere, lookAtExtras, packOf, saving } from '../lib/offline.ts';
import { PEOPLE, usualOf, type Person } from '../lib/people.ts';
import type { Player, Voice } from '../lib/player.ts';
import { DELETED, PREFIX } from '../lib/store.ts';
import type { ExamId } from '../lib/types.ts';

/** Who speaks as the examiner. The words of the exam stay the same. Each exam has its usual person, who is always there, and others for those exams whose sounds have been made: the build looks for them. */

/** `people`: the bytes of each one's sounds, and the lines that keep the usual sound, such as those of a partner. `sample`: the line to try a voice with. */
export type Offers = Record<ExamId, { sample: string; people: Record<string, { size: number; usual: string[] }> }>;
declare const __PACKS__: Offers | undefined;
export const OFFERS: Offers = typeof __PACKS__ === 'object' ? __PACKS__ : {};
/** Everybody who can be the examiner in an exam, the usual person first. Nobody at all where there is no choice. */
export const peopleFor = (exam: ExamId, offers = OFFERS): readonly Person[] => { const o = Object.hasOwn(offers, exam) ? offers[exam]!.people : {}, usual = usualOf(exam), others = PEOPLE.filter(p => p !== usual && Object.hasOwn(o, p.id)); return others.length ? [usual, ...others] : []; };

/** The choice belongs to the device, as the sounds do. So it has a key of its own, and is never exported or synced. “Delete everything” takes it too. */
export const VOICE_KEY = `${PREFIX}voice`;
/** Somebody else each time. */
export const ANY = 'any';
const CHANGED = 'speakeasy-voice';
/** The id of a person, or ANY. Nothing, for the usual voice of each exam, where nothing has been chosen or this version does not know who it is. */
export function savedVoice(disk: () => Pick<Storage, 'getItem'> = () => localStorage): string {
  const x = quietly(() => disk().getItem(VOICE_KEY));
  return x === ANY || PEOPLE.some(p => p.id === x) ? x! : '';
}
/** Whoever chooses the usual person of the exam in use wants the usual voice, so in every exam. Returns false when the device does not let the page save it. */
export function saveVoice(id: string, exam: ExamId, disk: () => Pick<Storage, 'setItem' | 'removeItem'> = () => localStorage): boolean {
  const done = quietly(() => { if (id === usualOf(exam).id) disk().removeItem(VOICE_KEY); else disk().setItem(VOICE_KEY, id); return true; }) ?? false;
  if (typeof dispatchEvent === 'function') dispatchEvent(new Event(CHANGED));
  return done;
}
export function onVoice(fn: () => void): () => void {
  const other = (e: StorageEvent) => { if (e.key === null || e.key === VOICE_KEY) fn(); };
  addEventListener(CHANGED, fn); addEventListener(DELETED, fn); addEventListener('storage', other);
  return () => { removeEventListener(CHANGED, fn); removeEventListener(DELETED, fn); removeEventListener('storage', other); };
}
export function useVoice(): string {
  const [now, set] = useState(() => savedVoice());
  useEffect(() => { const look = () => set(savedVoice()); look(); return onVoice(look); }, []);
  return now;
}
/** What is chosen, as far as this exam has it. */
export const choiceFor = (exam: ExamId, choice: string, offers = OFFERS): string => (peopleFor(exam, offers).some(p => p.id === choice) || (choice === ANY && peopleFor(exam, offers).length) ? choice : usualOf(exam).id);

/** The sets of sounds of everybody but the usual person. */
export const packsOf = (exam: ExamId): string[] => peopleFor(exam).slice(1).map(p => packOf(exam, p.id));
/** Has the chosen voice stored for the exam in use, as the usual one is. */
export function followVoice(exam: ExamId | null): () => void {
  const tell = () => { const c = exam && choiceFor(exam, savedVoice()); chosenVoice(!exam || !c || c === usualOf(exam).id || c === ANY ? null : packOf(exam, c)); };
  tell(); return onVoice(tell);
}

/** Where the sounds of a person are. The usual ones come last, for a line that the person does not say, and for a sound that is missing. */
export function voicesOf(exam: ExamId, person: string, offers = OFFERS): Voice[] {
  const usual = { folder: soundsOf({ id: exam }) }, own = person !== usualOf(exam).id && Object.hasOwn(offers, exam) && Object.hasOwn(offers[exam]!.people, person) ? offers[exam]!.people[person]! : null;
  return own ? [{ folder: folderOf(exam, person), without: new Set(own.usual) }, usual] : [usual];
}
export const folderOf = (exam: ExamId, person: string): string => (person === usualOf(exam).id ? soundsOf({ id: exam }) : `./audio/people/${person}/${exam}/`);

/* ---------- Somebody else each time ---------- */
/** Who has been drawn for the practice that is going on in this tab, so that it is the same person after a reload. Gone when the practice is left. */
const DRAWN = `${VOICE_KEY}-drawn`;
interface Drawn { exam: ExamId; where: string; person: string }
type Tab = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const readDrawn = (tab: () => Tab): Drawn | null => { const x = quietly(() => JSON.parse(tab().getItem(DRAWN) ?? 'null') as unknown); return isObject(x) && [x.exam, x.where, x.person].every(y => typeof y === 'string') ? x as unknown as Drawn : null; };
export const forgetDrawn = (tab: () => Tab = () => sessionStorage) => { quietly(() => tab().removeItem(DRAWN)); };
/** One of `among`, or the person who was drawn before the page was reloaded. */
export function drawnFor(exam: ExamId, where: string, among: readonly string[], chance: () => number = Math.random, tab: () => Tab = () => sessionStorage, offers = OFFERS): string {
  const was = readDrawn(tab);
  if (was?.exam === exam && was.where === where && peopleFor(exam, offers).some(p => p.id === was.person)) return was.person;
  const person = among[Math.min(among.length - 1, Math.floor(chance() * among.length))] ?? usualOf(exam).id;
  quietly(() => tab().setItem(DRAWN, JSON.stringify({ exam, where, person } satisfies Drawn)));
  return person;
}
/** Who can come: everybody, and without a connection, or with little data to spend, only those whose sounds are all on this device. */
export const canCome = (exam: ExamId, online = navigator.onLine && !saving(), here: (person: string) => boolean = p => isHere(packOf(exam, p)), offers = OFFERS): string[] => peopleFor(exam, offers).map(p => p.id).filter(p => p === usualOf(exam).id || online || here(p));

/** Whoever spoke last as the examiner of an exam, for a page that plays a line once more afterwards. */
let last: { exam: ExamId; person: string } | null = null;
export const voicesNow = (exam: ExamId): Voice[] => voicesOf(exam, last?.exam === exam ? last.person : usualOf(exam).id);

/**
 * Who speaks in one practice, or in one mock exam. `begin` when it begins, from the tap: from then on it is the same person, whatever is chosen elsewhere. `over` when it has been
 * finished, and `again` when somebody is back on the page before it. Leaving the page ends it too, but not a reload: then the same person goes on.
 */
export function useCast(exam: ExamId, where: string, player: Player): { begin: () => void; over: () => void; again: () => void } {
  const choice = choiceFor(exam, useVoice()), going = useRef(false), use = (person: string) => player.use(voicesOf(exam, person)), before = () => use(choice === ANY ? usualOf(exam).id : choice);
  useEffect(() => { if (!going.current) before(); if (choice === ANY) lookAtExtras(packsOf(exam)); }, [choice]);
  useEffect(() => () => forgetDrawn(), []);
  return {
    begin() { going.current = true; if (choice !== ANY) forgetDrawn(); const person = choice === ANY ? drawnFor(exam, where, canCome(exam)) : choice; last = { exam, person }; use(person); },
    over: () => forgetDrawn(),
    again() { going.current = false; before(); },
  };
}
