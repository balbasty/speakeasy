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
  guide?: { url: string; name: string }; // a second guide, where there is one for each sitting
  settlement: 'trinity' | 'languagecert' | 'skills'; // which of the texts for people who want to settle in the UK: see SETTLEMENT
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
  'ise-2': {
    how: 'Two sittings: one with an examiner, mostly by video call, and one with pen and paper. In the test for visas, both are on the same day.',
    parts: {
      topic: { text: 'You talk with the examiner about a topic that you chose and prepared. It is a conversation: the examiner asks, and you can ask too.', points: ['There is no form. You may use notes, and the examiner may see them.', 'The examiner picks from your notes in any order.', 'Do not learn a text by heart. The examiner may interrupt to stop that.'] },
      interactive: { text: 'The examiner describes a situation or gives an opinion, and then stops. Now it is your job to keep the talk going.', points: ['Ask questions, comment, and give advice.', 'Talk about the examiner’s situation, not about your own.', 'If you say nothing, the examiner says nothing.'] },
      conversation: { text: 'The examiner picks one of the five subject areas below. You both keep the conversation going.', points: ['Give reasons and examples, and ask something too.'] },
      report: { text: 'You hear one person speaking for almost three minutes, two times.', points: ['The first time you only listen. Then you say in one or two sentences what it was about.', 'The examiner says what to listen for. The second time you make notes. Nobody marks them.', 'Then you have up to one minute to report what you heard.'] },
      reading: { text: 'One text of about 500 words, in five paragraphs. Fifteen questions.', points: ['Choose a title for each paragraph. One title is too many.', 'Choose the five true statements out of eight.', 'Complete five sentences with up to three words from the text.'] },
      texts: { text: 'Four short texts about one subject, about 500 words together. One of them is a picture with figures. Fifteen questions.', points: ['Say which text each statement is about.', 'Choose the five true statements out of eight.', 'Complete a summary with up to three words from the texts.'] },
      sources: { text: 'You write 150 to 180 words with the ideas of the same four texts.', points: ['Use only information from the texts.', 'Use your own words. Do not copy sentences.', 'Answer all parts of the task.'] },
      writing: { text: 'You write 150 to 180 words about a subject that is given.', points: ['It can be an essay, an article, an email, a letter, a review or a report.', 'Headings and addresses do not count as words.', 'There is room for a plan. Nobody marks the plan.'] },
    },
    functions: ['Start a conversation and keep it going', 'Explain your ideas and opinions', 'Talk about advantages and disadvantages', 'Imagine what could happen, or could have happened', 'Give advice', 'Agree and disagree', 'Ask for more information', 'Find out what you have in common'],
    grammar: ['Second and third conditional: “If I had known, I would have…”', 'Past perfect: “By the time I arrived, they had left”', 'Present perfect continuous: “I’ve been learning for two years”', 'Reported speech: “She said that she would…”', 'Simple passive, “used to” and relative clauses', 'Words for advice and for possibility: “You should…”, “It might…”', 'Connectors of contrast: “although”, “even though”, “in spite of”', 'These are suggestions of the guide, not rules.'],
    marks: 'Speaking, listening, reading and writing each get a result: fail, pass, merit or distinction. For visas you need at least a pass in all four. A strong skill does not make up for a weak one. Results come within 21 days.',
    looks: ['In the topic, the task and the conversation together: how well you communicate, how well you listen and answer, your language, and how clearly and smoothly you speak', 'In the listening: how many of the important points you give, and how soon', 'In the reading: 30 questions, one mark each', 'In the writing: whether you do what the task asks, how you organise the text, and your language. In the third task, also how well you use the texts'],
    not: ['It is not connected with Trinity College London, and Trinity has not checked it. All texts, questions, situations and recordings here are invented by us. The people, places and figures in them are not real.', 'No teacher has checked this practice material.', 'It cannot understand you, so the examiner’s answers are made to fit whatever you say.', 'It does not mark your speaking or your writing. For the reading it counts the right answers, but it does not know if you would pass: Trinity does not publish how it weights the marks.', 'In the real exam you read and write on paper. Write by hand now and then.', 'It does not cover booking, prices, what to bring, or taking the exam again. Ask Trinity about these.', 'It is not for ISE Digital, which is a different exam on a computer.'],
    pages: '43 to 51 for speaking and listening, and 68 to 86 for reading and writing', guide: { url: 'https://www.trinitycollege.com/resource?id=6299', name: 'Trinity’s guide to the reading and writing' }, settlement: 'skills',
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
  skills: <><p>On the list, this exam is <b>“Integrated Skills in English II”</b>, level B2, with a pass in reading, listening, speaking and writing. It counts only as the version “Secure English Language Test for UKVI”, at an approved centre in the UK, and for two years before you apply.</p>
    <p>The rules on GOV.UK ask for level B2 in speaking and listening on most routes to settle from 26 March 2027. Many people therefore need only an exam in speaking and listening, which is shorter. This one tests reading and writing too, which some visas ask for.</p>
    <p>The Home Office plans to replace all these tests with one new test. When it starts was not yet known on {CHECKED}.</p></>,
};
export const Settlement = ({ of }: { of: ExamId }) => { const about = ABOUT[of], e = offered(of); return about && (
  <section class="card"><h2>If you want to settle in the UK</h2>{SETTLEMENT[about.settlement]}
    <p>GOV.UK has a list of approved tests. {e.name}: {listed(e).replace(/^O/, 'o').replace(/^N/, 'n')} on {CHECKED}. Rules and lists change.</p>
    <p><b>Before you book, check on GOV.UK</b> which level you need and which tests are accepted. This app cannot tell you.</p>
    <p><Out href="https://www.gov.uk/english-language">English language rules on GOV.UK</Out></p><p><ListLink /></p></section>); };
