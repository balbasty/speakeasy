import type { ComponentChildren } from 'preact';
import { offered } from '../lib/exams.ts';
import { inList } from '../lib/phases.ts';
import { FOUR, has, isHere, notHere, partlyOf, skillsOf, testedIn } from '../lib/skills.ts';
import type { ExamId } from '../lib/types.ts';
import { Icon, Out, upper } from '../ui/bits.tsx';
import { CHECKED, RULES_READ, unlisted } from './Choose.tsx';

/** What the home page says about each exam. The rest is in abouts.tsx. */
interface Brief {
  how: string; // who the learner talks to, and where
  settlement: 'gese-2' | 'gese-3' | 'trinity' | 'languagecert' | 'ielts' | 'skills' | 'general' | 'academic' | 'ukvi' | 'pte' | 'pte-home' | 'pte-home-a1' | 'pte-home-a2' | 'psi' | 'psi-b1'; // which of the texts for people who want to settle in the UK: see SETTLEMENT
  doubt?: ComponentChildren; // what Home may not leave out of that text, because the short version would promise too much without it
  first?: ComponentChildren; // what comes before that text. The page about the exam begins with it, because it can make somebody choose another exam
  /** For a level that is not for settling: who needs it, in easy words, for Home and for the top of the page about the exam. */
  use?: ComponentChildren;
  read?: string; // the day when that was read on GOV.UK, where it is not CHECKED
}
/** What the app has of an exam that is taken skill by skill. */
const Here = ({ of }: { of: ExamId }) => <p><b>{isHere(skillsOf(of), partlyOf(of), testedIn(of))}</b>{testedIn(of) === FOUR && notHere(skillsOf(of)) && ' The real exam tests all four skills.'}</p>;
/** Where each skill of LanguageCert General happens. */
const SCREENS = (['listening', 'reading'] as const).filter(s => has('languagecert-general', s)).map(s => `the ${s}`);
const HOW = skillsOf('languagecert-general').length > 1 ? `In the speaking, one examiner, who is not in the room with you.${SCREENS.length ? ` In ${inList(SCREENS)}, questions on a screen.` : ''}${has('languagecert-general', 'writing') ? ' In the writing, two texts, on a computer too.' : ''}` : 'One examiner, who is not in the room with you.';
/** And of LanguageCert Academic, where all of it is at a test centre. */
const TYPED = skillsOf('languagecert-academic').filter(s => s !== 'speaking').map(s => `the ${s}`), CAMPUS = TYPED.length ? `You are at a test centre. In the speaking, you talk with one examiner, who is on a screen. ${upper(inList(TYPED))} ${TYPED.length > 1 ? 'are' : 'is'} on a computer.` : 'One examiner, on a screen. You are at a test centre.';
const UKVI = has('ielts-ukvi', 'listening') ? 'In the speaking, one examiner, in person at a test centre. The speaking is recorded. ' + (has('ielts-ukvi', 'reading') ? 'The other skills are on a computer.' : 'The listening and the writing are on a computer.') : has('ielts-ukvi', 'writing') ? 'In the speaking, one examiner, in person at a test centre. The speaking is recorded. In the writing, two texts, on a computer.' : 'One examiner, in person at a test centre. The speaking is recorded.';
/** Skills for English, at every level. */
const RECORDED = 'You work at a computer in a test centre. In the speaking, it plays the questions, and you speak into a microphone. Your answers are recorded, and people mark them later.';
const ABROAD = <p><b>You can take this test only outside the UK.</b> The GOV.UK list for tests in the UK does not have it.</p>;
/** PTE Home at A1 and A2, in easy words. */
const LOW = 'You work at a computer in a test centre. You have headphones and a microphone. You do not speak with an examiner. Other people in the room speak at the same time.', FAMILY_READ = '1 January 2027';
const USE_A1 = <><p><b>Level A1 is for people who want their first family visa.</b> This is for a partner or a parent. GOV.UK asks for level A1 or higher in speaking and listening. Some people do not need a test.</p></>;
/** What the page about an exam at A1 says first, and about settlement. */
const FIRST_A1 = <>{USE_A1}
    <p>GOV.UK also asks for level A1 for two other visas: the sportsperson visa, and the visa for a representative of an overseas business.</p>
    <p>Did you pass level A1 before, and do you want to stay after two and a half years? Then GOV.UK asks for level A2.</p>
    <p>Do you want to settle in the UK? Then level A1 is not enough.</p></>;
