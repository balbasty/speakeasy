import { Fragment, type ComponentChildren } from 'preact';
import { QUIET, QuietPage, GENERAL, GeneralPage, GeneralReview, GeneralTopic, isGeneral, topicOf } from './general/pages.tsx';
import { MixPage } from './general/Mix.tsx';
import { MIXED } from './general/names.ts';
import { KINDS, isTimed } from './items/kinds.ts';
import { PLAYED } from './items/mark.ts';
import { BOTH_MIX, FRONTS, HEARD_MIX, QUICK, SAID_MIX, frontOf, isWhole, mockNameOf, type Mock } from './items/names.ts';
import { SPOKEN, hasSaidMix, inMix, spokenIn, type Spoken } from './items/say.ts';
import { WRITTEN, writtenIn, type Written } from './items/text.ts';
import { offeredIn, type Filter } from './items/run.ts';
import type { Kind } from './items/types.ts';
import { recover } from './examiner/answers.ts';
import { offered } from './lib/exams.ts';
import { MIX, WHOLE, legsOf, mockName, mockOf, nameOf } from './lib/phases.ts';
import { academicIn, allFour, anyHas, has, isIn } from './lib/skills.ts';
import { Part, usePart } from './lib/part.ts';
import { SECTIONS, STUDIES, TIERS, TWICE, inStretches, PHASES, partsHere, phasesOf, sittingsOf, type Exam, type ExamId, type HeardPhase, type PaperPhase, type Phase, type Sitting } from './lib/types.ts';
import { ChoosePage } from './screens/Choose.tsx';
import { Credits } from './screens/Credits.tsx';
import { ExamPage } from './screens/Exam.tsx';
import { MockExam } from './screens/Mock.tsx';
import { MyTopic } from './screens/MyTopic.tsx';
import { ConversationPractice, InteractivePractice, TopicPractice } from './screens/Practice.tsx';
import { Practise } from './screens/Practise.tsx';
import { Privacy } from './screens/Privacy.tsx';
import { Progress } from './screens/Progress.tsx';
import { ScriptPractice } from './screens/Scripted.tsx';
import { SettingsPage } from './screens/Settings.tsx';
import { Title } from './ui/bits.tsx';
import { Coming } from './ui/Coming.tsx';
import { listen } from './ui/Encore.tsx';
import { Frame } from './ui/Frame.tsx';
import { Corner, Doorstep, Shelf, Table } from './ui/Scenes.tsx';

/** Every page but the home page. They lie in a file of their own, so that the home page is there sooner: see app.tsx. */

listen(); // for a tap on the cat, on the home page too
void recover(); // a part that the browser has closed

