# Reporting a security issue

[Send a private report on GitHub](https://github.com/nightfalllabs/mta-lifeline/security/advisories/new). Include the version, what you tried, what happened and who could be affected. Use a fictional example. Leave out browser IDs, tokens, personal information and full saves.

Security fixes go into the latest standalone file and the hosted leaderboard. If you play offline, download the latest release to get fixes.

## What the app protects

- The app checks imported data and rejects profiles over 2 MiB or scenarios over 256 KiB before reading them. Treat saves as private. They can contain your local history.
- The browser policy pins the app script and the old bookmark redirect by SHA-256. Inline styles are still allowed. The app limits network connections to its leaderboard. These checks cannot protect a downloaded file that someone has already modified along with its policy.
- Public scores can load online. Personal history and rated writes require a signed browser credential. Keep both ID and token private. Older unsigned IDs cannot claim an account. Scores are self-reported game actions checked against server rules and elapsed time. They cannot prove who played or establish competence, so treat scores and Elo as friendly competition.
- The private feedback channel accepts an optional screenshot. Never include real patient records, credentials or identifying details. See [privacy and reporting](PRIVACY.md).
