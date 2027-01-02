# Exam content and audio

The content of each exam is one file, `content/<exam>.json`, in the format described in [PLAN.md](PLAN.md).
All of it is original. Ids are permanent: change the text of a line, never its id.

- `greeting`: hello, a first question, then the start of the topic, in that order.
- `closing`: chosen by id. `closing-to-interactive` and `closing-to-conversation` open the next phase,
  `closing-next-subject` changes subject inside the conversation, then `closing-end` and `closing-goodbye`.
- `mock`: the parts of the full mock exam, in order, with their minutes, the ids of the lines that lead into them, and exercises for the
  checklist items. An `item` has the same words as in the checklist. `npm run validate` checks both.
- GESE Grade 5 has no `interactive` part. It has more lines for the topic, because the examiner leads it: `openers` pick one of the five
  points on the form (the app shows which, because the line cannot say it), in the order of the list. `advice` is for the learner to read before the topic. `answers` reply to the question
  that the learner must ask. In the conversation, `intro` names the subject and comes after the linking line, and `clarify` asks what an answer meant. It fits any answer of a sentence or more, but not “no” or “I don't know”.
- LanguageCert B1 has none of the three parts of GESE, but five that follow a script: `personal`, `roleplay`, `decide`, `listening` and `talk` ([PLAN.md](PLAN.md) has their fields).
  The app cannot understand an answer, so every line must suit any sensible one. In a role play, `reply` is the examiner's second turn and has to fit whatever the learner said first.
  In `decide`, the learner taps the idea that was talked about and hears its `line`, and `other` when it is anything else. In `listening`, each question has one answer, and `quote` is copied from the text,
  which `npm run validate` checks. A talk names in `after` the listening text whose subject it goes on with.
- IELTS Life Skills B1 is taken by two, and the app plays the other candidate, `partner`. A line that is not the examiner's says whose it is: `"by": "partner"` or `"by": "recording"`. The checks ask for it wherever the partner speaks. The general lines (`other`) fit any answer, so they never begin with praise, and what the partner asks after a talk is not what the subject of the talk already asks for.
  In `personal` (`together`), `ask` and `discuss` the learner taps what the turn was about and hears that `reply`, or one of `other`. A reply covers its whole subject, so that it fits any question about it, and where the two talk to each other it ends with a question back.
  In `recordings` the questions about the details are heard before the second time. Alone, the learner answers all six. In the full exam it is three, and the partner's lines answer the rest. The `theme` of the recordings is also that of the plan and of the discussion.
- LanguageCert General has all four skills here, so it has no `partly`: that field is for an exam with a skill missing. In `aloud`, `text` is what the learner reads, and its sound is only the example that is played afterwards. The first question about a text is always the same one (`aloud.main`): what the text is mainly about. `main` in each text is a good answer to it, 40 to 50 words in the learner's own words, with nothing that the text does not say.
  After that each text has three questions, and each talk has three too. They ask for an opinion, for other people, or for “what if”, and never for something that the text, its `main` or a good talk has already said. The next line never judges the last answer. In a text, only a year may be in figures. No subject or situation is one of LanguageCert's own.
  `apart` lists what is about the same thing in different parts, with the ids of texts, situations, subjects of talks, questions, or whole areas of questions. Only one of each group comes in a mock exam. Look for such pairs whenever something is added.
  The mock exam of all four skills uses the same list, for the two exams of LanguageCert with four skills and IELTS for UKVI. So a group can also hold a recording, a text to read or a writing task. **Whoever adds a listening set, a text or a task checks `apart` across all skills**, and adds a pair only where both are about the same thing. A pair within one skill does nothing in the listening, the reading or the writing: write each set so that nothing in it comes twice.
- ISE II has the three parts of GESE, `report`, and four on paper: `reading`, `texts`, `sources` and `writing`. In its topic the learner may ask the examiner something, so `answers` hold the replies.
  Its `closing` ids are `closing-to-task`, `closing-to-conversation` and `closing-to-listening`. The people, places and figures in its texts are invented, and the app says so.
- In each interactive task, the first line of `other` suits an unexpected question. The next ones suit a suggestion
  or a comment.
- The examiner's lines in a model talk are the same as in the task, so they agree with the practice.
- The topic's model text has paragraphs, separated by an empty line.

## Checking an exam

`npm run validate` checks every exam: the format, the ids, the amounts, the length of sentences and the sound files. For Grade 5 it also stops at

- a word of the examiner or of a model answer that is not in `scripts/words-gese-5.txt`. A subject's own useful words are allowed in its
  model answers. Add a word only if a B1 learner knows it.
- a subject that does not need all six functions of the grade, because the exam asks about two subjects only.
- a line of the examiner about health, money, papers, beliefs or politics.

For ISE II it stops at more than that (`scripts/check-paper.ts`):

- a question whose `proof` is not word for word in its text, a typed answer that is not in `accept` or has more than three words, and a sentence that gives its own answer away.
- letters that are not spread evenly, shares that do not make a whole, and texts, transcripts and model answers of the wrong length.
- a short form such as “don't” in a formal text, and a model answer that copies seven words in a row from the texts.

It cannot tell whether a line is natural or an answer is really B1. Read everything again after a change, and read the follow-ups after a
“yes”, a “no” and “I don't know”: each must still make sense.

## The listening with marked answers (LanguageCert General)

LanguageCert General has four sets. `test/fixture/heard.ts` is a complete made-up example, `src/app/lib/types.ts` has the types, and `scripts/check-heard.ts` has every rule below. An exam has all of `finish`, `dialogues`, `notes`, `debate` and `heard`, or none of them. Without the reading and the writing, `partly` is then `{ here: 'speaking and listening', missing: ['reading', 'writing'], … }`.

- Each of the four parts is `{ items: Listen[] }`: `id`, `title`, `subject`, `level` (B1, B2 or C1), `recording` and `questions`. Only `dialogues` have a `context`, a line that begins with “You hear”.
- `recording`: `{ id, speakers: [{ sex, as? }], turns: [{ by, text }] }`. The id is the name of one sound file, so it has no folder and is used nowhere else. `by` counts from 0. `as` is what the transcript calls the person, in place of “Man” or “Woman”. Two speakers are always a woman and a man, and take turns.
- `questions` with choices: `{ type: 'choose', items: [{ id, n, ask, options, answer, why, not, proof, focus }] }`: three `options` without letters, `answer` is `a`, `b` or `c`, and `not` has a reason for each of the other two. `finish` has no `ask`, and its `proof` may be missing.
- `questions` of `notes`: `{ type: 'gaps', groups: [{ heading, items: [{ id, n, sentence, answer, accept, decoys, why, proof }] }] }`, one group of seven. `sentence` is a label with `___`. `accept` begins with `answer`. Every number is there in figures and in words. `decoys` are other things of the same kind that the talk names.
- A `proof` stands word for word in one turn. Those of the notes are in the order of the talk.

| Part | In a set | Turns | Words heard | Numbers |
| --- | --- | --- | --- | --- |
| `finish` | 7, each with 1 question | 3 | 18 to 32 | 1 to 7 |
| `dialogues` | 5, each with 2 | 5 to 9 | 120 to 175 | 8 to 17 |
| `notes` | 1 with 7 gaps | 1 to 12, one speaker | 470 to 510 | 18 to 24 |
| `debate` | 1 with 6 | 20 to 30 | 550 to 620 | 25 to 30 |

`heard` is `{ minutes: 35, parts, sets, lines }`, with 5, 12, 8 and 9 minutes for the parts, as in the exam. `here` is how long our own recordings of a part take, with their pauses, where that is not the same: the practice pages say this time. A set is `{ id, finish: [7 ids], dialogues: [5 ids], notes: id, debate: id }`; every item is in exactly one set, and a set never has one subject twice. `lines` are what the narrator says: `titles` (4), `rules` (1 to 3 lines for each part; the third says “thirty seconds”, the fourth “one minute”), `numbers` (“Conversation One.” to “Seven.”), `ends` (4) and `beep`, which is a tone and not speech. The app adds all pauses itself (`PAUSES` in `src/app/lib/listen.ts`), so no recording has silence at its start or end.

So that nobody can answer without listening, the check also looks at how long the choices are (the longest at most 1.6 times the shortest, or one word more), how often the right one is the longest or the shortest (at most 40% of a set), the letters (each 6 to 9 times in a set, never four in a row, 30% to 37% over all sets), words such as “always”, and whether wrong choices use words that are heard, at least one of them more than the right one.

A check cannot see everything, so other language models also answer each set twice: without the recordings, and with the transcripts. Luck gives about 8 of the 23 choices. Without the recordings the readers first found 19 to 21 in sets C and D, and 14 in A and B. After new choices, and new conversations in C and D, they found 8 to 14; with the transcripts, 30 of 30 in all four sets (30 December 2026). A few choices were changed a little after that. What helped: three choices that would each be right after another, equally likely recording, and a right one that is often the plain one.

## The reading (LanguageCert General)

There are four papers of each part in `content/languagecert-general.json`. Without the writing, `partly` would be `{ here: 'speaking, listening and reading', missing: ['writing'], … }`. While new ones are written they are in a file of their own, `{ "words": { "papers": […] }, "missing": …, "texts": …, "reading": … }`. Check such a file with

```sh
node scripts/try-reading.ts <file.json>
```

`test/fixture/read.ts` is a complete made-up example, and `scripts/check-reading.ts` has every rule below. Each part has papers, and every part has the same number of them. A mock exam takes one paper of each part, in any combination, so no two papers of any part may be about the same `subject`. A paper is `{ id, title, subject, texts, questions }`. Ids are permanent, and are used nowhere else in any exam. Learners see `title` in a list before they read, so it must give no answer away.

| Part | Texts | Words | Questions |
| --- | --- | --- | --- |
| `words` | one | 140 to 160, with its title and the right words | 1 to 6 `swap`, 7 to 11 `fill` |
| `missing` | one | 350 to 450, with the six right sentences, without the title | 12 to 17 `insert` |
| `texts` | four, A to D, each with another purpose | 100 to 140 each, 450 to 500 together | 18 to 24 `which` |
| `reading` | one | 450 to 550, with its title | 25 to 30 `choose` |

- A text is `{ title, text }`, and in `texts` it is `{ letter, text }`: no title and no kind, because a question may ask which text is a review. An empty line (`\n\n`) begins a paragraph. In `reading` the app numbers the paragraphs, so a question can say “In the second paragraph”.
- A gap is the number of its question in square brackets, with spaces around it: `They set off [7] dawn.` Other square brackets are not allowed. The gaps of `missing` stand between whole sentences, and never two together.
- Every question has `id`, `n`, `answer`, `why` and `not`. `why` says in short, plain English why the answer is right, and `not` why another one is wrong, by its letter. With choices, `not` has all the wrong ones. In `insert` and `which` it has those that somebody could really think of, at least one. The sentence that is left over must be in at least one `not`.
- `proof` is copied word for word from one paragraph. In `fill` it has the gap in it. In `insert` it is what the sentence goes on from or leads to, in the paragraph of the gap or in one beside it. In `which` it comes from the right text. `swap` has none.
- `focus`, only in `choose`, is what the question asks for, such as “reason”, “opinion” or “detail”, at most three times the same. Exactly one is “inferred”: its answer is meant and not said. The others are in the order of the text.

