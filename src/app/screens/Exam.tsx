import { PHASE } from '../lib/phases.ts';
import { PHASES } from '../lib/types.ts';
import { Out, Title } from '../ui/bits.tsx';
import { Settlement } from './Home.tsx';

const GUIDE = 'https://www.trinitycollege.com/resource?id=5755';
export function ExamPage() {
  return (
    <>
      <Title sub="Trinity GESE Grade 7, level B2">About the exam</Title>
      <section class="card"><h2>The format</h2><p>You talk with one examiner, by video call. It takes 15 minutes in total and has three parts.</p>
        <ol class="minutes" aria-label="The three parts">{PHASES.map(p => <li key={p} class={`part-${p}`}><i /><b>{PHASE[p].name}</b><span>up to {PHASE[p].minutes} min</span></li>)}</ol>
        <h3>1. Topic, up to 5 minutes</h3><p>You talk about a topic that you chose and prepared. The examiner interrupts and asks questions.</p>
        <ul class="bullets"><li>You may use notes. The examiner sees them too.</li><li>Do not learn a text by heart. Reciting lowers your mark.</li><li>Your topic must not be one of the six subject areas below.</li></ul>
        <h3>2. Interactive, up to 4 minutes</h3><p>The examiner reads a short text aloud. Then it is your job to keep the talk going.</p>
        <ul class="bullets"><li>Ask questions and make comments.</li><li>The examiner says much less than you. If you stop, the examiner does not help.</li><li>You can ask to hear the text again.</li></ul>
        <h3>3. Conversation, up to 5 minutes</h3><p>The examiner picks two of the six subject areas. You both keep the conversation going.</p></section>
      <section class="card"><h2>The six subject areas</h2><ul class="bullets"><li>Education</li><li>National customs</li><li>Village and city life</li><li>National and local produce and products</li><li>Early memories</li><li>Pollution and recycling</li></ul></section>
      <section class="card"><h2>What to show</h2>
        <h3>Things to do in English</h3><ul class="bullets"><li>Give advice, and talk about advantages and disadvantages</li><li>Make suggestions</li><li>Describe past habits</li><li>Say what is possible or uncertain</li><li>Ask for more information and opinions</li><li>Agree and disagree</li></ul>
        <h3>Grammar</h3><ul class="bullets"><li>Second conditional: “If I had more time, I would…”</li><li>Simple passive: “It is made in…”</li><li>“Used to”: “We used to live…”</li><li>Relative clauses: “the teacher who helped me”</li><li>Modals for advice and suggestions: “You should…”, “We could…”</li><li>Words for possibility: “It might…”, “Perhaps…”</li><li>Connectors: “because of”, “due to”</li></ul></section>
      <section class="card"><h2>Marking</h2><p>Each part gets A, B, C or D. A, B and C are passes. D is a fail. All three parts count the same. Two Ds fail the exam.</p>
        <p>Examiners look at how well you communicate, whether you can do the things above, your grammar, your vocabulary, your pronunciation, and how smoothly you speak.</p>
        <p>This app does not mark you. It cannot understand your answers.</p></section>
      <section class="card"><h2>Source</h2><p>This page is our own short summary. The full rules are in Trinity’s guide, pages 29 to 34. If something differs, the guide is right.</p><p><Out href={GUIDE}>Trinity’s exam guide</Out></p></section>
      <Settlement />
    </>
  );
}
