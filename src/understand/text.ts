/** Plain rules about spoken English, written down by a speech model. No model is needed here. */

export const sentences = (text: string): string[] => (text.normalize('NFKC').replace(/[’‘]/g, "'").match(/[^.!?]+[.!?]*/g) ?? []).map(s => s.trim()).filter(s => /[a-z]/i.test(s));

const YOU = String.raw`(?:you|your|yours|yourself)`;
const VERB = "(?:do|does|did|is|are|was|were|have|has|had|can|could|would|will|should|isn't|aren't|don't|doesn't|didn't|haven't|hasn't|couldn't|wouldn't|won't)";
/** A sentence built like a question. The speech model sometimes ends one with a full stop, so “?” alone is not enough. */
const BUILT = new RegExp(String.raw`^(?:(?:and|but|so|well|oh|um|uh|then|now|ok|okay|sorry)[, ]+)*(?:(?:in|at|on|for|from|with|to|of|since|during|until) )?(?:${VERB}|(?:what|who|whose|where|when|why|which|how)(?: (?!i |he |she |it |we |they |you |the |my |this |that )[a-z']+){0,3} ${VERB}|(?:what's|who's|where's|when's|how's))\b`, 'i');
export const isQuestion = (sentence: string) => sentence.endsWith('?') || BUILT.test(sentence);

const AGAIN = /\b(?:(?:repeat|rephrase)(?= (?:it|that|this|the|your|what|again|please|once|one more)\b|[.?!,]|$)|(?:say|read|tell me|explain|hear) (?:it |that |this |the (?:question|situation|prompt) )?(?:again|once more|one more time)\b|(?:didn't|don't|did not|do not|couldn't|haven't) (?:really |quite |completely )?(?:understand|understood|hear|heard|catch|get)(?: (?:you|it|that|everything|the (?:question|situation|end|beginning)|what you (?:said|say)))?(?: very well| well)?[.!?,]*$|^(?:(?:sorry|pardon|excuse me)[, ]+)?what did you say[.?!]*$|^(?:pardon|sorry|excuse me)(?: me)?\?)/i;
/** The learner asks to hear it again. Only a short turn counts: in a long one, such words are usually about something else. */
export const asksAgain = (text: string): boolean => { const s = sentences(text); return s.length <= 4 && text.length < 160 && s.some(x => AGAIN.test(x)); };

const FILLER = /\b(?:you know(?: what i mean)?|you see|do you (?:see|know) what i mean|can you imagine|how (?:do|would|can) you (?:say|call|spell)\b.*|do you understand(?: me)?|if you (?:like|want|prefer|can)|as you (?:know|can see))\b/gi;
const BACK = new RegExp(String.raw`(?:\b(?:and|what about|how about|or) you\b|\b${YOU}\b|\b(?:the same|like (?:this|that)|here|in (?:england|britain|the uk))\b)`, 'i');
/** After answering, the learner asks the examiner's own opinion: “And you?”, “Is it the same here?” */
export function asksBack(text: string): boolean {
  return sentences(text).slice(-3).some(raw => {
    const s = raw.replace(FILLER, '').trim();
    return (isQuestion(s) && BACK.test(s)) || /^(?:and |but |so )*(?:what about|how about|and) you(?: then| yourself)?\b/i.test(s) || /[,;] (?:and|what about|how about) you[.?!]*$/i.test(s);
  });
}
