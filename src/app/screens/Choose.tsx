import { EXAMS, LIST, byLevel, levelOf, offered, type Offered } from '../lib/exams.ts';
import { parentOf } from '../lib/parent.ts';
import { cameFrom, up } from '../lib/router.ts';
import { chooseExam, preparing } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import type { ExamId } from '../lib/types.ts';
import { Icon, Out, Title, date } from '../ui/bits.tsx';

export const WHICH = 'Which exam are you preparing for?';
export const CHECKED = date(Date.parse(`${LIST.checked}T12:00`)); // noon, so that it is the same day everywhere
/** What the list on GOV.UK says about an exam, and no more: which exam somebody needs is not for the app to say. */
export const listed = (e: Offered) => `${e.listed ? 'On' : e.awaited ? 'Not yet on' : 'Not on'} the GOV.UK list`;
/** The same as a label that nobody can miss: a sign, words, and where they come from. It is also read inside a button, so it holds no block. */
export const Label = ({ of }: { of: Offered }) => <span class={`listed ${of.listed ? 'yes' : 'no'}`}><span class="tag"><Icon name={of.listed ? 'tick' : 'barred'} size={20} /> {listed(of)}</span> <small>Checked on {CHECKED}</small></span>;
/** What to know about an exam that is not on the list. `null` for one that is. */
export const unlisted = (e: Offered): string | null => (e.listed ? null : `${e.awaited ? `${e.awaited.says}, but` : 'It is good practice, but'} the GOV.UK list of approved tests did not include it on ${CHECKED}. Check the list before you book.`);
export const ListLink = () => <Out href={LIST.url}>The list of approved tests on GOV.UK</Out>;
/** Where the provider says what `unlisted` repeats. */
export const Says = ({ of }: { of: Offered }) => of.awaited && <p><Out href={of.awaited.url}>What {of.provider} says about it</Out></p>;

/** Every exam that the app offers, by level and then by who gives it. Made for a long list. Nothing is chosen beforehand, and one tap is enough. */
export function Chooser({ after, all = EXAMS }: { after: () => void; all?: readonly Offered[] }) {
  const now = preparing(useStore());
  return <>
    {byLevel(all).map(({ level, providers }) => <div key={level} class="level-group"><h3>Level {level}</h3>
      {providers.map(({ provider, exams }) => <div key={provider}><p class="who">{provider}</p>
        <ul class="topics">{exams.map(e => <li key={e.id}><button type="button" onClick={() => { store.update(s => chooseExam(s, e.id)); after(); }}><span><b>{e.name}</b>{e.notes?.map(n => <span key={n} class="first">{n}</span>)}<span><span class="level">{e.levels ?? e.level}</span> {e.skills}, {e.minutes} minutes</span>
          <Label of={e} />{unlisted(e) && <span>{unlisted(e)}</span>}{e.id === now && <small class="mine"><Icon name="tick" size={18} /> Your exam now</small>}</span><Icon name="next" /></button></li>)}</ul></div>)}</div>)}
    <p class="soft">Levels go from A1, for beginners, to C2. GOV.UK has a list of the tests that it approves for visas, settlement and citizenship. This app cannot say which exam or level you need, so check on GOV.UK before you book.</p>
    <p><ListLink /></p></>;
}
export const Change = () => <a class="change" href="#/choose">Change<span class="sr"> the exam</span></a>;
/** Which exam it is now, on Home and Practise. */
export function Now({ id }: { id: ExamId }) {
  const of = offered(id), { name, provider, skills, level } = of;
  if (of.notes) return <>Practise for <b>{name}</b> by {provider}, {levelOf(of)}. {of.notes[0]} <Change /></>;
  return <>Practise for <b>{name}</b>, {provider}’s {skills.toLowerCase()} exam at level {level}. <Change /></>;
}
/** On the first visit, in place of what belongs to an exam. */
export const Ask = () => <section class="card choose"><h2>{WHICH}</h2><p>You can change this at any time, and nothing is lost. The general practice works without an exam.</p><Chooser after={() => scrollTo(0, 0)} /></section>;
/** Another choice, on a page of its own. */
export const ChoosePage = () => <><Title sub="What you did for each exam is kept, so you can change back at any time.">{WHICH}</Title><section class="card choose"><Chooser after={() => up(parentOf(['choose'], cameFrom())!.path)} /></section></>;
