import {createRequire} from 'module';import {writeFileSync,existsSync,readFileSync} from 'fs';import {R,exam,readEx,readTurns,sentences,DEV,HELD} from './lib.mjs';
const r=createRequire(R+'package.json');const T=await import(r.resolve('@huggingface/transformers').replace('transformers.node.cjs','transformers.node.mjs'));
T.env.localModelPath=process.cwd()+'/m/';T.env.allowRemoteModels=false;
export const MODELS={bge:['Xenova/bge-small-en-v1.5','cls','',''],minilm:['Xenova/all-MiniLM-L6-v2','mean','',''],multiqa:['Xenova/multi-qa-MiniLM-L6-cos-v1','mean','',''],e5:['Xenova/e5-small-v2','mean','query: ','query: '],gte:['Xenova/gte-small','mean','',''],para:['Xenova/paraphrase-MiniLM-L6-v2','mean','',''],arctic:['Snowflake/snowflake-arctic-embed-xs','cls','','']};
const texts=new Set();const ex=readEx();for(const t of exam.interactive.tasks){for(const x of Object.values(ex[t.id]).flat()){texts.add(x);sentences(x).forEach(y=>texts.add(y));};t.replies.forEach(x=>{texts.add(x.line.text);texts.add(`${x.about}. ${x.line.text}`);texts.add(x.about)});t.questions.forEach(q=>texts.add(q));}
const extra=process.argv[3]?JSON.parse(readFileSync(process.argv[3])).map(x=>({text:x.heard??x.text})):[];
for(const {text} of [...readTurns(DEV),...readTurns(HELD),...extra]){texts.add(text);const s=sentences(text);s.forEach((x,i)=>{texts.add(x);if(i)texts.add(s[i-1]+' '+x)});}
for(const k of process.argv[2].split(',')){const [m,pool,pre]=MODELS[k];const f=await T.pipeline('feature-extraction',m,{dtype:'q8',session_options:{intraOpNumThreads:1}});
 const file=`emb-${k}.json`,o=existsSync(file)?JSON.parse(readFileSync(file)):{};let n=0;const t0=performance.now();for(const x of texts)if(!o[x]){o[x]=[...(await f(pre+x,{pooling:pool,normalize:true})).data].map(v=>+v.toFixed(5));n++;}
 console.log(k,n,((performance.now()-t0)/n).toFixed(1)+' ms each',Object.keys(o).length);writeFileSync(file,JSON.stringify(o));}
