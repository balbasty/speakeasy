import { useState } from 'preact/hooks';
import { SOUND_CHECK } from '../../config.ts';
import { store, useStore } from '../lib/store.ts';
import { Icon, Title, date, plural } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { trustedIn } from '../../check/sounds.ts';
import { Rough, RoughNote, roughOf } from '../check/Rough.tsx';
import { isOn, useChoice } from '../check/choice.ts';
import { Offer, SwitchedOff, useFiles } from '../check/Offer.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { GAPS_ROUND, checksIn, POINTS_ROUND, SOUNDS_ROUND, TEXTS_ROUND, allTexts, dueOf, everything, inGaps, inPairs, inPoints, inTexts, quietRound, hearRound, inPhrases, inSentences, inSounds, phraseRound, reviewRound, sayRound, sentenceRound, voicesFor, type Bare } from './choose.ts';
import { general } from './content.ts';
import { MixCard } from './Mix.tsx';
import { mixRound } from './mix.ts';
import { GENERAL, isGeneral, type GeneralKind } from './names.ts';
import { Key, Marked, Sounds } from './Marked.tsx';
import { Rounds, type Begin } from './Round.tsx';
import { Download } from './Download.tsx';
import { taskOf } from './label.ts';
import { isDue, isQuiet, isTextOnly, type Memory } from './schedule.ts';
import { Listen, Unheard, type Playing } from './Speak.tsx';
import { againText, clip, isAgain, plain, wordsOf, type PhraseTopic, type SentenceTopic, type SoundTopic, type Voice } from './types.ts';

export { GENERAL, isGeneral, type GeneralKind };
export const known = everything(general);
type Topic = { id: string; name: string; hint: string; items: Bare[] } & ({ kind: 'sounds'; of: SoundTopic } | { kind: 'sentences'; of: SentenceTopic } | { kind: 'phrases'; of: PhraseTopic });
const TOPICS: Record<GeneralKind, Topic[]> = {
  sounds: general.sounds.map(of => ({ kind: 'sounds', of, id: of.id, name: of.name, hint: of.example, items: inSounds(general)(of) })),
  sentences: general.sentences.map(of => ({ kind: 'sentences', of, id: of.id, name: of.name, hint: plain(of.items[0]!.marked), items: inSentences(of) })),
  phrases: general.phrases.map(of => ({ kind: 'phrases', of, id: of.id, name: of.name, hint: of.about, items: inPhrases(of) })),
};
/** The topic that an address names, if there is one. */
export const topicOf = (kind: GeneralKind, id: string): Topic | null => TOPICS[kind].find(t => t.id === id) ?? null;

const now = () => Date.now(), memories = () => store.state.general;
const chance = Math.random;

/** What was practised of some items, in words. */
export function noteOf(items: readonly Bare[], all: readonly Memory[]): string {
  const ids = new Set(items.map(x => x.id)), mine = all.filter(m => ids.has(m.id)), due = dueOf(known, mine, now()).length;
  return !mine.length ? 'Not practised yet.' : `${due ? `${due} to review. ` : ''}Last practised on ${date(Math.max(...mine.map(m => m.at)))}.`;
}
export const generalNote = (kind: GeneralKind, all: readonly Memory[]) => noteOf(TOPICS[kind].flatMap(t => t.items), all);

/** All the topics of one kind of exercise. */
export function GeneralPage({ kind }: { kind: GeneralKind }) {
  useFiles();
  const all = useStore().general, { name, short } = GENERAL[kind];
  return <Rounds page={name}>{begin => <Frame page="practise">
    <Title sub={short} art={<Spot part={kind} />}>{name}</Title>
    <SwitchedOff />
    <MixCard kind={kind} begin={begin} />
    <section class="card"><h2>{kind === 'sounds' ? 'Or choose a sound' : 'Or choose a subject'}</h2>
      <ul class="topics">{TOPICS[kind].map(t => <li key={t.id}><a href={`#/practise/${kind}/${t.id}`}><span><b>{t.name}</b><span>{t.hint}</span><small>{noteOf(t.items, all)}</small></span><Icon name="next" /></a></li>)}</ul></section>
  </Frame>}</Rounds>;
}