const SETTLE_A1 = <><p>To settle means to stay in the UK with no end date. <b>Level A1 is not enough for that.</b> Most people need level B2 if they apply on 26 March 2027 or later. Before that day, they need level B1.</p>
    <p>A test counts for two years. We read the pages about these visas on {FAMILY_READ}, the list of tests on {CHECKED}, and the rules for settling on {RULES_READ}.</p>
    <p>The Home Office plans a new test. We found no date.</p>
    <p><Out href="https://www.gov.uk/uk-family-visa/knowledge-of-english">GOV.UK about English for a family visa</Out></p>
    <p><Out href="https://www.gov.uk/sportsperson-visa/knowledge-of-english">GOV.UK about English for a sportsperson visa</Out></p>
    <p><Out href="https://www.gov.uk/representative-overseas-business/knowledge-of-english">GOV.UK about English for a representative of an overseas business</Out></p></>;
const USE_A2 = <><p><b>Level A2 is for people who have a family visa and want to stay longer.</b> This is for a partner or a parent. Did you pass a test at level A1 for your first visa, and do you want to stay after two and a half years? Then GOV.UK asks for level A2 or higher in speaking and listening.</p></>;
/** The same for A2. */
const FIRST_A2 = <>{USE_A2}
    <p>Is this your first family visa? Then GOV.UK asks for level A1. You can also take a test at a higher level.</p>
    <p>Do you want to settle in the UK? Then level A2 is not enough.</p></>;
const SETTLE_A2 = <><p>To settle means to stay in the UK with no end date. <b>Level A2 is not enough for that.</b> Most people need level B2 if they apply on 26 March 2027 or later. Before that day, they need level B1.</p>
    <p>A test counts for two years. We read the page about family visas on {FAMILY_READ}, the list of tests on {CHECKED}, and the rules for settling on {RULES_READ}.</p>
    <p>The Home Office plans a new test. We found no date.</p>
    <p><Out href="https://www.gov.uk/uk-family-visa/knowledge-of-english">GOV.UK about English for a family visa</Out></p></>;
