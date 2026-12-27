# Benchmarks

What was measured for Speakeasy, so that nobody measures it again. This branch shares no history with `main` and is never merged or built.
The app's own rules, drawn from this, are in `docs/PRONUNCIATION.md` and `src/sounds/words.json` on `main`.

**Before measuring anything, look here.** Run something new only if the question is new, or if the model, the word list or the way of recording has changed. Then add it below.

| Question | Answer, in short | Where |
|---|---|---|
| Can the sound model tell the right word from a likely mistake? | Yes for some sounds, better in "Say … again." than for a word alone | `pronunciation/REPORT.md` (first round), `pronunciation/LIMITS.md` (limits now in the app) |
| Which word of a close pair was said? | ship/sheep: 6% and 0% taken for the other, once the symbols were improved. 22 pairs in a table | `pronunciation/REPORT.md`, "Word pairs" |
| Which sounds does the model get wrong too often? | Marked experimental, or left out (j, some words) | `pronunciation/LIMITS.md` |
| How are good British speakers judged? | At most 1 in 100 told that a sound may need practice, for single words after several tries | `pronunciation/REPORT.md` |
| And French speakers? | Only three, in free conversation. h, short i and -ed were named most. **Nobody has been measured saying the app's own words** | `pronunciation/REPORT.md` |
| Do louder recordings change the check? | No, nothing that matters | `loudness/summary.txt` |
| How well does speech to text (Moonshine) hear the exam sentences, British and French speakers? | Raw results, without a written summary | `speech-to-text/` |
| Are the app's own clips clear? | Raw results of listening to each clip with the models | `clips/` |
| Can a spoken reply be matched to the expected one? | Raw results, clean and noisy, tiny and base | `reply-matching/` |
| Can the app name the word it understood ("Check it")? | Yes for one known mistake: reliable sounds said right 94 in 100 (0 wrong, 6 not sure), mistakes named 81 in 100. Synthetic voices only | `word-heard/SUMMARY.md` |
| And for a word said alone? | Reliable for 54 of 283 words, experimental for 144, weak for 85. Right words understood: 89, 88 and 70 in 100; mistakes named: 84, 83 and 63. Limits set on the same data, mostly 7 synthetic voices | `word-heard/single/SUMMARY.md` |
| Could words inside whole sentences be checked? | For chosen words in prepared sentences, perhaps: 11 of 104 mistakes missed. Not measured on the app's own sentences | `pronunciation/`, summary in `word-heard/single/` |
| And out of a longer list of about 1,500 words? | No: another word came first for 13 in 100 clear good words | `word-heard/SUMMARY.md` |
| How long does one word take, and how much memory? | About 5 s for the first and 2.4 s later in Chromium on 4 shared cores. No phone measured | `word-heard/probe-*.txt` |
| Which small language model answers best as an examiner? | Raw answers, blind sheets, keys and marks | `chat-models/` |

## Not measured yet

- French or other learners saying the app's words, and real phones.

Known from the owner's devices: on an iPhone 13 mini (Safari), three models loaded together crashed the page, and so did the sound model on the graphics chip. It works on the processor, loaded alone.

## Main files

One JSON object a line. `margin`: how much better the right word fits than the mistake (below 0: the mistake fits better). `fit`: how well the best of them fits at all, 0 is perfect. `heard`: the sounds that the model wrote.

- `pronunciation/results/syn2.jsonl`: pairs by synthetic voices, clean and changed. `syn.jsonl` is an earlier run, `c.jsonl` with echo, `cc.jsonl` in a phrase.
- `parts3.jsonl`: "Say … again." by voice, word and mistake, with the score of each possible sound. New limits can be tried on this without running the model.
- `realall.jsonl`, `wik.jsonl`, `ed.jsonl`: real people (Wiktionary and EdAcc). `so.jsonl`: speechocean762, learners of English.
- `t*.txt`, `sim*.txt`, `thresh.out`, `limits*.out`: tables made from these.
- `pronunciation/tools`: the scripts kept in order. `pronunciation/adhoc` and the scripts in other folders: as they were, for reading. `SCRATCH` and `REPO` stand for folders that are gone.

Not here: recordings, and the model's raw output for each (about 650 MB). The recordings can be made or downloaded again with the scripts.

## Sources

The results hold short transcripts from these sets, and no recordings. Names of Wiktionary's speakers were replaced by numbers.

- **EdAcc**, The Edinburgh International Accents of English Corpus, University of Edinburgh, CC BY-SA 4.0
- **speechocean762**, read sentences by Mandarin speakers with sounds marked by experts, Apache-2.0 as given on Hugging Face
- **Wiktionary** and Wikimedia Commons, the recordings' own free licences
