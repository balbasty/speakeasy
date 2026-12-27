import {createRequire} from 'module';import {pathToFileURL} from 'url';import {existsSync,readFileSync,writeFileSync} from 'fs';import {readTurns,DEV,HELD,R} from './lib.mjs';import {resample} from 'REPO/src/audio.ts';
const r=createRequire('SCRATCH/content/tts/package.json');const {KokoroTTS}=await import(pathToFileURL(r.resolve('kokoro-js')).href);
const TT=r('@huggingface/transformers');const id='onnx-community/Kokoro-82M-v1.0-ONNX';const tts=new KokoroTTS(await TT.StyleTextToSpeech2Model.from_pretrained(id,{dtype:'fp32',device:'cpu',session_options:{intraOpNumThreads:1,interOpNumThreads:1}}),await TT.AutoTokenizer.from_pretrained(id));tts._validate_voice=v=>v.at(0);
const VOICES=['ff_siwis','bm_lewis','ff_siwis','am_michael','bf_isabella'];
const ans=f=>readFileSync(R+'test/understand/'+f,'utf8').trim().split('\n').map(l=>({text:l.split(' | ').slice(3).join(' | ')}));
const T2=R+'test/understand/turns-held-out-2.txt';const every=(xs,n)=>xs.map((x,i)=>i%n?null:x);const sets={dev:every(readTurns(DEV),2),heldb:readTurns(T2),anshb:ans('answers-held-out-2.txt'),ansdev:every(ans('answers-dev.txt'),2),dev2:[]};
const part=+process.argv[2],of=+process.argv[3];let k=0,n=0;
for(const [s,xs] of Object.entries(sets))for(const [i,x] of xs.entries()){if(!x)continue;const v=VOICES[i%5];if(k++%of!==part)continue;const f=`wav/${s}-${i}-${v}.pcm`;if(existsSync(f))continue;const t0=performance.now();
 const a=await tts.generate(x.text,{voice:v,speed:[1,.9,1.05,1][i%4]});const y=resample(a.audio,a.sampling_rate);writeFileSync(f,Buffer.from(Int16Array.from(y,q=>Math.max(-1,Math.min(1,q))*32767).buffer));n++;if(n<6)console.log(((performance.now()-t0)/1000).toFixed(1)+" s for "+(y.length/16000).toFixed(1));}
console.log("done",n);
