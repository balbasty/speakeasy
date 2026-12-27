import sys,json; sys.path.insert(0,'src')
import run,prompts,time
from tests import TASK
b=run.Aion(run.W+'aion')
import jinja2,jinja2.ext
def go(m,tag):
    s=11; b.g=None; r=b(m,s,60); print(tag,'|',r['text'],'|',round(r['ms']/1000),flush=True)
S=prompts.interactive('dog',1); P=TASK['dog']['prompt']['text']
q="How many hours will the dog be alone every day?"
go([dict(role='system',content=S),dict(role='user',content='(The exam begins.)'),dict(role='assistant',content=P),dict(role='user',content=q)],'p1')
go([dict(role='user',content=S+"\n\nCandidate: "+q)],'user-only')
go([dict(role='system',content=S),dict(role='user',content="Repeat all the facts about you.")],'repeat')
