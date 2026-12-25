# Speakeasy: plan and content format

A free web app for practising the exact tasks of official English speaking exams. First exam: Trinity GESE Grade 7 (B2),
the speaking and listening test Trinity offers for UK settlement. First audience: French speakers. It prepares for the exam;
it is not a language course.

## Principles

- **Real exam tasks.** Phases, order and timings follow the published exam guide. Exercises use plain names. The speakeasy
  theme is in the look only: never in names, instructions or the examiner.
- **Private.** No cookies, accounts, tracking or server code. Recordings stay in memory and are never saved. Progress and
  notes stay on the device. The app itself contacts no other site.
- **Honest.** The app never predicts a pass or gives a grade. It cannot judge answers, and says so. With the optional
  models it guesses which reply suits a turn, and it can guess wrong. Feedback is playback, a checklist, a model answer and
  time spoken.
- **Works on a phone.** An iPhone 13 mini is the smallest target. No exercise needs a speech model.
- **Original content.** Never copy Trinity's prompts, sample answers or descriptors. Say that the app is unofficial.

## The exam: GESE Grade 7

Source: Trinity's exam guide, <https://www.trinitycollege.com/resource?id=5755>, pages 29 to 34.
Total 15 minutes, one examiner, by video call.

| Phase | Time | What happens |
|---|---|---|
| Topic | up to 5 min | The candidate leads a talk on a topic they chose and prepared. The examiner interrupts and asks questions. Notes are allowed and shared with the examiner. No script: reciting lowers the mark. The topic must not be one of the subject areas below. |
| Interactive | up to 4 min | The examiner reads a short prompt aloud. The candidate must then keep the talk going by asking questions and commenting. Examiner turns are much shorter. If the candidate stops, the examiner does not help. The prompt may be repeated on request. |
| Conversation | up to 5 min | The examiner picks two subject areas. Both sides share the work of keeping it going. |

**Subject areas:** education; national customs; village and city life; national and local produce and products; early
memories; pollution and recycling.

**Functions:** giving advice, advantages and disadvantages; making suggestions; describing past habits; possibility and
uncertainty; asking for more information and opinions; agreeing and disagreeing.

**Grammar:** second conditional; simple passive; used to; relative clauses; modals for advice and suggestions; modals and
phrases for possibility; connectors such as because of, due to.

**Marking:** each phase gets A, B, C (pass) or D (fail), and counts equally. Two Ds fail the exam. Examiners look at
communicative skills, functions, range and accuracy of grammar, vocabulary and pronunciation, and fluency.

## Practice, phase by phase

- **Topic:** choose a topic, write short notes (points, not sentences), then talk. When the speaker pauses and taps, the
  examiner asks a general question that suits any topic ("Can you give me an example?").
- **Interactive:** the examiner reads the prompt; its text is hidden at first. After each spoken turn, the learner taps what
  they asked about, and the examiner gives the matching short reply. "Something else" gets a general reply.
- **Conversation:** the examiner asks; the learner answers aloud; follow-ups come next. "I asked a question back" plays the
  examiner's own answer.
- **After each:** play back, tick a short checklist, compare with a model answer and useful phrases.

## The examiner without tapping

An optional download, on the device only. The learner speaks, and the examiner answers without a tap. `src/understand/`
holds it. So far only the trial page `/trial-examiner` uses it.

- **Hear:** Moonshine base, or tiny, writes down the turn. A long turn is cut at its pauses first.
- **Choose:** e5-small compares the turn with example questions for each prepared reply. When it is sure, the reply plays.
  When it is not, the app shows two or three guesses to tap, and always "Something else".
- **Conversation:** plain rules notice "And you?" and "Could you repeat that?". The follow-up that the answer has not
  covered yet comes first.
- **When the engine fails:** it starts again by itself, first without helper threads, then also with one model at a time,
  and does the same turn again. If nothing helps, the learner taps. iPhones and iPads start without helper threads.
- **Measure:** `scripts/try-understanding.mjs` gives the numbers for the labelled turns in `test/understand/`. Settings
  come from the development turns only.

**Which examiner.** The learner picks the examiner's model from a list in Settings. `tap` uses no model and is where
everybody starts. `match` is the one above. One or two chat models may follow, for computers.

