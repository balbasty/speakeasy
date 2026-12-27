// score of every symbol in the marked place, for every recording
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { ctcDecode, ctcScore } from 'REPO/src/ctc.ts';
import { kept } from 'REPO/scripts/sounds/kept.ts';
const S = JSON.parse(readFileSync('REPO/src/sounds/words.json','utf8')).sounds;
const vocab = JSON.parse(readFileSync('../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json','utf8')), names = Object.fromEntries(Object.entries(vocab).map(([a,b])=>[b,a])), size = Object.keys(vocab).length;
const notation = readFileSync('REPO/src/sounds/notation.ts','utf8');
const WAYS: Record<string,string[]> = eval('({' + notation.split('const WAYS: Record<string, string[]> = {')[1]!.split('\n};')[0] + '})');
const strip=(p:string)=>p.replace(/['_]/g,''), usual=(s:string)=>s.split(' ').map(x=>WAYS[x]??[x]).reduce<string[]>((m,w)=>m.flatMap(a=>w.map(b=>[a,b].filter(Boolean).join(' '))),['']);
const TRY: Record<string,string[]> = {
 'th-think': ['θ','f','s','z','t','tʃ','d','v','ð','p','h',''], 'th-this': ['ð','z','s','d','v','t','f','θ','b','w','l','n',''],
 'er-work': ['ɜː','ɜ','ɚ','əː1','ə','ɛ','ɔː','ɔ','oː','ɔːɹ','oːɹ','ɑː','ɑ','ɑːɹ','æ','a','e','œ','ø','øː','ɛː','ʌ','ɐ'],
 'h-start': ['h','x','ç','','ʁ','ɹ','ɦ'], 'no-h': ['h','x','ç','','ʔ'], 'ch-chair': ['tʃ','t ʃ','tɕ','tʃʰ','ʃ','t','ts','s','k','dʒ','t s'],
 'short-i': ['ɪ','e','ɛ','iː','i','eɪ','ᵻ'], 'long-ee': ['iː','i','ɪ','e','ɛ','eɪ'], 'short-u': ['ʊ','ə','ɔ','o','ʌ','uː','u','ʉ','y','yː','oː','ɔː'],
 'ed-t': ['t','d','','ᵻ d','ɪ d','ə d','ɛ d','ɪ t','ə t','ɛ t','ᵻ t'], 'ed-d': ['d','t','','ᵻ d','ɪ d','ə d','ɛ d','ɪ t','ə t'], 's-end': ['s','z',''] };
const out: string[] = [];
for (const v of readdirSync('lp3')) for (const s of S) { let fs: string[]; try { fs = readdirSync(`lp3/${v}/${s.id}`); } catch { continue; }
  for (const f of fs) { const [word, said] = f.slice(0,-3).split('~') as [string,string], spelling = s.words[word] as string, fr = kept(`lp3/${v}/${s.id}/${f}`, size), free = ctcDecode(fr, 0), fs0 = ctcScore(fr, free, 0);
    const parts = spelling.split(' '), scores: Record<string, [number, number]> = {};
    for (const y of (TRY[s.id] ?? [])) { if (y.split(' ').some(q=>q && vocab[q]===undefined)) continue;
      const ways = parts.map(p => p[0] !== '_' ? usual(strip(p)) : s.right ? [y] : usual(strip(p)).map(x=>[y,x].filter(Boolean).join(' '))).reduce<string[]>((m,w)=>m.flatMap(a=>w.map(b=>[a,b].filter(Boolean).join(' '))),['']);
      let best: [number, number] = [-1e9, 1];
      for (const w of ways) for (const a of ['ɐ','ə']) for (const e of ['ɛ','eɪ']) { const sy = `s eɪ ${w} ${a} ɡ ${e} n`.split(' ').map(x=>vocab[x]); const c = ctcScore(fr, sy, 0); if (c > best[0]) best = [c, sy.length]; }
      scores[y] = [Math.round(best[0]*100)/100, best[1]]; }
    out.push(JSON.stringify({ voice: v, sound: s.id, word, said, free: Math.round(fs0*100)/100, text: free.map(i=>names[i]).join(' '), scores })); } }
writeFileSync('parts3.jsonl', out.join('\n')); console.log(out.length);
