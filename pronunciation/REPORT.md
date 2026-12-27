# How far the sound model can be trusted

The app can listen to a short word and say which of two sounds it heard. The model is often wrong, so this page measures how often, and
turns that into rules for what the app may say. The numbers are in `src/sounds/words.json`, the rule is in `src/sounds/difficulty.ts`, and the
tools are in `scripts/sounds/`.

## In short

- **Most mistakes came from our side, not only from the model.** Today's lists of symbols miss what the model writes for British speech, and the
  limit between two words is not always at zero. With better symbols (`src/sounds/notation.ts`) and measured limits, “ship” is taken for “sheep”
  in 6% of synthetic recordings, not 47%.
- **A word inside a phrase is much safer than a word alone.** In “Say *ship* again”, 2% of words were taken for the other one and none was
  unclear, against 10% and 7% for words alone. Ask learners to say the phrase.
- **One result means little. A pattern means something.** The rule combines all tries at one sound. In simulations it wrongly tells 0 to 2% of
  learners who are right that a sound may need practice, after 10 tries. Real British speakers saying single words: 1% at most.
- **Four sounds are for listening only:** a (hat), u (cup), o (boat) and j (job).
- **Nothing here has been tested on French learners saying these words.** No open recordings of that exist. See “What this cannot tell”.

## What the app may say

`advice(ear, tries)` gives one of three answers for a sound, never a score:

| Answer | Say | When |
|---|---|---|
| `practise` | This sound may need practice | at least 5 clear tries, 3 different words, and a chance of at least 85% that the sound often goes wrong |
| `unsure` | We are not sure. Try again, with other words | that chance is between 60% and 85%, or there are too few tries |
| `quiet` | nothing | everything else |

How it works: for each sound we measured how the model's margin (score of the right word minus score of the other) spreads when the right sound was
said and when the other one was. So each try has a weight of evidence. The rule starts from “most sounds are mostly fine”, adds the evidence of each
try, and asks how likely it is that the sound goes wrong at least 4 times in 10. It is careful in five ways:

- a try never counts against the learner while the right word fits better;
- one try has a limited weight, so a badly misheard recording cannot decide;
- tries count for 80%, because one person's tries share a voice, a microphone and a room;
- the same word again counts less and less, because the model may simply mishear that word;
- a recording that fits neither word counts for nothing.

Never show the chance, the margin or a count of “wrong” words. Never comment on a single try: play it back beside the model voice instead.

### Simulation

Invented learners, 20 for each synthetic voice, sound and rate of mistakes. They are judged with numbers measured on the *other* family of voices only.

| The sound goes wrong | Words alone: told by try 5 | by 10 | by 20 | Half are told by | In the phrase: by 5 | by 10 | by 20 | Half are told by |
|---|---|---|---|---|---|---|---|---|
| never | 0% | 0% | 1% | – | 0% | 0% | 0% | – |
| 1 time in 10 | 0% | 1% | 1% | – | 0% | 0% | 1% | – |
| 3 in 10 | 0% | 2% | 3% | – | 1% | 2% | 3% | – |
| half the time | 2% | 9% | 16% | over 30 | 2% | 15% | 27% | over 30 |
| 8 in 10 | 18% | 49% | 70% | 11 tries | 30% | 73% | 90% | 7 tries |
| always | 49% | 82% | 89% | 6 tries | 83% | 95% | 98% | 5 tries |

The worst checked sound for false alarms is the short i in words alone: 2% after 10 tries, 4% after 20. A sound that goes wrong half the time is
mostly missed. That is the price of being fair.

The same rule on real people (words in random order, at least 5 words each):

- British speakers recording single words for Wiktionary: 0 to 1% told, for every checked sound.
- British speakers in conversation: 0 to 3%, except final -ed: 17 to 61% told after 10 words. Everyone drops these sounds in fast speech. So never
  check -ed in free speech.
- Three French speakers in conversation: h at the start 39 to 67% told after 10 words, short i 17 to 27%, -ed 29 to 53% (as for British speakers), others 0 to 7%. Only three people, and nobody
  checked by ear what they said, but these are the two sounds one would expect.

## Sounds

“Separation” is the chance that a word said right gets a higher margin than one said with the other sound: 1 is perfect, 0.5 is a coin toss.

