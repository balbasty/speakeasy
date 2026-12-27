import re
drop=["You could buy him a dog.","He could do some voluntary work.","My father had the same problem when he stopped working.","What about your mother?","You could rent a desk near your home.","Can you say no?","You can organise your time as you like.","You could talk on the phone first.","You've got nothing to lose.","Did you recognise her in the photo?","Do you still see anyone else from school?","You could wear earplugs.","You should ask him to stop at seven o'clock.","How old is he?@music","Does he play in a band?","Does he have lessons?","Do you know anyone there?","You could sell it.","If I were you, I'd keep it.","You could keep your phone switched off in your bag.","How will you take photos?","Where is the island?","Where will the party be?","I'd hate a surprise party too.","You could go away for the weekend together.","You could have a small dinner with her closest friends.","Could his family help him?","It isn't fair to leave a dog alone.","Maybe you should wait a few years.","I agree, friends and money don't mix."]
used=set();out=[];task=''
for l in open('ex.txt'):
    l=l.rstrip('\n')
    if l.startswith('#'): task=l[2:]; out.append(l); continue
    k,r=l.split(' ',1); xs=[]
    for x in r.split(' | '):
        hit=[d for d in drop if d==x or d==f'{x}@{task}']
        if hit and k in 'qc': used.add(hit[0])
        else: xs.append(x)
    out.append(k+' '+' | '.join(xs))
print('not found',set(drop)-used)
open('ex.txt','w').write('\n'.join(out)+'\n')