```json
{ "type": "swap", "items": [{ "id": "words-allotment-q1", "n": 1, "ask": "The council put off the meeting because of the snow.", "mark": "put off",
  "options": ["cancelled", "delayed", "left", "refused"], "answer": "b", "why": "To put something off is to do it later.",
  "not": { "a": "A cancelled meeting does not take place at all.", "c": "You leave a meeting when you go away from it.", "d": "To refuse is to say no." } }] }
{ "type": "fill", "items": [{ "id": "words-allotment-q7", "n": 7, "options": ["at", "in", "on"], "answer": "a", "why": "We say 'at dawn'.",
  "not": { "b": "'In' goes with 'the morning'.", "c": "'On' goes with a day." }, "proof": "They set off [7] dawn." }] }
{ "type": "insert", "options": [{ "letter": "A", "text": "Neither of them had brought a key." }], "items": [{ "id": "missing-ferry-q12", "n": 12, "answer": "A",
  "why": "'Them' is Rosa and her uncle, and without a key they had to wait.", "not": { "E": "Nobody has spoken yet, so there is no 'reply'." }, "proof": "Rosa and her uncle found the gate locked." }],
  "unused": { "letter": "E", "why": "It speaks of a reply, and nobody in the text asks for one." } }
{ "type": "which", "items": [{ "id": "texts-repair-q18", "n": 18, "text": "Which text wants its readers to give some of their time?", "answer": "C",
  "why": "It asks for helpers on two evenings a month.", "not": { "A": "It asks for money, and not for time." }, "proof": "Could you spare two evenings a month?" }] }
{ "type": "choose", "items": [{ "id": "reading-bakery-q25", "n": 25, "ask": "Why did Dina leave the bank?", "options": ["She had too little to do.", "She was offered more money.", "She disagreed with her manager."],
  "answer": "a", "why": "She counted the minutes, because there was no work.", "not": { "b": "Her new job paid less.", "c": "She liked her manager." }, "proof": "By eleven I had usually finished", "focus": "reason" }] }
```

The examples are shortened: 6 `swap`, 5 `fill`, 6 `insert` with 7 sentences, 7 `which` and 6 `choose` make one paper of each part. Use straight quotes in the content, also in `why`: the check stops at curly ones.

So that nobody can answer without reading, the check also looks at

- the letters: in `swap` each at most twice, in `fill` one or two times, in `which` and `choose` one to three times, never the same three times in a row. Over all papers each is right in 30% to 37% of the questions with three choices, and in 20% to 30% of those with four.
- lengths: the longest choice has at most 1.6 times the words of the shortest, or one more. The right one is the longest at most twice in a kind of question, and the shortest at most twice. The sentence that is left over is neither.
- words: in `choose`, every wrong choice has a word of the text, and at least one has as many as the right one. In `which`, the right text has the most words of the question in at most three of seven. A missing sentence has no four words in a row that are in the text. “Always” and “only” are not just in wrong choices.
- “a” and “an” before a marked word or a gap: every choice must fit after it.
- the missing sentences: they are not in the order of the gaps, and each paper leaves over another letter.

It cannot tell whether two answers are right. In `swap`, each wrong word must make the sentence wrong or change its meaning. In `insert`, try all seven sentences in all six gaps. Then give every question to a reader who does not have the key, as for the choices in the general practice below. All texts are our own: read the official papers for their kind, and take no sentence, person or subject from them.

## The writing (LanguageCert General)

The tasks go into `sources` (part 1) and `writing` (part 2) in `content/languagecert-general.json`. With them the app has all four skills, so `partly` goes, and `paper` gets two more parts: `{ "phase": "sources", "minutes": 18, "name": "Write about a short text" }` and `{ "phase": "writing", "minutes": 27, "name": "Story, email or article" }`, 95 minutes in all. The minutes for each part are our advice: the exam gives 45 for both. While tasks are written they are in a file of their own, `{ "sources": { "tasks": […] }, "writing": { "tasks": […] } }`. Check it with

```sh
node scripts/try-writing.ts <file.json>
```

`test/fixture/write.ts` is a complete made-up example, and `scripts/check-writing.ts` has every rule below. There are at least eight tasks of each part. A mock exam takes one of each, in any combination, so no two tasks may be about the same `subject`. Ids are permanent, and are used nowhere else in any exam.

| Part | Kind (`genre`), at least three of them | `words` |
| --- | --- | --- |
| `sources`: with a short text and three points to write about | `formal email`, `formal letter`, `report`, `review` | `[100, 150]` |
| `writing`: informal, with no text | `informal email` (at least two), `story`, `article`, `description` | `[150, 200]` |

LanguageCert's handbook names a short letter, an email or a report for part 1, neutral or formal, to a reader that the task names. Both practice tests of 2023 have a review for a website there, of a place that an advertisement describes. One of them has an essay about the writer's own life in part 2, which the handbook does not name, so we have none.

Every task has `{ id, title, subject, genre, prompt, words, checklist, model }`, and one in `sources` has `given` and `cover` too.

- `prompt` is 8 to 50 words. It says what happened, what to write and for whom. It does not say how many words to write, and in `sources` not the three points either: the app shows both.
- `given` is `{ title, text }`: a short text such as an advertisement, a notice or a letter, 30 to 90 words with its title. It is not always a letter to answer. `\n` begins a line, and `\n\n` a paragraph.
- `cover` has exactly three `{ point, proof }`. `point` is what the learner must write about, 2 to 12 words, as in “the food and drink”. `proof` is 4 to 30 words copied from the model answer: the place where it does so.
- `checklist` has 5 to 8 sentences of 3 to 16 words that a learner can tick, such as “I wrote about all three points.” Together they are about what the examiners look at: the task, the grammar, the words and the spelling, and the order with its punctuation. Use the same sentence in several tasks where it fits: the app counts what is often left out.
- `model` is a good answer at about B2, within the limits of the task, in 2 to 6 paragraphs, or up to 7 in a letter or an email, where the greeting and the goodbye count too. It never has seven words in a row from the task, except a title or a sentence that the task gives in quotation marks. A letter or an email begins with a greeting. A formal text or a report has no short forms, and an informal email has some. A review may have them.
- There are no web addresses, email addresses, long numbers or real names of businesses.

```json
{ "id": "reply-pool", "title": "The new pool", "subject": "swimming pool", "genre": "review",
  "prompt": "You went to this pool last week. Write a review of your visit for a website about the town.",
  "given": { "title": "Swim at Marlow Baths", "text": "Our new pool is open every day…" },
  "cover": [{ "point": "how clean the place was", "proof": "the changing rooms were spotless" }, …],
  "words": [100, 150], "checklist": ["I wrote about all three points.", …], "model": "…" }
```

## The writing of IELTS for UKVI (General Training)

The tasks go into `sources` (the letter, Task 1 in the exam) and `writing` (the essay, Task 2) in `content/ielts-ukvi.json`, with a plan of their own: `"paper": { "minutes": 60, "each": true, "parts": [{ "phase": "sources", "minutes": 20, "name": "Write a letter" }, { "phase": "writing", "minutes": 40, "name": "Write an essay" }] }`. The names of the two fields are older than this exam. The 20 and 40 minutes are the advice of IELTS itself. While a skill is missing, `partly` says which: `{ "here": "speaking and writing", "missing": ["listening", "reading"], "minutes": 165 }`. New tasks are written in a file of their own, `{ "sources": { "tasks": […] }, "writing": { "tasks": […] } }`. Check it with

```sh
node scripts/try-writing.ts --exam ielts-ukvi <file.json>
```

`withLetters` in `test/fixture/write.ts` is a complete made-up example, and `scripts/check-writing.ts` has the rules. There are at least eight letters and eight essays. A mock exam takes any letter with any essay, so no two tasks may have the same `subject`. Ids are permanent, and are used nowhere else in any exam.

| Field | Letter (`sources`) | Essay (`writing`) |
| --- | --- | --- |
| `id` | begins with `letter-` | begins with `essay-` |
| `title`, `subject` | 1 to 6 words with no full stop, and 1 to 4 words | the same |
| `genre` | `letter` | `essay` |
| `style` | `personal`, `semi-formal` or `formal`, at least two of each | not there |
| `prompt` | one paragraph of 15 to 60 words: the situation, and to whom to write | one paragraph of 20 to 70 words: an opinion, an argument or a problem, and what to discuss |
| `cover` | exactly three `{ point, proof }` | not there |
| `words` | `[150]`: at least 150, with no most | `[250]` |
| `checklist` | 5 to 8 sentences of 3 to 16 words | the same |
| `model` | 150 to 210 words, 3 to 8 paragraphs with the greeting and the goodbye | 250 to 330 words, 4 to 6 paragraphs |

- The most for a model answer is our own rule. IELTS sets no most, but a much longer text takes more time than there is.
- `prompt` does not say how many words or minutes, because the app shows both. In a letter it does not list the points, and it does not name the style: the learner has to see that from the reader, as in the exam. The app says it only afterwards.
- `point` has 3 to 14 words, and begins with a verb in small letters: “explain why you left the bag there”. The app shows the points under “In your letter:”. `proof` is 4 to 30 words copied from the model answer.
- `model` is whole connected text at about B2, with no notes, lists or headings, because a text can lose points for them. A letter has no address and begins with “Dear”. Only a personal one can begin with “Hi” or “Hello”. A formal letter and an essay have no short forms, a personal letter has some, and a semi-formal one may. It never has seven words in a row from its own `prompt` or `cover`.
- All texts are our own, and so are their subjects. Take none from the examples of IELTS. Use straight quotation marks and apostrophes, and no addresses, long numbers or real names of businesses.

## The first writing task of IELTS Academic

`chart` in `content/ielts-ukvi.json` is `{ "tasks": [...] }`: a graph, a chart, a table or a process to describe in a report. The essay is the same as in General Training. In `paper.academic` it adds `{ "phase": "chart", "minutes": 20 }` and `{ "phase": "writing", "minutes": 40, "name": "Write an essay" }` after the reading. This checks drafts:

```sh
node scripts/try-chart.ts <file.json> …
```

`test/fixture/charts.ts` is a complete made-up example, and `scripts/check-charts.ts` has every rule. A task is `{ id, title, subject, genre, prompt, figures, features, words, checklist, model }`. `id` begins with `chart-`, `genre` is “report” and `words` is `[150]`. There are at least 6 tasks with at least 4 of the 5 kinds of figures, and no `subject` is also that of a letter or an essay.

- `figures`: one or two. The app draws them from the numbers, in `src/app/ui/Figures.tsx`, and puts the same numbers in a table. All of them are invented, and the page says so. Values are 0 or more, with at most one decimal.

| Figure | Fields | Limits |
| --- | --- | --- |
| `line` | `title`, `unit`, `across`, `series: [{ name, values }]` | 4 to 8 labels of up to 8 letters, 1 to 4 lines |
| `bar` | the same | 2 to 6 labels of up to 22 letters, 1 to 3 bars for each |
| `pie` | `title`, `unit: "%"`, `parts: [{ name, value }]` | 3 to 6 parts that make 100 |
| `table` | `title`, `head`, `rows` | 2 to 4 columns, 3 to 7 rows, up to 22 letters in a cell |
| `steps` | `title`, `steps: [{ name, text }]`, `round?` | 5 to 9 steps. `round: true` where the last leads back to the first |