/** One topic: a short tip, the exercises, and everything in it to listen to. */
export function GeneralTopic({ topic: t }: { topic: Topic }) {
  useFiles();
  const all = useStore().general, checks = useChoice().on && isOn(), judged = t.kind === 'sounds' && t.items.some(checksIn(t.of)), words = t.kind === 'sounds' ? t.of.again ?? [] : [], rough = roughOf(words).length > 0, sure = words.some(w => trustedIn(w)), example = t.kind === 'sounds' && (t.of.again ?? wordsOf(t.of)).find(w => isAgain(general, w));
  return <Rounds page={t.name}>{(begin, playing) => <Frame page="practise">
    <Title sub={t.kind === 'phrases' ? t.of.about : t.hint} art={<Spot part={t.kind} />}>{t.name}</Title>
    <SwitchedOff />
    {t.kind !== 'phrases' && <section class="card"><h2>How to say it</h2><p>{t.of.tip}</p></section>}
    <section class="card"><h2>Practise</h2>
      <div class="row">{t.kind === 'sounds' ? <><button type="button" class="btn main" onClick={() => begin({ title: t.name, make: () => hearRound(general, t.of, memories(), now(), chance) })}>Listen and choose</button><button type="button" class="btn main" onClick={() => begin({ title: t.name, make: () => sayRound(general, t.of, memories(), now(), chance, isOn()), checks: checksIn(t.of) })}>Say the words</button></>
        : <button type="button" class="btn main" onClick={() => begin({ title: t.name, make: () => (t.kind === 'sentences' ? sentenceRound([t.of], memories(), now(), chance) : phraseRound([t.of], memories(), now(), chance)) })}>Start</button>}</div>
      <p class="soft">{noteOf(t.items, all)}</p>
      {checks && t.kind === 'sounds' && <p>{!judged ? 'The app cannot check this sound. You can still practise it.' : <>{sure ? 'After “Say the words”, the app shows which words are worth another go.' : 'After “Say the words”, the app tells you what the model heard.'}{rough && <> <Rough /> <RoughNote words={words} mixed={sure} /></>}</>}</p>}
      {example && !(checks && judged) && <p>“Say the words” starts with words alone. Then you say {t.kind === 'sounds' && t.of.again ? 'others' : 'one or two'} in a short phrase, such as “{againText(example)}”</p>}
      <p class="soft">{t.kind === 'sounds' && '“Listen and choose” never uses the microphone, so you can do it anywhere. '}When you record, the microphone is on only until you tap Stop. Recordings stay on this page. They are deleted when you {checks && judged ? 'finish the round' : 'go on'} or leave the page.</p></section>
    {t.kind === 'sounds' && judged && <Offer words={words} />}
    <Unheard sound={playing.sound} />
    {t.kind === 'sounds' ? <Words of={t.of} playing={playing} /> : t.kind === 'sentences' ? <Sentences of={t.of} playing={playing} /> : <Phrases of={t.of} playing={playing} />}
  </Frame>}</Rounds>;
}

/** Each tap on a word brings the next voice: hearing many speakers is what trains the ear. */
const heard = new Map<string, number>();
function next(word: string, words: readonly string[]): string {
  const voices: Voice[] = voicesFor(general, words), n = heard.get(words.join()) ?? 0;
  heard.set(words.join(), n + 1);
  return clip.word(voices[Math.floor(n / words.length) % voices.length]!, word);
}
function Words({ of, playing: { player } }: { of: SoundTopic; playing: Playing }) {
  const Tap = ({ w, words }: { w: string; words: string[] }) => <button type="button" class="btn" aria-label={`Listen to ${w}`} onClick={() => void player.play(next(w, words))}><span><Icon name="play" size={18} /> {w}</span><Sounds of={general.words[w]!.sounds} /></button>;
  return <><section class="card"><h2>Close words</h2><p class="soft">Tap a word to hear it. The voice changes as you go on.</p><ul class="pairs">{of.pairs.map(p => <li key={p.join()}>{p.map(w => <Tap key={w} w={w} words={p} />)}</li>)}</ul></section>
    <section class="card"><h2>More words</h2><div class="words">{of.say.map(w => <Tap key={w} w={w} words={[w]} />)}</div></section></>;
}
const Sentences = ({ of, playing: { player } }: { of: SentenceTopic; playing: Playing }) => <section class="card"><h2>The sentences</h2><Key />
  <ul class="ways">{of.items.map(s => <li key={s.id}><p><Marked text={s.marked} /></p><Listen player={player} id={clip.sentence(s.id)} label={`Listen to: ${plain(s.marked)}`} /></li>)}</ul></section>;