| Sound | Confused with | Alone | Real British words, alone | In the phrase | Decision |
|---|---|---|---|---|---|
| short i (big) | long ee | 0.98 | 0.92 | 1.00 | check |
| long ee (green) | short i | 0.98 | 0.92 | 1.00 | check |
| short u (good) | long oo | 0.89 | 0.87 | 0.99 | check in the phrase only |
| er (work) | aw | 0.99 | 0.99 | 0.99 | check |
| th (think) | s | 0.93 | 1.00 | 0.99 | check |
| th (this) | z | 0.94 | – | 0.99 | check in the phrase only |
| h at the start | no h | 0.99 | – | 1.00 | check |
| no h (orange) | an added h | 0.99 | – | 1.00 | check |
| -ed said t, d | dropped | 1.00 | – | 1.00 | check, never in free speech |
| -s at the end | dropped | 1.00 | – | 1.00 | check, not over a phone line or headset microphone |
| ch (chair) | sh | 0.98 | 1.00 | 0.98 | check |
| a (hat) | u (cup) | 0.91 | 0.86 | 0.86 | listening only: one voice in four and a third of real words were heard as “u” |
| u (cup) | a (hat) | 0.91 | 0.86 | 0.86 | listening only |
| o (boat) | aw (bought) | 0.93 | 0.74 | 0.95 | listening only: weak on real voices |
| j (job) | the s of “measure” | – | – | 0.93 | listening only: misses 6 in 10 mistakes at a fair limit |

`words.json` has 10 to 15 common words for each. A word is in `listen` when at least one of four voices said it right and was not believed, or
when most mistakes in it were missed. For example “aunt”, “asked”, “thirty” and “question” are for listening only.

Weak forms (the unstressed vowel in “about”, “problem”, “banana”) cannot be checked: in each word tried, 35 to 60% were judged wrongly in one direction or the other. Wrong stress
with a full vowel in “vegetable” and “comfortable” was always noticed, but only two words were tried.

## Word pairs

20 voices, one recording each, words alone, after removing recordings where the voice was at fault. “1→2” is the share of recordings of the first
word that were taken for the second. The range in brackets is the 95% interval: with 14 to 20 recordings per word it is wide.

| Pair | Today 1→2 | Today 2→1 | Better 1→2 | Better 2→1 | Fits neither | Separation | Decision |
|---|---|---|---|---|---|---|---|
| ship/sheep | 47% (27–68) | 0% (0–17) | 6% (1–28) | 0% (0–18) | 11% | 1.00 | check |
| sit/seat | 53% (32–73) | 0% (0–18) | 11% (3–31) | 0% (0–18) | 0% | 0.99 | check |
| fill/feel | 20% (8–42) | 10% (3–30) | 11% (3–33) | 15% (5–36) | 5% | 0.94 | in the phrase only |
| full/fool | 60% (39–78) | 10% (3–30) | 32% (15–54) | 22% (9–45) | 8% | 0.82 | listening only |
| pull/pool | 63% (41–81) | 11% (3–31) | 19% (7–43) | 8% (1–33) | 24% | 0.89 | in the phrase only |
| hat/hut | 6% (1–27) | 60% (39–78) | 29% (12–55) | 25% (11–47) | 8% | 0.88 | listening only |
| cat/cut | 0% (0–17) | 45% (26–66) | 6% (1–27) | 18% (6–41) | 13% | 0.99 | listening only |
| bad/bed | 11% (3–33) | 6% (1–27) | 18% (6–41) | 6% (1–28) | 6% | 0.96 | listening only |
| walk/work | 0% (0–19) | 75% (51–90) | 6% (1–28) | 0% (0–19) | 0% | 1.00 | check |
| think/sink | 22% (9–45) | 6% (1–26) | 12% (3–34) | 6% (1–27) | 6% | 0.93 | in the phrase only |
| then/zen | 5% (1–24) | 25% (11–47) | 0% (0–17) | 20% (8–42) | 3% | 0.97 | in the phrase only |
| three/tree | 20% (8–42) | 0% (0–16) | 0% (0–16) | 0% (0–17) | 3% | 1.00 | check |
| mouth/mouse | 7% (1–31) | 0% (0–22) | 0% (0–23) | 17% (5–45) | 11% | 1.00 | in the phrase only |
| hear/ear | 6% (1–28) | 0% (0–19) | 8% (1–35) | 0% (0–26) | 28% | 0.95 | in the phrase only |
| hold/old | 0% (0–18) | 6% (1–27) | 0% (0–18) | 6% (1–27) | 3% | 1.00 | check |
| heat/eat | 6% (1–26) | 15% (5–36) | 6% (1–27) | 16% (6–38) | 5% | 0.98 | in the phrase only |
| chip/ship | 25% (11–47) | 0% (0–16) | 12% (3–34) | 0% (0–20) | 20% | 0.97 | in the phrase only |
| thin/thing | 0% (0–16) | 30% (15–52) | 11% (3–33) | 6% (1–26) | 10% | 0.96 | in the phrase only |
| work/worked | 5% (1–24) | 5% (1–24) | 5% (1–24) | 5% (1–24) | 0% | 0.99 | check |
| ask/asks | 0% (0–16) | 20% (8–42) | 0% (0–16) | 5% (1–24) | 0% | 1.00 | check |
| play/played | 10% (3–30) | 0% (0–16) | 11% (3–31) | 0% (0–16) | 3% | 0.99 | check |
| need/needed | 0% (0–16) | 5% (1–24) | 0% (0–16) | 5% (1–24) | 0% | 0.98 | check |

