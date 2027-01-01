# More exams: the plan

What the app offers now, and what comes next. Facts about an exam are checked on the provider's own site and on GOV.UK before any content is written.
Until then they are marked "to check".

## Order

1. Trinity GESE Grade 7 (B2) and Grade 5 (B1): in the app.
2. LanguageCert International ESOL SELT B1 (Speaking & Listening): in the app. Its kinds of task are for later exams too.
3. Trinity ISE II (B2), all four skills: in the app. It is the first exam with reading and writing. Facts and sources: [ISE-2.md](ISE-2.md).
4. IELTS Life Skills B1: done. No person has listened to its sounds yet, and no teacher has read its content.
5. LanguageCert General SELT (one test for A2 to C1, practised at B2): **all four skills are in the app.** No person has listened to all of its sounds yet, and no teacher has read its content.
6. A1 and A2, for family visas. GESE Grade 2 (A1) and Grade 3 (A2): in the app, each with four exercises and a mock exam. No person has listened to their sounds yet, and no teacher has read their content. Then LanguageCert and IELTS Life Skills. Needs simpler wording of the app, pictures, and general practice at these levels.
7. PTE Home A1, A2 and B1: in the app with all their kinds of question and a mock exam each. Who needs A1 and A2: [GOV.UK about English for a family visa](https://www.gov.uk/uk-family-visa/knowledge-of-english), read on 1 January 2027, and [Pearson's page about A2](https://www.pearsonpte.com/pte-home/pte-home-a2/), read on 31 December 2026. The two agree. A1 is also for a [sportsperson](https://www.gov.uk/sportsperson-visa/knowledge-of-english) and a [representative of an overseas business](https://www.gov.uk/representative-overseas-business/knowledge-of-english), read on 1 January 2027. No person has listened to its sounds or tried its pictures yet, and no teacher has read its content.
8. IELTS for UKVI (General Training and Academic, practised at B2): **all four skills are in the app**, with two sets for the listening and three papers for each section of each reading. Academic has a reading and a first writing task of its own, eight charts and processes to describe. No person has listened to its sounds yet, and no teacher has read its content. Before each step, read the lists on GOV.UK again and look for news about the new test that the Home Office plans.
9. LanguageCert Academic SELT (one test for B1 to C2, practised at B2): **all four skills are in the app**. The listening has two sets, the reading has three papers for each part, and the writing eight tasks for each. No person has listened to its sounds yet, and no teacher has read its content.
10. PTE Academic UKVI (one test for B1 to C2, practised at B2): all four skills are in the app, with 300 items of 23 kinds. Each of its three sections, and all of the test, is there as a mock exam with a clock. No teacher has read its content yet.
11. Skills for English UKVI by PSI. **B1 and B2 have all four skills in the app.** Both levels are one entry in the list. At each, the listening has three sets, the reading three papers for each part, and the writing six tasks for each. On the GOV.UK list only for tests outside the UK, which has a tag of its own. No person has listened to its sounds yet, and no teacher has read its content.
12. C1 and C2 after that.

## Catalogue

- One small list of exams, `src/app/lib/exams.ts`: id, provider, name, level, skills, minutes, whether it was on the GOV.UK list and on which date.
- Choosing: exams by provider, the easiest first. A row is a name and tags: level, minutes of the whole exam, skills. Only what is unusual has a tag of its own: “Incomplete”, not on the GOV.UK list, and where the exam can be taken if that is not everywhere (`where`). The app says what the list says, never what a person needs.
- Exam ids are plain names (`gese-5`, `languagecert-b1`). A test with many levels has one id.
- Each exam has its own content file and sound folder; only the chosen exam's sounds are fetched. At most 300 sound files for one spoken meeting, 400 if both also ask and a recording is heard (ISE II has 394), and 17,000 files in all (Cloudflare allows 20,000).
- Not shared: examiner lines, tasks, checklists, mock exam. Shared: general practice and phrases, by level.

## Kinds of task

A kind has a plain name, `Phase` in `src/app/lib/types.ts`, and is stored under it. The name says what the learner does, never which exam or which part it is, so that the next exam can use it.

| Kind | In the code | Used by | In the app |
|---|---|---|---|
| Prepared topic | `topic` | GESE 4 and up, ISE | yes |
| Learner leads with questions | `interactive` | GESE 7 and up, ISE II | yes |
| Conversation on a subject | `conversation` | GESE, ISE, IELTS (a discussion that goes on from the talk) | yes |
| Short questions about yourself | `personal` | LanguageCert, IELTS Life Skills (then the two ask each other), IELTS (several about each subject) | yes |
| Role play | `roleplay` | LanguageCert | yes |
| Decide together from pictures or cards | `decide` | LanguageCert, IELTS Life Skills with a partner | yes; the app's examiner or partner has fixed lines, said openly |
| Listen twice, answer aloud | `listening` | LanguageCert | yes; the learner compares the answers |
| Listen twice, choose or write the answer | `finish`, `dialogues`, `notes`, `debate` | LanguageCert General and Academic | yes; the app marks it, because every question has a right answer |
| Listen twice, make notes, report aloud | `report` | ISE II | yes; the learner compares the points |
| Read a short text aloud, then answer | `aloud` | LanguageCert General and Academic | yes; the learner and an example one after the other, no score |
| Short talk on a surprise subject | `talk` | LanguageCert B1 and General, IELTS Life Skills, IELTS (from a card), LanguageCert Academic (from a figure) | yes |
| Hear the partner's talk, then ask about it | `ask` | IELTS Life Skills | yes; the partner has fixed lines |
| Two short recordings, with choices and details | `recordings` | IELTS Life Skills | yes; the learner compares the answers |
| Discuss something with a partner | `discuss` | IELTS Life Skills | yes; the partner has fixed lines |
| Tap what the examiner asks for, in a picture or on a card | `show` | GESE 2 and 3 | yes; the app marks it, because every request has one right answer. It needs no microphone |
| Questions about a picture | `look` | GESE 2 and 3 | yes; the learner compares, no score |
| Ask the examiner a question | `question` | GESE 2 and 3 | yes; the learner taps what it was about, and the examiner answers |
| Talk from a picture | `picture` | PTE Home | yes; the learner compares, no score |
| Repeat a sentence | `repeat` | PTE Academic, PTE Home | yes; the learner compares, no score |
| Retell a story | `retell` | PTE Academic (a talk), PTE Home | yes; the learner compares, no score |
| A story or a conversation, and questions about it | `hear-answer` | PTE Home | yes; spoken or typed |
| Read one long text: titles, true statements, gaps, or a, b, c, d | `reading` | ISE II, LanguageCert General and Academic, other four-skills tests (to check) | yes; the app marks it, because every question has a right answer |
| Read several short texts: which text, true statements, gaps | `texts` | ISE II, LanguageCert General and Academic | yes, marked too |
| Choose a word, or a missing sentence | `words`, `missing` | LanguageCert General and Academic | yes; the app marks it, because every question has a right answer |
| Write from texts, about a short one, or about a figure | `sources` | ISE II, LanguageCert General, LanguageCert Academic (a figure) | yes; time, word count, checklist and model answers, but no grade |
| Write about a subject: letter, essay, report, story | `writing` | every four-skills test | yes, the same way |

The first three have their own course in `practice.ts` and `mock.ts`. The spoken ones after them follow a **script** (`src/app/lib/script.ts`): a list of moves, each with the lines of the
examiner and what comes after them (the learner answers, a silence, or the next move at once). One exercise and the same part of the mock exam run the same
script. A new spoken kind needs a script, its checks in `scripts/check-exam.ts` and what lies on the table while it runs (`src/app/screens/Kinds.tsx`).

**Reading and writing are not spoken, so they are not scripts.** They are the four `PAPERS` in `types.ts`. Their screens are `src/app/screens/Paper.tsx` (the desk, one exercise, the mock exam) and
`Sheets.tsx` (texts, questions, results, the sheet to write on). Marking and counting are in `src/app/lib/paper.ts`, without a screen, and `scripts/check-paper.ts` checks the content.

**An exam with two sittings has two mock exams.** `mock` in the content is the spoken one, with an examiner. `paper` is the one on paper: all its parts lie on the desk at once, in any order, under one clock. Only
the time for the whole is fixed. The minutes for each part are advice, as in ISE. When the time is over, the work is handed in by itself. The clock is that of the device, so it is right after the screen was off.

A saved practice holds `score` (how many right, of how many) or `words` (how many written), and the time. **Never an answer and never a text**: they are in memory until the page is left, and leaving asks first.


Reading texts and questions are our own, never copied from a test. Every question is checked: one right answer only, found in the text. The app shows how many were right and why, never a level or a pass.
Writing is judged by the learner against a checklist and model answers. The app counts words and time, which is certain, and says openly that it does not grade. The text itself is never saved.

## Not promised

Scores, pass or fail, machine scoring like Pearson's, how a real partner behaves, a grade for writing.

## Before an exam is published

Format checked against the provider's current documents, with link and date. The page says what is not covered. Sound for every line and a full mock exam at the official times. A checklist for each part. The list status with its date. Tried offline. Whether a teacher has read it is said openly.
