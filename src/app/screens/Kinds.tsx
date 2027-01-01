import type { ComponentChildren } from 'preact';
import type { Move, Script } from '../lib/script.ts';
import { NOTES, talkOf } from '../lib/script.ts';
import { inLetters, inMinutes } from '../lib/phases.ts';
import { WHO, isEasy, type Card as TopicCard, type Exam, type Heard, type Line, type Phase, type Who } from '../lib/types.ts';
import { Icon, upper } from '../ui/bits.tsx';
import { Figures } from '../ui/Figures.tsx';
import { Picture } from '../ui/Picture.tsx';
import { Board, Seen, setOf } from './Board.tsx';
import { ReadBack } from './ReadBack.tsx';
import type { Turn } from './Talk.tsx';

/** What the screen shows and says in the parts that follow a script (lib/script.ts), during an exam or an exercise and in the review after it. */
const last = (m: Move | undefined): Line | undefined => m?.lines.at(-1);
/** What to do when it is the learner's turn. */
export function turnOf(s: Script, move: Move | undefined): string {
  if (move?.then === 'tap') return 'Tap your answer';
  if (s.phase === 'question') return 'Your turn: ask a question';
  if (s.phase === 'roleplay') return s.plays!.some(p => p.starts === 'you' && p.scene.id === last(move)?.id) ? 'Your turn: you start' : 'Your turn: answer';
  if (s.phase === 'decide') return 'Your turn: say what you think';
  if (s.phase === 'talk' && move?.most) return 'Your turn: give your talk';
  if (move?.reads) return 'Your turn: read the text aloud';
  if (s.phase === 'report') return move?.most ? 'Your turn: report what you heard' : 'Your turn: say what it was about';
  if (s.chat && s.phase === 'ask') return 'Your turn: ask a question';
  if (s.phase === 'discuss' && last(move)?.id === s.chat!.prompt.id) return 'Your turn: start the talk';
  if (s.chat && last(move)?.id === s.chat.prompt.id) return 'Your turn: ask your partner';
  if (s.chat && last(move)?.by) return 'Your turn: answer, and ask something';
  return 'Your turn: answer';
}
/** After a turn, where the app needs to know what it was about. */
export const chooseOf = (s: Script) => (s.plan || s.phase === 'discuss' ? 'What did you talk about?' : 'What did you ask about?');
/** `lost`: the sound was missing, and the words are there to be read. */
export const waitOf = (s: Script, lost = false) => (lost ? { says: 'Read what was said', left: 'left to read' } : s.phase === 'listening' ? { says: 'Read the three questions', left: 'left to read' } : s.passage ? { says: 'Look at the text', left: 'left to look' } : s.surprise?.card && !s.surprise.card.explain ? { says: 'Read your card', left: 'left to read' } : { says: 'Make your notes', left: 'left for notes' });

/** The ideas. They are buttons only when the app needs to know which one the turn was about. */
const Ideas = ({ s, said, onTell }: { s: Script; said: readonly string[]; onTell: ((about: string | null) => void) | null }) => <ul class="ideas" aria-label={`The ${inLetters(s.plan!.options.length)} ideas`}>{s.plan!.options.map(x => <li key={x.name}>{onTell
  ? <button type="button" onClick={() => onTell(x.name)}><Picture name={x.picture} /><span>{x.name}{said.includes(x.line.id) && <><Icon name="tick" size={18} /><span class="sr"> (already discussed)</span></>}</span></button>
  : <div><Picture name={x.picture} /><span>{x.name}</span></div>}</li>)}</ul>;
/** What there is to plan after the choice, or what else a turn may have been about. */
const Points = ({ all, said, onTell }: { all: readonly { name: string; line: Line }[]; said: readonly string[]; onTell: ((about: string) => void) | null }) => (onTell
  ? <div class="tiles">{all.map(p => <button key={p.name} type="button" class="btn" onClick={() => onTell(p.name)}>{p.name}{said.includes(p.line.id) && <><Icon name="tick" size={18} /><span class="sr"> (already discussed)</span></>}</button>)}</div>
  : <ul class="bullets">{all.map(p => <li key={p.name}>{p.name}</li>)}</ul>);