Better pairs for the same sounds, all fine with words alone: live/leave, slip/sleep, bit/beat, fit/feet, list/least, first/forced, bird/bored,
heart/art, hand/and, watch/wash, catch/cash, week/weeks, like/liked, look/looked, stay/stayed, want/wanted, start/started. Also “look-ed” said with an extra
syllable, against “looked”. Pairs to avoid: cup/cap, much/match, man/men, there/dare, they/day, three/free, worth/worse, desert/dessert, bag/back.

## Sentences

30 short everyday sentences, 8 voices, each said right and with the other sound in one word.

- **Do not transcribe to judge.** Moonshine makes sense of what it hears: when the word was said with the other sound it still wrote the right word in 41% (tiny) and 43% (base)
  of cases. It wrote “good”, “full”, “fish”, “home” and “three” nearly every time.
- **The sound model can check one chosen word, in some sentences.** In the 13 sentences marked `check`, none of 104 right words was blamed and 11 of 104 mistakes were missed.
  In the other 17, 43% of mistakes were missed, or (final -ed) the sound is not safe in natural speech.
- This was read by clear synthetic voices. Real speech is looser: British speakers in conversation had 11% of short i and 21% of h heard as the other sound.
  So a sentence gives evidence to the rule and no comment of its own. The main feedback is to record, listen and compare by ear.

## Voices and rooms

Trial words, the same recordings changed four ways. 3 voices for words alone (130 recordings), 2 in the phrase (89). “Other” is the share taken for the other word at a limit of zero, over all sounds,
the unsafe ones included.

| | Alone: other | fits neither | In the phrase: other | fits neither |
|---|---|---|---|---|
| clean | 8% (5–15) | 7% | 2% (1–8) | 0% |
| echo (a live room) | 8% (4–14) | 8% | 2% (1–8) | 0% |
| noise, 12 dB below the voice | 5% (3–11) | 35% | 7% (3–14) | 0% |
| phone line, 300 to 3400 Hz | 12% (7–18) | 15% | 13% (8–22) | 0% |

Speed matters little: slow words (0.8) 9% and 7%, normal 8% and 9%, fast (1.25) 12% and 7% (2 voices, words alone).

Echo does no harm. Noise mostly makes words alone unclear, which is harmless. A phone line removes what makes s, th and final -s different: “sink” became “think” and “asks” became “ask” for both voices.
Some wireless headsets switch to that quality when their microphone is on. If a recording has nothing above 4 kHz, do not check th or -s.

By voice, words alone: 2 to 18% taken for the other word, with one outlier at 29% (Piper `southern_english_female`). Kokoro and Piper voices give similar numbers,
so the result does not hang on one speech engine.

## Sounds in between, and a French voice

**French sounds.** Three voices read the trial words with French sounds in place of the English ones (i for both ship and sheep, no h, s and z for th), and a French voice (`ff_siwis`) read them both ways. The model
heard the French versions as the other word nearly always: short i 11 of 12, dropped h 9 of 9, “sink” for think and “mouse” for mouth 6 of 6, “zen” for then 3 of 3. With English sounds, the French voice still
made ship, fill and sit sound like sheep, feel and seat. This shows that the model does not repair a French accent when the mistake is complete.

**Steps in between.** For 4 voices, 8 pairs were blended in 8 steps. For ship/sheep and sit/seat the margin slides down step by step and crosses zero near the middle, so a vowel halfway gives weak evidence
either way and the app stays quiet, as it should. For think/sink it jumps at once. For walk/work the model says “walk” until the vowel is almost fully “er”, and for full/fool the margin hardly moves.

This does not tell where British listeners would put the line, nor how near to it French learners speak.

## Moonshine on clean speech

266 lines of the examiner's audio (3,480 words): tiny got 1.4% of words wrong and base 0.8%. Most are harmless spellings (eight and 8, realise and realize). The others
are small weak words: I'd, any, at, for, she's, they're, are. In real conversation much more is wrong: 37% (tiny) and 29% (base) of words by British
speakers, 26% and 22% by French ones, and again mostly I, you, the, and, a, it, is, of, to. Never tell a learner that a small word is missing or wrong.

