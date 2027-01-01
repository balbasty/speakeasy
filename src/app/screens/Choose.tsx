import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { FRONTS } from '../items/names.ts';
import { EXAMS, LIST, byName, byProvider, offered, otherLevels, type Offered } from '../lib/exams.ts';
import { parentOf } from '../lib/parent.ts';
import { cameFrom, up } from '../lib/router.ts';
import { academicIn, missing, partlyOf } from '../lib/skills.ts';
import { chooseExam, preparing } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import type { ExamId } from '../lib/types.ts';
import { Icon, Out, Title, date } from '../ui/bits.tsx';
import { Skills } from '../ui/Skills.tsx';

export const WHICH = 'Which exam are you preparing for?';
const day = (d: string) => date(Date.parse(`${d}T12:00`));
export const CHECKED = day(LIST.checked), RULES_READ = day(LIST.rules); // noon, so that it is the same day everywhere
/** What the list on GOV.UK says about an exam, and no more: which exam somebody needs is not for the app to say. */
export const listed = (e: Offered) => `${e.listed ? 'On' : e.awaited ? 'Not yet on' : 'Not on'} the GOV.UK list`;
/** The same as a label on the page about the exam: a sign, words, and where they come from. */
export const Label = ({ of }: { of: Offered }) => <span class={`listed ${of.listed ? 'yes' : 'no'}`}><span class="tag"><Icon name={of.listed ? 'tick' : 'barred'} size={20} /> {listed(of)}</span> <small>Checked on {CHECKED}</small></span>;
/** What to know about an exam that is not on the list. `null` for one that is. */
export const unlisted = (e: Offered): string | null => (e.listed ? null : `${e.awaited ? `${e.awaited.says}, but` : 'It is good practice, but'} the GOV.UK list of approved tests did not include it on ${CHECKED}. Check the list before you book.`);
export const ListLink = () => <Out href={LIST.url}>The list of approved tests on GOV.UK</Out>;
/** Where the provider says what `unlisted` repeats. */
export const Says = ({ of }: { of: Offered }) => of.awaited && <p><Out href={of.awaited.url}>What {of.provider} says about it</Out></p>;

/** The tags that only some exams need. An exam that is on the list has none for it: the line below the list says it once for all of them. */
export const flags = (e: Offered, gone = missing(e.id)): string[] => [...(gone.length || FRONTS[e.id]?.mockless || academicIn(e.id).length === 1 ? ['Incomplete'] : []), ...(e.listed ? [] : [listed(e)]), ...(e.where ? [e.where] : [])];
/** An exam in tags. It is also read inside a button, so it holds no block. */
export const Facts = ({ of, said = [] }: { of: Offered; /** Tags that stand above it already. */ said?: readonly string[] }) => <span class="facts-of"><span class="tags"><span class="level">{of.levels ?? of.level}</span> <span>{of.minutes} min</span>{flags(of).filter(f => !said.includes(f)).map(f => <> <span class="flag">{f}</span></>)}</span> <Skills of={of.skills} gone={missing(of.id)} partly={partlyOf(of.id)} /></span>;

/** Every exam that the app offers, by who gives it and then by level. Made for a long list. Nothing is chosen beforehand, and one tap is enough: an exam that comes at several levels is one entry, with a button for each level. */
export function Chooser({ after, all = EXAMS }: { after: () => void; all?: readonly Offered[] }) {
  const now = preparing(useStore()), choose = (e: Offered) => { store.update(s => chooseExam(s, e.id)); after(); };
  const Row = ({ of: e, name, said }: { of: Offered; name: ComponentChildren; said?: readonly string[] }) => <button type="button" onClick={() => choose(e)}><span>{name} <Facts of={e} said={said} />{e.id === now && <small class="mine"><Icon name="tick" size={18} /> Your exam now</small>}</span><Icon name="next" /></button>;
  return <>
    {byProvider(all).map(({ provider, exams }) => <div key={provider} class="provider"><h3 class="who">{provider}</h3>
      <ul class="topics">{byName(exams).map(same => { const [e] = same as [Offered], said = flags(e).filter(f => same.every(x => flags(x).includes(f))); return <li key={e.id}>{same.length < 2 ? <Row of={e} name={<b>{e.name}</b>} /> : <><p class="same"><b>{e.name}</b> <span class="tags">{said.map(f => <span key={f} class="flag">{f}</span>)}</span></p>
        <ul>{same.map(x => <li key={x.id}><Row of={x} name={<span class="sr">{x.name}</span>} said={said} /></li>)}</ul></>}</li>; })}</ul></div>)}
    <p class="soft">Levels go from A1, for beginners, to C2. If no tag says otherwise, the exam was on the GOV.UK list of approved tests on {CHECKED}. This app cannot say which exam or level you need, so check on GOV.UK before you book.</p>
    <p><ListLink /></p></>;
}
export const Change = () => <a class="change" href="#/choose">Change<span class="sr"> the exam</span></a>;
/** Whether the button for another level was used, and the page that it changes is not there yet. */
let moved = false;
/** A button for each other level of the same exam, beside “Change”. The page may load the other exam first, and then the button has the focus again. */
export function OtherLevels({ of }: { of: Offered }) {
  const box = useRef<HTMLSpanElement>(null); useEffect(() => { if (moved) { moved = false; box.current?.querySelector('button')?.focus({ preventScroll: true }); } }, [of.id]);
  const others = otherLevels(of); return others.length > 0 && <span ref={box}>{others.map(e => <button key={e.id} type="button" class="change" onClick={() => { moved = true; store.update(s => chooseExam(s, e.id)); }}>Go to level {e.level}</button>)}</span>;
}
/** Which exam it is now, on Home and Practise. */
export const Now = ({ id }: { id: ExamId }) => { const of = offered(id); return <>Practise for <b>{of.name}</b> by {of.provider}. <Change /> <OtherLevels of={of} /><Facts of={of} />{of.scores}</>; };
/** On the first visit, in place of what belongs to an exam. */
export const Ask = () => <section class="card choose"><h2>{WHICH}</h2><p>You can change this at any time, and nothing is lost. The general practice works without an exam.</p><Chooser after={() => scrollTo(0, 0)} /></section>;
/** Another choice, on a page of its own. */
export const ChoosePage = () => <><Title sub="What you did for each exam is kept, so you can change back at any time.">{WHICH}</Title><section class="card choose"><Chooser after={() => up(parentOf(['choose'], cameFrom())!.path)} /></section></>;
