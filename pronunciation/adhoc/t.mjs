import { createRequire } from 'node:module'; import fs from 'node:fs';
const require=createRequire('REPO/node_modules/@huggingface/transformers/package.json'); const ort=require('onnxruntime-node');
const s=await ort.InferenceSession.create('SCRATCH/trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx',{intraOpNumThreads:1,interOpNumThreads:1});
for (const sec of [0.9,0.9,1.5,3]){ const a=new Float32Array(sec*16000).map(()=>Math.random()-.5); const t=performance.now(); await s.run({[s.inputNames[0]]:new ort.Tensor('float32',a,[1,a.length])}); console.log(sec,Math.round(performance.now()-t),'ms');}
