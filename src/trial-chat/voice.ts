/** Voices that work on the device. A browser may also offer voices that send the words to a company: those are never used, nor is one that does not say. */
export const localVoices = (voices: readonly SpeechSynthesisVoice[]) => voices.filter(v => v.localService === true && /^en[-_]GB\b/i.test(v.lang));
/** Browsers give the list late, and some never say that it has changed. */
export function onVoices(show: (v: SpeechSynthesisVoice[]) => void): () => void {
  if (!('speechSynthesis' in window)) return () => {};
  const look = () => show(localVoices(speechSynthesis.getVoices())), timers = [0, 300, 1500].map(ms => setTimeout(look, ms));
  speechSynthesis.addEventListener?.('voiceschanged', look);
  return () => { timers.forEach(clearTimeout); speechSynthesis.removeEventListener?.('voiceschanged', look); hush(); };
}
export function hush(): void { if ('speechSynthesis' in window) speechSynthesis.cancel(); }
/** Reads words aloud that have been checked. The voice is looked up again now, so that a voice that is not on the device can never be used by mistake. */
export function speak(text: string, name: string): boolean {
  hush();
  const voice = 'speechSynthesis' in window ? localVoices(speechSynthesis.getVoices()).find(v => v.name === name) : undefined;
  if (!voice) return false;
  speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang }));
  return true;
}
