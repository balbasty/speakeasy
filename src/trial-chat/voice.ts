import { personOf } from './piper/people.ts';
import { split } from './piper/phonemes.ts';
import { over, play, quiet } from './piper/player.ts';
import type { Reader } from './piper/start.ts';

/** Who reads the replies: Piper when it is ready, and otherwise a voice of the browser, by its name. Neither means text only. */
export interface Voice { piper: { reader: Reader; /** One of the people of piper/people.ts, or `random`. */ person: string; onProblem(e: unknown): void } | null; browser: string }
/** Goes up with everything that is read and with every hush, so that an old reply can tell that it is no longer wanted. */
let turn = 0;

/** Voices that work on the device. A browser may also offer voices that send the words to a company: those are never used, nor is one that does not say. */
export const localVoices = (voices: readonly SpeechSynthesisVoice[]) => voices.filter(v => v.localService === true && /^en[-_]GB\b/i.test(v.lang));
/** Browsers give the list late, and some never say that it has changed. */
export function onVoices(show: (v: SpeechSynthesisVoice[]) => void): () => void {
  if (!('speechSynthesis' in window)) return () => {};
  const look = () => show(localVoices(speechSynthesis.getVoices())), timers = [0, 300, 1500].map(ms => setTimeout(look, ms));
  speechSynthesis.addEventListener?.('voiceschanged', look);
  return () => { timers.forEach(clearTimeout); speechSynthesis.removeEventListener?.('voiceschanged', look); hush(); };
}
export function hush(): void { turn++; quiet(); if ('speechSynthesis' in window) speechSynthesis.cancel(); }

/** Reads words aloud that have been checked. `lot` says who, if the person is drawn: see personOf. */
export function speak(text: string, { piper, browser }: Voice, lot: number): void {
  hush();
  if (piper) void read(text, piper, browser, personOf(piper.person, lot)); else speakInBrowser(text, browser);
}
/** Sentence by sentence, so that the first is heard while the next is being made. If Piper fails or may not play, the browser reads what is left. */
async function read(text: string, { reader, onProblem }: NonNullable<Voice['piper']>, browser: string, person: ReturnType<typeof personOf>): Promise<void> {
  const mine = turn, wanted = () => turn === mine, sentences = split(text);
  for (const [i, s] of sentences.entries()) {
    let heard = false;
    try {
      const sound = await reader.say(s, person);
      if (!wanted()) return;
      heard = await play(sound, wanted);
    } catch (e) { if (wanted()) onProblem(e); }
    if (heard && wanted()) continue;
    if (wanted()) await over(); // what is still being read ends first
    if (wanted()) speakInBrowser(sentences.slice(i).join(' '), browser);
    return;
  }
}
/** The voice is looked up again now, so that a voice that is not on the device can never be used by mistake. */
function speakInBrowser(text: string, name: string): void {
  const voice = name && 'speechSynthesis' in window ? localVoices(speechSynthesis.getVoices()).find(v => v.name === name) : undefined;
  if (voice) speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang }));
}
