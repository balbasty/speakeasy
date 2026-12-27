W="""ship ʃ ɪ p|sheep ʃ iː p|sit s ɪ t|seat s iː t|fill f ɪ l|feel f iː l|full f ʊ l|fool f uː l|pull p ʊ l|pool p uː l
hat h æ t|hut h ʌ t|cat k æ t|cut k ʌ t|bad b æ d|bed b e d|walk w ɔː k|work w ɜː k|think θ ɪ ŋ k|sink s ɪ ŋ k|then ð e n|zen z e n
three θ r iː|tree t r iː|mouth m aʊ θ|mouse m aʊ s|hear h ɪə|ear ɪə|hold h əʊ l d|old əʊ l d|heat h iː t|eat iː t|chip tʃ ɪ p
thin θ ɪ n|thing θ ɪ ŋ|worked w ɜː k t|ask ɑː s k|asks ɑː s k s|play p l eɪ|played p l eɪ d|need n iː d|needed n iː d ɪ d
live l ɪ v|leave l iː v|bit b ɪ t|beat b iː t|fit f ɪ t|feet f iː t|rich r ɪ tʃ|reach r iː tʃ|cheap tʃ iː p|slip s l ɪ p|sleep s l iː p
list l ɪ s t|least l iː s t|will w ɪ l|wheel w iː l|look l ʊ k|Luke l uː k|cup k ʌ p|cap k æ p|much m ʌ tʃ|match m æ tʃ|fun f ʌ n|fan f æ n
man m æ n|men m e n|had h æ d|head h e d|first f ɜː s t|forced f ɔːr s t|bird b ɜː d|bored b ɔːr d|shirt ʃ ɜː t|short ʃ ɔːr t
boat b əʊ t|bought b ɔː t|coat k əʊ t|caught k ɔː t|thick θ ɪ k|sick s ɪ k|thank θ æ ŋ k|sank s æ ŋ k|path p ɑː θ|pass p ɑː s
worth w ɜː θ|worse w ɜː s|free f r iː|they ð eɪ|day d eɪ|there ð eə|dare d eə|breathe b r iː ð|breeze b r iː z
hill h ɪ l|ill ɪ l|hand h æ n d|and æ n d|heart h ɑːr t|art ɑːr t|hair h eə|air eə|high h aɪ|eye aɪ
watch w ɒ tʃ|wash w ɒ ʃ|catch k æ tʃ|cash k æ ʃ|sing s ɪ ŋ|sin s ɪ n|wing w ɪ ŋ|win w ɪ n|book b ʊ k|books b ʊ k s|week w iː k|weeks w iː k s
like l aɪ k|liked l aɪ k t|looked l ʊ k t|stay s t eɪ|stayed s t eɪ d|want w ɒ n t|wanted w ɒ n t ɪ d|start s t ɑːr t|started s t ɑːr t ɪ d|lived l ɪ v d
bag b æ ɡ|back b æ k|eyes aɪ z|ice aɪ s|plays p l eɪ z|place p l eɪ s
desert d 'e z ə t|dessert d ɪ z 'ɜː t|about ə b 'aʊ t|photograph f 'əʊ t ə ɡ r ɑː f|banana b ə n 'ɑː n ə|problem p r 'ɒ b l ə m|London l 'ʌ n d ə n
looked~ed l 'ʊ k ɪ d|worked~ed w 'ɜː k ɪ d|liked~ed l 'aɪ k ɪ d|stayed~ed s t 'eɪ ɪ d|lived~ed l 'ɪ v ɪ d
about~full æ b 'aʊ t|problem~full p r 'ɒ b l e m|London~full l 'ʌ n d ɒ n|banana~full b æ n 'ɑː n æ|vegetable v 'e dʒ t ə b ə l|vegetable~full v e dʒ e t 'eɪ b ə l|comfortable k 'ʌ m f t ə b ə l|comfortable~full k ɒ m f ɔː t 'eɪ b ə l"""
P="""i-length live leave|i-length bit beat|i-length fit feet|i-length rich reach|i-length chip cheap|i-length slip sleep|i-length list least|i-length will wheel|u-length look Luke
vowels cup cap|vowels much match|vowels fun fan|vowels man men|vowels had head|vowels first forced|vowels bird bored|vowels shirt short|vowels boat bought|vowels coat caught
th thick sick|th thank sank|th path pass|th worth worse|th three free|th they day|th there dare|th breathe breeze
h hill ill|h hand and|h heart art|h hair air|h high eye
consonants watch wash|consonants cheap sheep|consonants catch cash|consonants sing sin|consonants wing win
endings book books|endings week weeks|endings like liked|endings look looked|endings stay stayed|endings want wanted|endings start started|endings live lived|endings bag back|endings eyes ice|endings plays place
stress desert dessert
extra-syllable looked looked~ed|extra-syllable worked worked~ed|extra-syllable liked liked~ed|extra-syllable stayed stayed~ed|extra-syllable lived lived~ed
weak-vowel about about~full|weak-vowel problem problem~full|weak-vowel London London~full|weak-vowel banana banana~full|weak-vowel vegetable vegetable~full|weak-vowel comfortable comfortable~full"""
import json,sys
words={}
for x in W.replace('\n','|').split('|'):
    w,*ph=x.split(' '); words[w]=' '.join(ph)
pairs=[x.split(' ') for x in P.replace('\n','|').split('|')]
for g,a,b in pairs: assert a in words and b in words,(a,b)
out='{\n  "words": {\n'+',\n'.join(f'    {json.dumps(k,ensure_ascii=False)}: {json.dumps(v,ensure_ascii=False)}' for k,v in words.items())+'\n  },\n  "candidates": [\n'+',\n'.join('    '+json.dumps(p) for p in pairs)+'\n  ]\n}\n'
open('words.json','w').write(out); print(len(words),len(pairs))
