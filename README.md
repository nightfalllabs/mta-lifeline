# MTA: LifeLine

**[Open LifeLine](https://nightfalllabs.github.io/mta-lifeline/)** · [Download the offline app](https://github.com/nightfalllabs/mta-lifeline/releases/download/v0.9/mta-lifeline-v0.9.html) · [What changed in v0.9](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9)

I wanted something I could open on my lunch break instead of scrolling through TikTok. Give me a random patient, let me figure out what’s going on, then show me what I missed. If I only have a couple of minutes, give me three flashcards and let me get back to work.

That’s pretty much the idea behind LifeLine.

MTA stands for **Medical Training Aid**. My goal with it is to raise the average level of medical literacy in the general public. I’d like someone with no medical background to get something useful out of it the very first time they open it.

![A fictional dinner guest has sudden weakness and trouble speaking. LifeLine asks what you would tell the dispatcher.](docs/images/case.png)

## Try a patient

Open **The Wall** and pick **Sudden speech trouble** to try the case above.

You’re having dinner and someone drops their fork. When they try to speak, their words come out garbled. You were talking to them a minute ago and they sounded fine.

What would you tell the dispatcher? If they asked when the person was last known to be well, what time would you give them?

That’s the sort of detail I want people to remember long after they close the app.

For a different patient, choose a colour on the Wall. Green is where I’d start if you’ve never taken a first aid course. Yellow, Red and Black get progressively harder and introduce equipment and decisions you’d normally leave to trained responders. The colours work like grades at a climbing gym. Even a Green patient can have a life-threatening emergency.

In the simulation you can talk to the patient, examine them, check their vitals and work with the kit you have. The patient can change while you’re doing all of this. At handoff you can look back through the call. In an unrated practice run you can also rewind and see what happens if you make a different decision.

## If you’ve only got a few minutes

**Three quick cards** deals a mix of common conditions, first aid and medical terminology. Take a guess before you flip each card. If your break ends halfway through, you can come back to the same hand. There are 44 introductory cards in the draw and 82 cards in the full deck.

**Learn a term** opens a beginner entry in the Medical Library. You can also search all 101 entries. If you’ve heard someone say *dyspnea* and wondered what they meant, try typing *shortness of breath*.

<p align="center">
  <img src="docs/images/cards.png" width="39%" alt="A Quick Draw card asks which change in a coworker you would report first.">
  &nbsp;&nbsp;
  <img src="docs/images/library.png" width="39%" alt="The Medical Library in night mode, showing how to pronounce dyspnea and what it means.">
</p>

## If you want to spend a bit longer

- **Daily Calls** gives everyone the same pair of cases for the day. Try the Everyday call or take on the more difficult Critical call.
- **Guided Routes** has 20 lessons. You can jump straight to the one you’re interested in.
- **MCI Triage** puts you in a mass casualty incident with several patients competing for your attention.
- **Codex & Tools** lets you export your progress or share a custom fictional scenario with someone else.

## Why it’s one HTML file

I deliberately kept LifeLine small. You shouldn’t need a powerful computer, a good internet connection or an account to learn a bit of first aid.

You can [use it in your browser](https://nightfalllabs.github.io/mta-lifeline/) or [download the HTML file](https://github.com/nightfalllabs/mta-lifeline/releases/download/v0.9/mta-lifeline-v0.9.html) and open it directly. That one file contains the whole app. The external references are the only part you need a connection to read.

Progress stays in your browser when local storage is available. Before switching devices, clearing browser data or replacing an offline copy, go to **The Wall → Codex & Tools → Export Save**. Keep the JSON file somewhere safe. Importing a save replaces the current profile.

## A few limits worth knowing

**The 911 button is simulated. In a real emergency, call your local emergency number and follow the dispatcher’s instructions.**

LifeLine uses fictional patients, speeds up parts of the simulation and simplifies how people respond to care. A good score tells you how you did in that particular scenario. The material hasn’t had an independent clinical review. Please take a hands-on first aid and CPR course if you can.

## Found something wrong?

[Open an issue](https://github.com/nightfalllabs/mta-lifeline/issues/new/choose). If something medical looks off, tell me which card, entry or scenario you were looking at and what you think needs changing. A reference helps. Please leave real patients’ details out of it.

I’m also interested in where people get stuck. If you opened LifeLine knowing nothing about first aid, what did you remember the next day? Was there a word or a step the app just assumed you knew?

[Release notes and test coverage](RELEASE-v0.9.md) · [Working on LifeLine](CONTRIBUTING.md) · [All releases](https://github.com/nightfalllabs/mta-lifeline/releases)

A [Nightfall Labs](https://github.com/nightfalllabs) project.
