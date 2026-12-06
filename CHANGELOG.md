# MTA LifeLine changelog

[v0.9.12](#v0912) · [v0.9.11](#v0911) · [v0.9.10](#v0910) · [v0.9.9](#v099) · [v0.9.8](#v098) · [v0.9.7](#v097) · [v0.9.6](#v096) · [v0.9.5](#v095) · [v0.9.4](#v094) · [v0.9.3](#v093) · [v0.9.2](#v092) · [v0.9.1](#v091) · [v0.9](#v09)

Older entries describe how LifeLine worked at the time. See the [README](README.md) for the current rules.

## v0.9.12

6 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.12)

- Fixed a Red chest injury case that could stay in cardiac arrest for hours. A cold patient who reaches the simulation’s low-perfusion limit in arrest now gets an **Arrest unresolved** debrief. The exercise ends with the outcome unknown. This game limit cannot tell you when to stop real resuscitation.
- The debrief counts actual transitions into arrest, including patients who start in arrest. Previously it searched the event log for one particular phrase and missed several causes.
- Long debrief graphs spread out the time labels. Ending a case manually no longer tells you the patient was still workable.

## v0.9.11

6 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.11)

- Discovered injuries stay marked on the patient. Tap a numbered marker to read the finding. Exposed wounds show the bleeding pattern and what you’ve applied. The display updates if bleeding resumes.
- If a tourniquet or dressing misses a DES checklist requirement, the debrief identifies the site. The scoring rules are unchanged.
- The global leaderboard is built into DES on the home page and the Wall. The chart shows everyone with a qualifying score today, including players outside the top ten. Each player counts once, using their combined score out of 400.

## v0.9.10

6 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.10)

- **Daily Emergency Scenario (DES)** is now the only daily mode. You still get one shot at each of the four colours. Your Elo, scores and daily attempts carry over.
- Removed the Daily First Aid quiz and the separate Daily Everyday and Daily Critical simulations. Old quiz links open the home page without using an attempt. Existing save history is preserved.
- The DES panel now spans the width of the Wall and lines up with the other sections.
- You can start an unranked Green patient from the home page or practise any colour on the Wall.
- Grouped tests and leaderboard code under `dev/`. The old double-extension bookmark still opens LifeLine.

## v0.9.9

6 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.9)

- The monitor clears old traces when you disconnect a sensor, rewind or start another patient. Temperature readings, colours and warnings now agree.
- The app skips redraws when panels haven’t changed and stops drawing waveforms while paused or disconnected.
- Revised the choking, nosebleed, burn and allergic reaction guidance. The wound packing lesson explains where the game gets its three-minute wait. Glucose goals show both mmol/L and mg/dL.
- Airway tools check your kit before affecting the patient. The fluid limit for hypertonic saline now scales with the patient’s blood volume.
- The leaderboard can clear up to 2,500 expired scores per hour. The scoring rules, tie breakers, Elo and daily seeds are unchanged.

## v0.9.8

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.8)

Hold the green help or evacuation countdown to run the simulation at **12× speed**. A three-minute wait takes about 15 seconds. Release to return to normal speed. On a keyboard, focus the countdown and hold Space or Enter.

The patient, ongoing actions and arrival clock advance together. New warnings stop fast-forward. The leaderboard still counts all simulated time. **Hand off now** remains available if you’re ready to finish immediately.

## v0.9.7

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.7)

Everyone starts at **0 Elo**. Removed rank badges, divisions and player titles. Your rating is now a single number on your profile, results, shared cards and the worldwide leaderboard.

Open **My Elo** to see how each call changed your rating. A perfect first Green call earns 8 Elo. Your rating can’t drop below zero. The one-shot daily rules and separate score out of 400 are unchanged.

## v0.9.6

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.6)

Restored the original coloured lines and ECG logo. The trace stays still when reduced motion is enabled.

<details>
<summary>Full release notes</summary>

### Original LifeLine logo

The coloured lines and ECG trace are back above the LifeLine title. The trace stays still when reduced motion is enabled.

The one-shot daily calls, ratings, seed archive and offline practice are unchanged.

</details>

## v0.9.5

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.5)

Limited daily calls to one attempt per colour. Older calls remain available for practice. Updated two comeback titles and introduced the heart logo.

<details>
<summary>Full release notes</summary>

### One shot per colour

You get one Green, one Yellow, one Red and one Black call each day. Open a case and read the brief for free. Confirming Start uses your attempt. Each colour resets at midnight UTC.

