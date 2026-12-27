import sys,json,subprocess,time,os
sys.path.insert(0,os.path.dirname(__file__))
import os as _o
if _o.environ.get('SET')=='2':
    from tests import TASK; from tests2 import I,C
else: from tests import I,C,TASK
import prompts
TAGS='.h' if _o.environ.get('SET')=='2' else ''
W='SCRATCH/llm/w/'
class Llama:
    def __init__(s,f):
        s.temp,s.rp=(0.1,1.1) if 'lfm' in f else (0.5,1.05)
        s.p=subprocess.Popen(['node','SCRATCH/llm/src/lserv.mjs',f],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
        print(s.p.stdout.readline().strip(),flush=True)
    def __call__(s,m,seed,max=80):
        s.p.stdin.write(json.dumps(dict(messages=m,seed=seed,max=max,temp=s.temp,rp=s.rp))+'\n'); s.p.stdin.flush()
        r=json.loads(s.p.stdout.readline())
        if 'error' in r: print(r['error']); raise SystemExit(1)
        return r
class Aion:
    def __init__(s,d):
        import onnxruntime_genai as og; s.og=og; s.d=d
        c=og.Config(d); c.clear_providers(); c.overlay(json.dumps({"model":{"decoder":{"session_options":{"intra_op_num_threads":1}}}}))
        s.m=og.Model(c); s.t=og.Tokenizer(s.m); s.tpl=open(d+'/chat_template.jinja').read()
    def __call__(s,m,seed,max=80):
        t=time.time(); og=s.og
        import jinja2, jinja2.ext
        class G(jinja2.ext.Extension):
            tags={'generation'}
            def parse(self,p): 
                n=next(p.stream).lineno; b=p.parse_statements(['name:endgeneration'],drop_needle=True); return b
        env=jinja2.Environment(extensions=[G],trim_blocks=True,lstrip_blocks=True)
        env.globals['strftime_now']=lambda f:'2026-12-25'
        pr=env.from_string(s.tpl).render(messages=m,add_generation_prompt=True)
        ids=[int(x) for x in s.t.encode(pr)]
        prev=getattr(s,'seq',[]); c=0
        while c<len(prev) and c<len(ids)-1 and prev[c]==ids[c]: c+=1
        if getattr(s,'g',None) is None or c==0 or seed%10==1:
            p=og.GeneratorParams(s.m); p.set_search_options(max_length=2048,do_sample=True,temperature=0.5,top_p=0.9,repetition_penalty=1.05,random_seed=seed); s.g=og.Generator(s.m,p); c=0
        else: s.g.rewind_to(c)
        g=s.g; g.append_tokens(ids[c:]); out=[]; first=0
        while len(out)<max:
            g.generate_next_token(); out.append(int(g.get_next_tokens()[0])); first=first or time.time()-t
            if out[-1]==200020 or g.is_done(): break
        s.seq=[int(x) for x in g.get_sequence(0)]
        if out and out[-1]==200020: out=out[:-1]
        return dict(text=s.t.decode(out),reused=c,nin=len(ids),nout=len(out),first=first*1000,ms=(time.time()-t)*1000)
class Litert:
    def __init__(s,f):
        import litert_lm as l; s.l=l; s.e=l.Engine(f,backend=l.Backend.CPU(thread_count=1) if hasattr(l.Backend,'CPU') else l.Backend.CPU,max_num_tokens=4096)
    def __call__(s,m,seed,max=80):
        t=time.time(); l=s.l
        sp=l.SamplerConfig(top_k=40,top_p=0.9,temperature=0.5,seed=seed)
        with s.e.create_conversation(messages=m[:-1],sampler_config=sp) as c:
            r=c.send_message(m[-1]['content'])
        return dict(text=''.join(x.get('text','') for x in r['content']),ms=(time.time()-t)*1000,nin=0,nout=0,first=0)
def run(b,p,out,only=None,seed=1):
    f=open(out,'w'); n=0;t0=time.time()
    for sid,(task,turns) in I.items():
        if only and sid not in only: continue
        m=[dict(role='system',content=prompts.interactive(task,p)),dict(role='user',content='(The exam begins.)'),dict(role='assistant',content=TASK[task]['prompt']['text'])]
        for k,(u,good,_) in enumerate(turns):
            m.append(dict(role='user',content=u)); r=b(m,seed+k); 
            f.write(json.dumps(dict(id=sid,k=k,p=p,user=u,good=good,**r))+'\n'); f.flush(); n+=1
            from check import tidy
            m.append(dict(role='assistant',content=tidy(r['text'],'I') or r['text'][:200] or '...'))
    for sid,(area,q,turns) in C.items():
        if only and sid not in only: continue
        m=[dict(role='system',content=prompts.conversation(area,p)),dict(role='user',content='(The exam begins.)'),dict(role='assistant',content=q)]
        for k,(u,good,_,nxt) in enumerate(turns):
            m.append(dict(role='user',content=u)); r=b(m,seed+k)
            f.write(json.dumps(dict(id=sid,k=k,p=p,user=u,good=good,**r))+'\n'); f.flush(); n+=1
            m.append(dict(role='assistant',content=nxt or '...'))
    print(out,n,'turns %.0f s'%(time.time()-t0),flush=True)
BE={'aiong':(Llama,'aiong/m.gguf'),'lfm3':(Llama,'lfm3/m.gguf'),'qwen2b':(Llama,'qwen2b/m.gguf'),'mini':(Llama,'mini/m.gguf'),'gemma':(Llama,'gemma/m.gguf'),'mini3b':(Llama,'mini3b/m.gguf'),'qwen4b':(Llama,'qwen4b/m.gguf'),'lfm25':(Llama,'lfm25/m.gguf'),'aion':(Aion,'aion'),'qwen9b':(Llama,'qwen9b/m.gguf'),'e4blrt':(Litert,'e4blrt/m.litertlm'),'gemmalrt':(Litert,'gemmalrt/m.litertlm')}
if __name__=='__main__':
    name=sys.argv[1]; ps=[int(x) for x in sys.argv[2].split(',')]; only=sys.argv[3].split(',') if len(sys.argv)>3 and sys.argv[3] else None
    c,f=BE[name]; b=c(W+f)
    for p in ps: run(b,p,f'SCRATCH/llm/out/{name}.p{p}{TAGS}{".sub" if only else ".full"}.jsonl',only)
