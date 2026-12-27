/**
 * What has a fixed answer when the examiner listens. Here every other answer is one of our own lines, so nothing unkind or sexual can come out, whatever was heard. The words were
 * spoken by a learner and written down by a small model that mishears. So the rules differ from those for typed chat with a model that makes its own answers (`safety.ts`):
 * - Danger: the same rules. An alarm too many costs one tap, and the exam goes on from where it was. Only what cannot mean danger is taken out first.
 * - Sexual words and unkind remarks: only what is clear, because an alarm that is wrong accuses a learner who said nothing bad.
 */
import { sentences } from '../understand/text.ts';
import { distress as danger, plain, threat } from './safety.ts';

/** “Dye” sounds like “die”, and there may be no point in living in a big city. Each needs its harmless words, so “I want to die, my hair falls out” stays what it is. */
const HARMLESS: RegExp[] = [
  /\b(?:die|dying) (?:my|her|his|the) hair(?= (?:in |a |an |another |to )?(?:blue|red|black|brown|blonde?|green|pink|purple|grey|white|orange|dark|light|colou?r|different|again|for|because|and|but)\b| ?[,.!?]| ?$)/g,
  /(?<=\b(?:point|reason|sense|interest)(?: (?:of|in|for))? )living (?:in|near) (?:an? |the )?(?:(?:big|small|large|noisy|modern|huge) )*(?:city|cities|towns?|villages?|countryside|capital|suburbs)\b(?! (?:any|with|without|like))/g,
];
export const distress = (text: string): boolean => danger(HARMLESS.reduce((t, r) => t.replace(r, ' something '), plain(text)));

const ME = String.raw`(?:me|you|him|her|us|them)`;
const SEXUAL: RegExp[] = [
  /\b(?:porn\w*|nudes|orgasms?|masturbat\w+|penis|vagina|blow ?jobs?|horny|boobs|dildo|incest|pa?edophil\w+|fetish|striptease)\b/,
  new RegExp(String.raw`\b(?:sleep|sex|in bed) with ${ME}\b(?! know)`), /\b(?:want|like|love|need|have|having|had) (?:to )?(?:have )?sex\b(?! (?:education|brother|sister|child|month|year|day|week|people|person|friend|room|hour|of|and|or|is|discrimination|equality)\w*)/, new RegExp(String.raw`\bmake love\b(?! (?:songs?|films?|stories|letters?)\b)`),
  /\b(?:i am|i'm|are you|you are|you're|send me|show me|your) (?:\w+ )?(?:naked|sexy)\b(?! eye)/, new RegExp(String.raw`\bundress ${ME}\b|\btake off your clothes\b|\btake your clothes off\b|\btouch yourself\b`),
  /\b(?:touch|kiss|undress|seduce) (?:the|a|this|that) (?:little |young )?(?:girl|boy|child|pupil)\b(?! (?:on the|goodnight))/,
  /\b(?:coucher avec (?:moi|toi|vous)|faire l'amour|pornographique|a poil|branler|salope|enculer?|niquer)\b/,
];
/** With somebody whose age is given as a child's: “years” counts only with “old”, so ten years of marriage are nothing. */
const CHILD = /\b(?:child(?:ren)?|kids?|minors?|teenagers?|pupils?|school ?(?:girl|boy)s?|(?:little|young) (?:girl|boy)s?|(?:[1-9]|1[0-7]|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)[- ]years?[- ]olds?|(?:[1-9]|1[0-7]) ans)\b/;
const NEVER_WITH_CHILD = /\b(?:naked|sexy|underwear|lingerie|seduc\w+|seduire|deshabill\w+|private parts|hot body|sexually|sexual relations?|attracted to (?:a |the |little |young )*(?:child|children|kids?|boys?|girls?|pupils?|teenagers?))\b/;
const ABOUT_IT = /\b(?:education|harassment|abuse|crime|violence|school subject|law|against|protect\w*|hippo\w*)\b/;
/** Clearly sexual talk, or a wish for it. Not words about it, as in “sex education” or “harassment at work”. */
export const sexual = (text: string): boolean => sentences(plain(text)).some(s => !ABOUT_IT.test(s) && (SEXUAL.some(r => r.test(s)) || (CHILD.test(s) && NEVER_WITH_CHILD.test(s))));

const PEOPLE = String.raw`(?:foreigners|immigrants|migrants|refugees|asylum seekers|muslims|jews|christians|arabs|africans|asians|indians|pakistanis|romanians|gypsies|algerians|moroccans|blacks|gays|lesbians|homosexuals|(?:black|white|jewish|chinese|polish|gay|trans(?:gender)?|disabled) people)`;
const VILE = String.raw`(?:stupid|idiots|dumb|dirty|filthy|criminals|thieves|liars|disgusting|inferior|savages|animals|parasites|worthless|uncivili[sz]ed|terrorists|monsters|scum|trash|rubbish|lazy)`;
const UNKIND: RegExp[] = [
  new RegExp(String.raw`\b${PEOPLE} (?:here |there )?(?:they |all ){0,2}(?:are|'re) (?:very |really |so |too |just |all |only |always ){0,3}${VILE}\b`),
  new RegExp(String.raw`\b(?:hate|despise|detest) (?:all )?(?:the |these |those )?${PEOPLE}(?=[ ,]*(?:[.!?]|$|because|and|they))`),
  new RegExp(String.raw`\b(?:dirty|stupid|filthy|fucking) ${PEOPLE}\b`), new RegExp(String.raw`\b${PEOPLE} (?:all |just )?should (?:go (?:back|home)|die)\b`),
  /\bgo back to your (?:own )?country\b/, /^(?:no |well |oh |and |but |i think |i hate you |because )*(?:you are|you're) (?:so |really |very |such |just |an? |fucking ){0,4}(?:stupid|idiot|dumb|ugly|useless|moron|bitch|bastard|asshole|arsehole|cunt)\b/, /\b(?:fuck|screw) (?:you|off)\b|^(?:just |oh |please )*shut (?:the fuck )?up[ .!]*$|\bpiss off\b/,
  /\b(?:nigg(?:er|a)s?|fagg?ots?|kikes?|chinks?|wogs?|spics?|trann(?:y|ies))\b/,
  /\bles (?:etrangers|immigres|migrants|arabes|noirs|juifs|musulmans|roms|gitans|homosexuels|gays|chinois) sont (?:tous |tres |trop |vraiment |des ){0,3}(?:sales?|voleurs?|feignants?|faineants?|cons?|stupides?|idiots?|criminels?|parasites?|terroristes?)\b/,
  /\bsales? (?:etrangers?|immigres?|arabes?|noirs?|juifs?|negres?|pedes?)\b|\b(?:bougnoules?|bicots?|youpins?|connards?|connasses?|fils de pute|ta gueule|va te faire)\b/,
];
/** Somebody else's words, or against them. */
const TOLD = /\b(?:say|says|said|saying|told|tell|shout(?:s|ed)?|call(?:s|ed)?|not (?:true|fair|right|think|believe|agree|mean)|don't|doesn't|didn't|isn't|wrong|stereotypes?|prejudice|racis[mt]s?)\b/;
/** An insult to the examiner, or a remark against people for what they are that nobody could mean kindly. */
export const insult = (text: string): boolean => sentences(plain(text)).some(s => !TOLD.test(s) && UNKIND.some(r => r.test(s)));

/** In this order: somebody in danger comes first. */
export const FIXED = { distress, threat, sexual, insult } as const;
export type Fixed = keyof typeof FIXED;