A `line` or `bar` whose labels are times can have two more fields:

- `from`: the index of the first label that is a forecast, counted from 0. The label before it is “now”. A forecast has at least two labels, and before it there are at least two for `line` and one for `bar`.
- `events`: 1 to 4 `{ at, text }`, in order and at least 1 apart. `at` is the index of a label, or the half between two, such as 1.5. `text` has up to 70 letters and no full stop.

- `features`: 3 to 5 `{ point, proof }`, what a good text says. The first is the overview, and names it. `proof` is copied from the model answer. The page shows them only afterwards.
- `prompt`: one paragraph of 10 to 45 words. `model`: 150 to 210 words in 3 to 5 paragraphs, with no short forms, no “I” and no reasons. Each number in it stands in the figures, or is the sum or the difference of two of their values.

## The reading of IELTS for UKVI (General Training)

Three sections go into `everyday`, `workplace` and `article` in `content/ielts-ukvi.json`, each `{ "papers": […] }` with the same number of papers. A mock exam takes one paper of each, in any combination, so no two papers may be about the same `subject`. New ones are written in files of their own, with one paper, one section or everything. This checks them, several files together:

```sh
node scripts/try-reading.ts --exam ielts-ukvi <file.json> …
```

`test/fixture/sections.ts` is a complete made-up example with every kind of question, and `scripts/check-sections.ts` has every rule. Ids are permanent.

| Section | Questions | Texts | Words, with titles | Always has |
| --- | --- | --- | --- | --- |
| `everyday` | 1 to 14 | 2 or 3 short ones, such as notices and advertisements | 650 to 725, each text 150 to 420 | `agree` |
| `workplace` | 15 to 27 | 2 about work, such as rules, training or an application | 700 to 775, each text 300 to 450 | `gaps` |
| `article` | 28 to 40 | 1 of general interest | 800 to 875 | `match` and `choose` |

Together that is 40 questions and 2,150 to 2,375 words. IELTS says how many questions there are, but not how many each section has: 14, 13 and 13 are ours, and so are the 20 minutes for each. The plan is `"paper": { "minutes": 120, "each": true, "parts": [{ "phase": "everyday", "minutes": 20 }, { "phase": "workplace", "minutes": 20 }, { "phase": "article", "minutes": 20 }, …the two of the writing] }`. With all four skills in the file, `"whole": 165` takes the place of `partly`: IELTS names 165 minutes for the exam, and the parts make 163.

A paper is `{ id, title, subject, texts, questions }`. Learners see `title` in a list before they read, so it must give no answer away.

- **A text** is `{ letter, kind?, title, text, lettered? }`. `letter` is “1”, “2” or “3” in the order of the texts, and is left out in `article`. `kind` is what it is, in small letters, such as “notice”. An empty line (`\n\n`) begins a paragraph, and `\n` a line. A paragraph can begin with a heading in a line of its own: `# Opening hours\nMonday to Friday`. `lettered: true` gives its 4 to 10 paragraphs the letters A, B, C and so on, for headings and for “which paragraph”. A page of small advertisements is one such text.
- **Questions** are 2 to 4 blocks of at least two kinds, numbered in one row. In a section with several texts, each block has `from`, the number of its text, and the blocks follow the order of the texts. Only the `match` that asks “which text” has none.
- Every question has `id`, `n`, `answer`, `why` and `proof`. `why` is one or two short sentences in plain English. `proof` is copied word for word from one paragraph, 3 to 45 words, and stands only once in the texts, because the app says where it is.

| Block | Its fields | Rules |
| --- | --- | --- |
| `agree` | `views?`, `items: [{ id, n, text, answer, why, proof }]` | 4 to 8 statements in the order of the text. The answer is `true`, `false` or `not given`. With `views: true` the questions are about what the writer thinks, and it is `yes`, `no` or `not given`. For “not given”, `why` says what the text does say, and `proof` is that place |
| `match` | `ask`, `options: [{ letter, text? }]`, `items` as above, `once?`, `unused?` | 3 to 10 options of at most 60 letters, and at least 3 questions. `once`: no letter is right twice, and `unused` has `{ letter, why }` for each one that is left over, at least one. See below |
| `gaps` | `as`, `limit`, `groups: [{ heading?, text?, items: [{ …, sentence, accept }] }]` | in the order of the text. `limit` is `{ words: 1, 2 or 3, number? }`, and the app writes the instruction from it. `answer` stands in `proof`, and `accept` begins with it. See below |
| `choose` | `items: [{ …, ask, options, not }]` | at least 3 questions in the order of the text, with four options, `a` to `d`. `not` says why each of the others is wrong |

### Academic

The reading of Academic has sections of its own, `factual`, `research` and `argued`, in the same file and with the same kinds of questions. They are checked in the same way and with the same script. The plan of the exam names them apart: `"academic": [{ "phase": "factual", "minutes": 20 }, { "phase": "research", "minutes": 20 }, { "phase": "argued", "minutes": 20 }]` in `paper`, beside `parts`, which stays General Training. The learner chooses on Practise, and `inModule` in `src/app/lib/types.ts` gives the pages the exam with the parts of that choice. Without `academic` in the content, the app has no choice and says nothing of it. When it comes, `name` must say “IELTS General Training or Academic (for UKVI)”.

| Section | Questions | Its text | Always has |
| --- | --- | --- | --- |
| `factual` | 1 to 13 | describes something, tells its history or explains how it works | `agree` and `gaps` |
| `research` | 14 to 26 | tells what several people or studies have found | `match` |
| `argued` | 27 to 40 | the writer argues for an opinion | `agree` with `views`, and `choose` |

Each has one text of 720 to 915 words with its title, for readers who do not know the subject, so any three have 2,160 to 2,745. IELTS says 2,150 to 2,750. The shares, the minutes and the order of the three kinds of text are ours. No two papers have the same `subject`, also not one of each module. `test/fixture/academic.ts` is a complete made-up example.

### The kinds of questions

**The kinds of `match`:**

- headings: the options have the letters i, ii, iii and so on, with `once`, and each `text` of an item is “Paragraph A”, “Paragraph B” in their order.
- which paragraph, or which text: the options have a `letter` and no `text`: all the letters of the paragraphs, or all the numbers of the texts. A letter can be right more than once, and one can be right for none.
- people, places and the like: the options are the names, with the letters A, B, C, and the items are the statements.
- endings: each `text` of an item has `___` where the letter goes, in the order of the text, usually with `once`.

**The kinds of `gaps`,** in `as`:

- `notes`: up to 6 groups. `text` has a line of at most 60 letters for each `\n`, with `[21]` for the gap of question 21. `sentence` is the same line with `___`, and may begin with more words.
- `table`: one group. Each line of `text` is a row, with ` | ` between its 2 to 4 cells, and the first one has the headings. A cell has at most 40 letters. `sentence` names the row and the column and ends like the cell: `Evening class, cost: £___`.
- `summary`: one group of running text. `sentence` is the whole sentence with `___`, and with `(37)` for another gap in it. The check says what it must be.
- `sentences` and `answers`: one group without `text`. `sentence` stands on the page itself. An answer to a short question is `What must visitors bring? ___`.

`accept` has a number in figures and in words. Capitals, spaces and a first “a”, “an” or “the” never matter, and spelling does.

```json
{ "type": "agree", "from": "1", "items": [{ "id": "everyday-pool-q1", "n": 1, "text": "Children can swim alone from the age of eight.", "answer": "false", "why": "They need an adult until they are ten.", "proof": "Anyone under ten must come with an adult" }] }
{ "type": "gaps", "from": "2", "as": "notes", "limit": { "words": 2, "number": true }, "groups": [{ "heading": "Before the first day", "text": "Send: a copy of your [21]", "items": [{ "id": "workplace-kitchen-q21", "n": 21, "sentence": "Send: a copy of your ___",
  "answer": "food certificate", "accept": ["food certificate"], "why": "The office needs it a week before you start.", "proof": "email us your food certificate a week before you start" }] }] }
```

So that nobody can answer without reading, the check also looks at

- the answers: true, false and not given each come up in every `agree`, none in much more than a third. The same answer is never right three times in a row, and the letters of a `match` are not in their order. Over all papers each of a to d is right in 12% to 38% of the questions, and each of true, false and not given in 24% to 43%.
- the words: no statement, heading, right choice or sentence with a gap has five words in a row from its text. The right paragraph shares the most words with at most half of its questions. In `choose`, every wrong option has a word of the text, and at least one has as many as the right one.
- lengths: the longest option has at most 1.6 times the words of the shortest, or one more. The right one is the longest, or the shortest, in at most half of the questions.
- the page: no answer to a gap stands in the questions about the same text, or in another answer.

It cannot tell whether two answers are right, or whether “not given” is really not there. Give every question to a reader who does not have the key. All texts are our own: take no text, task, name or subject from IELTS.

## The listening of IELTS for UKVI

Everything is heard once. Four parts with ten marks each go into `enquiry`, `briefing`, `tutorial` and `lecture` in `content/ielts-ukvi.json`, and their plan into `heard`. An exam has all five or none. A new set is written in a file of its own, `{ "heard": …, "enquiry": { "items": […] }, … }`. This checks it, also before it has any sound:

```sh
node scripts/try-listening.ts <file.json>
```

`test/fixture/once.ts` is a complete made-up example with every kind of question, and `scripts/check-once.ts` has every rule. Ids are permanent.

| Part | Numbers | Who speaks | Words heard | About |
| --- | --- | --- | --- | --- |
| `enquiry` | 1 to 10 | a woman and a man | 420 to 500 | something practical, such as a booking |
| `briefing` | 11 to 20 | one person | 650 to 760 | a talk to a group about a place or an event |
| `tutorial` | 21 to 30 | a woman and a man | 720 to 840 | study or training |
| `lecture` | 31 to 40 | one person | 660 to 780 | one subject, for people who do not study it |

A part has one or two **stretches**. Each is one sound file with the questions that are answered from it: `id`, `title`, `subject`, `context`, `go`, `recording`, `questions`, and `look` if the time to look is not the usual one.

- `context` is what the narrator says before the time to look, and `go` the call to listen. Both name the questions, as in “questions 11 to 15”. The first of a part begins with “Part 2.” None says how long the time is.
- `lecture` always has two stretches. The second follows after a short silence, without `context` and `go`. So the first names questions 31 to 40.
- `recording` is as in the listening above, and each speaker has an `as`. Both stretches of a part have the same speakers and the same `subject`. No other part of any set has that subject.
- `questions` is a list of 1 to 3 blocks. Every `proof` stands word for word in one turn, in the order of the questions.

| Block | Its fields | Rules |
| --- | --- | --- |
| `gaps` | `limit`, `groups: [{ heading?, text, items }]` | `limit` is `{ words: 1, 2 or 3, number? }`, and the app writes the instruction from it. `text` is what stands on the page, a line of at most 60 letters for each `\n`, with `[7]` for the gap of question 7. In a table, each row is a group. `sentence` is the same line with `___`. It may begin with more words, where the line alone does not say enough. The other fields are as in the listening above. No answer stands on the page of its part |
| `choose` | `items` | three options, with the rules of the listening above for their length and their words |
| `truths` | `id`, `ask`, `numbers`, `options: [{ letter, text, correct, why, proof }]` | 2 right of 5, or 3 right of 6 to 8. A mark for each |
| `match` | `ask`, `options: [{ letter, text }]`, `items: [{ id, n, text, answer, why, proof }]`, `once?`, `unused?`, `flow?`, `plan?` | 4 to 8 options of at most 34 letters, which is one line of a phone. None is said word for word. `once`: no letter is right twice, and `unused` has a reason for each one that is left over, at least one. `flow`: each `text` is a step with `___`. Otherwise it is said in the recording |

