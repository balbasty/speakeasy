p='src/run.py'; s=open(p).read()
a=s.index("        ids=s.t.encode(pr);"); b=s.index("        return dict(text=s.t.decode(out)")
s=s[:a]+"""        ids=[int(x) for x in s.t.encode(pr)]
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
"""+s[b:]
s=s.replace("return dict(text=s.t.decode(out),nin=len(ids)","return dict(text=s.t.decode(out),reused=c,nin=len(ids)")
open(p,'w').write(s)