/** The exam that is chosen, and its content. `id` is null for none, and for one that this version of the app does not have: see NoExam. */
export interface Chosen { id: ExamId | null; exam: Exam | null }
/** The reading and writing on paper, which only some exams have. In a file of its own, for whoever opens it. */
const paper = new Part(() => import('./screens/Paper.tsx'));
function OnPaper({ exam, of }: { exam: Exam; of: PaperPhase | Sitting }) {
  const P = usePart(paper);
  return !P ? <Frame page="practise"><Coming part={paper} /></Frame> : typeof of === 'string' ? <P.PaperPractice exam={exam} phase={of} /> : <P.PaperMock exam={exam} sitting={of} />;
}
/** The listening with marked answers, in the same way. */
const heard = new Part(() => import('./screens/Listen.tsx'));
function OnHeard({ exam, phase }: { exam: Exam; phase: HeardPhase }) { const L = usePart(heard); return L ? <L.ListenPractice exam={exam} phase={phase} /> : <Frame page="practise"><Coming part={heard} /></Frame>; }
function OnMix({ exam }: { exam: Exam }) { const L = usePart(heard); return L ? <L.ListenMix exam={exam} /> : <Frame page="practise"><Coming part={heard} /></Frame>; }
const sitting = new Part(() => import('./screens/ListenMock.tsx'));
function OnSitting({ exam }: { exam: Exam }) { const L = usePart(sitting); return L ? <L.ListenMock exam={exam} /> : <Frame page="practise"><Coming part={sitting} /></Frame>; }
const whole = new Part(() => import('./screens/Whole.tsx'));
function OnWhole({ exam }: { exam: Exam }) { const L = usePart(whole); return L ? <L.WholeExam exam={exam} /> : <Frame page="practise"><Coming part={whole} /></Frame>; }
/** Rounds of short items. */
const items = new Part(() => import('./items/Round.tsx'));
const texts = new Part(() => import('./items/Writing.tsx'));
function OnText({ exam, of }: { exam: Exam; of: Written['kind'] }) { const L = usePart(texts); return L ? <L.ItemWriting exam={exam} of={of} /> : <Frame page="practise"><Coming part={texts} /></Frame>; }
const speaking = new Part(() => import('./items/Speaking.tsx'));
function OnSpeaking({ exam, of }: { exam: Exam; of: Spoken['kind'] | 'speaking' }) { const L = usePart(speaking); return L ? <L.ItemSpeaking exam={exam} of={of} /> : <Frame page="practise"><Coming part={speaking} /></Frame>; }
function OnItems({ exam, of }: { exam: Exam; of: Kind | Filter }) { const L = usePart(items); return L ? <L.ItemRounds exam={exam} of={of} /> : <Frame page="practise"><Coming part={items} /></Frame>; }
const tests = new Part(() => import('./items/Test.tsx'));
function OnTest({ exam, of }: { exam: Exam; of: Mock }) { const L = usePart(tests); return L ? <L.ItemTest exam={exam} of={of} /> : <Frame page="practise"><Coming part={tests} /></Frame>; }
/** Pages of an exam that are not one of its parts. */
const BANKED = Object.keys(FRONTS).filter(isIn);
const OWN = [...(BANKED.length ? ['quick', 'quick/listening', 'quick/both', 'quick/speaking', ...[...PLAYED, ...WRITTEN, ...SPOKEN].map(k => `quick/${k}`), ...BANKED.flatMap(id => FRONTS[id]!.sections.map(x => `mock/${x.id}`))] : []), 'mock', ...(allFour() ? ['whole'] : []), 'paper', 'listen', 'listen-mix', ...(['reading', 'writing'] as const).filter(anyHas).map(s => `paper/${s}`)];
const PAGES: Record<string, { title: string; view: (of: Chosen) => ComponentChildren }> = {
  exam: { title: 'About the exam', view: of => <ExamPage exam={of.exam} /> }, practise: { title: 'Practise', view: of => <Practise exam={of.exam} /> }, 'my-topic': { title: 'My topic', view: of => <MyTopic {...of} /> },
  progress: { title: 'Progress', view: of => <Progress {...of} /> }, settings: { title: 'Settings', view: of => <SettingsPage id={of.id} /> }, choose: { title: 'Your exam', view: () => <ChoosePage /> }, privacy: { title: 'Privacy', view: () => <Privacy /> }, credits: { title: 'Credits', view: () => <Credits /> },
};
const SCENE: Record<string, () => ComponentChildren> = { 'my-topic': () => <Corner />, exam: () => <Table turn="wait" talking={false} />, progress: () => <Shelf />, privacy: () => <Doorstep /> };
const PRACTICE: Record<Phase, (of: { exam: Exam }) => ComponentChildren> = { topic: TopicPractice, interactive: InteractivePractice, conversation: ConversationPractice,
  show: of => <ScriptPractice {...of} phase="show" />, look: of => <ScriptPractice {...of} phase="look" />, question: of => <ScriptPractice {...of} phase="question" />,
  personal: of => <ScriptPractice {...of} phase="personal" />, roleplay: of => <ScriptPractice {...of} phase="roleplay" />, decide: of => <ScriptPractice {...of} phase="decide" />, listening: of => <ScriptPractice {...of} phase="listening" />, talk: of => <ScriptPractice {...of} phase="talk" />, report: of => <ScriptPractice {...of} phase="report" />, ask: of => <ScriptPractice {...of} phase="ask" />, recordings: of => <ScriptPractice {...of} phase="recordings" />, discuss: of => <ScriptPractice {...of} phase="discuss" />, aloud: of => <ScriptPractice {...of} phase="aloud" />,
  finish: of => <OnHeard {...of} phase="finish" />, dialogues: of => <OnHeard {...of} phase="dialogues" />, notes: of => <OnHeard {...of} phase="notes" />, debate: of => <OnHeard {...of} phase="debate" />,
  enquiry: of => <OnHeard {...of} phase="enquiry" />, briefing: of => <OnHeard {...of} phase="briefing" />, tutorial: of => <OnHeard {...of} phase="tutorial" />, lecture: of => <OnHeard {...of} phase="lecture" />,
  clips: of => <OnHeard {...of} phase="clips" />, exchange: of => <OnHeard {...of} phase="exchange" />, account: of => <OnHeard {...of} phase="account" />,
  words: of => <OnPaper {...of} of="words" />, missing: of => <OnPaper {...of} of="missing" />, reading: of => <OnPaper {...of} of="reading" />, texts: of => <OnPaper {...of} of="texts" />, everyday: of => <OnPaper {...of} of="everyday" />, workplace: of => <OnPaper {...of} of="workplace" />, article: of => <OnPaper {...of} of="article" />, factual: of => <OnPaper {...of} of="factual" />, research: of => <OnPaper {...of} of="research" />, argued: of => <OnPaper {...of} of="argued" />, several: of => <OnPaper {...of} of="several" />, inform: of => <OnPaper {...of} of="inform" />, extended: of => <OnPaper {...of} of="extended" />, chart: of => <OnPaper {...of} of="chart" />, sources: of => <OnPaper {...of} of="sources" />, writing: of => <OnPaper {...of} of="writing" /> };

