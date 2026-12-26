# Speakeasy: plan and content format

A free web app for practising the exact tasks of official English speaking exams. First exam: Trinity GESE Grade 7 (B2),
the speaking and listening test Trinity offers for UK settlement. First audience: French speakers. It prepares for the exam;
it is not a language course.

## Principles

- **Real exam tasks.** Phases, order and timings follow the published exam guide. Exercises use plain names. The speakeasy
  theme is in the look only: never in names, instructions or the examiner.
- **Private.** No cookies, tracking or server code, and no account needed. Recordings stay in memory and are never saved. Progress and
  notes stay on the device, unless the learner turns on sync with their own Google Drive ([GOOGLE_SYNC.md](GOOGLE_SYNC.md)). The app
  itself contacts no other site but that.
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

## The full mock exam

`/practise/mock`: all the parts in one go, with the greeting, the linking lines and the goodbye. `src/app/lib/mock.ts` holds the course as plain
logic, with the time and the chance passed in. The parts, their order, minutes and linking lines come from `mock` in the content.

- **Before:** the learner's own topic or an idea, then a check of sound and microphone. All the sounds that this exam may need are loaded there, so
  a lost connection does no harm later. If some are missing, it says so. The situation and the subjects are not shown.
- **During:** a clock for each part, and no pause, hints or phrases. The next part starts by itself. Whoever is speaking when time runs out has 15
  seconds to finish. With less than 10 seconds left, the examiner asks nothing new. The words show only when a sound is missing, or when chosen
  before the start, and the review says so. “Ask to hear it again” is allowed: the guide says so for the prompt, and we do it in every part.
- **Taps:** the learner still taps what a turn was about. An examiner that listens takes the place of that tap in one spot, `spoken` in `mock.ts`.
- **An interruption** (hidden page, call, lost microphone, sleeping device) turns the microphone off and stops the clock. The learner begins the same
  turn again or ends there. The review names each interruption.
- **Back:** during the exam, and in the review while there are recordings, Back or another address inside the app leads straight back and asks first.
  A second Back leaves. `useGuard` in `router.ts` does it. The single parts do not ask.
- **After:** a page for all of it and one for each part: time, share of speaking, recordings, checklist, model answer, and one or two exercises for
  what was not ticked. No grade.
- **Saved:** each finished part, at once, as an ordinary practice of that part. Nothing says that it was a mock exam.
- **Memory:** recordings are 16 kHz, 16-bit WAV files, 1.9 MB a minute, so 14 minutes of speaking take 27 MB. Only one part is on the page at a time.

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

**Check trial.** `/trial-check` finds out whether a phone can run the large sound model, before anybody relies on the check of “Say … again.” below. No page links to it.

- The model runs in one worker, a single file under `/check/`, with a policy that allows WebAssembly and nothing else. The page fetches
  and checks the files, hands them over as Blobs and believes only finite numbers and known symbols. The worker first gives up storage and network, and is tested before every round.
- The engine reads the weights one by one from the Blob (`src/check/lazy.ts`), which nearly halves the highest memory. This depends on the
  engine's version, so another version stops the build until it has been tried.
- A mark in `localStorage` says which stage a round was in. If it is still there when the page opens, and no other tab holds the lock, the page had closed.

## General practice

Useful for any exam, and kept apart from the exam exercises. Three exercises and a review, without time limits.

- **Sounds and words:** "Listen and choose" plays one of two close words, says at once which it was, and lets both be heard
  again. It never asks for the microphone. "Say the words" shows a word, records it, and plays the example and the learner
  one after the other. A round starts with at least three words alone. For the sounds that are hard for many learners, up to seven
  words then come in "Say … again.", because a word between two others is closer to real speech. A word is always
  practised in one way, so `say/<word>` stays one thing to remember, whichever way it was said when it was first noted.
- A recording is deleted when the learner goes on, leaves the round, or hides the page, even for a moment.
- **Short sentences:** listen, repeat, compare. Strong syllables, the main stress, pauses and joined words are marked. Each
  sentence also has a slower recording.
- **Useful phrases:** a cue is heard, the learner answers from memory, and only then sees two or three good ways, marked B1 or B2.
- **Review:** see below. It can leave out what must be spoken.
- **Mixes** (`src/app/general/mix.ts`): each of the three pages starts with a mix of all its topics. "Mix of everything" takes ten
  exercises from all three, or only what is heard. No topic comes twice until each has had a turn, and none follows itself. Up to
  about half is due for review; then comes what was practised least. The end names the topics that were hard, not the way there.

**Nobody has to rate themselves.** After saying something, "Next" is the main button and counts as fine. "Bring it back tomorrow" is there for whoever wants it.
With the check below switched on, a recording of a word that it knows well has only "Next", and the check decides after the round. Without a recording, the second button is there.

**The check of sounds** is optional and off until it is switched on: in Settings, on the page of a sound that it knows, or at the end of a round. The last two offer it
only until the learner says no. Switching it on downloads the model (332 MB) from our own site. The code that the trial page also uses is in `src/check/`, and the rest in `src/app/check/`.

