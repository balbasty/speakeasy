import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Person } from '../src/app/lib/people.ts';
import { usualAmong } from '../src/app/lib/usual.ts';
import { heardLinesOf, inStretches, linesOf, listensOf, recordingsOf, type Exam, type Line } from '../src/app/lib/types.ts';

/** `scripts/audio-<exam>.json`: how the sounds are made, and in `lines` what each of them was made from.
 * For recordings with several voices: `casts` has the voice of each speaker, `turnRest` the seconds between two turns (`turnRests` for one recording), `cutRest` those after a turn that ends with a dash, `lead` the silence at the start.
 * `bitrates`: for one sound. `beeps`: plain tones. `end`: the tone in place of the words that are missing at the end of a recording, `rest` seconds after them. `loud`: of a tone that is quieter than usual, from 0 to 1.
 * `stretch`: makes every recording slower afterwards, 0.85 for example. Said very slowly by the voice itself, a sentence often begins with a stray “uh”. */
export interface Manifest {
  voice?: string; speed: number; loudness: number; bitrate?: number; spoken?: Record<string, string>; voices?: Record<string, string>; speeds?: Record<string, number>; by?: Record<string, { voice?: string; speed?: number }>;
  casts?: Record<string, string[]>; turnRest?: number; turnRests?: Record<string, number>; cutRest?: number; lead?: number; stretch?: number; bitrates?: Record<string, number>; beeps?: Record<string, Tone>; end?: End; lines: Record<string, string>;
}
export interface Tone { hz: number; secs: number; loud?: number }
export interface End extends Tone { rest: number }
export interface Part { input: string; voice: string; speed: number }
export interface Clip { id: string; input?: string; phonemes?: string; voice?: string | undefined; speed: number; stretch?: number; /** Which try this is: see `seedOf`. */ take?: number; bitrate?: number; parts?: Part[]; rests?: number[]; lead?: number; tone?: Tone; end?: End }
/** One sound with one or more voices. `by`: which speaker, counted from 0. */
export interface Recording { id: string; turns: { by: number; text: string }[] }

const bitrateOf = (id: string, m: Manifest) => (m.bitrates?.[id] === undefined ? {} : { bitrate: m.bitrates[id] });
/** Each line of an exam: what to say, in which voice and how fast. A recording has its turns, and a beep is no line: see beepClips. */
export const examClips = (exam: Exam, m: Manifest): Clip[] =>
  linesOf(exam).filter(l => !m.beeps?.[l.id]).map((l: Line) => (l.turns ? { ...joinedClip({ id: l.id, turns: l.turns }, m), ...(m.end && cutShort(exam).has(l.id) && { end: m.end }) } : { id: l.id, input: m.spoken?.[l.id] ?? l.text, voice: m.voices?.[l.id] ?? m.by?.[l.by ?? '']?.voice ?? m.voice, speed: m.speeds?.[l.id] ?? m.by?.[l.by ?? '']?.speed ?? m.speed, ...(m.stretch && { stretch: m.stretch }), ...bitrateOf(l.id, m) }));
