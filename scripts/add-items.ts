// Puts drafts of items into content/pte-academic.json, and their voices into scripts/audio-pte-academic.json. An item with an id that is there already takes its place.
//   node scripts/add-items.ts <drafts.json>
// A draft of something to hear has `recording: { turns: [{ who, text }] }`, and `who` is one of VOICES. At the end of a `hear-end` it may have “[beep]”: the tone comes from the settings, so it is taken out.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Exam, Recording } from '../src/app/lib/types.ts';
import type { Item } from '../src/app/items/types.ts';
import { written, type Manifest } from './audio-lines.ts';
import { checkItems } from './check-items.ts';

export const VOICES = { 'woman-1': 'bf_lily', 'woman-2': 'bf_isabella', 'man-1': 'bm_george', 'man-2': 'bm_lewis' } as const;
type Draft = { id: string; kind: string; recording?: { turns: { who: keyof typeof VOICES; text: string }[] } };
/** The settings that a new exam begins with. */
export const SETTINGS: Manifest = { speed: 0.78, loudness: -18, turnRest: 0.35, lead: 0.4, end: { hz: 520, secs: 0.7, loud: 0.35, rest: 0.12 }, casts: {}, lines: {} };

/** A draft in the form of the app, and the voice of each speaker in the order of `speakers`. */
export function converted(d: Draft): { item: Item; cast: string[] | null } {
  if (!d.recording) return { item: d as unknown as Item, cast: null }; // nothing to hear
  const whos = [...new Set(d.recording.turns.map(t => t.who))]; for (const w of whos) if (!Object.hasOwn(VOICES, w)) throw new Error(`${d.id}: nobody is called “${w}”`);
  const recording: Recording = { id: d.id, speakers: whos.map(w => ({ sex: w.startsWith('woman') ? 'f' : 'm' })), turns: d.recording.turns.map((t, k, all) => ({ by: whos.indexOf(t.who), text: d.kind === 'hear-end' && k === all.length - 1 ? t.text.replace(/\s*\[beep\]$/, '') : t.text })) };
  return { item: { ...d, recording } as unknown as Item, cast: whos.map(w => VOICES[w]) };
}
/** What the exam and its settings are afterwards. */
export function added(exam: Exam, made: Manifest, drafts: readonly Draft[]): { exam: Exam; made: Manifest } {
  const bank = [...exam.bank!], casts = { ...made.casts };
  for (const d of drafts) { const { item, cast } = converted(d), at = bank.findIndex(i => i.id === item.id); if (at < 0) bank.push(item); else bank[at] = item; if (cast) casts[item.id] = cast; }
  return { exam: { ...exam, bank }, made: { ...made, casts } };
}

if (import.meta.main) {
  const CONTENT = 'content/pte-academic.json', AUDIO = 'scripts/audio-pte-academic.json', read = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T, file = process.argv[2]; if (!file) throw new Error('Give the file with the drafts');
  const drafts = read<Draft[] | { bank: Draft[] }>(file), all = Array.isArray(drafts) ? drafts : drafts.bank, { exam, made } = added(read<Exam>(CONTENT), existsSync(AUDIO) ? read<Manifest>(AUDIO) : SETTINGS, all), errors = checkItems(exam);
  if (errors.length) { console.error(`${errors.join('\n')}\nNothing was written.`); process.exit(1); }
  writeFileSync(CONTENT, `${JSON.stringify(exam, null, 2)}\n`); writeFileSync(AUDIO, written(made)); console.log(`${all.length} items are in ${CONTENT}. Now make the sounds of those that are heard: scripts/make-audio.mjs --exam pte-academic.`);
}