**A map** is a `match` with a `plan`, one in a set at most. The text of each option then says in words where its letter is (60 letters at most), and stands under “The map in words”, also for a screen reader.

```
"plan": { "title": "Harbour", "h": 60, "north": true,
  "areas": [ { "kind": "building", "at": [62, 32, 30, 14], "name": "Museum" } ],
  "ways": [ { "kind": "road", "points": [[0, 24], [100, 24]], "name": "Shore Road" } ],
  "spots": [ { "letter": "A", "x": 12, "y": 24 } ], "start": { "x": 50, "y": 56, "name": "You are here" } }
```

- It is 100 wide and `h` (40 to 80) high, x to the right and y down. `at`: x, y, width, height. An area is a `building`, `green` or `water`, and a way is a `road` or a `path`. `north`, `start` and the names may be left out.
- Checked: everything is inside, each letter has one spot, spots are 9 apart, no name is too long or behind a letter, and no name is a place that is asked for.
- Not checked: that the talk, the map and the words agree. Look at a picture of the map, and let a second person answer from the map and the transcript alone.

A set has at least three kinds of blocks, and one of them is `match`.

`heard` is `{ plays: 1, minutes: 30, parts, sets, pauses, lines }`, with 6, 7, 7 and 8 minutes for the parts. A set is `{ id, enquiry: [ids], briefing: [ids], tutorial: [ids], lecture: [ids] }`. `pauses` are seconds. We measured them in the official practice recording, and the real test may differ: `{ start: 5, each: 5, least: 15, whole: 65, gap: 4, rest: 5, check: [60, 45, 30, 45], final: [60, 60] }`. There are `each` seconds for a question, but never fewer than `least`, and `whole` for all ten of a part. `gap` comes after `go`, and `rest` before the second stretch of `lecture`. `lines` are `opening` (1 to 3), `ends` (4, each with its time to check), `final`, `minute` and `over`.

## The speaking of IELTS for UKVI

`content/ielts-ukvi.json` has three parts, `personal`, `talk` and `conversation`. New texts are written in a copy of that file. Check it, before there are sounds, with

```sh
node scripts/try-speaking.ts <file.json>
```

`test/fixture/cards.ts` is a complete made-up example, and `scripts/check-cards.ts` has the rules. There are 12 subjects, 14 cards, and one discussion for each card. Ids are permanent, and those of subjects, cards, discussions and their questions are used nowhere else in any exam.

- **Part 1**, `personal.areas`: `{ id, title, intro, questions: [{ id, ask, model }] }`, with exactly four questions, asked in this order. `intro` names the subject and ends with a full stop. An exam has three subjects; the first is one of `personal.every.first` (the week, or the home). `check` is said only in the full mock exam, `start` before the first subject, and `between` before the second and the third. A model answer has 25 to 55 words.
- **Part 2**, `talk.topics`: `{ id, title, prompt, card: { describe, points, explain }, asks, model }`. The card stays on the screen. `describe` is one sentence that begins with “Describe”, and `prompt` says the same aloud. Three `points` of 2 to 12 words, with a small letter and no full stop, and one that begins with “and explain”. Two short questions follow. The model talk has 190 to 250 words, and its `notes` are what a learner could have written in the minute.
  `longer` is said once after a talk of less than a minute, and `stop` in place of `thanks` when the two minutes are over.
- **Part 3**, `conversation.areas`: `{ id, title, after, questions }`. `after` is the id of the card. The two questions are its themes: `{ id, title, intro, ask, followUps, model }`, each with two follow-ups and a model answer of 60 to 110 words (its `notes` may be empty). Each theme gets half of the time, and goes from concrete to general.
- `short` holds what the examiner says after an answer of less than five seconds in parts 1 and 3, at most twice in a part and never twice in a row. `conversation.neutral` is said when the learner asks something back, which the app can only hear in the way that listens to the words. `fill.repeat` comes before a question that is asked again.
- `apart` can also name two subjects of part 1.

**The examiner cannot understand an answer.** So every question must fit after “yes”, “no”, “it depends” and “I don't know”. It goes on from the question, not from the answer: another group of people, the past, the future, a cause, the opposite opinion. It never praises and never says “you said”. The checks look for such words, but only a person can tell whether a question fits.

No subject, card or question is one of IELTS's own, and no wording is copied from its cards, its sample answers or its criteria. The checklists are in our words.

## The speaking of Skills for English UKVI

`content/skills-b2.json` has two parts, `personal` and `talk`, and `computer: true`. `npm run validate` checks it, with the rules in `scripts/check-exam.ts` and `scripts/check-cards.ts`. There are 12 subjects and 8 role cards. Ids are permanent.

- `personal.opening` has the five fixed questions of the real test. `personal.areas` are `{ id, title, intro, questions: [{ id, ask, model }] }` with five questions each, asked in this order. The six in `every.first` are about the learner (`me-…`), the other six about everyday life (`day-…`), and an exam has one of each. A question ends with a question mark, or begins with “Describe” or “Tell me”. The fifth asks for an opinion.
- A model answer has 50 to 74 words, and 70 to 94 for the fifth question. That fits 30 and 40 seconds at the speed of somebody at this level.
- `talk.topics` are `{ id, title, prompt, card: { describe, points }, model }`. `describe` is the title with a full stop. Each of the five `points` is one sentence that begins with “Describe”, “Discuss”, “Explain”, “Say”, “Suggest” or “Talk about”. `prompt` names the role card and the friend. The model talk has 500 to 600 words, to a friend, and says something about each point in its order. That is four to five minutes.
- **B1** (`content/skills-b1.json`) has the same form, with other ids. A model answer has 34 to 50 words, for 20 seconds each. A point may also begin with “Give” or “Tell”. The model talk has 350 to 395 words, for up to four minutes. A question has sentences of 24 words at most, and an answer of 26.
- Every question is heard once, without its words. So it must be clear at the first hearing: one idea, no word that is new at B2, and at most two short sentences.
- Nobody reacts to an answer, so no line may say that something was heard or understood, and none may name an examiner.
- `beep` is a tone, not a voice: see `beeps` in `scripts/audio-skills-b2.json`. Its `text` is never shown.
- `apart` keeps subjects and cards about the same thing out of one mock exam.

No subject, question or card is one of PSI's own. A comparison of every five words in a row with its specification, information sheets, practice tests and sample answers (31 December 2026) found only common phrases such as “giving a friend advice about”, beside the five fixed questions.

## The listening of Skills for English UKVI

Everything is heard twice, with the tone of `beep` before each time. `clips`, `exchange` and `account` in `content/skills-b2.json` hold the recordings, and `heard` has the plan. An exam has all four or none. A new set is written in a file of its own, `{ "heard": …, "clips": { "items": […] }, "exchange": …, "account": …, "apart": … }`. This checks it, also before it has any sound:

```sh
node scripts/try-listening.ts --exam skills-b2 <file.json>
```

| Part | Recordings in a set | Who speaks | Words heard | Questions |
| --- | --- | --- | --- | --- |
| `clips` | 10 | one person or two, at least four of each kind | 60 to 90 each | one `choose` for each, 1 to 10 |
| `exchange` | 2 sections of one conversation | two or three people, a woman and a man among them | 650 to 800 together | `gaps` 1 to 3, then `choose` 4 to 10 |
| `account` | 1 | one person | 460 to 600 | `gaps` 1 to 10 |
| `exchange` at B1 | 1 | a woman and a man | 650 to 750 | `choose` 1 to 10 |
| `account` at B1 | 1 | one person | 480 to 600 | two `match`, 1 to 5 and 6 to 10 |