Today’s calls require a connection. Starting records a provisional loss and a qualifying handoff posts your result automatically. Quitting or refreshing mid-call uses the attempt. If the result fails to upload after handoff, you can resend that same run before the reset.

You can still share the case with friends. Opening the link or pasting the seed won’t give you another attempt. Once the day ends, the case moves into practice. The Wall, cards and older calls still work offline.

The limit follows your browser identity. Existing rated attempts and posted scores count for today. Older downloads can no longer submit practice scores.

### Two title changes

- **Git Gud** unlocks when you score 100 on a later daily call after a loss.
- **The Chosen Undead** unlocks when you qualify on a later Black call after losing a Black call.

Previously earned titles stay unlocked.

### New LifeLine header

The heart uses all four daily colours. The pulse animation plays briefly when the page opens and respects reduced motion. Everything is embedded in the HTML file.

</details>

## v0.9.4

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.4)

Added seeded injuries and a daily archive. Players can copy a seed, replay an older patient and check their local cases against the worldwide log.

<details>
<summary>Full release notes</summary>

### Four daily patients, generated from seeds

LifeLine used to cycle through three patients per colour. Starting 6 December 2026 at 00:00 UTC, it builds each call from a daily seed. Everyone playing the same colour gets the same patient.

The generator varies the injuries, affected limbs, starting blood volume, cold exposure and setting. It checks which injuries can coexist and whether the kit has enough equipment. Each colour works through its available injury combinations before reshuffling. Some injuries will recur, especially on Green.

The four calls from 5 December keep their original patients and scores.

### Replay a call

Open **Daily injury log · Replay a seed** below the daily leaderboard. Pick a date to see all four calls, or paste a seed. Older calls are for practice and won’t affect your rating.

**Copy seed** gives you the patient identifier. **Copy link** still gives you just the playable URL. The seed also appears in the debrief, logbook and session record for new runs.

The offline file can reconstruct the patient on its own. **Check global log** compares all four local cases with the saved worldwide record. The server checks the seed before accepting a score or starting a rated attempt.

### If you use a downloaded copy

Download the new HTML file for the generated calls. Older copies can still run their own practice cases. From the cutover they can’t submit daily scores or start rated calls. Browser storage can vary by file path. Keep a practice save before switching files. Your leaderboard identity stays in browser storage separately.

These are fictional scenarios built from a limited set of simulation rules. Testing checks that they can be completed in the game. They haven’t had independent clinical validation.

</details>

## v0.9.3

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.3)

Introduced LifeLine Rating, ten rank badges, unlockable titles and worldwide rating standings.

<details>
<summary>Full release notes</summary>

### You can now be hardstuck Silver in first aid

I'm trying a rating system in MTA: LifeLine. Everyone starts at 1,000 LLR in Silver Elite II. Pick a colour on the front page and select **Play for rating**. You get one rated go at each colour per day. You can still practise as much as you want.

A perfect Green call on your first day takes you to 1,008. Losing that same call puts you at 976. You stand to gain more by taking on a harder patient. Accuracy matters. Finishing faster only helps settle ties on the daily board.

Starting a rated call records the loss up front. Finish before midnight UTC to earn points back. Quitting or missing the deadline leaves the loss in place. If your connection drops after handoff, look under **Rating & titles** to retry the submission before the deadline.

### Ranks and titles

There are ten ranks from Iron Deficiency to LifeLine Elite, each with its own badge. Elite is reserved for the top 100 players with at least 2,700 LLR.

Your first qualifying rated call unlocks *I Need Healing*. Equip it under **Rating & titles**, check the worldwide standings or copy a rating card for your group chat. There are ten titles in the trial.

### What gets saved

Rated play needs an internet connection. Starting a rated call opts you into automatic submission. Qualifying results also go on the daily board. Your generated name, equipped title and rating are public. The server checks the recorded actions and keeps your rating history indefinitely. Your identity is tied to browser storage and is separate from exported practice saves. Clearing browser data or changing devices can cost you access.

The original daily board still takes your best posted run in each colour. It resets at midnight UTC. Your rating carries over. Earlier runs don't change it.

This is friendly competition. The simulator can't verify who played or assess your real-world medical qualifications. [Scoring and privacy details](https://github.com/nightfalllabs/mta-lifeline/blob/main/dev/leaderboard/README.md)

Download the attached HTML file to keep practising offline.

</details>

## v0.9.2

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.2)

