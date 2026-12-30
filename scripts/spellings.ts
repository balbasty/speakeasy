/** Words with a British and an American spelling, both of which count when a word is typed. Not a list of all of them: add a pair when an answer needs one. */
const PAIRS = `
  colour:color colours:colors favourite:favorite behaviour:behavior labour:labor neighbour:neighbor neighbours:neighbors honour:honor humour:humor
  flavour:flavor harbour:harbor rumour:rumor centre:center centres:centers theatre:theater theatres:theaters metre:meter metres:meters litre:liter
  fibre:fiber organise:organize organised:organized organisation:organization recognise:recognize recognised:recognized criticise:criticize
  criticised:criticized apologise:apologize apologised:apologized summarise:summarize analyse:analyze analysed:analyzed realise:realize
  realised:realized emphasise:emphasize specialise:specialize travelled:traveled travelling:traveling cancelled:canceled labelled:labeled
  modelling:modeling programme:program programmes:programs catalogue:catalog dialogue:dialog practise:practice practised:practiced licence:license
  defence:defense offence:offense grey:gray jewellery:jewelry enrol:enroll fulfil:fulfill skilful:skillful judgement:judgment ageing:aging
  cheque:check tyre:tire storey:story draught:draft plough:plow learnt:learned burnt:burned spelt:spelled sceptical:skeptical mould:mold
  aluminium:aluminum artefact:artifact pyjamas:pajamas counsellor:counselor marvellous:marvelous encyclopaedia:encyclopedia`.trim().split(/\s+/).map(p => p.split(':') as [british: string, american: string]);

/** The other spellings of a word in small letters. */
export const othersFor = (word: string): string[] => PAIRS.flatMap(([a, b]) => (word === a ? [b] : word === b ? [a] : []));
/** Endings that are often spelled in two ways, on words that are not in the list. Somebody has to look at these. */
const TWO = /(?:is(?:e|es|ed|ing|ation)|ys(?:e|ed|es)|ours?|oured|[^aeiou]tres?|ll(?:ed|ing|er)|ogues?|[^aeiou]ence|ae\w*)$/;
const ONE = new Set('four hour your our rise raise exercise exercises promise surprise surprised surprising noise wise otherwise called calling filled silence evidence difference conference sentence science experience raised used advise revise raising rising noises pour tour tours killed filling smaller taller seller spelling telling selling'.split(' '));
export const isDoubtful = (word: string): boolean => TWO.test(word) && !ONE.has(word) && !othersFor(word).length;
