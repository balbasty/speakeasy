import re,sys
src=open('SCRATCH/llm/src/check.py').read().replace("('?' in x and not (short and kind!='I'))","'?' in x")
exec(src)
