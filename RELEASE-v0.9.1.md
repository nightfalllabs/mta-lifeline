# MTA LifeLine v0.9.1
5 December 2026

[Play Daily First Aid](https://nightfalllabs.github.io/mta-lifeline/#daily) · [Download the offline HTML](https://github.com/nightfalllabs/mta-lifeline/releases/download/v0.9.1/mta-lifeline-v0.9.1.html)

Everyone gets the same fictional patient and three decisions to make. The case changes at midnight UTC. You can invite someone before you start or send them your result afterwards.

## Playing with friends

The first answer to each question counts. LifeLine explains the decision as you go. Green means you got it right. Yellow marks something to review.

Use **Challenge a friend** to share, or **Copy result** to paste it into a group chat. The link opens that particular case even if your friend plays tomorrow. Once they finish, they can compare their three marks with yours and send their own result back. A messaging app may show the score in the message itself.

The link contains a date, three marks and, when applicable, a practice flag. It contains no name, profile or answer text. Scores are informal and can be edited. There is no account, central scoreboard or automatic posting.

## Practice and progress

Finishing the daily case counts towards your streak whatever your score. You can replay it without replacing your first result, or go back through recent cases. Starting an older case counts as practice. A case already underway when midnight passes keeps its original date.

The first collection has 36 adult scenarios and 108 decisions. Cases return in later rotations with shuffled choices. Everyone using this release and the same UTC date gets the same order. The offline copy uses your device clock.

From the result you can review the reasoning and source, draw three cards or open the Wall. Where there is a matching lesson, patient or card, you can go straight to it. The longer Everyday and Critical simulations are still available.

LifeLine now opens in dark mode by default. Existing saved colour settings carry over. You can change modes from the home page or inside a shared case.

Progress is stored in your browser when available. Export your profile from **Codex & Tools** before changing browsers or replacing an offline copy. A profile import replaces existing progress. Use the current version when comparing results with friends.

## Checks and limits

The six [browser test suites](CONTRIBUTING.md) passed in Chrome and Edge. Checks included different local dates at the same UTC instant, midnight rollover, interrupted play, comparison links, replay scoring, dark mode, offline use and the original app regressions. Additional Chrome checks covered all 36 result screens at 320 pixels, linked cards, an existing Day preference, two tabs and a profile round trip.

The automated tests simulate the share sheet and clipboard. Actual messaging clients may handle link previews differently. Physical phones, Safari, Firefox and long-term learning outcomes remain unverified.

Each case links to a reference. This is educational practice with simplified choices and no independent clinical sign-off. In an emergency call your local emergency number and follow the dispatcher. LifeLine cannot call for you.