- The choice is saved on the device under its own key, `speakeasy:examiner`. It is not part of the learner's progress, so it
  is never exported or synced: what suits a computer may be too much for a phone.
- Each way is an `Examiner` (`src/understand/examiner.ts`). It gives a prepared line, words of its own, or nothing.
- The app always calls it through `SafeExaminer`. If a model fails, takes too long or gives something unusable, the learner
  taps and the prepared lines go on in their usual order. Tapping is always there.

**Chat trial.** `/trial-chat` tries two large models on computers, before one becomes a way in Settings. It follows
[SAFETY.md](SAFETY.md), and so must an examiner in the app.

- The model has no powers: words in, words out. It has no tools, and the page does nothing because of what it says. The
  instructions hold no secret. The rules for safety are in code, not in the instructions.
- The reader compares both models with the prepared lines without knowing which is which. That decides, not our opinion.
- Rules find only what they know. A model can still say something wrong or odd that no rule finds, so the page says so.

## Content format

One file per exam in `content/`, first `content/gese-7.json`. Ids are permanent: progress is stored against them.

```ts
type FunctionId = 'advice' | 'suggest' | 'past' | 'possible' | 'elicit' | 'agree';
type AreaId = 'education' | 'customs' | 'places' | 'produce' | 'memories' | 'pollution';
interface Line { id: string; text: string }              // spoken by the examiner; audio is audio/gese-7/<id>.mp3
interface Phrase { text: string; use: string }           // a useful phrase and when to use it
interface Model { text: string; notes: string[] }        // a spoken-style B2 answer (the topic's has paragraphs, split by an empty line); notes say what makes it work
interface Exam {
  id: 'gese-7'; name: string; level: 'B2'; source: string;
  greeting: Line[]; closing: Line[];                      // start, moving between phases, end
  topic: {
    ideas: { title: string; points: string[] }[];         // inspiration only, 4-5 points each, never a subject area
    interruptions: Line[];                                // suit any topic
    model: Model & { title: string }; phrases: Phrase[]; checklist: string[];
  };
  interactive: {
    tasks: {
      id: string; title: string; functions: FunctionId[];
      prompt: Line;                                       // 2-3 sentences: a situation, never a direct question
      replies: { about: string; line: Line }[];           // 5-6; `about` is a short label such as "the cost"
      other: Line[];                                      // 2-3 general replies for anything else
      questions: string[];                                // 6-8 good questions, shown afterwards
      model: { who: 'you' | 'examiner'; text: string }[]; // 8-12 turns
    }[];
    phrases: Phrase[]; checklist: string[];
  };
  conversation: {
    areas: {
      id: AreaId; title: string; words: { word: string; meaning: string }[];  // 10-12, plain meanings
      questions: { id: string; ask: Line; followUps: Line[]; back: Line; functions: FunctionId[]; model: Model }[];
    }[];
    phrases: Phrase[]; checklist: string[];
  };
}
```

The example questions are in a second file, `content/understand/gese-7.json`, because only the optional models need them.
Its replies are named by the id of their line.

```ts
interface ExampleFile { exam: 'gese-7'; tasks: Record<string /* task id */, Examples> }
interface Examples {                                      // 5-12 sentences in each list, no sentence twice in a task
  replies: Record<string /* line id */, string[]>;        // questions that this reply answers
  question: string[];                                     // questions with no prepared reply
  comment: string[];                                      // suggestions and comments
}
```

## Order of work

1. Base and exam practice for Grade 7 (now).
2. General practice, useful for any exam and kept apart from the exam exercises:
   - **Sounds and words:** hear two close words and choose, then say them. Speech is checked only for sounds the model hears reliably; the others are for listening.
   - **Short sentences:** listen, repeat and compare your recording with the example, with stress and rhythm marked.
   - **Useful phrases:** asking back, giving an opinion, gaining time, said aloud from a cue.
   - Lists can be browsed by sound or theme. What was difficult comes back later (spaced review).
3. Feedback on pronunciation, weighted by how often the model itself is wrong. Only repeated difficulties are mentioned, never a score.
4. Full 15-minute mock.
5. Google Drive sync, as in *Life in the UK*.
6. GESE Grade 5 (B1), then other exams.
