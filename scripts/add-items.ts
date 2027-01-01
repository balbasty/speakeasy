// Puts drafts of items into content/<exam>.json, and their voices into scripts/audio-<exam>.json. An item with an id that is there already takes its place.
//   node scripts/add-items.ts <drafts.json> --exam pte-academic
// A draft of something to hear has `recording: { turns: [{ who, text }] }`, and `who` is one of VOICES. At the end of a `hear-end` it may have “[beep]”: the tone comes from the settings, so it is taken out. A `situation` has `said: { who, text }`: one person reads its text.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Exam, Recording } from '../src/app/lib/types.ts';
import type { Item } from '../src/app/items/types.ts';
import { SPOKEN } from '../src/app/items/say.ts';
import { written, type Manifest } from './audio-lines.ts';
import { BANKED, checkItems } from './check-items.ts';

export const VOICES = { 'woman-1': 'bf_lily', 'woman-2': 'bf_isabella', 'man-1': 'bm_george', 'man-2': 'bm_lewis' } as const;
type Say = { who: keyof typeof VOICES; text: string };
type Draft = { id: string; kind: string; recording?: { turns: Say[] }; said?: Say };
/** Kilobits a second for what is spoken to: one voice, clear and short, and the exam stays below its limit. */
const SMALL = 40;
/** The settings that a new exam begins with. */
export const SETTINGS: Manifest = { speed: 0.78, loudness: -18, turnRest: 0.35, lead: 0.4, end: { hz: 520, secs: 0.7, loud: 0.35, rest: 0.12 }, casts: {}, lines: {} };

/** A draft in the form of the app, and the voice of each speaker in the order of `speakers`. */
export function converted({ said, ...draft }: Draft): { item: Item; cast: string[] | null } {
  const d: Draft = said ? { ...draft, recording: { turns: [said] } } : draft;
  if (!d.recording) return { item: d as unknown as Item, cast: null }; // nothing to hear
  const whos = [...new Set(d.recording.turns.map(t => t.who))]; for (const w of whos) if (!Object.hasOwn(VOICES, w)) throw new Error(`${d.id}: nobody is called “${w}”`);
  const recording: Recording = { id: d.id, speakers: whos.map(w => ({ sex: w.startsWith('woman') ? 'f' : 'm' })), turns: d.recording.turns.map((t, k, all) => ({ by: whos.indexOf(t.who), text: d.kind === 'hear-end' && k === all.length - 1 ? t.text.replace(/\s*\[beep\]$/, '') : t.text })) };
  return { item: { ...d, recording } as unknown as Item, cast: whos.map(w => VOICES[w]) };
}
/** What the exam and its settings are afterwards. */
export function added(exam: Exam, made: Manifest, drafts: readonly Draft[]): { exam: Exam; made: Manifest } {
  const bank = [...exam.bank!], casts = { ...made.casts }, bitrates = { ...made.bitrates };
  for (const d of drafts) { const { item, cast } = converted(d), at = bank.findIndex(i => i.id === item.id); if (at < 0) bank.push(item); else bank[at] = item; if (cast) casts[item.id] = cast; if (cast && SPOKEN.some(k => k === item.kind)) bitrates[item.id] = SMALL; }
  return { exam: { ...exam, bank }, made: { ...made, casts, ...(Object.keys(bitrates).length && { bitrates }) } };
}

if (import.meta.main) {
  const at = process.argv.indexOf('--exam'), id = at < 0 ? '' : process.argv[at + 1] ?? ''; if (!BANKED.includes(id)) throw new Error(`Say which exam: --exam ${BANKED.join('|')}`);
  const CONTENT = `content/${id}.json`, AUDIO = `scripts/audio-${id}.json`, read = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T, file = process.argv[2]; if (!file || file.startsWith('--')) throw new Error('Give the file with the drafts');
  const drafts = read<Draft[] | { bank: Draft[] }>(file), all = Array.isArray(drafts) ? drafts : drafts.bank, { exam, made } = added(read<Exam>(CONTENT), existsSync(AUDIO) ? read<Manifest>(AUDIO) : SETTINGS, all), errors = checkItems(exam);
  if (errors.length) { console.error(`${errors.join('\n')}\nNothing was written.`); process.exit(1); }
  writeFileSync(CONTENT, `${JSON.stringify(exam, null, 2)}\n`); writeFileSync(AUDIO, written(made)); console.log(`${all.length} items are in ${CONTENT}. Now make the sounds of those that are heard: scripts/make-audio.mjs --exam ${id}.`);
}
