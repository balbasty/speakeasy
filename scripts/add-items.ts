// Puts drafts of items into content/<exam>.json, and their voices into scripts/audio-<exam>.json. An item with an id that is there already takes its place.
//   node scripts/add-items.ts <drafts.json> --exam pte-academic
// A draft of something to hear has `recording: { turns: [{ who, text }] }`, and `who` is one of VOICES. At the end of a `hear-end` it may have “[beep]”: the tone comes from the settings, so it is taken out. A `situation` has `said: { who, text }`: one person reads its text. Each of the `asks` of a story has a recording of its own.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Exam, Recording } from '../src/app/lib/types.ts';
import type { Item } from '../src/app/items/types.ts';
import { SPOKEN } from '../src/app/items/say.ts';
import { written, type Manifest } from './audio-lines.ts';
import { BANKED, checkItems } from './check-items.ts';

export const VOICES = { 'woman-1': 'bf_lily', 'woman-2': 'bf_isabella', 'man-1': 'bm_george', 'man-2': 'bm_lewis' } as const;
type Say = { who: keyof typeof VOICES; text: string };
type Heard = { turns: Say[] };
type Draft = { id: string; kind: string; recording?: Heard; said?: Say; asks?: { recording: Heard }[] };
/** Kilobits a second for what is spoken to: one voice, clear and short, and the exam stays below its limit. */
const SMALL = 40;
/** The settings that a new exam begins with. */
export const SETTINGS: Manifest = { speed: 0.78, loudness: -18, turnRest: 0.35, lead: 0.4, end: { hz: 520, secs: 0.7, loud: 0.35, rest: 0.12 }, casts: {}, lines: {} };

/** The voice of each speaker in the order of `speakers`, by the id of the recording. */
type Casts = Record<string, string[]>;
function heard({ turns }: Heard, id: string, cutEnd: boolean): { recording: Recording; casts: Casts } {
  const whos = [...new Set(turns.map(t => t.who))]; for (const w of whos) if (!Object.hasOwn(VOICES, w)) throw new Error(`${id}: nobody is called “${w}”`);
  return { recording: { id, speakers: whos.map(w => ({ sex: w.startsWith('woman') ? 'f' : 'm' })), turns: turns.map((t, k, all) => ({ by: whos.indexOf(t.who), text: cutEnd && k === all.length - 1 ? t.text.replace(/\s*\[beep\]$/, '') : t.text })) }, casts: { [id]: whos.map(w => VOICES[w]) } };
}
/** A draft in the form of the app, and the voices of its recordings. */
export function converted({ said, ...draft }: Draft): { item: Item; casts: Casts } {
  const d: Draft = said ? { ...draft, recording: { turns: [said] } } : draft;
  if (!d.recording) return { item: d as unknown as Item, casts: {} }; // nothing to hear
  const { recording, casts } = heard(d.recording, d.id, d.kind === 'hear-end'), asks = d.asks?.map((q, k) => { const x = heard(q.recording, `${d.id}-${k + 1}`, false); Object.assign(casts, x.casts); return { ...q, recording: x.recording }; });
  return { item: { ...d, recording, ...(asks && { asks }) } as unknown as Item, casts };
}
/** What the exam and its settings are afterwards. */
export function added(exam: Exam, made: Manifest, drafts: readonly Draft[]): { exam: Exam; made: Manifest } {
  const bank = [...exam.bank!], casts = { ...made.casts }, bitrates = { ...made.bitrates };
  for (const d of drafts) { const { item, casts: own } = converted(d), at = bank.findIndex(i => i.id === item.id); if (at < 0) bank.push(item); else bank[at] = item; Object.assign(casts, own); if (SPOKEN.some(k => k === item.kind)) for (const id of Object.keys(own)) bitrates[id] = SMALL; }
  return { exam: { ...exam, bank }, made: { ...made, casts, ...(Object.keys(bitrates).length && { bitrates }) } };
}

if (import.meta.main) {
  const at = process.argv.indexOf('--exam'), id = at < 0 ? '' : process.argv[at + 1] ?? ''; if (!BANKED.includes(id)) throw new Error(`Say which exam: --exam ${BANKED.join('|')}`);
  const CONTENT = `content/${id}.json`, AUDIO = `scripts/audio-${id}.json`, read = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T, file = process.argv[2]; if (!file || file.startsWith('--')) throw new Error('Give the file with the drafts');
  const drafts = read<Draft[] | { bank: Draft[] }>(file), all = Array.isArray(drafts) ? drafts : drafts.bank, { exam, made } = added(read<Exam>(CONTENT), existsSync(AUDIO) ? read<Manifest>(AUDIO) : SETTINGS, all), errors = checkItems(exam);
  if (errors.length) { console.error(`${errors.join('\n')}\nNothing was written.`); process.exit(1); }
  writeFileSync(CONTENT, `${JSON.stringify(exam, null, 2)}\n`); writeFileSync(AUDIO, written(made)); console.log(`${all.length} items are in ${CONTENT}. Now make the sounds of those that are heard: scripts/make-audio.mjs --exam ${id}.`);
}
