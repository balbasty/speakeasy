import type { ComponentChildren } from 'preact';
import type { ExamId, Phase } from '../lib/types.ts';
import { Out } from '../ui/bits.tsx';

/** What the app says about each exam in its own words, beside what comes from its content. All of it is from the official guide, in short. */
export interface About {
  how: string; // who the learner talks to, and where
  parts: Partial<Record<Phase, { text: string; points: string[] }>>;
  functions: string[]; grammar: string[];
  marks: string; // how the grades of the parts become a result
  pages: string; // where to find it in the guide
  settlement: ComponentChildren; // whether it is the right exam for somebody who wants to settle in the UK
}
export const ABOUT: Partial<Record<ExamId, About>> = {
  'gese-7': {
    how: 'One examiner, by video call.',
    parts: {
      topic: { text: 'You talk about a topic that you chose and prepared. The examiner interrupts and asks questions.', points: ['You may use notes. The examiner sees them too.', 'Do not learn a text by heart. Reciting lowers your mark.', 'Your topic must not be one of the six subject areas below.'] },
      interactive: { text: 'The examiner reads a short text aloud. Then it is your job to keep the talk going.', points: ['Ask questions and make comments.', 'The examiner says much less than you. If you stop, the examiner does not help.', 'You can ask to hear the text again.'] },
      conversation: { text: 'The examiner picks two of the six subject areas. You both keep the conversation going.', points: [] },
    },
    functions: ['Give advice, and talk about advantages and disadvantages', 'Make suggestions', 'Describe past habits', 'Say what is possible or uncertain', 'Ask for more information and opinions', 'Agree and disagree'],
    grammar: ['Second conditional: “If I had more time, I would…”', 'Simple passive: “It is made in…”', '“Used to”: “We used to live…”', 'Relative clauses: “the teacher who helped me”', 'Modals for advice and suggestions: “You should…”, “We could…”', 'Words for possibility: “It might…”, “Perhaps…”', 'Connectors: “because of”, “due to”'],
    marks: 'The examiner gives each part A, B, C or D. A, B and C are passes, and D is a fail. All parts count the same, and two Ds fail the exam.', pages: '29 to 34',
    settlement: <>
      <p>This app is for <b>one exam only</b>: Trinity GESE Grade 7, level B2.</p>
      <p>If you want to settle in the UK: level B2 applies to most settlement applications from 26 March 2027. Before then, the level can be different.</p>
      <p>Before you book, check on GOV.UK which level you need and which tests are accepted. The rules and the list of tests can change. When we wrote this, we did not find Grade 7 on the published list.</p></>,
  },
};
export const Settlement = ({ of }: { of: ExamId }) => ABOUT[of] && (
  <section class="card"><h2>Is this the right exam for you?</h2>{ABOUT[of].settlement}<p><Out href="https://www.gov.uk/english-language">English language rules on GOV.UK</Out></p></section>
);