/** Closed at first: finding a phrase from memory teaches more than reading a list. */
const Phrases = ({ of, playing: { player } }: { of: PhraseTopic; playing: Playing }) => <section class="card"><h2>The phrases</h2><p class="soft">Try the exercise first. You learn more when you look for a phrase in your memory.</p>
  <details><summary>Show the phrases</summary>{of.items.map(c => <div key={c.id}><h3>{c.task}</h3><ul class="ways">{c.ways.map((w, i) => <li key={w.text}><p>{w.text} <span class="level">{w.level}</span></p><Listen player={player} id={clip.way(c.id, i)} label={`Listen to: ${w.text}`} /></li>)}</ul></div>)}<p class="soft">B1 and B2 are levels of English. Phrases marked B2 are a little harder.</p></details></section>;

const reviewOf = (which: (id: string) => boolean): Begin => ({ title: 'Review', make: () => reviewRound(general, known, memories().filter(m => which(m.id)), now(), chance) });
/** What was hard and has come back, from all kinds together. */
export function GeneralReview() {
  useFiles();
  const all = useStore().general, due = dueOf(known, all, now()).length, later = all.filter(m => m.step && known.has(m.id)).length - due, some = (which: (id: string) => boolean) => dueOf(known, all.filter(m => which(m.id)), now()).length, quiet = some(isQuiet), read = some(isTextOnly);
  return <Rounds page="Review">{begin => <Frame page="practise">
    <Title sub="A short mix of what was hard for you." art={<Spot part="review" />}>Review</Title>
    <SwitchedOff />
    <section class="card"><h2>{due ? `${plural(due, 'thing')} to review` : 'Nothing to review now'}</h2>
      {due > 0 && <p class="row"><button type="button" class="btn main" onClick={() => begin({ title: 'Review', make: () => reviewRound(general, known, memories(), now(), chance) })}>Start</button>
        {quiet > 0 && quiet < due && <button type="button" class="btn" onClick={() => begin(reviewOf(isQuiet))}>Without speaking: {quiet}</button>}
        {read > 0 && read < quiet && <button type="button" class="btn" onClick={() => begin(reviewOf(isTextOnly))}>Without sound: {read}</button>}</p>}
      <p>{later ? `${plural(later, 'thing')} will come back later.` : due ? 'Nothing else is waiting.' : 'When something is hard in an exercise, it comes back here.'}</p></section>
    <section class="card"><h2>When things come back</h2><p>{SOUND_CHECK ? 'What was wrong, and what you bring back yourself,' : 'What was wrong, or “Not yet”,'} comes back the next day. When it goes well, it comes back after 3 days, then 7, then 21. After that, it is done.</p><p>You can miss a day. It waits for you.</p></section>
  </Frame>}</Rounds>;
}