export const BRIEF: Partial<Record<ExamId, Brief>> = {
  'gese-2': { how: 'You talk with one examiner. In the test for visas, the examiner is on a screen.', settlement: 'gese-2', read: FAMILY_READ, use: USE_A1, first: FIRST_A1 },
  'gese-3': { how: 'You talk with one examiner. In the test for visas, the examiner is on a screen.', settlement: 'gese-3', read: FAMILY_READ, use: USE_A2, first: FIRST_A2 },
  'gese-7': { how: 'One examiner, by video call.', settlement: 'trinity' },
  'gese-5': { how: 'One examiner. In the test for visas, the examiner is on a screen.', settlement: 'trinity' },
  'languagecert-b1': { how: 'One examiner, by video call. You sit at a computer in a test centre, never at home.', settlement: 'languagecert' },
  'ielts-life-b1': { how: 'One examiner and two people who take the exam together, in person at a test centre. You talk with the examiner and with the other person.', settlement: 'ielts', first: <><p><b>To settle in the UK (indefinite leave to remain), most people need level B2 if they apply on 26 March 2027 or later.</b> This exam is level B1. The GOV.UK list has no IELTS Life Skills exam at level B2.</p>
    <p>If you apply before 26 March 2027, level B1 is accepted. The day of the application counts, not the day of the test.</p>
    <p>For citizenship, the guide on GOV.UK asks for level B1 or higher.</p></> },
  'languagecert-general': { how: HOW, settlement: 'general', doubt: <><b>We do not know if your scores for reading and writing count too.</b> For settlement, LanguageCert’s website shows only its B1 test. Ask before you book.</>, first: <><Here of="languagecert-general" />
    <p>It is one test for levels A2 to C1, and your scores decide the level. <b>For level B2, the GOV.UK list asks for at least 60 in each skill:</b> listening, speaking, reading and writing.</p></> },
  'languagecert-academic': { how: CAMPUS, settlement: 'academic', doubt: <><b>We do not know if your scores for reading and writing count too.</b> LanguageCert’s website presents this exam for the Student visa. Ask before you book.</>, first: <><Here of="languagecert-academic" />
    <p>It is one test for levels B1 to C2, and your scores decide the level. <b>For level B2, the GOV.UK list asks for at least 60 in each skill:</b> listening, speaking, reading and writing.</p></> },
  'ielts-ukvi': { how: UKVI, settlement: 'ukvi', doubt: <><b>We do not know if your scores for reading and writing count too.</b> Ask UK Visas and Immigration before you book.</>, first: <><Here of="ielts-ukvi" />
    <p>It is one test for several levels, and your scores decide the level. <b>For level B2, the GOV.UK list asks for at least 5.5 in each skill:</b> listening, reading, writing and speaking.</p></> },
  'pte-academic': { how: 'No examiner: you work at a computer in a test centre, and you speak into a microphone. Other people in the room speak at the same time.', settlement: 'pte', doubt: <><b>We do not know if your scores for reading and writing count too.</b> Pearson presents this test for work and study visas. Ask before you book.</>, first: <><Here of="pte-academic" />
    <p>It is one test for levels B1 to C2, and your scores decide the level. <b>For level B2, the GOV.UK list asks for at least 59 in each skill:</b> listening, reading, speaking and writing.</p></> },
  'pte-home-a1': { how: LOW, settlement: 'pte-home-a1', read: FAMILY_READ, use: USE_A1, first: <>{FIRST_A1}
    <Here of="pte-home-a1" /></> },
  'pte-home-a2': { how: LOW, settlement: 'pte-home-a2', read: FAMILY_READ, use: USE_A2, first: <>{FIRST_A2}
    <Here of="pte-home-a2" /></> },
  'pte-home-b1': { how: 'No examiner: you work at a computer in a test centre, with headphones and a microphone. Other people in the room speak at the same time.', settlement: 'pte-home', first: <><p><b>To settle in the UK (indefinite leave to remain), most people need level B2 if they apply on 26 March 2027 or later.</b> There is no PTE Home at level B2.</p>
    <p>If you apply before 26 March 2027, level B1 is accepted. The day of the application counts, not the day of the test.</p>
    <p>For citizenship, the guide on GOV.UK asks for level B1 or higher.</p>
    <Here of="pte-home-b1" /></> },
  'skills-b1': { how: RECORDED, settlement: 'psi-b1', doubt: <><b>You can take this test only outside the UK.</b> We do not know if you need the test with four skills, or the one with speaking and listening only. Ask before you book.</>, first: <><Here of="skills-b1" />
    {ABROAD}
    <p>There is a separate test for each level. You can also take level B1 with speaking and listening only.</p></> },
  'skills-b2': { how: RECORDED, settlement: 'psi', doubt: <><b>You can take this test only outside the UK.</b> We do not know if your results for reading and writing count too. Ask before you book.</>, first: <><Here of="skills-b2" />
    {ABROAD}
    <p>There is a separate test for each level, so book the right one.</p></> },
  'ise-2': { how: 'Two sittings: one with an examiner, mostly by video call, and one with pen and paper. In the test for visas, both are on the same day.', settlement: 'skills', doubt: 'This exam counts only as the version “Secure English Language Test for UKVI”. Many people need only an exam in speaking and listening, which is shorter.' },
};
const SETTLE = 'If you want to settle in the UK';
/** Facts for people who want to settle in the UK, by who gives the exam. The app never says which exam or level somebody needs. Read them again with LIST in lib/exams.ts. */
const SETTLEMENT: Record<Brief['settlement'], ComponentChildren> = {
  trinity: <><p>Trinity says: <b>Grade 5</b>, level B1, is for applications to settle before 26 March 2027. <b>Grade 7</b>, level B2, is for applications from that day on.</p>
    <p>The rules on GOV.UK ask for level B2 on most routes from 26 March 2027. Some routes are different: Trinity says that people on the BN(O), HM Armed Forces and Domestic Worker (private household) routes still need level B1. For citizenship, they ask for level B1 or higher.</p></>,
  languagecert: <><p>The rules on GOV.UK ask for level <b>B1</b> in speaking and listening on most routes <b>if you apply before 26 March 2027</b>, and level <b>B2</b> if you apply on that day or later. The day of the application counts, not the day of the test. This exam is level B1.</p>
    <p>Some routes are different. For BN(O) settlement, the rules still say B1. Trinity, which also gives exams for settlement, says that people on the HM Armed Forces and Domestic Worker (private household) routes still need level B1 too.</p>
    <p>For citizenship, the guide on GOV.UK still says B1 or higher.</p>
    <p>A test counts for two years before you apply. There are special rules for older tests on GOV.UK. We read all of this on {RULES_READ}.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p></>,
  general: <><p>The rules on GOV.UK ask for level <b>B2 in speaking and listening</b> on most routes to settle, if you apply on 26 March 2027 or later. The day of the application counts, not the day of the test.</p>
    <p>All the B2 tests on the GOV.UK list have four skills, and this is one of them. <b>This app does not know if your scores for reading and writing count too.</b></p>
    <p>LanguageCert’s own website presents this test for work visas, and for settlement it shows only its B1 test in speaking and listening. <b>Ask LanguageCert or UK Visas and Immigration before you book.</b></p>
    <p>A test counts for two years before you apply. We read all of this on {RULES_READ}.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://selt.languagecert.org/">LanguageCert: which test for which visa</Out></p></>,
  academic: <><p>LanguageCert’s own website presents this test for the Student visa: level B1 for courses below degree level, and level B2 for a degree or higher. A university can ask for more, so <b>ask yours before you book</b>. The GOV.UK list does not say that the test is only for students.</p>
    <p>The rules on GOV.UK ask for level <b>B2 in speaking and listening</b> on most routes to settle, if you apply on 26 March 2027 or later. The day of the application counts, not the day of the test.</p>
    <p>All the B2 tests on the GOV.UK list have four skills, and this is one of them. <b>This app does not know if your scores for reading and writing count too.</b> Ask LanguageCert or UK Visas and Immigration before you book.</p>
    <p>A test counts for two years before you apply. We read the rules on {RULES_READ}, and LanguageCert’s website on 30 December 2026.</p>
    <p>The Home Office plans a new test in place of today’s. We found no date.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://selt.languagecert.org/academic-b1-c2-test">LanguageCert about this test</Out></p></>,
  ukvi: <><p>There are two versions, General Training and Academic. The speaking and the listening are the same in both. IELTS says that UK Visas and Immigration accepts both. A university, an employer or a professional body may want one of them, so <b>ask them before you book</b>.</p>
    <p>For a visa it must be “IELTS for UKVI”, at an approved centre.</p>
    <p>The rules on GOV.UK ask for level <b>B2 in speaking and listening</b> on most routes to settle, if you apply on 26 March 2027 or later. The day of the application counts, not the day of the test.</p>
    <p>This test has four skills. <b>We do not know if your scores for reading and writing count too.</b> Ask UK Visas and Immigration before you book.</p>
    <p>A test counts for two years before you apply. We read all of this on 29 December 2026.</p>
    <p>The Home Office plans a new test in place of today’s. We found no date.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration">IELTS about its tests for UK visas</Out></p></>,
  pte: <><p>Pearson presents this test for work and study visas. For settlement, family visas and citizenship it presents another one, PTE Home, which goes up to level B1. A university or an employer can ask for more than the visa does, so <b>ask yours before you book</b>.</p>
    <p>The rules on GOV.UK ask for level <b>B2 in speaking and listening</b> on most routes to settle, if you apply on 26 March 2027 or later. The day of the application counts, not the day of the test.</p>
    <p>All the B2 tests on the GOV.UK list have four skills, and this is one of them. <b>This app does not know if your scores for reading and writing count too.</b> Ask Pearson or UK Visas and Immigration before you book.</p>
    <p>A test counts for two years before you apply. We read all of this on 30 December 2026.</p>
    <p>The Home Office plans a new test in place of today’s. We found no date.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://www.pearsonpte.com/pte-academic-ukvi/">Pearson about this test</Out></p></>,
  'pte-home': <><p>Pearson presents this test for settlement and citizenship. Some routes are different from what the top of this page says: for settlement on the BN(O) and HM Armed Forces routes, the rules still say B1.</p>
    <p>A test counts for two years before you apply. We read the list on {CHECKED}, and the rules on {RULES_READ}.</p>
    <p>The Home Office plans a new test in place of today’s. We found no date.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://www.pearsonpte.com/pte-home/">Pearson about PTE Home</Out></p></>,
  'gese-2': <>{SETTLE_A1}
    <p><Out href="https://www.trinitycollege.com/qualifications/SELT/A1-GESE-grade-2">Trinity about GESE Grade 2</Out></p></>,
  'gese-3': <>{SETTLE_A2}
    <p><Out href="https://www.trinitycollege.com/qualifications/SELT/A2-GESE-grade-3">Trinity about GESE Grade 3</Out></p></>,
  'pte-home-a1': <>{SETTLE_A1}
    <p><Out href="https://www.pearsonpte.com/pte-home/pte-home-a1/">Pearson about PTE Home A1</Out></p></>,
  'pte-home-a2': <>{SETTLE_A2}
    <p><Out href="https://www.pearsonpte.com/pte-home/pte-home-a2/">Pearson about PTE Home A2</Out></p></>,
  psi: <><p>GOV.UK names PSI only for people who take their test outside the UK. If you are in the UK now, you need another test.</p>
    <p>The rules on GOV.UK ask for level <b>B2 in speaking and listening</b> on most routes to settle, if you apply on 26 March 2027 or later. The day of the application counts, not the day of the test.</p>
    <p>All the B2 tests on the GOV.UK list have four skills, and this is one of them. <b>This app does not know if your results for reading and writing count too.</b> Ask PSI or UK Visas and Immigration before you book.</p>
    <p>A test counts for two years before you apply. We read the list on {CHECKED}, and the rules on {RULES_READ}.</p>
    <p>The Home Office plans a new test in place of today’s. We found no date.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://skillsforenglish.com/">Skills for English, the website of the test</Out></p></>,
  'psi-b1': <><p>GOV.UK names PSI only for people who take their test outside the UK. If you are in the UK now, you need another test.</p>
    <p>The rules on GOV.UK ask for level <b>B1</b> in speaking and listening on most routes to settle <b>if you apply before 26 March 2027</b>, and level <b>B2</b> if you apply on that day or later. The day of the application counts, not the day of the test. This exam is level B1.</p>
    <p>PSI gives this test at level B1 with four skills, and also with speaking and listening only. <b>This app does not know which of the two you need, or if either counts for you.</b> Ask PSI or UK Visas and Immigration before you book.</p>
    <p>A test counts for two years before you apply. We read the list on {CHECKED}, and the rules on {RULES_READ}.</p>
    <p>The Home Office plans a new test in place of today’s. We found no date.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p>
    <p><Out href="https://skillsforenglish.com/">Skills for English, the website of the test</Out></p></>,
  ielts: <><p>Some routes are different. For settlement on the BN(O) and HM Armed Forces routes, the rules still say B1.</p>
    <p>A test counts for two years before you apply. We read all of this on {RULES_READ}.</p>
    <p><Out href="https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-koll">One of the rules: Appendix KoLL</Out></p></>,
  skills: <><p>On the list, this exam is <b>“Integrated Skills in English II”</b>, level B2, with a pass in reading, listening, speaking and writing. It counts only as the version “Secure English Language Test for UKVI”, at an approved centre in the UK, and for two years before you apply.</p>
    <p>The rules on GOV.UK ask for level B2 in speaking and listening on most routes to settle from 26 March 2027. Many people therefore need only an exam in speaking and listening, which is shorter. This one tests reading and writing too, which some visas ask for.</p>
    <p>The Home Office plans to replace all these tests with one new test. When it starts was not yet known on 27 December 2026.</p></>,
};
/** The whole text, at the end of the page about the exam. What the list says, and the link to it, are at the top of that page. */
export const Settlement = ({ of }: { of: ExamId }) => { const about = BRIEF[of]; return about && (
  <section class="card"><h2>{SETTLE}</h2>{SETTLEMENT[about.settlement]}
    <p>Rules and lists change. <b>Before you book, check on GOV.UK</b> which level you need and which tests are accepted. This app cannot tell you.</p>
    <p><Out href="https://www.gov.uk/english-language">English language rules on GOV.UK</Out></p></section>); };