/** What lies on the table: what to tap (`onTap` is set when it is time for that, and `picked` is what was tapped last), the picture, the ideas, the questions, a place for notes. `onTell` is set when the learner has to say what the turn was about. `subject`: whether the subject of a short talk is in writing too. A real examiner only says it, but repeats it when asked. `soon`: the examiner has not finished speaking before the time to read begins. */
export function OnTable({ s, move, said, notes, onNotes, onTell, subject, soon, picked, onTap }: { picked?: string | undefined; onTap: ((name: string) => void) | null; s: Script; subject: boolean; soon: boolean; move: Move | undefined; said: readonly string[]; notes: string; onNotes: (text: string) => void; onTell: ((about: string | null) => void) | null }) {
  if (s.sets) return <Board of={setOf(s, last(move)?.id)!} picked={picked} onTap={onTap} />;
  if (s.scene) return <Seen scene={s.scene} title={s.title!} />;
  if (s.plan) return <><Ideas s={s} said={said} onTell={onTell} />{s.plan.points && <><h2>Then plan</h2><Points all={s.plan.points} said={said} onTell={onTell} /></>}{onTell && <p class="row"><button type="button" class="btn" onClick={() => onTell(null)}>Something else</button></p>}</>;
  if (s.chat) return <>{onTell && <><Points all={s.chat.replies.map(r => ({ name: r.about, line: r.line }))} said={said} onTell={onTell} /><p class="row"><button type="button" class="btn" onClick={() => onTell(null)}>{s.chat.asks || s.phase === 'discuss' ? 'Something else' : 'Something else, or I only answered'}</button></p></>}{s.phase === 'ask' && <Jotter notes={notes} onNotes={onNotes} />}</>;
  if (s.pair) return <><section class="card notes"><h2>What is each one about?</h2><ul class="bullets">{s.pair.choices.map(c => <li key={c}>{c}</li>)}</ul></section><Jotter notes={notes} onNotes={onNotes} /></>;
  if (s.surprise?.card) return !move || move.then === 'wait' || move.most ? <><Card of={s.surprise.card} /><Jotter notes={notes} onNotes={onNotes} /></> : null; // the examiner takes both back before the two questions
  if (s.surprise?.figures) return <><Figures of={s.surprise.figures} /><Jotter notes={notes} onNotes={onNotes} /></>; // both stay to the end of the part, also while the examiner asks about them
  if (s.passage) return soon ? null : <section class="card notes passage" aria-label="The text"><p>{s.passage.text.text}</p></section>;
  if (s.recording && !said.includes(s.recording.again.id)) return null; // the first time is only for listening
  if (!s.hearing && !s.surprise && !s.recording) return null;
  const now = last(move)?.id;
  return <>{s.hearing && <section class="card notes form"><h2>The questions</h2><ol>{s.hearing.questions.map((q, i) => <li key={i} aria-current={q.ask.id === now ? 'true' : undefined}><b>{i + 1}</b><span>{q.ask.text}</span></li>)}</ol></section>}
    {s.surprise && subject && <section class="card notes subject"><h2>Your subject</h2><p>{s.surprise.prompt.text}</p></section>}
    <Jotter notes={notes} onNotes={onNotes} /></>;
}
/** What the learner gets in writing for a talk. It stays on the screen during the notes and the talk. */
export const Card = ({ of }: { of: TopicCard }) => <section class="card notes topic-card" aria-label="Your card"><p><b>{of.describe}</b></p>{of.explain && <p>You should say:</p>}<ul class="bullets">{of.points.map(p => <li key={p}>{p}</li>)}</ul>{of.explain && <p>{of.explain}</p>}</section>;
const Jotter = ({ notes, onNotes }: { notes: string; onNotes: (text: string) => void }) => <label class="field jotter"><span>Your notes</span><textarea rows={4} maxLength={2000} autocomplete="off" spellcheck={false} value={notes} onInput={e => onNotes(e.currentTarget.value)} /><small>A few words are enough. They are not saved. You can also use paper.</small></label>;

