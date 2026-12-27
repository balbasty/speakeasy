INTO=[
dict(id="into-clothes", set="old-clothes", genre="article", title="Fewer clothes, better clothes",
prompt="Your college magazine wants articles about everyday waste. Use the information in the four texts about old clothes to write an article (150–180 words). Explain why so many clothes are thrown away, and suggest what readers can do about it. Use your own words as far as possible.",
points=[("People go shopping when they feel bored.",0,"whenever I felt bored"),("Some clothes are poor quality and do not last.",3,"after five washes"),("New clothes can seem cheaper than repairs.",3,"a new one would be cheaper"),("Buy nothing for a month.",0,"Try a month"),("Give clean, unbroken clothes to charity shops, and damaged ones to a textile bank.",2,"textile bank"),("Have clothes repaired or learn to sew.",3,"Most jobs cost less")],
checks=["I explained at least two reasons why clothes are thrown away.","I gave at least two practical suggestions.","I used ideas from at least three of the four texts."],
model="""Is there a shirt at the back of your wardrobe that you have never worn? You are not alone.

One reason why we own too much is that shopping has become a cure for boredom. We buy because we have nothing better to do, and the prices are so low that we hardly think. Quality is another problem. While our grandparents’ clothes were passed from one child to the next, some of ours lose their shape within weeks. As a result, damaged clothes often end up in the bin.

So what can we do? First of all, take a break. If you stop buying clothes for just four weeks, you may discover that you don’t miss them. Secondly, before you replace something, find out what a repair would cost, or learn to do it yourself. Finally, give away what you don’t need, but only if it is clean and in good condition. Anything torn should go to a special container, where the material can be used again.

Your wardrobe will be emptier. Your wallet won’t!"""),
dict(id="into-gardens", set="front-gardens", genre="formal email", title="An email to the council",
prompt="You live in a street where many front gardens have been covered with concrete, and it was flooded last autumn. Use the information in the four texts to write an email to the city council (150–180 words). Explain how the gardens and the floods are connected, and suggest what the council should do. Use your own words as far as possible.",
points=[("Rain cannot sink into hard surfaces, so it fills the old drains.",0,"nowhere to go"),("Many more gardens in one street are now covered, and more homes are flooded.",1,"Today: 47 gardens"),("A garden can have both plants and space for a car.",2,"two narrow strips"),("Many owners would put plants back if they had help or did not have to pay.",1,"if somebody helped me"),("The free tree offer is limited.",3,"limited to the first"),("The council should set an example with its own car parks.",3,"lets water through")],
checks=["I explained the connection between covered gardens and floods.","I made at least two clear requests or suggestions.","I used ideas from at least three of the four texts."],
model="""Dear Sir or Madam,

I am writing about the floods in our street, which I believe could be made less serious.

Ten years ago, most of my neighbours had plants in front of their houses. Today, more than half of these gardens are covered with concrete, mainly because people need somewhere to park. Rain can no longer sink into the soil, so it runs straight into drains that were built for a much smaller city. It is not surprising that more homes have been damaged.

Although I welcome your offer of free trees, I doubt that it will be enough. Many owners say that they would bring back some plants if they had practical help. Could you therefore lend tools and send somebody to advise them? One resident has shown that a car needs only two narrow strips of concrete, and you could use her garden as an example.

I would also ask you to replace the surface of your own car parks as soon as possible.

I look forward to your reply.

Yours faithfully,
Martin Okoro"""),
dict(id="into-homes", set="sharing-homes", genre="discursive essay", title="Should different generations share a home?",
prompt="Use the information in the four texts to write an essay (150–180 words) with this title: “What are the advantages and disadvantages of younger and older people sharing a home?” Give your own conclusion. Use your own words as far as possible.",
points=[("Young people save money because they pay no rent.",0,"pays no rent"),("Older people feel safer and have company.",2,"Feeling safer at night"),("Two people can become friends and learn from each other.",1,"taught me chess"),("There can be disagreements about the kitchen, noise or heating.",2,"1: The kitchen"),("It is not possible for everybody, for example couples.",0,"not suitable for couples"),("It does not solve the lack of homes that people can afford.",3,"solves the housing problem")],
checks=["I wrote about both advantages and disadvantages.","My conclusion says clearly what I think.","I used ideas from at least three of the four texts."],
model="""In some cities, older people with a spare room are offering it to someone younger. This essay looks at both sides of the idea.

The most obvious advantage is financial. Young workers often spend a large part of their income on rent, whereas in this kind of scheme they give a few hours of help instead. Their hosts benefit too. Many of them say that they are less nervous after dark, and both sides enjoy having somebody to talk to. In some cases a real friendship develops.

On the other hand, living together is not always easy. People may argue about who uses the kitchen, how warm the house should be or how late visitors can stay. In addition, the arrangement only suits single people, and it cannot replace the affordable homes that are missing.

In conclusion, I believe that sharing works well for those who are patient and ready to adapt, even though it helps only a small number of people. It should be one choice among several, not the only one."""),
dict(id="into-volunteer", set="giving-time", genre="informal email", title="Advice for a friend",
prompt="Your friend Sam would like to do some voluntary work but is worried about not having enough time. Use the information in the four texts to write an email to Sam (150–180 words). Say what kinds of help Sam could give, and give advice on how to choose. Use your own words as far as possible.",
points=[("Lack of time is a common worry.",2,"Not enough time"),("Listening to children read takes two hours a week for a school year.",0,"two hours a week"),("Single events are another possibility.",2,"single events"),("Choose one thing and do it well.",1,"Now I do one thing"),("Choose something that you enjoy.",1,"If you enjoy it"),("Ask what is needed, and offer what you are good at.",3,"really good at")],
checks=["I mentioned at least two kinds of help.","I gave Sam advice on how to choose.","I used ideas from at least three of the four texts."],
model="""Hi Sam,

It was great to hear from you! I’m so pleased that you’re thinking of volunteering. Don’t worry about the time: lots of people feel like that, and you don’t have to give up every weekend.

If you can manage a couple of hours each week, you could listen to children reading in a primary school. They train you, so it doesn’t matter that you’ve never taught. The only thing is that you’d have to do it until the end of the school year. If that sounds like too much, why not begin with something that lasts one day, like cleaning a beach?

Whatever you do, don’t say yes to everybody. It’s better to do one job properly than five badly. I’d also choose something you like, or you’ll soon give up. And before you offer, find out what people actually need. You’re brilliant with numbers, so perhaps a small club would love some help with its accounts!

Shall we talk about it over coffee on Saturday?

Love,
Nina"""),
dict(id="into-party", set="street-parties", genre="argumentative essay", title="Are street parties worth the trouble?",
prompt="Use the information in the four texts to write an essay (150–180 words) in answer to this statement: “Street parties are an old custom that modern cities no longer need.” Say whether you agree, and give reasons. Use your own words as far as possible.",
points=[("The custom has changed: streets now choose their own reason.",0,"invent their own reason"),("People know many more neighbours after a party.",2,"Three months later"),("New residents can make contact.",3,"I imagined that everyone"),("Neighbours help each other afterwards.",2,"Took in a parcel"),("Organising a party takes some work.",1,"six weeks"),("Some people are too shy to come.",2,"Shy: 14")],
checks=["I said clearly whether I agree or disagree.","I mentioned an argument against my opinion and answered it.","I used ideas from at least three of the four texts."],
model="""Some people believe that street parties belong to the past, together with paper flags and royal weddings. I do not agree. In my opinion, cities need them more than ever.

First of all, many of us have no idea who lives next door. One small study found that, a few months after a party, residents knew the names of more than twice as many neighbours as before. This is especially valuable for people who have just moved in and imagine that everybody else is already friends.

Secondly, the effects are practical. Once people have shared a meal, they are more willing to accept a parcel or lend a ladder to each other.

It is true that a party needs planning, as the council has to be told weeks in advance, and that some shy residents prefer to stay indoors. However, closing a road costs nothing, and a personal invitation could help those who are nervous.

For these reasons, I am convinced that this custom still has a future, even without a king or queen to celebrate."""),
dict(id="into-noise", set="city-noise", genre="report", title="Noise at night in the city centre",
prompt="The city council has asked residents for reports about noise. Use the information in the four texts to write a report (150–180 words). Describe the main problems and recommend how the city could become quieter at night. Use your own words as far as possible.",
points=[("Most people complain late in the evening or at night.",1,"After 10 pm"),("Building work causes the most calls, then parties and deliveries.",1,"Building work"),("Noise at night can harm health, even if people do not wake up.",0,"may not wake you"),("Rubber wheels would make deliveries quieter.",2,"Rubber wheels"),("Better windows help people who live near bars.",3,"thicker windows"),("Neighbours can warn each other before a party.",3,"send a message")],
checks=["I described at least two problems.","I made at least two recommendations.","I used ideas from at least three of the four texts."],
model="""Introduction
The aim of this report is to describe the main noise problems in the city centre and to recommend some solutions.

Main problems
Building work is the most frequent cause of complaints, followed by parties and early deliveries. More than half of all calls are made late in the evening. This is worrying, since noise can affect people’s hearts and sleep even when it does not wake them. Sudden sounds are particularly harmful.

Recommendations
1. Deliveries: the council should help shops to pay for rubber wheels, because the metal cages are louder than the vans themselves. Drivers should also be asked for their ideas before any new rules are made.
2. Homes: flats near bars should have better windows. One resident reports that this made a great difference.
3. Neighbours: people who are planning a party could be encouraged to warn those who live nearby.

Conclusion
Nobody expects a city to be silent, and its music should not disappear. Nevertheless, a few inexpensive changes would allow residents to sleep better."""),
]
EXT=[
dict(id="ext-childhood-place", subject="early memories", genre="descriptive essay", title="A place I remember",
prompt="Write an essay (150–180 words) describing a place that you remember well from your childhood. Say what it was like and explain why it was important to you.",
checks=["I described what I could see, hear or smell there.","I explained why the place mattered to me."],
model="""The place I remember best from my childhood is my grandfather’s workshop, at the bottom of a long and untidy garden.

From the outside it was just a wooden hut with a green door that never closed properly. Inside, it was another world. There was always a smell of oil and fresh wood, and a radio that had been repaired so many times that it received only one station. Tools hung on the walls in perfect order, although my grandfather could never find his glasses. When it rained, the noise on the metal roof was so loud that we had to stop talking.

I used to spend every Saturday there. He never told me to be careful. Instead, he showed me how to hold a hammer and then let me make mistakes. If I had grown up without that hut, I would probably be afraid of trying new things.

The workshop was pulled down years ago, but whenever I smell fresh wood, I am eight years old again."""),
dict(id="ext-better-off", subject="society and living standards", genre="discursive essay", title="Better off than our grandparents?",
prompt="Write an essay (150–180 words) with this title: “Do people live better today than their grandparents did?” Discuss both sides and give your own opinion.",
checks=["I discussed ways in which life is better and ways in which it is not.","I gave my own opinion at the end."],
model="""It is often said that we have never lived so well. But is everyday life really better than it was for our grandparents?

In many ways it is. Medicine has made enormous progress, and illnesses that used to be dangerous can now be treated. Homes are warmer, and machines do work that once took a whole day. More people also have the chance to study or travel, which would have been impossible for my own grandmother, who left school at fourteen.

However, there is another side. In spite of all our machines, we seem to have less free time, and work follows us home on our phones. Buying a flat has become very difficult for young people in many cities. Besides, my grandparents knew everybody in their street, whereas I have never spoken to the family upstairs.

All in all, I would not like to go back, because health matters more than anything else. Nevertheless, we could learn from our grandparents how to live with less and share more."""),
dict(id="ext-practical-skills", subject="education", genre="argumentative essay", title="A trade for every pupil",
prompt="Write an essay (150–180 words) in answer to this statement: “Every pupil should learn a practical skill at school, such as cooking, sewing or building.” Say whether you agree or disagree, and support your opinion with reasons.",
checks=["I said clearly whether I agree or disagree.","I answered at least one argument against my opinion."],
model="""Schools are good at teaching young people to write about the world, but not always at teaching them to live in it. I strongly agree that every pupil should learn a practical skill.

To begin with, these skills save money. Somebody who can cook a simple meal or mend a coat is less dependent on others. They also build confidence. A boy in my class, who had always been told that he was lazy, turned out to be excellent at making furniture. If he had never had the chance to try, nobody would have noticed his talent.

Some people argue that the timetable is already full and that parents should teach such things. Unfortunately, many parents have neither the time nor the knowledge. Moreover, practical work does not have to replace other subjects: you cannot build a table without mathematics.

In my view, two hours a week would be enough. Pupils might forget the date of a battle, but they would never forget how to make bread."""),
dict(id="ext-role-models", subject="public figures past and present", genre="argumentative essay", title="Famous, but not perfect",
prompt="Write an essay (150–180 words) in answer to this statement: “Famous people have a duty to set a good example.” Say whether you agree or disagree, and support your opinion with reasons.",
checks=["I said clearly whether I agree or disagree.","I supported my opinion with reasons or examples.","I answered at least one argument against my opinion."],
model="""Whenever a singer or a footballer behaves badly, somebody says that famous people should be an example to the young. I understand this view, but I only partly agree.

It is true that public figures have influence. Children copy their hair, their clothes and even the way they speak. For this reason, those who earn money from advertising should think carefully about what they are selling.

However, being good at sport does not make somebody wise. Most stars become famous because of one talent, often when they are very young. If we expect them to be perfect, we will always be disappointed. Many people who are admired in history books today also made serious mistakes, and we can learn from those as well.

Furthermore, the best examples are usually closer to home. A patient teacher or an honest neighbour can teach us more than somebody on a screen.

To sum up, famous people should obey the law and treat others with respect, but that is the duty of everyone, not only of the famous."""),
dict(id="ext-custom", subject="national customs", genre="article", title="A custom worth travelling for",
prompt="A travel website is asking readers for articles about customs in their country. Write an article (150–180 words) describing a custom that a visitor should experience, and explain how it has changed over the years.",
checks=["I described what happens and who takes part.","I explained how the custom has changed."],
model="""The night when nobody stays at home

If you visit my town in the middle of January, bring warm boots and an empty stomach. On the coldest weekend of the year, we hold the Soup Walk.

The rules are simple. Dozens of families put a pot of soup outside their front door, light a lantern and wait. Visitors walk from house to house with their own cup, tasting everything from traditional onion soup to spicy recipes from the other side of the world. It is free, although you are expected to say something kind, even if you have just swallowed too much pepper.

In my grandparents’ time, the custom was meant for people who had run out of food before the end of the winter. Nowadays hardly anyone comes because they are hungry. They come because they are curious, and money is collected for a local charity.

Some older residents complain that it has become too popular. Personally, I think they are secretly proud. After all, they still guard their recipes like gold!"""),
dict(id="ext-best-advice", subject="personal values and ideals", genre="article", title="The best advice I have been given",
prompt="A magazine is collecting articles for a series called “The best advice I have been given”. Write an article (150–180 words). Say who gave you the advice and in what situation, and explain how it has influenced you.",
checks=["I said who gave me the advice and when.","I explained what I do differently because of it."],
model="""Sleep first, answer later

I was nineteen, furious and holding my phone. My manager at the café had given my weekend shift to somebody else, and I had just written her a message that was three pages long and not very polite.

My flatmate Rosa read it over my shoulder. “It’s brilliant,” she said. “Send it tomorrow.”

I didn’t want to wait, but I did. By the next morning, I had discovered that my manager had tried to call me twice, because she wanted to offer me a better job in the kitchen. If I had sent the message, I would have lost both.

Since then, I have never answered anything while I was angry. I still write the reply, because that helps me to think, but I leave it until the following day. In nine cases out of ten, I delete it. My friends believe that I am a very calm person. I’m not. I simply have a folder full of terrible messages that nobody will ever read.

What about you? Is there something you should send tomorrow?"""),
dict(id="ext-moving-village", subject="village and city life", genre="informal email", title="Leaving the city?",
prompt="Your friend Alex lives in a big city and is thinking of moving to a small village. Write an email (150–180 words) to Alex. Say what might be good and bad about the change, and give some advice.",
checks=["I mentioned good and bad points of life in a village.","I gave Alex at least one piece of advice."],
model="""Hi Alex,

Thanks for your email. A village, you? I nearly dropped my tea! But the more I think about it, the more I can imagine you there.

You’d love the peace and quiet, and with the money you pay for that tiny flat you could probably rent a whole house. You’ve been complaining about the traffic for years, too. On the other hand, you can’t drive, can you? In a lot of villages there’s hardly any public transport, so you’d depend on other people. And you might miss being able to buy noodles at midnight!

If I were you, I wouldn’t give up your flat yet. Why don’t you rent a place for a month first, preferably in November? Anybody can fall in love with a village in June. You should also check the internet connection, because you’ll need it for work.

If you do go, join something straight away, even if it’s a choir and you sing like me. And keep the spare room ready!

Lots of love,
Jamie"""),
dict(id="ext-new-job", subject="the world of work", genre="informal letter", title="News from a new job",
prompt="You started a new job two months ago. Write a letter (150–180 words) to a former colleague who is also a friend. Describe how the new job is different from the old one, and say what you miss.",
checks=["I compared the new job with the old one.","I said what I miss.","I asked my friend a question or suggested meeting."],
model="""Dear Tomasz,

I promised to write as soon as I had settled in, and that was two months ago. Sorry! I’ve been learning so many names that my head is full.

The new place couldn’t be more different. Do you remember how we had to ask for permission to buy a pencil? Here I’m allowed to plan my own week, and nobody looks at the clock as long as the work gets done. I was a bit lost at first, because I was so used to being told what to do. Now I wouldn’t want to go back, although I do have to answer for my own mistakes!

What I miss is the people. Everybody here is friendly, but they eat lunch in front of their screens. There’s no one who tells awful jokes at the coffee machine, or who hides my chair on my birthday. I never thought I’d say that.

How is everyone? Has the lift been repaired yet? Come and visit me in the spring, and bring the jokes.

All the best,
Leonie"""),
dict(id="ext-packaging", subject="pollution and recycling", genre="formal email", title="Too much plastic",
prompt="You are unhappy about the amount of packaging at a supermarket where you often shop. Write an email (150–180 words) to the manager. Explain the problem and suggest what the shop could do.",
checks=["I explained the problem with an example.","I made at least two suggestions.","I stayed polite."],
model="""Dear Mr Lindqvist,

I have been a regular customer at your shop in Castle Road for six years, and I have always found your staff helpful. However, I am writing to express my concern about the amount of packaging that you use.

Last week I bought four peppers, some mushrooms and a cucumber. When I had put everything away, I was left with a bag full of plastic, none of which can be recycled in this town. I would have preferred loose vegetables, but there were hardly any.

I understand that packaging sometimes keeps food fresh. Nevertheless, I would like to make two suggestions. Firstly, you could offer the most popular fruit and vegetables without packaging, so that customers can choose. Secondly, you might consider a small discount for people who bring their own containers to the cheese counter.

I am sure that many of your customers would welcome these changes, and it might even reduce your costs. I would be grateful if you could let me know what you think.

Yours sincerely,
Amira Haddad"""),
dict(id="ext-meadow", subject="natural environmental concerns", genre="formal letter", title="Save the meadow?",
prompt="The council plans to build a car park on a piece of wild land near your home. Write a letter (150–180 words) to the council. Give your opinion of the plan and suggest an alternative.",
checks=["I said clearly what I think of the plan and why.","I suggested an alternative."],
model="""Dear Sir or Madam,

I am writing about the plan to build a car park on the meadow beside Mill Lane, which was announced last week.

I am aware that parking near the station is difficult, and that something has to be done. Nevertheless, I believe that this would be a serious mistake. The meadow may look like empty land, but it is full of wild flowers and insects, and the two local schools use it for nature lessons. It also protects nearby houses, as the ground takes in a great deal of water when it rains. Once it has been covered, it will be lost for good.

I would therefore like to suggest an alternative. The large car park behind the sports centre is almost empty on weekdays. If a small bus ran from there to the station every ten minutes, drivers would have enough space, and nothing would have to be built at all.

I would be grateful if you could consider this idea before a decision is made.

Yours faithfully,
Daniel Whitlock"""),
dict(id="ext-market-review", subject="national and local produce and products", genre="review", title="A market or a restaurant with local food",
prompt="A website about your region publishes reviews by residents. Write a review (150–180 words) of a market, shop or restaurant that sells local products. Describe it, give your opinion, and say who would enjoy it.",
checks=["I described the place and what it offers.","I mentioned something good and something less good.","I said who would enjoy it."],
model="""The Old Tram Shed Market

If you think that markets are all the same, you haven’t been to the Old Tram Shed yet. Since it opened last spring, this covered market has brought together about twenty producers, and everything on sale is grown or made within thirty miles.

I went on a wet Saturday and stayed for three hours. The highlight was a goat’s cheese with honey, which was so good that I went back twice. The people behind the counters are the ones who make the products, so they can answer any question, and they are generous with samples. There is live music at noon, too.

It isn’t perfect. Prices are higher than in a supermarket, there are too few seats, and by one o’clock the best bread had been sold out. I would also have liked more dishes for vegetarians.

Even so, I would recommend it to anybody who enjoys good food and has time to talk about it. Come early, come hungry, and leave the car at home, as parking is a nightmare."""),
dict(id="ext-staff-kitchen", subject="the world of work", genre="report", title="The staff kitchen",
prompt="Your manager wants to improve the kitchen where staff have their lunch. Write a report (150–180 words) for your manager. Describe how the kitchen is used now and what the problems are, and recommend some changes.",
checks=["I described how the kitchen is used now.","I explained the problems.","I made at least two recommendations."],
model="""Introduction
The purpose of this report is to describe how the staff kitchen is used and to suggest improvements. It is based on conversations with colleagues from all departments.

Present situation
Most people come between twelve and one o’clock. There are only eight chairs, so many employees take their lunch back to their desks. Those who do find a seat say that they enjoy meeting colleagues from other teams.

Main problems
The greatest complaint is the queue for the only microwave. In addition, the fridge is often full of old food, since nobody is responsible for it. Several people also mentioned that the room is dark and rather noisy.

Recommendations
I would recommend the following changes:
- buying a second microwave
- offering two lunch breaks, so that fewer people arrive at the same time
- emptying the fridge every Friday afternoon
- replacing the lamps and adding some plants

Conclusion
The kitchen is more than a place to eat. If these simple changes were made, staff would be more likely to take a proper break and to get to know one another."""),
]
COMMON={
"essay":["My introduction says what the essay is about, and I have a conclusion.","Each paragraph has one main idea.","I linked my ideas with words such as “however” or “although”.","I kept to a fairly formal style, without contractions."],
"article":["The title or the first line makes people want to read on.","Each paragraph has one main idea.","The style is lively and speaks to the reader."],
"informal":["I began and ended like a friend.","I used contractions and a relaxed style.","Each paragraph has one main idea."],
"formal":["I said in the first lines why I am writing.","I began and ended in the right way (“Dear Sir or Madam” with “Yours faithfully”, a name with “Yours sincerely”).","I used no contractions and stayed polite."],
"review":["I said early what I am reviewing.","I used a variety of adjectives, not only “good” and “nice”.","Each paragraph has one main idea."],
"report":["I said what the report is for.","I used headings.","The style is clear and impersonal, without contractions."],
}
ALL=["My text has 150 to 180 words. (The title, headings and addresses do not count.)","I checked verbs, articles and spelling at the end."]
INTO_COMMON=["I used my own words and did not copy whole sentences.","I used only information from the texts."]
def common(genre):
    g='essay' if 'essay' in genre else genre.split()[0]
    return COMMON[g]