- **The round:** in a topic that can be checked, "Say the words" then has only phrases ("Say … again.") that can be checked. Other topics say that they cannot be checked.
- **When:** only after the round, in a new worker that ends after it. "Skip", leaving or hiding the page ends it at once, and the recordings go.
  One check runs at a time, over all tabs, because of the memory.
- **What it says about words:** "Worth another go", with the example, the learner's own recording until the page is left or hidden, and "It sounded nearer to long oo, as in food."
  The rest is "Nothing stood out" or "We could not hear these well". It never says that a word was right or wrong, and gives no number.
- **What comes back:** a word counts as practised at "Next", so nothing is lost if the check is skipped, fails or never ends. After a check, words worth another go come back the
  next day. Where nothing stood out, a word that is due comes later, but it never leaves Review by the check alone, because the check misses many mistakes: every 21 days at most.
- **When a word is named:** only below a strict limit, `strong` in `src/sounds/words.json`. A sound without a limit is not checked in the app, and neither is a word under `listen`.
- **Experimental sounds** (`experimental` in the same file) are short i, short oo, er, and -ed said t or d: few British samples, or many mistakes missed. They have the label
  "Experimental" and their own group after the round. Nothing follows from them by itself: no change to Review, no number saved, no sentence about the sound. The learner may bring a word back. Another sound joins as data: a limit, the flag, and its words in a topic.
- **What it says about a sound:** at most one sentence in a round, "Long ee, as in green: this sound may need practice." It needs at least five clear tries with three words.
  `src/sounds/difficulty.ts` weighs the last tries with how often the model is wrong (`phrase` in `src/sounds/words.json`).
- **What is saved:** `tries`, below, as numbers. Whether it is on belongs to the device: `speakeasy:check` is not part of a saved copy.
- **When it goes wrong:** missing or damaged files are never downloaded again by themselves, and the check is then off. A mark (`speakeasy:check:busy`) shows that the page died during
  a check. Twice in a row switches the check off. The next page of the general practice says so once, and Settings says why.
- **How far it can be trusted:** measured with words in the phrase from 10 synthetic British voices, and single words from British people (Wiktionary). "Named" is how often a good word was
  named, "missed" how often a wrong one was not. **On clear synthetic British voices, about 2 in 100 good words or fewer were named.** The British samples are small, so the real
  figure may be higher: the last column but one gives the upper bound (95%, one side). The limits were set on the same data, so all of this looks better than it is.
  **For real people in the phrase, and for learners, it is unknown.** In 20 tries with all words right, no sentence about a sound ever came.

  | Sound | Limit | Named, synthetic | Named, British people | At most, in 100 | Missed |
  |---|---|---|---|---|---|
  | short i, experimental | −3.5 | 0 of 420 | 1 of 88 | 6 | long ee: 108 of 140 |
  | long ee | −2.5 | 0 of 420 | 1 of 69 | 7 | short i: 46 of 140 |
  | short oo (good), experimental | −3.5 | 0 of 300 | 1 of 41 | 12 | long oo: 60 of 100 |
  | er (work), experimental | −3 | 5 of 270 | 0 of 21 | 14 | or: 26 of 90 |
  | h | −3 | 0 of 360 | 1 of 52 | 9 | no h: 13 of 120 |
  | no h | −4 | 0 of 330 | 0 of 57 | 6 | h: 5 of 110 |
  | -ed as t, experimental | −4 | 4 of 270 | 0 of 14 | 20 | no ending: 9 of 90, one syllable more: 22 of 90 |
  | -ed as d, experimental | −4 | 0 of 270 | 0 of 25 | 12 | no ending: 7 of 90, one syllable more: 46 of 90 |
  | s at the end | −5 | 0 of 300 | 0 of 58 | 5 | no s: 1 of 100 |
  | ch | −3.5 | 0 of 300 | 1 of 66 | 7 | sh: 19 of 100, s: 0 of 100 |

  The synthetic good words were heard clean, with echo and with noise. "Girl" and "helped" were each named 3 times in 30, so they are no longer checked.
  In fast, free conversation (EdAcc), good sounds are often weak or left out, so far more of them would be named. The app only checks "Say … again.", where words are said with more care.

- **th** is not checked. The model often writes other sounds when British people say th well. Under a limit strict enough for single words, about half of the s and z in its place are missed, and in free conversation 12 in 100 good th as in "think" were still named.
- **What it does not hear:** "e" or "ar" for the vowel of "work", "u" as in cup for the vowel of "good", and "e" for short i. It writes the first of these for good British speech too.
- The s at the end is not checked in a recording without sound above 4 kHz, such as from some headsets.

**What comes back** (`src/app/general/schedule.ts`): something missed comes back the next day. If it goes well then, it comes back
after 3 days, then 7, then 21, and then no more. A miss starts again at one day. Trying early changes nothing. What went well
from the start is not scheduled. Days begin at midnight on the device. There are no scores and no streaks.

