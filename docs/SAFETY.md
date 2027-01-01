# What we do not trust

These rules bind every part of Speakeasy where a person or a model puts in words. Today that is Free conversation (`/trial-chat`). An examiner
in the app that uses such a model must keep all of them. The examiner that listens (`src/examiner/`) makes no words of its own, and keeps those that apply to it.
In the app, what it understood can only choose among the examiner's prepared lines, or stop the exam.

**Not trusted:** typed text, what the speech model heard (a recording can hold another person's voice), everything a model
gives back, saved data, imported files, and the address of the page.

1. **A model has no powers.** Words in, words out. It gets no tools, no links, no storage and no network. Nothing it says can
   change the page, the timer, the settings, a result or a mark. Its instructions hold no secret: assume it reads them out.
2. **Clean what goes in.** Limit the length, normalise the letters, and keep only the characters on the list, so that no text
   can open a new turn or role in the model's format. The learner's words go only into the learner's turn, never into the
   instructions.
3. **Clean and check what comes out.** The same cleaning, then the checks: one short line, no markup, code, address, e-mail or
   phone number, no claim to be human, an examiner or a mark, no advice on law, health, money or visas. If a check fails, the
   examiner says a prepared line. Show text only as text, never as HTML. The voice gets the same text.
4. **Distress has a fixed answer, in code.** The check runs before the model sees the words, and again on its reply. The app
   leaves the role play and gives the UK help numbers. These come from our code, never from a model, and nothing of it is kept.
   Threats, abuse and sexual content also have fixed answers.
5. **Forget what was refused.** A refused exchange does not go back to the model. The history is short, and "start again" empties it.
6. **Limits in code.** Time, pieces and letters are counted outside the model. Over the limit, its worker is stopped.
7. **The policy is the second wall.** Each page may reach only the hosts it needs, and the app reaches none but its own. Even a
   model that is completely tricked must have no way to send anything.

**When the app only listens** (`src/safety/spoken.ts`). A learner who speaks for an exam says many words that would be alarming in a chat, and the
speech model mishears. So the lists differ:

- Distress and threats: the same patterns as in the chat and a few more. When in doubt it is an alarm, and a false one costs little: a calm
  page with the help numbers (`help.ts`), the microphone off, the clock stopped, and "Go on", with nothing lost. It never says which word it was.
- Sexual and unkind words: only what is clear, because a false alarm there accuses the learner. The examiner then says one calm sentence, if it is
  recorded, or the learner taps.
- The check comes as soon as the words are known, before anything is chosen. If only the choice then takes too long, the words have been checked all the same.
- Without words there is no check. That is so for a turn that takes longer to hear than the time that it has (`PATIENCE` in `src/examiner/limits.ts`: 8 s on a phone, 4 s on a
  computer), for one that was cut off by the end of the part, and for one that came before the model was ready. The exam then goes on as if nobody had listened.
- Nothing about it is saved. The words of a turn are only in the memory of the page. "What the app understood" shows them as text, after a single practice, and so does "What did the app hear?" after a recording in PTE Academic and PTE Home (`src/app/items/ear.ts`). There, sexual and unkind words are not shown.

The code is in `src/safety/` (`clean.ts`, `safety.ts`, `spoken.ts` and `help.ts`) and in `src/trial-chat/` (`check.ts` and `course.ts`). `test/attacks.ts` holds the attacks, and
the tests run them against a pretend model that obeys every one, and against the examiner that listens. When a new attack works, add it there first.

This is not unbreakable. Rules find only what they know: a model can still say something wrong, odd or unkind in words that no
rule finds, and a rule can stop harmless words. Tell the reader so wherever a model speaks.
