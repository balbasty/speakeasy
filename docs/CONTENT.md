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
- LanguageCert General has only its speaking and its listening here, and `partly` says so. In `aloud`, `text` is what the learner reads, and its sound is only the example that is played afterwards. The first question about a text is always the same one (`aloud.main`): what the text is mainly about. `main` in each text is a good answer to it, 40 to 50 words in the learner's own words, with nothing that the text does not say.
  After that each text has three questions, and each talk has three too. They ask for an opinion, for other people, or for “what if”, and never for something that the text, its `main` or a good talk has already said. The next line never judges the last answer. In a text, only a year may be in figures. No subject or situation is one of LanguageCert's own.
  `apart` lists what is about the same thing in different parts, with the ids of texts, situations, subjects of talks, questions, or whole areas of questions. Only one of each group comes in a mock exam. Look for such pairs whenever something is added.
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

LanguageCert General has two sets. `test/fixture/heard.ts` is a complete made-up example, `src/app/lib/types.ts` has the types, and `scripts/check-heard.ts` has every rule below. An exam has all of `finish`, `dialogues`, `notes`, `debate` and `heard`, or none of them. With them, `partly` is `{ here: 'speaking and listening', missing: ['reading', 'writing'], … }`.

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
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0), voice `bf_emma`.

Use `--exam gese-5`, `--exam languagecert-b1` or `--exam ise-2` for the others. Without it, the script works on Grade 7.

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
- `bitrates` gives one sound another bitrate. `beeps` names plain tones: `{ "beep": { "hz": 880, "secs": 0.6 } }`.

A recording may have several voices in one file: its line has `turns`. Only the listening with marked answers uses this. Each turn is made by itself, all turns of one voice are brought to the
same loudness as those of the other, and then they are joined:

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

The app's own words about the listening come from the content. The build looks for `heard` (`MARKED_LISTENING` in `src/config.ts`), and only then the list of exams, the pages about the exam, both notices about privacy, the terms and the description of the site speak of it. `MARKED_LISTENING=off npx vite build --mode fixture --outDir <folder>` makes the made-up exam without a listening.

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

The 60 sounds of its listening were made on 28 December 2026, and two models listened to all of them (Moonshine base and Whisper small). The conversations and discussions have the voices `bf_lily` and `bm_george`, and some `bf_isabella` and `bm_lewis`; the owner listened to these pairs and chose them. The two talks have `bf_alice` and `bm_george`, and may be made again.
At speed 0.8 the narrator said a small “a” before “Conversation One”, so these seven lines have speed 1. Two lines have no last full stop, because a sound was heard after it. Every answer and every `proof` was heard by at least one model, but for spelling (license, root) and the invented name Ellerford. “Hall” is heard as “hole”: this is how these voices say it.
The mock exam takes 30½ minutes, 11½ of them for Part 2, and the exam says about 35. The mix takes a little under 5 minutes of sound and pauses, the longer one 10 or 12.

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