Added four hands-on daily calls, global scores and 82 multiple-choice scenario cards across three difficulty levels. Shared links now copy as plain URLs.

<details>
<summary>Full release notes</summary>

### Daily calls

Pick Green, Yellow, Red or Black on the front page. Everyone playing that colour gets the same patient for the day. Open your kit, treat the patient, check them again and hand off to the crew. Copy the link to give a friend the same call.

There are 12 calls to start with, three per colour. They rotate at midnight UTC. The original three-decision Daily First Aid case is still there if you only have a minute.

### Global leaderboard

Each colour has a separate top ten. Finish every required step and hand off safely to qualify. Accuracy comes first. Simulated time breaks a tie. If both match, you share the rank. The debrief shows missed steps and deductions.

Posting is optional. LifeLine checks the timing and order of the submitted actions and keeps your best qualifying run for that day and colour. You get a generated name tied to your browser. Your own place shows even if you’re outside the top ten. [How scores and privacy work](https://github.com/nightfalllabs/mta-lifeline/blob/main/dev/leaderboard/README.md)

This is friendly competition. The checks can’t establish who played. The colours, time limits and scoring are rules for these fictional cases. The material hasn’t had independent clinical validation.

### Flashcards

All 82 cards now give you a scenario and four choices. Pick Beginner, Intermediate or Advanced. Quick Draw deals three cards and remembers where you left off in each difficulty. You can review missed questions and read the explanation after answering. Older familiarity marks stay separate from quiz scores.

Copy link now puts just the URL on your clipboard.

### Download

Open the attached HTML file in your browser. The cases, cards and feedback work offline. Loading or posting scores needs a connection. Export your existing profile from The Wall under Codex & Tools before changing files or browsers. Your leaderboard ID and local best daily runs stay with the original browser storage.

</details>

## v0.9.1

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9.1)

Added Daily First Aid, a shared three-decision case with streaks, archived cases and friend comparisons.

<details>
<summary>Full release notes</summary>

