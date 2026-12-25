# Exam content and audio

The content of each exam is one file, `content/<exam>.json`, in the format described in [PLAN.md](PLAN.md).
All of it is original. Ids are permanent: change the text of a line, never its id.

- `greeting`: hello, a first question, then the start of the topic, in that order.
- `closing`: chosen by id. `closing-to-interactive` and `closing-to-conversation` open the next phase,
  `closing-next-subject` changes subject inside the conversation, then `closing-end` and `closing-goodbye`.
- In each interactive task, the first line of `other` suits an unexpected question. The next ones suit a suggestion
  or a comment.
- The examiner's lines in a model talk are the same as in the task, so they agree with the practice.
- The topic's model text has paragraphs, separated by an empty line.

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

Kokoro and ffmpeg are not dependencies of the project. Install ffmpeg, then put Kokoro in a folder of its own:

```sh
mkdir ../tts && npm install --prefix ../tts kokoro-js
node scripts/make-audio.mjs --tts ../tts
```

The first run downloads the model (about 330 MB). Only lines that are new or changed are made, and audio with no line is
deleted. Options: `--dry` shows how many lines need audio, `--limit 45` works in batches, `--only id,id` remakes some lines.

`scripts/audio-<exam>.json` holds the settings and a hash for each line:

- `voice`, `speed` and `loudness` (LUFS) apply to every line. Changing one remakes everything.
- `spoken` maps a line id to what the voice should read, when it says the written text badly. The app shows the written
  text.

After any change, listen to the new files and run:

```sh
node scripts/check-gese-7.mjs
```