/** The recordings whose last words are missing. */
const cutShort = (exam: Exam) => new Set((exam.bank ?? []).flatMap(i => (i.kind === 'hear-end' ? [i.recording.id] : [])));
/** What the settings lack for the listening: a voice for each speaker, of the right kind, and a tone. The second letter of a voice says if it is a woman or a man. */
export function unready(exam: Exam, m: Manifest): string[] {
  const { heard } = exam;
  return [...(cutShort(exam).size && !m.end ? ['has no tone for the recordings without an end: `end`'] : []), ...(!heard || inStretches(heard) || m.beeps?.[heard.lines.beep.id] ? [] : [`${heard.lines.beep.id} is not in \`beeps\`, so it would be spoken`]), ...[...(heard ? listensOf(exam) : []).map(x => x.recording), ...recordingsOf(exam)].flatMap(({ id, speakers }) => { const cast = m.casts?.[id] ?? [];
    return cast.length !== speakers.length ? [`${id} has ${speakers.length} speakers and ${cast.length} voices in \`casts\``] : [...speakers.flatMap((s, i) => (cast[i]![1] === s.sex ? [] : [`${id} has ${cast[i]} for a ${s.sex === 'f' ? 'woman' : 'man'}`])), ...(new Set(cast).size < cast.length ? [`${id} has the same voice twice`] : [])]; })];
}
/** A recording: its turns, one after the other. `spoken` and `speeds` may name one turn: “<id>:2” is the second. */
export function joinedClip({ id, turns }: Recording, m: Manifest): Clip {
  const speed = m.speeds?.[id] ?? m.speed, rest = m.turnRests?.[id] ?? m.turnRest ?? 0.3;
  const parts = turns.map(({ by, text }, i) => {
    const voice = m.casts?.[id]?.[by], turn = `${id}:${i + 1}`;
    if (!voice) throw new Error(`${id} has no voice for speaker ${by + 1}. Put it in \`casts\``);
    return { input: m.spoken?.[turn] ?? text, voice, speed: m.speeds?.[turn] ?? speed };
  });
  return { id, speed, parts, rests: turns.map((_, i) => (!i ? 0 : /[-–—]$/.test(turns[i - 1]!.text.trim()) ? m.cutRest ?? 0 : rest)), lead: m.lead ?? 0.25, ...(m.stretch && { stretch: m.stretch }), ...bitrateOf(id, m) };
}
export const beepClips = (m: Manifest): Clip[] => Object.entries(m.beeps ?? {}).map(([id, tone]) => ({ id, speed: 1, tone, ...bitrateOf(id, m) }));
/** Everything that a sound depends on. */
export function hashOf(c: Clip, { loudness, bitrate: usual = 48 }: Pick<Manifest, 'loudness' | 'bitrate'>): string {
  const bitrate = c.bitrate ?? usual, made = c.parts ? ['turns', c.parts.map((p) => [p.voice, p.speed, p.input]), c.rests, c.lead, loudness, bitrate, ...(c.end ? [c.end] : []), ...(c.stretch ? [`stretch ${c.stretch}`] : [])]
    : c.tone ? ['tone', c.tone.hz, c.tone.secs, loudness, bitrate]
    : [c.voice, c.speed, loudness, c.phonemes ?? c.input, ...(bitrate === 48 ? [] : [bitrate]), ...(c.stretch ? [c.stretch] : []), ...(c.take ? [`take ${c.take}`] : [])];
  return createHash('sha256').update(JSON.stringify(made)).digest('hex').slice(0, 16);
}
/** The lines whose words, voice or speed have changed since their sound was made. */
export const outdated = (clips: readonly Clip[], m: Manifest): string[] => clips.filter(c => m.lines[c.id] !== hashOf(c, m)).map(c => c.id);

/* ---------- The other people that a learner can choose: src/people.json ---------- */

/** The voices of Kokoro are called bf_emma and so on. Those of Piper are the name of a model, and the speaker in it if there are several. */
export const isPiper = (voice: string): boolean => !/^[ab][fm]_/.test(voice);
export const voiceOf = (p: Pick<Person, 'voice' | 'speaker'>): string => (p.speaker ? `${p.voice}#${p.speaker}` : p.voice);
export const PEOPLE: readonly Person[] = JSON.parse(readFileSync(new URL('../src/people.json', import.meta.url), 'utf8')) as Person[];
/** Whose voice the exam's own sounds have, and everybody else. */
export const usualOf = (exam: string): Person => usualAmong(PEOPLE, exam);
export const othersOf = (exam: string): Person[] => PEOPLE.filter(p => p !== usualOf(exam));
/** Why nobody else can be the examiner of an exam. Where there is a choice, the app names the usual person, so the exam's own sounds must really have that voice. Their speed is the exam's own. */
export const otherUsual = (exam: string, m: Pick<Manifest, 'voice'>): string[] => { const { label, voice } = usualOf(exam); return m.voice === voice ? [] : [`${exam} has the usual voice ${m.voice}, and the app would call it ${label} (${voice}). Say in src/people.json whose voice it is: \`usualFor\``]; };
/** `scripts/people/<exam>-<person>.json`: what is special about one person in one exam. Voice and speed are those of the person, and the loudness is that of the exam.
 * `spoken`, `speeds` and `takes` are for lines that were not heard as written at first. `lines` belongs to the sounds: whoever makes them writes it, and with the pins of a release it says what those were made from.
 * `pack`: where the sounds are, for the build. make-audio.mjs takes it out when it changes a sound. */