## How it was measured

1. **Speech.** Words with their sounds written out, so the voice says exactly the wanted sound: 8 British and 1 American
   [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) voices, and 11 British [Piper](https://github.com/OHF-Voice/piper1-gpl) voices.
2. **Check of the voices, without the sound model** (`acoustics.py`). A vowel was dropped when its formants were closer to the voice's own average for the other vowel, or when the voice
   keeps the two vowels less than 40% as far apart as British speakers do. An h, th or s was dropped when the noise it needs was missing. About 6% of recordings went (158 of about 2,700).
   The word lists and sentences had no such check, so a few of their mistakes are the voice's. The British averages are those of Deterding (1997), written from memory: that paper could not be opened
   here, so check them before using them for anything else.
3. **Symbols.** The lists in `notation.ts` were chosen on synthetic voices, then confirmed on real British words.
4. **Limits.** One curve per sound (logistic), with real British words given the same weight as synthetic ones where there were enough. Then never on the learner's wrong side of zero.

| Source | Licence | Used for |
|---|---|---|
| Kokoro-82M | Apache-2.0 | speech |
| Piper `cori` | public domain (LibriVox) | speech |
| Piper `aru` (4 speakers), `vctk` (5 speakers) | CC BY 4.0 | speech |
| Piper `southern_english_female` | CC BY-SA 4.0 | speech |
| Wiktionary recordings, from the set `Reza2kn/wiktionary-ipa-audio-en` | free licences, not checked file by file | 821 real British words, half of them by one speaker |
| EdAcc, from `changelinglab/edacc-l1cls` | CC BY-SA 4.0 | conversation: 3 French and 9 British speakers |
| speechocean762 | Apache-2.0 on Hugging Face | read sentences by Mandarin speakers, with sounds marked by experts |

No recording is in this project. Not used: the Speech Accent Archive (site out of reach here, and copies state no licence), L2-ARCTIC (non-commercial, no French speakers), and
Common Voice (the sound model was trained on it). Piper's `alan` and `semaine` voices were left out for their licences.

On speechocean762 the margins agree with the experts: separation 0.93 over 1,248 sounds, 0.96 to 0.99 for dropped t, d, s and h and for th said as t. But short i and final ng,
marked as good by the experts, were often on the wrong side (56% and 33%). We cannot tell who is right there.

## What this cannot tell

- **How French learners really sound.** Their sounds lie in between, vary from word to word, and come with other habits in the same word. A synthetic voice that says “sheep” for “ship” is a clean,
  complete mistake, and those are the easiest to hear. Expect more mistakes to be missed than in the tables.
- **What a real room and a real microphone do together.** Echo, noise and a phone line were only imitated.
- **Whether “wrong” sounds wrong to people.** The model compares two sounds. An examiner cares about being understood.

Only recordings from learners, judged by ear by British listeners, can settle these. About 10 learners with 10 words per sound would show whether the limits hold.
One learner can already help, on their own device, with nothing sent anywhere: say each of about 40 checked words twice in the phrase, once with care and once naturally, listen back, and mark
the ones that sound wrong. If the marked ones do not have lower margins than the others, the limits do not fit that voice and the app should stay quiet.

## Run it again

The tools need Python with `kokoro` voices as files, `piper-tts`, `onnxruntime`, `scipy`, `praat-parselmouth` and `pyarrow`, all outside the project. Each file explains its options at the top.

```sh
python scripts/sounds/speak.py --out wav --kokoro kokoro --piper piper --set alone     # also carrier, lists, sentences, french, speeds
python scripts/sounds/acoustics.py --wav wav/alone --out checks.json
node scripts/sounds/listen.ts --in wav --out lp --model model_quantized.onnx           # --change echo, noise or phone
node scripts/sounds/score.ts --lp lp --vocab vocab.json > rows.jsonl
node scripts/sounds/rates.ts --rows rows.jsonl --checks checks.json
node scripts/sounds/table.ts --rows rows.jsonl --checks checks.json --real real.jsonl --quiet alone:short-u,alone:a-hat,alone:u-cup,alone:o-boat,alone:j-job,alone:th-this,phrase:a-hat,phrase:u-cup,phrase:o-boat,phrase:j-job --write
node scripts/sounds/simulate.ts --rows rows.jsonl --checks checks.json --phrase
```

After changing a word or a symbol, measure it again before letting the app check it. The numbers belong to the 8-bit file of the model. The 4-bit file was not measured.
