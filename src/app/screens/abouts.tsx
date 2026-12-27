import type { ComponentChildren } from 'preact';
import type { ExamId, Phase } from '../lib/types.ts';
import { offered } from '../lib/exams.ts';
import { Out } from '../ui/bits.tsx';
import { CHECKED, ListLink, listed } from './Choose.tsx';

/** What the app says about each exam in its own words, beside what comes from its content. All of it is from the official guide, in short. */
export interface About {
  how: string; // who the learner talks to, and where
  parts: Partial<Record<Phase, { text: string; points: string[] }>>;
  functions: string[]; grammar: string[];
  marks: string; // how the grades of the parts become a result
  looks?: string[]; // what the examiner looks at. Without it, the page says it in general words
  not?: string[]; // what the real exam has and the app has not
  pages?: string; // where to find it in the guide
  settlement: 'trinity' | 'languagecert'; // which of the texts for people who want to settle in the UK: see SETTLEMENT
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
    marks: 'The examiner gives each part A, B, C or D. A, B and C are passes, and D is a fail. All parts count the same, and two Ds fail the exam.', pages: '29 to 34', settlement: 'trinity',
  },
  'gese-5': {
    how: 'One examiner. In the test for visas, the examiner is on a screen.',
    parts: {
      topic: { text: 'You bring a form with five points about a topic of your own. The examiner leads: picks points in any order, and asks about at least four of them.', points: ['Write each point as a few words or a short sentence. They must be your own ideas.', 'Do not learn a text by heart. Reciting lowers your mark.', 'You must ask the examiner at least one question about the topic.', 'Your topic must not be one of the six subject areas below.', 'Do not forget the form: without it, this part does not take place.'] },
      conversation: { text: 'The examiner picks two of the six subject areas and says which they are. You talk for about two minutes about each.', points: ['You must ask the examiner at least one question about them.'] },
    },
    functions: ['Talk about the future, and say what you think will happen', 'Say what you prefer', 'Talk about things you have done, and what happened recently', 'Give reasons', 'Say how long things last', 'Say how much and how many'],
    grammar: ['Present perfect, with “for”, “since”, “ever”, “never” and “just”: “I’ve lived here for two years”', 'Reasons with “because”: “I like it because…”', '“Will” for the future: “I think it will rain”', 'Words for how much and how many: “a lot of”, “not very much”, “many”', '“I prefer…” and “I’d rather…”'],
    marks: 'The examiner gives each part A, B, C or D. A, B and C are passes, and D is a fail. Both parts count the same. You fail the exam with D in both parts, or if you come without a prepared topic. Trinity can change how it adds up the marks.', pages: '19 to 22',
    settlement: 'trinity',
  },
  'languagecert-b1': {
    how: 'One examiner, by video call. You sit at a computer in a test centre, never at home.',
    parts: {
      personal: { text: 'You say your name and spell your family name. The examiner asks where you are from, and then up to four questions, each about a different subject.', points: ['Give full answers, not one word.'] },
      roleplay: { text: 'There are two short situations. In the first one the examiner speaks first. In the second one, you start. The examiner can play a friend, a neighbour, your boss, or somebody you do not know.', points: ['You are always yourself.', 'You speak about two times in each.', 'You may have to say sorry, invite somebody, ask for something, complain or make an appointment.'] },
      decide: { text: 'You and the examiner look at the same ideas and choose together. You both ask and answer.', points: ['Say what you think, and why.', 'You do not have to finish. How you speak is more important.'] },
      listening: { text: 'The examiner reads a text aloud, two times. Then you answer three questions aloud.', points: ['You have ten seconds to read the questions first, and you can see them all the time.', 'You may make notes.', 'Short answers of a few words are enough.'] },
      talk: { text: 'The examiner gives you a subject that belongs to the text you have just heard. You have 30 seconds for notes, then you talk for up to one and a half minutes. Then the examiner asks about it.', points: ['You do not know the subject before.', 'The examiner stops you when the time is over.'] },
    },
    functions: ['Describe and compare people, places and things', 'Talk about habits, about the past and about the future', 'Give your opinion with reasons, and agree or disagree', 'Say what you prefer, hope or plan', 'Ask for something, invite, offer help and give advice', 'Say sorry, and complain politely', 'Suggest something, and find an answer that suits both', 'Ask somebody to say it again or more slowly'],
    grammar: ['Present perfect, with “since”, “for”, “ever”, “never” and “just”: “I’ve lived here since 2022”', '“Used to”: “I used to live in a village”', 'Past continuous: “I was waiting for the bus when…”', '“Will” and first conditional: “If it rains, we’ll stay at home”', '“Might”, “should”, “need to” and “I’d rather”', 'Relative clauses: “the woman who lives next door”', '“Too” and “enough”: “It’s too far”, “not big enough”'],
    marks: 'The whole exam has 30 marks. You need 18 to pass, and the only results are pass and fail. For visas and settlement, GOV.UK asks for at least 60 out of 100. There is one result for speaking and listening together. You get a first result within minutes, and the official one in three working days.',
    looks: ['How well you understand, and answer what was asked: 10 marks', 'How well you take part and do each task: 5 marks', 'Your grammar: 5 marks', 'Your vocabulary: 5 marks', 'Your pronunciation, and how smoothly you speak: 5 marks'],
    not: ['It is not connected with LanguageCert or PeopleCert, and they have not checked it. All questions, situations and texts here are our own. We use the name only to say which exam this practice is for.', 'It cannot understand you, so the examiner’s answers are made to fit whatever you say. A real examiner answers what you really said.', 'It cannot mark you, and it does not know if you would pass.', 'It does not cover booking, prices, what to bring, or taking the exam again. Ask LanguageCert about these.', 'The real screen can look different.'],
    settlement: 'languagecert',
  },
};
/** Facts for people who want to settle in the UK, by who gives the exam. The app never says which exam or level somebody needs. Read them again with LIST in lib/exams.ts. */
const SETTLEMENT: Record<About['settlement'], ComponentChildren> = {
  trinity: <><p>Trinity says: <b>Grade 5</b>, level B1, is for applications to settle before 26 March 2027. <b>Grade 7</b>, level B2, is for applications from that day on.</p>
    <p>The rules on GOV.UK ask for level B2 on most routes from 26 March 2027. Some routes are different: Trinity says that people on the BN(O), HM Armed Forces and Domestic Worker (private household) routes still need level B1. For citizenship, they ask for level B1 or higher.</p></>,
  languagecert: <><p>The rules on GOV.UK ask for level <b>B1</b> in speaking and listening on most routes <b>if you apply before 26 March 2027</b>, and level <b>B2</b> if you apply on that day or later. The day of the application counts, not the day of the test. This exam is level B1.</p>
    <p>Some routes are different. For BN(O) settlement, the rules still say B1. Trinity, which also gives exams for settlement, says that people on the HM Armed Forces and Domestic Worker (private household) routes still need level B1 too.</p>
    <p>For citizenship, the guide on GOV.UK still says B1 or higher.</p>
    <p>A test counts for two years before you apply. There are special rules for older tests on GOV.UK. We read all of this on {CHECKED}.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p></>,
};
export const Settlement = ({ of }: { of: ExamId }) => { const about = ABOUT[of], e = offered(of); return about && (
  <section class="card"><h2>If you want to settle in the UK</h2>{SETTLEMENT[about.settlement]}
    <p>GOV.UK has a list of approved tests. {e.name}: {listed(e).replace(/^O/, 'o').replace(/^N/, 'n')} on {CHECKED}. Rules and lists change.</p>
    <p><b>Before you book, check on GOV.UK</b> which level you need and which tests are accepted. This app cannot tell you.</p>
    <p><Out href="https://www.gov.uk/english-language">English language rules on GOV.UK</Out></p><p><ListLink /></p></section>); };