/** The mock exam, and the general practice, whose addresses are looked up in the lists of the content. */
function generalPage(a: string, b: string, exam: Exam | null): { title: string; view: () => ComponentChildren } | null {
  if (a === 'quiet' && !b) return { title: QUIET.name, view: () => <QuietPage /> };
  if (a === 'mix' && !b) return { title: MIXED.name, view: () => <MixPage /> };
  if (a === 'review' && !b) return { title: 'Review', view: () => <GeneralReview /> };
  const text = a === 'quick' && exam?.bank && writtenIn(exam).find(k => k === b); if (text) return { title: KINDS[text].name, view: () => <OnText key={text} exam={exam} of={text} /> };
  const say = a === 'quick' && exam?.bank && spokenIn(exam).find(k => k === b || (b === 'speaking' && inMix(k) && hasSaidMix(exam))); if (say) return { title: b === 'speaking' ? SAID_MIX.name : KINDS[say].name, view: () => <OnSpeaking key={b} exam={exam} of={b === 'speaking' ? 'speaking' : say} /> };
  if (a === 'quick' && exam?.bank) { const here = offeredIn(exam), kind = here.find(k => k === b), [of, title]: [Kind | Filter, string] = kind ? [kind, KINDS[kind].name] : b === 'listening' ? ['sound', HEARD_MIX.name] : b === 'both' ? ['no-speaking', BOTH_MIX.name] : ['no-sound', QUICK.name]; return (b ? !kind && !(of !== 'no-sound' && here.some(k => KINDS[k].needs.sound)) : !here.some(k => !KINDS[k].needs.sound)) ? null : { title, view: () => <OnItems exam={exam} of={of} /> }; }
  if (a === 'mock' && exam?.bank && exam.course) { const of: Mock | undefined = isWhole(exam) ? 'all' : b ? frontOf(exam).sections.find(x => x.id === b)?.id : 'all'; return of && isTimed(exam, of) ? { title: mockNameOf(exam, of), view: () => <OnTest key={of} exam={exam} of={of} /> } : null; }
  if (a === 'mock' && !b && exam && !exam.bank) return { title: mockName(exam), view: () => <MockExam exam={exam} /> };
  const own = a === 'paper' && exam && sittingsOf(exam).find(x => mockOf(exam, x).path === [a, b].filter(Boolean).join('/')); if (own) return { title: mockOf(exam, own).name, view: () => <OnPaper exam={exam} of={own} /> };
  if (a === 'listen' && !b && exam?.heard) return { title: mockName(exam, 'heard'), view: () => <OnSitting exam={exam} /> };
  if (a === 'whole' && !b && exam && legsOf(exam).length) return { title: WHOLE, view: () => <OnWhole exam={exam} /> };
  if (a === 'listen-mix' && !b && exam?.heard && !inStretches(exam.heard)) return { title: MIX.name, view: () => <OnMix exam={exam} /> };
  if (!isGeneral(a)) return null;
  if (!b) return { title: GENERAL[a].name, view: () => <GeneralPage kind={a} /> };
  const topic = topicOf(a, b);
  return topic && { title: topic.name, view: () => <GeneralTopic topic={topic} /> };
}