**What is saved:** for each thing, `{ id, at, times, missed, step, due }` in `general` of the saved state. Two copies are
merged thing by thing, and the last try counts, so this can be synchronised later. Merging gives the same result in any order, in any groups
and however often, also with equal times (`test/merge.test.ts` tries thousands of copies). In a file that is loaded, a time more than a day
ahead of this device becomes now, so that a wrong clock or a hostile file cannot win for ever. A day in Review that is further away than
anything can wait counts as ready. Ids are `hear/<word>-<word>`, `say/<word>`,
`sentence/<id>`, `phrase/<id>`, `point/<id>`, `gap/<id>` and `text/<id>`. Ids that the content no longer has are kept but not shown.

The check of sounds has `tries` (saved state, version 4): `{ forgotAt, lists: { id, set, tries: { word, at, margin, clear }[] }[] }`, the last 20
tries at each sound. Two copies are merged by taking all different tries and keeping the newest 20, so the order does not matter here either.
`forgotAt` is the last "Forget my sounds": nothing up to then comes back, from a copy or a file. `set` is the number of the limits in
`src/sounds/words.json`. **Raise it whenever the limits, the model or the compared sounds change**: tries with another number are dropped, also
those from a newer version. A try dated in the future is dropped when a file is loaded.

**Sounds:** each file is stored on the device once it has been played. All of them are stored only when somebody asks (see Offline below).

### Without speaking

For places where one cannot speak, such as the Tube. It has its own page in Practise, never asks for the microphone, and a mix takes
3 to 5 minutes. It can be stopped at any time: each thing is saved when it is done. The same review and privacy rules, and no score.

1. **Close words:** "Listen and choose", as above.
2. **Understand the examiner** (26): hear a situation or an opinion, choose what the problem or the point really is, then the best
   question or reply. One line says why each other choice is weaker. These are not the exam prompts.
3. **Missing words** (30): a sentence is heard, and one or two missing pieces are typed or chosen: weak forms, linking, verb endings.
4. **Text only** (60, in 10 topics): the functions and grammar of the grade, by choosing, ordering or completing useful spoken sentences.

- Each row says "Needs sound" or "Text only", and "No sound now" leaves out the first kind.
- Typed answers are untrusted: at most 40 characters, compared as text, never put in markup, never saved. Capitals, apostrophes and
  full stops do not count (`src/app/general/answers.ts`).
- **Offline:** "Download for offline" (on this page and in Settings) shows the size, then stores all sounds of the general practice.
  A note among the sounds (`wanted/more`) says that somebody asked for it, so an update fetches the new or changed files by itself.
  "Remove" deletes the sounds and the note, but never the examiner's voice.
- **Checks of the choices** (`scripts/check-general.ts`): the right one is the longest, or the shortest, in at most 40% of each group, and
  each set of choices must share more words with its own text than with any other, so that choices cannot slip to another text.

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
  mock: {                                                 // the full mock exam; lines by their id in greeting or closing
    minutes: number; start: string[]; end: string[];      // minutes: all of it
    parts: { phase: Phase; minutes: number; opening: string[]; between?: string;  // between: when the subject changes
      next: { item: string; go: string; name: string }[] }[];                     // an exercise for a checklist item that was not ticked
  };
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

`content/general.json` is the general practice (`src/app/general/types.ts`):

```ts
interface General {
  id: 'general'; voices: Voice[];
  sounds: { id; name; example; tip; pairs: [string, string][]; say: string[]; again?: string[] }[];   // a pair differs in one sound only; `again`: words said in “Say … again.”
  words: Record<string, { sounds: string; without?: Voice[]; withoutAgain?: Voice[] }>;                      // phonemes with a space between them, ˈ before the stressed syllable; voices that say it badly
  sentences: { id; name; tip; items: { id; marked: string }[] }[];                   // [strong], {main stress}, | pause, _ joined words
  phrases: { id; name; about; items: { id; cue; task; ways: { level: 'B1' | 'B2'; text }[] }[] }[];
  points: { id; name; kind: 'situation' | 'opinion'; text; point: Ask; next: Ask }[];   // Ask = { right; wrong: [text, why][] }
  gaps: Gap[];                                                                          // Gap = { id; text: 'I [should have] called'; also?; wrong: string[][]; about }
  texts: { id; name; about; items: ({ type: 'choose'; id; situation?; text; right; wrong } | { type: 'order'; id; situation; start; parts; about } | Gap & { type: 'write'; hint })[] }[];
}
```

The id of a word is the word itself.

## Order of work

1. Base and exam practice for Grade 7 (now).
2. General practice: sounds and words, short sentences, useful phrases, review, and the exercises without speaking (now). "Say … again." has an optional check of what is said (now).
3. Feedback on pronunciation, weighted by how often the model itself is wrong: the check of sounds (now). Next: its limits, measured with real learners.
4. Full 15-minute mock (now).
5. Google Drive sync, as in *Life in the UK*: built. See [GOOGLE_SYNC.md](GOOGLE_SYNC.md).
6. GESE Grade 5 (B1), then other exams.
