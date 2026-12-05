# MTA: LifeLine

**[Play today's Green call](https://nightfalllabs.github.io/mta-lifeline/#ranked=today&tier=1)** · [One-minute case](https://nightfalllabs.github.io/mta-lifeline/#daily) · [Open LifeLine](https://nightfalllabs.github.io/mta-lifeline/) · [Download the offline app](https://github.com/nightfalllabs/mta-lifeline/releases/download/v0.9.4/mta-lifeline-v0.9.4.html) · [v0.9.4](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.4)

MTA: LifeLine (MTALL) is a tool I designed to elevate the baseline medical understanding in the public. Something that anyone can open rather than spending that time on tiktok. MTALL is a training tool that can be used by beginners just starting first aid to licensed medical professionals.

MTA stands for **Medical Training Aid**. My intent is to raise the average level of medical literacy in the general public. I’d like someone with no medical background to get something useful out of it the very first time they open it.

## Daily calls

Pick Green, Yellow, Red or Black. You get the same patient as everyone else playing that colour today. You have to assess them, use the kit and get them to the crew safely. Copy the link and see how your friends do.

The website loads the daily standings on the front page. Your best posted score in each colour counts towards 400. Combined simulation time breaks ties. Each colour also has its own leaderboard. You have to finish the whole call to get on it. If two people are equally accurate, whoever finished in less simulation time places higher. You can practise as much as you want and decide whether to post your best run. The calls change at midnight UTC. LifeLine generates each patient from a seed and saves all four calls for the day. The injuries, affected limbs, starting condition and setting can vary. Open **Daily injury log** below the leaderboard to replay a date or paste a seed. Older calls are for practice. [How daily seeds work](RELEASE-v0.9.4.md)

## LifeLine Rating

You can now be hardstuck Silver in first aid. Pick **Play for rating** on a daily call. You get one rated attempt per colour each day. You can practise as much as you want before or after it. Your daily best and your rating are tracked separately.

Everyone starts at 1,000 LLR. Open **Rating & titles** on the front page to see where you stand, equip a title or share your rating. [How the trial works](RELEASE-v0.9.3.md)

![LifeLine rating badges from Iron Deficiency through LifeLine Elite](docs/images/lifeline-ranks.png)

## Daily First Aid on the Wall

I wanted something you could do with your friends on a lunch break. Everyone gets the same patient and has to make three decisions. Once you're done you can send the result to your group chat. Anyone who opens your link gets the same case and can see which decisions each of you got right once they finish.

The case changes at midnight UTC. You can go back and practise without changing your original score.

## If you want to spend a bit longer

- **Quick Draw** gives you three scenarios with four choices each. Pick Beginner, Intermediate or Advanced. You can also work through all 82 cards and revisit the ones you missed.
- **The Wall** still has the Everyday and Critical simulations.
- **Guided Routes** has 20 lessons. You can jump straight to the one you’re interested in.
- **MCI Triage** puts you in a mass casualty incident with several patients competing for your attention.
- **Codex & Tools** lets you export your progress or share a custom fictional scenario with someone else.

## One HTML file

I deliberately kept LifeLine small and able to be run on anything.

You can [use it in your browser](https://nightfalllabs.github.io/mta-lifeline/) or [download the HTML file](https://github.com/nightfalllabs/mta-lifeline/releases/download/v0.9.4/mta-lifeline-v0.9.4.html) and open it directly. That one file contains the whole app. You can play offline. The leaderboard, sending challenges and opening online references need a connection.

Progress stays in your browser when local storage is available. Before switching devices, clearing browser data or replacing an offline copy, go to **The Wall → Codex & Tools → Export Save**. Keep the JSON file somewhere safe. Importing a save replaces the current profile.

The optional [leaderboard](leaderboard/README.md) gives you a name tied to this browser. Posting sends a random ID and the timing and order of your actions. The server checks the run and keeps daily scores for about 30 days. Rated attempts submit automatically and rating history is kept indefinitely. Your leaderboard identity and daily simulation scores are separate from exported saves.

LifeLine is for practice. A score tells you how you did against the rules of that case. The simulations simplify treatment and timing and haven’t had independent clinical validation. In a real emergency, call local emergency services and follow the dispatcher’s instructions.

## Found something wrong?

[Open an issue](https://github.com/nightfalllabs/mta-lifeline/issues/new/choose). If something medical looks off, tell me which card, entry or scenario you were looking at and what you think needs changing. A reference helps. Please leave real patients’ details out of it.

A [Nightfall Labs](https://github.com/nightfalllabs) project.
