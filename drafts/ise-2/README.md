# ISE II practice content: index of fields

Original, unofficial. Facts about the exam: `../ise2/FORMAT.md`. Apostrophes are straight, quotation marks curly.
`python3 -B build.py` makes the JSON files from `src/` (edit there; the shuffle has a fixed seed). `python3 -B check.py` checks them.
Every file has `exam`, `level` and `note` (show the note: the people, places and figures are invented). Ids are unique across the four files.

## speaking.json
- `topic`: `what`, `steps`, `notesExample` (`good` notes, `bad` notes, `why`), `ideas` (`title`, `points`), `followUps` (the examiner's questions, fit any topic), `askExaminer` (questions a learner can ask), `examinerAnswers` (replies to those: `experience`, `opinion`, `other`), `phrases`, `checklist`.
- `collaborative.tasks[]`: `kind` (situation, dilemma, opinion), `functions`, `prompt`, `replies[]` (each is a hidden fact: `about`, `asks` = likely questions, `line` = what the examiner says only then), `fallback[]` (`after`: question, suggestion or comment that no reply fits).
- `conversation.subjects[].questions[]`: `ask`, `followUp`, `back` (the examiner's answer to "What about you?").

## listening.json
`recordings[]`: `transcript` (paragraphs separated by an empty line; read all of it aloud), `speaker`, `words`, `plays`, `firstTask` and its answer `gist`, `secondTask` (said before the second hearing), `points[]` (`heading`, `items`: `point`, `proof`), `answerSeconds`, `model`. A good answer needs most of the points, not all.

## reading.json
- `long[]`: `paragraphs`, `questions`: `paragraph-titles` (q1-5, `options` A-F, `unused`), `true-statements` (q6-10), `gaps` (q11-15).
- `multi[]`: `texts` A-D (the infographic also has `infographic`: `source`, `sections`, `rows`; its `text` is the version for screen readers), `questions`: `which-text` (q16-20), `true-statements` (q21-25), `summary-notes` (q26-30, `groups`).
- Every answer has `why` and `proof` (an exact sentence or line of the text; `proofText` names the text in a set).
- `true-statements`: `options` A-H with `correct`. The five letters may be given in any order: compare them as a set.
- Typed answers: `___` marks the gap. `answer` is shown, `accept` lists all accepted forms. Ignore capitals, outer spaces and a final full stop; treat curly and straight apostrophes as the same.

## writing.json
- `readingIntoWriting[]`: `readingSet` (id in `reading.json`), `prompt`, `points` (ideas in the texts, with `text` and `proof`), `checklist`, `model`.
- `extended[]`: `genre`, `prompt`, `checklist`, `model`.
- `words`: lowest and highest number of words.