export interface Own { bitrate: number; spoken?: Record<string, string>; speeds?: Record<string, number>; takes?: Record<string, number>; /** Lines that could not be made, and why. The usual voice says them. */ without?: Record<string, string>; lines: Record<string, string>; pack?: Pack }
/** The bytes and the fingerprint (the start of the SHA-256) of each sound, by its line. */
export type Known = Record<string, readonly [size: number, print: string]>;
/** All sounds of one person for one exam in one file, one after the other in the order of their ids: a file of a release, called `<sha256>.bin`. */
export interface Pack { release: string; sha256: string; bytes: number; sounds: Known }
export const ownFile = (exam: string, person: string): string => `scripts/people/${exam}-${person}.json`;
/**
 * The sounds of an exam in which another person is the examiner. The person says all that is the examiner's, and reads the long recordings that have no owner in the content.
 * Whoever else speaks keeps the usual voice, and has no sound here, but where `instead` gives them another one: nobody may sound like the examiner. The listening with marked
 * answers has a narrator and speakers of its own, and no examiner, so it stays as it is.
 */
export function personClips(exam: Exam, usual: Manifest, person: Person, own: Pick<Own, 'spoken' | 'speeds' | 'takes'>): Clip[] {
  const heard = new Set(heardLinesOf(exam).map(l => l.id)), today = new Map(examClips(exam, usual).map(c => [c.id, c]));
  const slower = usual.stretch && { stretch: +(usual.speed * usual.stretch / usualOf(exam.id).speed).toFixed(2) }; // where the usual person speaks more slowly than elsewhere, so does this one
  return linesOf(exam).filter(l => !heard.has(l.id) && !usual.beeps?.[l.id]).flatMap((l): Clip[] => {
    const now = today.get(l.id)!, other = l.by && person.instead?.[now.voice ?? ''], input = own.spoken?.[l.id] ?? l.text;
    if (l.by) return other ? [{ id: l.id, input: own.spoken?.[l.id] ?? now.input!, voice: other, speed: own.speeds?.[l.id] ?? now.speed }] : [];
    return [{ id: l.id, input, voice: voiceOf(person), speed: own.speeds?.[l.id] ?? person.speed, ...slower, ...(own.takes?.[l.id] && isPiper(person.voice) && { take: own.takes[l.id]! }) }];
  });
}
/** Piper draws a little chance for each sound. This is where its chance begins, so that the same line and take are the same sound again, as far as the machine allows. */
export const seedOf = (exam: string, person: string, line: string, take = 0): number => createHash('sha256').update(JSON.stringify([exam, person, line, take])).digest().readUInt32BE() >>> 1;
/** The file of a person as we write it: a line for each sound. */
export const written = (own: object): string => `${JSON.stringify(own, null, 2).replace(/\[\s+(\d+),\s+("[0-9a-f]{16}")\s+\]/g, '[$1, $2]')}\n`;
/** Where somebody else would have the voice of the examiner, or where the two recordings of a pair would have the same one. */
export function clashes(exam: Exam, usual: Manifest, person: Person): string[] {
  const said = new Map([...examClips(exam, usual), ...personClips(exam, usual, person, {})].map(c => [c.id, c.voice])), mine = voiceOf(person), errors: string[] = [];
  for (const l of linesOf(exam)) if (l.by && said.get(l.id) === mine) errors.push(`${l.id} has the voice of the examiner`);
  for (const p of exam.recordings?.pairs ?? []) if (new Set(p.recordings.map(r => said.get(r.text.id))).size < p.recordings.length) errors.push(`${p.id} has the same voice twice`);
  const partners = new Set(linesOf(exam).filter(l => l.by === 'partner').map(l => said.get(l.id)));
  if (partners.size > 1) errors.push('the partner has several voices');
  for (const l of linesOf(exam)) if (l.by === 'recording' && partners.has(said.get(l.id))) errors.push(`${l.id} has the voice of the partner`);
  return errors;
}