/** The same for Home, in a few lines: the level and the date, what is in doubt, and the list. */
export const Settling = ({ of }: { of: ExamId }) => { const about = BRIEF[of], e = offered(of); return about?.use ? (
  <section class="card"><h2>Who is this test for?</h2>{about.use}
    <p>This test was on the GOV.UK list of approved tests on {CHECKED}. Rules and lists change.</p>
    <p><b>Look at GOV.UK before you book.</b> This app cannot tell you which test you need.</p>
    <p><a class="onward" href="#/exam">More about this test, and the links <Icon name="next" size={18} /></a></p></section>) : about && (
  <section class="card"><h2>{SETTLE}</h2>
    <p>Most routes ask for level <b>B2</b> in speaking and listening <b>if you apply on 26 March 2027 or later</b>{e.level === 'B1' && ', and B1 before that. This exam is level B1'}. Some routes are different.</p>
    {about.doubt && <p>{about.doubt}</p>}
    <p>{unlisted(e) ?? `This exam was on the GOV.UK list of approved tests on ${CHECKED}. Rules and lists change.`}</p>
    <p><b>Before you book, check on GOV.UK</b> which level and which test you need. This app cannot tell you.</p>
    <p><a class="onward" href="#/exam">More about settling, and the links <Icon name="next" size={18} /></a></p></section>); };
