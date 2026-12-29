import type { ComponentChildren } from 'preact';
import { MARKED_LISTENING, MARKED_READING, MARKED_WRITING } from '../../config.ts';
import { offered } from '../lib/exams.ts';
import type { ExamId } from '../lib/types.ts';
import { Out } from '../ui/bits.tsx';
import { CHECKED, ListLink, listed } from './Choose.tsx';

/** What the home page says about each exam. The rest is in abouts.tsx. */
interface Brief {
  how: string; // who the learner talks to, and where
  settlement: 'trinity' | 'languagecert' | 'ielts' | 'skills' | 'general' | 'ukvi'; // which of the texts for people who want to settle in the UK: see SETTLEMENT
  first?: ComponentChildren; // what comes before that text. The page about the exam begins with it, because it can make somebody choose another exam
}
export const BRIEF: Partial<Record<ExamId, Brief>> = {
  'gese-7': { how: 'One examiner, by video call.', settlement: 'trinity' },
  'gese-5': { how: 'One examiner. In the test for visas, the examiner is on a screen.', settlement: 'trinity' },
  'languagecert-b1': { how: 'One examiner, by video call. You sit at a computer in a test centre, never at home.', settlement: 'languagecert' },
  'ielts-life-b1': { how: 'One examiner and two people who take the exam together, in person at a test centre. You talk with the examiner and with the other person.', settlement: 'ielts', first: <><p><b>To settle in the UK (indefinite leave to remain), most people need level B2 if they apply on 26 March 2027 or later.</b> This exam is level B1. The GOV.UK list has no IELTS Life Skills exam at level B2.</p>
    <p>If you apply before 26 March 2027, level B1 is accepted. The day of the application counts, not the day of the test.</p>
    <p>For citizenship, the guide on GOV.UK asks for level B1 or higher.</p></> },
  'languagecert-general': { how: MARKED_LISTENING ? `In the speaking, one examiner, who is not in the room with you. In the listening${MARKED_WRITING ? ' and the reading, questions on a screen. In the writing, two texts, on a computer too.' : `${MARKED_READING ? ' and the reading' : ''}, questions on a screen.`}` : 'One examiner, who is not in the room with you.', settlement: 'general', first: <><p><b>{MARKED_WRITING ? 'This app has exercises for all four skills of this exam: speaking, listening, reading and writing.' : MARKED_READING ? 'This app has the speaking, the listening and the reading of this exam. Writing is not here yet.' : MARKED_LISTENING ? 'This app has the speaking and the listening of this exam. Reading and writing are not here yet.' : 'For now, this app has only the speaking part of this exam. Listening, reading and writing are not here yet.'}</b>{!MARKED_WRITING && ' The real exam tests all four skills.'}</p>
    <p>It is one test for levels A2 to C1, and your scores decide the level. <b>For level B2, the GOV.UK list asks for at least 60 in each skill:</b> listening, speaking, reading and writing.</p></> },
  'ielts-ukvi': { how: 'One examiner, in person at a test centre. The speaking is recorded.', settlement: 'ukvi', first: <><p><b>For now, this app has only the speaking part of this exam. Listening, reading and writing are not here yet.</b> The real exam tests all four skills.</p>
    <p>It is one test for several levels, and your scores decide the level. <b>For level B2, the GOV.UK list asks for at least 5.5 in each skill:</b> listening, reading, writing and speaking.</p></> },
  'ise-2': { how: 'Two sittings: one with an examiner, mostly by video call, and one with pen and paper. In the test for visas, both are on the same day.', settlement: 'skills' },
};
/** Facts for people who want to settle in the UK, by who gives the exam. The app never says which exam or level somebody needs. Read them again with LIST in lib/exams.ts. */
const SETTLEMENT: Record<Brief['settlement'], ComponentChildren> = {
  trinity: <><p>Trinity says: <b>Grade 5</b>, level B1, is for applications to settle before 26 March 2027. <b>Grade 7</b>, level B2, is for applications from that day on.</p>
    <p>The rules on GOV.UK ask for level B2 on most routes from 26 March 2027. Some routes are different: Trinity says that people on the BN(O), HM Armed Forces and Domestic Worker (private household) routes still need level B1. For citizenship, they ask for level B1 or higher.</p></>,
  languagecert: <><p>The rules on GOV.UK ask for level <b>B1</b> in speaking and listening on most routes <b>if you apply before 26 March 2027</b>, and level <b>B2</b> if you apply on that day or later. The day of the application counts, not the day of the test. This exam is level B1.</p>
    <p>Some routes are different. For BN(O) settlement, the rules still say B1. Trinity, which also gives exams for settlement, says that people on the HM Armed Forces and Domestic Worker (private household) routes still need level B1 too.</p>
    <p>For citizenship, the guide on GOV.UK still says B1 or higher.</p>
    <p>A test counts for two years before you apply. There are special rules for older tests on GOV.UK. We read all of this on {CHECKED}.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p></>,
  general: <><p>The rules on GOV.UK ask for level <b>B2 in speaking and listening</b> on most routes to settle, if you apply on 26 March 2027 or later. The day of the application counts, not the day of the test.</p>
    <p>All the B2 tests on the GOV.UK list have four skills, and this is one of them. <b>This app does not know if your scores for reading and writing count too.</b></p>
    <p>LanguageCert’s own website presents this test for work visas, and for settlement it shows only its B1 test in speaking and listening. <b>Ask LanguageCert or UK Visas and Immigration before you book.</b></p>
    <p>A test counts for two years before you apply. We read all of this on {CHECKED}.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://selt.languagecert.org/">LanguageCert: which test for which visa</Out></p></>,
  ukvi: <><p>There are two versions, General Training and Academic. The speaking is the same in both. IELTS says that UK Visas and Immigration accepts both. A university, an employer or a professional body may want one of them, so <b>ask them before you book</b>.</p>
    <p>For a visa it must be “IELTS for UKVI”, at an approved centre.</p>
    <p>The rules on GOV.UK ask for level <b>B2 in speaking and listening</b> on most routes to settle, if you apply on 26 March 2027 or later. The day of the application counts, not the day of the test.</p>
    <p>This test has four skills. <b>We do not know if your scores for reading and writing count too.</b> Ask UK Visas and Immigration before you book.</p>
    <p>A test counts for two years before you apply. We read all of this on 29 December 2026.</p>
    <p>The Home Office plans a new test in place of today’s. We found no date.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration">IELTS about its tests for UK visas</Out></p></>,
  ielts: <><p>Some routes are different. For settlement on the BN(O) and HM Armed Forces routes, the rules still say B1.</p>
    <p>A test counts for two years before you apply. We read all of this on {CHECKED}.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p></>,
  skills: <><p>On the list, this exam is <b>“Integrated Skills in English II”</b>, level B2, with a pass in reading, listening, speaking and writing. It counts only as the version “Secure English Language Test for UKVI”, at an approved centre in the UK, and for two years before you apply.</p>
    <p>The rules on GOV.UK ask for level B2 in speaking and listening on most routes to settle from 26 March 2027. Many people therefore need only an exam in speaking and listening, which is shorter. This one tests reading and writing too, which some visas ask for.</p>
    <p>The Home Office plans to replace all these tests with one new test. When it starts was not yet known on 27 December 2026.</p></>,
};
/** `warned`: `first` has been said already. */
export const Settlement = ({ of, warned = false }: { of: ExamId; warned?: boolean }) => { const about = BRIEF[of], e = offered(of); return about && (
  <section class="card"><h2>If you want to settle in the UK</h2>{!warned && about.first}{SETTLEMENT[about.settlement]}
    <p>GOV.UK has a list of approved tests. {e.name}: {listed(e).replace(/^O/, 'o').replace(/^N/, 'n')} on {CHECKED}. Rules and lists change.</p>
    <p><b>Before you book, check on GOV.UK</b> which level you need and which tests are accepted. This app cannot tell you.</p>
    <p><Out href="https://www.gov.uk/english-language">English language rules on GOV.UK</Out></p><p><ListLink /></p></section>); };