/** For the page about progress: what was practised, and what still comes back. Null before the first exercise. */
export function GeneralProgress() {
  const all = useStore().general.filter(m => known.has(m.id));
  if (!all.length) return null;
  const waiting = all.filter(m => m.step).sort((a, b) => a.due - b.due), due = dueOf(known, all, now()).length, count = (k: string) => all.filter(m => m.id.startsWith(`${k}/`)).length, of = (k: string) => [...known.keys()].filter(id => id.startsWith(`${k}/`)).length;
  return <section class="card general"><h2>General practice</h2><table><thead><tr><th scope="col">Exercise</th><th scope="col">Practised</th></tr></thead><tbody>
    {([['hear', 'Word pairs heard'], ['say', 'Words said'], ['sentence', 'Sentences'], ['phrase', 'Phrases'], ['point', 'People understood'], ['gap', 'Missing words'], ['text', 'Reading']] as const).map(([k, name]) => <tr key={k}><th scope="row">{name}</th><td>{count(k)} of {of(k)}</td></tr>)}</tbody></table>
    <h3>What still comes back</h3>{!waiting.length ? <p>Nothing at the moment.</p> : <><p>{plural(waiting.length, 'thing')}{due ? `, ${due === waiting.length ? 'all' : due} ready now` : ''}.</p>
      {due > 0 && <p class="row"><a class="btn" href="#/practise/review">Review</a></p>}
      <details><summary>Show what comes back</summary><ul class="log">{waiting.map(m => <li key={m.id}><span>{taskOf(known.get(m.id)!)}</span><small>{isDue(m, now()) ? 'Ready now' : `From ${date(m.due)}`}</small></li>)}</ul></details></>}</section>;
}

export const QUIET = { name: 'Without speaking', short: 'Listen or read, then choose or write. For the Tube, or any place where you cannot talk.' };
export const quietNote = (all: readonly Memory[]) => noteOf([...inPoints(general), ...inGaps(general), ...allTexts(general), ...inPairs(general)], all);
/** Kept while the app is open: whoever has no sound now has none in the next round either. */
let sound = true;
/** Everything that needs no microphone, in one place. */
export function QuietPage() {
  const all = useStore().general, [on, turn] = useState(sound), due = dueOf(known, all.filter(m => (on ? isQuiet : isTextOnly)(m.id)), now()).length;
  const row = (begin: (b: Begin) => void, title: string, about: string, from: readonly Bare[], size: number, heard = false) => <li key={title}><button type="button" disabled={heard && !on} onClick={() => begin({ title, make: () => quietRound(general, from, size, memories(), now(), chance) })}><span><b>{title}</b><span>{about}</span><small><span class="level">{heard ? 'Needs sound' : 'Text only'}</span> {noteOf(from, all)}</small></span><Icon name="next" /></button></li>;
  return <Rounds page={QUIET.name}>{begin => <Frame page="practise">
    <Title sub="Listen or read, then choose or write. The microphone is never used." art={<Spot part="quiet" />}>{QUIET.name}</Title>
    <section class="card"><h2>A mix of 3 to 5 minutes</h2>
      <div class="field"><p id="sound-now">Can you hear sound now?</p><div class="seg" role="group" aria-labelledby="sound-now">{([[true, 'Sound'], [false, 'No sound now']] as const).map(([v, name]) => <button key={name} type="button" aria-pressed={on === v} onClick={() => { sound = v; turn(v); }}>{name}</button>)}</div></div>
      <p class="row"><button type="button" class="btn main" onClick={() => begin({ title: QUIET.name, make: () => mixRound(general, on, memories(), now(), chance) })}>Start</button>{due > 0 && <button type="button" class="btn" onClick={() => begin(reviewOf(on ? isQuiet : isTextOnly))}>Review: {due}</button>}</p>
      <p class="soft">Stop at any time. What you have done is kept.</p></section>
    <section class="card"><h2>Listen</h2><ul class="topics">
      {row(begin, 'Understand the examiner', 'Somebody tells you about a problem or gives an opinion. Find the point, then the best reply.', inPoints(general), POINTS_ROUND, true)}
      {row(begin, 'Missing words', 'Hear a sentence, and write the small words that are hard to hear.', inGaps(general), GAPS_ROUND, true)}
      {row(begin, 'Close words', 'Hear one of two words, such as “ship” and “sheep”, and choose.', inPairs(general), SOUNDS_ROUND, true)}</ul></section>
    <section class="card"><h2>Read</h2><ul class="topics">{general.texts.map(t => row(begin, t.name, t.about, inTexts(t), TEXTS_ROUND))}</ul></section>
    <section class="card"><h2>Without a connection</h2><Download /></section>
  </Frame>}</Rounds>;
}