const NTH = ['First', 'Second'];
/** The answers, to compare with before the checklist. `turns`: what was said and recorded. */
export const Answers = ({ s, exam, turns }: { s: Script; exam: Exam; turns: readonly Turn[] }) => (s.passage ? <ReadBack exam={exam} passage={s.passage} turns={turns} /> : s.pair ? <>{s.pair.recordings.map((r, i) => <div key={i}><h3>{NTH[i]} recording</h3><dl class="phrases"><div><dt>What is it about?</dt><dd>{r.answer}</dd></div>{r.questions.map(q => <div key={q.ask.id}><dt>{q.ask.text}</dt><dd>{q.answer}</dd></div>)}</dl></div>)}</> : s.hearing ? <><h3>The answers</h3><dl class="phrases">{s.hearing.questions.map(q => <div key={q.ask.id}><dt>{q.ask.text}</dt><dd>{q.answer}</dd></div>)}</dl></> : s.recording ? <Report r={s.recording} /> : null);
/** What there was to hear. Nobody can say in one minute all of it, so this is not a list of right answers. */
const Report = ({ r }: { r: Heard }) => <><h3>What it was about</h3><p>{r.gist}</p>{r.points.map(g => <div key={g.heading}><h3>{g.heading}</h3><ul class="bullets">{g.items.map(i => <li key={i.point}>{i.point}</li>)}</ul></div>)}<p class="soft">Compare your report with these points. A good report has most of them, in your own words. It does not need all.</p></>;
const Said = ({ who, children }: { who: Who | 'computer'; children: ComponentChildren }) => <p class={`sayline ${who === 'computer' ? 'examiner' : who}`}><b>{WHO[who]}:</b> {children}</p>;
/** What good answers can look like, for what was reached. */
export function ScriptModel({ s, said, who = 'examiner' }: { s: Script; said: readonly string[]; who?: 'examiner' | 'computer' }) {
  if (s.chat) return <div class="model"><h3>{s.chat.title}</h3><Said who="examiner">{s.chat.prompt.text}</Said>{s.chat.model.map((t, i) => <Said key={i} who={t.who}>{t.text}</Said>)}</div>;
  if (s.questions) return <>{s.scene && <Seen scene={s.scene} title={s.title!} />}{s.questions.filter((q, i, all) => said.includes(q.ask.id) || (i === 0 && !all.some(o => said.includes(o.ask.id)))).map(q => <div key={q.id} class="model"><Said who={who}>{q.ask.text}</Said><Said who="you">{q.model}</Said></div>)}</>;
  if (s.passage) return <div class="model"><h3>{s.passage.title}</h3><div><Said who="examiner">{s.main?.text}</Said><Said who="you">{s.passage.main}</Said></div>{s.passage.asks.map(q => <div key={q.ask.id}><Said who="examiner">{q.ask.text}</Said><Said who="you">{q.model}</Said></div>)}</div>;
  if (s.plays) return <>{s.plays.filter(p => said.includes(p.scene.id)).map(p => <div key={p.id} class="model"><h3>{p.title}</h3><p class="soft">You talk to {p.with}. {p.task}</p><Said who="examiner">{p.scene.text}</Said><Said who="you">{p.model[0]}</Said><Said who="examiner">{p.reply.text}</Said><Said who="you">{p.model[1]}</Said></div>)}</>;
  if (s.plan) return <div class="model"><h3>{s.plan.title}</h3><Said who="examiner">{s.plan.prompt.text}</Said>{s.plan.model.map((t, i) => <Said key={i} who={t.who}>{t.text}</Said>)}</div>;
  if (s.hearing) return <div class="model"><h3>{s.hearing.title}</h3><p>Here is where the text gives each answer.</p><dl class="phrases">{s.hearing.questions.map(q => <div key={q.ask.id}><dt>{q.ask.text}</dt><dd>“{q.quote}”</dd></div>)}</dl></div>;
  if (s.pair) return <div class="model"><h3>{s.pair.title}</h3><p>Here is where the recordings give each answer.</p>{s.pair.recordings.map((r, i) => <div key={i}><h4>{NTH[i]} recording</h4><dl class="phrases">{r.questions.map(q => <div key={q.ask.id}><dt>{q.ask.text}</dt><dd>“{q.quote}”</dd></div>)}</dl></div>)}</div>;
  if (s.recording) return <div class="model"><h3>{s.recording.title}</h3><p class="sayline examiner"><b>Examiner:</b> {s.recording.again.text}</p><p class="sayline you"><b>You:</b> {s.recording.model}</p><details><summary>Where the recording says it</summary><dl class="phrases">{s.recording.points.flatMap(g => g.items).map(i => <div key={i.point}><dt>{i.point}</dt><dd>“{i.proof}”</dd></div>)}</dl></details></div>;
  if (s.surprise) return <div class="model"><h3>{s.surprise.title}</h3>{s.surprise.card && <Card of={s.surprise.card} />}{s.surprise.figures && <Figures of={s.surprise.figures} />}<h4>Notes</h4><ul class="bullets">{s.surprise.model.notes.map(n => <li key={n}>{n}</li>)}</ul><h4>A talk from these notes</h4><p>{s.surprise.model.text}</p></div>;
  return null;
}