[Play Daily First Aid](https://nightfalllabs.github.io/mta-lifeline/#daily) · [Download the offline HTML](https://github.com/nightfalllabs/mta-lifeline/releases/download/v0.9.1/mta-lifeline-v0.9.1.html)

Everyone gets the same fictional patient and three decisions to make. The case changes at midnight UTC. You can invite someone before you start or send them your result afterwards.

### Playing with friends

The first answer to each question counts. LifeLine explains the decision as you go. Green means you got it right. Yellow marks something to review.

Use **Challenge a friend** to share, or **Copy result** to paste it into a group chat. The link opens that particular case even if your friend plays tomorrow. Once they finish, they can compare their three marks with yours and send their own result back. A messaging app may show the score in the message itself.

The link contains a date, three marks and, when applicable, a practice flag. It contains no name, profile or answer text. Scores are informal and can be edited. There is no account, central scoreboard or automatic posting.

### Practice and progress

Finishing the daily case counts towards your streak whatever your score. You can replay it without replacing your first result, or go back through recent cases. Starting an older case counts as practice. A case already underway when midnight passes keeps its original date.

The first collection has 36 adult scenarios and 108 decisions. Cases return in later rotations with shuffled choices. Everyone using this release and the same UTC date gets the same order. The offline copy uses your device clock.

From the result you can review the reasoning and source, draw three cards or open the Wall. Where there is a matching lesson, patient or card, you can go straight to it. The longer Everyday and Critical simulations are still available.

LifeLine now opens in dark mode by default. Existing saved colour settings carry over. You can change modes from the home page or inside a shared case.

Progress is stored in your browser when available. Export your profile from **Codex & Tools** before changing browsers or replacing an offline copy. A profile import replaces existing progress. Use the current version when comparing results with friends.

### Checks and limits

The six [browser test suites](docs/CONTRIBUTING.md) passed in Chrome and Edge. Checks included different local dates at the same UTC instant, midnight rollover, interrupted play, comparison links, replay scoring, dark mode, offline use and the original app regressions. Additional Chrome checks covered all 36 result screens at 320 pixels, linked cards, an existing Day preference, two tabs and a profile round trip.

The automated tests simulate the share sheet and clipboard. Actual messaging clients may handle link previews differently. Physical phones, Safari, Firefox and long-term learning outcomes remain unverified.

Each case links to a reference. This is educational practice with simplified choices and no independent clinical sign-off. In an emergency call your local emergency number and follow the dispatcher. LifeLine cannot call for you.

</details>

## v0.9

5 December 2026 · [Release and download](https://github.com/nightfalllabs/mta-lifeline/releases/tag/v0.9)

Updated the learning tools, patient simulations, feedback and release checks following the two project assessments.

<details>
<summary>Full release notes</summary>

### What to try first

- **Learn a term** opens a random beginner definition.
- **Three quick cards** draws from 44 introductory cards on conditions, terms and first aid. Leave mid-round and resume later. Review the recap or try the optional recall check. A new draw avoids the previous three cards.
- **Today’s patient** opens a fictional Everyday call. The Wall also offers direct practice with speech trouble, chest discomfort and breathing difficulty.

The complete deck has 82 cards, including the earlier introductory collection. Familiar and Study Again are self-ratings. The deck remembers its position and shuffled order. The Medical Library contains 101 entries, including sepsis. Search handles common aliases, subscripts and ranked matches.

### What changed after the two assessments

**Practice feedback.** Calling early still earns credit. The debrief separates decisions from remaining patient concerns. A handoff with missed objectives is recorded for review. Earlier saves retain their historical meaning. The simulated response window is normally 60 seconds in free play and at least 120 in lessons. Hand off early after calling if you want to finish. These are practice timings.

**Guided routes.** Goals can remain undemonstrated. Route 15 checks evidence of reversal. Route 17 checks cooling and stopping. Existing historical scores can differ from new scores. Avoid comparing them as if the rubric were unchanged.

**Everyday cases.** The 2026 schedule now has 218 medical presentations and 147 injury or exposure cases. The three new adult cases use guided choices and simplified patient behaviour. The empty collapse template now has a modeled condition. The race narrative and examination agree. Daily Critical retains its prior schedule. Older date badges may describe a different Everyday case.

**Usability.** Colours describe practice difficulty. Mass-casualty tags retain their own meaning. Small screens have shorter navigation, collapsible filters, in-flow scene prompts, earlier access to the simulated emergency call and jumps between patient, checks and actions.

**Portability.** Profile import preserves date-and-track records, recognition of legacy records, library bookmarks and current study state. Export before switching files. Browser storage for local files varies. Import replaces existing progress. Records already lost in an older import can only be recovered from another copy.

### Clinical scope

This release includes targeted editorial checks. It has no independent clinical validation. Simplified responses, accelerated times, equipment choices and practice scores cannot establish real-world competence. Some older cards and professional entries still need a full clinical and plain-language audit. The app includes source notes under Training limits and in individual entries.

Selected references for changed material include the [Canadian Red Cross CPR learner guide, chapter 4](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/cpr_learner_guide_en.pdf#page=18), [CDC seizure first aid](https://www.cdc.gov/epilepsy/first-aid-for-seizures/), [CDC heat illness](https://www.cdc.gov/niosh/heat-stress/about/illnesses.html), [AHA and American Red Cross first aid guidance](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines), [Heart & Stroke Canada](https://www.heartandstroke.ca/heart-disease/emergency-signs/heart-attack-and-stroke), [Asthma Canada](https://asthma.ca/get-help/living-with-asthma/asthma-attacks/) and [WHO sepsis](https://www.who.int/news-room/fact-sheets/detail/sepsis).

### Release checks

Five offline browser suites are included under tests. See [Working on LifeLine](docs/CONTRIBUTING.md) for commands. Chrome and Edge ran the following checks on Windows.

- Download, import and reload a profile with both daily tracks, an older date record, saved terms, card ratings and an unfinished hand. Reject malformed daily data.
- Exercise title shortcuts, night theme, four Wall grades, triage assessment and tagging, and the logbook. Check horizontal overflow at widths of 320, 390, 768, 1024 and 1366 pixels.
- Check card counts, distinct draws, interrupted rounds, recall, review queues, deck order, older bookmarks, library cross-references and search examples.
- Generate all 365 dates in 2026 for both tracks. Complete the three new cases, including a coached retry and early handoff.
- Check passive play across 80 Wall templates and 20 guided routes. Check successful paths for Routes 15 and 17. Repeat three formerly misleading call-only cases, verify review results and exercise confirmation, cancellation and automatic handoff.

Chrome and Edge share Chromium. These checks do not cover Safari, Firefox, physical phones, every successful lesson path or actual knowledge retention. A useful next check is to give first-time learners five minutes on their own phones and ask them the following day what they noticed, what they would report and when they would seek help.

</details>
