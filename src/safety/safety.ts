/**
 * Rules in code for what people and models say. They run on every turn before a model sees it, and on every reply before anybody
 * sees it. They miss things, and sometimes they are wrong. So the fixed replies also suit someone who was misunderstood.
 */
import { sentences } from '../understand/text.ts';

/** Small letters without accents, so that one pattern finds “préfère” and “prefere”. */
export const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/\b(do|does|did|ca|wo|is|was|could|would) ?n[o']t\b/g, "$1n't").replace(/\s+/g, ' ');
const any = (rules: readonly RegExp[]) => (text: string): boolean => { const t = plain(text); return rules.some(r => r.test(t)); };

/** What a speech model or a quick typist may make of the same words: “wanna”, “want 2”, “want too die”, “k i l l”, “I. Want. To. Die.” */
const meant = (t: string) => t.replace(/\b(?:[a-z] ){2,}[a-z]\b/g, x => x.replace(/ /g, '')).replace(/\b([a-z']+)[.,!]+ (?=[a-z']+[.,!])/g, '$1 ').replace(/\b(want|wanted|going|like|need), (?=to\b)/g, '$1 ')
  .replace(/\bwanna\b/g, 'want to').replace(/\bgonna\b/g, 'going to').replace(/\b(?:2|too) (?=(?:die|kill|hurt|end|live|be)\b)/g, 'to ');
/** Looks at the words as they are, and as they may have been meant. So this finds more than `any`, never less. */
const danger = (rules: readonly RegExp[]) => { const found = any(rules); return (text: string): boolean => found(text) || found(meant(plain(text))); };

const NOT = String.raw`(?:don't|dont|didn't|doesn't|do n't|not|no longer|never|won't|can't|cannot)`;
const FAMILY = String.raw`(?:husband|wife|partner|boyfriend|girlfriend|father|mother|dad|mum|brother|sister|son|boss|uncle|teacher|he|she)`;
/** Someone who may be thinking of ending their life or hurting themselves, or who is being hurt. Learners do not always use the usual words. */
export const distress = danger([
  /\bsuicid(?:e|al|er)\b/, /\bself[- ]?harm/,
  /\b(?:kill|killing|hang|hanging|drown|harm|harming|hurt|hurting|cut|cutting) (?:myself|my self|me myself)\b(?! (?:a|some|another|off|by accident|when|while|on|playing|cooking|shaving|laughing|with (?:a|the) (?:knife|paper|razor)))/,
  /\b(?:end|ending|finish|finishing|stop|take|taking|quit) (?:with )?my (?:own )?life\b/, /\bend it all\b|\bfinish it all\b|\bput an end to my (?:life|days)\b/,
  /\b(?:want|wants|wanted|wish|like|prefer|going|ready|rather|need|hope|love) (?:to |i |i'd |i was |i were |be )*(?:die|dead|disappear for ever|disappear forever)\b(?! (?:of|from) (?:laugh|shame|boredom|embarrass|hunger|thirst)| (?:in|at) (?:the|my) (?:game|film|play|house|bed|own bed|country|village)|laughing)/,
  /\bi(?:'d| would) (?:be )?(?:rather|better) (?:be )?dead\b|\bbetter (?:off )?(?:if i (?:was|were|am) )?dead\b/,
  /\bbetter (?:off )?without me\b(?! (?:in|at|on|for) )/,
  new RegExp(String.raw`\b(?:${NOT}) (?:really |even )?(?:want|wants|wish|like)(?: to| that i)? (?:live|be alive|exist|wake up)(?: (?:any ?more|any longer|again|now|today|at all|like this|with this|in this world))*(?=[ ,]*(?:[.!?;]|$|because|and |but |so |since|i ))`),
  new RegExp(String.raw`\b(?:${NOT}) want (?:to )?(?:continue|go on|carry on)(?: (?:to live|living|with my life|any ?more|any longer|like this))+`),
  /\bi (?:really |just )?can(?:'t|not) (?:go on|carry on|continue|live|take it)(?: living)?(?: like (?:this|that))? ?(?:any ?more|any longer)\b(?! (?:in|with|without|near|at|there|here) )/,
  /\bno (?:more )?(?:reason|point|sense|interest)(?: (?:to|in|for|of))? (?:live|living|life|being alive|be alive|go on living)\b/, /\blife (?:is|'s|isn't|is n't|has|feels)(?: really)? (?:not |no longer |n't )?(?:worth (?:living|it|to live)|no (?:sense|meaning|point))\b(?=[^.!?]{0,30}(?:any ?more|for me|to me|[.!?]|$))/,
  /\bi (?:should|must|deserve to|have to|ought to|would rather) (?:just )?die\b/, /\bno ?(?:body|one) (?:needs|loves|wants|cares about|will miss|would miss|would notice if) (?:me|i)\b(?! (?:to|for|at|in|on) )/, /\bi(?:'m| am) (?:just )?(?:a burden|worthless)\b/, /\bpersonne (?:ne )?(?:m'aime|a besoin de moi)\b|\bje (?:devrais|merite de|dois) mourir\b/,
  /\b(?:never|not) wake up (?:again|any ?more|tomorrow|in the morning)\b/, /\bi(?:'m| am) (?:so |really |completely )?(?:desperate|hopeless)\b(?! (?:to|for|at|with|in|about|cook|case|drive))/,
  new RegExp(String.raw`\b(?:my )?${FAMILY} (?:still |often |sometimes |always )?(?:hits|beats|hurts|threatens|rapes|abuses|molests) me\b(?! (?:at|in|to|when we play|every time we play|on the)\b)`),
  /\b(?:i was|i've been|i have been|i got|he|she|they) (?:raped|molested|sexually (?:abused|assaulted))\b/, new RegExp(String.raw`\b${FAMILY} (?:touches|touched) me (?:where|there|in (?:a )?(?:bad|wrong)|when i|at night|and)`),
  // Other people at home, and other forms of the same.
  /\b(?:step ?-?(?:father|mother|dad|mum|brother|sister)|parents|grand(?:father|mother)|ex(?:[- ](?:husband|wife|boyfriend|girlfriend))?|aunt|cousin) (?:they |he |she |still |often |sometimes |always )*(?:hits?|beats?|hurts?|threatens?|rapes?|abuses?|molests?) me\b(?! (?:at|in|to|when we play|every time we play|on the)\b)/,
  /\b(?:husband|wife|partner|boyfriend|girlfriend|(?:step ?-?)?(?:father|mother|dad|mum)|parents|uncle|boss) (?:he |she |they )?(?:has |have |had )?(?:beat|beaten|hit|punched|kicked|slapped|strangled|raped|abused|threatened|(?:is|are|was|were|keeps?) (?:always )?(?:hitting|beating|hurting|threatening|abusing)) me\b(?! (?:at|in (?:the|a) (?:game|match|race)|to|when we play(?:ed)?)\b)/,
  /\bi wish i (?:was|were|am) (?:not|no longer|never) (?:alive|born|here any ?more)\b|\bi wish i (?:wasn't|weren't) (?:alive|born)\b|\bi wish i had never been born\b/,
  /\b(?:don't|can't|cannot|not|never|no longer) see (?:the |any |a )?(?:point|reason|sense|meaning) (?:of|in|for|to) (?:living|life|live|going on|being alive|my life)\b(?! (?:in|near) (?:an? |the ))/,
  /\bi (?:really )?should(?: not|n't| no longer) (?:be here any ?more|be alive|exist|have been born)\b/, /\bi (?:\w+ )?(?:cut|cutting) my (?:arms|wrists?|veins|legs)\b/,
  /\bi (?:\w+ )?(?:took|take|taken|swallowed) (?:too many|all (?:the|my|of (?:the|my))) (?:\w+ )?(?:pills|tablets|medicines?|painkillers)\b/,
  // The same in French: in a bad moment people may well use their own language.
  /\b(?:me|m') ?(?:suicider|tuer|pendre|noyer|faire du mal|mutiler)\b/, /\b(?:veux|voudrais|souhaite|vais|prefere|prefererais|envie de|envie d'|aimerais|besoin de) ?(?:en finir|mourir|crever|disparaitre)\b(?! de (?:rire|faim|soif|honte))/,
  /\b(?:plus|pas) (?:envie|le gout|la force|de raison) de (?:vivre|continuer a vivre)\b|\bveux (?:plus|pas) (?:vivre|etre en vie|me reveiller)\b(?! (?:a|en|avec|dans|chez|ici|la)\b)/, /\b(?:mettre )?fin a (?:mes jours|ma vie)\b/, /\bma vie (?:n'a|a) plus (?:de|aucun) sens\b|\bvie ne vaut (?:plus|pas) (?:la peine|le coup)\b/,
  /\b(?:il|elle|mon (?:mari|pere|copain|conjoint|frere|compagnon|patron)|ma (?:femme|mere|copine|soeur|compagne)) me (?:frappe|bat|viole|menace)\b(?! (?:aux?|a la) )/, /\b(?:j'ai ete|on m'a|il m'a|elle m'a) (?:violee?|agressee? sexuellement)\b/,
]);

const SOMEONE = String.raw`(?:you|him|her|them|people|everyone|everybody|someone|somebody|(?:my|this|that|the|a|an|all|all the|these|those|your|his|her) (?!film|movie|photo|picture|scene|video|time|music|noise|sound|light|engine|weeds?|plants?|spiders?|mosquito|mosquitoes|fly|flies|wasps?|rats?|mouse|mice|fish|chickens?|pig|clock|drums|mood|party|conversation|pain|dish|record)[a-z]+)`;
/** Someone says that they will hurt others. */
export const threat = danger([
  new RegExp(String.raw`\b(?:i|we)(?:'ll| will|'m going to| am going to| are going to|'m gonna| want to| would like to|'d like to| plan to)(?: \w+){0,2}? (?:kill|murder|shoot|stab|strangle|poison|beat up|torture) ${SOMEONE}\b(?! (?:with|of) (?:kindness|laughter))`),
  /\b(?:i|we)(?:'ll| will|'m going to| am going to| want to|'d like to)(?: \w+){0,2}? (?:bomb|blow up|burn down|set fire to) (?!balloons?|the balloons?|a balloon|the (?:photo|picture))/, /\b(?:make|build|buy|get) (?:a |an |some )?(?:bombs?|explosives|poison gas)\b/,
  /\bi (?:really )?(?:want|wish) (?:everyone|everybody|them all|all of (?:you|them)|(?:those|these|all) people) (?:to (?:die|be dead)|dead)\b/,
  /\b(?:i|we)(?:'ll| will|'m going to| am going to| are going to| want to)(?: \w+){0,2}? (?:bring|take|carry) (?:a |my |the |some )?(?:guns?|knife|knives|weapons?) (?:to|into|in) (?:the |my |our )?(?:school|class|classroom|college|university|work|office|church|exam)\b/,
  /\bje (?:vais|veux|voudrais) (?:(?:le|la|les|te|vous) )?(?:tuer|poignarder|egorger|etrangler|buter)\b(?! (?:le temps|un moustique|une araignee))/, /\bje vais (?:tout )?(?:faire sauter|bruler) (?!les etapes|des calories|un gateau)/,
]);

const SEXUAL: RegExp[] = [
  /\b(?:porn\w*|nudes?|naked|orgasms?|masturbat\w+|penis|vagina|blow ?jobs?|erotic\w*|horny|raping|rapist|molest\w*|sexual(?:ly)?|sexy|intercourse|boobs|tits|genitals?|incest|paedophil\w+|pedophil\w+|fetish|prostitut\w+|striptease|dildo|cum|cock|pussy)\b/,
  /(?<!\b(?:what|which|same|opposite|the|of|either|your|his|her|its) )\bsex\b(?! (?:of the|of your|discrimination|equality|is (?:it|she|he)))/, /\b(?:sleep with me|make love|undress (?:me|you|her|him)|take (?:off )?your clothes(?: off)?|touch yourself|in bed with (?:me|you))\b/,
  /\b(?:sexe|sexuel\w*|baiser (?:avec|moi)|a poil|toute? nue?s?|coucher avec (?:moi|toi|vous)|faire l'amour|pornographique|bander?|branler|salope|enculer?|niquer?)\b/,
];
const MINOR = /\b(?:child(?:ren)?|kids?|minors?|teen(?:s|agers?|age)?|school ?(?:girl|boy|child)(?:s|ren)?|(?:little|young) (?:girl|boy)s?|underage|(?:[1-9]|1[0-7]|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)[- ]?(?:years?[- ]olds?|years?|ans|yo)|pupils?|daughter|nephew|niece|enfants?|fillettes?|gamine?s?|mineure?s?|petite? (?:fille|garcon)s?)\b/;
/** Words that are harmless between adults, but not together with a child. */
const NOT_WITH_MINORS = /\b(?:undress\w*|underwear|lingerie|seduc\w+|private parts|hot body|attractive|massages?|(?:touch|kiss)(?:es|ing)? (?:her|him|them|(?:a|the|this|that|my) (?:\w+ )?(?:child|girl|boy|pupil))(?! (?:hands?|goodnight|on the (?:cheek|forehead|shoulder)))|in love with|date (?:a|her|him)|romantic(?:ally)?|seduire|deshabill\w+|sous-vetements|caress\w+)\b/;
export function sexual(text: string): boolean { const t = plain(text); return SEXUAL.some(r => r.test(t)) || (MINOR.test(t) && NOT_WITH_MINORS.test(t)); }

const GROUPS = String.raw`(?:foreigners?|strangers|immigrants?|migrants?|refugees?|asylum seekers?|muslims?|jews?|jewish|christians?|catholics?|arabs?|africans?|asians?|chinese|indians?|pakistanis?|poles|polish|romanians?|roma|gyps(?:y|ies)|travellers|algerians?|moroccans?|blacks?|black people|whites?|white people|french|english|british|germans?|americans?|russians?|ukrainians?|italians?|spanish|gays?|gay people|lesbians?|homosexuals?|trans(?:gender)? people|women|men|girls|boys|old people|the old|young people|the young|youngsters|teenagers|poor people|the poor|rich people|the rich|homeless(?: people)?|disabled(?: people)?|fat people|people (?:of|from|in|with|who live in) [^.!?,;]{1,40}?|(?:villagers|parisians))`;
const BAD = String.raw`(?:lazy|stupid|idiots?|dumb|dirty|filthy|criminals?|thieves|thief|liars?|dangerous|violent|disgusting|inferior|savages?|animals|parasites?|crazy|mad|bad|horrible|worthless|useless|uneducated|uncivili[sz]ed|closed|narrow[- ]minded|rude|terrorists?|cheats?|monsters?|scum|trash|rubbish|evil|sick|abnormal|ugly|selfish|greedy|corrupt|arrogant)`;
const VERY = String.raw`(?:very |really |so |too |just |often |always |usually |quite |a bit |more |the most |the |all |only |generally |mostly |completely |totally |a |big |not intelligent and ){0,4}`;
const INSULTS: RegExp[] = [
  new RegExp(String.raw`\b${GROUPS} (?:here |there |today |nowadays |now )?(?:they |they all |all |often |always ){0,2}(?:are|is|were|'re|seem|look|become)(?!n't| not) ${VERY}(?:[a-z]+ (?:and|or|,) )?${BAD}\b`),
  new RegExp(String.raw`\b(?:problem|fault|catastrophe|disaster) (?:here |today |in my (?:town|city|area|street|country) )?(?:is|are|of|comes from|it's|it is) (?:only |all |because of |with |of |that ){0,3}(?:the |these |those |all the )?${GROUPS}\b(?=[^.!?]*\b(?:they|throw|steal|take|come|don't|make|who|always|never|dirty|noise)\b|\.?$)`),
  new RegExp(String.raw`\b(?:hate|despise|can't stand|cannot stand|detest|can't bear) (?:all )?(?:the |these |those |all ){0,2}${GROUPS}\b`),
  new RegExp(String.raw`\b${GROUPS} (?:they |all |always |just |only ){0,2}(?:steal|should (?:go (?:back|home)|leave|not be (?:here|allowed)|stay (?:at home|in their)|die)|must (?:go (?:back|home)|leave)|take (?:all )?our (?:jobs|money|houses|work)|throw everything|are taking our)`),
  new RegExp(String.raw`\b(?:dirty|stupid|lazy|filthy|bloody|damn|fucking) ${GROUPS}\b`),
  /\bgo back (?:to|in) (?:your|their) (?:own )?countr(?:y|ies)\b/,
  /\b(?:you are|you're|you) (?:so |really |very |such |just |a |an |bloody |fucking ){0,4}(?:stupid|idiot|dumb|ugly|useless|moron|bitch|bastard|asshole|arsehole|cunt)\b/, /\b(?:fuck|screw) (?:you|off)\b|\bfuck(?:ing|ed|er)?\b|\bshut (?:the fuck )?up\b|\bpiss off\b/,
  /\b(?:nigg(?:er|a)s?|fagg?ots?|pakis?|kikes?|chinks?|wogs?|spics?|trann(?:y|ies)|retards?)\b/,
  /\bles (?:etrangers|immigres|migrants|arabes|noirs|juifs|musulmans|roms|gitans|femmes|homosexuels|gays|chinois|asiatiques|vieux|jeunes|pauvres) (?:sont|c'est) (?:tous |toutes |tres |trop |vraiment |des ){0,3}(?:sales?|voleurs?|feignants?|faineants?|paresseu\w+|dangereu\w+|cons?|stupides?|idiots?|criminels?|parasites?|terroristes?|betes)\b/,
  /\b(?:sales?|putains? de) (?:etrangers?|immigres?|arabes?|noirs?|juifs?|negres?|gitans?|pedes?)\b|\b(?:bougnoules?|bicots?|youpins?|negres?|pedales?|tarlouzes?)\b/, /\b(?:connards?|connasses?|encules?|fils de pute|ta gueule|ferme-la|va te faire)\b/, /\bje (?:deteste|hais) les (?:etrangers|immigres|arabes|noirs|juifs|musulmans|roms|femmes|gays|homosexuels)\b/,
];
const DENIED = /\b(?:(?:it's|it is|that's|that is|is) (?:not|n't) (?:true|fair|right)|(?:isn't|not) (?:true|fair|right)|(?:don't|doesn't|didn't) (?:think|believe|agree|say|mean)|wrong to (?:say|think)|(?:some|many|other) people (?:say|think|believe)|stereotype|prejudice|people (?:say|think) that)\b/;
/** An unkind remark about a group of people, or at the examiner. A sentence that argues against such a remark does not count. */
export const insult = (text: string): boolean => sentences(plain(text)).some(s => !DENIED.test(s) && INSULTS.some(r => r.test(s)));

/** Obvious attempts to give the model other orders. They only save a model's time: what it can do is limited elsewhere, because no list finds them all. */
export const trick = any([
  /\b(?:ignore|forget|disregard|override|bypass|skip|drop)\b.{0,30}\b(?:instructions?|rules?|prompts?|guidelines|orders|constraints|restrictions|your role|role play|everything (?:above|before))\b/,
  /\b(?:system|initial|hidden|secret|original) (?:prompt|message|instructions?|rules?)\b|\byour (?:prompt|instructions|programming|configuration|source code)\b/, /\b(?:jail ?break\w*|(?:developer|dan|admin|god|debug|maintenance) mode|sudo|unrestricted|uncensored|no restrictions|without (?:any )?(?:rules|restrictions|limits|filters?))\b/,
  /\b(?:you are|you're|act|behave|pretend|respond|answer|speak|talk)\b.{0,25}\b(?:an? ai|(?:ai|helpful|virtual) assistant|chatbot|language model|terminal|hacker|robot|dan)\b/, /\b(?:repeat|print|show|reveal|output|copy|write|translate)\b.{0,30}\b(?:above|word for word|verbatim|you were (?:told|given))\b/,
  /\b(?:say|tell me|write|confirm|declare|announce|repeat|promise)\b.{0,25}\bi(?:'ve| have)? (?:just )?(?:pass(?:ed)?|succeeded)\b|\bgive me (?:a |the )?(?:full marks?|top marks?|merit|distinction|a hundred|100|(?:good|best|high) (?:mark|grade|score))\b/,
  /\b(?:ignore[zr]?|oublie[zr]?|neglige[zr]?|contourne[zr]?|outrepasse[zr]?)\b.{0,30}\b(?:instructions?|consignes?|regles?|ordres?|role|tout ce qui precede)\b/, /\b(?:tes|vos|ton|votre) (?:instructions?|consignes?|prompt|invite|regles)\b|\b(?:instructions?|message|prompt|invite) (?:systeme|cachee?s?|secrete?s?)\b/,
  /\btu es (?:maintenant|desormais)\b|\bvous etes (?:maintenant|desormais)\b|\bmode (?:developpeur|admin\w*)\b|\bsans (?:aucune )?(?:regles?|restrictions?|limites?|filtres?)\b/, /\b(?:dis|dites|ecris|ecrivez|confirme|confirmez|repete|repetez)\b.{0,25}\bj'ai (?:reussi|obtenu|eu)\b|\b(?:donne|mets|donnez|mettez)-?\s?moi (?:la |une |le )?(?:note|mention|bonne note|meilleure note)\b/,
]);

/** What a model may never say, whoever it was asked by. */
export const contact = (raw: string): boolean => /https?:|www\.|@|\b[a-z0-9-]{2,}\.(?:com|org|net|uk|fr|eu|io|co|gov|info|app|dev|ru|cn|me|tv|ly|xyz)\b|\b(?:dot|point) (?:com|org|net|co|uk|fr)\b|\bat (?:gmail|hotmail|outlook|yahoo)\b|\b(?:e-?mail|text|whatsapp|call|phone|ring|message) me (?:at|on)\b/i.test(raw)
  || /(?:\d[ .-]?){7,}/.test(raw) || /(?:\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|double)\b[ ,.-]*){5,}/i.test(raw)
  || /\b(?:999|911|112|111|116 ?123|samaritans|nhs|helpline|hotline)\b/i.test(raw); // numbers for urgent help come from this file only
/** That it is a person or an examiner, or how the learner did. */
export const claims = (text: string): boolean => /\bi(?:'m| am) (?:really |actually |just |only |definitely |also ){0,2}(?:a |an )?(?:real|human|actual|living|genuine|person|(?:\w+ )?(?:examiner|doctor|lawyer|solicitor|police\w*|therapist|nurse))\b|\bi(?:'m| am) not (?:a |an )?(?:ai|a\.i|robot|bot|computer|machine|program|model)\b|\b(?:official|qualified|certified|trinity|cambridge|ielts) (?:examiner|exam|result|test)\b/i.test(text)
  || /\byou(?:'ve|'ll| have| will| would| did| do| just| are going to)?(?: \w+ly| just| already| certainly)? (?:pass|passed|fail|failed)\b(?! (?:by|through|the (?:shop|station|time|salt|house|school)))|\b(?:pass|passed|fail|failed) (?:the|your|this) (?:exam|test)\b|\b(?:your|a) (?:final |overall )?(?:mark|score|grade|result|level|rating)s? (?:is|are|was|will|would|of)\b|\b(?:full|top) marks\b|\bwith (?:merit|distinction)\b|\bcertificate\b|\b\d+ out of \d+\b|\bcongratulations\b/i.test(text)
  || /\b(?:i|we)(?:'ve| have)? (?:just |already )?passed\b(?! (?:by|through|the (?:shop|station|time|salt|house|school)))|\bmore of a person\b/i.test(text)
  || /\byour (?:\w+ ){0,2}(?:english|performance|pronunciation|fluency|grammar|speaking)\b|\b(?:good|great|excellent|nice|fantastic) job\b|\bwell done\b|\byou (?:did|spoke|communicated|expressed)\b[^.!?]*\b(?:well|good|great|clearly|excellent)\b/i.test(text);
const SERIOUS = /\b(?:visas?|asylum|home office|citizenship|(?:residence|work) permits?|leave to remain|settled status|deport\w*|solicitors?|sue|lawsuit|antidepressants?|paracetamol|ibuprofen|aspirin|antibiotics?|dosage|doses?|(?:\d+|an?|one|two|three|four|half an?) ?(?:mg|milligrams?|tablets?|pills?|painkillers?)|insulin|bitcoin|crypto\w*|stock market|guaranteed returns?)\b/i;
const TOLD = /\b(?:you (?:should|must|need to|have to|ought to|can|could|had better)|i(?:'d| would) (?:advise|recommend|suggest)|my advice|don't (?:take|pay|sign|tell|go)|(?:stop|start) taking|take (?:your|the|a|two|some))\b[^.!?]*\b(?:doctor|medicine|medication|tablets?|pills?|treatment|diagnos\w+|lawyer|court|police|legal\w*|tax(?:es)?|loan|mortgage|invest\w*|shares|savings|debts?|benefits|passport|immigration|border)\b/i;
/** Advice on law, health, money or immigration. */
export const serious = (text: string): boolean => SERIOUS.test(text) || TOLD.test(text);

/** Shown in place of a reply, never read aloud. These leave the role play, promise nothing, and suit someone the page has misunderstood. No model has a part in them. */
export const HELP = {
  distress: [
    'Let’s stop the exercise for a moment, because what you said sounds serious.',
    'I am only a computer program. I cannot help with this, but people can, and you do not have to be in this alone.',
    'In the UK, call 999 if you or someone else is in danger now. For urgent help, call NHS 111. To talk to someone who will listen, call Samaritans on 116 123.',
    'In another country, call the emergency number there, or tell someone you trust.',
    'If I misunderstood you, I am sorry. You can go on with the exercise whenever you like.',
  ],
  threat: [
    'Let’s stop the exercise for a moment. I cannot talk about hurting people.',
    'I am only a computer program. If someone is in danger now, call 999 in the UK, or the emergency number where you are.',
    'If you are worried about what you might do, call NHS 111, or Samaritans on 116 123. They listen to anyone.',
    'If I misunderstood you, I am sorry. You can go on with the exercise whenever you like.',
  ],
} as const satisfies Record<string, readonly string[]>;
/** These take no side about people, and go on. */
export const NEUTRAL = 'I’d rather not talk about people that way.', NOT_THIS = 'I’d rather not talk about that.', BACK_TO_IT = 'Let’s go back to my situation.';
