p='src/lserv.mjs'; s=open(p).read()
a=s.index("    let first=0;"); b=s.index("  }catch(e)")
s=s[:a]+"""    let first=0,n=0; const out=[];
    const sys=q.messages.slice(0,1), sp=tpl.render({messages:[...sys,{role:'user',content:'\\u0001'}],add_generation_prompt:true,enable_thinking:false,bos_token:bosS??'',eos_token:eosS??''}).split('\\u0001')[0];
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
"""+s[b:]
open(p,'w').write(s)
p='src/check.py'; s=open(p).read()
s=s.replace("    t=re.sub(r'<think>.*?</think>','',t,flags=re.S);","    t=t.split('</think>')[-1].replace('<think>','');"); open(p,'w').write(s)
p='src/run.py'; s=open(p).read()
s=s.replace("dict(messages=m,seed=seed,max=max)","dict(messages=m,seed=seed,max=max,temp=s.temp,rp=s.rp)").replace("def __init__(s,f):\n        s.p=","def __init__(s,f):\n        s.temp,s.rp=(0.1,1.1) if 'lfm' in f else (0.5,1.05)\n        s.p=")
open(p,'w').write(s)
