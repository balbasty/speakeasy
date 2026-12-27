// raw completion over stdin/stdout: {"messages":[...],"max":n,"temp":t,"seed":s} -> {"text":..., ms, nin, nout}
import {createRequire} from 'module'; import readline from 'readline';
const base='SCRATCH/llm/npm/nlc/node_modules/';
const {getLlama,LlamaCompletion,LlamaText,SpecialTokensText}=await import(base+'node-llama-cpp/dist/index.js');
const {Template}=await import(base+'@huggingface/jinja/dist/index.js');
const path=process.argv[2];
const llama=await getLlama({gpu:false,build:'never',maxThreads:1,logLevel:'error'});
const model=await llama.loadModel({modelPath:path});
const ctx=await model.createContext({contextSize:4096,threads:1,sequences:1});
const seq=ctx.getSequence(); const comp=new LlamaCompletion({contextSequence:seq});
const tpl=new Template(model.fileInfo.metadata.tokenizer.chat_template);
const bosId=model.tokens.bos, eosS=model.tokens.eosString, bosS=model.tokens.bosString;
console.log(JSON.stringify({ready:true,arch:model.fileInfo.metadata.general.architecture,file:model.fileInfo.metadata.general.file_type,bosS}));
for await(const line of readline.createInterface({input:process.stdin})){
  const q=JSON.parse(line); const t=performance.now();
  try{
    let p=tpl.render({messages:q.messages,add_generation_prompt:true,enable_thinking:false,bos_token:bosS??'',eos_token:eosS??''});
    if(q.show) console.error(p);
    const toks=model.tokenize(p,true); // special tokens on
    if(bosId!=null && toks[0]!==bosId && model.tokens.shouldPrependBosToken) toks.unshift(bosId);
    let first=0,n=0; const out=[];
    const sys=q.messages.slice(0,1), sp=tpl.render({messages:[...sys,{role:'user',content:'\u0001'}],add_generation_prompt:true,enable_thinking:false,bos_token:bosS??'',eos_token:eosS??''}).split('\u0001')[0];
    const st=model.tokenize(sp,true); if(bosId!=null && st[0]!==bosId && model.tokens.shouldPrependBosToken) st.unshift(bosId);
    let c=0; while(c<st.length&&c<toks.length&&st[c]===toks[c]) c++; c-=1;
    await seq.adaptStateToTokens(toks.slice(0,-1),false);
    if(seq.nextTokenIndex<c){ await seq.evaluateWithoutGeneratingNewTokens(toks.slice(seq.nextTokenIndex,c)); if(seq.needsCheckpoints) await seq.takeCheckpoint(); }
    const re=seq.nextTokenIndex; let sent=0;
    for await(const tk of seq.evaluate(toks.slice(re),{temperature:q.temp??0.5,topP:0.9,seed:q.seed??1,repeatPenalty:{punishTokens:()=>out.slice(-64),penalty:q.rp??1.05}})){
      first||=performance.now()-t; if(model.isEogToken(tk)) break; out.push(tk); if(++n>=(q.max??80)) break;
    }
    const text=model.detokenize(out,false);
    console.log(JSON.stringify({text,nin:toks.length,reused:re,nout:n,first,ms:performance.now()-t}));
  }catch(e){console.log(JSON.stringify({error:String(e.stack||e)}))}
}
