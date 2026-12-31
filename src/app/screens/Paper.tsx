import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { inWords, minutes } from '../lib/clock.ts';
import { offered } from '../lib/exams.ts';
import { uses } from '../lib/next.ts';
import { FEW_WORDS, answered, chosenFor, isDone, noWork, practiceOn, scoreOf, sheetOf, wordCount, type Sheet as OnDesk, type Work } from '../lib/paper.ts';
import { inLetters, lostIn, mockOf, nameAnd, nameOf, shortOf, skillOf, timeOf } from '../lib/phases.ts';
import { go, useGuard, useUnload } from '../lib/router.ts';
import { addPractice, keyOf, mark } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { asMinutes, isRead, sittingsOf, type Exam, type PaperPhase, type Sitting, type WritingTask } from '../lib/types.ts';
import type { Leg } from '../lib/whole.ts';
import { stayAwake } from '../lib/wake.ts';
import { Dialog, Icon, Out, Title, plural, upper } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { GoOn, Onward } from '../ui/Onward.tsx';
import { Figures } from '../ui/Figures.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { ABOUT } from './abouts.tsx';
import { LeaveQuestion, type Way } from './MockTalk.tsx';
import { Choice } from './Practice.tsx';
import { Checks } from './Review.tsx';
import { Mine, Pad, Prompt, Results, Sheet, Texts, WritingModel } from './Sheets.tsx';

/** Reading and writing: no examiner and no microphone. What the learner answers and writes stays in the memory of this page. Only numbers are saved: see practiceOn. */

const GONE = 'What you wrote and answered is only on this page. If you leave it, it is gone.', GONE_READ = 'Your answers are only on this page. If you leave it, they are gone.', GONE_WROTE = 'What you write is only on this page. If you leave it, it is gone.';
/** What is lost with the page. In an exam with a sitting for each skill, that is either answers or texts. */
const goneOf = (exam: Exam, reads: boolean): string => (!exam.paper?.each ? GONE : reads ? GONE_READ : GONE_WROTE);
/** Whose advice the minutes for each part are, where the exam has one clock for all of them. */
const adviceOf = (exam: Exam, part: PaperPhase): string => ((isRead(part) ? ABOUT[exam.id]?.advice : ABOUT[exam.id]?.pen?.advice) || 'our advice');
/** Parts whose questions stand in the text itself, or need none. */
const ONE_SIDE: readonly PaperPhase[] = ['words', 'missing', 'several'];
/** Where the real test takes no more words. The app only says so. */
const stopsAt = (exam: Exam, { words: [, most] }: WritingTask) => exam.computer && most && <p class="soft">The real test lets you type {most} words and no more. This app does not stop you.</p>;
const used = (w: Work) => (s: OnDesk) => w.used[s.phase] ?? 0;
/** Saves what was done, and says under which id. */
function keep(exam: Exam, sheets: readonly OnDesk[], w: Work): Partial<Record<PaperPhase, string>> {
  const ids: Partial<Record<PaperPhase, string>> = {};
  const now = Date.now(); // a moment for each part, so that a list by time keeps the order of the exam
  for (const [i, s] of sheets.entries()) { const p = practiceOn(s, w, now - sheets.length + 1 + i); if (p) { store.update(x => addPractice(x, exam.id, p)); ids[s.phase] = p.id; } }
  return ids;
}

/**
 * The desk: texts on one side, questions or a sheet to write on at the other. A phone shows one side at a time.
 * The clock is the real time and goes on when the page is hidden, because somebody may write on paper with the screen off. `limit`: the exam ends there by itself. In an exercise, the time is only advice.
 */