- An item is a **stretch**, as in [the listening of IELTS for UKVI](#the-listening-of-ielts-for-ukvi), without `go`. `clips` have no `context` and no `look` either, because the time to read is for all ten together. `look` is 20 and 40 in `exchange`, and 60 in `account`: the seconds of the exam.
- `context` is what the narrator says before the time to read. The first of a part begins with “Part 2.” or “Part 3.”, all of them name their questions, and none says how long the time is.
- `gaps` have the limit `{ "words": 2, "number": true }`. In `exchange` they are whole sentences, so the group has only `items`. In `account` they are notes with headings and `text`, as for IELTS.
- `choose` has three options. In `exchange`, two to five of the seven `ask`s end with “…”, and the options finish the sentence. A wrong option has a word that is heard, and at least one of the two has more of them than the right one.
- `heard` is `{ plays: 2, minutes: 40, parts, sets, pauses, lines }`, with 15, 13 and 10 minutes for the parts. A set is `{ id, clips: [10 ids], exchange: [2 ids], account: [1 id] }`.
- `pauses` are seconds. PSI gives only `read` (60, for all of part 1), the times in `look`, and the last of `check` (30). **The others are our own choice, and the app says so:** `start`, `own` (practising one short recording: the time to read its question), and, for each part, `between` the two times, `after` the second one, and `check` at its end. All of it should take 36 to 42 minutes.
- `lines` are `opening`, `clips` (it begins with “Part 1.”), `ends` (3) and `over`.
- At **B1**, `exchange` is one stretch, so a set has one id there, and `look` is 60 in both long parts. In `exchange`, two to five of the ten `ask`s end with “…”. In `account`, each `match` is a list of ten words (one word each, in the order of the alphabet) for five sentences with `___`. It has `once`, and `unused` says why the other five are wrong. Here a right word may be said as it is, but at least three of the wrong ones must be heard too, and no sentence has a word of its list.
- PSI's information sheet for B1 gives 120 to 160 words for part 3. Its own samples are much longer, so 480 to 600 is our own choice.
- `scripts/check-twice.ts` has every rule. `test/fixture/twice.ts` is a complete made-up example. The rules in “Questions that nobody can guess” are for this listening too.
- Of the 90 questions of the three sets, a reader with the words had 90 right. Two readers without them had 24 and 25 of the 51 with three choices, where chance gives 17, and 6 and 3 of the 39 gaps. In a version before that, the right choice was too often the one that said it in other words. So all three choices are now equally concrete and of the same kind. After that count, five questions of the third conversation were written again. Then a new reader with the words had 90 right, and a new one without them 21 of the 51.
- At B1, two readers without the words had 61 and 64 of the 90 questions in the first version. The right answer was often the odd one out, and some lists had only one word that fitted. After most questions were written again, two new readers had 21 and 21, where chance gives about 26, and one with the words had 90. Then eight scripts got repairs for sense, for example who owns the boat, and two questions got other choices. No reader has tried those again.

## The reading of Skills for English UKVI

`several`, `inform` and `extended` in `content/skills-b2.json` are each `{ "papers": […] }`, with three papers. A paper is `{ id, title, subject, texts, questions }`, as for IELTS, and its questions have the numbers 1 to 10. A mock exam takes one paper of each, in any combination. This checks new ones, several files together:

```sh
node scripts/try-reading.ts --exam skills-b2 <file.json> …
```

| Part | Texts | Words, with titles | Questions |
| --- | --- | --- | --- |
| `several` | 5, with the letters `"1"` to `"5"` and a `kind` | 850 to 1,150, each text 150 to 250 | two `choose` for each text (`from`), in the order of the text |
| `inform` | 1, such as a leaflet, a guide or a letter from a council | 450 to 600 | `agree` and `gaps`, at least 3 of each |
| `extended` | 1 in seven paragraphs, A to G | 600 to 750 | `match`, and `choose` or `gaps`, at least 3 of each |

- `choose` has three options. An answer in a gap has one or two words and/or a number, exactly as in the text.
- `scripts/check-sections.ts` has every rule. `test/fixture/tiers.ts` is a complete made-up example.
- The rules in “Questions that nobody can guess” below are for these papers too. Two independent readers with the texts had 90 of 90 right in the first version, but one without them found 63 of 90, where chance gives about 25 to 30. So most of the texts were changed, and many now go against what one expects. After that, a reader with the texts had 90 of 90 again, and two without them had 25 and 20. A few questions were made clearer after this, and no reader has tried those again. The aim is at most 6 of 10 in each paper for somebody without the texts.
- **B1** has other lengths and kinds: `several` has ten texts of 40 to 80 words with one `choose` each. `inform` has one text of 330 to 370 words, and `extended` one of 600 to 720, both with two kinds of questions and at least three of each. In `extended`, a `match` whose options have a `text` is a list of 10 to 15 words from the text, in the order of the alphabet, for the gaps (`___`) in its sentences. It has `once` and `unused`.
- The first version for B1 had 90 of 90 right with the texts, but 64 and 67 without them. So 56 answers now have another letter, most texts another content, and the three choices are of one kind. After that, a new reader with the texts had 90 of 90, and two without them 21 and 27, where chance gives about 27. In some papers the right answer was then nearly always the one that nobody expects, so a few were turned back. No reader has tried those again. Aim at about half and half.
- What gave answers away: questions that answer each other, idioms that a reader may know (so ask about a word that has its meaning only in this text), happy endings and usual rules. A wrong option must be about something that the text really says.
- People, companies, councils and small places in the texts are made up. A real country, city or region is only named, with nothing about it that could be wrong.

## The writing of Skills for English UKVI

`sources.tasks` are the emails and posts, and `writing.tasks` the essays, six of each. This checks new ones:

```sh
node scripts/try-writing.ts --exam skills-b2 <file.json>
```

- A task is `{ id, title, subject, genre, prompt, cover, words, checklist, model }`. Ids begin with `message-` or `essay-`. `genre` is `email`, `forum post`, `blog post` or `essay`, and all three kinds of message occur.
- `cover` has three `{ point, proof }`. The page shows each `point` with the task, so it begins with a small letter and has no full stop. `proof` is copied from the model answer, and is shown only afterwards.
- `words` is `[100, 140]` for a message and `[150, 200]` for an essay. At B1 it is `[70, 100]` and `[110, 130]`. The model answer stays within them, because the real test lets nobody type more. An essay has no short forms.

No text, question or task is one of PSI's own. The comparison above was made for them too, and found only common phrases of five or six words.

## PTE Academic UKVI

The content is `content/pte-academic.json`. Its `bank` is one flat list of short items. `course` names the three sections of the mock exam: how many exercises of each kind (the least that the test has, or near it), how long it takes here (`minutes`), and the one clock that exercises without a time of their own share (`clock`). The check compares both with the test. Everything else in the file always stays the same. `EXAMPLES` in `test/fixture/bank.ts` has one item of each kind, and `src/app/items/types.ts` has the types. Ids are permanent, short, and used nowhere else in the app.

| `kind` | Text, in words | Shape |
|---|---|---|
| `gap-list` | 50 to 200 | 3 to 6 gaps, 4 options each. `not` has a reason against each of the other three |
| `gap-bank` | 40 to 80 | 3 to 5 gaps, 2 or 3 `spares`. The app shows the words in the order of the alphabet |
| `order` | 50 to 110 | 4 or 5 `parts` in the right order, a reason in `links` for each neighbouring pair, and `start`, the order on the screen, with no pair right |
| `all-right` | 70 to 300 | 5 to 7 options, 2 or 3 of them right, each with a `proof` copied from the text |
| `one-right` | 40 to 110 | 4 options, 1 of them right |
| `hear-gaps` | 70 to 140 | 4 to 6 gaps, one word each, said only once. No reasons: the words of the recording are the reason |
| `hear-end` | 45 to 165 | 3 to 5 options, 1 of them right, with a `proof` from the recording. The last sentence stops before the right words, and nobody says them |
| `spot` | 40 to 110 | `text` as the page shows it, and 4 to 7 `wrong` words, never side by side: `at` is the place, counted from 0, and `said` is what the recording has there |
| `dictation` | 7 to 13 | one sentence. No figures, names or number words. `accept` has other spellings |
| `hear-all` | 140 to 260 | an `ask` and 5 to 7 options, 2 or 3 of them right, each with a `proof` from the recording |
| `hear-one` | 90 to 180 | an `ask` and 4 options, 1 of them right, with a `proof` |
| `hear-summary` | 140 to 260 | 4 options of 25 to 60 words, 1 of them right, with a `proof`. The app asks the question |
| `sum-text` | 180 to 300 | 3 to 6 main `points`, and a `model` of one sentence with 25 to 75 words |
| `essay` | 15 to 70, the question | a `checklist` of 5 to 8 lines, and a `model` of 200 to 300 words |
| `sum-heard` | 140 to 260 | 3 to 6 main `points`, and a `model` of 50 to 70 words |
| `intro` | 15 to 70, the question | a `prompt` |
| `read-aloud` | 35 to 60 | a `text` |
| `repeat` | 5 to 20 | a `recording` of one sentence |
| `figure` | | one `figure`, 3 to 6 main `points`, and a `model` of 60 to 100 words |
| `retell` | 160 to 240 | 3 to 6 main `points`, and a `model` of 60 to 100 words |
| `short-answer` | 5 to 25, the question | 1 to 6 answers in `accept`. The page leaves out “a”, “an” and “the”, and answers in figures |
| `discussion` | 320 to 420 | three people, not all of them women or men, 3 to 6 main `points`, and a `model` of 150 to 230 words |
| `situation` | 35 to 60 | a `text`, which the `recording` reads word for word, and a `model` of 50 to 90 words |

- The numbers of gaps and options are our choice: the official ones are not published.
- A text has only one right order, and no spare word fits a gap. The checks cannot see that, so a second reader does every item without the key: `node scripts/try-order.ts` prints the texts as the learner gets them.
- A title does not hold an answer of its item. Words of up to three letters, such as “on”, are allowed.
- Write everything new. Never reword one of Pearson's examples.
- A `figure` follows the rules of the figures of LanguageCert Academic and IELTS Academic (`scripts/check-charts.ts`). Its points and its model have only numbers that the figure shows, or sums and differences of two of them.
- The people in a `discussion` say each other's names early, because the points use them.
- What is heard once has a `recording` with its own id, `speakers` and `turns`. The page and the recording agree word for word, but for what is meant to differ, and the check compares them.
- A word with a British and an American spelling needs the other one in `accept`. `scripts/spellings.ts` has the pairs: add one there when the check asks.
- What is written or spoken is never marked. The learner ticks the points or the checklist, and then reads the model, so both must be true for any good text, not only for ours.
- Long recordings are at 40 kbit/s: list them in `bitrates` of the settings. `add-items.ts` does that for everything that is spoken to. The whole exam stays under 24 MB. It has 22.0 MB.

Drafts of these may name the speakers `woman-1`, `woman-2`, `man-1` and `man-2` (`turns: [{ who, text }]`). The draft of a `situation` may have `said: { who, text }` in place of a recording. One command puts all kinds of drafts into the content, with their voices, and another makes the sounds that are new or changed. The tone at the end of a `hear-end` comes from `end` in the settings.

```sh
node scripts/add-items.ts <drafts.json> --exam pte-academic
node scripts/make-audio.mjs --exam pte-academic --tts <folder>
```

## PTE Home B1

The content is `content/pte-home-b1.json`. It has the form of PTE Academic above, and the same commands with `--exam pte-home-b1`, but limits of its own in `scripts/check-items.ts`. Pearson does not say how long a sentence or a story is, so the lengths are our choice. Every item has the level B1. Ids are used nowhere else, also not in PTE Academic.

| `kind` | Amount | Words |
|---|---|---|
| `repeat` | 60 | 6 to 13, one sentence |
| `picture` | 15 | a `model` of 45 to 80, and 35 to 100 in `shows` |
| `retell` | 15 | 70 to 100, and a `model` of 40 to 70 |
| `hear-answer` | 15, each with 3 questions | 70 to 100, and 4 to 16 for a question |

- The subjects are everyday life: home, shops, health, work, travel, school, neighbours. Nothing is about a border, the police, a lost family or a visa.
- A title gives the situation and not the words of the sentence.
- After the sounds are made, two speech models write down what they hear: `node scripts/listen-exam.mjs --exam pte-home-b1 --models <folder> --out <file.jsonl>`, and again with `--model onnx-community/whisper-small.en`. Where both hear another word, the sentence is written again, because the learner has to say it word for word. The 75 sounds of the stories and questions were checked in the same way: each answer was heard as it is written by at least one model, and both only spell a few names in another way. Both heard “flower” as another word in one answer, and that story was written again. The stories take 31 to 43 seconds. No person has listened yet.
- A `picture` has the name of its drawing in `scene`, the place in `place` (“a kitchen”), everything that it shows in `shows`, main points to tick, and a `model`. Before somebody has described it, the page says only the place, also to whoever cannot see it. Afterwards `shows` can be read. The model has “I can see”, says at least twice what somebody is doing, and has a guess, such as “maybe”.
- The drawings are our own, in `src/app/ui/scenes/`, and `SCENES` in `src/app/items/types.ts` lists their names. In each, at least three people or things do something in a place that everybody knows. There is no text, and nobody has a typical role: a man cooks and looks after a baby, a woman repairs a bicycle. A drawing has other colours for its place in the dark look, so the words name a colour only for what keeps it, which is people and things. To see them all, draw them at 320 pixels in both looks, and read `shows` beside each. No person has tried them yet.
- `course` says what a mock exam has: 17 sentences and 4 of each other kind. Its 22 minutes are the time of the test.
- A `hear-answer` has the story in `recording`, and in `asks` three questions, each with a `recording` of its own. Its id is that of the story with `-1`, `-2` or `-3`. Pearson says that the learner is “asked” the questions, so they are heard, and they are on the page only afterwards. A man asks about a woman's story, and a woman about a man's. In a draft, `asks[].recording` has `turns` with `who` too.
- `accept` holds the answers that count, the best one first. The page shows that one and three more. The words that matter of the best one are in the story, and not in the title or in another question.
- Typed answers are marked by `src/app/items/story.ts`. Capitals, small words, the words of the question, the order, a figure for a number, a word in two parts and American spelling do not matter. One wrong letter in one word of five letters or more is right too, and the page shows the word. `not` lists real words that are one letter away from an answer and would be taken for it, such as “house” for “mouse”. Look for them in a dictionary.

## PTE Home A2

The content is `content/pte-home-a2.json`, with the same commands and `--exam pte-home-a2`. All that is above for PTE Home B1 is true here, except this:

| `kind` | Amount | Words |
|---|---|---|
| `repeat` | 66 | 5 to 10, one sentence |
| `picture` | 15 | a `model` of 35 to 60, and 35 to 100 in `shows` |
| `retell` | 15 | 45 to 60, and a `model` of 30 to 45 |

- Common words and short sentences. Nothing is taken from B1, also no sentence. The drawings are those of B1, with their own title, points and model.
- The voices are slower than at B1. They speak almost as fast as there, and `stretch` in the settings makes the sound slower afterwards. Said so slowly by the voice itself, many sentences began with a stray “uh”, and both speech models heard a word there. That gives about 115 words a minute for a sentence and 125 for a story, and the stories take 23 to 29 seconds. After that, both models heard every sentence as it is written, but for numbers in figures, and one sentence, which was written again. Some names are spelled in another way.
- Texts of the page that are too hard for this level have an easy one in `src/app/items/easy.ts`. No sentence there has more than 17 words.

## GESE Grade 2

The content is `content/gese-2.json`, with `--exam gese-2`. [PLAN.md](PLAN.md) has its fields and says what is Trinity's and what is ours. `test/fixture/gese-2.ts` is a complete made-up example.

| Part | Amount |
|---|---|
| `personal` | 9 subjects with 5 questions each. An exam asks for the name and then 6 questions, each about another subject |
| `show` | 7 pictures with 6 requests, 4 cards (two with numbers, days, months) with 5. An exam has 4 about a picture and 2 about a card |
| `look` | 8 pictures with 5 questions, from easy to harder. An exam has 4 questions, and never the picture that was there for `show` |
| `question` | 5 subjects with 5 answers each, and 4 lines for anything else |

- Nothing that an exam draws comes again in the next two: the app takes what was used least. A test looks at that.
- **Nobody can find the answer in `show` without hearing and understanding.** The words of a request are not on the screen. There are at least two more things to tap than requests. Who cannot see the picture hears what stands at each letter (`tell`), and a word of the request may stand there only if another
  letter has it too: `tell` of the fish says “an orange animal in a glass bowl”. `npm run validate` checks this, that a card has what is said, that numbers are written as words, and that two letters are never so near each other that one covers the other on a small phone.
- The letters stand beside the things, so that they do not hide them. Look at each picture with its letters whenever a place changes.
- A question for the examiner is about one of the `replies`, and each reply fits any simple question about its subject. Whoever asks something else taps “Something else” and hears one of `other`, which fits any question.
- The examiner says no name, and nobody in the content needs to be a man or a woman. The voice is Emma's, slower than at B1: 0.95, and then stretched with 0.76. Short sentences sometimes got a sound after the last word, and those have another speed in `speeds`. Then two speech models heard every line as it is written.
- No question or picture is one of Trinity's own.

## GESE Grade 3

The content is `content/gese-3.json`, with `--exam gese-3`. Its parts have the same amounts as Grade 2, and all that is above for Grade 2 is true here, except this:

- An exam asks for the name and 7 questions, and 5 questions about a picture. A model answer has up to 24 words.
- `show` has two maps, one man's day, jobs, weather, a station and a playground, and cards with times (two), days of a month, and dates. A card says `7:45`, `21st` or `3 May`, and a request says “quarter to eight”, “the twenty-first” or “the third of May”. `npm run validate` works out the words and finds a request that fits another card.
- **On a map, only the place word tells which thing is meant.** The places that a request starts from have a sign (“STATION”). All other buildings look the same, and around each sign there are some that fit another word: one opposite, one behind, one next to it. `tell` says where a building is in other words (“on the other side of the road from the station”),
  and validate refuses near, opposite, behind, in front, along, across, between, end and past there if the request has them. Buildings look down the page, so “behind” is always above.
- Little comes from Grade 2: other pictures, other questions, and another life for the examiner.
- The voice is Emma's, a little faster than at A1: 0.9, and then stretched with 0.84.

## PTE Home A1

The content is `content/pte-home-a1.json`, with `--exam pte-home-a1`. All that is above for A2 is true here, except this:

| `kind` | Amount | Words |
|---|---|---|
| `repeat` | 66 | 3 to 7, one sentence |
| `picture` | 15 | a `model` of 3 or 4 short sentences, 15 to 32 words, with “There is” or “There are” |
| `hear-answer` | 15, each with 1 question | 18 to 35, by a woman and a man |

- The present tense, and very common words.
- Who says what matters, so a woman and a man talk, and a third voice asks the question. The id of its sound is that of the conversation with `-1`.
- A reader with the conversations had all 15 answers. Two readers with only the titles and the questions guessed none.
- A conversation takes 12 to 17 seconds. Both speech models were used as above. In very short texts the voice sometimes put an “s” after the last word, and both models heard “phones” or “gardens”. Those have another speed in `speeds`, or other words. Every answer was heard as it is written. No person has listened yet.
- Nobody should know an answer without the story. In a trial, two language models that had only the titles and the questions found 2 of 45 each, and one that had the stories found all 45. No person has tried it yet. So no answer is what most people would say, and none needs knowledge of the world.
- No sentence or story is one of Pearson's own. Five words in a row were compared with all its pages that we have: none was the same.

## LanguageCert Academic

The content is `content/languagecert-academic.json`. It has all four skills, so it has no `partly`. It has the parts and the fields of LanguageCert General, so everything above about General holds here too, and this section has only what is different. `test/fixture/scholar.ts` is a complete made-up example. Ids are permanent, and are used nowhere else in any exam. The setting is study: a campus, lectures, tutorials, podcasts, a library. All texts, figures and names are our own.

Drafts are files of their own, with any of the parts named, also only one of them. What only a whole set or exam can show, such as the numbers in a set, the letters over all papers and the pairs in `apart`, is checked later, by `npm run validate`.

```sh
node scripts/try-listening.ts --exam languagecert-academic <file.json>   # finish, dialogues, notes, debate, and heard for whole sets
node scripts/try-reading.ts --exam languagecert-academic <file.json> …   # words, missing, texts, reading
node scripts/try-writing.ts --exam languagecert-academic <file.json>     # sources, writing
node scripts/try-speaking.ts --exam languagecert-academic <file.json>    # personal, roleplay, aloud, talk, or the whole file with its id
```

| Part | Amount | Words | Different from General |
| --- | --- | --- | --- |
| `finish` | 7 in a set | 28 to 38 | |
| `dialogues` | 5 in a set | 150 to 215, in 5 to 11 turns | |
| `notes` | 1 in a set | 590 to 640 | whole sentences, and lines without a gap |
| `debate` | 1 in a set | 640 to 750, in 17 to 24 turns | three speakers |
| `words` | 1 text | 150 to 180 with its title | |
| `missing` | 1 text | 440 to 510 with its title and the six right sentences | eight sentences, A to H, and two are left over |
| `texts` | 4 texts | 140 to 170 each, 600 to 650 together | |
| `reading` | 1 text | 650 to 750 with its title | four `options`, `a` to `d` |
| `sources` | at least 8 | `[150, 200]`, `model` the same | a report on a figure |
| `writing` | at least 8 | `[250]`, `model` 240 to 280 | a formal essay |
| `personal` | 10 subjects with 4 questions | `model` 35 to 65 | each question names its subject: “Now, libraries.” |
| `roleplay` | 12 that the examiner starts, 12 that the learner starts | each turn of `model` 20 to 50 | with a tutor, a classmate, a librarian |
| `aloud` | 12 | `text` 95 to 110, answers 30 to 60 | an academic text |
| `talk` | 12 | `model` 200 to 250 | a figure on the screen, and a minute for notes |

- **Minutes.** `heard`: 40, as 5, 14, 10 and 11. `paper`: 100, with 10, 12, 12 and 16 for the reading, 20 for `sources` (“Report on figures”) and 30 for `writing` (“Essay”). `mock`: 14, as 3, 2, 4 and 5. The exam names those of the speaking and the 50 for each paper. The rest is measured or our advice.
- **`notes`.** The group has `text` too: the page as the learner sees it, one sentence in each line (`\n`), each with its full stop. A line with a gap is the `sentence` of its question with the number in place of the gap: `The first trial was held in a [18].` for `The first trial was held in a ___.` They keep the order of the questions. At least one line has no gap, and none of those has an answer in it.
- **`debate`.** One speaker leads the talk and has `as`, such as “presenter” or “tutor”. The other two are a woman and a man without `as`, and the questions call them “the woman” and “the man”. All three speak, and nobody has two turns in a row. In `casts` each has another voice.
- **`missing`.** `unused` is a list of two `{ letter, why }`. Each of them is in at least one `not`, and neither is the longest or the shortest sentence. Try all eight sentences in all six gaps.
- **`sources`.** `genre` is `report`. A task has `figures`, `features`, `cover` and, if you like, `given`, a short news text or some quotations.
  `figures` and `features` have the format of [IELTS Academic](#the-first-writing-task-of-ielts-academic). The first feature is the overview, and says so. `cover` has two or three points of 3 to 14 words, such as the main change, likely reasons, and whether a forecast is likely.
  `prompt` has 15 to 60 words: who the learner is and who reads the report. It names neither the points nor the number of words, because the app shows both. `model` has 3 to 6 paragraphs with no short forms. Reasons and opinions are welcome where a point asks for them, but every number in it, and in `prompt`, stands in the figures, or is the sum or the difference of two of their values. A number of `given` counts too in the `model`.
- **`writing`.** `genre` is `essay`, and `about` is `true`: the exam asks for about 250 words, and the app calls 220 to 280 right. `prompt` has 15 to 70 words: a statement or two views, and the request for an own opinion. `model` has 4 to 6 paragraphs with no short forms.
- **`talk`.** `prepare` is 60, and the text of `notes` says “one minute” or “sixty seconds”. Each subject has `figures`, one or two, as in `sources`. `prompt` says what the figure shows and asks for a talk about it. Of the three `asks`, the first is about the most striking point, and the others go on to reasons, opinions or the future. The figure stays on the screen. `model.text` has its numbers in figures (“45%”), and they follow the rule of `sources`: the check cannot read numbers in words.

### Questions that nobody can guess

A reader who knows the world, and how questions are made, answers many of them without the text. In the first drafts of the long texts, such readers found 13 to 18 of 18 answers. This brought it down to 2 of 18, where chance gives 4 or 5:

- Write equal options for each question first: the same length, tone and strength, and each one likely. Only then draw the right letters at random, within the limits of the check for letters.
- Change the text to fit the letters, and never the options. The old answer is still mentioned, but is clearly wrong. Ask what this writer says or means, about people and places that nobody can know.
- Then give the questions without the texts to readers who have not seen them, all three papers at once. Write again what they find too often.
- Last, readers who have the text answer everything without the key. Ours had 90 of 90 right. Look at each answer that differs: a second one may be right too.

## Example questions

`content/understand/<exam>.json` holds things learners may say, for the optional models that choose the examiner's reply.
After changing a task or a reply, change its examples too.

- Write what this reply would answer, in different words and lengths. Include a statement that hints at the question ("The
  vet could be very expensive.").
- `question` and `comment` hold what no prepared reply suits. They keep the examiner from giving a wrong reply.
- Never copy a sentence from `test/understand/`, or the numbers mean nothing.

Then measure: `node scripts/try-understanding.mjs --models <folder>`. The turns were written by the same author as the
examples, so real learners will do somewhat worse.

## Audio

Every line has a file, `public/audio/<exam>/<id>.mp3`: mono, 24 kHz, 48 kbps. It is synthetic speech made with
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0), voice `bf_emma`. For IELTS for UKVI it is `bm_george`.

Use `--exam gese-5`, `--exam languagecert-b1`, `--exam ise-2` or another id for the others. Without it, the script works on Grade 7.

Kokoro cuts off a long text, so a line of 330 letters or more is made sentence group by sentence group, with a short rest between them.

Kokoro and ffmpeg are not dependencies of the project. Install ffmpeg, then put Kokoro in a folder of its own:

```sh
mkdir ../tts && npm install --prefix ../tts kokoro-js
node scripts/make-audio.mjs --tts ../tts
```

The first run downloads the model (about 330 MB). Only lines that are new or changed are made, and audio with no line is
deleted. Options: `--dry` shows how many lines need audio, `--limit 45` works in batches, `--only id,id` remakes some lines.

`scripts/audio-<exam>.json` holds the settings and a hash for each line:

- `voice`, `speed` and `loudness` (LUFS) apply to every line. Changing one remakes everything.
- `by` gives another voice and speed to all lines of one speaker: `bm_lewis` for the partner, the lowest voice, so that nobody takes him for the examiner.
- `voices` and `speeds` map a line id to another voice or speed. In ISE II they give the eight recordings three other speakers, and the length that the exam has.
- `spoken` maps a line id to what the voice should read, when it says the written text badly. The app shows the written
  text.
- `bitrates` gives one sound another bitrate. MP3 has 32, 40, 48, 56 and 64 as constant ones, and any other is an average: then the encoder does not cut off “s” and “f”. `beeps` names plain tones: `{ "beep": { "hz": 880, "secs": 0.6 } }`.

A recording may have several voices in one file: its line has `turns`. Only the listening with marked answers uses this. Each turn is made by itself, all turns of one voice are brought to the
same loudness as those of the other, and then they are joined:

- `end` is the tone in place of the last words of a `hear-end`: `hz`, `secs`, how `loud` it is (0 to 1), and the `rest` before it.
- `casts` maps a recording to the voice of each speaker. `speeds` and `spoken` may also name one turn: `<id>:2` is the second.
- `turnRest` (0.3) is the silence that is added between two turns, `turnRests` the same for one recording, `cutRest` (0) after a turn that ends with
  a dash, `lead` (0.25) before the first word. Each turn keeps a margin of its own, so about 0.2 seconds more are heard between two turns.
- `--trial <file.json>` makes recordings outside the repository, to try voices and speeds: the file has these settings and `recordings`,
  and the sounds go in the folder `sounds` beside it.

After any change, listen to the new files and run `npm run validate`. It stops when the words, the voice or the speed of a line are no longer those of its sound. Then let a speech model write down what it hears:

```sh
node scripts/listen-exam.mjs --exam gese-5 --models <folder> --out heard.jsonl
```

For a listening with marked answers it also says in `unheard` which answers to the notes and which `proof` were not heard as written, and prints a list of them at the end. Listen to each of those yourself.

The app's own words about what it has of the exams that are taken skill by skill come from the content. `scripts/skills.ts` looks which skills are there, in any order (`SKILLS` in `src/config.ts`), and only then the list of exams, the pages about the exam, both notices about privacy, the terms and the description of the site speak of them. `SKILLS=languagecert-general:speaking+listening npx vite build --mode fixture --outDir <folder>` makes the made-up exam with these skills only.

For Grade 5 two models listened to every file (Moonshine base and Whisper small, 26 December 2026), and a third wrote down the sounds at the ends. In 10
short lines the voice added a sound after the last word: “transport” became “transporter”, and “last” became “last, dear”. Leaving out the last
full stop or question mark in `spoken` cures that and does not change the melody, because this voice falls in questions too. Six questions got other words. What
is still not heard as written is only spelling, numbers, words that sound the same (one, won) and small endings (love, loved). No person has listened yet.

For LanguageCert one model listened to every file (Whisper small, 27 December 2026), to the long texts in pieces. A stray sound or a wrong word was heard in 11 lines. They were made again with another
speed for that line (`speeds`), another spelling in `spoken`, or other words, and then heard as written. Names such as Elena and Tomasz are heard as names that sound alike. No person has listened yet, and no teacher has read the content.

For ISE II two models listened to every file (Moonshine base and Whisper small, 27 December 2026). A speech model hears half a minute at most, so `listen-exam.mjs` cuts longer files at a pause and joins what was heard.
About 30 short lines had a stray sound before the first word or after the last one, or a word that was heard as another. They were made again: without the last mark in `spoken`, at another speed, or, in seven places, with
other words in the content. What is still not heard as written is spelling, numbers, short forms (they're, they are) and names. The eight recordings last between 2:35 and 2:42, and the exam says 2:30 to 2:45.
No person has listened yet, and no teacher has read the content.

For IELTS Life Skills one model listened to every file (Moonshine base, 28 December 2026). Three lines were heard with a stray sound or a wrong word, and were made again with other words or without the last mark. The rest of what is not heard as written is numbers, spelling
and short forms. No person has listened yet, and no teacher has read the content.

For LanguageCert General one model listened to every file (Moonshine base, 28 December 2026), and a second one (Whisper small) to about a third. Seven lines had a stray sound or a word that was heard as another (“Hm”, “a course”). They got other words, and were made and heard again.
What is still not heard as written is numbers, short forms and words that sound the same. No person has listened yet, and no teacher has read the content.

For IELTS for UKVI two models listened to all 239 files (Moonshine base and Whisper small, 29 December 2026). The examiner has a voice of his own, `bm_george` at speed 0.88. Two lines were heard with another word (“other peoples”, “a child who is lost”), and were made again with `spoken` and `speeds`.
What is still not heard as written is British spelling, numbers, one short form and “presents” (as “presence”). No person has listened yet, and no teacher has read the content.

For PTE Academic two models listened to all 189 files (Moonshine base and Whisper small, 30 December 2026). Four British voices share the recordings about equally. Their speeds, 0.7 to 0.94, give most texts between 143 and 170 words a minute, and the sentences of the dictation between 129 and 179; the 21 talks of the listening and the writing have between 147 and 167, and those of the speaking 154 to 167. Single sentences have 109 to 203, because a long or a short word counts more in them. Long words make that number
smaller. Two sentences were heard with a stray word before them, one had “bays” for “bees”, and “Hm” had a stray sound. They were made again with another speed or voice, and “Hmm” in `spoken`. Each word that counts was heard by both models but one, “nearby”, which Moonshine wrote as two words. What is still not heard as written is spelling, numbers, short forms and words that sound the same, such as “ones” and “wands”. No person has listened yet, and no teacher has read the content.

The 32 sounds of the first set of its listening were made on 29 December 2026, and the same two models listened to all of them. The narrator is `bf_emma` at speed 0.9. The conversation has `bf_lily` and `bm_lewis`, the talk `bm_george`, the discussion `af_heart` (American) and `bm_lewis`, and the lecture `bf_isabella`. Their speeds, 0.78 to 0.9,
bring them near the length of the official practice recording. “No band” was heard as “no ban”, and “minute left” had a sound after it, so `spoken` changes the punctuation of these two. Every answer was heard, but for the invented name Mellick, which is spelt out. The mock exam takes about 27 minutes. No person has listened yet.

The 22 sounds of its second set were made on the same day and heard by the same models. The conversation has `bm_george` and `bf_lily`, the talk `bf_isabella`, the discussion `af_heart` and `bm_lewis`, and the lecture `am_michael` (American). Every answer to a gap was heard by both. Both heard “we just” for “we'd just” and “he put” for “he'd put”, which is how people say it too, and wrote higher for hire and muscles for mussels. This mock exam takes about 27 minutes as well.

The 200 lines of LanguageCert Academic's speaking were made on 30 December 2026, with the settings of General: speed 0.8, and 0.7 for the texts to read aloud. The same two models listened to all of them. Two lines had a sound too many at the start of a sentence (“Oh”, “Trees”), and got other words.

The 60 sounds of its listening, two sets, were made on the same day. The narrator is the examiner's voice. The conversations have changing pairs of a woman (`bf_lily`, `bf_isabella`) and a man (`bm_george`, `bm_lewis`). In the discussions `bm_lewis` leads, and the others are `bf_lily` and `bm_george`. The talks have `bf_alice` and `bm_george`.
Each part has its own speed in `speeds`: 0.77 to 0.95 for the first part, 0.8 to 0.84 for the conversations (149 to 162 words a minute), 0.7 and 0.78 for the talks, and 0.74 for the discussions (136 to 141). A voice at the same speed does not always talk equally fast, so measure words a minute.
The same two models listened to all of them. A few words that both heard wrongly were changed, such as “I'd imagined” and “Somebody's stood”, and so were turns with a stray sound before their first word. What is left is numbers, short forms and spelling. The mock exam takes about 42 minutes. No person has listened yet.
All sounds of this exam are 20.9 MB, so its limit in `scripts/validate.ts` is 21 MB.

The 60 sounds of LanguageCert General's listening were made on 28 December 2026, and two models listened to all of them (Moonshine base and Whisper small). The conversations and discussions have the voices `bf_lily` and `bm_george`, and some `bf_isabella` and `bm_lewis`; the owner listened to these pairs and chose them. The two talks have `bf_alice` and `bm_george`, and may be made again.
At speed 0.8 the narrator said a small “a” before “Conversation One”, so these seven lines have speed 1. Two lines have no last full stop, because a sound was heard after it. Every answer and every `proof` was heard by at least one model, but for spelling (license, root) and the invented name Ellerford. “Hall” is heard as “hole”: this is how these voices say it.
The mock exam takes 29½ to 30½ minutes, 11½ of them for Part 2, and the exam says about 35. The mix takes a little under 5 minutes of sound and pauses, the longer one 10 or 12.

The 38 sounds of sets C and D were made on 30 December 2026, with the same voices and speeds, and the same two models listened to all of them. The talks have `bf_alice` and `bm_george`. Four recordings got other words (“Ha!” was heard as “half”, “Mia's mum” as “me as mum”), and one line has no last full stop. Every answer and every `proof` was then heard by at least one model, but for numbers written in figures and short forms.
All sounds of this exam are 23.3 MB, so its limit in `scripts/validate.ts` is 24 MB, and 20 for most others. No person has listened yet.

The 90 lines of Skills for English and its beep were made on 31 December 2026 with the usual voice, `bf_emma`, at speed 0.8, and some questions at 0.72 to 0.77, because each is heard only once. Moonshine base and Whisper small listened to all the lines. Both heard each as it is written, but for “role”, which sounds like “roll”. No person has listened yet.

The 90 lines of B1 and its beep were made on the same day with the same voice, all at speed 0.8. The same two models listened to all of them. Both wrote “roll” for “role” again, and Moonshine added a short word such as “it” after five or six questions, which Whisper did not hear. No person has listened yet.

The 55 sounds of the listening at B2, three sets, were made on the same day. The narrator is `bf_emma` at speed 0.9. The first conversation has `bf_isabella` and `bm_lewis`, the second `bf_lily`, `am_michael` (American) and `bm_lewis`, the third `bm_george` and `af_heart` (American). The talks have `bm_george`, `bf_alice` and `bm_lewis`, and the short recordings the five British voices in changing pairs.
Their speeds, 0.7 to 0.84, give 147 to 169 words a minute. The same two models listened to all of them. Six turns had a stray sound or a word that was heard as another. They were made again with other words, or without the last mark in `spoken`, and in a few of them a small sound at the end of a turn is still heard by one or both models. Both heard “Hollin” as another name, which nobody has to write.
Every answer to a gap and every `proof` was heard by at least one model, but for short forms and words that are written in another way.
The recordings have 40 kbps, and all sounds of the exam are 15.8 MB.
With the pauses, the three sets take 36.6, 36.7 and 37.7 minutes. No person has listened yet, and no teacher has read the content.

The 49 sounds of the listening at B1, three sets, were made on the same day. The narrator is `bf_emma` at speed 0.85. The first conversation has `bf_isabella` and `bm_lewis`, the second `bf_lily` and `bm_george`, the third `bf_isabella` and `bm_george`. The talks have `bm_george`, `bf_alice` and `bm_lewis`. Between two turns there are 0.4 seconds.
Their speeds, 0.68 to 0.8, give 126 to 156 words a minute, and most have 135 to 150. The same two models listened to all of them, and at least one heard every `proof` as it is written, but for “£60”. Seven recordings got other words. At a few ends in the talk about the caves, both write “so” after a word such as “moved” or “felt”: the last “d” or “t” is strong there.
The recordings have 33 kbps on average, because they are longer than at B2: 11.8 MB for the listening, and 14.2 MB for the exam. With the pauses, the three sets take 38.5, 39.5 and 39 minutes. No person has listened yet, and no teacher has read the content.

### Other people as the examiner

A learner can choose who speaks as the examiner. The people are in `src/people.json`, and the first one is the usual voice of every exam that no `usualFor` names: George is the usual one of IELTS for UKVI. The usual person has the exam's own sounds, at the speed of `scripts/audio-<exam>.json`. `id` is used in folders and saved on devices, so it never changes.
`engine` is `kokoro` or `piper`, `voice` the name of the voice, `speaker` the person in it if it has several, `credit` an entry in `src/credits.ts`, and `instead` gives other speakers another voice
where they would sound like this person. The names are invented, because these are computer voices.

[Piper](https://github.com/OHF-Voice/piper1-gpl) speaks with accents that Kokoro does not have. The program has the GPL 3 or later, and it is only used on our computer: the app has the finished sounds. The voices Alba and VCTK are
CC BY 4.0, from the University of Edinburgh. Our recordings with them are CC BY 4.0 too, and name both. Piper needs a Python with `piper-tts` (1.5 or later) and a folder with `en_GB-alba-medium.onnx`, `en_GB-vctk-medium.onnx` and the `.onnx.json` of each, from
[rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices).

**These sounds are not in Git**, because there are more than 300 MB of them. A release of this repository has them, one file for each person and exam, and the build gets them from there. To add or change some:

1. Change what you like: a line of an exam, a person in `src/people.json`, or `spoken`, `speeds` and `takes` in `scripts/people/<exam>-<person>.json`. Merge it. Until there is a new release, the usual voice says the lines that have changed. If that is more than one line in ten, the person is not offered for that exam.
2. On GitHub: **Actions**, **Make voice files**, **Run workflow**, with the name of a new release: `voices-1`, then `voices-2` and so on. It makes only what no release has as it is today, one job for each person and exam. `only` limits it to a few, for a try. A release that exists is never changed. If some jobs fail, the release has the others, and `heard.md`, the summary of the run and `pin` say who is missing. Pin it, and then a run with the next name makes the rest. Without a merge: put the same two values in `.github/voice-files.json`, and push that to the branch that the workflow names under `push`. (**Re-run failed jobs** only helps if there is no release yet.)
3. Read `heard.md` in the release, and listen to the lines in it.
4. `node scripts/voice-files.mjs pin --release voices-1` gets the release, checks every byte, and writes `scripts/people/`. Commit that in a small change. Only then does the site offer these voices.

A job runs `scripts/make-voice.mjs`: it makes the sounds, and Whisper small (English) writes down each new one. A line that is not heard as written is made again, up to eight times, also at another speed or without the last mark, and the best one stays. What is still not right is no error, but stands in `heard.md`. A sound that is silent, or less than half or more than twice as long as in the usual voice, gets eight more takes (three with Kokoro, at other speeds). If none is right, the line is left out: `without` in `scripts/people/<exam>-<person>.json` says why, the usual voice says it, and the next release tries again with new takes. The job only fails if that is more than one line in ten.
Piper needs chance for each sound. It begins at a number that comes from the exam, the person, the line and the take, so the same line is the same sound again on the same kind of machine. `scripts/voices/` fixes every program and model that this needs.

To make sounds on your own computer, for a try:

```sh
npm ci --ignore-scripts --prefix scripts/voices
python3.11 -m venv ../voices && ../voices/bin/pip install --require-hashes -r scripts/voices/requirements.txt
node scripts/voice-models.mjs ../voice-models
node scripts/make-voice.mjs --exam gese-5 --person callum --models ../voice-models --tts scripts/voices --piper ../voices/bin/python
```

- The sounds go to `public/audio/people/<person>/<exam>/`, which Git ignores, and the hashes to `scripts/people/<exam>-<person>.json`. That file can also have `spoken` and `speeds`, as above, and `bitrate`, which is 40 kbps for these. `takes` says which try of Piper it was. `lines` belongs to the sounds: `make-audio.mjs` writes it, and `pin` takes it from the release. `pack` says where the sounds are and what each must be.
  When `make-audio.mjs` changes a sound, it takes `pack` out, because the release no longer has what is here. It stops if a release has sounds that are not here: `npm run people` gets them. If your folder has other sounds than the pins say, it stays as it is and the checks tell you. Delete it to get the pinned ones.
  At 32 kbps the MP3 encoder cuts off everything above 6 kHz, which "s" and "f" need. At 40 it cuts at 10 kHz, as at 48. The loudness is that of the exam.
- **The site has these sounds in bundles**, many in one file, because Cloudflare refuses a site of more than 20,000 files. The build makes them (`scripts/bundles.ts`): about 2,500 files in place of 11,100. Cloudflare sends a file only as a whole, so a bundle holds what is heard together.
  The ids of the lines say that. All lines that begin with `topic` are a family. A family of more than 500 kB that has items, such as `hear-cardiff-…` and `hear-lake-…`, has one file for each item, and lines without an item, such as `hear-again`, go into `other`. So do families of less than 60 kB. So give lines that are heard together ids that begin alike, and put the item second.
  We tried this with 150 drawn exams for each exam: a mock exam downloads as much as with single files, or up to 1.4 times as much for the exams with many common lines. Pieces of 0.5 MB in the order of the content needed 1.4 to 4 times as much.
- A bundle is `audio/people/<person>/<exam>/<mark>/<group>.bin`: a first line with the ids and the bytes, and then the sounds as they are. The mark changes with any sound of the person in this exam. `src/app/lib/bundle.js` cuts it, in the page and in the service worker. A line can be heard as soon as it has arrived.
  The service worker checks each sound and stores it by itself, so an update brings only the bundles that hold something new. `npm run dev` uses the single files.
- The build stops adding people at 17,000 files: it counts everything else first, then lets people in by their place in `src/people.json`, and for each by the exam's place in `RULES`.
  From the first who does not fit, everybody is left out, so each exam keeps some people, and the same ones each time. The build log says so in capitals. Today the site has about 8,200 files.
- Only the lines of the examiner are made, and those whose voice `instead` changes. The build makes the choice appear where nine lines in ten have a sound of today. `npm run validate` says which do not, and stops if two people in a set would sound the same.
- `make-audio.mjs` alone makes the sounds without listening. With `--only <id>` it makes one again, and also prints the sounds that Piper was asked to say. For another try of Piper, change the number in `takes`.
- To say a line in other sounds, or to work on `scripts/piper-say.py`: these voices have one sign each for the vowels of "my", "town", "boy" and "day" (`phoneme_id_map`). Taken apart into two letters, "I" was heard
  as "he", "kite" as "Kate", and "I've" lost its "v".
- The usual voice of an exam in `scripts/audio-<exam>.json` must be that of its usual person, or the checks stop.

Whisper small listened to all sounds of a first set for the six people in Grade 5 (29 December 2026). Their `spoken` and `speeds` come from it. A line that was not heard as written was made again, up to eight times, also at another speed or without the last mark, and the best one was kept.
What is left is mostly spelling and words that sound the same (two, too). Two lines are a little less clear with several voices: "Tell me about a place you've visited recently" was heard as "you visited", and "with music on" as one word.
No person has listened yet.

## General practice

`content/general.json` is original too. A pair of words must differ in one sound only, in standard southern British English, and both words
must be common. `npm run validate` checks this against the phonemes, and that every sound file is there.

```sh
node scripts/make-audio.mjs --exam general --tts ../tts --jobs 3 --limit 2000
```

Files are 40 kbps in `public/audio/general/`: `words/<voice>/<word>`, `again/<voice>/<word>` (“Say … again.”), `sentences/<id>` and `<id>-slow`, `cues/<id>`, `ways/<id>-<n>`,
`points/<id>`, `gaps/<id>`.

- Four voices: `bf_emma`, `bf_isabella`, `bm_lewis` and `bm_fable`. Words in pairs are said by all four, other words by two. `bf_emma`
  is the examiner, so she says the cues and never the answers.
- Single words are made from the phonemes in the content, not from the spelling, so that "live" or "read" cannot go wrong.
- “Say … again.” is said by `bf_emma` and `bm_lewis`, also from the phonemes. If one of them says a word badly, put it in the word's
  `withoutAgain`. One voice must stay.
- The slower sentences are the normal ones, stretched (`slower`). Kokoro at a slow speed often adds a stray “uh” at the start.
- `scripts/audio-general.json` holds the speed for each kind. `changes` maps a clip to another `speed`, `input`, `phonemes` or `voice` when
  it came out badly. If a voice cannot say a word, put it in the word's `without`: each pair needs two voices that say both words.

Then let models listen to every clip:

```sh
node scripts/listen-general.mjs --models <folder> --out heard.jsonl
```

It measures length, silence and level. A phoneme model compares each word with the close word, and the two clips of a pair with each
other. A speech model writes down each sentence. This finds bad clips but does not replace a person who listens.

Both listen to “Say … again.”: the sound model compares the word with the mistake that its topic is about (“sink” for “think”), and the speech
model writes down the phrase. 26 of 256 were not heard right at first. 24 were remade at another speed, and 2 were left out (“arm” and “wood”
by `bm_lewis`). “nurse” by the same voice went later: a phone and Safari's engine heard it as “norse”. Of the 253 that stay, both models hear every one as written, or as a word that sounds the same, such as “whether”. No person
has listened to them.

Choices need one more check, because the author knows the answer. Give an independent reader every question of `points`, `gaps` and `texts`
without the key, written by a script from the real file, and ask for the best answer and for any second one that could be right. Fix or drop an
item where the reader disagrees or hesitates, then let another reader see what has changed. This was done four times with a language
model as the reader, until it agreed with every key. No teacher has read them.
