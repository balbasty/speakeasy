// listen2.ts IN OUT part of [change] : the app's own path (loudness step, trim, cut to 4 s) and its own engine; keeps the log-probabilities
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { dirname, join } from 'node:path';
const A='REPO/', S='SCRATCH/', [,, IN, OUT, part, of, ch]=process.argv as string[];
const ort=await import(A+'node_modules/onnxruntime-web/dist/ort.wasm.min.mjs').then((m:any)=>m.default??m);
const { even }=await import(A+'src/app/lib/loudness.ts') as any, { trim }=await import(A+'src/audio.ts') as any, { logSoftmax }=await import(A+'src/ctc.ts') as any, { change }=await import('REPO/scripts/sounds/sound.ts') as any;
const M=S+'trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/';
ort.env.wasm.numThreads=1; ort.env.wasm.wasmBinary=readFileSync(A+'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm');
const session=await ort.InferenceSession.create(new Uint8Array(readFileSync(M+'onnx/model_quantized.onnx')),{executionProviders:['wasm'],logSeverityLevel:3});
const files=(readdirSync(IN!,{recursive:true,encoding:'utf8'}) as string[]).filter(f=>/\.(wav|mp3)$/.test(f)).sort(); let n=0; const t0=Date.now();
for(const [i,f] of files.entries()){ if(i%+of!!==+part!)continue; const out=join(OUT!,ch??'',f.replace(/\.\w+$/,'.lp')); if(existsSync(out))continue;
  const r=spawnSync('ffmpeg',['-v','error','-i',join(IN!,f),'-ac','1','-ar','16000','-f','f32le','-'],{maxBuffer:1e9}).stdout; let x=new Float32Array(r.buffer.slice(r.byteOffset,r.byteOffset+r.byteLength));
  { const y=new Float32Array(x.length+12000); y.set(x,6000); x=y; } // a moment of room on both sides
  if(ch)x=change(x,ch,f);
  let s=1; for(let q=0;q<x.length;q++){ s=(s*16807)%2147483647; x[q]!+=(s/2147483647-0.5)*2e-4; } // the floor of a microphone
  const p=Int16Array.from(x,v=>Math.max(-32768,Math.min(32767,Math.round(v*32767)))); even([p]); const a=trim(Float32Array.from(p,v=>v/32768))?.slice(0,64000); if(!a){console.log('no voice',f);continue}
  let mean=0,spread=0; for(const v of a)mean+=v/a.length; for(const v of a)spread+=(v-mean)**2/a.length;
  const o=(await session.run({[session.inputNames[0]]:new ort.Tensor('float32',a.map((v:number)=>(v-mean)/Math.sqrt(spread+1e-7)),[1,a.length])}))[session.outputNames[0]]; const {data}=logSoftmax(o.data,o.dims[1],o.dims[2]); o.dispose();
  mkdirSync(dirname(out),{recursive:true}); writeFileSync(out+'.t',Int16Array.from([o.dims[1],...data.map((v:number)=>Math.max(-32000,Math.round(v*1000)))])); renameSync(out+'.t',out); if(++n%200===0)console.log(n,((Date.now()-t0)/n/1000).toFixed(2)+' s each'); }
console.log('done',n);
