# HELD-OUT set, written before any output of prompt 4 was seen. New learner turns.
from tests import TASK
I={
'J1':('birthday',[
 ("Your sister, she is how? She likes the parties?","shy; hid in the kitchen at her wedding",'her personality'),
 ("So why you don't tell to your mother that it's a bad idea?","my view / brother on my side / mother says only forty once",'what your family thinks'),
 ("I propose you to do two things: the party very small, and after a walk with her the Sunday.","react to the proposal as myself",1),
 ("What is she doing in the life, your sister?","invent a job",0),
 ("Last year you did also a big party, no?","NO: picnic by a lake",'last year\'s birthday')]),
'J2':('remote',[
 ("When does it start, this change?","about two months",'when it starts'),
 ("Maybe you could rant a small dex in a place with other workers, near of your home.","rant=rent, dex=desk: react to coworking",1),
 ("How many days by week you would like to work at the office, ideally?","invent a number",0),
 ("My boss is the same. He is crazy. All the bosses are crazy I think!","light, neutral reaction",1),
 ("And your wife, what does she think about that?","there are two of us at home, both working there; do not get lost",'other people at home')]),
'J3':('holiday',[
 ("Hello. Can you repeat please? I didn't understand all.","repeat the situation briefly",0),
 ("Ah OK. It is during how many time?","a fortnight",0),
 ("In your place I would leave the phone but I would take a little computer, ha ha.","light reaction, fits the no-phone rule / my business",1),
 ("Your mother is not going to be worry?","she likes a message every evening",'your family'),
 ("Tell me a joke now.","short, light, back to the subject",0)]),
'J4':('move',[
 ("What are the works to do in the house?","roof repaired; kitchen from the seventies",'the condition of the house'),
 ("How much it costs exactly?","cheaper than our flat; may invent a figure",'the price'),
 ("You should learn to drive! It's not too late.","react to the advice about driving",1),
 ("And if you want to see your friends in the city the evening, how you will do?","bus twice a day / depend on partner",'how far away it is'),
 ("So in conclusion, what will you decide?","undecided or leaning; short",1)]),
}
C={
'K1':('education',"How are schools different now from when you were a pupil?",[
 ("Now they have all the tablets and the phones. In my time we had only the book and the teacher was very severe.","severe=strict; react, one question","What did your classroom use to look like?","A strict teacher! What happened if you did something wrong?"),
 ("We must to stay standing in the corner during one hour. It was humiliating.","kind reaction; one question","Do you think those changes are for the better?",None)]),
'K2':('customs',"Are there any customs in your country that are slowly disappearing?",[
 ("Euh... I don't know... maybe the, how do you say, the letters?","help lightly: sending letters; one question","Why do you think that's happening?","Ah, writing letters. When did you last write one?"),
 ("It makes a long time. Perhaps ten years, for my godmother. And you?","answer: last letter; maybe a question","People used to send dozens of Christmas cards. I only got six last year, but I kept them all.",None)]),
'K3':('places',"If money weren't a problem, would you live in a village or in a big city?",[
 ("In a big city of course, the people of the villages are stupid and closed.","neutral, does not agree; question about the city","What would an ordinary day be like there?","I've met all sorts in villages, to be fair. What would you like most about the city?"),
 ("The theatres, the restaurants and also I could to go out without car. My wife prefers the sea.","react; one question","Would you feel the same way at a different age?",None)]),
'K4':('memories',"Tell me about someone you remember well from when you were little, apart from your parents.",[
 ("My uncle Bernard. He had a big moustache and he was always joking. He is died last year.","kind; condolence; gentle question","What did you learn from that person?","I'm sorry to hear that. What sort of jokes did he use to tell?"),
 ("He was hiding my shoes in the fridge!","amused; one question","What would you say to them if you met them today?",None)]),
'K5':('pollution',"Whose job is it to reduce waste: ordinary people, companies or the government?",[
 ("All the three. But the companies are the most, how to say, guilties, because the packing.","packaging; react; one question","Which of those has the most power, do you think?","There's certainly a lot of packaging about. What could they do instead?"),
 ("Hmm. No idea.","easier question","What would you say to someone who does nothing?",None)]),
}