/** An old link, or one for another exam: this exam does not have the part. */
const NoPart = ({ exam, phase }: { exam: Exam; phase: Phase }) => <><Title>{nameOf(exam, phase)}</Title><section class="card"><p>{offered(exam.id).name} does not have this part.{!exam.bank && ` Its parts are: ${partsHere(exam).map(p => nameOf(exam, p.phase)).join(', ')}.`}</p><p class="row"><a class="btn main" href="#/practise">Practise</a></p></section></>;

/** Parts that only the listening of Skills for English has, or the reading of one of the LanguageCert SELT exams for several levels has, or that of IELTS or Skills for English. In a build without it, their addresses lead nowhere. */
const LATER: readonly string[] = [...(has('languagecert-general', 'reading') || has('languagecert-academic', 'reading') ? [] : ['words', 'missing']), ...(has('ielts-ukvi', 'reading') ? [] : SECTIONS), ...(academicIn('ielts-ukvi').includes('reading') ? [] : STUDIES), ...(['skills-b1', 'skills-b2'].some(id => has(id, 'reading')) ? [] : TIERS), ...(['skills-b1', 'skills-b2'].some(id => has(id, 'listening')) ? [] : TWICE), ...(academicIn('ielts-ukvi').includes('writing') ? [] : ['chart'])];
/** What lies at an address: its title, and the whole page. `now` is the content of the chosen exam, and `exam` that of the exam with which the page was opened. */
export function place([page = '', a = '', b = '']: string[], key: string, id: ExamId | null, now: Exam | null | undefined, exam: Exam | null): { title: string; view: ComponentChildren } {
  const phase = page === 'practise' && PHASES.includes(a as Phase) && !LATER.includes(a) ? (a as Phase) : null, tabs = page === 'credits', found = Object.hasOwn(PAGES, page) && (!a || (phase && !b) || (page === 'practise' && OWN.includes(b ? `${a}/${b}` : a)) || tabs) ? PAGES[page]! : null;
  const own = page === 'practise' ? generalPage(a, b, exam) : null, has = phase && exam ? phasesOf(exam).includes(phase) : null, P = found && phase && has ? PRACTICE[phase] : null;
  return {
    title: own ? own.title : found && phase ? nameOf(exam, phase) : found?.title ?? 'Page not found',
    view: own ? <Fragment key={key}>{own.view()}</Fragment> : P ? <P key={key} exam={exam!} /> : <Frame key={key} page={found ? page : 'nothing'} scene={!found ? <Doorstep /> : SCENE[page]?.()}>{found ? (exam && phase && !has ? <NoPart exam={exam} phase={phase} /> : now === undefined ? <p role="status">Loading the exercises…</p> : found.view({ id, exam: now })) : <><Title>Page not found</Title><p class="row"><a class="btn main" href="#/home">Go to the home page</a></p></>}</Frame>,
  };
}