/** How it works where a computer asks, and each answer has a time of its own. */
const OWN_TIME: Record<'personal' | 'talk', (e: Exam) => string[]> = {
  personal: ({ personal }) => { const { openingSecs = 0, every: { secs = [] } = {} } = personal!, most = Math.max(...secs); return [`The computer asks ${inLetters(personal!.opening.length)} questions about you, such as your name. You have ${openingSecs} seconds for each. You can invent these answers.`, `Then you get ${inLetters(personal!.subjects)} subjects, with ${inLetters(secs.length)} questions each. You have ${secs[0]} seconds for an answer, and ${most} for the last one.`, 'You hear each question once, and then a beep. Speak after the beep. The question is not written down, but here you can listen again.', 'The computer goes on when your time is up, or when you say that you have finished.']; },
  talk: ({ talk }) => [`You get a role card with a title and ${inLetters(talk!.topics[0]?.card?.points.length ?? 0)} points. It stays on the screen while you talk.`, `You have ${inMinutes(talk!.prepare ?? NOTES)} to read it and to make notes, on paper or on the screen.`, `After the beep, talk for up to ${inMinutes(talk!.most ?? 0)}. Say something about each point, in any order. Then your time is up.`],
};

/** The words of an exam for beginners are in KINDS too, where the same kind is in a harder exam. */
const EASY_YOU = ['The examiner asks short questions. First: what is your name?', 'Say your answer. A few words are enough. A short sentence is better.', 'You did not hear the question? You can listen again. In the exam you say: “Can you repeat that, please?”'];
type Kind = 'show' | 'look' | 'question' | 'personal' | 'roleplay' | 'decide' | 'listening' | 'talk' | 'report' | 'ask' | 'recordings' | 'discuss' | 'aloud';
export const isKind = (p: Phase): p is Kind => Object.hasOwn(KINDS, p);
/** For the page before an exercise: how it works, and what there is to choose from. */
export const KINDS: Record<Kind, { steps: (e: Exam) => string[]; any: (e: Exam) => string; choose: string; of: (e: Exam) => { id: string; title: string; more?: string; uses: string[] }[] }> = {
  personal: {
    steps: e => isEasy(e) ? EASY_YOU : e.computer ? OWN_TIME.personal(e) : e.personal?.every ? ['The examiner asks for your name, and what to call you.', `Then the examiner names a subject, and asks four questions about it. In the exam there are ${inLetters(e.personal.subjects)} subjects.`, 'Give full answers of two or three sentences. After a very short answer, the examiner may ask you to say more.'] : e.partner ? ['Say your full name, and spell it. Say where you come from, and how long you have lived here.', `Then you and your partner, ${e.partner.name}, find out about one subject from each other, for about two minutes. The examiner does not help.`, 'Answer, then ask something too. After each turn, tap what you asked about.'] : ['Say your full name, and spell your family name letter by letter.', `Then the examiner asks where you are from, and up to ${inLetters(e.personal?.subjects ?? 0)} questions about your life.`, 'Give full answers of two or three sentences.'],
    any: e => e.partner ? 'Surprise me' : isEasy(e) ? `${upper(inLetters(e.personal?.subjects ?? 0))} questions, all different` : e.computer ? 'The first five questions and two subjects, chosen for me' : `${upper(inLetters(e.personal?.subjects ?? 0))} subjects, chosen for me`, choose: 'Choose one subject', of: e => [...(e.personal?.areas ?? []).map(a => ({ id: a.id, title: a.title, uses: a.questions.map(q => q.id) })), ...(e.personal?.together ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] }))],
  },
  show: {
    steps: () => ['You see a picture or a card.', 'The examiner asks for something. Tap the right thing.', 'You can listen again before you tap.', 'At the end you see what was right.'],
    any: () => 'Surprise me', choose: 'Choose a picture or a card', of: e => (e.show?.sets ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  look: {
    steps: () => ['You see a picture. It stays on the screen.', 'The examiner asks questions about it. What can you see? Where is it? What are the people doing?', 'Say your answer. A few words are enough. A short sentence is better.'],
    any: () => 'Surprise me', choose: 'Choose a picture', of: e => (e.look?.pictures ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  question: {
    steps: e => [`Ask the examiner ${inLetters(e.question?.asks ?? 0)} questions, one at a time. In the exam you must ask one or more.`, 'After each question, tap what you asked about. Then the examiner answers.', `Ask simple questions, such as “${e.level === 'A1' ? 'Do you have a pet' : 'What time do you get up'}?”`],
    any: () => 'Surprise me', choose: 'Choose what to ask about', of: e => (e.question?.chats ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  roleplay: {
    steps: () => ['The examiner describes a situation, and plays a person in it. You are always yourself.', 'In the first one the examiner speaks first. In the second one, you start.', 'You speak about two times in each.'],
    any: () => 'Two situations, chosen for me', choose: 'Choose one situation', of: e => (e.roleplay?.plays ?? []).map(p => ({ id: p.id, title: p.title, more: `${p.starts === 'you' ? 'You start' : 'The examiner starts'}. ${p.task}`, uses: [p.id] })),
  },
  decide: {
    steps: e => e.partner ? [`You see three ideas, and three more things to plan. You talk to your partner, ${e.partner.name}, not to the examiner.`, 'First choose one idea together. Say what you think, give reasons, and ask your partner too.', 'Then plan the other things. After each turn, tap what you talked about. Your partner answers.', 'It does not matter if there is no time for everything.'] : ['You see six ideas. The examiner says what you have to choose, and begins.', 'Say what you think, give reasons, and ask the examiner too.', 'After each turn, tap the idea that you talked about. The examiner answers.', 'Try to agree at the end. It does not matter if there is no time for that.'],
    any: () => 'Surprise me', choose: 'Choose what to decide', of: e => (e.decide?.tasks ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  listening: {
    steps: () => ['You have ten seconds to read three questions.', 'You hear the text twice. You can make notes.', 'The examiner asks the three questions. Answer aloud, in a few words.'],
    any: () => 'Surprise me', choose: 'Choose a text', of: e => (e.listening?.texts ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  talk: {
    steps: e => e.computer ? OWN_TIME.talk(e) : e.partner ? ['The examiner gives you a subject.', 'You have one minute for notes.', 'Talk for up to one and a half minutes. Then the examiner stops you.', `Your partner, ${e.partner.name}, asks you three questions. Answer them in full sentences.`] : e.talk?.topics.some(t => t.card) ? ['You get a card with a subject: three things to say, and one to explain. It stays on the screen while you talk.', 'You have one minute for notes, on paper or on the screen.', 'Talk for one to two minutes. If you stop early, the examiner asks you once to go on. After two minutes, the examiner stops you.', 'Answer two short questions about it.'] : e.talk?.topics.some(t => t.figures) ? ['You see a figure, such as a graph or a table, and the examiner says what it is about. It stays on the screen to the end.', `You have ${inMinutes(e.talk.prepare ?? NOTES)} for notes, on paper or on the screen.`, `Talk about the figure for up to ${inMinutes(talkOf(e))}. Then the examiner stops you.`, 'Answer three questions about it.'] : [`The examiner gives you a subject.${e.listening ? ' In the exam, it belongs to the text that you have just heard.' : ''}`, 'You have 30 seconds for notes.', `Talk for up to ${inMinutes(talkOf(e))}. Then the examiner stops you.`, e.listening ? 'Answer one or more questions about it.' : 'Answer three questions about it.'],
    any: () => 'Surprise me', choose: 'Choose a subject', of: e => (e.talk?.topics ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  aloud: {
    steps: e => [`You see a short text, and have ${e.aloud?.prepare} seconds to look at it.`, 'Read it aloud, clearly and not too fast. The text stays on the screen.', 'Then the examiner asks what the text is mainly about. You can still see it, but use your own words.', `After that, the examiner asks ${inLetters(e.aloud?.passages[0]?.asks.length ?? 0)} more questions about the subject. Give full answers.`, 'Afterwards you can hear yourself and an example, one after the other. The app gives no score for it.'],
    any: () => 'Surprise me', choose: 'Choose a text', of: e => (e.aloud?.passages ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  report: {
    steps: () => ['You hear a recording of almost three minutes. The first time, only listen. Then say in one or two sentences what it was about.', 'The examiner tells you what to listen for, and you hear it again. Now make notes: on paper, or on the screen.', 'Report what you heard, for up to one minute. Use your own words.'],
    any: () => 'Surprise me', choose: 'Choose a recording', of: e => (e.report?.recordings ?? []).map(r => ({ id: r.id, title: r.title, more: `${r.speaker[0]!.toUpperCase()}${r.speaker.slice(1)}.`, uses: [r.id] })),
  },
  ask: {
    steps: e => [`Your partner, ${e.partner?.name}, talks for about a minute. Listen, and make notes.`, 'Then ask three questions about what you heard. Ask one at a time.', 'After each question, tap what it was about. Your partner answers.'],
    any: () => 'Surprise me', choose: 'Choose a talk', of: e => (e.ask?.talks ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  recordings: {
    steps: () => ['You hear two short recordings. Say what each one is about: there are three choices on the screen.', 'Then you hear four questions about details, before you listen again. Make notes.', 'Answer the questions aloud, in a few words. In the full exam, your partner answers some of them.'],
    any: () => 'Surprise me', choose: 'Choose two recordings', of: e => (e.recordings?.pairs ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
  discuss: {
    steps: e => [`The examiner gives you a subject once. Then you talk to your partner, ${e.partner?.name}, not to the examiner.`, 'Say what you think, give an example, and ask your partner a question.', 'After each turn, tap what you talked about. Your partner answers.'],
    any: () => 'Surprise me', choose: 'Choose a subject', of: e => (e.discuss?.talks ?? []).map(t => ({ id: t.id, title: t.title, uses: [t.id] })),
  },
};
/** How to say the letters in Britain. The ones that learners mix up most come first. */
export const Letters = () => <section class="card"><h2>How to spell your name</h2><p>Say one letter at a time, with a short pause after each. These are easy to mix up:</p>
  <dl class="phrases">{[['A, E, I', 'ay, ee, eye'], ['G, J', 'jee, jay'], ['V, W', 'vee, double-you'], ['R, Y', 'ar, why'], ['H', 'aitch'], ['Z', 'zed'], ['LL', 'double L']].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></section>;