function Desk({ exam, sheets, solo, title = '', way, onDone }: { exam: Exam; sheets: readonly OnDesk[]; solo: boolean; title?: string; way: Way; onDone: (w: Work, early: boolean) => void }) {
  const [work, setWork] = useState<Work>(noWork), [at, setAt] = useState(0), [side, setSide] = useState<'texts' | 'sheet'>('texts'), [now, setNow] = useState(Date.now), [asks, setAsks] = useState<'leave' | 'hand' | null>(null);
  const start = useRef(now), last = useRef(now), spent = useRef<Work['used']>({}), latest = useRef(work), over = useRef(false), root = useRef<HTMLDivElement>(null), places = useRef<Record<string, number>>({});
  latest.current = work;
  const sheet = sheets[at]!, { phase, paper, task, texts } = sheet, limit = sheets.reduce((n, s) => n + s.minutes, 0) * 60_000, left = limit - (now - start.current), key = `${at} ${side}`;
  /** Counts the time up to now for the part that lies open. */
  const book = () => { const t = Date.now(); spent.current = { ...spent.current, [phase]: (spent.current[phase] ?? 0) + Math.max(0, t - last.current) }; last.current = t; };
  const finish = (early: boolean) => { if (over.current) return; over.current = true; book(); onDone({ ...latest.current, used: spent.current }, early); };
  useEffect(() => stayAwake(), []);
  useEffect(() => {
    const tick = () => { const t = Date.now(); setNow(t); if (!solo && t - start.current >= limit) finish(false); }, timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [at]);
  // Each side of each part keeps its place while the other one is shown.
  const body = () => root.current?.closest('.session-body') ?? null, hold = () => { places.current[key] = body()?.scrollTop ?? 0; };
  useLayoutEffect(() => { body()?.scrollTo(0, places.current[key] ?? 0); }, [key]);
  const turn = (to: 'texts' | 'sheet') => { hold(); setSide(to); };
  const open = (i: number) => { if (i === at) return; hold(); book(); setAt(i); setSide(sheets[i]!.texts.length || sheets[i]!.task?.figures ? 'texts' : 'sheet'); };
  const answer = (id: string, value: string) => setWork(w => ({ ...w, answers: { ...w.answers, [id]: value } }));
  const missing = sheets.flatMap(s => (s.paper ? ((n, of) => (n < of ? [`${nameAnd(exam, s.phase, ':')} ${plural(of - n, 'question')} without an answer`] : []))(answered(s.paper, work.answers), scoreOf(s.paper, {})[1]) : isDone(s, work) ? [] : [`${nameOf(exam, s.phase)}: ${hasWords(s, work) ? FEW : 'no text yet'}`]));
  const hand = () => (missing.length || !solo ? setAsks('hand') : finish(false)), stay = () => { setAsks(null); way.stay(); };
  const reads = !!exam.paper?.each && sheets.every(s => s.paper), gone = goneOf(exam, reads), asked = paper ? scoreOf(paper, {})[1] : 0, shows = task?.figures, both = !!shows || (texts.length > 0 && !ONE_SIDE.includes(phase)), final = solo ? (paper ? 'Check my answers' : 'I have finished writing') : 'Hand in';
  return (
    <Session title={solo ? nameOf(exam, phase) : title} onLeave={() => setAsks('leave')} scrollKey="desk"
      aside={<p class={`timer ${left <= 300_000 ? 'low' : ''}`} role="timer" aria-label={left > 0 ? `Time left: ${inWords(Math.ceil(left / 60_000) * 60)}` : 'The time is up'}><span>{minutes(Math.abs(left))}</span> {left > 0 ? 'left' : 'over'}</p>}
      actions={solo || at === sheets.length - 1 ? <button type="button" class="btn main" onClick={hand}>{final}</button> : <><button type="button" class="btn main" onClick={() => open(at + 1)}><span class="short">Go to part {at + 2}</span></button><button type="button" class="btn quiet" onClick={hand}>Hand in</button></>}>
      <div ref={root} class={`desk ${both ? 'both' : phase === 'missing' ? 'gapped' : phase === 'several' ? 'paired' : ''}`}>
        {!solo && <nav class="seg parts-nav" aria-label="Parts">{sheets.map((s, i) => <button key={s.phase} type="button" aria-pressed={i === at} aria-label={`Part ${i + 1}: ${isDone(s, work) ? `${nameAnd(exam, s.phase, ',')} begun` : nameOf(exam, s.phase)}`} onClick={() => open(i)}>{i + 1}{isDone(s, work) && <Icon name="tick" size={18} />}</button>)}</nav>}
        <Title key={at} sub={solo ? (left > 0 ? null : `The ${asMinutes(sheet.minutes)} minutes are over. Go on if you like: ${exam.paper?.each ? `this time is only ${adviceOf(exam, phase)}` : 'in the exam, this time is only advice'}.`) : `Part ${at + 1} of ${sheets.length}. Advice: ${asMinutes(sheet.minutes)} minutes. Used here: ${Math.floor((used({ ...work, used: spent.current })(sheet) + Math.max(0, now - last.current)) / 60_000)}.`}>{nameOf(exam, phase)}</Title>
        {both && <div class="seg sides" role="group" aria-label="What to show"><button type="button" aria-pressed={side === 'texts'} onClick={() => turn('texts')}>{shows ? 'Task' : texts.length > 1 ? 'Texts' : 'Text'}</button><button type="button" aria-pressed={side === 'sheet'} onClick={() => turn('sheet')}>{paper ? 'Questions' : 'Write'}{paper && <small> {answered(paper, work.answers)} of {asked}</small>}</button></div>}
        <div class="panes" key={`p${at}`}>
          {both && <div class={`pane ${side === 'texts' ? '' : 'off'}`} role="region" aria-label={shows ? 'Task' : texts.length > 1 ? 'Texts' : 'Text'} tabIndex={0}>{shows ? <><Prompt task={task} /><Figures of={shows} /></> : <>{task && <div class="narrow"><Prompt task={task} /></div>}<Texts of={texts} numbered={phase === 'reading'} /></>}</div>}
          <div class={`pane ${side === 'sheet' || !both ? '' : 'off'}`} role="region" aria-label={paper ? 'Questions' : 'Write'} tabIndex={both ? 0 : undefined}>
            {paper && <Sheet paper={paper} answers={work.answers} onAnswer={answer} pairs={phase === 'several'} />}
            {task && <>{!shows && <Prompt task={task} />}<Pad task={task} computer={!!exam.paper?.each} more={stopsAt(exam, task)} text={work.written[task.id] ?? ''} hand={!!work.hand[task.id]} onText={t => setWork(w => ({ ...w, written: { ...w.written, [task.id]: t } }))} onHand={on => setWork(w => ({ ...w, hand: { ...w.hand, [task.id]: on } }))} />
              {solo && <section class="card"><details><summary>What a good text has</summary><ul class="bullets">{task.checklist.map(c => <li key={c}>{c}</li>)}</ul></details></section>}</>}
          </div>
        </div>
        <p class="sr" role="status">{left <= 0 ? 'The time is up.' : left <= 300_000 ? 'Five minutes left.' : ''}</p>
      </div>
      {asks === 'hand' && <Dialog title={solo ? `${final}?` : 'Hand in your work?'} onClose={stay}>{missing.length ? <ul class="bullets">{missing.map(m => <li key={m}>{m}</li>)}</ul> : <p>You have done something in every part.</p>}{!solo && <p>After that you cannot change anything. There are {inWords(Math.max(0, Math.ceil(left / 60_000)) * 60)} left.</p>}
        <p class="row"><button type="button" class="btn main" onClick={stay}>Go on working</button><button type="button" class="btn" onClick={() => finish(!solo)}>{final}</button></p></Dialog>}
      {(asks === 'leave' || way.asked) && asks !== 'hand' && <Dialog title={solo ? 'Leave this practice?' : 'Leave the exam?'} onClose={stay}><p>{gone} {reads ? 'They are' : 'It is'} not counted.{!solo && ' If you hand it in first, you can look back at it.'} The clock goes on.</p>
        <p class="row"><button type="button" class="btn main" onClick={stay}>Stay</button><button type="button" class="btn" onClick={way.leave}>Leave</button></p></Dialog>}
    </Session>
  );
}

const NO_GRADE = 'The app does not mark your text. It counts the words and nothing else. Only you, or a person who reads it, can say how good it is.';
interface Look { ticks: string[]; open: boolean }
/** One part afterwards. Reading is marked. For writing there is a list to check it with, and then a model answer. */
function PartBack({ exam, sheet: s, work, look, onLook, practice }: { exam: Exam; sheet: OnDesk; work: Work; look: Look; onLook: (l: Look) => void; practice?: string }) {
  const compare = useRef<HTMLHeadingElement>(null), before = useRef(look.open);
  useEffect(() => { if (look.open && !before.current) { compare.current?.scrollIntoView({ block: 'start' }); compare.current?.focus({ preventScroll: true }); } before.current = look.open; }, [look.open]);
  if (s.paper) return <Results paper={s.paper} answers={work.answers} numbered={s.phase === 'reading'} pairs={s.phase === 'several'} />;
  const task = s.task!;
  return <><Prompt task={task} />{task.figures && <Figures of={task.figures} />}
    <section class="card"><h2>1. Read your text again</h2><Mine task={task} text={work.written[task.id] ?? ''} hand={!!work.hand[task.id]} /></section>
    <section class="card"><h2>2. Check yourself</h2><p>{NO_GRADE}</p><p>Tick what is true for your text.</p><Checks list={task.checklist} ticks={look.ticks} disabled={look.open} onChange={ticks => { onLook({ ...look, ticks }); note(exam, practice, s.phase, ticks, []); }} /></section>
    {look.open && <section class="card"><h2 ref={compare} tabIndex={-1}>3. Compare</h2><WritingModel task={task} />{s.texts.length > 0 && <details><summary>Read the texts again</summary><Texts of={s.texts} /></details>}</section>}</>;
}
/** Ticks are saved as they are made. What was left out is saved only when the whole list is done. */
const note = (exam: Exam, id: string | undefined, phase: PaperPhase, ticked: readonly string[], missed: readonly string[]) => { if (id) store.update(s => mark(s, exam.id, id, ticked.map(c => keyOf(phase, c)), missed.map(c => keyOf(phase, c)))); };
const Compare = ({ onSave, onSkip }: { onSave: () => void; onSkip: () => void }) => <><button type="button" class="btn main" onClick={onSave}>Save and see a model answer</button><button type="button" class="btn quiet" onClick={onSkip}>Skip the checklist</button></>;
/** How a part went, in figures. */
function figures(s: OnDesk, w: Work): string {
  if (s.paper) { const [right, of] = scoreOf(s.paper, w.answers); return `${right} of ${of} right.`; }
  return w.hand[s.task!.id] ? 'Written by hand.' : `${plural(wordCount(w.written[s.task!.id] ?? ''), 'word')}.`;
}
/** Some words, though perhaps too few to count: see isDone. */
const hasWords = (s: OnDesk, w: Work) => !!s.task && wordCount(w.written[s.task.id] ?? '') > 0, FEW = `fewer than ${FEW_WORDS} words`;
const took = (s: OnDesk, w: Work) => `It took ${inWords(Math.max(1, Math.round(used(w)(s) / 1000)))}.`;
/** What the app cannot know. The real result is a score, or a pass or a fail. */
const unknown = (exam: Exam) => (exam.computer ? 'if you would pass' : 'your score or your level');
/** What the provider says about right answers and scores. */
const scoresOf = (exam: Exam) => (exam.everyday ? 'IELTS publishes only average marks, and none for a score of 5.5.' : exam.computer ? `${offered(exam.id).provider} does not say how many right answers you need to pass.` : `${offered(exam.id).provider} does not say how many right answers give a score of 60.`);
const noPass = (exam: Exam) => exam.paper?.each ? `${scoresOf(exam)} So this app cannot tell you ${unknown(exam)}. All texts and questions are written for this app. No teacher has checked them.` : `This is not a grade. The app does not know if you would pass, because ${offered(exam.id).provider} does not publish how it weights the marks.`;

const STEPS: Record<Exclude<PaperPhase, 'missing'>, string[]> = {
  words: ['Read six sentences. In each one, find another word for the marked one.', 'Read a short text, and choose a word for each of its five gaps.', 'Then the app shows which answers are right, and why.'],
  reading: ['Read the text. Its five paragraphs have numbers.', 'Give each paragraph a title, find the five true statements, and complete five sentences with words from the text.', 'Then the app shows which answers are right, and why.'],
  texts: ['Read four short texts about one subject. One of them is a picture with figures.', 'Say which text a statement is about, find the five true statements, and complete the notes with words from the texts.', 'Then the app shows which answers are right, and why.'],
  everyday: ['Read two or three short texts, such as notices and advertisements.', 'Answer fourteen questions about them.', 'Then the app shows which answers are right, and why.'],
  workplace: ['Read two texts that people need at work.', 'Answer thirteen questions about them.', 'Then the app shows which answers are right, and why.'],
  article: ['Read one long text about something of general interest.', 'Answer thirteen questions about it.', 'Then the app shows which answers are right, and why.'],
  factual: ['Read one long text that describes something or tells how it works.', 'Answer thirteen questions about it. For some, you type words from the text.', 'Then the app shows which answers are right, and why.'],
  research: ['Read one long text about what several people have found.', 'Answer thirteen questions about it. For some, you choose a letter from a list.', 'Then the app shows which answers are right, and why.'],
  argued: ['Read one long text in which the writer argues for an opinion.', 'Answer fourteen questions about it. For some, you say if the writer would agree.', 'Then the app shows which answers are right, and why.'],
  several: ['Read five short texts. Each has two questions beside it, or below it on a phone.', 'Choose one of three answers for each question.', 'Then the app shows which answers are right, and why.'],
  inform: ['Read one text that people need in daily life.', 'Answer ten questions about it. For some, you type words from the text.', 'Then the app shows which answers are right, and why.'],
  extended: ['Read one longer text. Its seven paragraphs have letters.', 'Answer ten questions about it. For some, you say which paragraph something is in.', 'Then the app shows which answers are right, and why.'],
  sources: ['Read four short texts and the task.', 'Write your own text with ideas from them. Use your own words, and nothing that is not in the texts.', 'Then check your text with a list, and compare it with a model answer.'],
  chart: ['Look at the graph, the table or the process. What is the most important information?', 'Write your report in whole sentences. Begin with the whole picture, and then give the details that matter. Do not give your opinion or reasons.', 'Then check your text with a list, and compare it with a model answer.'],
  writing: ['Read the task, and make a short plan.', 'Write your text. Leave a few minutes to read it again.', 'Then check your text with a list, and compare it with a model answer.'],
};
/** The same parts, where the exam has other questions about them. */
const EACH: Partial<Record<PaperPhase, string[]>> = {
  sources: ['Read the task and the short text that goes with it.', 'Write your own text about it, for the reader that the task names. Write about all three points.', 'Then check your text with a list, and compare it with a model answer.'],
  texts: ['Read four short texts about the same subject.', 'Answer seven questions, each with the letter of a text. You can use a text more than once.', 'Then the app shows which answers are right, and why.'],
};
/** And where part 1 is a letter with no short text, and part 2 an essay. */
const LETTER = ['Read the task. Think about who will read your letter, and how well you know that person.', 'Write your letter in whole sentences, with no notes and no lists. Write about all three points.', 'Then check your text with a list, and compare it with a model answer.'];
const ESSAY = ['Read the task, and make a short plan.', 'Write your essay in whole sentences, with no notes and no lists. Give reasons and examples.', 'Then check your text with a list, and compare it with a model answer.'];
/** The same, where part 1 is an email or a post, and the essay has points to write about. */
const MESSAGE = ['Read the task. Think about who will read your text, and how well you know them.', 'Write your text with a beginning and an end that fit. Write about all three points, in any order.', LETTER[2]!];
const POINTS = ['Read the statement and the three points, and make a short plan.', 'Write an introduction, a main part and an end. Write about all three points, in any order, with reasons and examples.', LETTER[2]!];
/** And where part 1 is a report about a figure. */
const REPORT = ['Look at the figure, and read the task. What is the most important information?', 'Write your report in whole sentences, for the reader that the task names. Write about every point that the task gives.', 'Then check your text with a list, and compare it with a model answer.'];
/** What the content of the exam decides: how many sentences there are to choose from, and how many answers. */
const MARKED = 'Then the app shows which answers are right, and why.';
const missingIn = (e: Exam) => { const { of, over } = lostIn(e); return ['Read the text. Six sentences are missing.', `Choose from ${inLetters(of)} sentences. ${over > 1 ? `${upper(inLetters(over))} of them fit` : 'One of them fits'} nowhere.`, MARKED]; };
const readingIn = (e: Exam) => { const q = e.reading?.papers[0]?.questions[0]; return ['Read the text. Its paragraphs have numbers.', `Answer six questions. Choose one of ${inLetters(q?.type === 'choose' ? q.items[0]!.options.length : 0)} answers for each.`, MARKED]; };
const stepsOf = (exam: Exam, phase: PaperPhase, task?: WritingTask): string[] => (phase === 'missing' ? missingIn(exam) : !exam.paper?.each ? STEPS[phase] : phase === 'reading' ? readingIn(exam) : phase === 'sources' && task?.figures ? REPORT : task?.genre === 'letter' ? LETTER : task?.genre === 'essay' ? (task.cover ? POINTS : ESSAY) : phase === 'sources' && task && !task.given ? MESSAGE : EACH[phase] ?? STEPS[phase]);
/** One part on its own. */
export function PaperPractice({ exam, phase }: { exam: Exam; phase: PaperPhase }) {
  const s = useStore(), draw = () => chosenFor(exam, id => uses(store.state, exam, id))[phase], [pick, setPick] = useState('any'), [any, setAny] = useState(draw), sheet = sheetOf(exam, phase, pick === 'any' ? any : pick);
  const [stage, setStage] = useState<{ work: Work; practice?: string } | 'setup' | 'desk'>('setup'), [look, setLook] = useState<Look>({ ticks: [], open: false });
  const back = typeof stage === 'object' ? stage : null, wrote = !!back && Object.values(back.work.written).some(t => t.trim()), risk = stage === 'desk' || wrote, way = useGuard(risk, 'practise');
  useUnload(risk);
  if (!sheet) return null;
  const { paper, task } = sheet, options = paper ? exam[phase as 'reading']!.papers : exam[phase as 'writing']!.tasks, name = nameOf(exam, phase), exit = () => (risk ? way.exit() : go('practise'));
  const question = way.asked && <LeaveQuestion title="Leave this page?" way={way}>Your text is only on this page. If you leave it, the text is gone. You can copy it first.</LeaveQuestion>;
  if (stage === 'desk') return <Desk exam={exam} sheets={[sheet]} solo way={way} onDone={work => setStage({ work, practice: keep(exam, [sheet], work)[phase] })} />;
  const again = () => { setLook({ ticks: [], open: false }); setAny(draw()); setPick('any'); setStage('setup'); scrollTo(0, 0); };
  if (back) return <Session title={name} back="Practise" onLeave={exit} scrollKey="review" actions={task && !look.open ? <Compare onSave={() => { note(exam, back.practice, phase, look.ticks, task.checklist.filter(c => !look.ticks.includes(c))); setLook({ ...look, open: true }); }} onSkip={() => setLook({ ...look, open: true })} /> : <><button type="button" class="btn main" onClick={again}>Practise again</button><BackButton to="Practise" onClick={exit} /></>}>
    <Title sub={<>{took(sheet, back.work)} {back.practice ? '' : hasWords(sheet, back.work) ? `Your text has ${FEW}, so this is not counted.` : `There was ${paper ? 'no answer' : 'no text'}, so this is not counted.`}</>} art={<Spot part={phase} />}>{paper ? figures(sheet, back.work).slice(0, -1) : 'How did it go?'}</Title>
    {paper && <p class="soft">{noPass(exam)}</p>}
    <PartBack exam={exam} sheet={sheet} work={back.work} look={look} onLook={setLook} practice={back.practice} />
    <p class="soft">Exam format: <Guide exam={exam} writing={!!task} /></p>{question}
  </Session>;
  return (
    <Frame page="practise">
      <Title sub={<>{shortOf(exam, phase)} {upper(timeOf(exam, phase))} minutes.</>} art={<Spot part={phase} />}>{name}</Title>
      <section class="card"><h2>How it works</h2><ol class="how">{stepsOf(exam, phase, task).map(x => <li key={x}>{x}</li>)}</ol>{task && <p><b>{NO_GRADE}</b></p>}</section>
      {options.length > 1 && <section class="card"><h2>{paper ? 'What to read' : 'What to write'}</h2><Choice label="Practise with" value={pick} folded={paper ? 'Choose what to read' : 'Choose a task'} onChange={setPick} options={[{ value: 'any', name: 'Surprise me', more: 'As in the exam' }, ...options.map(x => ({ value: x.id, name: x.title, more: ['genre' in x && x.words[1] && !x.figures ? `${upper(x.genre)}.` : `${upper(x.subject)}.`, uses(s, exam, x.id) && 'Practised before.'].filter(Boolean).join(' ') }))]} /></section>}
      <section class="card start"><h2>Ready?</h2><p class="row"><button type="button" class="btn main" onClick={() => setStage('desk')}>Start</button></p>
        <p class="soft">{exam.paper?.each ? `The real test is on a computer. It has one clock for ${paper ? `all ${inLetters(sittingsOf(exam).find(x => x.skill === 'reading')?.parts.length ?? 0)} parts` : 'both texts'}, so the ${asMinutes(sheet.minutes)} minutes here are ${adviceOf(exam, phase)}.` : `In the real exam you ${paper ? 'read and answer' : 'write'} on paper.`} {goneOf(exam, !!paper)} {paper ? 'The app saves only how many answers were right.' : 'The app saves only the number of words and your checklist.'}</p></section>
    </Frame>
  );
}
const Guide = ({ exam, writing }: { exam: Exam; writing: boolean }) => { const about = ABOUT[exam.id], guide = (writing && about?.pen?.guide) || about?.guide; return <Out href={guide?.url ?? exam.source}>{guide?.name ?? `${offered(exam.id).provider}’s exam guide`}</Out>; };

/** All the parts of one sitting. The learner shares out the time, as in the real exam. `leg`: it is one skill of a whole exam, so it begins at once, and something comes after it. */
export function PaperMock({ exam, sitting: plan, leg }: { exam: Exam; sitting: Sitting; leg?: Leg }) {
  const draw = () => { const chosen = chosenFor(exam, leg?.often ?? (id => uses(store.state, exam, id))); return plan.parts.flatMap(p => sheetOf(exam, p.phase, chosen[p.phase]) ?? []); };
  const { name } = mockOf(exam, plan), reads = plan.skill === 'reading', writes = plan.skill === 'writing', gone = goneOf(exam, reads), [sheets, setSheets] = useState<OnDesk[]>(() => (leg ? draw() : [])), [stage, setStage] = useState<{ work: Work; ids: Partial<Record<PaperPhase, string>>; early: boolean } | 'before' | 'desk'>(leg ? 'desk' : 'before'), [at, setAt] = useState<number | null>(null), [looks, setLooks] = useState<Record<number, Look>>({});
  const back = typeof stage === 'object' ? stage : null, risk = stage === 'desk' || (!!back && (Object.values(back.work.written).some(t => t.trim()) || Object.keys(back.work.answers).length > 0)), way = useGuard(risk, 'practise');
  useUnload(risk);
  useEffect(() => leg?.drawn(sheets.map(s => (s.paper ?? s.task)!.id)), []);
  const question = way.asked && <LeaveQuestion title="Leave your exam?" way={way}>{gone}</LeaveQuestion>;
  if (stage === 'desk') return <Desk exam={exam} sheets={sheets} solo={false} title={upper(skillOf(plan))} way={way} onDone={(work, early) => { setStage({ work, early, ids: keep(exam, sheets, work) }); leg?.over(); }} />;
  const YOURS = 'Your exam';
  if (back && at !== null) {
    const s = sheets[at]!, look = looks[at] ?? { ticks: [], open: false }, set = (l: Look) => setLooks(x => ({ ...x, [at]: l }));
    return <Session title={nameOf(exam, s.phase)} back={YOURS} onLeave={() => setAt(null)} scrollKey={`part ${at}`} actions={s.task && !look.open ? <Compare onSave={() => { note(exam, back.ids[s.phase], s.phase, look.ticks, s.task!.checklist.filter(c => !look.ticks.includes(c))); set({ ...look, open: true }); }} onSkip={() => set({ ...look, open: true })} />
      : <>{at < sheets.length - 1 && <button type="button" class="btn main" onClick={() => setAt(at + 1)}><span class="short">Look at {nameOf(exam, sheets[at + 1]!.phase)}</span></button>}<BackButton to="your exam" main={at === sheets.length - 1} onClick={() => setAt(null)} /></>}>
      <Title key={at} sub={`${figures(s, back.work)} ${took(s, back.work)}`} art={<Spot part={s.phase} />}>{nameOf(exam, s.phase)}</Title>
      <PartBack key={at} exam={exam} sheet={s} work={back.work} look={look} onLook={set} practice={back.ids[s.phase]} />{question}
    </Session>;
  }
  if (back) {
    const marks = sheets.flatMap(s => (s.paper ? [scoreOf(s.paper, back.work.answers)] : [])), total = (i: 0 | 1) => marks.reduce((n, m) => n + m[i], 0);
    return <Session title={YOURS} {...!leg && { back: 'Practise' }} onLeave={way.exit} scrollKey="all" actions={leg ? <GoOn leg={leg} /> : <><button type="button" class="btn main" onClick={() => setAt(0)}><span class="short">Look at {nameOf(exam, sheets[0]!.phase)}</span></button><BackButton to="Practise" onClick={way.exit} /></>}>
      <Title sub={back.early ? 'You handed in your work. Take your time to look back.' : 'The time is up, and your work was handed in. Take your time to look back.'} art={<Spot part="mock" />}>{reads ? `${total(0)} of ${total(1)} right` : YOURS}</Title>
      {leg && <Onward leg={leg} />}
      {reads && <section class="card"><h2>What this says</h2><p>{noPass(exam)}</p></section>}
      <section class="card"><h2>Part by part</h2><ul class="topics">{sheets.map((s, i) => <li key={s.phase}><button type="button" onClick={() => setAt(i)}><span><b>{i + 1}. {nameOf(exam, s.phase)}</b><span>{figures(s, back.work)} {took(s, back.work)}</span><small>{back.ids[s.phase] ? '' : hasWords(s, back.work) ? `Your text has ${FEW}, so this part is not counted.` : 'Nothing was done here, so this part is not counted.'}{looks[i]?.open && <><Icon name="tick" size={18} /> Looked at</>}</small></span><Icon name="next" /></button></li>)}</ul></section>
      {!reads && <>{!writes && <section class="card"><h2>Reading: {total(0)} of {total(1)} right</h2><p>{noPass(exam)}</p></section>}
      <section class="card"><h2>Writing: no mark</h2><p>{NO_GRADE}</p><p>Open each text, check it with the list, and compare it with a model answer. If you can, show it to a teacher.</p></section></>}
      <section class="card"><h2>How the real exam is marked</h2>{writes && ABOUT[exam.id]?.pen ? <><p>{ABOUT[exam.id]!.pen!.text}</p><ul class="bullets">{ABOUT[exam.id]!.pen!.looks.map(l => <li key={l}>{l}</li>)}</ul><p>{ABOUT[exam.id]!.pen!.scale} This app cannot tell you {unknown(exam)}.</p></> : <p>{ABOUT[exam.id]?.marks}</p>}<p><Guide exam={exam} writing={writes} /></p></section>
      <p class="soft">{gone}</p>{question}
    </Session>;
  }
  const begin = () => { setSheets(draw()); setLooks({}); setStage('desk'); };
  return (
    <Frame page="practise">
      <Title sub={<>All of the {skillOf(plan)} in one go. It takes {inWords(plan.minutes * 60)}.</>} art={<Spot part="mock" />}>{name}</Title>
      <section class="card"><h2>What will happen</h2><ol class="how">{plan.parts.map(p => <li key={p.phase}><b>{nameAnd(exam, p.phase, ',')} about {asMinutes(p.minutes)} minutes.</b> {shortOf(exam, p.phase)}</li>)}</ol>
        <p>You can do the parts in any order and go back to them. {exam.everyday && reads ? 'The real test allows that too. ' : exam.paper?.each && 'We do not know if the real test lets you do that. '}The {exam.everyday && reads && 'number of questions and the '}minutes for each part are {exam.everyday && reads ? 'our own choice' : exam.paper?.each ? adviceOf(exam, plan.parts[0]!.phase) : 'advice'}. Only the {inWords(plan.minutes * 60)} for all of it are fixed: then your work is handed in by itself.</p>
        <p>There is no pause. The clock goes on when the screen is off.</p></section>
      <section class="card"><h2>Afterwards</h2>{reads ? <p>The app shows what was right, and why. {scoresOf(exam)} So the app cannot tell you {unknown(exam)}.</p> : writes ? <p><b>{NO_GRADE}</b> You get a checklist and a model answer for each text.</p> : <p>The app marks the reading and explains each answer. <b>{NO_GRADE}</b> You get a checklist and a model answer for each text.</p>}</section>
      <section class="card"><h2>What you need</h2><ul class="bullets"><li>A quiet place, and {inWords(plan.minutes * 60)} without a break.</li>{writes ? <li>A keyboard helps. The real test is on a computer, so type here too if you can. You can also write on paper.</li> : !reads && <li>Paper and a pen. In the real exam you write by hand, so do that here too if you can. You can also type.</li>}{!writes && <li>A large screen helps: it shows the texts and the questions beside each other.{reads && ' The real test is on a computer.'}</li>}<li>Nothing else. Put lists of phrases away.</li></ul></section>
      <section class="card start"><h2>Ready?</h2><p class="row"><button type="button" class="btn main" onClick={begin}>Start the exam</button></p><p class="soft">{gone} The app saves only {reads ? 'how many answers were right, which texts you had and how long it took' : writes ? 'the number of words, which tasks you had, the time and your checklist' : 'how many answers were right, the number of words, the time and your checklist'}.</p></section>
    </Frame>
  );
}
